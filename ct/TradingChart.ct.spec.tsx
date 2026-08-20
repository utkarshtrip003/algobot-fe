import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { TradingChart } from "../src/components/charts/TradingChart";

/**
 * The chart's own controls, driven against stubbed market data.
 *
 * These cover the buttons that change what the user sees or spends: Patterns (free, local),
 * AI Watch (one Anthropic call per new pattern) and the drawing tools. The chart canvas
 * itself is lightweight-charts' problem; what's tested here is our wiring around it.
 */

const API = "http://localhost:9999";

/** A rising series ending in a hammer, so the detector has something to mark. */
function bars() {
  const out = [];
  const start = 1_700_000_000;
  for (let i = 0; i < 60; i++) {
    const base = 100 + i * 0.1;
    out.push({ time: start + i * 300, open: base, high: base + 0.8, low: base - 0.8,
               close: base + 0.5, volume: 1000 });
  }
  const last = out[out.length - 1];
  // Long lower wick, tiny body on top — a Hammer on the newest bar.
  out.push({ time: last.time + 300, open: 106, high: 106.4, low: 100, close: 106.2, volume: 2000 });
  return out;
}

async function stubMarket(page: Page) {
  await page.route(`${API}/market-data/candles**`, r => r.fulfill({ json: bars() }));
  await page.route(`${API}/market-data/quote**`, r => r.fulfill({
    json: { symbol: "BTC-USD", price: 106.2, change: 1.2, change_pct: 1.1,
            day_high: 107, day_low: 99, prev_close: 105 },
  }));
  await page.route(`${API}/strategies`, r => r.fulfill({ json: [] }));
}

const chart = () => (
  <div style={{ width: 900, height: 500 }}>
    <TradingChart defaultSymbol="BTC-USD" />
  </div>
);

