import { useState } from "react";
import { ChartTooltip, type HoverState } from "./ChartCard";
import { useWidth } from "./useWidth";
import { fixed, labelLines, niceTicks, tickDecimals } from "./format";

export interface Bar {
  id: string;
  name: string;
  color: string;
  value: number;
  /** Reference bars: the trivial prediction (hatched) or the simulator at half its step (outlined). */
  reference?: "trivial" | "ceiling";
  detail?: string;
}

interface Props {
  bars: Bar[];
  higherIsBetter: boolean;
  digits: number;
  unit?: string;
  /** Fixed top of the value axis (e.g. 100 for skills). */
  max?: number;
  height?: number;
}

const INK = "#18161F";
const MUTED = "#6B6878";
const GRID = "#ECEBF0";

/** Vertical bars, one per model, best first; the value above each bar and the name under it. */
export default function BarChart({ bars, higherIsBetter, digits, unit, max, height: baseHeight = 260 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<HoverState | null>(null);
  const sorted = [...bars].sort((a, b) => (higherIsBetter ? b.value - a.value : a.value - b.value));
  const values = sorted.map((b) => b.value);
  const low = Math.min(0, ...values);
  const high = Math.max(0, max ?? 0, ...values);
  const ticks = niceTicks(low, high, 5);
  const domainLow = Math.min(ticks[0], low);
  const domainHigh = max !== undefined && max >= Math.max(...values) ? max : Math.max(ticks[ticks.length - 1], high);
  const shownTicks = ticks.filter((t) => t <= domainHigh + 1e-9);

  // Names go under their bars, wrapped to the width of a band.
  const maxChars = Math.max(6, Math.floor(((width - 38) / sorted.length - 4) / 6.4));
  const lines = sorted.map((b) => labelLines(b.name, maxChars));
  const lineCount = Math.max(...lines.map((l) => l.length));
  const margin = { top: 34, right: 4, bottom: 26 + 15 * lineCount, left: 38 };
  const height = baseHeight + margin.bottom - 38;
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const negativeRoom = low < 0 ? 22 : 0; // room for value labels under negative bars
  const y = (v: number) => margin.top + ((domainHigh - v) / (domainHigh - domainLow)) * (plotH - negativeRoom);
  const band = plotW / sorted.length;
  const barW = Math.min(64, band * 0.62);
  const zero = y(0);

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={sorted.map((b) => `${b.name} ${fixed(b.value, digits)}`).join(", ")}>
        <defs>
          <pattern id="lb-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#F1F1F3" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#B5B3BD" strokeWidth="2" />
          </pattern>
        </defs>
        {shownTicks.map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={width - margin.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#C9C7D1" : GRID} strokeWidth={1} />
            <text x={margin.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill={MUTED}>
              {fixed(t, tickDecimals(ticks))}
            </text>
          </g>
        ))}
        {sorted.map((b, i) => {
          const cx = margin.left + band * i + band / 2;
          const top = Math.min(y(b.value), zero);
          const h = Math.max(1, Math.abs(y(b.value) - zero));
          const tip = (
            <>
              <div className="font-semibold">{b.name}</div>
              <div>
                {fixed(b.value, digits)}
                {unit ? ` ${unit}` : ""}
              </div>
              {b.detail ? <div className="text-muted-foreground">{b.detail}</div> : null}
            </>
          );
          const fill = b.reference === "trivial" ? "url(#lb-hatch)" : b.reference === "ceiling" ? "#FFFFFF" : b.color;
          return (
            <g
              key={b.id}
              onMouseEnter={() => setHover({ x: cx, y: top, content: tip })}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover({ x: cx, y: top, content: tip })}
              onBlur={() => setHover(null)}
              tabIndex={0}
              className="outline-none"
            >
              <rect x={cx - band / 2} y={margin.top} width={band} height={plotH} fill="transparent" />
              <rect
                x={cx - barW / 2}
                y={top}
                width={barW}
                height={h}
                rx={2}
                fill={fill}
                stroke={b.reference ? (b.reference === "ceiling" ? "#6B6878" : "#B5B3BD") : "none"}
                strokeDasharray={b.reference === "ceiling" ? "3 2" : undefined}
              />
              <text
                x={cx}
                y={b.value >= 0 ? top - 11 : top + h + 18}
                textAnchor="middle"
                fontSize={13}
                fontWeight={600}
                fill={INK}
              >
                {fixed(b.value, digits)}
              </text>
              <text x={cx} y={height - margin.bottom + 24} textAnchor="middle" fontSize={12.5} fill={INK}>
                {lines[i].map((line, k) => (
                  <tspan key={k} x={cx} dy={k === 0 ? 0 : 15}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
      <ChartTooltip hover={hover} width={width} />
    </div>
  );
}
