import { useState } from "react";
import { ChartTooltip, type HoverState } from "./ChartCard";
import { useWidth } from "./useWidth";
import { compact, fixed, logDecades, niceTicks, tickDecimals } from "./format";
import { frontier } from "./pareto";

export interface Dot {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

interface Props {
  dots: Dot[];
  higherXIsBetter: boolean;
  higherYIsBetter?: boolean;
  xLabel: string;
  yLabel: string;
  yDigits?: number;
  formatX?: (v: number) => string;
  /** Fixed top of the y axis (e.g. 100 for skills) when no value exceeds it. */
  yMax?: number;
  height?: number;
}

const INK = "#18161F";
const MUTED = "#6B6878";
const GRID = "#ECEBF0";
export const FRONTIER = "#3A3842";

/**
 * Score against an efficiency measure on a log axis: the Pareto frontier as a dotted line through the
 * non-dominated models, every point labelled.
 */
export default function ScatterChart({
  dots,
  higherXIsBetter,
  higherYIsBetter = true,
  xLabel,
  yLabel,
  yDigits = 3,
  formatX = compact,
  yMax: fixedMax,
  height = 270,
}: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<HoverState | null>(null);
  const margin = { top: 14, right: 12, bottom: 38, left: 40 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;

  const decades = logDecades(Math.min(...dots.map((d) => d.x)), Math.max(...dots.map((d) => d.x)));
  const [x0, x1] = [Math.log10(decades[0]), Math.log10(decades[decades.length - 1])];
  const pad = 0.25; // decades of room left and right
  const x = (v: number) => margin.left + ((Math.log10(v) - (x0 - pad)) / (x1 - x0 + 2 * pad)) * plotW;
  const yValues = dots.map((d) => d.y);
  // The y range starts at zero unless the values sit far from it (e.g. errors of 13-15 mV).
  const dataLow = Math.min(...yValues);
  const dataHigh = Math.max(...yValues);
  const fromZero = fixedMax !== undefined || dataLow < 0 || dataLow < 0.5 * dataHigh;
  const yLow = fromZero ? Math.min(0, dataLow) : dataLow;
  const yHigh = Math.max(fromZero ? 0 : dataLow, dataHigh);
  const padY = 0.1 * (yHigh - yLow || Math.abs(yHigh) || 1);
  const capped = fixedMax !== undefined && fixedMax >= dataHigh;
  const yTicks = niceTicks(yLow - (yLow < 0 || !fromZero ? padY : 0), capped ? fixedMax : yHigh + padY, 4);
  const yMin = yTicks[0];
  const yMax = capped ? fixedMax : yTicks[yTicks.length - 1];
  const y = (v: number) => margin.top + ((yMax - v) / (yMax - yMin)) * plotH;

  const onFrontier = frontier(dots, higherXIsBetter, higherYIsBetter);
  const frontierDots = onFrontier.map((id) => dots.find((d) => d.id === id)!).sort((a, b) => a.x - b.x);

  // Each label takes the first of right, left, above and below of its point that stays inside the plot and
  // overlaps no other point or earlier label (text width estimated from the character count).
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = dots.map((d) => ({
    x0: x(d.x) - 7, x1: x(d.x) + 7, y0: y(d.y) - 7, y1: y(d.y) + 7,
  }));
  const placed: { id: string; lx: number; ly: number; anchor: "start" | "middle" | "end" }[] = [];
  for (const d of [...dots].sort((a, b) => y(a.y) - y(b.y))) {
    const px = x(d.x);
    const py = y(d.y);
    const w = d.name.length * 7.2;
    const candidates: { lx: number; ly: number; anchor: "start" | "middle" | "end"; x0: number }[] = [
      { lx: px + 10, ly: py + 4, anchor: "start", x0: px + 10 },
      { lx: px - 10, ly: py + 4, anchor: "end", x0: px - 10 - w },
      { lx: px, ly: py - 11, anchor: "middle", x0: px - w / 2 },
      { lx: px, ly: py + 19, anchor: "middle", x0: px - w / 2 },
      { lx: px + 6, ly: py - 10, anchor: "start", x0: px + 6 },
      { lx: px + 6, ly: py + 18, anchor: "start", x0: px + 6 },
      { lx: px - 6, ly: py - 10, anchor: "end", x0: px - 6 - w },
      { lx: px - 6, ly: py + 18, anchor: "end", x0: px - 6 - w },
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
        {yTicks.filter((t) => t <= yMax + 1e-9).map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={margin.left + plotW} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={margin.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill={MUTED}>
              {fixed(t, tickDecimals(yTicks))}
            </text>
          </g>
        ))}
        {decades.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={margin.top} y2={margin.top + plotH} stroke={GRID} />
            <text x={x(t)} y={margin.top + plotH + 15} textAnchor="middle" fontSize={12} fill={MUTED}>
              {formatX(t)}
            </text>
          </g>
        ))}
        <line x1={margin.left} x2={margin.left + plotW} y1={margin.top + plotH} y2={margin.top + plotH} stroke="#C9C7D1" />
        {yMin < 0 ? <line x1={margin.left} x2={margin.left + plotW} y1={y(0)} y2={y(0)} stroke="#C9C7D1" /> : null}
        <text x={margin.left + plotW / 2} y={height - 4} textAnchor="middle" fontSize={12} fill={MUTED}>
          {xLabel} (log scale)
        </text>
        <text transform={`translate(11 ${margin.top + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill={MUTED}>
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
                {yLabel}: {fixed(d.y, yDigits)}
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
              {onFrontier.includes(d.id) ? <circle cx={px} cy={py} r={9} fill="none" stroke={FRONTIER} strokeWidth={1} /> : null}
              <circle cx={px} cy={py} r={6} fill={d.color} stroke="white" strokeWidth={1.5} />
              <text x={label.lx} y={label.ly} textAnchor={label.anchor} fontSize={12} fill={INK}>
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
