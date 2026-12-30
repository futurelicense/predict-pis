import test from 'node:test';
import assert from 'node:assert/strict';
import { screen, generate, defaultPolicy, parseCSV, columns, benchmark, impact, stats, controlsOf, type Payment } from '../src/engine.ts';
import { initialDB, serialize, deserialize, migrate, MAX_PAYMENTS } from '../src/store.ts';
import { advance, removeRun, results, start } from '../src/simulation.ts';
import { predict } from '../src/model.ts';
import { sanctionsMatch } from '../src/sources.ts';
import parity from './model-parity.json';
import oldData from './v1-sample.json';

const one = (over: Partial<Payment> = {}): Payment => ({ ...generate(1, 4, 'X')[0], evidence: 'Verified', changed: false, tax: true, ...over });
const result = (p: Payment, id: string) => controlsOf(p).find(c => c.id === id)!.result;

test('generator is deterministic and exact in size', () => { assert.deepEqual(generate(500, 23, 'X'), generate(500, 23, 'X')); for (const n of [1, 2, 3, 97]) assert.equal(generate(n, n, 'X').length, n); assert.equal(stats(initialDB().payments).screened, 120); });
test('missing evidence never clears, whatever the thresholds', () => { const [r] = screen([one({ evidence: 'Missing' })], { ...defaultPolicy, review: 99, high: 100, ml: 100 }); assert.equal(r.status, 'Verification required'); assert.ok(r.assessment!.coverage < 100); });
test('only the later copy of an exact duplicate is flagged', () => { const a = one({ id: 'A', date: '2025-08-01' }), [x, y] = screen([a, { ...a, id: 'B', date: '2025-08-03' }], defaultPolicy); assert.equal(result(x, 'C02'), 'Pass'); assert.equal(result(y, 'C02'), 'Flag'); assert.equal(y.assessment!.link, 'A'); });
test('a duplicate is found across batches', () => { const a = one({ id: 'A' }), out = screen([a, { ...a, id: 'B', batch: 'Y' }], defaultPolicy, new Set(['B'])); assert.equal(out[1].status, 'Review required'); });
test('billing over authorization is flagged', () => { const p = one(); assert.equal(result(screen([{ ...p, authorized: p.amount - 1 }], defaultPolicy)[0], 'C03'), 'Flag'); });
test('separate generated batches do not look like duplicates of each other', () => { const a = generate(250, 43, 'A'), b = generate(250, 44, 'B', a), alone = stats(screen(a, defaultPolicy)).flagged + stats(screen(b, defaultPolicy)).flagged, both = stats(screen([...a, ...b], defaultPolicy)).flagged; assert.ok(both <= alone + 10, `${both} vs ${alone}`); });
test('policy thresholds change who is reviewed', () => { const l = generate(1500, 8, 'X'), n = (ml: number) => stats(screen(l, { ...defaultPolicy, ml })).flagged; assert.ok(n(10) > n(95)); });
test('screening keeps decided cases', () => { const p = one({ status: 'Resolved', outcome: 'Legitimate' }); assert.deepEqual(screen([p], defaultPolicy)[0], p); });
test('controls and model never see the injected answer', () => { const l = generate(400, 5, 'X'), strip = (r: Payment[]) => r.map(p => [p.status, p.assessment!.ml, p.assessment!.codes]); assert.deepEqual(strip(screen(l, defaultPolicy)), strip(screen(l.map(p => ({ ...p, truth: !p.truth, scenario: 'Ordinary' as const, improper: 0 })), defaultPolicy))); });
test('browser model matches the Python model', () => { for (const c of parity) assert.ok(Math.abs(predict(c.x).p - c.p) < 1e-4, `${predict(c.x).p} vs ${c.p}`); });
test('sanctions check finds listed names and leaves ordinary ones', () => { assert.ok(sanctionsMatch('BANCO NACIONAL DE CUBA')); assert.equal(sanctionsMatch('OHIO STATE UNIVERSITY, THE'), null); });
test('CSV import validates rows and accepts Excel booleans', () => { const row = 'DEMO-01,Vendor payments,PAYEE-1,INV-1,100,95,2026-12-30,Verified,FALSE,TRUE,false', r = parseCSV([columns.join(','), row, row].join('\n'), 'X', new Set()); assert.equal(r.rows.length, 1); assert.equal(r.errors.length, 1); assert.equal(r.rows[0].amount, 10000); assert.equal(r.rows[0].tax, true); });
test('impact formula and benchmark totals agree', () => { assert.deepEqual(impact(10000000, 40, 50, 20, 150000), { gross: 400000, net: 250000 }); const b = benchmark(1000, 1, defaultPolicy); for (const m of [b.rules, b.model, b.workflow]) { assert.equal(m.tp + m.fp + m.tn + m.fn, 1000); assert.equal(m.tp + m.fn, b.prevalence); } assert.equal(b.model.reviews, b.rules.reviews); });
test('saved data reads back unchanged and a full workspace fits', () => {
  let db = start(initialDB(), { size: 300, perStep: 20, capacity: 3, seed: 9 }, 1); for (let i = 0; i < 6; i++) db = advance(db);
  const back = deserialize(serialize(db)); assert.deepEqual(back.payments, db.payments); assert.deepEqual(back.sim!.stream, db.sim!.stream); assert.equal(back.sim!.status, 'paused');
  const note = 'x'.repeat(120), full = screen(generate(MAX_PAYMENTS, 3, 'BATCH-123456789'), defaultPolicy).map((p, i) => i % 8 ? p : { ...p, note, analystNote: note });
  assert.ok(serialize({ ...db, payments: full, audit: Array(2000).fill({ ...db.audit[0], detail: note }) }).length < 4_500_000);
});
test('damaged data is rejected, not loaded', () => { for (const bad of ['{}', '{"v":2}', serialize(initialDB()).replace('"batches":[', '"batchez":['), serialize(initialDB()).replace('"BATCH-001-0001"', 'null')]) assert.throws(() => deserialize(bad)); });
test('version 1 records carry over', () => { const db = migrate(JSON.stringify(oldData)); assert.equal(db.payments.length, oldData.payments.length); assert.equal(db.payments.filter(p => p.status === 'Resolved').length, 1); screen(db.payments, defaultPolicy); });
test('simulation runs to the end, reconciles, and can be removed', () => {
  const before = initialDB(); let db = start(before, { size: 400, perStep: 25, capacity: 4, seed: 12 }, 1), steps = 0;
  while (db.sim!.status === 'running') { db = advance(db); assert.ok(++steps < 500, 'did not finish'); }
  const r = results(db.payments, db.sim!); assert.equal(r.arrived, 400); assert.equal(r.waiting + r.inReview, 0); assert.equal(r.reviewed + r.routine, 400); assert.equal(r.caught + r.missed, r.improper);
  const after = removeRun(db); assert.deepEqual(after.payments, before.payments); assert.equal(after.sim, undefined); assert.ok(after.audit.length > before.audit.length);
});
