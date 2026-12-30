// Samples real federal award transactions from the public USAspending API.
// Usage: node scripts/fetch_usaspending.mjs   (writes data/raw/usaspending.json)
import { writeFile, readFile, mkdir } from 'node:fs/promises';
const CACHE = 'data/raw/cache'; // re-running resumes from here
const API = 'https://api.usaspending.gov/api/v2/search/spending_by_transaction/';
const PROGRAMS = [
  { name: 'Vendor payments', filters: { award_type_codes: ['A', 'B', 'C', 'D'] } },
  { name: 'Public grants', filters: { award_type_codes: ['02', '03', '04', '05'], recipient_type_names: ['government', 'nonprofit'] } },
  { name: 'Institutional awards', filters: { award_type_codes: ['02', '03', '04', '05'], recipient_type_names: ['higher_education'] } },
];
const FIELDS = ['Award ID', 'Mod', 'Recipient Name', 'Recipient UEI', 'Action Date', 'Transaction Amount', 'Awarding Agency'];
let s = 20261230; const rnd = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 2 ** 32;
const jobs = [];
for (let m = 0; m < 24; m++) for (const [pi] of PROGRAMS.entries()) for (let k = 0; k < 3; k++) {
  const y = 2024 + Math.floor(m / 12), mo = m % 12;
  const day = 1 + Math.floor(rnd() * 24), d0 = new Date(Date.UTC(y, mo, day)), d1 = new Date(Date.UTC(y, mo, day + 3));
  jobs.push({ pi, from: d0.toISOString().slice(0, 10), to: d1.toISOString().slice(0, 10), page: 1 + Math.floor(rnd() * 6), sort: ['Recipient Name', 'Award ID', 'Transaction Amount'][k], order: rnd() < 0.5 ? 'asc' : 'desc' });
}
async function call(job, page) {
  const body = { filters: { ...PROGRAMS[job.pi].filters, time_period: [{ start_date: job.from, end_date: job.to }], award_amounts: [{ lower_bound: 1000, upper_bound: 25_000_000 }] }, fields: FIELDS, limit: 100, page, sort: job.sort, order: job.order };
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(45_000) });
      if (r.ok) return (await r.json()).results;
      if (r.status < 500 && r.status !== 429) throw Object.assign(new Error(r.status + ' ' + (await r.text()).slice(0, 200)), { fatal: true });
    } catch (e) { if (e.fatal) throw e; }
    await new Promise(r => setTimeout(r, 1500 * (a + 1)));
  }
  return null;
}
const seen = new Map(); let failed = 0, next = 0, individuals = 0;
async function worker() {
  while (next < jobs.length) {
    const index = next++, job = jobs[index], file = `${CACHE}/${index}.json`;
    let rows = await readFile(file, 'utf8').then(JSON.parse, () => null);
    if (!rows) {
      rows = await call(job, job.page);
      if (rows && !rows.length && job.page > 1) rows = await call(job, 1);
      if (!rows) { failed++; console.log('failed', index); continue; }
      await writeFile(file, JSON.stringify(rows));
    }
    for (const r of rows) {
      const name = (r['Recipient Name'] || '').trim(), amount = Math.round(r['Transaction Amount'] * 100);
      if (!name || !(amount >= 100_000 && amount <= 500_000_000)) continue;
      // Organizations only: drop redacted recipients and "LAST, FIRST" personal-name forms.
      if (/REDACTED|MULTIPLE (FOREIGN )?RECIPIENTS|PRIVATE INDIVIDUAL|MISCELLANEOUS FOREIGN/i.test(name) || (/^[A-Z'\- ]+, [A-Z]+( [A-Z]\.?)?$/i.test(name) && !/, (INC|LLC|LTD|LP|LLP|CORP|CO|PC|PLLC|PLC|THE|CITY|COUNTY|STATE|TOWN)\b/i.test(name))) { individuals++; continue; }
      seen.set([r['Award ID'], r.Mod, amount].join('|'), { program: job.pi, payee: name, uei: r['Recipient UEI'] || '', award: r['Award ID'], amount, date: r['Action Date'], agency: r['Awarding Agency'] || '' });
    }
  }
}
await mkdir(CACHE, { recursive: true });
await Promise.all(Array.from({ length: 10 }, worker));
const rows = [...seen.values()].sort((a, b) => a.date.localeCompare(b.date) || a.award.localeCompare(b.award));
await mkdir('data/raw', { recursive: true });
await writeFile('data/raw/usaspending.json', JSON.stringify({ source: API, retrieved: new Date().toISOString(), requests: jobs.length, failed, droppedAsIndividualOrRedacted: individuals, rows }));
console.log({ requests: jobs.length, failed, individuals, rows: rows.length, byProgram: [0, 1, 2].map(i => rows.filter(r => r.program === i).length), uniquePayees: new Set(rows.map(r => r.payee)).size, first: rows[0]?.date, last: rows.at(-1)?.date });
