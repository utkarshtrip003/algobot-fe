import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { OrderBook } from "../src/components/trade/OrderBook";

/**
 * The book streams from Binance, so these tests stand in for the exchange with routeWebSocket
 * and push real frame shapes. What's worth pinning: the ladder cumulates away from the spread
 * (a mirrored total makes a thin book look deep), a symbol with no feed says so instead of
 * sitting blank, and clicking a price hands it to the ticket.
 */

const FEED = /stream\.binance\.com/;

const book = (bids: [string, string][], asks: [string, string][]) =>
  JSON.stringify({ stream: "btcusdt@depth20@100ms", data: { bids, asks } });

const trade = (p: string, q: string, m: boolean) =>
  JSON.stringify({ stream: "btcusdt@trade", data: { p, q, T: 1_700_000_000_000, m } });

/**
 * Stands in for the exchange. The reload matters: routeWebSocket installs on navigation, and
 * the component-test harness page is already open by the time a test body runs — without it
 * the component reaches the real Binance and the test depends on the live market.
 */
async function stubExchange(page: Page, frames: string[], myOrders: unknown[] = []) {
  await page.route("http://localhost:9999/paper/open-orders", r => r.fulfill({ json: myOrders }));
  await page.routeWebSocket(FEED, ws => frames.forEach(f => ws.send(f)));
  await page.reload();
}

const myOrder = (over: Record<string, unknown> = {}) => ({
  id: "o1", symbol: "BTC-USD", side: "BUY", qty: 2, limit_price: 64778,
  leverage: 1, status: "OPEN", ts: null, ...over,
});

const SNAPSHOT = [
  book(
    [["64778", "0.655"], ["64777", "0.830"], ["64776", "1.053"]],
    [["64779", "0.036"], ["64780", "0.046"], ["64781", "0.059"]],
  ),
  trade("64776", "0.015", true),
  trade("64781", "0.033", false),
];

test.describe("OrderBook", () => {
  test("a symbol with no exchange feed falls back to this platform's own book", async ({ mount, page }) => {
    await page.route("http://localhost:9999/paper/open-orders", r => r.fulfill({
      json: [myOrder({ symbol: "^NSEI", limit_price: 24000, qty: 5 })],
    }));
    const c = await mount(<OrderBook symbol="^NSEI" />);

    await expect(c).toContainText("Your orders");
    await expect(c).toContainText("24,000");
    await expect(c).toContainText("your resting orders");
  });

  test("with nothing resting it says what the book is, not just that it is empty", async ({ mount, page }) => {
    await page.route("http://localhost:9999/paper/open-orders", r => r.fulfill({ json: [] }));
    const c = await mount(<OrderBook symbol="^NSEI" />);

    await expect(c).toContainText("No resting orders on ^NSEI");
    await expect(c).toContainText("what this platform is holding for you");
  });

  test("your own resting order is marked on the market ladder", async ({ mount, page }) => {
    await stubExchange(page, SNAPSHOT, [myOrder({ limit_price: 64778, qty: 2 })]);
    const c = await mount(<OrderBook symbol="BTC-USD" />);

    // The one row in a market book you actually control has to be findable at a glance.
    await expect(c.getByText("you 2")).toBeVisible();
    // title, not accessible name: the row's name comes from its price/size text.
    await expect(c.getByRole("button", { name: /bid 64,778/ }))
      .toHaveAttribute("title", /You have 2 resting here/);
  });

  test("renders both sides of the ladder and the spread", async ({ mount, page }) => {
    await stubExchange(page, SNAPSHOT);
    const c = await mount(<OrderBook symbol="BTC-USD" />);

    await expect(c).toContainText("64,778");     // best bid
    await expect(c).toContainText("64,779");     // best ask
    await expect(c).toContainText("spread 1.00");
    await expect(c).toContainText("● live");
  });

  test("totals cumulate away from the spread on both sides", async ({ mount, page }) => {
    await stubExchange(page, SNAPSHOT);
    const c = await mount(<OrderBook symbol="BTC-USD" />);

    // Bids: 0.655 → 1.485 → 2.538 walking down from the best bid.
    await expect(c).toContainText("2.54");
    // Asks: 0.036 → 0.082 → 0.141 walking up from the best ask.
    await expect(c).toContainText("0.14");
  });

  test("clicking a price hands it to the ticket", async ({ mount, page }) => {
    await stubExchange(page, SNAPSHOT);
    const picked: number[] = [];
    const c = await mount(<OrderBook symbol="BTC-USD" onPickPrice={p => picked.push(p)} />);

    await c.getByRole("button", { name: /64,779/ }).click();
    await expect.poll(() => picked).toEqual([64779]);
  });

  test("the tape colours aggressive sells and buys differently", async ({ mount, page }) => {
    await stubExchange(page, SNAPSHOT);
    const c = await mount(<OrderBook symbol="BTC-USD" />);

    // buyerMaker true means the aggressor sold — a down-tick.
    await expect(c.locator("span.text-bear", { hasText: "64,776" }).first()).toBeVisible();
    await expect(c.locator("span.text-bull", { hasText: "64,781" }).first()).toBeVisible();
  });

  test("switching symbols clears the previous book rather than showing stale depth", async ({ mount, page }) => {
    await stubExchange(page, SNAPSHOT);
    const c = await mount(<OrderBook symbol="BTC-USD" />);
    await expect(c).toContainText("64,778");

    await c.update(<OrderBook symbol="^NSEI" />);
    await expect(c).toContainText("Your orders");
    await expect(c).not.toContainText("64,778");
  });

  test("side is legible without colour", async ({ mount, page }) => {
    // ~8% of men cannot separate the bull green from the bear red, so every priced row
    // carries a glyph and a screen-reader label as well as the colour.
    await stubExchange(page, SNAPSHOT);
    const c = await mount(<OrderBook symbol="BTC-USD" />);

    await expect(c.getByRole("button", { name: /bid 64,778/ })).toBeVisible();
    await expect(c.getByRole("button", { name: /ask 64,779/ })).toBeVisible();
    await expect(c.getByText("▲", { exact: false }).first()).toBeVisible();
    await expect(c.getByText("▼", { exact: false }).first()).toBeVisible();
  });

  test("a book that stops ticking says so instead of looking live", async ({ mount, page }) => {
    // The dangerous state is socket-open-but-silent: it used to keep reading "live".
    await stubExchange(page, SNAPSHOT);
    const c = await mount(<OrderBook symbol="BTC-USD" />);
    await expect(c).toContainText("● live");
    await expect(c).toContainText("stale — no updates", { timeout: 12_000 });
  });
});
