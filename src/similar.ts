// Optional reviewer aid: sentence embeddings from Hugging Face (all-MiniLM-L6-v2, Apache 2.0),
// run in this browser. Loaded only on request. Not part of the risk score: in our test it matched
// altered payee names slightly less often than the built-in text comparison (95% vs 98%).
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
type Embed = (texts: string[], o: { pooling: 'mean'; normalize: true }) => Promise<{ tolist(): number[][] }>;
let ready: Promise<Embed> | undefined; const cache = new Map<string, number[]>();
export async function similarPayees(name: string, others: string[], top = 5): Promise<{ name: string; score: number }[]> {
  ready ??= import(/* @vite-ignore */ LIBRARY).then(m => m.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' }) as Promise<Embed>);
  const embed = await ready.catch(e => { ready = undefined; throw e; });
  const todo = [name, ...others].filter(n => !cache.has(n));
  for (let i = 0; i < todo.length; i += 32) { const part = todo.slice(i, i + 32), v = (await embed(part.map(s => s.toLowerCase()), { pooling: 'mean', normalize: true })).tolist(); part.forEach((n, j) => cache.set(n, v[j])); }
  const q = cache.get(name)!;
  return others.filter(n => n !== name).map(n => ({ name: n, score: cache.get(n)!.reduce((s, v, i) => s + v * q[i], 0) })).sort((a, b) => b.score - a.score).slice(0, top);
}
