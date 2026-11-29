import { useState } from "react";
import { ChartTooltip, type HoverState } from "./ChartCard";
import { useWidth } from "./useWidth";
import { fixed, niceTicks, tickDecimals } from "./format";

export interface Series {
  id: string;
  name: string;
  color: string;
  values: number[];
}

interface Props {
  series: Series[];
  /** x values of the points (shared by all series). */
  xs: number[];
  xLabel: string;
  yLabel: string;
  formatX?: (v: number) => string;
  height?: number;
}

const INK = "#18161F";
const MUTED = "#6B6878";
const GRID = "#ECEBF0";

/** One line per model, labelled at its right end (labels spaced apart so they do not overlap). */
export default function LineChart({ series, xs, xLabel, yLabel, formatX = (v) => `${v}`, height = 320 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<HoverState | null>(null);
  const labelW = Math.min(130, Math.max(...series.map((s) => s.name.length)) * 7.2 + 14);
  const margin = { top: 14, right: labelW, bottom: 42, left: 46 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const ticks = niceTicks(0, Math.max(...series.flatMap((s) => s.values)) * 1.05, 5);
  const yMax = ticks[ticks.length - 1];
  const x = (v: number) => margin.left + ((v - xs[0]) / (xs[xs.length - 1] - xs[0])) * plotW;
  const y = (v: number) => margin.top + (1 - v / yMax) * plotH;

  // End labels in value order, pushed apart to at least 14 px.
  const ends = series.map((s) => ({ id: s.id, y: y(s.values[s.values.length - 1]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 14);
  const labelY = Object.fromEntries(ends.map((e) => [e.id, e.y]));

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={`${yLabel} against ${xLabel}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={margin.left + plotW} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#C9C7D1" : GRID} />
            <text x={margin.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill={MUTED}>
              {fixed(t, tickDecimals(ticks))}
            </text>
          </g>
        ))}
        {xs.map((v) => (
          <text key={v} x={x(v)} y={margin.top + plotH + 16} textAnchor="middle" fontSize={12} fill={MUTED}>
            {formatX(v)}
          </text>
        ))}
        <text x={margin.left + plotW / 2} y={height - 4} textAnchor="middle" fontSize={12} fill={MUTED}>
          {xLabel}
        </text>
        <text transform={`translate(13 ${margin.top + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill={MUTED}>
          {yLabel}
        </text>
        {series.map((s) => (
          <g key={s.id}>
            <polyline points={s.values.map((v, i) => `${x(xs[i])},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={2.2} strokeLinejoin="round" />
            {s.values.map((v, i) => {
              const tip = (
                <>
                  <div className="font-semibold">{s.name}</div>
                  <div>
                    {yLabel} at {formatX(xs[i])}: {fixed(v, 3)}
                  </div>
                </>
              );
              return (
                <g
                  key={i}
                  tabIndex={0}
                  className="outline-none"
                  onMouseEnter={() => setHover({ x: x(xs[i]), y: y(v) - 6, content: tip })}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover({ x: x(xs[i]), y: y(v) - 6, content: tip })}
                  onBlur={() => setHover(null)}
                >
                  <circle cx={x(xs[i])} cy={y(v)} r={3.5} fill={s.color} stroke="white" strokeWidth={1.2} />
                  <circle cx={x(xs[i])} cy={y(v)} r={10} fill="transparent" />
                </g>
              );
            })}
            <text x={margin.left + plotW + 10} y={labelY[s.id]} dy="0.32em" fontSize={12} fill={INK}>
              {s.name}
            </text>
          </g>
        ))}
      </svg>
      <ChartTooltip hover={hover} width={width} />
    </div>
  );
}
