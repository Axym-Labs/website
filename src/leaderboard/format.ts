/** Number formatting and scales for the leaderboard charts. */

const SUFFIXES: [number, string][] = [
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "k"],
];

/** 124000000 -> "124M", 15420 -> "15.4k", 7.2 -> "7.2". */
export function compact(value: number, digits = 3): string {
  for (const [scale, suffix] of SUFFIXES) {
    if (Math.abs(value) >= scale) return `${Number((value / scale).toPrecision(digits))}${suffix}`;
  }
  return `${Number(value.toPrecision(digits))}`;
}

/** Fixed digits with a typographic minus. */
export function fixed(value: number, digits: number): string {
  return value.toFixed(digits).replace("-", "−");
}

/** Evenly spaced "nice" ticks covering [low, high]. */
export function niceTicks(low: number, high: number, count = 5): number[] {
  const span = high - low || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => span / s <= count) ?? 10 * power;
  const start = Math.floor(low / step) * step;
  const ticks: number[] = [];
  for (let t = start; ticks.length === 0 || ticks[ticks.length - 1] < high - step * 1e-9; t += step) ticks.push(Number(t.toPrecision(12)));
  return ticks;
}

/** Decimals needed to print the ticks of `niceTicks` exactly. */
export function tickDecimals(ticks: number[]): number {
  const step = Math.abs((ticks[1] ?? ticks[0] + 1) - ticks[0]);
  return Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
}

/** Powers of ten spanning [low, high], padded to whole decades. */
export function logDecades(low: number, high: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(low)); e <= Math.ceil(Math.log10(high)); e += 1) out.push(10 ** e);
  return out;
}

export function formatDate(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00Z`);
  return parsed.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

/** Wrap a model name into lines of at most `maxChars` characters, breaking at spaces and after hyphens. */
export function labelLines(name: string, maxChars = 12): string[] {
  const parts = name.split(" ").flatMap((word) => (word.length > maxChars && word.includes("-") ? word.split(/(?<=-)/) : [word]));
  const lines: string[] = [];
  for (const part of parts) {
    const last = lines[lines.length - 1];
    if (last !== undefined && !last.endsWith("-") && last.length + 1 + part.length <= maxChars) lines[lines.length - 1] = `${last} ${part}`;
    else if (last !== undefined && last.endsWith("-") && last.length + part.length <= maxChars) lines[lines.length - 1] = last + part;
    else lines.push(part);
  }
  return lines;
}
