export type Program = 'Vendor payments' | 'Public grants' | 'Institutional awards';
export const programs: Program[] = ['Vendor payments','Public grants','Institutional awards'];
export type Evidence = 'Verified' | 'Missing' | 'Stale' | 'Unavailable' | 'Ineligible';
export type Outcome = 'Pending' | 'Legitimate' | 'Corrected' | 'Confirmed improper' | 'Unresolved';
export type Status = 'Unscreened' | 'Routine' | 'Review required' | 'Verification required' | 'In review' | 'Resolved';
export type Severity = 'Low' | 'Elevated' | 'High';
export type ControlResult = {id:string; name:string; result:'Pass'|'Flag'|'Unknown'|'Not applicable'; weight:number; reason:string};
export type Policy = {version:number; review:number; high:number; duplicate:number; amount:number; missing:number; change:number; anomaly:number; tax:boolean; dualApproval:boolean};
export const defaultPolicy:Policy = {version:1,review:30,high:70,duplicate:55,amount:45,missing:35,change:25,anomaly:15,tax:true,dualApproval:true};
export type Assessment = {score:number; band:Severity; coverage:number; controls:ControlResult[]; policyVersion:number; timestamp:string};
export type Payment = {id:string; batch:string; program:Program; payee:string; invoice:string; amount:number; authorized:number; date:string; evidence:Evidence; changed:boolean; tax:boolean; anomaly:boolean; truth:boolean; status:Status; assessment?:Assessment; outcome:Outcome; prevented:number; note:string; analyst?:string; approver?:string; decisionAt?:string};
export type Audit = {id:string; time:string; actor:string; action:string; detail:string; object:string};
export type Batch = {id:string; name:string; count:number; time:string; errors:number; screened:boolean};
export type DB = {payments:Payment[]; batches:Batch[]; audit:Audit[]; policy:Policy; history:Policy[]; organization:string; role:string; seed:number};
export const dollars=(n:number)=> new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n/100);
export const currency=(n:number)=> new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2}).format(n/100);
export const money=(n:number)=> n>=100000000? '$'+(n/100000000).toFixed(2)+'M':n>=100000? '$'+(n/100000).toFixed(1)+'K':dollars(n);
export const rand=(seed:number)=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
export function generate(count:number,seed:number,batch:string, offset=0):Payment[]{
 const r=rand(seed); const a:Payment[]=[];
 for(let i=0;i<count;i++){
  const program=programs[i%3], amount=Math.round((500+r()*42000)*100); const flag=r(); const duplicate=flag<.035 && a.length>0; const existing=duplicate?a[Math.max(0, i-3)]:null;
  const badAmount=flag>=.035&&flag<.085; const ineligible=flag>=.085&&flag<.105; const missing=flag>=.105&&flag<.15; const changed=flag>=.15&&flag<.20; const stale=flag>=.20&&flag<.225; const anomaly=flag>=.225&&flag<.29;
  const p:Payment={id:'PAY-'+String(offset+i+1001).padStart(5,'0'), batch,program:existing?.program??program,payee:existing?.payee??'PAYEE-'+String(Math.floor(r()*80)+1).padStart(3,'0'),invoice:existing?.invoice??'INV-'+String(seed)+'-'+String(i+1).padStart(5,'0'),amount:existing?.amount??amount,authorized:badAmount?Math.round(amount*.62):existing?.amount??amount,date:new Date(Date.UTC(2026,11,1+Math.floor(r()*29))).toISOString().slice(0,10),evidence:ineligible?'Ineligible':missing?'Missing':stale?'Stale':'Verified',changed,tax:flag<.29?flag<.27:true,anomaly,truth:!!existing||badAmount||ineligible,status:'Unscreened',outcome:'Pending',prevented:0,note:''};a.push(p)
 }return a;
}
export function assess(p:Payment,all:Payment[],policy:Policy,duplicates?:Set<string>):Assessment{
 const key=(x:Payment)=>[x.program,x.payee,x.invoice,x.amount].join('|');
 const dup=duplicates?duplicates.has(p.id):all.some(x=>x.id!==p.id&&key(x)===key(p));
 const c:ControlResult[]=[];
 const add=(id:string,name:string,result:ControlResult['result'],weight:number,reason:string)=>c.push({id,name,result,weight:result==='Flag'||result==='Unknown'?weight:0,reason});
 add('C01','Evidence completeness',p.evidence==='Missing'||p.evidence==='Unavailable'?'Unknown':'Pass',policy.missing,p.evidence==='Missing'||p.evidence==='Unavailable'?'Required source evidence not available.':'Required evidence record present.');
 add('C02','Duplicate invoice',dup?'Flag':'Pass',policy.duplicate,dup?'Matching payee, invoice, program and proposed amount. Confirm whether reissue or duplicate.':'No exact match within this sample.');
 add('C03','Authorized amount',p.amount>p.authorized?'Flag':'Pass',policy.amount,p.amount>p.authorized?'Proposed amount exceeds authorized amount.':'Amount within authorization.');
 add('C04','Eligibility evidence',p.evidence==='Ineligible'?'Flag':p.evidence!=='Verified'?'Unknown':'Pass',p.evidence==='Ineligible'?75:20,p.evidence==='Ineligible'?'Simulated evidence indicates ineligibility; authorized review required.':p.evidence==='Verified'?'Simulated eligibility check passed.':'Eligibility could not be established.');
 add('C05','Data freshness',p.evidence==='Stale'?'Unknown':p.evidence==='Unavailable'?'Unknown':'Pass',20,p.evidence==='Stale'?'Source evidence is stale.':p.evidence==='Unavailable'?'Source is unavailable.':'No freshness exception in sample.');
 add('C06','Destination change',p.changed?'Flag':'Pass',policy.change,p.changed?'Recent destination token change; independently verify.':'No simulated destination change.');
 add('C07','Anomaly indicators',p.anomaly?'Flag':'Pass',policy.anomaly,p.anomaly?'Unusual pattern in synthetic data; review context.':'No injected anomaly.');
 add('C08','Tax documentation',!policy.tax?'Not applicable':p.tax?'Pass':'Unknown',20,!policy.tax?'Not enabled by current policy.':p.tax?'Simulated required documentation present.':'Required tax documentation missing.');
 const score=Math.min(100,c.reduce((s,x)=>s+x.weight,0));
 const applicable=c.filter(x=>x.result!=='Not applicable'); const coverage=Math.round(100*applicable.filter(x=>x.result!=='Unknown').length/applicable.length);
 return {score,band:score>=policy.high?'High':score>=policy.review?'Elevated':'Low',coverage,controls:c,policyVersion:policy.version,timestamp:new Date().toISOString()};
}
export function screen(payments:Payment[],policy:Policy,ids?:Set<string>):Payment[]{
 const groups=new Map<string,string[]>();for(const p of payments){const k=[p.program,p.payee,p.invoice,p.amount].join('|');groups.set(k,[...(groups.get(k)??[]),p.id]);}
 const duplicates=new Set([...groups.values()].filter(x=>x.length>1).flat());
 return payments.map(p=>{if((ids&&!ids.has(p.id))||p.status==='Resolved'||p.status==='In review')return p;const assessment=assess(p,payments,policy,duplicates);
 const unknown=assessment.controls.some(c=>c.result==='Unknown');const flag=assessment.controls.some(c=>c.result==='Flag');
 return {...p,assessment,status:unknown?'Verification required':flag||assessment.band!=='Low'?'Review required':'Routine'};});
}
export function initialDB():DB{const payments=screen(generate(120,42,'BATCH-001'),defaultPolicy);return {payments,batches:[{id:'BATCH-001',name:'December synthetic sample',count:120,time:'2026-12-30T09:00:00.000Z',errors:0,screened:true}],audit:[{id:'EVT-001',time:'2026-12-30T09:00:00.000Z',actor:'Demo system',action:'Screened',detail:'120 synthetic proposals screened under policy v1',object:'BATCH-001'}],policy:defaultPolicy,history:[defaultPolicy],organization:'Public Finance Lab',role:'Risk analyst',seed:42};}
export function stats(payments:Payment[]){
 const screened=payments.filter(p=>p.assessment), flagged=payments.filter(p=>['Review required','Verification required','In review'].includes(p.status));
 return {count:payments.length,screened:screened.length,total:payments.reduce((s,p)=>s+p.amount,0),flagged:flagged.length,exposure:flagged.reduce((s,p)=>s+p.amount,0),high:flagged.filter(p=>p.assessment?.band==='High').length,prevented:payments.reduce((s,p)=>s+p.prevented,0),resolved:payments.filter(p=>p.status==='Resolved').length,routine:payments.filter(p=>p.status==='Routine').length};
}
export function benchmark(count:number,seed:number,policy:Policy){
 const raw=generate(count,seed,'BENCHMARK');const assessed=screen(raw,policy);const result=(fn:(p:Payment)=>boolean)=>{let tp=0,fp=0,tn=0,fnc=0;for(const p of assessed){const pred=fn(p);if(pred&&p.truth)tp++;else if(pred&&!p.truth)fp++;else if(!pred&&p.truth)fnc++;else tn++;}return{tp,fp,tn,fn:fnc,precision:tp/(tp+fp||1),recall:tp/(tp+fnc||1),fpr:fp/(fp+tn||1),reviews:tp+fp};};
 return {count,seed,policy:policy.version,baseline:result(p=>!!p.assessment?.controls.some(x=>['C02','C03','C04'].includes(x.id)&&x.result==='Flag')),hybrid:result(p=>p.status==='Review required'||p.status==='Verification required'),prevalence:assessed.filter(p=>p.truth).length};
}
export function impact(baseline:number,addressable:number,coverage:number,effectiveness:number,cost:number){const gross=baseline*addressable/100*coverage/100*effectiveness/100;return {gross,net:gross-cost}}
export const columns=['id','program','payee','invoice','amount','authorized','date','evidence','changed','tax','anomaly'] as const;
export function parseCSV(text:string,batch:string,existing:Set<string>):{rows:Payment[];errors:string[]}{
 const lines=text.trim().split(/\r?\n/).filter(Boolean); const errors:string[]=[];const rows:Payment[]=[];const seen=new Set(existing);
 const csv=(s:string)=>{const out:string[]=[];let value='',quoted=false;for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='"'){if(quoted&&s[i+1]==='"'){value+='"';i++}else quoted=!quoted;}else if(ch===','&&!quoted){out.push(value.trim());value=''}else value+=ch;}if(quoted)throw new Error('Unclosed CSV quote');out.push(value.trim());return out;};
 if(!lines.length)return {rows,errors:['Empty file']};
 let headers:string[];try{headers=csv(lines[0]).map(x=>x.replace(/^\uFEFF/,''));}catch{return{rows,errors:['Invalid header']}}
 if(!columns.every(c=>headers.includes(c)))return{rows,errors:['Required columns: '+columns.join(', ')]};
 for(let i=1;i<lines.length;i++){try{const v=csv(lines[i]);if(v.length!==headers.length)throw new Error('Column count mismatch');const get=(key:string)=>v[headers.indexOf(key)];const id=get('id'),program=get('program') as Program,evidence=get('evidence') as Evidence;const n=Number(get('amount')),auth=Number(get('authorized')),amount=Math.round(n*100),authorized=Math.round(auth*100);
 if(!/^[A-Za-z0-9_-]{1,60}$/.test(id)||seen.has(id))throw new Error('Invalid or repeated payment ID');
 if(!programs.includes(program)||!['Verified','Missing','Stale','Unavailable','Ineligible'].includes(evidence))throw new Error('Invalid program or evidence state');
 if(!/^PAYEE-[A-Za-z0-9_-]+$/.test(get('payee'))||!/^INV-[A-Za-z0-9_-]+$/.test(get('invoice')))throw new Error('Use synthetic PAYEE- and INV- tokens only');
 if(!get('amount')||!get('authorized')||!Number.isFinite(n)||!Number.isFinite(auth)||amount<=0||authorized<0||!Number.isSafeInteger(amount)||!Number.isSafeInteger(authorized))throw new Error('Invalid dollar amount');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(get('date'))||!Number.isFinite(Date.parse(get('date')))||new Date(get('date')).toISOString().slice(0,10)!==get('date'))throw new Error('Invalid date');
 if(!['changed','tax','anomaly'].every(k=>['true','false'].includes(get(k))))throw new Error('Boolean fields must be true or false');
 seen.add(id);rows.push({id,batch,program,payee:get('payee'),invoice:get('invoice'),amount,authorized,date:get('date'),evidence,changed:get('changed')==='true',tax:get('tax')==='true',anomaly:get('anomaly')==='true',truth:false,status:'Unscreened',outcome:'Pending',prevented:0,note:''});
 }catch(e){errors.push('Row '+(i+1)+': '+(e as Error).message)}}return{rows,errors};
}
export function download(name:string,content:string,type='text/plain'){const blob=new Blob([content],{type});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500);}
const cell=(x:unknown)=>{let v=String(x??'');if(/^[=+@-]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';};
export function exportPayments(payments:Payment[]){return ['id,program,payee,invoice,amount_usd,authorized_usd,risk,coverage,score,status,outcome,simulated_prevented_usd',...payments.map(p=>[p.id,p.program,p.payee,p.invoice,p.amount/100,p.authorized/100,p.assessment?.band,p.assessment?.coverage,p.assessment?.score,p.status,p.outcome,p.prevented/100].map(cell).join(','))].join('\n')}
