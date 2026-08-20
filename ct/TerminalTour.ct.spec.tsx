import { expect, test } from "@playwright/experimental-ct-react";
import { TerminalTour } from "../src/components/trade/TerminalTour";

/**
 * The walkthrough is the only thing standing between a beginner and a screen full of
 * leverage controls. Two properties matter: it must actually explain the money-spending
 * features (AI Watch costs calls, leverage cuts both ways), and it must never show twice —
 * a tour that reappears every visit gets dismissed reflexively and teaches nothing.
 */

test.describe("TerminalTour", () => {
  test.beforeEach(async ({ page }) => {
    await page.evaluate(() => localStorage.clear()).catch(() => {});
  });

  test("opens on the first step and says nothing costs real money", async ({ mount }) => {
    const c = await mount(<TerminalTour open onClose={() => {}} />);
    await expect(c).toContainText("paper trading terminal");
    await expect(c).toContainText("simulated");
    await expect(c).toContainText("1 of 7");
  });

  test("walks forward and back through every feature", async ({ mount }) => {
    const c = await mount(<TerminalTour open onClose={() => {}} />);

    await c.getByRole("button", { name: "Next" }).click();
    await expect(c).toContainText("Patterns marks the shapes");
    await c.getByRole("button", { name: "Next" }).click();
    await expect(c).toContainText("where the market is leaning");
    await c.getByRole("button", { name: "Next" }).click();
    await expect(c).toContainText("AI Watch explains each new pattern");
    // The cost of the feature is stated on the step that introduces it, not buried.
    await expect(c).toContainText("costs an AI call");
    await expect(c).toContainText("stops after 20 reads");

    await c.getByRole("button", { name: "Back" }).click();
    await expect(c).toContainText("where the market is leaning");
  });

  test("explains the order book, the ticket and the rail", async ({ mount }) => {
    const c = await mount(<TerminalTour open onClose={() => {}} />);
    for (let i = 0; i < 4; i++) await c.getByRole("button", { name: "Next" }).click();

    await expect(c).toContainText("order book shows who is waiting");
    await expect(c).toContainText("crypto symbols only");

    await c.getByRole("button", { name: "Next" }).click();
    await expect(c).toContainText("ticket places the order");
    await expect(c).toContainText("hold the confirm button");
    await expect(c).toContainText("Leverage multiplies");
    await expect(c).toContainText("cannot go short");

    await c.getByRole("button", { name: "Next" }).click();
    await expect(c).toContainText("Positions, resting limit orders");
    // Last step offers the exit, not another Next.
    await expect(c.getByRole("button", { name: "Start trading" })).toBeVisible();
  });

  test("finishing marks it seen so it never reopens by itself", async ({ mount, page }) => {
    let closed = false;
    const c = await mount(<TerminalTour open onClose={() => { closed = true; }} />);
    for (let i = 0; i < 6; i++) await c.getByRole("button", { name: "Next" }).click();
    await c.getByRole("button", { name: "Start trading" }).click();

    await expect.poll(() => closed).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("algobot.terminalTour.v1"))).toBe("done");
  });

  test("skipping also counts as seen — nobody wants it twice", async ({ mount, page }) => {
    let closed = false;
    const c = await mount(<TerminalTour open onClose={() => { closed = true; }} />);
    await c.getByRole("button", { name: "Skip walkthrough" }).click();

    await expect.poll(() => closed).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("algobot.terminalTour.v1"))).toBe("done");
  });

  test("arrow keys move between steps and Escape closes", async ({ mount, page }) => {
    let closed = false;
    const c = await mount(<TerminalTour open onClose={() => { closed = true; }} />);

    await page.keyboard.press("ArrowRight");
    await expect(c).toContainText("2 of 7");
    await page.keyboard.press("ArrowLeft");
    await expect(c).toContainText("1 of 7");
    await page.keyboard.press("Escape");
    await expect.poll(() => closed).toBe(true);
  });

  test("closed means nothing on screen", async ({ mount }) => {
    const c = await mount(<TerminalTour open={false} onClose={() => {}} />);
    await expect(c).toBeEmpty();
  });
});
