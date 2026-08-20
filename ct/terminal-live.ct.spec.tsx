import { expect, test } from "@playwright/experimental-ct-react";
import { request as pwRequest } from "@playwright/test";
import type { Page } from "@playwright/test";
import { OrderTicket } from "../src/components/trade/OrderTicket";
import { PositionsPanel } from "../src/components/trade/PositionsPanel";

/**
 * End to end through the real stack: the real components, the real `src/lib/api.ts`, the real
 * FastAPI backend and the real paper broker. Nothing here is stubbed.
 *
 *   cd "auto trading/algo-bot" && uvicorn api.main:app --port 8000
 *
 * These skip cleanly when nothing is listening. They exist because every other test in this
 * repo mocks one side or the other: the ticket's request shape is checked against a fake
 * server, and the backend's response shape against a fake client. Only here do the two halves
 * have to agree — and only here does an order actually move through the engine.
 *
 * Why component tests rather than a browser flow through /chart: the app sits behind Google
 * OAuth, which Playwright cannot drive (see e2e/README.md). Mounting the components talks to
 * the same backend the page would.
 *
 * The paper broker is in-memory and process-wide, so these tests share one account. They clean
 * up after themselves and use a symbol nothing else touches.
 */

const BACKEND = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

/** Ticket → review → hold, the way a person places an order. */
async function send(c: import("@playwright/test").Locator, side: "buy" | "sell" = "buy") {
  await c.getByRole("button", { name: side === "buy" ? "Review buy" : "Review sell" }).click();
  const confirm = c.getByRole("button", { name: new RegExp(`Hold to ${side}`) });
  const box = (await confirm.boundingBox())!;
  const page = confirm.page();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1_000);
  await page.mouse.up();
}
// What the component test build compiles NEXT_PUBLIC_API_BASE_URL to (playwright-ct.config.ts).
const COMPILED_BASE = "http://localhost:9999";

const SYMBOL = "BTC-USD";

let up = false;

test.beforeAll(async () => {
  const ctx = await pwRequest.newContext({ timeout: 20_000 });
  try {
    up = (await ctx.get(`${BACKEND}/health`, { timeout: 5_000 })).ok();
  } catch {
    up = false;
  }
  await ctx.dispose();
});

/**
 * Points the compiled API base at the real backend. Playwright fetches server-side, so the
 * browser never makes the cross-origin call itself — the permissive CORS header below just
 * keeps the fulfilled response acceptable to the page.
 */
async function useRealBackend(page: Page) {
  await page.route(`${COMPILED_BASE}/**`, async route => {
    const url = route.request().url().replace(COMPILED_BASE, BACKEND);
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: cors });
    }
    const res = await route.fetch({ url });
    await route.fulfill({ response: res, headers: { ...res.headers(), ...cors } });
  });
}

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};

/** Leaves the shared paper account as we found it. */
async function flatten() {
  const ctx = await pwRequest.newContext();
  try {
    for (const o of await (await ctx.get(`${BACKEND}/paper/open-orders`)).json()) {
      await ctx.post(`${BACKEND}/paper/cancel/${o.id}`);
    }
    for (const p of await (await ctx.get(`${BACKEND}/paper/positions`)).json()) {
      await ctx.post(`${BACKEND}/paper/close/${p.symbol}`);
    }
  } catch { /* nothing to clean up */ }
  await ctx.dispose();
}

test.beforeEach(async ({ page }) => {
  test.skip(!up, `no backend on ${BACKEND} — start uvicorn to run these`);
  await flatten();
  await useRealBackend(page);
});

test.afterEach(() => flatten());

/** Ticket and rail together, the way /chart renders them — CT permits one root per test. */
const terminal = (symbol = SYMBOL) => (
  <div style={{ width: 900 }}>
    <OrderTicket symbol={symbol} price={null} />
    <PositionsPanel />
  </div>
);

