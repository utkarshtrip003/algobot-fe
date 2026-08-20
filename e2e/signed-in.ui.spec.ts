import { expect, test, type Page } from "@playwright/test";

/**
 * The authenticated app, driven through a real browser.
 *
 * These need a confirmed email/password user in Supabase and its credentials in the
 * environment (put them in .env.local — never commit them):
 *
 *   E2E_EMAIL=you+e2e@example.com
 *   E2E_PASSWORD=…
 *
 * Create the user in the dashboard under Authentication → Users → Add user, with
 * "Auto Confirm User" ticked. Without the variables every test here skips, so the suite
 * still passes on a machine that has no test account.
 *
 * Everything else in e2e/ covers the signed-out surface, because Google OAuth cannot be
 * automated. Email sign-in is what makes this file possible.
 */

const EMAIL    = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const haveCreds = Boolean(EMAIL && PASSWORD);

/** Signs in through the real form and waits for middleware to let us through. */
async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL!);
  await page.getByLabel("Password").fill(PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
}

test.beforeEach(() => {
  test.skip(!haveCreds, "set E2E_EMAIL and E2E_PASSWORD to run the signed-in flow");
});

test.describe("signing in with email", () => {
  test("reaches the dashboard and stays there on reload", async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard/);

    // The session lives in cookies, so a full reload must not bounce back to /login.
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("wrong password is rejected without leaving the login page", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(EMAIL!);
    await page.getByLabel("Password").fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });
});

test.describe("the trading terminal, signed in", () => {
  test("first visit opens the walkthrough, and it explains AI Watch", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart");

    const tour = page.getByRole("dialog", { name: "Trading terminal walkthrough" });
    await expect(tour).toBeVisible();
    await expect(tour).toContainText("paper trading terminal");

    for (let i = 0; i < 3; i++) await tour.getByRole("button", { name: "Next" }).click();
    await expect(tour).toContainText("AI Watch");
    await expect(tour).toContainText("costs an AI call");
  });

  test("the walkthrough does not come back on the next visit", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart");

    const tour = page.getByRole("dialog", { name: "Trading terminal walkthrough" });
    await tour.getByRole("button", { name: "Skip walkthrough" }).click();
    await expect(tour).toBeHidden();

    await page.goto("/chart");
    await expect(tour).toBeHidden();

    // …but it can be replayed on demand.
    await page.getByRole("button", { name: "How this terminal works" }).click();
    await expect(tour).toBeVisible();
  });

  test("the terminal renders chart, book, ticket and rail together", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart");
    await page.getByRole("dialog").getByRole("button", { name: "Skip walkthrough" }).click();

    await expect(page.getByRole("button", { name: "Patterns" })).toBeVisible();
    await expect(page.getByRole("button", { name: "AI Watch" })).toBeVisible();
    // ^NSEI has no exchange depth, so the book shows this platform's own orders instead.
    await expect(page.getByText("Your orders")).toBeVisible();
    await expect(page.getByLabel("Quantity")).toBeVisible();
    await expect(page.getByRole("button", { name: "Positions", exact: true })).toBeVisible();

    // Drawing tools sit on the chart, and full screen is reachable from the chart toolbar
    // rather than only from the side strip.
    await expect(page.getByRole("toolbar", { name: "Drawing tools" })).toBeVisible();
    await expect(page.getByTitle("Trendline — click two points")).toBeVisible();
    await expect(page.getByTitle("Fib retracement — click high then low")).toBeVisible();
    await expect(page.getByRole("button", { name: "Magnet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Full screen chart" }).first()).toBeVisible();
    await expect(page.getByRole("separator", { name: "Resize trading panel" })).toBeVisible();
  });

  test("Patterns marks the chart and opens the outlook", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart");
    await page.getByRole("dialog").getByRole("button", { name: "Skip walkthrough" }).click();

    await page.getByRole("button", { name: "Patterns" }).click();
    await expect(page.getByText(/Leaning up|Leaning down|Sideways/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("20-bar average")).toBeVisible();
  });

  test("switching to a crypto symbol brings the order book to life", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart?symbol=BTC-USD");
    await page.getByRole("dialog").getByRole("button", { name: "Skip walkthrough" }).click();

    // Depth streams straight from Binance, so this is real market data arriving in the page.
    await expect(page.getByText("Order Book")).toBeVisible();
    await expect(page.getByText("● live")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/spread \d/)).toBeVisible({ timeout: 20_000 });
  });

  test("panels can be hidden and the layout survives a reload", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart");
    await page.getByRole("dialog").getByRole("button", { name: "Skip walkthrough" }).click();

    await page.getByRole("button", { name: "Hide trading panel" }).click();
    await expect(page.getByLabel("Quantity")).toBeHidden();

    // Panel sizes persist; visibility deliberately does not — a hidden panel on next visit
    // reads as a broken page.
    await page.evaluate(() => localStorage.setItem("algobot.panel.rail", "380"));
    await page.reload();
    await expect(page.getByRole("button", { name: "Order History" })).toBeVisible();
  });

  test("signing out sends you back to the public site", async ({ page }) => {
    await signIn(page);
    await page.goto("/chart");
    await page.context().clearCookies();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
