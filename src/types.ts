export type Program = 'Vendor payments' | 'Public grants' | 'Institutional awards';
export const programs: Program[] = ['Vendor payments', 'Public grants', 'Institutional awards'];
export type Evidence = 'Verified' | 'Missing' | 'Stale' | 'Unavailable' | 'Ineligible';
export const evidences: Evidence[] = ['Verified', 'Missing', 'Stale', 'Unavailable', 'Ineligible'];
export type Outcome = 'Pending' | 'Legitimate' | 'Corrected' | 'Confirmed improper' | 'Unresolved';
export const outcomes: Outcome[] = ['Pending', 'Legitimate', 'Corrected', 'Confirmed improper', 'Unresolved'];
export type Status = 'Unscreened' | 'Routine' | 'Review required' | 'Verification required' | 'In review' | 'Resolved';
export const statuses: Status[] = ['Unscreened', 'Routine', 'Review required', 'Verification required', 'In review', 'Resolved'];
export type Severity = 'Low' | 'Elevated' | 'High';
export type Result = 'Pass' | 'Flag' | 'Unknown' | 'Not applicable';
export type ControlResult = { id: string; name: string; result: Result; reason: string };
export type Policy = { version: number; review: number; high: number; ml: number; duplicate: number; amount: number; missing: number; change: number; anomaly: number; tax: boolean };
/** `link` is the earlier payment a duplicate control matched; `drivers` are [feature index, log-odds contribution]. */
export type Assessment = { score: number; ml: number; band: Severity; coverage: number; codes: string; policyVersion: number; timestamp: string; link?: string; drivers: [number, number][] };
export type Payment = {
  id: string; batch: string; program: Program; payee: string; invoice: string; amount: number; authorized: number; date: string;
  evidence: Evidence; changed: boolean; tax: boolean; anomaly: boolean;
  /** Simulated ground truth. Never read by the controls or the model. */
  truth: boolean; scenario: Scenario; improper: number;
  /** Row in the USAspending snapshot, or -1 for imported records. */
  src: number;
  status: Status; assessment?: Assessment; outcome: Outcome; prevented: number; note: string; analystNote?: string; analyst?: string; approver?: string; decisionAt?: string;
};
export const scenarios = ['Ordinary', 'Recurring payment', 'Reissued invoice', 'Installments', 'Approved change order', 'Legitimate account change', 'Evidence gap', 'False eligibility match', 'Shared invoice', 'Exact duplicate', 'Disguised duplicate', 'Split purchase', 'Billed over authorization', 'Undetected overbilling', 'Diverted payment', 'Ineligible payee', 'Imported'] as const;
export type Scenario = typeof scenarios[number];
/** One real award transaction: [program index, payee, amount in cents, ISO date, award id, agency, UEI]. */
export type SourceRow = [number, string, number, string, string, string, string];
export const rand = (seed: number) => () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
