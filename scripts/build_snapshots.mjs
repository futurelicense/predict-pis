// Turns the raw downloads into the compact files the app and the training script use.
// Usage: node scripts/build_snapshots.mjs     Optional: FAC_API_KEY (free, from api.data.gov) for audit findings.
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
const raw = JSON.parse(await readFile('data/raw/usaspending.json', 'utf8'));
await mkdir('data/snapshots', { recursive: true });
const compact = rows => rows.map(r => [r.program, r.payee, r.amount, r.date, r.award, r.agency, r.uei]);
const TEST_FROM = '2025-07-01', VALID_FROM = '2025-04-01';
const parts = { train: raw.rows.filter(r => r.date < VALID_FROM), valid: raw.rows.filter(r => r.date >= VALID_FROM && r.date < TEST_FROM), test: raw.rows.filter(r => r.date >= TEST_FROM) };
for (const [k, v] of Object.entries(parts)) await writeFile(`data/raw/${k}.json`, JSON.stringify(compact(v)));
// The app ships only the held-out period, so nothing shown in it was used to train the model.
await writeFile('data/snapshots/usaspending.json', JSON.stringify({ source: 'USAspending.gov API, spending_by_transaction', retrieved: raw.retrieved, from: TEST_FROM, rows: compact(parts.test) }));

// --lists re-downloads the OFAC list and leaves the award sample alone.
if (process.argv.includes('--lists') || !(await readFile('data/raw/sdn.csv').catch(() => null))) {
  const r = await fetch('https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV', { signal: AbortSignal.timeout(90_000) }), text = Buffer.from(await r.arrayBuffer());
  if (!r.ok || text.length < 1e6) throw new Error('OFAC download failed: ' + r.status);
  await writeFile('data/raw/sdn.csv', text);
}
const parse = line => { const out = []; let v = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') { if (q && line[i + 1] === '"') { v += '"'; i++; } else q = !q; } else if (c === ',' && !q) { out.push(v.trim()); v = ''; } else v += c; } out.push(v.trim()); return out; };
const sdn = (await readFile('data/raw/sdn.csv', 'latin1')).split(/\r?\n/).map(parse).filter(r => r.length > 3 && r[2] === '-0-'); // "-0-" marks organizations; individuals are left out
await writeFile('data/snapshots/ofac.json', JSON.stringify({ source: 'OFAC Specially Designated Nationals list (organizations only)', retrieved: (await stat('data/raw/sdn.csv')).mtime.toISOString(), names: [...new Set(sdn.map(r => r[1]))].sort() }));

const ueis = [...new Set(parts.test.filter(r => r.program > 0 && r.uei).map(r => r.uei))], findings = await readFile('data/snapshots/fac.json', 'utf8').then(t => JSON.parse(t).byUei, () => ({})); let ok = 0, failed = 0; // keeps earlier lookups, so re-running fills gaps
const key = process.env.FAC_API_KEY || 'DEMO_KEY', chunks = [], todo = ueis.filter(u => !(u in findings)); for (let i = 0; i < todo.length; i += 60) chunks.push(todo.slice(i, i + 60));
const lookup = async c => {
  const r = await fetch(`https://api.fac.gov/findings?select=auditee_uei,audit_year,is_questioned_costs,is_repeat_finding,is_material_weakness&audit_year=gte.2022&auditee_uei=in.(${c.join(',')})&limit=20000`, { headers: { 'X-Api-Key': key }, signal: AbortSignal.timeout(50_000) }).catch(() => null);
  if (!r?.ok) { failed++; console.log('audit lookup failed', r?.status ?? 'network'); return; } ok++;
  for (const f of await r.json()) { const x = findings[f.auditee_uei] ??= [0, 0, 0, 0]; x[0]++; if (f.is_questioned_costs === 'Y') x[1]++; if (f.is_repeat_finding === 'Y') x[2]++; x[3] = Math.max(x[3], +f.audit_year); }
  for (const u of c) findings[u] ??= 0; // looked up, nothing found
};
for (let i = 0; i < chunks.length; i += 3) await Promise.all(chunks.slice(i, i + 3).map(lookup));
await writeFile('data/snapshots/fac.json', JSON.stringify({ source: 'Federal Audit Clearinghouse API, findings since audit year 2022', retrieved: new Date().toISOString(), columns: ['findings', 'questioned costs', 'repeat findings', 'latest audit year'], byUei: findings }));
console.log({ train: parts.train.length, valid: parts.valid.length, test: parts.test.length, ofac: sdn.length, facChunks: chunks.length, ok, failed, withFindings: Object.values(findings).filter(Boolean).length, lookedUp: Object.keys(findings).length });
