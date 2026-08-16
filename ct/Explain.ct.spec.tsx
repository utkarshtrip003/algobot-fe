import { expect, test } from "@playwright/experimental-ct-react";
import { Explain, SignalBias, TermChips } from "../src/components/Explain";

/**
 * The explainer layer is the whole beginner thesis — if a term does not open, or a signal
 * shows a direction without its caveat, the product is teaching the wrong lesson silently.
 */

test.describe("Explain", () => {
  test("shows the definition on click and hides it again", async ({ mount, page }) => {
    const c = await mount(<Explain k="RSI" />);
    await expect(c.getByRole("tooltip")).toHaveCount(0);

    await c.getByRole("button").click();
    const tip = c.getByRole("tooltip");
    await expect(tip).toBeVisible();
    await expect(tip).toContainText(/overbought|oversold/i);

    await c.getByRole("button").click();
    await expect(c.getByRole("tooltip")).toHaveCount(0);
  });

  test("closes on Escape", async ({ mount, page }) => {
    const c = await mount(<Explain k="MACD" />);
    await c.getByRole("button").click();
    await expect(c.getByRole("tooltip")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(c.getByRole("tooltip")).toHaveCount(0);
  });

  test("is reachable and operable by keyboard", async ({ mount, page }) => {
    const c = await mount(<Explain k="RSI" />);
    await page.keyboard.press("Tab");
    await expect(c.getByRole("button")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(c.getByRole("tooltip")).toBeVisible();
  });

  test("sets aria-expanded so screen readers track the disclosure", async ({ mount }) => {
    const c = await mount(<Explain k="RSI" />);
    await expect(c.getByRole("button")).toHaveAttribute("aria-expanded", "false");
    await c.getByRole("button").click();
    await expect(c.getByRole("button")).toHaveAttribute("aria-expanded", "true");
  });

  test("an unknown term renders as plain text, not a dead control", async ({ mount }) => {
    const c = await mount(<Explain k="NOT_A_REAL_TERM">Mystery</Explain>);
    await expect(c).toContainText("Mystery");
    await expect(c.getByRole("button")).toHaveCount(0);
  });

  test("keeps the technical name visible alongside the plain-English label", async ({ mount }) => {
    const c = await mount(<Explain k="RSI">14-period RSI</Explain>);
    await expect(c).toContainText("14-period RSI");
    await c.getByRole("button").click();
    await expect(c.getByRole("tooltip")).toContainText("RSI");
  });
});

test.describe("SignalBias", () => {
  test("shows an up arrow and never omits the caveat", async ({ mount }) => {
    const c = await mount(<SignalBias condition="below" />);
    await expect(c.getByRole("button")).toContainText("↑");

    await c.getByRole("button").click();
    const tip = c.getByRole("tooltip");
    await expect(tip).toContainText(/expect a move up/i);
    // The caveat is the point. A signal shown as a prediction is the failure mode.
    await expect(tip).toContainText(/But:/);
    await expect(tip).toContainText(/oversold can get more oversold/i);
  });

  test("a tap opens the tooltip and a second tap closes it", async ({ mount }) => {
    // Regression, and the reason this test uses dispatchEvent rather than click(): the old
    // code had onFocus open the tooltip and onClick toggle it, so the two cancelled out and
    // a tap never opened anything. Hover masked it completely on desktop.
    //
    // dispatchEvent fires a click without moving the pointer, which is what a touch tap
    // actually looks like — no hover state to keep the tooltip alive and hide a regression.
    const c = await mount(<SignalBias condition="below" />);
    const btn = c.getByRole("button");

    await expect(c.getByRole("tooltip")).toHaveCount(0);
    await btn.dispatchEvent("click");
    await expect(c.getByRole("tooltip"), "a tap must open the tooltip").toBeVisible();
    await btn.dispatchEvent("click");
    await expect(c.getByRole("tooltip"), "a second tap must close it").toHaveCount(0);
  });

  test("stays open after the pointer leaves once pinned by a click", async ({ mount, page }) => {
    const c = await mount(<SignalBias condition="below" />);
    await c.getByRole("button").click();
    await page.mouse.move(0, 0);
    await expect(c.getByRole("tooltip")).toBeVisible();
  });

  test("shows a down arrow for the opposite condition on the same indicator", async ({ mount }) => {
    const c = await mount(<SignalBias condition="above" />);
    await expect(c.getByRole("button")).toContainText("↓");
    await c.getByRole("button").click();
    await expect(c.getByRole("tooltip")).toContainText(/expect a move down/i);
  });

  test("volume confirms rather than predicting, so shows no direction", async ({ mount }) => {
    const c = await mount(<SignalBias condition="above_avg" />);
    await expect(c.getByRole("button")).toContainText("→");
    await c.getByRole("button").click();
    await expect(c.getByRole("tooltip")).toContainText(/confirms/i);
  });

  test("opens on hover for mouse users", async ({ mount }) => {
    const c = await mount(<SignalBias condition="breaks_resistance" />);
    await c.getByRole("button").hover();
    await expect(c.getByRole("tooltip")).toBeVisible();
  });

  test("carries an accessible label describing the direction", async ({ mount }) => {
    const c = await mount(<SignalBias condition="bounce_support" />);
    await expect(c.getByRole("button")).toHaveAttribute("aria-label", /move up/i);
  });

  test("an unmapped condition renders nothing rather than a bare arrow", async ({ mount }) => {
    const c = await mount(<SignalBias condition="totally_unknown_condition" />);
    await expect(c.getByRole("button")).toHaveCount(0);
  });
});

test.describe("TermChips", () => {
  test("renders one tappable chip per term", async ({ mount }) => {
    const c = await mount(<TermChips terms={["RSI", "MACD", "BB"]} />);
    await expect(c.getByRole("button")).toHaveCount(3);
    await c.getByRole("button").first().click();
    await expect(c.getByRole("tooltip")).toBeVisible();
  });

  test("renders nothing when there are no terms", async ({ mount }) => {
    const c = await mount(<TermChips terms={[]} />);
    await expect(c.getByRole("button")).toHaveCount(0);
  });
});
