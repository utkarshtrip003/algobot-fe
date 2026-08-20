/** The drawing model for the chart's tool rail.
 *
 *  Drawings are kept as plain data, never as chart objects. The chart is a projection of this
 *  list, rebuilt whenever it changes — which is what makes hide, undo and delete one-liners
 *  instead of three separate teardown paths.
 */

export type Point = { time: number; price: number };

export type Tool =
  | "cursor" | "trend" | "ray" | "hline" | "vline" | "fib" | "measure" | "text";

/** Tools that need two clicks before anything is drawn. */
export const TWO_CLICK: Tool[] = ["trend", "ray", "fib", "measure"];

export type Drawing =
  | { id: number; kind: "hline"; price: number }
  | { id: number; kind: "trend" | "ray"; a: Point; b: Point }
  | { id: number; kind: "fib";   a: Point; b: Point }
  | { id: number; kind: "vline"; time: number }
  | { id: number; kind: "text";  at: Point; text: string };

/** Standard retracements. 0 and 1 are the anchors themselves. */
export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

/** Price at a retracement of the a→b move. */
export function fibPrice(a: Point, b: Point, level: number): number {
  return b.price + (a.price - b.price) * level;
}

/**
 * Two clicked anchors → line-series data. Sorted, because lightweight-charts rejects
 * out-of-order times and a user can draw right-to-left.
 */
export function trendData(a: Point, b: Point) {
  return [a, b]
    .sort((x, y) => x.time - y.time)
    .map(p => ({ time: p.time, value: p.price }));
}

/**
 * A ray runs from its anchor through the second point and onward to `until`.
 * Extending means projecting the slope, not just stretching the segment — a ray that stopped
 * at the second click would be a trendline with extra steps.
 */
export function rayData(a: Point, b: Point, until: number) {
  const [from, to] = a.time <= b.time ? [a, b] : [b, a];
  if (to.time <= from.time || until <= to.time) return trendData(from, to);
  const slope = (to.price - from.price) / (to.time - from.time);
  return [
    { time: from.time, value: from.price },
    { time: until, value: from.price + slope * (until - from.time) },
  ];
}

/**
 * Snap a price to the nearest open/high/low/close of its bar — the magnet.
 * Without it, "draw a line off that low" means eyeballing a pixel, and the line is always a
 * few ticks out from the level the market actually respected.
 */
export function snapToBar(
  price: number,
  bar: { open: number; high: number; low: number; close: number } | undefined,
): number {
  if (!bar) return price;
  return [bar.open, bar.high, bar.low, bar.close]
    .reduce((best, v) => (Math.abs(v - price) < Math.abs(best - price) ? v : best), bar.close);
}

/** What the measure tool reports between two points. */
export function measure(a: Point, b: Point) {
  const change = b.price - a.price;
  return {
    change,
    pct: a.price ? (change / a.price) * 100 : 0,
    bars: Math.abs(b.time - a.time),
  };
}
