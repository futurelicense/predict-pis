import { programs, evidences, type Assessment, type ControlResult, type Payment, type Policy, type Program, type Evidence, type Result } from './types.ts';
import { extract, FEATURES } from './features.ts';
import { generate as generateFrom } from './generator.ts';
import { model, predict } from './model.ts';
import { sanctionsMatch, sourceRows } from './sources.ts';
export * from './types.ts';
export const defaultPolicy: Policy = { version: 1, review: 40, high: 70, ml: Math.round(model.threshold * 100), duplicate: 55, amount: 45, missing: 35, change: 25, anomaly: 15, tax: true };
export type Audit = { id: string; time: string; actor: string; action: string; detail: string; object: string };
export type Batch = { id: string; name: string; count: number; time: string; errors: number; screened: boolean };
export const dollars = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n / 100);
export const currency = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(n / 100);
export const money = (n: number) => n >= 100_000_000_000 ? '$' + (n / 100_000_000_000).toFixed(2) + 'B' : n >= 100_000_000 ? '$' + (n / 100_000_000).toFixed(2) + 'M' : n >= 100_000 ? '$' + (n / 100_000).toFixed(1) + 'K' : dollars(n);
export const generate = (count: number, seed: number, batch: string, existing: Payment[] = []) => generateFrom(sourceRows, count, seed, batch, new Set(existing.map(p => p.src).filter(i => i >= 0)));

export const CONTROLS = [['C01', 'Evidence completeness'], ['C02', 'Duplicate invoice'], ['C03', 'Authorized amount'], ['C04', 'Eligibility evidence'], ['C05', 'Data freshness'], ['C06', 'Destination change'], ['C07', 'Anomaly indicators'], ['C08', 'Tax documentation'], ['C09', 'Near-duplicate candidate'], ['C10', 'Split purchase pattern'], ['C11', 'Sanctions list name match']] as const;
/** A flag here always needs a person. The other flags only add points or feed the model. */
const HARD = new Set(['C02', 'C03', 'C04', 'C11']);
const CODE: Record<Result, string> = { Pass: 'P', Flag: 'F', Unknown: 'U', 'Not applicable': 'N' };
const RESULT: Record<string, Result> = { P: 'Pass', F: 'Flag', U: 'Unknown', N: 'Not applicable' };
function reason(id: string, r: Result, p: Payment, link?: string): string {
  switch (id) {
    case 'C01': return r === 'Unknown' ? 'Required source evidence is not available.' : 'Required evidence record present.';
    case 'C02': return r === 'Flag' ? `Same payee, invoice, program and amount as ${link}. Confirm whether this is a reissue.` : 'No earlier exact match in this workspace.';
    case 'C03': return r === 'Flag' ? `Billed ${currency(p.amount - p.authorized)} above the authorized amount.` : 'Amount is within the authorization.';
    case 'C04': return r === 'Flag' ? 'Simulated evidence indicates ineligibility. An authorized reviewer must decide.' : r === 'Unknown' ? 'Eligibility could not be established.' : 'Simulated eligibility check passed.';
    case 'C05': return r === 'Unknown' ? (p.evidence === 'Stale' ? 'Source evidence is out of date.' : 'Source is unavailable.') : 'No freshness exception.';
    case 'C06': return r === 'Flag' ? 'Payment destination changed recently. Verify it independently.' : 'No destination change.';
    case 'C07': return r === 'Flag' ? 'Amount is far above what this payee has been paid before, or the import marked it unusual.' : 'Consistent with the payee history available.';
    case 'C08': return r === 'Not applicable' ? 'Not enabled by the policy.' : r === 'Unknown' ? 'Required tax documentation is missing.' : 'Simulated tax documentation present.';
    case 'C09': return r === 'Flag' ? `Closely resembles ${link}: similar payee, invoice and amount.` : 'No close earlier match within 60 days.';
    case 'C10': return r === 'Flag' ? 'Just under an approval limit, and payments to this payee within 3 days add up past it.' : 'No split pattern found.';
    default: return r === 'Flag' ? `Resembles "${sanctionsMatch(p.payee) ?? 'a listed name'}" on the OFAC list. A similar name is not proof.` : 'No similar name among listed organizations.';
  }
}
export const controlsOf = (p: Payment): ControlResult[] => p.assessment ? CONTROLS.map(([id, name], i) => { const result = RESULT[p.assessment!.codes[i]] ?? 'Not applicable'; return { id, name, result, reason: reason(id, result, p, p.assessment!.link) }; }) : [];
/** The main reason a payment is held, most serious first, so that each held payment is counted once. */
const REASONS: [string, 'F' | 'U', string][] = [['C11', 'F', 'Sanctions name match'], ['C02', 'F', 'Exact duplicate'], ['C04', 'F', 'Eligibility problem'], ['C03', 'F', 'Over the authorized amount'], ['C09', 'F', 'Looks like an earlier bill'], ['C10', 'F', 'Split bill'], ['C01', 'U', 'Missing evidence'], ['C05', 'U', 'Out-of-date evidence'], ['C08', 'U', 'Tax documents missing'], ['C06', 'F', 'New payment destination'], ['C07', 'F', 'Unusual amount']];
export const isHeld = (p: Payment) => p.status === 'Review required' || p.status === 'Verification required' || p.status === 'In review';
export function whyHeld(p: Payment): { label: string; detail: string } | undefined {
  if (!p.assessment || p.status === 'Routine') return undefined;
  const hit = REASONS.find(([id, code]) => p.assessment!.codes[CONTROLS.findIndex(c => c[0] === id)] === code);
  if (hit) return { label: hit[2], detail: controlsOf(p).find(c => c.id === hit[0])!.reason };
  const up = p.assessment.drivers.filter(d => d[1] > 0).slice(0, 2).map(d => FEATURES[d[0]].toLowerCase());
  return { label: 'Model risk alone', detail: up.length ? `The model points to: ${up.join(', ')}.` : 'The model rates this payment as risky.' };
}
export const flagged = (p: Payment, ids: string[]) => !!p.assessment && ids.some(id => p.assessment!.codes[CONTROLS.findIndex(c => c[0] === id)] === 'F');

