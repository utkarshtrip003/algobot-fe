import { defineConfig, devices } from "@playwright/experimental-ct-react";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

// package.json sets "type": "module", so __dirname does not exist here.
const dir = path.dirname(fileURLToPath(import.meta.url));

/**
 * Component tests for the beginner UI.
 *
 * These exist because the app itself is behind Google OAuth, which Playwright cannot drive.
 * Vite serves the components directly, so no login, no middleware, no backend — which means
 * they verify real interactive behaviour (does the popover open, does the checklist derive
 * the right step) without the auth wall.
 *
 * They do NOT replace end-to-end flow tests. See e2e/README.md.
 */
export default defineConfig({
  testDir: "./ct",
  snapshotDir: "./ct/__snapshots__",
  timeout: 15_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    trace: "on-first-retry",
    ctViteConfig: {
      plugins: [react()],
      resolve: { alias: { "@": path.resolve(dir, "./src") } },
      // Vite has no process.env, and src/lib/api.ts → src/lib/supabase.ts reads three
      // NEXT_PUBLIC_* vars at import time. Dummy values keep the module graph loadable; the
      // API base points at a port nothing listens on, so a test that forgets to stub a call
      // fails loudly instead of hitting a real backend.
      define: {
        "process.env.NEXT_PUBLIC_SUPABASE_URL": '"http://localhost:54321"',
        "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": '"ct-anon-key"',
        "process.env.NEXT_PUBLIC_API_BASE_URL": '"http://localhost:9999"',
      },
    },
  },
  projects: [{ name: "ct", use: { ...devices["Desktop Chrome"] } }],
});
