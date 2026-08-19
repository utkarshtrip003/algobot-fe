/** Checks for the candlestick pattern detector.
 *
 *   npx tsx src/lib/patterns.test.ts
 *
 * Worth having: a rule that's slightly off silently paints wrong labels on the chart,
 * and a beginner has no way to tell a real Hammer from a bug.
 */
import assert from "node:assert/strict";
import { detectPatterns, outlook, type Bar } from "./patterns";

let t = 1_700_000_000;
const bar = (open: number, high: number, low: number, close: number): Bar =>
  ({ time: (t += 300), open, high, low, close });

/** Ten ordinary bars so avgBody has something normal to compare against. */
const filler = () => Array.from({ length: 10 }, () => bar(100, 101, 99, 100.5));

const nameAt = (bars: Bar[], time: number) =>
  detectPatterns(bars).find(h => h.time === time)?.name;

// ── Single-bar shapes ────────────────────────────────────────────────────────
{
  const b = bar(100, 102, 98, 100.05);
  assert.equal(nameAt([...filler(), b], b.time), "Doji");
}
{
  const b = bar(100, 100.5, 94, 100.2); // long lower wick, tiny body on top
  assert.equal(nameAt([...filler(), b], b.time), "Hammer");
}
{
  const b = bar(100, 106, 99.8, 100.2); // long upper wick
  assert.equal(nameAt([...filler(), b], b.time), "Shooting Star");
}

// ── Two-bar reversals ────────────────────────────────────────────────────────
{
  const p = bar(102, 102.2, 100.8, 101);
  const c = bar(100.5, 103, 100.4, 102.5); // swallows the red body
  const hit = detectPatterns([...filler(), p, c]).find(h => h.time === c.time);
  assert.equal(hit?.name, "Bullish Engulfing");
  assert.equal(hit?.bias, "up");
}
{
  const p = bar(101, 102.2, 100.8, 102);
  const c = bar(102.5, 102.6, 100.5, 100.8);
  const hit = detectPatterns([...filler(), p, c]).find(h => h.time === c.time);
  assert.equal(hit?.name, "Bearish Engulfing");
  assert.equal(hit?.bias, "down");
}
{
  const p = bar(105, 105.2, 99.8, 100);   // big red
  const c = bar(101, 102, 100.8, 102);    // small body inside it
  assert.equal(nameAt([...filler(), p, c], c.time), "Bullish Harami");
}

// ── Three-bar reversals ──────────────────────────────────────────────────────
{
  const a = bar(105, 105.2, 99.8, 100);   // big red
  const b = bar(99.8, 100.2, 99.2, 99.9); // small hesitation
  const c = bar(100, 104, 99.9, 103.5);   // strong green above a's midpoint
  const hit = detectPatterns([...filler(), a, b, c]).find(h => h.time === c.time);
  assert.equal(hit?.name, "Morning Star");
}
{
  const a = bar(100, 105.2, 99.8, 105);
  const b = bar(105.1, 105.5, 104.8, 105.2);
  const c = bar(105, 105.1, 101, 101.5);
  const hit = detectPatterns([...filler(), a, b, c]).find(h => h.time === c.time);
  assert.equal(hit?.name, "Evening Star");
}

// One label per bar, never two.
{
  const bars = [...filler(), bar(100, 102, 98, 100.05)];
  const times = detectPatterns(bars).map(h => h.time);
  assert.equal(new Set(times).size, times.length);
}

// Every hit must carry both halves of the tooltip — a marker with no "what happens now"
// is a label the beginner can't act on.
{
  const bars = [...filler(), bar(100, 102, 98, 100.05), bar(100, 100.5, 94, 100.2),
                bar(100, 106, 99.8, 100.2)];
  const hits = detectPatterns(bars);
  assert.ok(hits.length >= 3);
  for (const h of hits) {
    assert.ok(h.note.length > 20, `${h.name} has no note`);
    assert.ok(h.next.length > 20, `${h.name} has no next-step guidance`);
  }
}

// ── Outlook ──────────────────────────────────────────────────────────────────
{
  const rising: Bar[] = Array.from({ length: 30 }, (_, i) =>
    bar(100 + i, 100.8 + i, 99.8 + i, 100.6 + i));
  const up = outlook(rising);
  assert.equal(up.bias, "up");
  assert.ok(up.reasons.length >= 3);

  const falling: Bar[] = Array.from({ length: 30 }, (_, i) =>
    bar(100 - i, 100.2 - i, 99.2 - i, 99.4 - i));
  assert.equal(outlook(falling).bias, "down");

  const flat: Bar[] = Array.from({ length: 30 }, () => bar(100, 100.5, 99.5, 100));
  assert.equal(outlook(flat).bias, "neutral");

  assert.equal(outlook([bar(100, 101, 99, 100)]).bias, "neutral");
}

console.log("patterns.test.ts — all checks passed");