export function screen(payments: Payment[], policy: Policy, ids?: Set<string>): Payment[] {
  const open = new Set(payments.filter(p => (!ids || ids.has(p.id)) && p.status !== 'Resolved' && p.status !== 'In review').map(p => p.id));
  if (!open.size) return payments;
  const linked = extract(payments, open), timestamp = new Date().toISOString();
  return payments.map(p => {
    const l = linked.get(p.id); if (!l) return p;
    const e = p.evidence, unusual = p.anomaly || (l.x[14] > 0 && l.x[15] > .5);
    const results: [Result, number][] = [
      [e === 'Missing' || e === 'Unavailable' ? 'Unknown' : 'Pass', policy.missing],
      [l.exact ? 'Flag' : 'Pass', policy.duplicate],
      [p.amount > p.authorized ? 'Flag' : 'Pass', policy.amount],
      [e === 'Ineligible' ? 'Flag' : e === 'Verified' ? 'Pass' : 'Unknown', e === 'Ineligible' ? 75 : 20],
      [e === 'Stale' || e === 'Unavailable' ? 'Unknown' : 'Pass', 20],
      [p.changed ? 'Flag' : 'Pass', policy.change],
      [unusual ? 'Flag' : 'Pass', policy.anomaly],
      [!policy.tax ? 'Not applicable' : p.tax ? 'Pass' : 'Unknown', 20],
      [l.near ? 'Flag' : 'Pass', 20],
      [l.split ? 'Flag' : 'Pass', 20],
      [sanctionsMatch(p.payee) ? 'Flag' : 'Pass', 75],
    ];
    const score = Math.min(100, results.reduce((s, [r, w]) => s + (r === 'Flag' || r === 'Unknown' ? w : 0), 0));
    const applicable = results.filter(([r]) => r !== 'Not applicable'), unknown = results.some(([r]) => r === 'Unknown');
    const { p: probability, drivers } = predict(l.x), ml = Math.round(probability * 1000) / 10;
    const hard = results.some(([r], i) => r === 'Flag' && HARD.has(CONTROLS[i][0]));
    const assessment: Assessment = { score, ml, band: score >= policy.high || ml >= policy.ml ? 'High' : score >= policy.review || ml >= policy.ml / 2 ? 'Elevated' : 'Low', coverage: Math.round(100 * applicable.filter(([r]) => r !== 'Unknown').length / applicable.length), codes: results.map(([r]) => CODE[r]).join(''), policyVersion: policy.version, timestamp, ...(l.exact || l.near ? { link: l.exact ?? l.near } : {}), drivers };
    return { ...p, assessment, status: unknown ? 'Verification required' : hard || score >= policy.review || ml >= policy.ml ? 'Review required' : 'Routine' };
  });
}
export const driverText = ([i, v]: [number, number]) => ({ name: FEATURES[i] ?? 'Unknown', up: v > 0, strength: Math.abs(v) });
/** Queue order: whichever of the two signals is stronger, then amount. */
export const priority = (p: Payment) => p.assessment ? Math.max(p.assessment.ml, p.assessment.score * .6) : 0;
export function stats(payments: Payment[]) {
  const open = payments.filter(p => p.status === 'Review required' || p.status === 'Verification required' || p.status === 'In review'), sum = (l: Payment[], f: (p: Payment) => number) => l.reduce((s, p) => s + f(p), 0);
  return { count: payments.length, screened: payments.filter(p => p.assessment).length, total: sum(payments, p => p.amount), flagged: open.length, exposure: sum(open, p => p.amount), high: open.filter(p => p.assessment?.band === 'High').length, prevented: sum(payments, p => p.prevented), resolved: payments.filter(p => p.status === 'Resolved').length, routine: payments.filter(p => p.status === 'Routine').length };
}
export type Metrics = { tp: number; fp: number; tn: number; fn: number; precision: number; recall: number; fpr: number; reviews: number; valueShare: number };
export function measure(list: Payment[], pick: (p: Payment) => boolean): Metrics {
  let tp = 0, fp = 0, tn = 0, fn = 0, value = 0, all = 0;
  for (const p of list) { const y = pick(p); if (p.truth) { all += p.improper; if (y) { tp++; value += p.improper; } else fn++; } else if (y) fp++; else tn++; }
  return { tp, fp, tn, fn, precision: tp / (tp + fp || 1), recall: tp / (tp + fn || 1), fpr: fp / (fp + tn || 1), reviews: tp + fp, valueShare: value / (all || 1) };
}
export const RULES = ['C02', 'C03', 'C04'];
export function benchmark(count: number, seed: number, policy: Policy) {
  const list = screen(generate(count, seed, 'BENCH'), policy), rules = measure(list, p => flagged(p, RULES));
  // Same workload: the model may review exactly as many payments as the rules did.
  const top = new Set([...list].sort((a, b) => b.assessment!.ml - a.assessment!.ml).slice(0, rules.reviews).map(p => p.id));
  const kinds = [...new Set(list.filter(p => p.truth).map(p => p.scenario))].map(kind => { const l = list.filter(p => p.scenario === kind); return { kind, count: l.length, rules: l.filter(p => flagged(p, RULES)).length, model: l.filter(p => top.has(p.id)).length, workflow: l.filter(p => p.status !== 'Routine').length }; }).sort((a, b) => b.count - a.count);
  return { count, seed, policy: policy.version, modelVersion: model.version, prevalence: list.filter(p => p.truth).length, rules, model: measure(list, p => top.has(p.id)), workflow: measure(list, p => p.status !== 'Routine'), kinds };
}
export function impact(baseline:number,addressable:number,coverage:number,effectiveness:number,cost:number){const gross=baseline*addressable/100*coverage/100*effectiveness/100;return {gross,net:gross-cost}}
export const columns=['id','program','payee','invoice','amount','authorized','date','evidence','changed','tax','anomaly'] as const;
export function parseCSV(text:string,batch:string,existing:Set<string>):{rows:Payment[];errors:string[]}{
 const lines=text.trim().split(/\r?\n/).filter(Boolean); const errors:string[]=[];const rows:Payment[]=[];const seen=new Set(existing);
 const csv=(s:string)=>{const out:string[]=[];let value='',quoted=false;for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='"'){if(quoted&&s[i+1]==='"'){value+='"';i++}else quoted=!quoted;}else if(ch===','&&!quoted){out.push(value.trim());value=''}else value+=ch;}if(quoted)throw new Error('Unclosed CSV quote');out.push(value.trim());return out;};
 if(!lines.length)return {rows,errors:['Empty file']};
 let headers:string[];try{headers=csv(lines[0]).map(x=>x.replace(/^\uFEFF/,''));}catch{return{rows,errors:['Invalid header']}}
 if(!columns.every(c=>headers.includes(c)))return{rows,errors:['Required columns: '+columns.join(', ')]};
 for(let i=1;i<lines.length;i++){try{const v=csv(lines[i]);if(v.length!==headers.length)throw new Error('Column count mismatch');const get=(key:string)=>v[headers.indexOf(key)],bool=(key:string)=>get(key).toLowerCase()==='true';const id=get('id'),program=get('program') as Program,evidence=get('evidence') as Evidence;const n=Number(get('amount')),auth=Number(get('authorized')),amount=Math.round(n*100),authorized=Math.round(auth*100);
 if(!/^[A-Za-z0-9_-]{1,60}$/.test(id)||seen.has(id))throw new Error('Invalid or repeated payment ID');
 if(!programs.includes(program)||!evidences.includes(evidence))throw new Error('Invalid program or evidence state');
 if(!/^PAYEE-[A-Za-z0-9_-]+$/.test(get('payee'))||!/^INV-[A-Za-z0-9_-]+$/.test(get('invoice')))throw new Error('Use synthetic PAYEE- and INV- tokens only');
 if(!get('amount')||!get('authorized')||!Number.isFinite(n)||!Number.isFinite(auth)||amount<=0||authorized<0||!Number.isSafeInteger(amount)||!Number.isSafeInteger(authorized))throw new Error('Invalid dollar amount');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(get('date'))||!Number.isFinite(Date.parse(get('date')))||new Date(get('date')).toISOString().slice(0,10)!==get('date'))throw new Error('Invalid date');
 if(!['changed','tax','anomaly'].every(k=>['true','false'].includes(get(k).toLowerCase())))throw new Error('Boolean fields must be true or false');
 seen.add(id);rows.push({id,batch,program,payee:get('payee'),invoice:get('invoice'),amount,authorized,date:get('date'),evidence,changed:bool('changed'),tax:bool('tax'),anomaly:bool('anomaly'),truth:false,scenario:'Imported',improper:0,src:-1,status:'Unscreened',outcome:'Pending',prevented:0,note:''});
 }catch(e){errors.push('Row '+(i+1)+': '+(e as Error).message)}}return{rows,errors};
}
export function download(name:string,content:string,type='text/plain'){const blob=new Blob([content],{type});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500);}
const cell=(x:unknown)=>{let v=String(x??'');if(/^[=+@-]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';};
export function exportPayments(payments:Payment[]){return ['id,program,payee,invoice,amount_usd,authorized_usd,risk,coverage,rules_score,model_risk_pct,status,outcome,simulated_prevented_usd',...payments.map(p=>[p.id,p.program,p.payee,p.invoice,p.amount/100,p.authorized/100,p.assessment?.band,p.assessment?.coverage,p.assessment?.score,p.assessment?.ml,p.status,p.outcome,p.prevented/100].map(cell).join(','))].join('\n')}
