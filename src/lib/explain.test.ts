/** Checks for the plain-English layer.
 *
 * No test runner is configured in this project, so this runs standalone:
 *   npx tsx src/lib/explain.test.ts
 *
 * Worth having because every library card, starter card and strategy summary is generated
 * by these functions — a bad template silently ships wrong copy to the least expert users.
 */
import assert from "node:assert/strict";
import {
  describeStrategy, explainCondition, firstNumber,
  paceFromTrades, riskFromDrawdown, termsUsed, term,
  signalMeaning, strategyBias, SIGNAL_MEANING, CONDITIONS,
} from "./explain";

// ── Conditions ───────────────────────────────────────────────────────────────
assert.equal(
  explainCondition({ indicator_type: "RSI", condition: "below", threshold: 30 }),
  "RSI is below 30",
);

// Regression: price_* templates must name the indicator or they read "price is above."
assert.equal(
  explainCondition({ indicator_type: "EMA", condition: "price_above", threshold: null }),
  "price is above the EMA",
);

// Self-describing phrases must not get the indicator glued on the front.
assert.equal(
  explainCondition({ indicator_type: "BB", condition: "price_touches_lower", threshold: null }),
  "price touches the cheap end of its range",
);

// Unknown conditions degrade to readable text rather than blank.
assert.equal(
  explainCondition({ indicator_type: "XYZ", condition: "some_new_thing", threshold: null }),
  "XYZ some new thing",
);

// ── Whole strategies ─────────────────────────────────────────────────────────
assert.equal(
  describeStrategy([
    { indicator_type: "BB",  condition: "price_touches_lower", threshold: null },
    { indicator_type: "RSI", condition: "below",               threshold: 38 },
  ], "AND", "BUY"),
  "Buys when price touches the cheap end of its range and RSI is below 38.",
);

assert.match(describeStrategy([{ indicator_type: "RSI", condition: "above", threshold: 70 }], "AND", "SELL"), /^Sells/);
assert.match(describeStrategy([{ indicator_type: "RSI", condition: "above", threshold: 70 }], "OR", "BOTH"), /^Switches/);
assert.equal(describeStrategy([], "AND", "BUY"), "No entry rules set yet.");
assert.equal(describeStrategy(undefined), "No entry rules set yet.");

// ── Number parsing from the library's free-text stats ────────────────────────
assert.equal(firstNumber("~10%"), 10);
assert.equal(firstNumber("~90/month"), 90);
assert.equal(firstNumber(42), 42);
assert.equal(firstNumber(null), null);
assert.equal(firstNumber("none"), null);

// ── Risk / pace framing ──────────────────────────────────────────────────────
assert.equal(riskFromDrawdown("~5%")!.level, "Calm");
assert.equal(riskFromDrawdown("~10%")!.level, "Moderate");
assert.equal(riskFromDrawdown("~35%")!.level, "Bumpy");
assert.equal(riskFromDrawdown("-12%")!.level, "Moderate");   // sign must not flip the bucket
// No data must mean no badge, never a guessed one.
assert.equal(riskFromDrawdown(null), null);
assert.equal(riskFromDrawdown("n/a"), null);

assert.equal(paceFromTrades(6)!.level, "Slow");
assert.equal(paceFromTrades(30)!.level, "Steady");
assert.equal(paceFromTrades("~90/month")!.level, "Busy");
assert.equal(paceFromTrades(0), null);
assert.equal(paceFromTrades(null), null);

// ── Terms ────────────────────────────────────────────────────────────────────
assert.ok(term("RSI")?.long.length! > 40);
assert.equal(term("NOT_A_TERM"), undefined);
// Only indicators we can actually explain become chips.
assert.deepEqual(
  termsUsed([
    { indicator_type: "RSI",     condition: "below", threshold: 30 },
    { indicator_type: "RSI",     condition: "above", threshold: 70 },
    { indicator_type: "UNKNOWN", condition: "x",     threshold: null },
  ]),
  ["RSI"],
);

// ── Textbook signal meaning ──────────────────────────────────────────────────

// Direction lives in the condition, not the indicator: same RSI, opposite readings.
assert.equal(signalMeaning("below")!.bias, "up");
assert.equal(signalMeaning("above")!.bias, "down");
assert.equal(signalMeaning("crosses_below")!.bias, "up");
assert.equal(signalMeaning("crosses_above")!.bias, "down");

// Breakouts and bounces point opposite ways.
assert.equal(signalMeaning("breaks_resistance")!.bias, "up");
assert.equal(signalMeaning("breaks_support")!.bias, "down");
assert.equal(signalMeaning("bounce_support")!.bias, "up");
assert.equal(signalMeaning("reject_resistance")!.bias, "down");

// Volume confirms, it does not predict — must not claim a direction.
assert.equal(signalMeaning("above_avg")!.bias, "neutral");

assert.equal(signalMeaning("no_such_condition"), undefined);

// Every entry must carry a caveat: a signal shown as a prediction is the failure mode.
for (const [cond, m] of Object.entries(SIGNAL_MEANING)) {
  assert.ok(m.textbook.length > 30, `${cond} textbook too short`);
  assert.ok(m.caveat.length > 30, `${cond} missing a real caveat`);
  assert.ok(["up", "down", "neutral"].includes(m.bias), `${cond} bad bias`);
}

// Every condition we can render must have a meaning, or arrows silently vanish.
for (const cond of Object.keys(CONDITIONS)) {
  assert.ok(signalMeaning(cond), `condition "${cond}" has no textbook meaning`);
}

// ── Whole-strategy bias ──────────────────────────────────────────────────────
assert.equal(strategyBias([
  { indicator_type: "RSI", condition: "below",       threshold: 30 },
  { indicator_type: "BB",  condition: "price_touches_lower", threshold: null },
]), "up");

// Conflicting rules must not pick a side.
assert.equal(strategyBias([
  { indicator_type: "RSI", condition: "below", threshold: 30 },
  { indicator_type: "RSI", condition: "above", threshold: 70 },
]), "neutral");

// Neutral-only or unknown rules resolve to neutral, never a guess.
assert.equal(strategyBias([{ indicator_type: "VOLUME", condition: "above_avg", threshold: null }]), "neutral");
assert.equal(strategyBias([]), "neutral");
assert.equal(strategyBias(undefined), "neutral");

console.log("explain.ts — all checks passed");
