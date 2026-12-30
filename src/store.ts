import { defaultPolicy, evidences, generate, outcomes, programs, scenarios, screen, statuses, type Assessment, type Audit, type Batch, type Payment, type Policy } from './engine.ts';
import { sourceRows, provenance } from './sources.ts';
import { validSim, type Sim } from './simulation.ts';

export type DB = { payments: Payment[]; batches: Batch[]; audit: Audit[]; policy: Policy; history: Policy[]; organization: string; role: string; seed: number; sim?: Sim };
export const STORAGE_KEY = 'predict-pi-v2';
/** Keeps a full workspace inside the roughly 5 MB browsers allow. Checked by tests/engine.test.ts. */
export const MAX_PAYMENTS = 12_000, MAX_AUDIT = 2_000;

// Payments are stored as short arrays: about 200 characters each instead of 1,300.
const SNAPSHOT = provenance.award.retrieved;
export function pack(p: Payment): unknown[] {
  const a = p.assessment, row = sourceRows[p.src];
  const out: unknown[] = [p.id, p.batch, programs.indexOf(p.program), row?.[1] === p.payee ? 0 : p.payee, p.invoice, p.amount, p.authorized === p.amount ? 0 : p.authorized, p.date, evidences.indexOf(p.evidence), +p.changed | +p.tax << 1 | +p.anomaly << 2 | +p.truth << 3, scenarios.indexOf(p.scenario), p.improper, p.src, statuses.indexOf(p.status),
    a ? [a.score, a.ml, 'LEH'.indexOf(a.band[0]), a.coverage, a.codes, a.policyVersion, Date.parse(a.timestamp), a.link ?? 0, a.drivers.flat()] : 0,
    outcomes.indexOf(p.outcome), p.prevented, p.note, p.analystNote ?? 0, p.analyst ?? 0, p.approver ?? 0, p.decisionAt ? Date.parse(p.decisionAt) : 0];
  while (out.length > 15 && !out[out.length - 1]) out.pop();
  return out;
}
export function unpack(v: unknown): Payment {
  const x = v as any[], amount = x[5], bits = x[9], a = x[14];
  const p: Payment = { id: x[0], batch: x[1], program: programs[x[2]], payee: x[3] || sourceRows[x[12]]?.[1], invoice: x[4], amount, authorized: x[6] || amount, date: x[7], evidence: evidences[x[8]], changed: !!(bits & 1), tax: !!(bits & 2), anomaly: !!(bits & 4), truth: !!(bits & 8), scenario: scenarios[x[10]], improper: x[11], src: x[12], status: statuses[x[13]], outcome: outcomes[x[15] ?? 0], prevented: x[16] ?? 0, note: x[17] || '' };
  if (x[18]) p.analystNote = x[18]; if (x[19]) p.analyst = x[19]; if (x[20]) p.approver = x[20]; if (x[21]) p.decisionAt = new Date(x[21]).toISOString();
  if (a) { const drivers: [number, number][] = []; for (let i = 0; i < a[8].length; i += 2) drivers.push([a[8][i], a[8][i + 1]]); p.assessment = { score: a[0], ml: a[1], band: (['Low', 'Elevated', 'High'] as const)[a[2]], coverage: a[3], codes: a[4], policyVersion: a[5], timestamp: new Date(a[6]).toISOString(), drivers, ...(a[7] ? { link: a[7] } : {}) } satisfies Assessment; }
  if (!p.id || !p.program || !p.payee || !p.status || !p.evidence || !Number.isFinite(p.amount) || !Number.isFinite(Date.parse(p.date))) throw new Error('Damaged payment record');
  return p;
}
export const serialize = (db: DB) => JSON.stringify({ v: 2, snapshot: SNAPSHOT, ...db, audit: db.audit.slice(0, MAX_AUDIT), payments: db.payments.map(pack), sim: db.sim && { ...db.sim, stream: db.sim.stream.map(pack) } });
export function deserialize(raw: string): DB {
  const d = JSON.parse(raw);
  if (d.v !== 2 || ![d.payments, d.batches, d.audit, d.history].every(Array.isArray) || !d.policy || !Number.isFinite(d.policy.ml)) throw new Error('Unrecognized workspace data');
  if (d.snapshot !== SNAPSHOT) throw new Error('Saved with a different data snapshot');
  const sim = d.sim ? { ...d.sim, stream: d.sim.stream.map(unpack) } : undefined;
  if (sim && !validSim(sim)) throw new Error('Damaged simulation state');
  return { payments: d.payments.map(unpack), batches: d.batches, audit: d.audit, policy: d.policy, history: d.history, organization: String(d.organization ?? 'Public Finance Lab'), role: String(d.role ?? 'Risk analyst'), seed: Number(d.seed) || 42, ...(sim ? { sim: sim.status === 'running' ? { ...sim, status: 'paused' } : sim } : {}) };
}
export function initialDB(): DB {
  const time = new Date().toISOString();
  return { payments: screen(generate(120, 42, 'BATCH-001'), defaultPolicy), batches: [{ id: 'BATCH-001', name: 'Opening sample', count: 120, time, errors: 0, screened: true }], audit: [{ id: 'EVT-001', time, actor: 'Demo system', action: 'Screened', detail: '120 proposals screened under policy v1', object: 'BATCH-001' }], policy: defaultPolicy, history: [defaultPolicy], organization: 'Public Finance Lab', role: 'Risk analyst', seed: 42 };
}
const OLD_KEY = 'predict-pi-demo-v1';
/** Version 1 records keep their data and decisions. Open ones need screening again, because the rules changed. */
export function migrate(raw: string): DB {
  const d = JSON.parse(raw), fresh = initialDB(); if (![d.payments, d.batches, d.audit].every(Array.isArray)) throw new Error('Unrecognized workspace data');
  const payments = d.payments.slice(0, MAX_PAYMENTS).map(({ assessment: _, ...p }: any): Payment => unpack(pack({ ...p, truth: false, scenario: 'Imported', improper: 0, src: -1, status: p.status === 'Resolved' ? 'Resolved' : 'Unscreened' })));
  return { ...fresh, payments, batches: d.batches.map((b: Batch) => ({ ...b, screened: false })), audit: d.audit, organization: d.organization ?? fresh.organization, role: d.role ?? fresh.role };
}
export function load(): { db: DB; recovered?: string } {
  let raw: string | null = null;
  try { raw = localStorage.getItem(STORAGE_KEY); if (raw) return { db: deserialize(raw) }; }
  catch (e) { try { if (raw) localStorage.setItem(STORAGE_KEY + '-damaged', raw); } catch { /* no room for a copy */ } return { db: initialDB(), recovered: 'Saved data could not be read (' + (e as Error).message + '), so a fresh sample was loaded.' }; }
  try {
    const old = localStorage.getItem(OLD_KEY);
    if (old) { const db = migrate(old); localStorage.removeItem(OLD_KEY); if (!save(db)) localStorage.setItem(OLD_KEY, old); return { db, recovered: 'Your earlier records were carried over. Screen them again to use the new checks.' }; }
  } catch { /* unreadable old data is left where it is */ }
  return { db: initialDB() };
}
export function save(db: DB): boolean { try { localStorage.setItem(STORAGE_KEY, serialize(db)); return true; } catch { return false; } }

/** Who is using the demo. This is not authentication: there is no server to check anything against. */
export type Session = { name: string; role: string; since: string };
const SESSION_KEY = 'predict-pi-session';
export function loadSession(): Session | null { try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null'); return s && typeof s.name === 'string' && s.name && typeof s.role === 'string' ? s : null; } catch { return null; } }
export function saveSession(s: Session | null) { try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* the session then lasts until the page closes */ } }
