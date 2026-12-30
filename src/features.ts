import type { Payment } from './types.ts';

// Everything here uses only what is known when a payment is proposed: the record itself and
// payments dated before it, or on the same day. `truth` and `scenario` are never read.
export const FEATURES = ['Amount', 'Program', 'Billed vs authorized', 'Evidence missing', 'Evidence stale or unavailable', 'Eligibility exception', 'Payment destination changed', 'Tax documents missing', 'Exact earlier match', 'Similar payee name', 'Similar invoice number', 'Days since similar payment', 'Amount difference to similar payment', 'Payee name spelled differently', 'Earlier payments to payee', 'Amount vs payee history', 'Same-payee payments within 3 days', 'Just under an approval limit', 'Combined total passes the limit', 'Round amount'] as const;
const DAY = 86_400_000;
const SUFFIX = /\b(INCORPORATED|INC|LLC|LLP|LP|LTD|LIMITED|CORPORATION|CORP|COMPANY|CO|PLC|PC|THE)\b/g;
export const normalize = (s: string) => s.toUpperCase().replace(/&/g, ' AND ').replace(/[^A-Z0-9 ]/g, ' ').replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim();
const gramCache = new Map<string, Set<string>>();
const grams = (s: string) => { let g = gramCache.get(s); if (!g) { const t = `  ${normalize(s)} `; g = new Set(); for (let i = 0; i < t.length - 2; i++) g.add(t.slice(i, i + 3)); if (gramCache.size > 50_000) gramCache.clear(); gramCache.set(s, g); } return g; };
export function nameSimilarity(a: string, b: string): number { if (a === b) return 1; const x = grams(a), y = grams(b); let n = 0; for (const g of x) if (y.has(g)) n++; return 2 * n / (x.size + y.size || 1); }
export function invoiceSimilarity(a: string, b: string): number {
  a = a.replace(/[^A-Z0-9]/gi, ''); b = b.replace(/[^A-Z0-9]/gi, ''); if (a === b) return 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}
export type Linked = { exact?: string; near?: string; split: boolean; x: number[] };
type Entry = { p: Payment; t: number; o: number };
const LIMITS = [1_000_000, 25_000_000];
export function extract(all: Payment[], ids?: ReadonlySet<string>): Map<string, Linked> {
  const entries: Entry[] = all.map((p, o) => ({ p, t: Date.parse(p.date) / DAY, o })).sort((a, b) => a.t - b.t || a.o - b.o);
  entries.forEach((e, i) => { e.o = i; });
  const byPayee = new Map<string, Entry[]>(), byAmount = [...entries].sort((a, b) => a.p.amount - b.p.amount);
  for (const e of entries) { const k = normalize(e.p.payee); let l = byPayee.get(k); if (!l) byPayee.set(k, l = []); l.push(e); }
  const from = (v: number) => { let lo = 0, hi = byAmount.length; while (lo < hi) { const m = (lo + hi) >> 1; if (byAmount[m].p.amount < v) lo = m + 1; else hi = m; } return lo; };
  const out = new Map<string, Linked>();
  for (const e of entries) {
    const { p, t, o } = e; if (ids && !ids.has(p.id)) continue;
    let exact: string | undefined, best: Entry | undefined, bestScore = 0, bn = 0, bi = 0;
    for (let i = from(p.amount * .99); i < byAmount.length && byAmount[i].p.amount <= p.amount * 1.01; i++) {
      const q = byAmount[i]; if (q.o >= o || t - q.t > 60 || q.p.program !== p.program) continue;
      const n = nameSimilarity(p.payee, q.p.payee); if (n < .45) continue;
      const v = invoiceSimilarity(p.invoice, q.p.invoice);
      if (q.p.payee === p.payee && q.p.invoice === p.invoice && q.p.amount === p.amount) exact = q.p.id;
      const s = n * .5 + v * .5; if (s > bestScore) { best = q; bestScore = s; bn = n; bi = v; }
    }
    const peers = byPayee.get(normalize(p.payee))!, prior: number[] = []; let near3 = 0, sum = p.amount;
    for (const q of peers) { if (q === e) continue; if (q.o < o) prior.push(q.p.amount); if (Math.abs(q.t - t) <= 3 && q.t <= t) { near3++; sum += q.p.amount; } }
    prior.sort((a, b) => a - b); const median = prior.length ? prior[prior.length >> 1] : 0;
    const limit = LIMITS.find(l => p.amount < l && p.amount >= l * .8), over = limit ? sum > limit : false;
    out.set(p.id, {
      exact, near: best && !exact && bn >= .6 && bi >= .8 && t - best.t < 60 ? best.p.id : undefined, split: !!limit && near3 > 0 && over,
      x: [Math.log10(p.amount), p.program === 'Vendor payments' ? 0 : p.program === 'Public grants' ? 1 : 2, Math.min(5, p.amount / Math.max(1, p.authorized)), +(p.evidence === 'Missing'), +(p.evidence === 'Stale' || p.evidence === 'Unavailable'), +(p.evidence === 'Ineligible'), +p.changed, +!p.tax,
        +!!exact, bn, bi, best ? t - best.t : 99, best ? Math.abs(p.amount / best.p.amount - 1) * 100 : 9, best ? +(best.p.payee !== p.payee) : 0,
        Math.min(20, prior.length), median ? Math.log10(p.amount / median) : 0, Math.min(10, near3), limit ? p.amount / limit : 0, +over, +(p.amount % 100_000 === 0)],
    });
  }
  return out;
}
