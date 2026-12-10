"use client";

import { useRef } from "react";
import type { Axis } from "@/content/medquery";

type Props = {
  axes: (Axis & { value: number })[];
  onChange: (code: string, value: number) => void;
};

const W = 590;
const H = 380;
const CX = W / 2;
const CY = H / 2 + 4;
const R = 122;

/** Drag a point along its axis (or use the arrow keys) to set its value. */
export function Radar({ axes, onChange }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const n = axes.length;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const point = (i: number, t: number) => [CX + Math.cos(angle(i)) * R * t, CY + Math.sin(angle(i)) * R * t] as const;

  function valueFromPointer(e: React.PointerEvent, i: number, max: number) {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const dx = p.x - CX;
    const dy = p.y - CY;
    const t = (dx * Math.cos(angle(i)) + dy * Math.sin(angle(i))) / R;
    return Math.round(Math.min(1, Math.max(0, t)) * max);
  }

  if (n === 0) {
    return (
      <div className="grid h-full min-h-[300px] place-items-center p-6 text-center text-sm text-foreground/70">
        Switch on an axis to start drawing.
      </div>
    );
  }

  const shape = axes.map((a, i) => point(i, a.value / a.max).join(",")).join(" ");
  const rings = [1 / 3, 2 / 3, 1];

  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="block w-full touch-none select-none" role="group" aria-label="Radar chart">
      {/* grid */}
      {rings.map((r) => (
        <polygon
          key={r}
          points={axes.map((_, i) => point(i, r).join(",")).join(" ")}
          fill="none"
          stroke="#000"
          strokeOpacity={r === 1 ? 0.35 : 0.15}
          strokeWidth={1}
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, 1);
        return <line key={a.code} x1={CX} y1={CY} x2={x} y2={y} stroke="#000" strokeOpacity={0.15} />;
      })}

      {/* the shape */}
      {n >= 3 ? (
        <polygon points={shape} fill="var(--main)" fillOpacity={0.45} stroke="#000" strokeWidth={2} strokeLinejoin="round" />
      ) : (
        axes.map((a, i) => {
          const [x, y] = point(i, a.value / a.max);
          return <line key={a.code} x1={CX} y1={CY} x2={x} y2={y} stroke="#000" strokeWidth={2} />;
        })
      )}

      {/* labels */}
      {axes.map((a, i) => {
        const [x, y] = point(i, 1.24);
        const cos = Math.cos(angle(i));
        const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
        return (
          <text key={a.code} x={x} y={y} textAnchor={anchor} fontSize={15} fontWeight={700} fill="#000">
            <tspan x={x} dy="-0.2em">
              {a.label}
            </tspan>
            <tspan x={x} dy="1.25em" fontFamily="Space Mono, monospace" fontWeight={400} fontSize={14}>
              {a.value}/{a.max}
            </tspan>
          </text>
        );
      })}

      {/* draggable points */}
      {axes.map((a, i) => {
        const [x, y] = point(i, a.value / a.max);
        return (
          <g key={a.code}>
            <circle
              cx={x}
              cy={y}
              r={18}
              fill="transparent"
              className="cursor-grab outline-none active:cursor-grabbing focus-visible:[stroke-dasharray:4_3] focus-visible:[stroke-width:2.5] focus-visible:[stroke:#000]"
              tabIndex={0}
              role="slider"
              aria-label={a.label}
              aria-valuemin={0}
              aria-valuemax={a.max}
              aria-valuenow={a.value}
              onPointerDown={(e) => {
                (e.target as Element).setPointerCapture(e.pointerId);
                const v = valueFromPointer(e, i, a.max);
                if (v !== null) onChange(a.code, v);
              }}
              onPointerMove={(e) => {
                if (!(e.target as Element).hasPointerCapture(e.pointerId)) return;
                const v = valueFromPointer(e, i, a.max);
                if (v !== null && v !== a.value) onChange(a.code, v);
              }}
              onKeyDown={(e) => {
                const step = e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : 0;
                if (!step) return;
                e.preventDefault();
                onChange(a.code, Math.min(a.max, Math.max(0, a.value + step)));
              }}
            />
            <circle cx={x} cy={y} r={7} fill="#000" stroke="var(--main)" strokeWidth={4} pointerEvents="none" />
          </g>
        );
      })}
    </svg>
  );
}
