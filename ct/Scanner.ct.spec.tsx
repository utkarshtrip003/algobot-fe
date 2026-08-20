import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import Scanner from "../src/views/Scanner";

/**
 * The scanner's job is to be trustworthy about absence: "nothing matches" has to read as a
 * real answer, not a broken page, or people stop believing the hits either.
 */

const API = "http://localhost:9999";

const PRESETS = [
  { id: "oversold", name: "Oversold (RSI < 30)", blurb: "Beaten down enough that buyers often step in.", indicators: [] },
  { id: "above_20ema", name: "Trending up (price over 20 EMA)", blurb: "Price is holding above its short-term average.", indicators: [] },
];

async function stub(page: Page, hits: unknown[], scanned = 25) {
  await page.route(`${API}/scanner/presets`, r => r.fulfill({ json: PRESETS }));
  await page.route(`${API}/scanner/run`, async r => {
    const body = r.request().postDataJSON();
    await r.fulfill({ json: {
      hits, scanned, skipped: 0,
      timeframe: body.timeframe ?? "1h", universe: body.universe ?? "nse",
    } });
  });
}

const hit = (over = {}) => ({
  symbol: "RELIANCE.NS", price: 2945.5, change_pct: 1.24,
  values: { rsi: 28.4, period: 14, price: 2945.5 }, ...over,
});

test.describe("Scanner", () => {
  test("runs a screen on arrival and shows why each symbol matched", async ({ mount, page }) => {
    await stub(page, [hit()]);
    const c = await mount(<Scanner />);

    await expect(c).toContainText("RELIANCE.NS");
    await expect(c).toContainText("+1.24%");
    await expect(c).toContainText("rsi 28.4");        // the reading, not just the verdict
    await expect(c.getByRole("link", { name: /Chart/ })).toHaveAttribute("href", /symbol=RELIANCE/);
  });

  test("an empty result is stated as an answer, not an error", async ({ mount, page }) => {
    await stub(page, []);
    const c = await mount(<Scanner />);

    await expect(c).toContainText("Nothing matches right now");
    await expect(c).toContainText("real answer, not an error");
  });

  test("picking a screen re-runs the scan with that preset", async ({ mount, page }) => {
    const asked: string[] = [];
    await page.route(`${API}/scanner/presets`, r => r.fulfill({ json: PRESETS }));
    await page.route(`${API}/scanner/run`, async r => {
      asked.push(r.request().postDataJSON().preset);
      await r.fulfill({ json: { hits: [], scanned: 1, skipped: 0, timeframe: "1h", universe: "nse" } });
    });

    const c = await mount(<Scanner />);
    await expect.poll(() => asked).toEqual(["oversold"]);          // the default
    await c.getByRole("button", { name: "Trending up (price over 20 EMA)" }).click();
    await expect.poll(() => asked).toContain("above_20ema");
    await expect(c).toContainText("holding above its short-term average");
  });

  test("universe and timeframe are sent with the scan", async ({ mount, page }) => {
    const bodies: any[] = [];
    await page.route(`${API}/scanner/presets`, r => r.fulfill({ json: PRESETS }));
    await page.route(`${API}/scanner/run`, async r => {
      bodies.push(r.request().postDataJSON());
      await r.fulfill({ json: { hits: [], scanned: 1, skipped: 0, timeframe: "1d", universe: "crypto" } });
    });

    const c = await mount(<Scanner />);
    await c.getByRole("button", { name: "Crypto" }).click();
    await c.getByRole("button", { name: "1d" }).click();
    await expect.poll(() => bodies.at(-1)).toMatchObject({ universe: "crypto", timeframe: "1d" });
  });

  test("the count line says how much of the universe was actually checked", async ({ mount, page }) => {
    await stub(page, [hit(), hit({ symbol: "TCS.NS" })], 25);
    const c = await mount(<Scanner />);
    await expect(c).toContainText("2 of 25 symbols matched");
    await expect(c).toContainText("not a trade");
  });
});
