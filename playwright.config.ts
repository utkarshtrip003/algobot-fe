import { defineConfig, devices } from "@playwright/test";

/**
 * Two suites with different needs:
 *
 *  - `ui`  drives a browser against `next dev` (started for you below).
 *  - `api` hits the backend directly with Playwright's request fixture and needs no browser.
 *          Start the backend yourself first: `uvicorn api.main:app --port 8000` in algo-bot.
 *          Its tests skip cleanly if nothing is listening, so `npx playwright test` works
 *          with the backend down.
 *
 * Sign-in is Google OAuth only, so the authenticated app (dashboard, chart, strategies)
 * cannot be driven end to end here — Google blocks automated sign-in. These tests therefore
 * cover the unauthenticated surface and the middleware that guards everything else. See
 * `e2e/README.md` for what it would take to cover the rest.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"]],

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100",
    trace: "on-first-retry",
  },

  projects: [
    { name: "ui", use: { ...devices["Desktop Chrome"] }, testMatch: /.*\.ui\.spec\.ts/ },
    { name: "api", use: {}, testMatch: /.*\.api\.spec\.ts/ },
  ],

  webServer: {
    command: "npx next dev --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