test.describe("TradingChart controls", () => {
  test("full screen is offered on the chart toolbar itself", async ({ mount, page }) => {
    await stubMarket(page);
    let toggled = 0;
    const c = await mount(
      <div style={{ width: 900, height: 500 }}>
        <TradingChart defaultSymbol="BTC-USD" onToggleFullscreen={() => { toggled++; }} />
      </div>,
    );

    await c.getByRole("button", { name: "Full screen chart" }).click();
    await expect.poll(() => toggled).toBe(1);
  });

  test("the chart has no full-screen control when the page does not offer one", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());
    await expect(c.getByRole("button", { name: "Full screen chart" })).toHaveCount(0);
  });

  test("Patterns marks the chart and opens the outlook banner", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    await c.getByRole("button", { name: "Patterns" }).click();

    // The outlook banner is the visible proof detection ran over the loaded bars.
    await expect(c).toContainText(/Leaning up|Leaning down|Sideways/);
    await expect(c).toContainText("20-bar average");
    await expect(c).toContainText("Not a prediction");
  });

  test("Patterns toggles off again and takes the banner with it", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    await c.getByRole("button", { name: "Patterns" }).click();
    await expect(c).toContainText("pattern");
    await c.getByRole("button", { name: "Patterns" }).click();
    await expect(c).not.toContainText("20-bar average");
  });

  test("AI Watch asks Claude once for the pattern on the newest bar", async ({ mount, page }) => {
    await stubMarket(page);
    const asked: string[] = [];
    await page.route(`${API}/market-data/ai-watch**`, async r => {
      asked.push(new URL(r.request().url()).searchParams.get("pattern") ?? "");
      await r.fulfill({
        json: { bias: "up", headline: "Buyers defended the low", note: "A hammer after a push down.",
                invalidation: 99.5, current_price: 106.2, symbol: "BTC-USD",
                timeframe: "5m", pattern: "Hammer" },
      });
    });

    const c = await mount(chart());
    await c.getByRole("button", { name: "AI Watch" }).click();

    await expect.poll(() => asked).toEqual(["Hammer"]);
    await expect(c).toContainText("Buyers defended the low");
    await expect(c).toContainText("Wrong if price closes past");
    await expect(c).toContainText("1/20 AI reads used");
  });

  test("AI Watch turns Patterns on with it — watching without markers is confusing", async ({ mount, page }) => {
    await stubMarket(page);
    await page.route(`${API}/market-data/ai-watch**`, r => r.fulfill({ status: 503, json: { detail: "nope" } }));

    const c = await mount(chart());
    await c.getByRole("button", { name: "AI Watch" }).click();
    await expect(c).toContainText("20-bar average");      // the Patterns banner
  });

  test("a failed AI read leaves the chart alone rather than breaking it", async ({ mount, page }) => {
    await stubMarket(page);
    await page.route(`${API}/market-data/ai-watch**`, r => r.fulfill({ status: 503, json: { detail: "unavailable" } }));

    const c = await mount(chart());
    await c.getByRole("button", { name: "AI Watch" }).click();

    // The read failed, so no quota is consumed and the local patterns still stand.
    await expect(c).toContainText("0/20 AI reads used");
    await expect(c).toContainText(/Leaning|Sideways/);
  });

  test("turning Patterns off stops the AI watch too", async ({ mount, page }) => {
    await stubMarket(page);
    await page.route(`${API}/market-data/ai-watch**`, r => r.fulfill({ status: 503, json: { detail: "x" } }));

    const c = await mount(chart());
    await c.getByRole("button", { name: "AI Watch" }).click();
    await expect(c).toContainText("AI reads used");
    await c.getByRole("button", { name: "Patterns" }).click();
    await expect(c).not.toContainText("AI reads used");
  });

  test("the rail offers the full tool set, one selected at a time", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    const rail = c.getByRole("toolbar", { name: "Drawing tools" });
    await expect(rail).toBeVisible();
    for (const label of ["Cursor — no drawing", "Trendline — click two points",
                         "Ray — extends past the second point", "Horizontal line — click a price",
                         "Vertical line — click a bar", "Fib retracement — click high then low",
                         "Measure — click two points for the move between them",
                         "Note — click a point to label it"]) {
      await expect(c.getByTitle(label)).toBeVisible();
    }

    const hline = c.getByTitle("Horizontal line — click a price");
    const fib   = c.getByTitle("Fib retracement — click high then low");
    await hline.click();
    await expect(hline).toHaveAttribute("aria-pressed", "true");
    await fib.click();
    await expect(fib).toHaveAttribute("aria-pressed", "true");
    await expect(hline).toHaveAttribute("aria-pressed", "false");
  });

  test("selecting a tool says what it is waiting for", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    await expect(c.getByText(/Drag across the chart to draw/)).toHaveCount(0);
    await c.getByTitle("Trendline — click two points").click();
    await expect(c.getByText(/Drag across the chart to draw/)).toBeVisible();

    // Esc backs out of a tool without drawing anything.
    await page.keyboard.press("Escape");
    await expect(c.getByTitle("Cursor — no drawing")).toHaveAttribute("aria-pressed", "true");
  });

  test("magnet is on by default and can be switched off", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    const magnet = c.getByRole("button", { name: "Magnet" });
    await expect(magnet).toHaveAttribute("aria-pressed", "true");
    await magnet.click();
    await expect(magnet).toHaveAttribute("aria-pressed", "false");
  });

  test("dragging across the chart draws in one gesture", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    await c.getByTitle("Trendline — click two points").click();
    const canvas = c.locator("div").first();
    const box = (await canvas.boundingBox())!;

    // Press, drag, release — no second trip to the chart.
    await page.mouse.move(box.x + 200, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 480, box.y + 300, { steps: 12 });
    await page.mouse.up();

    // Undo only exists once something is on the chart, so it stands in for "a drawing landed".
    await expect(c.getByRole("button", { name: "Undo last drawing" })).toBeVisible();
    await expect(c.getByRole("button", { name: "Delete all drawings" })).toBeVisible();
  });

  test("undo removes the last drawing and delete clears the rest", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    await c.getByTitle("Horizontal line — click a price").click();
    const box = (await c.locator("div").first().boundingBox())!;
    await page.mouse.click(box.x + 250, box.y + 180);
    await page.mouse.click(box.x + 250, box.y + 240);
    await expect(c.getByRole("button", { name: "Undo last drawing" })).toBeVisible();

    await c.getByRole("button", { name: "Undo last drawing" }).click();
    await expect(c.getByRole("button", { name: "Undo last drawing" })).toBeVisible();  // one left
    await c.getByRole("button", { name: "Delete all drawings" }).click();
    await expect(c.getByRole("button", { name: "Undo last drawing" })).toHaveCount(0);
  });

  test("a tremor is not a drag — a tap still anchors the two-click fallback", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());

    await c.getByTitle("Trendline — click two points").click();
    const box = (await c.locator("div").first().boundingBox())!;
    await page.mouse.move(box.x + 200, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 202, box.y + 151);      // 2px: a hand tremor
    await page.mouse.up();

    // Nothing drawn, but the first point is now anchored and the hint says so.
    await expect(c.getByRole("button", { name: "Undo last drawing" })).toHaveCount(0);
    await expect(c.getByText(/Click the second point/)).toBeVisible();
  });

  test("undo and delete only appear once something is drawn", async ({ mount, page }) => {
    await stubMarket(page);
    const c = await mount(chart());
    // Nothing drawn yet: an always-visible Delete-all is a control that does nothing.
    await expect(c.getByRole("button", { name: "Delete all drawings" })).toHaveCount(0);
    await expect(c.getByRole("button", { name: "Undo last drawing" })).toHaveCount(0);
  });
});
