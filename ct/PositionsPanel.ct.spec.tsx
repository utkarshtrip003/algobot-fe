import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { PositionsPanel } from "../src/components/trade/PositionsPanel";

/**
 * The bottom rail is where a user checks what they actually hold. Two things are easy to get
 * silently wrong: the Stop Orders tab is *derived* from positions rather than fetched, and
 * Fills is a filtered view of order history — so a status-casing slip empties a tab that
 * should have rows in it.
 */

const API = "http://localhost:9999";

const position = (over: Record<string, unknown> = {}) => ({
  symbol: "BTC-USD", qty: 3, avg_price: 90, ltp: 100,
  unrealized_pnl: 30, realized_pnl: 0,
  stop_loss_price: null, take_profit_price: null, ...over,
});

const order = (over: Record<string, unknown> = {}) => ({
  id: "o1", symbol: "BTC-USD", side: "BUY", qty: 3, price: 90,
  status: "FILLED", broker_order_id: "PAPER-1", ts: "2026-08-20T10:00:00", ...over,
});

async function stub(page: Page, opts: {
  positions?: unknown[]; orders?: unknown[]; openOrders?: unknown[];
} = {}) {
  await page.route(`${API}/paper/positions`,   r => r.fulfill({ json: opts.positions  ?? [] }));
  await page.route(`${API}/paper/orders`,      r => r.fulfill({ json: opts.orders     ?? [] }));
  await page.route(`${API}/paper/open-orders`, r => r.fulfill({ json: opts.openOrders ?? [] }));
}

test.describe("PositionsPanel", () => {
  test("every tab says what is empty rather than showing a blank pane", async ({ mount, page }) => {
    await stub(page);
    const c = await mount(<PositionsPanel />);

    await expect(c).toContainText("No open positions.");
    await c.getByRole("button", { name: "Open Orders" }).click();
    await expect(c).toContainText("No resting limit orders.");
    await c.getByRole("button", { name: "Stop Orders" }).click();
    await expect(c).toContainText("No stop loss or take profit set");
    await c.getByRole("button", { name: "Fills" }).click();
    await expect(c).toContainText("Nothing filled yet.");
  });

  test("a position shows its P&L in the right colour", async ({ mount, page }) => {
    await stub(page, { positions: [position(), position({ symbol: "ETH-USD", unrealized_pnl: -12 })] });
    const c = await mount(<PositionsPanel />);

    await expect(c.locator("td", { hasText: "+30" })).toHaveClass(/text-bull/);
    await expect(c.locator("td", { hasText: "-12" })).toHaveClass(/text-bear/);
  });

  test("closing a position calls the close endpoint for that symbol", async ({ mount, page }) => {
    await stub(page, { positions: [position()] });
    let closed = "";
    await page.route(`${API}/paper/close/*`, async r => {
      closed = new URL(r.request().url()).pathname;
      await r.fulfill({ json: { message: "Closed" } });
    });

    const c = await mount(<PositionsPanel />);
    await c.getByRole("button", { name: "Close" }).click();
    await expect.poll(() => closed).toBe("/paper/close/BTC-USD");
  });

  test("Stop Orders is derived from the SL/TP riding on open positions", async ({ mount, page }) => {
    await stub(page, {
      positions: [
        position({ stop_loss_price: 85, take_profit_price: 110 }),
        position({ symbol: "ETH-USD" }),          // no bracket — must not appear
      ],
    });
    const c = await mount(<PositionsPanel />);

    await c.getByRole("button", { name: "Stop Orders" }).click();
    await expect(c).toContainText("85");
    await expect(c).toContainText("110");
    await expect(c).not.toContainText("ETH-USD");
  });

  test("a resting limit order can be cancelled from Open Orders", async ({ mount, page }) => {
    await stub(page, {
      openOrders: [{ id: "abc", symbol: "BTC-USD", side: "BUY", qty: 2,
                     limit_price: 64_000, leverage: 5, status: "OPEN", ts: null }],
    });
    let cancelled = "";
    await page.route(`${API}/paper/cancel/*`, async r => {
      cancelled = new URL(r.request().url()).pathname;
      await r.fulfill({ json: { message: "Cancelled", status: "CANCELLED" } });
    });

    const c = await mount(<PositionsPanel />);
    await c.getByRole("button", { name: "Open Orders" }).click();
    await expect(c).toContainText("64000");
    await expect(c).toContainText("5x");

    await c.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(() => cancelled).toBe("/paper/cancel/abc");
  });

  test("Fills shows only filled orders while Order History shows everything", async ({ mount, page }) => {
    await stub(page, {
      orders: [
        order({ id: "o1", status: "FILLED" }),
        order({ id: "o2", status: "OPEN", price: null, qty: 9 }),
        order({ id: "o3", status: "CANCELLED", qty: 7 }),
      ],
    });
    const c = await mount(<PositionsPanel />);

    await c.getByRole("button", { name: "Fills" }).click();
    await expect(c.locator("tbody tr")).toHaveCount(1);

    await c.getByRole("button", { name: "Order History" }).click();
    await expect(c.locator("tbody tr")).toHaveCount(3);
    // A resting order has no fill price yet — the cell must not read "null".
    await expect(c).toContainText("—");
  });
});
