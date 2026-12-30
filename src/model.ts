import artifact from '../ml/model.json';
type Node = [feature: number, threshold: number, left: number, right: number, value: number];
export const model = artifact as unknown as { version: string; features: string[]; baseline: number; a: number; b: number; threshold: number; trees: Node[][] };
/** Calibrated probability plus the features that moved it most (change in node value along each path). */
export function predict(x: number[]): { p: number; drivers: [number, number][] } {
  let sum = model.baseline; const moved = new Array<number>(x.length).fill(0);
  for (const t of model.trees) {
    let i = 0;
    while (t[i][0] >= 0) { const [f, th, l, r, v] = t[i], next = x[f] <= th ? l : r; moved[f] += t[next][4] - v; i = next; }
    sum += t[i][4];
  }
  const p = 1 / (1 + Math.exp(-(model.a * sum + model.b)));
  const drivers = moved.map((v, i): [number, number] => [i, Math.round(v * model.a * 100) / 100]).filter(d => Math.abs(d[1]) >= .1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4);
  return { p, drivers };
}
