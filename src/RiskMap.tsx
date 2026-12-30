import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { currency, whyHeld, type Payment } from './engine.ts';
const H = 300, L = 44, R = 16, T = 14, B = 34, WAITING = '#008f85', DECIDING = '#c9631c';
/** Held payments by amount and model risk. The nearest dot answers the pointer; a click opens it. */
export function RiskMap({ held, threshold, inspect }: { held: Payment[]; threshold: number; inspect: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(640), [hot, setHot] = useState<string | null>(null);
  useEffect(() => { const el = box.current; if (!el) return; const o = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width))); o.observe(el); return () => o.disconnect(); }, []);
  const list = held.slice(0, 600), logs = list.map(p => Math.log10(Math.max(1, p.amount / 100))), lo = Math.floor(Math.min(3, ...logs)), hi = Math.max(lo + 1, Math.ceil(Math.max(6, ...logs)));
  const x = (v: number) => L + (v - lo) / (hi - lo) * (w - L - R), y = (v: number) => T + (1 - v / 100) * (H - T - B), dots = list.map((p, i) => ({ p, cx: x(logs[i]), cy: y(p.assessment!.ml) }));
  const nearest = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let best: string | null = null, d = 34 ** 2; for (const q of dots) { const k = (q.cx - px) ** 2 + (q.cy - py) ** 2; if (k < d) { d = k; best = q.p.id; } } return best; };
  const at = dots.find(d => d.p.id === hot), tick = (n: number) => n >= 9 ? '$' + 10 ** (n - 9) + 'B' : n >= 6 ? '$' + 10 ** (n - 6) + 'M' : n >= 3 ? '$' + 10 ** (n - 3) + 'K' : '$' + 10 ** n;
  return <div className="map" ref={box}>
    <svg width={w} height={H} role="img" aria-label={`${held.length} held payments plotted by amount and model risk. The same payments are listed in the review workbench.`} style={{ cursor: hot ? 'pointer' : 'default' }} onPointerMove={e => setHot(nearest(e))} onPointerLeave={() => setHot(null)} onClick={() => hot && inspect(hot)}>
      {[0, 25, 50, 75, 100].map(v => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v}%</text></g>)}
      {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map(v => <text key={v} x={x(v)} y={H - 12} textAnchor={v === hi ? 'end' : v === lo ? 'start' : 'middle'}>{tick(v)}</text>)}
      <line x1={L} x2={w - R} y1={y(threshold)} y2={y(threshold)} className="limit" />
      {dots.map(d => <circle key={d.p.id} cx={d.cx} cy={d.cy} r={5} fill={d.p.status === 'In review' ? DECIDING : WAITING} stroke="#fff" strokeWidth={2} />)}
      {at && <circle cx={at.cx} cy={at.cy} r={8} fill={at.p.status === 'In review' ? DECIDING : WAITING} stroke="#183143" strokeWidth={2} />}
    </svg>
    {at && <div className="map-tip" style={{ left: Math.min(Math.max(at.cx, 115), w - 115), top: at.cy < 110 ? at.cy + 16 : at.cy - 12, transform: at.cy < 110 ? 'translateX(-50%)' : 'translate(-50%,-100%)' }}><b>{currency(at.p.amount)}</b><span>{at.p.payee}</span><span>{whyHeld(at.p)?.label} · {at.p.assessment!.ml}% model risk</span></div>}
    <div className="map-key"><span><i style={{ background: WAITING }} />Waiting for an analyst</span><span><i style={{ background: DECIDING }} />Waiting for an approver</span><span><i className="dash-key" />Above {threshold}%, the model alone holds a payment</span></div>
  </div>;
}
