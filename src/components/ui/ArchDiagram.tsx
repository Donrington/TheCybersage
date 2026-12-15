'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ARCH_KIND_LABEL, type ArchDiagram, type ArchNode } from '@/content/architecture';
import './arch.css';

/**
 * A system diagram drawn like a sheet in a drawing set. Shared by the Work X-ray and the AI architect.
 *
 * Layout: columns are the path of a request (left to right), rows sit side by side. When the box is narrower than
 * 520px the grid turns on its side (columns run top to bottom), so labels stay readable on a phone.
 * Motion (when `run` flips on and motion is allowed): every edge draws itself, nodes settle in just behind the lines
 * reaching them, then small packets travel the solid edges. Reduced motion: drawn at once, no packets.
 */

const NODE_W = 200;
const NODE_H = 78;
const PAD = 28;
const STEP_MAIN = 270; // between columns, along the request path
const STEP_CROSS = 140; // between rows
const STEP_CROSS_V = 222; // between rows when turned on its side (rows sit across the width)
const STEP_MAIN_V = 150;

interface Placed extends ArchNode {
  cx: number;
  cy: number;
}

function layout(d: ArchDiagram, vertical: boolean) {
  const cols = Math.max(1, ...d.nodes.map((n) => n.col + 1));
  const rows = Math.max(1, ...d.nodes.map((n) => n.row + 1));
  const placed = new Map<string, Placed>();
  for (const n of d.nodes) {
    const cx = vertical ? PAD + NODE_W / 2 + n.row * STEP_CROSS_V : PAD + NODE_W / 2 + n.col * STEP_MAIN;
    const cy = vertical ? PAD + NODE_H / 2 + n.col * STEP_MAIN_V : PAD + NODE_H / 2 + n.row * STEP_CROSS;
    placed.set(n.id, { ...n, cx, cy });
  }
  const width = vertical ? PAD * 2 + NODE_W + (rows - 1) * STEP_CROSS_V : PAD * 2 + NODE_W + (cols - 1) * STEP_MAIN;
  const height = vertical ? PAD * 2 + NODE_H + (cols - 1) * STEP_MAIN_V : PAD * 2 + NODE_H + (rows - 1) * STEP_CROSS;
  return { placed, width, height };
}

/** An elbow path between two nodes, leaving and entering on the sides that face each other. */
function route(a: Placed, b: Placed, vertical: boolean) {
  const hw = NODE_W / 2;
  const hh = NODE_H / 2;
  const sameBand = vertical ? a.col === b.col : a.col === b.col;
  if (!vertical) {
    if (!sameBand) {
      const dir = Math.sign(b.cx - a.cx);
      const sx = a.cx + dir * hw;
      const ex = b.cx - dir * hw;
      const mx = (sx + ex) / 2;
      const d = a.cy === b.cy ? `M ${sx} ${a.cy} H ${ex}` : `M ${sx} ${a.cy} H ${mx} V ${b.cy} H ${ex}`;
      return { d, lx: a.cy === b.cy ? mx : mx + 10, ly: a.cy === b.cy ? a.cy - 10 : (a.cy + b.cy) / 2 + 4, anchor: a.cy === b.cy ? ('middle' as const) : ('start' as const) };
    }
    const dir = Math.sign(b.cy - a.cy);
    const sy = a.cy + dir * hh;
    const ey = b.cy - dir * hh;
    return { d: `M ${a.cx} ${sy} V ${ey}`, lx: a.cx + 10, ly: (sy + ey) / 2 + 4, anchor: 'start' as const };
  }
  if (!sameBand) {
    const dir = Math.sign(b.cy - a.cy);
    const sy = a.cy + dir * hh;
    const ey = b.cy - dir * hh;
    const my = (sy + ey) / 2;
    const d = a.cx === b.cx ? `M ${a.cx} ${sy} V ${ey}` : `M ${a.cx} ${sy} V ${my} H ${b.cx} V ${ey}`;
    return { d, lx: a.cx === b.cx ? a.cx + 10 : (a.cx + b.cx) / 2, ly: a.cx === b.cx ? (sy + ey) / 2 + 4 : my - 10, anchor: a.cx === b.cx ? ('start' as const) : ('middle' as const) };
  }
  const dir = Math.sign(b.cx - a.cx);
  const sx = a.cx + dir * hw;
  const ex = b.cx - dir * hw;
  return { d: `M ${sx} ${a.cy} H ${ex}`, lx: (sx + ex) / 2, ly: a.cy - 10, anchor: 'middle' as const };
}

