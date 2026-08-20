import { expect, test } from "@playwright/experimental-ct-react";
import type { Page } from "@playwright/test";
import { OrderTicket } from "../src/components/trade/OrderTicket";

/**
 * The ticket does the arithmetic a user is trusting with (their) money: how much margin an
 * order needs, and how big a "50%" click actually is. Getting that wrong is silent — the
 * number just looks plausible — so it is worth pinning down.
 */

const API = "http://localhost:9999";

/** Press and hold long enough for HoldToConfirm to fire (700ms + slack). */
async function hold(button: import("@playwright/test").Locator) {
  const box = (await button.boundingBox())!;
  await button.page().mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await button.page().mouse.down();
  await button.page().waitForTimeout(1_000);
  await button.page().mouse.up();
}

async function stubPaper(page: Page, opts: { available?: number; held?: number } = {}) {
  const { available = 100_000, held = 0 } = opts;
  await page.route(`${API}/paper/margin`, r =>
    r.fulfill({ json: { capital: 100_000, used: 100_000 - available, available } }));
  await page.route(`${API}/paper/positions`, r =>
    r.fulfill({
      json: held
        ? [{ symbol: "BTC-USD", qty: held, avg_price: 90, ltp: 100,
             unrealized_pnl: 0, realized_pnl: 0, stop_loss_price: null, take_profit_price: null }]
        : [],
    }));
}

