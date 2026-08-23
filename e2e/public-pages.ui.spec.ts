import { expect, test } from "@playwright/test";

/**
 * The unauthenticated surface, plus the middleware that guards everything else.
 *
 * Sign-in is Google OAuth only, so the app behind the login wall cannot be driven here.
 * What these tests do cover is the part a stranger from Reddit or X actually hits first —
 * and the redirect logic that decides whether anything is exposed by accident.
 */

test.describe("landing page", () => {
  test("renders and states the paper-trading promise", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/./);
    // The whole positioning rests on "no real money". If this copy ever disappears the
    // page is making a different, riskier promise than we intend.
    await expect(page.locator("body")).toContainText(/paper|practice|no risk|simulat/i);
  });

  test("offers a way to sign in", async ({ page }) => {
    await page.goto("/");
    const cta = page.getByRole("link", { name: /sign in|get started|log ?in|start/i })
      .or(page.getByRole("button", { name: /sign in|get started|log ?in|start|google/i }));
    await expect(cta.first()).toBeVisible();
  });

  test("has no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    // Third-party analytics failing offline is not our bug; anything else is.
    const ours = errors.filter((e) => !/clarity|analytics|favicon|third-part/i.test(e));
    expect(ours, `console errors:\n${ours.join("\n")}`).toHaveLength(0);
  });

  test("is usable at phone width without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "page scrolls horizontally on a phone").toBeLessThanOrEqual(1);
  });
});

test.describe("login page", () => {
  test("renders the Google sign-in control", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /google/i }).first()).toBeVisible();
  });
});

test.describe("middleware guards every protected route", () => {
  // If any of these stop redirecting, private pages are reachable by URL.
  const protectedPaths = [
    "/dashboard",
    "/strategies",
    "/strategies/new",
    "/chart",
    "/alerts",
    "/intel",
    "/onboarding",
    "/brokers",
  ];

  for (const path of protectedPaths) {
    test(`${path} redirects a signed-out visitor to /login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("an unknown path does not expose app content", async ({ page }) => {
    const res = await page.goto("/definitely-not-a-real-route");
    // Either a 404 or a redirect to login — never a rendered app shell.
    expect(res?.status()).toBeLessThan(500);
    await expect(page.locator("body")).not.toContainText(/portfolio value|win rate/i);
  });
});

test.describe("crawlability", () => {
  test("robots.txt keeps the app out of search results", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    // The private app should be disallowed; the landing page should not be.
    expect(body).toMatch(/disallow:\s*\/dashboard/i);
  });

  test("sitemap.xml is served", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.ok()).toBeTruthy();
    expect(await res.text()).toContain("<urlset");
  });
});
