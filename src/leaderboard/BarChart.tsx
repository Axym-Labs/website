import { useState } from "react";
import { ChartTooltip, type HoverState } from "./ChartCard";
import { useWidth } from "./useWidth";
import { fixed, labelLines, niceTicks, tickDecimals } from "./format";

export interface Bar {
  id: string;
  name: string;
  color: string;
  value: number;
  ci?: [number, number];
  /** Reference bar (hatched, grey). */
  reference?: boolean;
  detail?: string;
}

interface Props {
  bars: Bar[];
  higherIsBetter: boolean;
  digits: number;
  unit?: string;
  height?: number;
}

const INK = "#18161F";
const MUTED = "#6B6878";
const GRID = "#ECEBF0";

/** Vertical bars, one per model, best first; the value above each bar and the name under it. */
export default function BarChart({ bars, higherIsBetter, digits, unit, height: baseHeight = 250 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<HoverState | null>(null);
  const sorted = [...bars].sort((a, b) => (higherIsBetter ? b.value - a.value : a.value - b.value));
  const values = sorted.flatMap((b) => [b.value, ...(b.ci ?? [])]);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const ticks = niceTicks(low, high, 5);
  const domainLow = Math.min(ticks[0], low);
  const domainHigh = Math.max(ticks[ticks.length - 1], high);

  // Names go under their bars, wrapped to the width of a band.
  const maxChars = Math.max(6, Math.floor(((width - 38) / sorted.length - 4) / 6.4));
  const lines = sorted.map((b) => labelLines(b.name, maxChars));
  const lineCount = Math.max(...lines.map((l) => l.length));
  const margin = { top: 22, right: 4, bottom: 12 + 13 * lineCount, left: 34 };
  const height = baseHeight + margin.bottom - 38;
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const negativeRoom = low < 0 ? 16 : 0; // room for value labels under negative bars
  const y = (v: number) => margin.top + ((domainHigh - v) / (domainHigh - domainLow)) * (plotH - negativeRoom);
  const band = plotW / sorted.length;
  const barW = Math.min(46, band * 0.64);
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
        {ticks.map((t) => (
          <g key={t}>
            <line x1={margin.left} x2={width - margin.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#C9C7D1" : GRID} strokeWidth={1} />
            <text x={margin.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={MUTED}>
              {fixed(t, tickDecimals(ticks))}
            </text>
          </g>
        ))}
        {sorted.map((b, i) => {
          const cx = margin.left + band * i + band / 2;
          const top = Math.min(y(b.value), zero);
          const h = Math.max(1, Math.abs(y(b.value) - zero));
          const end = b.ci ? (b.value >= 0 ? y(b.ci[1]) : y(b.ci[0])) : y(b.value);
          const tip = (
            <>
              <div className="font-semibold">{b.name}</div>
              <div>
                {fixed(b.value, digits)}
                {unit ? ` ${unit}` : ""}
                {b.ci ? ` (95% CI ${fixed(b.ci[0], digits)} to ${fixed(b.ci[1], digits)})` : ""}
              </div>
              {b.detail ? <div className="text-muted-foreground">{b.detail}</div> : null}
            </>
          );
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
                fill={b.reference ? "url(#lb-hatch)" : b.color}
                stroke={b.reference ? "#B5B3BD" : "none"}
              />
              {b.ci ? (
                <g stroke="#3A3842" strokeWidth={1}>
                  <line x1={cx} x2={cx} y1={y(b.ci[0])} y2={y(b.ci[1])} />
                  <line x1={cx - 3} x2={cx + 3} y1={y(b.ci[0])} y2={y(b.ci[0])} />
                  <line x1={cx - 3} x2={cx + 3} y1={y(b.ci[1])} y2={y(b.ci[1])} />
                </g>
              ) : null}
              <text
                x={cx}
                y={b.value >= 0 ? Math.min(end, top) - 5 : Math.max(end, top + h) + 12}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill={INK}
              >
                {fixed(b.value, digits)}
              </text>
              <text x={cx} y={height - margin.bottom + 16} textAnchor="middle" fontSize={11} fill={INK}>
                {lines[i].map((line, k) => (
                  <tspan key={k} x={cx} dy={k === 0 ? 0 : 13}>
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
