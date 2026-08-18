/** Textbook candlestick patterns, detected in the browser from the bars the chart
 *  already loaded — no backend call, no extra dependency.
 *
 *  Every hit carries a plain-English note, same spirit as `explain.ts`: a beginner
 *  should learn what the shape means, not just see a label.
 */

export interface Bar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export type Bias = "up" | "down" | "neutral";

export interface PatternHit {
  time: number;
  /** Short label drawn on the chart, e.g. "Hammer". */
  name: string;
  bias: Bias;
  /** One sentence a beginner can act on. */
  note: string;
}

const body  = (b: Bar) => Math.abs(b.close - b.open);
const range = (b: Bar) => b.high - b.low;
const upper = (b: Bar) => b.high - Math.max(b.open, b.close);
const lower = (b: Bar) => Math.min(b.open, b.close) - b.low;
const bull  = (b: Bar) => b.close > b.open;
const bear  = (b: Bar) => b.close < b.open;
const mid   = (b: Bar) => (b.open + b.close) / 2;

/** Average body of the `n` bars before index `i` — used to tell "big candle" from noise. */
function avgBody(bars: Bar[], i: number, n = 10): number {
  const from = Math.max(0, i - n);
  if (i <= from) return body(bars[i]);
  let sum = 0;
  for (let k = from; k < i; k++) sum += body(bars[k]);
  return sum / (i - from);
}

/**
 * Detects the classic patterns on every bar it can. One hit per bar — the first
 * rule that matches wins, ordered strongest signal first, because a Morning Star's
 * middle bar is also a Doji and labelling both just clutters the chart.
 */
export function detectPatterns(bars: Bar[]): PatternHit[] {
  const hits: PatternHit[] = [];

  for (let i = 0; i < bars.length; i++) {
    const c = bars[i];
    if (range(c) <= 0) continue;
    const p  = i >= 1 ? bars[i - 1] : null;
    const pp = i >= 2 ? bars[i - 2] : null;
    const big = avgBody(bars, i);
    const push = (name: string, bias: Bias, note: string) => hits.push({ time: c.time, name, bias, note });

    // ── Three-bar reversals ──────────────────────────────────────────────────
    if (pp && p && bear(pp) && body(pp) > big * 0.8 && body(p) < body(pp) * 0.5 && bull(c) && c.close > mid(pp)) {
      push("Morning Star", "up",
        "A big red bar, a small hesitant bar, then a strong green one — sellers ran out and buyers took over. Classic bottom.");
      continue;
    }
    if (pp && p && bull(pp) && body(pp) > big * 0.8 && body(p) < body(pp) * 0.5 && bear(c) && c.close < mid(pp)) {
      push("Evening Star", "down",
        "A big green bar, a small hesitant bar, then a strong red one — buyers ran out and sellers took over. Classic top.");
      continue;
    }

    // ── Two-bar reversals ────────────────────────────────────────────────────
    if (p && bear(p) && bull(c) && c.close >= p.open && c.open <= p.close && body(c) > body(p)) {
      push("Bullish Engulfing", "up",
        "Today's green candle completely swallows yesterday's red one — buyers overwhelmed sellers.");
      continue;
    }
    if (p && bull(p) && bear(c) && c.close <= p.open && c.open >= p.close && body(c) > body(p)) {
      push("Bearish Engulfing", "down",
        "Today's red candle completely swallows yesterday's green one — sellers overwhelmed buyers.");
      continue;
    }
    if (p && body(p) > big && body(c) < body(p) * 0.5 &&
        Math.max(c.open, c.close) <= Math.max(p.open, p.close) &&
        Math.min(c.open, c.close) >= Math.min(p.open, p.close)) {
      push(bear(p) ? "Bullish Harami" : "Bearish Harami", bear(p) ? "up" : "down",
        "A small candle sitting inside a much bigger one — the move has stalled. Often the first sign of a turn, but wait for the next bar to confirm.");
      continue;
    }

    // ── Single-bar shapes ────────────────────────────────────────────────────
    // Wick shapes are measured against the bar's range, not its body: a hammer with a
    // near-zero body (a dragonfly doji) is still a hammer, and body-relative tests miss it.
    if (lower(c) >= range(c) * 0.6 && upper(c) <= range(c) * 0.15) {
      push("Hammer", "up",
        "Price fell hard then closed back near the top, leaving a long lower wick — buyers defended that low.");
      continue;
    }
    if (upper(c) >= range(c) * 0.6 && lower(c) <= range(c) * 0.15) {
      push("Shooting Star", "down",
        "Price pushed up then closed back near the bottom, leaving a long upper wick — sellers defended that high.");
      continue;
    }
    if (body(c) <= range(c) * 0.1) {
      push("Doji", "neutral",
        "Open and close are almost identical — buyers and sellers finished level. Indecision; the next bar usually picks the direction.");
      continue;
    }
    if (body(c) >= range(c) * 0.9 && body(c) > big) {
      push(bull(c) ? "Bullish Marubozu" : "Bearish Marubozu", bull(c) ? "up" : "down",
        "A full-bodied candle with almost no wicks — one side controlled the whole session.");
    }
  }

  return hits;
}

