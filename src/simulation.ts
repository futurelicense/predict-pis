import { controlsOf, driverText, flagged, generate, priority, RULES, screen, type Audit, type Payment } from './engine.ts';
import type { DB } from './store.ts';

export type SimSettings = { size: number; perStep: number; capacity: number; seed: number };
export type Sim = SimSettings & { id: string; status: 'running' | 'paused' | 'complete'; step: number; speed: number; stream: Payment[]; started: string; finished?: string };
export const defaultSettings: SimSettings = { size: 500, perStep: 20, capacity: 5, seed: 2026 };
export const validSim = (s: Sim) => typeof s.id === 'string' && ['running', 'paused', 'complete'].includes(s.status) && [s.size, s.perStep, s.capacity, s.step, s.speed].every(Number.isFinite) && s.perStep > 0 && s.capacity > 0 && Array.isArray(s.stream);
const event = (actor: string, action: string, detail: string, object: string): Audit => ({ id: 'EVT-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), time: new Date().toISOString(), actor: 'Simulation · ' + actor, action, detail, object });

export function start(db: DB, settings: SimSettings, speed: number): DB {
  const id = 'SIM-' + Date.now().toString(36).toUpperCase(), time = new Date().toISOString();
  const stream = generate(settings.size, settings.seed, id, db.payments);
  return { ...db, sim: { ...settings, id, status: 'running', step: 0, speed, stream, started: time }, batches: [{ id, name: 'Simulation run', count: 0, time, errors: 0, screened: true }, ...db.batches], audit: [event('System', 'Simulation started', `${settings.size} payments, seed ${settings.seed}, ${settings.capacity} reviews per step`, id), ...db.audit] };
}
function analystNote(p: Payment): string {
  const reasons = controlsOf(p).filter(c => c.result === 'Flag' || c.result === 'Unknown').map(c => c.name.toLowerCase()), up = p.assessment!.drivers.map(driverText).filter(d => d.up).slice(0, 2).map(d => d.name.toLowerCase());
  return `Model risk ${p.assessment!.ml}%.` + (reasons.length ? ` Controls raised: ${reasons.join(', ')}.` : '') + (up.length ? ` Main model signals: ${up.join(', ')}.` : '');
}
/** One tick: payments arrive, are screened, the analyst takes the riskiest, the approver closes the last tick's cases. */
export function advance(db: DB): DB {
  const sim = db.sim; if (!sim || sim.status !== 'running') return db;
  const arriving = sim.stream.slice(0, sim.perStep), stream = sim.stream.slice(sim.perStep), events: Audit[] = [];
  let payments = arriving.length ? screen([...db.payments, ...arriving], db.policy, new Set(arriving.map(p => p.id))) : db.payments;
  if (arriving.length) { const ids = new Set(arriving.map(p => p.id)), held = payments.filter(p => ids.has(p.id) && p.status !== 'Routine').length; events.push(event('System', 'Screened', `${arriving.length} payments arrived; ${held} held for review`, sim.id)); }
  const mine = payments.filter(p => p.batch === sim.id), now = new Date().toISOString();
  const closing = new Set(mine.filter(p => p.status === 'In review').map(p => p.id));
  const taking = new Set(mine.filter(p => p.status === 'Review required' || p.status === 'Verification required').sort((a, b) => priority(b) - priority(a) || b.amount - a.amount).slice(0, sim.capacity).map(p => p.id));
  payments = payments.map(p => {
    if (closing.has(p.id)) {
      // The simulated approver knows the injected answer, standing in for a completed investigation.
      const outcome = !p.truth ? 'Legitimate' as const : p.improper < p.amount ? 'Corrected' as const : 'Confirmed improper' as const, prevented = p.truth ? Math.min(p.improper, p.amount) : 0;
      events.push(event('Approver', 'Disposition recorded', `${outcome}; simulated prevented $${(prevented / 100).toLocaleString('en-US')}`, p.id));
      return { ...p, status: 'Resolved' as const, outcome, prevented, note: p.truth ? `Simulated investigation found: ${p.scenario.toLowerCase()}.` : `Simulated investigation cleared it: ${p.scenario.toLowerCase()}.`, approver: 'Simulation · Approver', decisionAt: now };
    }
    if (taking.has(p.id)) { const note = analystNote(p); events.push(event('Risk analyst', 'Review submitted', note, p.id)); return { ...p, status: 'In review' as const, note, analystNote: note, analyst: 'Simulation · Risk analyst' }; }
    return p;
  });
  const done = !stream.length && !payments.some(p => p.batch === sim.id && ['Review required', 'Verification required', 'In review'].includes(p.status));
  const next: Sim = { ...sim, stream, step: sim.step + 1, ...(done ? { status: 'complete' as const, finished: now } : {}) };
  if (done) { const r = results(payments, next); events.push(event('System', 'Simulation completed', `${r.caught} of ${r.improper} improper payments caught in ${r.reviewed} reviews`, sim.id)); }
  return { ...db, payments, sim: next, batches: db.batches.map(b => b.id === sim.id ? { ...b, count: b.count + arriving.length } : b), audit: [...events.reverse(), ...db.audit] };
}
export function results(payments: Payment[], sim: Sim) {
  const mine = payments.filter(p => p.batch === sim.id), bad = mine.filter(p => p.truth), resolved = mine.filter(p => p.status === 'Resolved'), sum = (l: Payment[]) => l.reduce((s, p) => s + p.improper, 0);
  const missed = bad.filter(p => p.status === 'Routine');
  return { arrived: mine.length, remaining: sim.stream.length, routine: mine.filter(p => p.status === 'Routine').length, waiting: mine.filter(p => p.status === 'Review required' || p.status === 'Verification required').length, inReview: mine.filter(p => p.status === 'In review').length, reviewed: resolved.length, improper: bad.length, caught: resolved.filter(p => p.truth).length, cleared: resolved.filter(p => !p.truth).length, missed: missed.length, prevented: resolved.reduce((s, p) => s + p.prevented, 0), missedValue: sum(missed), rulesCaught: bad.filter(p => flagged(p, RULES)).length, rulesReviews: mine.filter(p => flagged(p, RULES)).length };
}
/** Removes the run's payments. Its audit events stay, so the log still shows the run happened. */
export function removeRun(db: DB): DB {
  const id = db.sim?.id; if (!id) return db;
  const { sim: _, ...rest } = db;
  return { ...rest, payments: db.payments.filter(p => p.batch !== id), batches: db.batches.filter(b => b.id !== id), audit: [event('System', 'Simulation records removed', 'Payments from this run were deleted', id), ...db.audit] };
}
