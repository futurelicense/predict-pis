import { controlsOf, currency, defaultPolicy, screen, type Payment } from './engine.ts';
// Landing page examples. The payees are fictional on purpose, so no real organization is shown with a problem.
// The results are not scripted: each example goes through the same screening as the workspace.
const make = (id: string, p: Partial<Payment> & Pick<Payment, 'payee' | 'invoice' | 'amount' | 'date'>): Payment => ({ id, batch: 'EXAMPLE', program: 'Vendor payments', authorized: p.amount, evidence: 'Verified', changed: false, tax: true, anomaly: false, truth: false, scenario: 'Imported', improper: 0, src: -1, status: 'Unscreened', outcome: 'Pending', prevented: 0, note: '', ...p });
const source = [
  { key: 'duplicate', label: 'Billed twice', lead: 'The payee name and invoice number are each slightly off, so an exact-match rule sees two different bills.', payments: [
    make('Earlier payment', { payee: 'NORTHFIELD MEDICAL SUPPLY INC', invoice: 'INV-2504821', amount: 1_845_000, date: '2025-08-04' }),
    make('This payment', { payee: 'NORTHFEILD MEDICAL SUPPLY INC', invoice: 'INV-2504812', amount: 1_845_000, date: '2025-08-19' })] },
  { key: 'split', label: 'Split bill', lead: 'Three bills in one day, each just under the $10,000 limit that would need another approval.', payments: [
    make('Same day, first', { payee: 'HARBOR OFFICE INTERIORS LLC', invoice: 'INV-2517730', amount: 964_000, date: '2025-09-12' }),
    make('Same day, second', { payee: 'HARBOR OFFICE INTERIORS LLC', invoice: 'INV-2517731', amount: 948_000, date: '2025-09-12' }),
    make('This payment', { payee: 'HARBOR OFFICE INTERIORS LLC', invoice: 'INV-2517732', amount: 981_000, date: '2025-09-12' })] },
  { key: 'missing', label: 'No paperwork', lead: 'Nothing looks wrong, but the supporting record never arrived. Missing never counts as passed.', payments: [
    make('This payment', { program: 'Public grants', payee: 'LAKESIDE HOUSING COALITION', invoice: 'INV-2533108', amount: 7_420_000, date: '2025-10-02', evidence: 'Missing' })] },
  { key: 'ordinary', label: 'Ordinary bill', lead: 'Most payments are fine. They should move on without waiting in a queue.', payments: [
    make('This payment', { payee: 'CEDAR RIDGE LABORATORIES INC', invoice: 'INV-2541966', amount: 2_317_550, date: '2025-10-21' })] },
];
export const examples = source.map(({ payments, ...rest }) => {
  const done = screen(payments, defaultPolicy), payment = done[done.length - 1], controls = controlsOf(payment);
  return { ...rest, payment, earlier: done.slice(0, -1), raised: controls.filter(c => c.result === 'Flag' || c.result === 'Unknown'), passed: controls.filter(c => c.result === 'Pass').length, total: controls.length, amount: currency(payment.amount) };
});
export const verdict = (p: Payment) => p.status === 'Routine' ? { title: 'Cleared for normal processing', tone: 'ok' } : p.status === 'Verification required' ? { title: 'Held until the evidence is checked', tone: 'wait' } : { title: 'Held for a person to review', tone: 'stop' };
