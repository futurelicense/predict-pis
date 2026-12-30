import award from '../data/snapshots/usaspending.json';
import ofacFile from '../data/snapshots/ofac.json';
import facFile from '../data/snapshots/fac.json';
import { normalize, nameSimilarity } from './features.ts';
import type { Payment, SourceRow } from './types.ts';
export const sourceRows = award.rows as unknown as SourceRow[];
export const provenance = { award: { source: award.source, retrieved: award.retrieved, from: award.from }, ofac: { source: ofacFile.source, retrieved: ofacFile.retrieved }, fac: { source: facFile.source, retrieved: facFile.retrieved } };
export const sourceOf = (p: Payment) => { const r = sourceRows[p.src]; return r ? { award: r[4], agency: r[5], uei: r[6] } : undefined; };

/** Prior Single Audit findings. Context for a reviewer only: not used by any control or by the model. */
export function auditHistory(p: Payment): { findings: number; questioned: number; repeat: number; latest: number } | 'none' | undefined {
  const uei = sourceOf(p)?.uei, f = uei ? (facFile.byUei as unknown as Record<string, number[] | 0>)[uei] : undefined;
  return f === undefined ? undefined : f === 0 ? 'none' : { findings: f[0], questioned: f[1], repeat: f[2], latest: f[3] };
}

// OFAC serves this file from a host that browsers may not read, so it is refreshed with `npm run data:lists`.
const names: string[] = ofacFile.names, exact = new Map<string, string>(), tokens = new Map<string, number[]>(), cache = new Map<string, string | null>();
names.forEach((n, i) => { const k = normalize(n); if (k) exact.set(k, n); for (const t of new Set(k.split(' '))) if (t.length > 3) { let l = tokens.get(t); if (!l) tokens.set(t, l = []); l.push(i); } });
export const sanctionsCount = names.length;
/** Returns the listed name a payee resembles. A resemblance is a prompt for human checking, not a finding. */
export function sanctionsMatch(payee: string): string | null {
  let hit = cache.get(payee); if (hit !== undefined) return hit;
  const k = normalize(payee); hit = exact.get(k) ?? null;
  if (!hit && k.length >= 6) {
    const seen = new Set<number>();
    for (const t of k.split(' ')) { const l = tokens.get(t); if (l && l.length < 400) l.forEach(i => seen.add(i)); }
    let best = .9; for (const i of seen) { const s = nameSimilarity(payee, names[i]); if (s >= best) { best = s; hit = names[i]; } }
  }
  cache.set(payee, hit); return hit;
}
/** Latest contract transactions, straight from USAspending. No errors are injected into these. */
export async function fetchLatestAwards(limit = 50): Promise<SourceRow[]> {
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  const r = await fetch('https://api.usaspending.gov/api/v2/search/spending_by_transaction/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60_000), body: JSON.stringify({ filters: { award_type_codes: ['A', 'B', 'C', 'D'], time_period: [{ start_date: day(60), end_date: day(0) }], award_amounts: [{ lower_bound: 1000, upper_bound: 25_000_000 }] }, fields: ['Award ID', 'Recipient Name', 'Recipient UEI', 'Action Date', 'Transaction Amount', 'Awarding Agency'], limit, page: 1, sort: 'Action Date', order: 'desc' }) });
  if (!r.ok) throw new Error('USAspending returned ' + r.status);
  const rows = (await r.json()).results as Record<string, string | number>[];
  return rows.filter(x => x['Recipient Name'] && Number(x['Transaction Amount']) >= 1 && !/REDACTED|MULTIPLE/.test(String(x['Recipient Name']))).map(x => [0, String(x['Recipient Name']), Math.round(Number(x['Transaction Amount']) * 100), String(x['Action Date']), String(x['Award ID']), String(x['Awarding Agency'] ?? ''), String(x['Recipient UEI'] ?? '')]);
}
