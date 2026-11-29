/** Pareto frontier of points scored on two axes; each axis is better when higher or when lower. */

export interface Point {
  id: string;
  x: number;
  y: number;
}

/** Ids of the non-dominated points, ordered from the best x to the worst. */
export function frontier(points: Point[], higherXIsBetter: boolean, higherYIsBetter = true): string[] {
  const sx = higherXIsBetter ? 1 : -1;
  const sy = higherYIsBetter ? 1 : -1;
  const sorted = [...points].sort((a, b) => sx * (b.x - a.x) || sy * (b.y - a.y));
  const out: string[] = [];
  let bestY = -Infinity;
  for (const p of sorted) {
    if (sy * p.y > bestY) {
      out.push(p.id);
      bestY = sy * p.y;
    }
  }
  return out;
}

/** Median of the values (mean of the middle two for an even count). */
export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