test.describe("terminal against the live backend", () => {
  // Real network: yfinance is cold on the first order of a run, and cleaning up between tests
  // costs a round trip each. The 15s default in playwright-ct.config.ts is for stubbed tests.
  // Serial on purpose: the paper broker is one process-wide account, so two of these running
  // at once close each other's positions. Same reason the API contract's paper block is serial.
  test.describe.configure({ mode: "serial", timeout: 60_000 });

  test("the ticket reads real margin from the engine", async ({ mount }) => {
    const c = await mount(terminal());
    // Whatever the broker's capital is, the ticket must show a number, not a dash.
    await expect(c.getByText("Available margin")).toBeVisible();
    await expect(c).toContainText(/[\d,]+\.\d\d/);
  });

  test("a market order fills and shows up as a position in the rail", async ({ mount }) => {
    const c = await mount(terminal());
    await c.getByLabel("Quantity").fill("1");
    await send(c);

    // The position exists only if the order really went through the engine.
    await expect(c.locator("td", { hasText: SYMBOL }).first()).toBeVisible({ timeout: 20_000 });
    await expect(c).toContainText("Close");
  });

  test("a limit order below the market rests, and can be cancelled", async ({ mount }) => {
    const c = await mount(terminal());
    await c.getByRole("button", { name: "Limit" }).click();
    // Far below any real price, so it cannot fill during the test.
    await c.getByLabel("Limit price").fill("1");
    await c.getByLabel("Quantity").fill("1");
    await send(c);

    await c.getByRole("button", { name: "Open Orders" }).click();
    await expect(c.locator("td", { hasText: SYMBOL }).first()).toBeVisible({ timeout: 20_000 });

    await c.getByRole("button", { name: "Cancel" }).click();
    await expect(c).toContainText("No resting limit orders.", { timeout: 20_000 });
  });

  test("a bracket order arms the stop loss and take profit on the position", async ({ mount }) => {
    const c = await mount(terminal());
    await c.getByLabel("Quantity").fill("1");
    await c.getByRole("button", { name: /Add TP\/SL/ }).click();
    await c.getByPlaceholder("2").fill("5");
    await c.getByPlaceholder("4").fill("10");
    await send(c);

    await c.getByRole("button", { name: "Stop Orders" }).click();
    // The backend turns the percentages into prices — proof the rules reached the broker.
    await expect(c.locator("td", { hasText: SYMBOL }).first()).toBeVisible({ timeout: 20_000 });
    await expect(c.locator("td.text-bear").first()).not.toBeEmpty();
  });

  test("a trailing stop set on the ticket reaches the broker", async ({ mount }) => {
    const c = await mount(terminal());
    await c.getByLabel("Quantity").fill("1");
    await c.getByRole("button", { name: /Add TP\/SL/ }).click();
    await c.getByLabel("Trailing stop percent").fill("3");
    await send(c);

    await c.getByRole("button", { name: "Stop Orders" }).click();
    // The rail reads the rule back from the engine, so seeing 3% proves the round trip.
    await expect(c.getByText("3%")).toBeVisible({ timeout: 20_000 });
  });

  test("selling with nothing to sell is refused by the engine, not faked", async ({ mount }) => {
    const c = await mount(terminal("ZZZZ-NOT-HELD"));
    await c.getByRole("button", { name: "Sell | Short" }).click();
    await c.getByLabel("Quantity").fill("1");
    await send(c, "sell");

    // A refusal keeps the review open — clearing the ticket would read as a successful send.
    await expect(c.getByRole("button", { name: /Hold to sell/ })).toBeEnabled();
    await c.getByRole("button", { name: "Back to ticket" }).click();
    await expect(c.getByLabel("Quantity")).toHaveValue("1");
  });

  test("closing from the rail removes the position and releases its margin", async ({ mount }) => {
    const c = await mount(terminal());
    await c.getByLabel("Quantity").fill("1");
    await send(c);

    await expect(c.locator("td", { hasText: SYMBOL }).first()).toBeVisible({ timeout: 20_000 });
    await c.getByRole("button", { name: "Close" }).click();
    await expect(c).toContainText("No open positions.", { timeout: 20_000 });
  });
});
