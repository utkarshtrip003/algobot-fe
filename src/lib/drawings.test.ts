/** Checks for the drawing geometry.
 *
 *   npx tsx src/lib/drawings.test.ts
 *
 * Worth having: these compute where a line, a ray and every fib level actually sit. A wrong
 * level silently draws a plausible-looking line at the wrong price, which is the one kind of
 * chart bug a user will trade against.
 */
import assert from "node:assert/strict";
import { FIB_LEVELS, fibPrice, measure, rayData, snapToBar, trendData, TWO_CLICK } from "./drawings";

const p = (time: number, price: number) => ({ time, price });

// ── Trendline ────────────────────────────────────────────────────────────────
assert.deepEqual(trendData(p(100, 10), p(200, 20)),
  [{ time: 100, value: 10 }, { time: 200, value: 20 }]);

// Drawn right-to-left, the data still has to come out in time order.
assert.deepEqual(trendData(p(200, 20), p(100, 10)),
  [{ time: 100, value: 10 }, { time: 200, value: 20 }]);

// ── Ray ──────────────────────────────────────────────────────────────────────
{
  // Slope of 0.1/bar from (100,10) through (200,20), projected to 300 → 30.
  const r = rayData(p(100, 10), p(200, 20), 300);
  assert.equal(r[0].time, 100);
  assert.equal(r[1].time, 300);
  assert.equal(r[1].value, 30);
}
{
  // A ray whose "until" is behind the second point is just the segment — never backwards.
  const r = rayData(p(100, 10), p(200, 20), 150);
  assert.deepEqual(r, [{ time: 100, value: 10 }, { time: 200, value: 20 }]);
}
{
  // Downward slope projects downward.
  const r = rayData(p(0, 100), p(10, 90), 20);
  assert.equal(r[1].value, 80);
}

// ── Fibonacci ────────────────────────────────────────────────────────────────
{
  // High 200 → low 100: 0% sits at the second click, 100% at the first.
  const a = p(0, 200), b = p(10, 100);
  assert.equal(fibPrice(a, b, 0), 100);
  assert.equal(fibPrice(a, b, 1), 200);
  assert.equal(fibPrice(a, b, 0.5), 150);
  assert.ok(Math.abs(fibPrice(a, b, 0.618) - 161.8) < 1e-9);

  // Every level lies inside the anchors, whichever way the move was drawn.
  for (const lv of FIB_LEVELS) {
    const v = fibPrice(b, a, lv);
    assert.ok(v >= 100 && v <= 200, `level ${lv} escaped the range`);
  }
}

// ── Magnet ───────────────────────────────────────────────────────────────────
{
  const bar = { open: 100, high: 110, low: 90, close: 105 };
  assert.equal(snapToBar(109, bar), 110);          // near the high
  assert.equal(snapToBar(91, bar), 90);            // near the low
  assert.equal(snapToBar(104, bar), 105);          // near the close
  assert.equal(snapToBar(99, bar), 100);           // near the open
  assert.equal(snapToBar(42, undefined), 42);      // no bar: leave the click alone
}

// ── Measure ──────────────────────────────────────────────────────────────────
{
  const m = measure(p(0, 100), p(600, 110));
  assert.equal(m.change, 10);
  assert.equal(m.pct, 10);
  assert.equal(m.bars, 600);

  const down = measure(p(0, 100), p(60, 95));
  assert.equal(down.change, -5);
  assert.equal(down.pct, -5);
}

// Tools needing a second click must be declared, or the first click draws a broken shape.
assert.deepEqual([...TWO_CLICK].sort(), ["fib", "measure", "ray", "trend"]);

console.log("drawings.test.ts — all checks passed");