test.describe("OrderTicket", () => {
  test("a percentage preset sizes off available margin and includes leverage", async ({ mount, page }) => {
    await stubPaper(page, { available: 100_000 });
    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);

    await c.getByLabel("Leverage").selectOption("2");   // 2x
    await c.getByRole("button", { name: "50%" }).click();

    // 100,000 × 50% × 2x ÷ 100 = 1,000 units.
    await expect(c.getByLabel("Quantity")).toHaveValue("1000");
    // Funds required is notional ÷ leverage — 100 × 1,000 ÷ 2.
    await expect(c).toContainText("50,000");
  });

  test("100% of margin never asks for more margin than is available", async ({ mount, page }) => {
    await stubPaper(page, { available: 1_234 });
    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);

    await c.getByRole("button", { name: "100%" }).click();
    const qty = Number(await c.getByLabel("Quantity").inputValue());
    expect(qty * 100).toBeLessThanOrEqual(1_234);      // 1x leverage, so funds = notional
  });

  test("selling sizes off the position held, not off margin", async ({ mount, page }) => {
    await stubPaper(page, { available: 100_000, held: 40 });
    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);

    await c.getByRole("button", { name: "Sell | Short" }).click();
    await expect(c).toContainText("cannot open a short position");
    await expect(c).toContainText("Holding 40");

    await c.getByRole("button", { name: "50%" }).click();
    await expect(c.getByLabel("Quantity")).toHaveValue("20");
  });

  test("a price clicked in the book switches the ticket to a limit order", async ({ mount, page }) => {
    await stubPaper(page);
    const c = await mount(
      <OrderTicket symbol="BTC-USD" price={100} limitSeed={{ price: 64_781, n: 1 }} />,
    );
    await expect(c.getByText("Limit price")).toBeVisible();
    await expect(c.getByLabel("Limit price")).toHaveValue("64781");
  });

  test("placing a market order sends side, quantity, leverage and bracket", async ({ mount, page }) => {
    await stubPaper(page);
    let body: any = null;
    await page.route(`${API}/paper/order`, async r => {
      body = r.request().postDataJSON();
      await r.fulfill({ json: { message: "Paper order filled", order: {} } });
    });

    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("7");
    await c.getByLabel("Leverage").selectOption("5");
    await c.getByRole("button", { name: /Add TP\/SL/ }).click();
    await c.getByPlaceholder("2").fill("1.5");
    await c.getByPlaceholder("4").fill("3");
    await c.getByRole("button", { name: "Review buy" }).click();
    await hold(c.getByRole("button", { name: /Hold to buy/ }));

    await expect.poll(() => body).not.toBeNull();
    expect(body).toMatchObject({
      symbol: "BTC-USD", side: "BUY", qty: 7, order_type: "MARKET",
      leverage: 5, stop_loss_pct: 1.5, take_profit_pct: 3,
    });
    expect(body).not.toHaveProperty("limit_price");
  });

  test("a limit order sends its price", async ({ mount, page }) => {
    await stubPaper(page);
    let body: any = null;
    await page.route(`${API}/paper/order`, async r => {
      body = r.request().postDataJSON();
      await r.fulfill({ json: { message: "Limit order resting", order: {} } });
    });

    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByRole("button", { name: "Limit" }).click();
    await c.getByLabel("Limit price").fill("95");
    await c.getByLabel("Quantity").fill("3");
    await c.getByRole("button", { name: "Review buy" }).click();
    await hold(c.getByRole("button", { name: /Hold to buy/ }));

    await expect.poll(() => body).not.toBeNull();
    expect(body).toMatchObject({ order_type: "LIMIT", limit_price: 95, qty: 3 });
  });

  test("a rejected order leaves the ticket usable rather than stuck", async ({ mount, page }) => {
    await stubPaper(page);
    await page.route(`${API}/paper/order`, r =>
      r.fulfill({ status: 400, json: { detail: "Nothing to sell" } }));

    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("5");
    await c.getByRole("button", { name: "Review buy" }).click();
    await hold(c.getByRole("button", { name: /Hold to buy/ }));

    // Rejected orders keep the review open with the quantity intact, so the user can adjust
    // and retry rather than rebuilding the ticket.
    await c.getByRole("button", { name: "Back to ticket" }).click();
    await expect(c.getByLabel("Quantity")).toHaveValue("5");
  });

  test("the ticket never sends an order by itself — review comes first", async ({ mount, page }) => {
    await stubPaper(page);
    let sent = 0;
    await page.route(`${API}/paper/order`, async r => { sent++; await r.fulfill({ json: { message: "ok", order: {} } }); });

    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("3");
    await c.getByRole("button", { name: "Review buy" }).click();

    await expect(c).toContainText("Review order");
    await expect(c).toContainText("Nothing is placed until you do");
    expect(sent).toBe(0);
  });

  test("the review states quantity, cost, margin left and the bracket", async ({ mount, page }) => {
    await stubPaper(page, { available: 100_000 });
    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);

    await c.getByLabel("Quantity").fill("50");
    await c.getByLabel("Leverage").selectOption("5");
    await c.getByRole("button", { name: /Add TP\/SL/ }).click();
    await c.getByPlaceholder("2").fill("2");
    await c.getByRole("button", { name: "Review buy" }).click();

    await expect(c).toContainText("Buy / Long BTC-USD");
    await expect(c).toContainText("5,000.00");         // position value, 50 × 100
    await expect(c).toContainText("1,000.00");         // margin required at 5x
    await expect(c).toContainText("99,000.00");        // margin left afterwards
    await expect(c).toContainText("Stop loss");
    // Leverage has to be spelled out as risk, not just shown as a number.
    await expect(c).toContainText("wipes out the margin");
  });

  test("a click that is not a hold sends nothing", async ({ mount, page }) => {
    await stubPaper(page);
    let sent = 0;
    await page.route(`${API}/paper/order`, async r => { sent++; await r.fulfill({ json: { message: "ok", order: {} } }); });

    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("1");
    await c.getByRole("button", { name: "Review buy" }).click();
    await c.getByRole("button", { name: /Hold to buy/ }).click();      // a tap, not a hold

    await page.waitForTimeout(500);
    expect(sent).toBe(0);
  });

  test("keyboard users are not asked to hold", async ({ mount, page }) => {
    await stubPaper(page);
    let sent = 0;
    await page.route(`${API}/paper/order`, async r => { sent++; await r.fulfill({ json: { message: "ok", order: {} } }); });

    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("1");
    await c.getByRole("button", { name: "Review buy" }).click();
    await c.getByRole("button", { name: /Hold to buy/ }).press("Enter");

    await expect.poll(() => sent).toBe(1);
  });

  test("going back to the ticket keeps everything typed", async ({ mount, page }) => {
    await stubPaper(page);
    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("9");
    await c.getByRole("button", { name: "Review buy" }).click();
    await c.getByRole("button", { name: "Back to ticket" }).click();
    await expect(c.getByLabel("Quantity")).toHaveValue("9");
  });

  test("an unfunded order shows the shortfall in the bear colour", async ({ mount, page }) => {
    await stubPaper(page, { available: 100 });
    const c = await mount(<OrderTicket symbol="BTC-USD" price={100} />);
    await c.getByLabel("Quantity").fill("50");            // needs 5,000, has 100
    await expect(c.getByText("5,000")).toHaveClass(/text-bear/);
  });
});
