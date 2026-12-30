// Writes labelled feature matrices for ml/train.py. Bundle with esbuild, then run with node.
import { readFileSync, writeFileSync } from 'node:fs';
import { generate } from '../src/generator.ts';
import { extract, FEATURES } from '../src/features.ts';
const sets: Record<string, number[]> = { train: [1, 2, 3, 4, 5, 6], valid: [101, 102, 103], test: [31415, 9001, 9002, 9003, 9004] };
for (const [name, seeds] of Object.entries(sets)) {
  const rows = JSON.parse(readFileSync(`data/raw/${name}.json`, 'utf8')), out: number[][] = [], meta: unknown[] = [];
  for (const seed of seeds) {
    const pay = generate(rows, Math.min(10_000, Math.round(rows.length * 1.1)), seed, 'B'), f = extract(pay);
    for (const p of pay) {
      const l = f.get(p.id)!; out.push([...l.x.map(v => +v.toFixed(5)), +p.truth]);
      const rule = p.evidence === 'Ineligible' || !!l.exact || p.amount > p.authorized;
      const points = (l.exact ? 55 : 0) + (p.amount > p.authorized ? 45 : 0) + (p.evidence === 'Ineligible' ? 75 : 0) + (p.changed ? 25 : 0) + (p.evidence === 'Missing' || p.evidence === 'Unavailable' ? 35 : 0) + (p.evidence !== 'Verified' && p.evidence !== 'Ineligible' ? 20 : 0) + (l.near ? 40 : 0) + (l.split ? 30 : 0);
      meta.push([seed, p.scenario, p.amount, p.improper, +rule, points, +!!l.near, +l.split]);
    }
  }
  writeFileSync(`data/raw/${name}.features.json`, JSON.stringify({ features: FEATURES, rows: out, meta }));
  console.log(name, rows.length, 'source rows', out.length, 'payments', 'prevalence', (out.filter(r => r.at(-1)).length / out.length).toFixed(4));
}