/** Order nodes by distance along the request path so the drawing reads left to right. */
const stage = (n: ArchNode) => n.col * 3 + n.row * 0.6;

export function ArchDiagramView({
  diagram,
  run,
  animate = true,
  label,
  className = '',
}: {
  diagram: ArchDiagram;
  /** Start drawing. Before this the sheet is blank (only when animating). */
  run: boolean;
  animate?: boolean;
  /** Accessible name, e.g. "System diagram of Slotwise". */
  label: string;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [vertical, setVertical] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setVertical(e.contentRect.width < 520));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { placed, width, height } = useMemo(() => layout(diagram, vertical), [diagram, vertical]);
  const order = useMemo(() => {
    const byStage = [...diagram.nodes].sort((a, b) => stage(a) - stage(b)).map((n) => n.id);
    return new Map(byStage.map((id, i) => [id, i]));
  }, [diagram]);

  const edges = diagram.edges
    .map((e, i) => {
      const a = placed.get(e.from);
      const b = placed.get(e.to);
      if (!a || !b || a.id === b.id) return null;
      const r = route(a, b, vertical);
      // An edge starts drawing as its source node lands.
      const delay = 0.12 + (order.get(a.id) ?? 0) * 0.11 + 0.18;
      return { ...e, ...r, i, delay };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);

  const describe = `${label}. ${diagram.nodes.map((n) => n.label).join(', ')}.`;

  return (
    <div ref={hostRef} className={`arch ${className}`} data-run={run || !animate ? '' : undefined} data-animate={animate ? '' : undefined}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={describe} preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id={`arch-arrow-${uid}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </marker>
        </defs>

        <g className="arch-edges">
          {edges.map((e) => (
            <g key={e.i} className="arch-edge-g" style={{ '--d': `${e.delay}s` } as React.CSSProperties}>
              <path
                id={`arch-p-${uid}-${e.i}`}
                d={e.d}
                pathLength={1}
                className={`arch-edge${e.dashed ? ' is-dashed' : ''}`}
                markerEnd={`url(#arch-arrow-${uid})`}
              />
              {e.label && (
                <text x={e.lx} y={e.ly} className="arch-edge-label" textAnchor={e.anchor}>
                  {e.label.toUpperCase()}
                </text>
              )}
              {animate && run && !e.dashed && (
                <circle r="3.2" className="arch-packet">
                  <animateMotion dur={`${2.2 + (e.i % 3) * 0.5}s`} begin={`${e.delay + 0.9}s`} repeatCount="indefinite" rotate="auto">
                    <mpath href={`#arch-p-${uid}-${e.i}`} />
                  </animateMotion>
                </circle>
              )}
            </g>
          ))}
        </g>

        <g className="arch-nodes">
          {[...placed.values()].map((n) => {
            const x = n.cx - NODE_W / 2;
            const y = n.cy - NODE_H / 2;
            return (
              <g
                key={n.id}
                className={`arch-node is-${n.kind}`}
                style={{ '--d': `${0.12 + (order.get(n.id) ?? 0) * 0.11}s` } as React.CSSProperties}
              >
                <rect x={x} y={y} width={NODE_W} height={NODE_H} className="arch-box" />
                {n.kind === 'data' && <line x1={x} x2={x + NODE_W} y1={y + 8} y2={y + 8} className="arch-rule" />}
                {n.kind === 'ai' && <path d={`M ${x + NODE_W - 16} ${y} L ${x + NODE_W} ${y} L ${x + NODE_W} ${y + 16}`} className="arch-tick" />}
                <text x={x + 12} y={y + (n.kind === 'data' ? 24 : 20)} className="arch-kind">
                  {ARCH_KIND_LABEL[n.kind]}
                </text>
                <text x={x + 12} y={y + 46} className="arch-label">
                  {n.label.length > 18 ? `${n.label.slice(0, 17)}…` : n.label}
                </text>
                {n.sub && (
                  <text x={x + 12} y={y + 66} className="arch-sub">
                    {n.sub.length > 25 ? `${n.sub.slice(0, 24)}…` : n.sub}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
