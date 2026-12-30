import { programs, rand, type Payment, type Scenario, type SourceRow } from './types.ts';

// Real payees, amounts and dates come from USAspending. Invoice numbers, authorizations, evidence
// states and every error below are simulated, because no public source labels single payments.
const DAY = 86_400_000;
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
type Mix = [Scenario, number][];
export const MIX: Mix = [
  ['Recurring payment', .035], ['Reissued invoice', .012], ['Installments', .02], ['Approved change order', .015], ['Legitimate account change', .03],
  ['Evidence gap', .03], ['False eligibility match', .004], ['Shared invoice', .005],
  ['Exact duplicate', .006], ['Disguised duplicate', .015], ['Split purchase', .007], ['Billed over authorization', .009], ['Undetected overbilling', .012], ['Diverted payment', .009], ['Ineligible payee', .004],
];
const ABBREVIATIONS: [RegExp, string][] = [[/\bINCORPORATED\b/, 'INC'], [/\bUNIVERSITY\b/, 'UNIV'], [/\bCORPORATION\b/, 'CORP'], [/\bDEPARTMENT\b/, 'DEPT'], [/\bCOMPANY\b/, 'CO'], [/\bASSOCIATION\b/, 'ASSN'], [/\bSERVICES\b/, 'SVCS'], [/\bINTERNATIONAL\b/, 'INTL'], [/\bTECHNOLOGIES\b/, 'TECH'], [/\bINSTITUTE\b/, 'INST'], [/\bFOUNDATION\b/, 'FDN'], [/ AND /, ' & '], [/ & /, ' AND '], [/^THE /, ''], [/,? (INC|LLC|CORP|LTD|CO)\.?$/, '']];
export function nameVariant(name: string, r: () => number): string {
  const applicable = ABBREVIATIONS.filter(([re]) => re.test(name));
  if (applicable.length && r() < .6) { const [re, to] = applicable[Math.floor(r() * applicable.length)]; return name.replace(re, to).trim(); }
  if (r() < .35) return name;
  const i = 1 + Math.floor(r() * Math.max(1, name.length - 3));
  return r() < .5 ? name.slice(0, i) + name[i + 1] + name[i] + name.slice(i + 2) : name.slice(0, i) + name.slice(i + 1);
}
function invoiceVariant(invoice: string, r: () => number): string {
  const digits = [...invoice].map((c, i) => /\d/.test(c) ? i : -1).filter(i => i >= 0), i = digits[Math.floor(r() * (digits.length - 1))], k = r();
  if (k < .3) return invoice.slice(0, i) + invoice[i + 1] + invoice[i] + invoice.slice(i + 2);
  if (k < .5) return invoice + 'A';
  if (k < .65) return invoice + '-1';
  if (k < .85) return invoice.slice(0, i) + String((+invoice[i] + 1 + Math.floor(r() * 8)) % 10) + invoice.slice(i + 1);
  return invoice.replace('INV-', 'INV');
}
/** Draws `count` payments from `rows`. Rows in `used` are avoided so separate batches do not collide. */
export function generate(rows: SourceRow[], count: number, seed: number, batch: string, used: ReadonlySet<number> = new Set()): Payment[] {
  const r = rand(seed), out: Payment[] = [], taken = new Set(used);
  const free = rows.length - taken.size; let picks = 0;
  const pick = (): [number, number] => {
    // Once the snapshot is exhausted rows repeat, with a different amount, rather than posing as duplicates.
    if (picks++ >= free) return [Math.floor(r() * rows.length), .5 + r()];
    let i = Math.floor(r() * rows.length); while (taken.has(i)) i = (i + 1) % rows.length; taken.add(i); return [i, 1];
  };
  while (out.length < count) {
    const [src, scale] = pick(), row = rows[src], amount = Math.round(row[2] * scale), number = 1000 + Math.floor(r() * 89000);
    const inv = (n: number) => `INV-${row[3].slice(2, 4)}${String(n).padStart(5, '0')}`;
    const base = (extra: Partial<Payment> = {}): Payment => ({ id: '', batch, program: programs[row[0]], payee: row[1], invoice: inv(number), amount, authorized: amount, date: row[3], evidence: 'Verified', changed: false, tax: r() > .012, anomaly: false, truth: false, scenario: 'Ordinary', improper: 0, src, status: 'Unscreened', outcome: 'Pending', prevented: 0, note: '', ...extra });
    let u = r(), scenario: Scenario = 'Ordinary';
    for (const [name, p] of MIX) { if (u < p) { scenario = name; break; } u -= p; }
    const group: Payment[] = [], bad = (improper: number) => ({ scenario, truth: true, improper: Math.max(0, Math.round(improper)) });
    switch (scenario) {
      case 'Recurring payment': { const n = 2 + Math.floor(r() * 3); for (let i = 0, k = number; i < n; i++, k += 1 + Math.floor(r() * 12)) group.push(base({ scenario, invoice: inv(k), date: shift(row[3], i * 30 + Math.floor(r() * 3) - 1) })); break; }
      case 'Reissued invoice': group.push(base(), base({ scenario, invoice: inv(number) + (r() < .5 ? '-R' : 'A'), date: shift(row[3], 3 + Math.floor(r() * 25)) })); break;
      case 'Installments': { const n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const a = Math.round(amount / n * (.85 + r() * .3)); group.push(base({ scenario, amount: a, authorized: a, invoice: inv(number + i), date: shift(row[3], Math.floor(r() * 3)) })); } break; }
      case 'Approved change order': group.push(base({ scenario, authorized: Math.round(amount / (1.01 + r() * .12)) })); break;
      case 'Legitimate account change': group.push(base({ scenario, changed: true, evidence: r() < .1 ? 'Stale' : 'Verified' })); break;
      case 'Evidence gap': group.push(base({ scenario, evidence: r() < .6 ? 'Missing' : r() < .7 ? 'Stale' : 'Unavailable' })); break;
      case 'False eligibility match': group.push(base({ scenario, evidence: 'Ineligible' })); break;
      case 'Shared invoice': group.push(base(), base({ scenario, date: shift(row[3], Math.floor(r() * 4)) })); break;
      case 'Exact duplicate': group.push(base(), base({ ...bad(amount), date: shift(row[3], Math.floor(r() * 25)) })); break;
      case 'Disguised duplicate': { const a = r() < .75 ? amount : Math.round(amount * (1 + (r() - .5) * .01)); group.push(base(), base({ ...bad(a), payee: nameVariant(row[1], r), invoice: invoiceVariant(inv(number), r), amount: a, authorized: a, date: shift(row[3], 1 + Math.floor(r() * 35)) })); break; }
      case 'Split purchase': { const limit = r() < .6 ? 1_000_000 : 25_000_000, n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const a = Math.round(limit * (.82 + r() * .175)); group.push(base({ ...bad(a * .15), amount: a, authorized: a, invoice: inv(number + i), date: shift(row[3], Math.floor(r() * 3)) })); } break; }
      case 'Billed over authorization': { const a = Math.round(amount * (1.05 + r() * .55)); group.push(base({ ...bad(a - amount), amount: a })); break; }
      case 'Undetected overbilling': { const a = Math.round(amount * (r() < .4 ? 10 : 1.8 + r() * 3)), prior = 1 + Math.floor(r() * 3); for (let i = prior; i > 0; i--) { const h = Math.round(amount * (.8 + r() * .4)); group.push(base({ amount: h, authorized: h, invoice: inv(number - i * 3), date: shift(row[3], -i * 30) })); } group.push(base({ ...bad(a - amount), amount: a, authorized: a })); break; }
      case 'Diverted payment': group.push(base({ ...bad(amount), changed: true, evidence: r() < .4 ? 'Stale' : 'Verified', amount: r() < .4 ? Math.ceil(amount / 1e5) * 1e5 : amount })); break;
      case 'Ineligible payee': group.push(base({ ...bad(amount), evidence: 'Ineligible' })); break;
      default: group.push(base());
    }
    for (const p of group) if (p.scenario === 'Diverted payment') p.authorized = p.amount;
    out.push(...(group.length <= count - out.length ? group : [base()]));
  }
  // Shuffle before the date sort so that same-day order says nothing about which record is the copy.
  const keyed = out.map((p, i) => ({ p, k: p.truth || p.scenario === 'Shared invoice' || p.scenario === 'Reissued invoice' ? 1 : 0, t: r(), i }));
  keyed.sort((a, b) => a.p.date.localeCompare(b.p.date) || (a.p.invoice === b.p.invoice ? a.k - b.k : a.t - b.t) || a.i - b.i);
  return keyed.map(({ p }, i) => ({ ...p, id: `${batch}-${String(i + 1).padStart(4, '0')}` }));
}
