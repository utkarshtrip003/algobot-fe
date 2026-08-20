# End-to-end tests

```bash
npm run test:e2e          # everything (next dev is started for you)
npm run test:e2e:ui       # browser tests only
npm run test:e2e:api      # backend contract only
npm run test:e2e:headed   # watch it run in a real browser
```

The `api` suite needs the backend running:

```bash
cd "../auto trading/algo-bot" && uvicorn api.main:app --port 8000
```

If nothing is listening it **skips rather than fails**, so `npm run test:e2e` stays green with
the backend down — it just tells you it did not check.

## What is covered

**`public-pages.ui.spec.ts`** — the surface a stranger from Reddit or X hits first:

- The landing page renders, states the paper-trading promise, and offers a sign-in.
- No console errors (third-party analytics noise filtered out).
- No horizontal scrolling at 390px. Most of this audience arrives on a phone.
- **Every protected route redirects a signed-out visitor to `/login`.** This is the important
  one — if middleware regresses, private pages become reachable by URL.
- `robots.txt` keeps the app out of search results; `sitemap.xml` is served.

**`backend-contract.api.spec.ts`** — the contract `src/lib/api.ts` depends on:

- **Endpoints that cost money are authenticated.** `/market-data/ai-levels` spends Anthropic
  tokens per call; if it ever answers 200 anonymously, anyone can bill you.
- `/market-data/support-resistance` returns the declared `SRLevels` shape, support sits below
  the current price and resistance above, and signals arrive in time order.
- **A causality regression guard.** The old S/R implementation computed one set of levels from
  the whole dataframe and stamped it on every historical bar, so every signal shared the same
  few `level` values. The test asserts that at least one historical signal references a level
  *not* in today's displayed set — which can only happen if history was evaluated against its
  own levels. See `tests/test_causal_sr.py` in the backend for the direct version.
- Candles match the `CandleBar` shape, `high >= low`, bars in time order, unknown symbols 404.
- Every strategy-library entry has the `buy.indicators` that `describeStrategy()` needs;
  without it the beginner cards silently degrade to "No entry rules set yet."

## What is NOT covered, and why

**The entire authenticated app** — dashboard, `FirstRun`, `GettingStarted`, the chart, the
strategy builder, the AI S/R button, the signal tooltips.

Sign-in is **Google OAuth only** (`src/store/auth.ts`), and Google actively blocks automated
sign-in. There is no email/password path to script against, so Playwright cannot get past the
login wall.

To close this gap, in increasing order of effort:

1. **Enable email/password auth in Supabase for a test user.** Create one dedicated test
   account, put its credentials in `.env.test` (gitignored), and add a `storageState` setup
   project that signs in once and reuses the session across specs. This is the standard
   Playwright pattern and would unlock everything above. It does mean enabling a second auth
   method on the project.
2. **Mint a session token out of band** with the Supabase admin API and inject the cookie.
   Needs the service-role key, which is not currently in use anywhere — worth avoiding.
3. **Component testing** for the beginner UI in isolation, which sidesteps auth entirely but
   tests less than it appears to: it would not catch a broken middleware or a bad API shape.

Option 1 is the one worth doing. Until then, the pure logic behind those components is covered
by `src/lib/explain.test.ts` (45 assertions, run with `npx tsx src/lib/explain.test.ts`), and
the backend behind them by the 31 pytest tests in the algo-bot repo.

## Note on the dev server

The config runs `next dev` on port 3100 to avoid colliding with a dev server you already have
on 3000. `reuseExistingServer` is on outside CI, so an already-running 3100 is reused.

## Signed-in tests

`signed-in.ui.spec.ts` drives the authenticated app — the dashboard, the trading terminal, the
walkthrough — through a real browser. It needs an email/password user, because Google OAuth
cannot be automated:

1. Supabase dashboard → **Authentication → Users → Add user**, tick **Auto Confirm User**.
2. Put the credentials in `.env.local` (already git-ignored):

   ```
   E2E_EMAIL=you+e2e@example.com
   E2E_PASSWORD=…
   ```

`playwright.config.ts` reads that file, and every test in the spec skips when the variables are
missing — so the suite still passes on a machine with no test account.

Use a throwaway account. These tests sign in for real and touch real app state.
