/** Pareto frontier of points scored on two axes (higher y is better; x better when higher or lower). */

export interface Point {
  id: string;
  x: number;
  y: number;
}

/** Ids of the non-dominated points, ordered from the best x to the worst. */
export function frontier(points: Point[], higherXIsBetter: boolean): string[] {
  const better = (a: number, b: number) => (higherXIsBetter ? a > b : a < b);
  const sorted = [...points].sort((a, b) => (better(a.x, b.x) ? -1 : better(b.x, a.x) ? 1 : b.y - a.y));
  const out: string[] = [];
  let bestY = -Infinity;
  for (const p of sorted) {
    if (p.y > bestY) {
      out.push(p.id);
      bestY = p.y;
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
