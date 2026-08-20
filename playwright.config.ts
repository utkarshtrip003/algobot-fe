import { defineConfig, devices } from "@playwright/test";
import fs from "fs";

// Playwright is not Next, so it never reads .env.local by itself. The signed-in tests look
// for E2E_EMAIL / E2E_PASSWORD there, next to the Supabase keys they belong with. Five lines
// beats a dotenv dependency, and anything already in the environment wins.
for (const line of fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8").split("\n") : []) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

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
