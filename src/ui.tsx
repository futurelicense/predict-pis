import React from 'react';
import { CheckCircle2, type Wallet } from 'lucide-react';
export function Pill({ value }: { value: string }) { const color = ['High', 'Review required', 'Confirmed improper', 'Flag'].includes(value) ? 'red' : ['Elevated', 'Verification required', 'In review', 'Unknown', 'Pending', 'Paused'].includes(value) ? 'amber' : ['Low', 'Routine', 'Resolved', 'Legitimate', 'Corrected', 'Pass', 'Verified', 'Screened', 'Active', 'Live', 'Running', 'Complete'].includes(value) ? 'green' : 'gray'; return <span className={'pill ' + color}><i />{value}</span>; }
export function Empty({ text }: { text: string }) { return <div className="empty"><CheckCircle2 size={27} /><p>{text}</p></div>; }
export function Button({ children, onClick, variant = '', disabled = false }: { children: React.ReactNode; onClick?: () => void; variant?: string; disabled?: boolean }) { return <button type="button" className={'btn ' + variant} onClick={onClick} disabled={disabled}>{children}</button>; }
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="field"><span>{label}</span>{children}</label>; }
export function Stat({ label, value, sub, icon: Icon, color = 'teal' }: { label: string; value: string; sub: string; icon: typeof Wallet; color?: string }) { return <div className="stat"><div className="stat-top"><span>{label}</span><span className={'stat-icon ' + color}><Icon size={19} /></span></div><div className="stat-value">{value}</div><small>{sub}</small></div>; }
/** Without this, one bad record leaves a blank page with no way back. */
export class ErrorBoundary extends React.Component<{ onReset: () => void; children: React.ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() { return this.state.error ? <div className="crash" role="alert"><h1>This page stopped working</h1><p>{this.state.error.message}</p><p>Reload first. If it happens again, reset the demo: that deletes the records saved in this browser.</p><div className="inline"><Button variant="primary" onClick={() => location.reload()}>Reload</Button><Button variant="danger-outline" onClick={this.props.onReset}>Reset demo</Button></div></div> : this.props.children; }
}
