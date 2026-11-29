import { useState } from "react";
import { ChartTooltip, type HoverState } from "./ChartCard";
import { useWidth } from "./useWidth";
import { compact, fixed, logDecades, niceTicks, tickDecimals } from "./format";
import { frontier, median } from "./pareto";

export interface Dot {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  ci?: [number, number];
}

interface Props {
  dots: Dot[];
  higherXIsBetter: boolean;
  xLabel: string;
  yLabel: string;
  formatX?: (v: number) => string;
  height?: number;
}

const INK = "#18161F";
const MUTED = "#6B6878";
const GRID = "#ECEBF0";
export const QUADRANT = "#E6F4EA";
export const FRONTIER = "#3A3842";

/**
 * Score against a cost on a log axis: the attractive quadrant (better than the median model on both axes)
 * shaded, the Pareto frontier as a dotted line through the non-dominated models, every point labelled.
 */
export default function ScatterChart({ dots, higherXIsBetter, xLabel, yLabel, formatX = compact, height = 270 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<HoverState | null>(null);
  const margin = { top: 14, right: 12, bottom: 38, left: 40 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;

  const decades = logDecades(Math.min(...dots.map((d) => d.x)), Math.max(...dots.map((d) => d.x)));
  const [x0, x1] = [Math.log10(decades[0]), Math.log10(decades[decades.length - 1])];
  const pad = 0.25; // decades of room left and right
  const x = (v: number) => margin.left + ((Math.log10(v) - (x0 - pad)) / (x1 - x0 + 2 * pad)) * plotW;
  const yTicks = niceTicks(0, Math.max(...dots.map((d) => d.ci?.[1] ?? d.y)) * 1.1, 4);
  const yMax = yTicks[yTicks.length - 1];
  const y = (v: number) => margin.top + (1 - v / yMax) * plotH;

  const mx = median(dots.map((d) => d.x));
  const my = median(dots.map((d) => d.y));
  const quadX = higherXIsBetter ? [x(mx), margin.left + plotW] : [margin.left, x(mx)];
  const onFrontier = frontier(dots, higherXIsBetter);
  const frontierDots = onFrontier.map((id) => dots.find((d) => d.id === id)!).sort((a, b) => a.x - b.x);

  // Each label takes the first of right, left, above and below of its point that stays inside the plot and
  // overlaps no other point or earlier label (text width estimated from the character count).
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = dots.map((d) => ({
    x0: x(d.x) - 7, x1: x(d.x) + 7, y0: y(d.y) - 7, y1: y(d.y) + 7,
  }));
  const placed: { id: string; lx: number; ly: number; anchor: "start" | "middle" | "end" }[] = [];
  for (const d of [...dots].sort((a, b) => b.y - a.y)) {
    const px = x(d.x);
    const py = y(d.y);
    const w = d.name.length * 6.3;
    const candidates: { lx: number; ly: number; anchor: "start" | "middle" | "end"; x0: number }[] = [
      { lx: px + 10, ly: py + 4, anchor: "start", x0: px + 10 },
      { lx: px - 10, ly: py + 4, anchor: "end", x0: px - 10 - w },
      { lx: px, ly: py - 11, anchor: "middle", x0: px - w / 2 },
      { lx: px, ly: py + 19, anchor: "middle", x0: px - w / 2 },
    ];
    const fits = (c: (typeof candidates)[number]) => {
      const box = { x0: c.x0, x1: c.x0 + w, y0: c.ly - 10, y1: c.ly + 3 };
      const inside = box.x0 >= margin.left - 2 && box.x1 <= margin.left + plotW + 2 && box.y0 >= 0 && box.y1 <= margin.top + plotH;
      return inside && !boxes.some((o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0);
    };
    const choice = candidates.find(fits) ?? candidates[0];
    boxes.push({ x0: choice.x0, x1: choice.x0 + w, y0: choice.ly - 10, y1: choice.ly + 3 });
    placed.push({ id: d.id, lx: choice.lx, ly: choice.ly, anchor: choice.anchor });
  }

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={`${yLabel} against ${xLabel}`}>
        <rect x={quadX[0]} y={margin.top} width={quadX[1] - quadX[0]} height={y(my) - margin.top} fill={QUADRANT} />
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={margin.left + plotW} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={margin.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={MUTED}>
              {fixed(t, tickDecimals(yTicks))}
            </text>
          </g>
        ))}
        {decades.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={margin.top} y2={margin.top + plotH} stroke={GRID} />
            <text x={x(t)} y={margin.top + plotH + 15} textAnchor="middle" fontSize={11} fill={MUTED}>
              {formatX(t)}
            </text>
          </g>
        ))}
        <line x1={margin.left} x2={margin.left + plotW} y1={margin.top + plotH} y2={margin.top + plotH} stroke="#C9C7D1" />
        <text x={margin.left + plotW / 2} y={height - 4} textAnchor="middle" fontSize={11} fill={MUTED}>
          {xLabel} (log scale)
        </text>
        <text transform={`translate(11 ${margin.top + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={MUTED}>
          {yLabel}
        </text>
        <polyline
          points={frontierDots.map((d) => `${x(d.x)},${y(d.y)}`).join(" ")}
          fill="none"
          stroke={FRONTIER}
          strokeWidth={1.3}
          strokeDasharray="2 3"
        />
        {dots.map((d) => {
          const px = x(d.x);
          const py = y(d.y);
          const label = placed.find((p) => p.id === d.id)!;
          const tip = (
            <>
              <div className="font-semibold">{d.name}</div>
              <div>
                {yLabel} {fixed(d.y, 3)}
                {d.ci ? ` (${fixed(d.ci[0], 3)} to ${fixed(d.ci[1], 3)})` : ""}
              </div>
              <div>
                {xLabel}: {formatX(d.x)}
              </div>
              {onFrontier.includes(d.id) ? <div className="text-muted-foreground">On the Pareto frontier</div> : null}
            </>
          );
          return (
            <g
              key={d.id}
              tabIndex={0}
              className="outline-none"
              onMouseEnter={() => setHover({ x: px, y: py - 6, content: tip })}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover({ x: px, y: py - 6, content: tip })}
              onBlur={() => setHover(null)}
            >
              {d.ci ? <line x1={px} x2={px} y1={y(d.ci[0])} y2={y(d.ci[1])} stroke={d.color} strokeWidth={1.2} opacity={0.7} /> : null}
              {onFrontier.includes(d.id) ? <circle cx={px} cy={py} r={9} fill="none" stroke={FRONTIER} strokeWidth={1} /> : null}
              <circle cx={px} cy={py} r={6} fill={d.color} stroke="white" strokeWidth={1.5} />
              <text x={label.lx} y={label.ly} textAnchor={label.anchor} fontSize={11.5} fill={INK}>
                {d.name}
              </text>
              <circle cx={px} cy={py} r={14} fill="transparent" />
            </g>
          );
        })}
      </svg>
      <ChartTooltip hover={hover} width={width} />
    </div>
  );
}