export interface Outlook {
  bias: Bias;
  /** Headline for the banner, e.g. "Leaning up". */
  headline: string;
  /** Why, in plain English — one line each. */
  reasons: string[];
}

const sma = (bars: Bar[], n: number) =>
  bars.slice(-n).reduce((s, b) => s + b.close, 0) / Math.min(n, bars.length);

/**
 * "Where is the market expected to head?" — a weight-of-evidence read, not a prediction.
 * Trend (price vs its 20-bar average), momentum (last 10 bars) and the freshest
 * pattern each get a vote; the majority sets the bias.
 */
export function outlook(bars: Bar[], hits: PatternHit[] = detectPatterns(bars)): Outlook {
  if (bars.length < 5) {
    return { bias: "neutral", headline: "Not enough data", reasons: ["Too few bars loaded to read a direction."] };
  }

  const last = bars[bars.length - 1].close;
  const avg  = sma(bars, 20);
  const reasons: string[] = [];
  let score = 0;

  const gap = ((last - avg) / avg) * 100;
  if (Math.abs(gap) < 0.15) {
    reasons.push("Price is sitting right on its 20-bar average — no trend either way.");
  } else if (gap > 0) {
    score++;
    reasons.push(`Price is ${gap.toFixed(1)}% above its 20-bar average — the trend is up.`);
  } else {
    score--;
    reasons.push(`Price is ${Math.abs(gap).toFixed(1)}% below its 20-bar average — the trend is down.`);
  }

  const ref  = bars[Math.max(0, bars.length - 11)].close;
  const mom  = ((last - ref) / ref) * 100;
  if (Math.abs(mom) < 0.1) {
    reasons.push("The last 10 bars went nowhere — momentum is flat.");
  } else if (mom > 0) {
    score++;
    reasons.push(`Up ${mom.toFixed(1)}% over the last 10 bars — buyers have the momentum.`);
  } else {
    score--;
    reasons.push(`Down ${Math.abs(mom).toFixed(1)}% over the last 10 bars — sellers have the momentum.`);
  }

  // Only a pattern on one of the last three bars still says anything about now.
  const recentTime = bars[Math.max(0, bars.length - 3)].time;
  const fresh = [...hits].reverse().find(h => h.time >= recentTime);
  if (fresh) {
    if (fresh.bias === "up")   score++;
    if (fresh.bias === "down") score--;
    reasons.push(`Latest pattern is a ${fresh.name}: ${fresh.note}`);
  } else {
    reasons.push("No textbook pattern on the most recent bars.");
  }

  const bias: Bias = score >= 2 ? "up" : score <= -2 ? "down" : "neutral";
  const headline =
    bias === "up"   ? "Leaning up — buyers in control" :
    bias === "down" ? "Leaning down — sellers in control" :
                      "Sideways — no clear direction";

  return { bias, headline, reasons };
}
