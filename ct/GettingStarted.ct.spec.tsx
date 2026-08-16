import { expect, test } from "@playwright/experimental-ct-react";
import { GettingStarted } from "../src/components/GettingStarted";
import type { Strategy } from "../src/lib/api";

/**
 * The checklist derives progress from real account state rather than stored flags. If that
 * derivation is wrong it silently lies to a new user about where they are — which is worse
 * than showing no checklist at all.
 */

const strategy = (over: Partial<Strategy> = {}) =>
  ({ id: "s1", name: "Test", symbol: "BTC-USD", timeframe: "1h",
     is_active: false, auto_execute: false, ...over } as Strategy);

test.describe("GettingStarted", () => {
  test("a brand-new account shows 0 of 4 with 'Build a strategy' next", async ({ mount }) => {
    const c = await mount(<GettingStarted strategies={[]} closedTrades={0} openPositions={0} />);
    await expect(c).toContainText("0/4");
    await expect(c).toContainText("Build a strategy");
    await expect(c.getByRole("link", { name: /build one/i })).toBeVisible();
  });

  test("having a strategy ticks step one and advances the next action", async ({ mount }) => {
    const c = await mount(
      <GettingStarted strategies={[strategy()]} closedTrades={0} openPositions={0} />,
    );
    await expect(c).toContainText("1/4");
    await expect(c.getByRole("link", { name: /turn one on/i })).toBeVisible();
  });

  test("a strategy must be BOTH active and auto-executing to count as running", async ({ mount }) => {
    // is_active alone is not paper trading — auto_execute is what actually trades.
    const halfOn = await mount(
      <GettingStarted strategies={[strategy({ is_active: true })]} closedTrades={0} openPositions={0} />,
    );
    await expect(halfOn).toContainText("1/4");
    await halfOn.unmount();

    const fullyOn = await mount(
      <GettingStarted
        strategies={[strategy({ is_active: true, auto_execute: true })]}
        closedTrades={0}
        openPositions={0}
      />,
    );
    await expect(fullyOn).toContainText("2/4");
  });

  test("an open position counts as having traded, without any closed trades", async ({ mount }) => {
    const c = await mount(
      <GettingStarted
        strategies={[strategy({ is_active: true, auto_execute: true })]}
        closedTrades={0}
        openPositions={1}
      />,
    );
    await expect(c).toContainText("3/4");
  });

  test("disappears entirely once every step is genuinely done", async ({ mount }) => {
    const c = await mount(
      <GettingStarted
        strategies={[strategy({ is_active: true, auto_execute: true })]}
        closedTrades={5}
        openPositions={0}
      />,
    );
    await expect(c.locator("body")).toHaveCount(0);
    expect((await c.innerHTML()).trim()).toBe("");
  });

  test("four closed trades is not enough to finish the last step", async ({ mount }) => {
    // The step asks for enough trades to judge; 5 is the threshold, 4 must not pass.
    const c = await mount(
      <GettingStarted
        strategies={[strategy({ is_active: true, auto_execute: true })]}
        closedTrades={4}
        openPositions={0}
      />,
    );
    await expect(c).toContainText("3/4");
  });

  test("collapses and expands, showing the next step when collapsed", async ({ mount }) => {
    const c = await mount(<GettingStarted strategies={[]} closedTrades={0} openPositions={0} />);
    const toggle = c.getByRole("button").first();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(c).toContainText(/next:/i);
  });

  test("explainers inside the checklist are tappable", async ({ mount }) => {
    const c = await mount(
      <GettingStarted strategies={[strategy()]} closedTrades={0} openPositions={0} />,
    );
    // Step 2 carries a "What's paper trading?" explainer.
    const explain = c.getByRole("button", { name: /paper trading/i });
    await expect(explain).toBeVisible();
    await explain.click();
    await expect(c.getByRole("tooltip")).toContainText(/simulated|pretend|fake/i);
  });
});
