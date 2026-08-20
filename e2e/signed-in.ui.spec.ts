import { expect, test, type Page } from "@playwright/test";

/**
 * The authenticated app, driven through a real browser.
 *
 * Identity is innovest's now: a DRF token in a cookie, issued by phone OTP or Google. Neither
 * can be automated — an OTP arrives by SMS and Google blocks scripted sign-in — so these tests
 * plant a token issued out of band. Put one in .env.local (never commit it):
 *
 *   E2E_TOKEN=<40-char key from authtoken_token>
 *   E2E_USER_ID=<that token's user uuid>
 *
 * Get one by signing in on innovest, or:
 *   python manage.py shell -c "from rest_framework.authtoken.models import Token; \
 *     from django.contrib.auth import get_user_model; u=get_user_model().objects.first(); \
 *     print(Token.objects.get_or_create(user=u)[0].key, u.id)"
 *
 * Without the variables every test here skips, so the suite still passes without a test account.
 */

const TOKEN   = process.env.E2E_TOKEN;
const USER_ID = process.env.E2E_USER_ID;
const haveCreds = Boolean(TOKEN && USER_ID);

/** Plants the session cookies the middleware and API client both read. */
async function signIn(page: Page) {
  await page.context().addCookies([
    { name: "algobot_token", value: TOKEN!, url: "http://127.0.0.1:3100" },
    { name: "algobot_user",  value: USER_ID!, url: "http://127.0.0.1:3100" },
  ]);
  await page.goto("/dashboard");
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
}

test.beforeEach(() => {
  test.skip(!haveCreds, "set E2E_TOKEN and E2E_USER_ID to run the signed-in flow");
});

test.describe("session", () => {
  test("a token cookie gets past the guard and survives a reload", async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard/);

    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("no cookie means no app", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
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
