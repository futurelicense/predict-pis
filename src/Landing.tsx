import { useState } from 'react';
import { ArrowRight, Check, CircleHelp, ExternalLink, Flag, Play } from 'lucide-react';
import report from '../ml/metrics.json';
import { CONTROLS, currency } from './engine.ts';
import { examples, verdict } from './examples.ts';
import { Button } from './ui.tsx';

const PLAIN: Record<string, string> = { C01: 'Is the supporting record there?', C02: 'Has this exact bill been paid before?', C03: 'Is it more than was authorized?', C04: 'Is the payee eligible?', C05: 'Is the evidence recent?', C06: 'Did the bank destination just change?', C07: 'Is it far above the payee’s usual amount?', C08: 'Are the tax documents present?', C09: 'Does it closely resemble an earlier bill?', C10: 'Was it split to stay under a limit?', C11: 'Is the name close to a sanctioned one?' };
const STEPS = [['Payments arrive', 'Proposed payments come in as a file, or from real federal award data in this demo.'], ['Every payment is checked', 'Eleven checks look for missing evidence, repeats, overbilling and more. An unknown answer never counts as a pass.'], ['The model ranks the risk', 'A trained model compares each payment with earlier ones and shows what raised or lowered its score.'], ['An analyst reviews', 'The riskiest payments come first. The analyst records what they found and why.'], ['A second person decides', 'An approver closes the case. Every step goes into the activity log.']];

function Checker() {
  const [key, setKey] = useState(examples[0].key), e = examples.find(x => x.key === key)!, p = e.payment, v = verdict(p);
  return <div className="checker">
    <div className="checker-tabs" role="group" aria-label="Choose an example payment">{examples.map(x => <button key={x.key} aria-pressed={x.key === key} onClick={() => setKey(x.key)}>{x.label}</button>)}</div>
    <div className="voucher" aria-live="polite" key={key}>
      <div className="voucher-top"><div><small>Pay to</small><b>{p.payee}</b></div><strong>{e.amount}</strong></div>
      <dl><div><dt>Invoice</dt><dd>{p.invoice}</dd></div><div><dt>Date</dt><dd>{p.date}</dd></div><div><dt>Authorized</dt><dd>{currency(p.authorized)}</dd></div></dl>
      {e.earlier.length > 0 && <div className="voucher-earlier">{e.earlier.map(x => <div key={x.id}><span>{x.id}</span><span>{x.payee}</span><span>{x.invoice}</span><span>{currency(x.amount)}</span></div>)}</div>}
      <p className="voucher-lead">{e.lead}</p>
      <ul className="voucher-checks">{e.raised.slice(0, 3).map(c => <li key={c.id} className={c.result === 'Flag' ? 'flag' : 'unknown'}>{c.result === 'Flag' ? <Flag size={15} /> : <CircleHelp size={15} />}<span><b>{c.name}</b>{c.reason.replace(/ (Earlier payment|Same day, \w+)/, ' the $1').replace('the Earlier', 'the earlier').replace('the Same day, first', 'the first one').replace('the Same day, second', 'the second one')}</span></li>)}<li className="pass"><Check size={15} /><span><b>{e.passed} of {e.total} checks passed</b></span></li></ul>
      <div className={'verdict ' + v.tone}><div><small>Decision</small><b>{v.title}</b></div><div><small>Model risk</small><b>{p.assessment!.ml < 1 ? 'Under 1' : Math.round(p.assessment!.ml)}%</b></div></div>
    </div>
    <small className="checker-note">Fictional payees. The results come from the same engine as the workspace.</small>
  </div>;
}

export function Landing({ onSimulate, onSignIn, onFramework, signedIn }: { onSimulate: () => void; onSignIn: () => void; onFramework: () => void; signedIn: boolean }) {
  const t = report.test, n = t.rules.reviews, found = [['Basic rules', Math.round(t.rules.precision * n)], ['Trained model', Math.round(t.model_same_reviews.precision * n)]] as const;
  return <>
    <section className="l-hero"><div className="l-copy"><h1>Catch improper payments before the money leaves.</h1><p>PREDICT-PI checks each proposed public payment, explains what looks wrong, and sends the risky ones to a person. Everything else moves on.</p><div className="hero-actions"><Button variant="primary" onClick={onSimulate}><Play size={17} /> Watch it run</Button><Button onClick={onSignIn}>{signedIn ? 'Open workspace' : 'Sign in'} <ArrowRight size={17} /></Button></div><small>Research prototype. It moves no money and has no government affiliation.</small></div><Checker /></section>
    <section className="l-band"><strong>$186 billion</strong><p>Estimated improper federal payments in fiscal year 2025. That includes errors and missing paperwork, not only fraud. <a href="https://www.gao.gov/products/gao-26-108694" target="_blank" rel="noreferrer">GAO report <ExternalLink size={13} /></a></p></section>
    <section className="l-section"><h2>What happens to a payment</h2><ol className="l-steps">{STEPS.map(([h, d]) => <li key={h}><h3>{h}</h3><p>{d}</p></li>)}</ol></section>
    <section className="l-section l-tint"><div className="l-split"><div><h2>Eleven questions, asked every time</h2><p>Repeats, overbilling, ineligible payees, sanctions matches and missing evidence always go to a person, whatever the model says. Administrators set how much risk sends the rest.</p></div><ul className="l-checks">{CONTROLS.map(([id, name]) => <li key={id}><b>{PLAIN[id]}</b><small>{name}</small></li>)}</ul></div></section>
    <section className="l-section"><div className="l-split"><div><h2>More errors found with the same number of reviews</h2><p>We hid {t.improper} simulated errors among {t.payments.toLocaleString()} payments built from real award data. Each method could review {n}. The model had not seen this period before.</p></div><div className="l-bars">{found.map(([name, k], i) => <div key={name}><div><span>{name}</span><b>{k} of {t.improper} errors</b></div><div className="l-bar"><span className={i ? 'model' : ''} style={{ width: k / t.improper * 100 + '%' }} /></div></div>)}<p className="note">The errors are simulated, and the model trained on the same kinds. Expect lower results on real cases. The model is weak on diverted payments and ineligible payees, so the rules always run beside it.</p></div></div></section>
    <section className="l-section l-tint"><div className="l-split"><div><h2>What it will not do</h2><p>The framework supports a decision. It does not make one.</p></div><ul className="l-limits"><li>Release, block or recover a payment</li><li>Call anyone ineligible or fraudulent</li><li>Treat a missing answer as a clean one</li><li>Replace Treasury’s Do Not Pay service</li></ul></div></section>
    <section className="l-cta"><div><h2>See 500 payments go through it</h2><p>The simulation takes about half a minute and saves in this browser.</p></div><div className="hero-actions"><Button variant="primary" onClick={onSimulate}><Play size={17} /> Watch it run</Button><Button onClick={onFramework}>Read the method</Button></div></section>
  </>;
}
