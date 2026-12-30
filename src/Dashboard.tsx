import type { ReactNode } from 'react';
import { ArrowRight, ChevronRight, Play, Plus, ScanSearch } from 'lucide-react';
import { currency, isHeld, money, priority, programs, whyHeld, type Payment, type Status } from './engine.ts';
import type { DB } from './store.ts';
import { RiskMap } from './RiskMap.tsx';
import { Button, Pill } from './ui.tsx';

export type Jump = (route: 'payments' | 'review', filter?: { reason?: string; status?: Status[]; label?: string }) => void;
const WAITING: Status[] = ['Review required', 'Verification required'], total = (l: Payment[]) => l.reduce((s, p) => s + p.amount, 0), many = (n: number, one: string, more = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : more}`;
const ago = (iso: string) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
type Props = { db: DB; visible: Payment[]; program: string; setProgram: (p: string) => void; canOperate: boolean; inspect: (id: string) => void; jump: Jump; screenAll: () => void; go: (r: 'batches' | 'audit') => void; startRun: () => void; run: ReactNode };

export function Dashboard({ db, visible, program, setProgram, canOperate, inspect, jump, screenAll, go, startRun, run }: Props) {
  const by = (...s: Status[]) => visible.filter(p => s.includes(p.status)), fresh = by('Unscreened'), through = by('Routine'), waiting = by(...WAITING), deciding = by('In review'), decided = by('Resolved'), held = visible.filter(isHeld);
  const role = db.role, active = db.sim && db.sim.status !== 'complete', where = program === 'All programs' ? '' : ' in ' + program.toLowerCase();
  const headline = role === 'Approver' && deciding.length ? `${many(deciding.length, 'case needs', 'cases need')} your decision` : fresh.length && (role === 'Payment operator' || !waiting.length) ? `${many(fresh.length, 'payment has', 'payments have')} not been screened` : waiting.length ? `${many(waiting.length, 'payment needs', 'payments need')} review` : deciding.length ? `${many(deciding.length, 'case is', 'cases are')} waiting for an approver` : 'Nothing is waiting';
  const rank = (l: Payment[]) => [...l].sort((a, b) => priority(b) - priority(a) || b.amount - a.amount);
  const queue = role === 'Approver' ? { title: 'Waiting for your decision', list: rank(deciding), act: 'Decide', empty: 'No analyst has sent you a case yet.', all: () => jump('review', { status: ['In review'], label: 'Waiting for an approver' }) }
    : role === 'Auditor' ? { title: 'Latest decisions', list: [...decided].sort((a, b) => (b.decisionAt ?? '').localeCompare(a.decisionAt ?? '')), act: 'Read', empty: 'No decisions have been recorded yet.', all: () => jump('payments', { status: ['Resolved'], label: 'Decided' }) }
      : { title: role === 'Risk analyst' ? 'Review these first' : 'Highest risk on hold', list: rank(waiting), act: role === 'Risk analyst' ? 'Review' : 'Open', empty: fresh.length ? 'Screen the new payments to see which ones need review.' : 'Every screened payment has been dealt with.', all: () => jump('review', { status: WAITING, label: 'Waiting for an analyst' }) };
  const counts = new Map<string, Payment[]>(); for (const p of held) { const k = whyHeld(p)!.label; counts.set(k, [...counts.get(k) ?? [], p]); }
  const reasons = [...counts].sort((a, b) => b[1].length - a[1].length), most = reasons[0]?.[1].length ?? 1;
  const found = decided.filter(p => p.outcome === 'Confirmed improper' || p.outcome === 'Corrected').length, cleared = decided.filter(p => p.outcome === 'Legitimate').length, open = decided.length - found - cleared, prevented = decided.reduce((s, p) => s + p.prevented, 0);
  const stages: { name: string; list: Payment[]; tone: string; open: () => void }[] = [
    ...(fresh.length ? [{ name: 'Not screened', list: fresh, tone: 'fresh', open: () => jump('payments', { status: ['Unscreened'], label: 'Not screened' }) }] : []),
    { name: 'Went through', list: through, tone: 'through', open: () => jump('payments', { status: ['Routine'], label: 'Went through' }) },
    { name: 'Waiting for an analyst', list: waiting, tone: 'waiting', open: () => jump('review', { status: WAITING, label: 'Waiting for an analyst' }) },
    { name: 'Waiting for an approver', list: deciding, tone: 'deciding', open: () => jump('review', { status: ['In review'], label: 'Waiting for an approver' }) },
    { name: 'Decided', list: decided, tone: 'decided', open: () => jump('payments', { status: ['Resolved'], label: 'Decided' }) }];
  return <div className="dash">
    <header className="d-head"><div><h1>{headline}{where}</h1><p>{held.length ? <><b>{money(total(held))}</b> is on hold out of <b>{money(total(visible))}</b> proposed.</> : <>{many(visible.length, 'payment')} worth {money(total(visible))} in this view.</>}</p></div>
      <div className="d-actions">{fresh.length > 0 && canOperate && <Button variant="primary" onClick={screenAll}><ScanSearch size={16} /> Screen new payments</Button>}<Button disabled={!canOperate} onClick={() => go('batches')}><Plus size={16} /> Add payments</Button>{!active && <Button variant={fresh.length ? '' : 'primary'} disabled={!canOperate} onClick={startRun}><Play size={16} /> Start simulation</Button>}</div></header>
    <div className="d-programs" role="group" aria-label="Filter by program">{['All programs', ...programs].map(p => <button key={p} aria-pressed={program === p} onClick={() => setProgram(p)}>{p}</button>)}</div>

    {run}
    <section className="d-flow" aria-label="Where every payment stands"><div className="d-bar" aria-hidden="true">{stages.filter(s => s.list.length).map(s => <span key={s.name} className={s.tone} style={{ flexGrow: s.list.length }} />)}</div>
      <div className="d-stages">{stages.map(s => <button key={s.name} onClick={s.open} className={s.tone}><span><i />{s.name}</span><strong>{s.list.length.toLocaleString()}</strong><small>{money(total(s.list))}</small></button>)}</div></section>

    <div className="d-grid"><section className="d-card d-wide"><div className="d-title"><h2>{queue.title}</h2>{queue.list.length > 6 && <button className="link" onClick={queue.all}>See all {queue.list.length} <ArrowRight size={14} /></button>}</div>
      {queue.list.length ? <ul className="d-queue">{queue.list.slice(0, 6).map(p => { const why = whyHeld(p); return <li key={p.id}><button onClick={() => inspect(p.id)} aria-label={`${queue.act} ${p.payee}, ${currency(p.amount)}, ${why?.label ?? p.status}`}><span className="q-main"><b>{p.payee}</b><small>{role === 'Auditor' ? p.note : <><em>{why?.label}</em> {why?.detail}</>}</small></span><span className="q-amount">{currency(p.amount)}</span>{role === 'Auditor' ? <span className="q-risk"><Pill value={p.outcome} /></span> : <span className="q-risk"><span className="meter"><i style={{ width: p.assessment!.ml + '%' }} /></span><small>{p.assessment!.ml < 1 ? 'Under 1' : Math.round(p.assessment!.ml)}% model risk</small></span>}<span className="q-act">{queue.act}<ChevronRight size={16} /></span></button></li>; })}</ul>
        : <div className="d-empty"><p>{queue.empty}</p>{canOperate && !active && <Button onClick={startRun}><Play size={15} /> Start simulation</Button>}</div>}</section>
      <section className="d-card"><div className="d-title"><h2>Why payments are held</h2></div>{reasons.length ? <><ul className="d-reasons">{reasons.map(([label, l]) => <li key={label}><button onClick={() => jump('review', { reason: label, label })}><span>{label}</span><b>{l.length}</b><span className="track"><i style={{ width: l.length / most * 100 + '%' }} /></span></button></li>)}</ul><small className="d-foot">Main reason for each of the {held.length} on hold. Choose one to see its payments.</small></> : <div className="d-empty"><p>No payments are on hold.</p></div>}</section></div>

    <div className="d-grid"><section className="d-card d-wide"><div className="d-title"><h2>Risk against amount</h2><small>Large and risky payments sit top right. Select a dot to open it.</small></div>{held.length ? <RiskMap held={held} threshold={db.policy.ml} inspect={inspect} /> : <div className="d-empty"><p>Held payments will appear here.</p></div>}</section>
      <section className="d-card"><div className="d-title"><h2>What reviews found</h2></div>{decided.length ? <div className="d-found"><strong>{found} of {decided.length}</strong><p>reviewed payments were improper or needed correcting.</p><div className="d-bar" aria-hidden="true">{found > 0 && <span className="bad-part" style={{ flexGrow: found }} />}{cleared > 0 && <span className="ok-part" style={{ flexGrow: cleared }} />}{open > 0 && <span className="fresh" style={{ flexGrow: open }} />}</div><dl><div><dt><i className="bad-part" />Improper or corrected</dt><dd>{found}</dd></div><div><dt><i className="ok-part" />Legitimate</dt><dd>{cleared}</dd></div>{open > 0 && <div><dt><i className="fresh" />Unresolved</dt><dd>{open}</dd></div>}<div><dt>Simulated amount prevented</dt><dd>{money(prevented)}</dd></div></dl></div> : <div className="d-empty"><p>Results appear once an approver closes the first case.</p></div>}</section></div>

    <section className="d-card"><div className="d-title"><h2>Latest activity</h2><button className="link" onClick={() => go('audit')}>Full log <ArrowRight size={14} /></button></div><ul className="d-log">{db.audit.slice(0, 5).map(a => <li key={a.id}><time dateTime={a.time}>{ago(a.time)}</time><span><b>{a.action}</b> {a.detail}</span><small>{a.actor}</small></li>)}</ul></section>
  </div>;
}
