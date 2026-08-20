import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import ChartPage from "../src/views/Chart";

/**
 * The terminal's layout controls. Two properties worth pinning: the page must fit inside the
 * app shell (a 100vh page under a header overflowed and left a dead band of scroll), and a
 * panel size the user drags has to survive a reload — otherwise it gets re-dragged every visit.
 */

const API = "http://localhost:9999";

async function stub(page: Page) {
  await page.route(`${API}/market-data/candles**`, r => r.fulfill({ json: [] }));
  await page.route(`${API}/market-data/quote**`, r => r.fulfill({
    json: { symbol: "^NSEI", price: 24000, change: 0, change_pct: 0, day_high: 1, day_low: 1, prev_close: 1 },
  }));
  await page.route(`${API}/paper/**`, r => r.fulfill({ json: [] }));
  await page.route(`${API}/strategies`, r => r.fulfill({ json: [] }));
  await page.evaluate(() => localStorage.setItem("algobot.terminalTour.v1", "done")).catch(() => {});
}

test.describe("terminal layout", () => {
  test("fits the viewport instead of overflowing it", async ({ mount, page }) => {
    await stub(page);
    await page.setViewportSize({ width: 1400, height: 800 });
    await mount(<div style={{ height: 700 }}><ChartPage /></div>);

    // h-full, never h-screen: the page must not be taller than the box it was given.
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollHeight - document.documentElement.clientHeight);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("panels can be hidden and brought back", async ({ mount, page }) => {
    await stub(page);
    const c = await mount(<div style={{ height: 700 }}><ChartPage /></div>);

    const railTab = c.getByRole("button", { name: "Order History" });
    await expect(railTab).toBeVisible();
    await c.getByRole("button", { name: "Hide positions panel" }).click();
    await expect(railTab).toBeHidden();
    await c.getByRole("button", { name: "Show positions panel" }).click();
    await expect(railTab).toBeVisible();

    await c.getByRole("button", { name: "Hide trading panel" }).click();
    await expect(c.getByLabel("Quantity")).toBeHidden();
    await c.getByRole("button", { name: "Show trading panel" }).click();
    await expect(c.getByLabel("Quantity")).toBeVisible();
  });

  test("a dragged width is remembered for next time", async ({ mount, page }) => {
    await stub(page);
    const c = await mount(<div style={{ height: 700 }}><ChartPage /></div>);

    const grip = c.getByRole("separator", { name: "Resize trading panel" });
    const box = (await grip.boundingBox())!;
    await page.mouse.move(box.x + 3, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x - 120, box.y + 20, { steps: 8 });   // drag left = wider
    await page.mouse.up();

    const stored = await page.evaluate(() => Number(localStorage.getItem("algobot.panel.trade")));
    expect(stored).toBeGreaterThan(560);
  });

  test("the panel separators are keyboard operable", async ({ mount, page }) => {
    await stub(page);
    const c = await mount(<div style={{ height: 700 }}><ChartPage /></div>);

    // Mouse-only resizing would put the layout out of reach for keyboard users.
    await c.getByRole("separator", { name: "Resize positions panel" }).focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");

    const stored = await page.evaluate(() => Number(localStorage.getItem("algobot.panel.rail")));
    expect(stored).toBeGreaterThan(224);
  });

  test("a stored size is restored on the next visit", async ({ mount, page }) => {
    await stub(page);
    await page.evaluate(() => localStorage.setItem("algobot.panel.rail", "400"));
    const c = await mount(<div style={{ height: 700 }}><ChartPage /></div>);

    const rail = c.getByText("Order History").locator("xpath=ancestor::div[contains(@class,'flex-col')][1]");
    await expect.poll(async () => (await rail.boundingBox())?.height ?? 0).toBeGreaterThan(300);
  });

  test("full screen is offered once, on the chart toolbar", async ({ mount, page }) => {
    await stub(page);
    const c = await mount(<div style={{ height: 700 }}><ChartPage /></div>);
    // Exactly one: a second copy in the side strip made the same job ambiguous.
    await expect(c.getByRole("button", { name: "Full screen chart" })).toHaveCount(1);
    await expect(c.getByRole("toolbar", { name: "Drawing tools" })).toBeVisible();
  });
});
