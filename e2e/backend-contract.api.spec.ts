import { expect, request as pwRequest, test } from "@playwright/test";

/**
 * The frontend/backend contract, checked against a running backend.
 *
 * Start it first:  cd "auto trading/algo-bot" && uvicorn api.main:app --port 8000
 * Every test here skips cleanly if nothing is listening, so the suite still passes with the
 * backend down — it just tells you it did not check.
 *
 * These assert the shapes `src/lib/api.ts` depends on, and the two properties the August 2026
 * accuracy work established: that endpoints spending money are authenticated, and that
 * historical S/R signals contain no future information.
 */

const API = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";

let up = false;
let ctx: Awaited<ReturnType<typeof pwRequest.newContext>>;

test.beforeAll(async () => {
  ctx = await pwRequest.newContext({ baseURL: API, timeout: 60_000 });
  try {
    up = (await ctx.get("/health", { timeout: 5_000 })).ok();
  } catch {
    up = false;
  }
});

test.afterAll(async () => ctx?.dispose());

test.beforeEach(() => {
  test.skip(!up, `no backend on ${API} — start uvicorn to run these`);
});

test.describe("health", () => {
  test("reports ok", async () => {
    expect(await (await ctx.get("/health")).json()).toMatchObject({ status: "ok" });
  });
});

test.describe("endpoints that cost money require auth", () => {
  // /market-data/ai-levels spends Anthropic tokens per call. If this ever returns 200
  // unauthenticated, anyone on the internet can bill you.
  test("ai-levels rejects an anonymous caller", async () => {
    const res = await ctx.get("/market-data/ai-levels?symbol=BTC-USD&timeframe=1h");
    expect(res.status(), "ai-levels must not be open to the world").toBe(401);
  });

  test("strategy signals reject an anonymous caller", async () => {
    expect((await ctx.get("/backtest/some-id/signals")).status()).toBe(401);
  });

  test("strategies list rejects an anonymous caller", async () => {
    expect((await ctx.get("/strategies")).status()).toBe(401);
  });
});

test.describe("paper trading contract", () => {
  // The paper broker is a single process-wide account, so these must not race each other.
  test.describe.configure({ mode: "serial" });

  // The trading terminal reads these on every render; a shape change here empties the panel
  // silently rather than erroring.
  test("margin reports capital, used and available", async () => {
    const res = await ctx.get("/paper/margin");
    expect(res.ok()).toBeTruthy();
    const m = await res.json();
    expect(m).toMatchObject({
      capital: expect.any(Number), used: expect.any(Number), available: expect.any(Number),
    });
    expect(m.used).toBeLessThanOrEqual(m.capital);
  });

  test("open orders return the fields the Open Orders tab renders", async () => {
    const res = await ctx.get("/paper/open-orders");
    expect(res.ok()).toBeTruthy();
    const orders = await res.json();
    expect(Array.isArray(orders)).toBeTruthy();
    for (const o of orders) {
      expect(o).toMatchObject({
        id: expect.any(String), symbol: expect.any(String),
        side: expect.stringMatching(/^(BUY|SELL)$/), qty: expect.any(Number),
      });
    }
  });

  test("a sell with no position is refused rather than reported as filled", async () => {
    // The dangerous failure: a 200 here means the UI tells the user they are short when
    // nothing happened. Long-only simulator, so this must be a 4xx.
    const res = await ctx.post("/paper/order", {
      data: { symbol: "NO-SUCH-POSITION-XYZ", side: "SELL", qty: 1 },
    });
    expect(res.status(), "naked sell must not report a fill").toBeGreaterThanOrEqual(400);
  });

  test("a limit order without a price is refused", async () => {
    const res = await ctx.post("/paper/order", {
      data: { symbol: "BTC-USD", side: "BUY", qty: 1, order_type: "LIMIT" },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).detail).toContain("limit price");
  });

  test("closing a position reports profit and loss, not the exit price", async () => {
    // Regression: the endpoint returned order.price, so closing Bitcoin a few rupees down
    // reported a 68,000 profit.
    const placed = await ctx.post("/paper/order", {
      data: { symbol: "BTC-USD", side: "BUY", qty: 1 },
    });
    test.skip(!placed.ok(), "could not open a position to close");
    const entry = (await placed.json()).order.price as number;

    const closed = await ctx.post("/paper/close/BTC-USD");
    expect(closed.ok()).toBeTruthy();
    const { pnl } = await closed.json();
    // A round-trip within a second moves pennies, never the whole notional.
    expect(Math.abs(pnl)).toBeLessThan(entry * 0.05);
  });

  test("cancelling an unknown order 404s instead of pretending", async () => {
    const res = await ctx.post("/paper/cancel/00000000-0000-0000-0000-000000000000");
    expect(res.status()).toBe(404);
  });
});

test.describe("UDF datafeed contract", () => {
  // The shape TradingView's Advanced Charts library expects. It is unforgiving: a wrong field
  // name shows as an empty chart with no error anywhere.
  test("config advertises resolutions and search", async () => {
    const cfg = await (await ctx.get("/udf/config")).json();
    expect(cfg.supported_resolutions).toContain("5");
    expect(cfg.supported_resolutions).toContain("1D");
    expect(cfg.supports_search).toBe(true);
  });

  test("symbol info sets a session that matches the market", async () => {
    const crypto = await (await ctx.get("/udf/symbols?symbol=BTC-USD")).json();
    expect(crypto).toMatchObject({ session: "24x7", type: "crypto", has_intraday: true });

    // An NSE stock on a 24x7 session draws empty candles all night.
    const stock = await (await ctx.get("/udf/symbols?symbol=TCS.NS")).json();
    expect(stock.session).not.toBe("24x7");
    expect(stock.timezone).toBe("Asia/Kolkata");
  });

  test("history returns parallel arrays of equal length, in time order", async () => {
    const to = Math.floor(Date.now() / 1000);
    const from = to - 60 * 60 * 24 * 3;
    const h = await (await ctx.get(`/udf/history?symbol=BTC-USD&resolution=60&from=${from}&to=${to}`)).json();

    expect(h.s).toBe("ok");
    expect(h.t.length).toBeGreaterThan(0);
    for (const k of ["o", "h", "l", "c", "v"]) expect(h[k].length).toBe(h.t.length);
    expect([...h.t]).toEqual([...h.t].sort((a: number, b: number) => a - b));
    // Every bar has to be a real bar, or the library renders a broken candle.
    h.t.forEach((_: number, i: number) => {
      expect(h.h[i]).toBeGreaterThanOrEqual(h.l[i]);
    });
  });

  test("a range we have no data for says so instead of returning nothing", async () => {
    // 2001: far older than any history here. Without s:"no_data" the library walks backwards
    // forever asking for older ranges.
    const h = await (await ctx.get("/udf/history?symbol=BTC-USD&resolution=60&from=1000000000&to=1000086400")).json();
    expect(h.s).toBe("no_data");
    expect(h.nextTime === undefined || typeof h.nextTime === "number").toBe(true);
  });

  test("search finds symbols by fragment", async () => {
    const hits = await (await ctx.get("/udf/search?query=BTC")).json();
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]).toMatchObject({ symbol: expect.any(String), ticker: expect.any(String) });
  });
});

test.describe("scanner contract", () => {
  test("presets carry the indicator shape the strategy builder produces", async () => {
    const res = await ctx.get("/scanner/presets");
    expect(res.ok()).toBeTruthy();
    const presets = await res.json();
    expect(presets.length).toBeGreaterThan(0);
    for (const p of presets) {
      expect(p).toMatchObject({ id: expect.any(String), name: expect.any(String), blurb: expect.any(String) });
      // Same fields as strategy_indicators, so a screen can become a strategy later.
      for (const i of p.indicators) {
        expect(i).toMatchObject({ indicator_type: expect.any(String), condition: expect.any(String) });
      }
    }
  });

  test("a scan returns hits with the readings that caused them", async () => {
    const res = await ctx.post("/scanner/run", {
      data: { universe: "crypto", timeframe: "1h", preset: "above_20ema" },
    });
    expect(res.ok()).toBeTruthy();
    const out = await res.json();
    expect(out.scanned).toBeGreaterThan(0);
    for (const h of out.hits) {
      expect(h).toMatchObject({
        symbol: expect.any(String), price: expect.any(Number), change_pct: expect.any(Number),
      });
      // A hit with no values is a hit the user cannot check.
      expect(Object.keys(h.values).length).toBeGreaterThan(0);
    }
  });

  test("an unknown preset 404s rather than scanning nothing", async () => {
    const res = await ctx.post("/scanner/run", { data: { preset: "no-such-screen" } });
    expect(res.status()).toBe(404);
  });

  test("a scan with no conditions is refused", async () => {
    const res = await ctx.post("/scanner/run", { data: { universe: "crypto" } });
    expect(res.status()).toBe(400);
  });
});

test.describe("support-resistance contract", () => {
  test("returns the shape src/lib/api.ts declares as SRLevels", async () => {
    const res = await ctx.get(
      "/market-data/support-resistance?symbol=BTC-USD&timeframe=1h&lookback=5&levels=3",
    );
    test.skip(res.status() === 404, "no market data for this symbol right now");
    expect(res.ok()).toBeTruthy();

    const body = await res.json();
    expect(Array.isArray(body.support)).toBeTruthy();
    expect(Array.isArray(body.resistance)).toBeTruthy();
    expect(Array.isArray(body.signals)).toBeTruthy();
    expect(typeof body.current_price).toBe("number");
    expect(typeof body.atr).toBe("number");

    for (const s of body.signals) {
      expect(typeof s.time).toBe("number");
      expect(["BUY", "SELL"]).toContain(s.action);
      expect(typeof s.level).toBe("number");
    }
  });

  test("support sits below the current price and resistance above", async () => {
    const res = await ctx.get(
      "/market-data/support-resistance?symbol=BTC-USD&timeframe=1h&lookback=5&levels=3",
    );
    test.skip(res.status() === 404, "no market data for this symbol right now");
    const { support, resistance, current_price } = await res.json();
    for (const s of support) expect(s, `support ${s} is above price`).toBeLessThanOrEqual(current_price * 1.001);
    for (const r of resistance) expect(r, `resistance ${r} is below price`).toBeGreaterThanOrEqual(current_price * 0.999);
  });

  test("signals come back in time order", async () => {
    const res = await ctx.get("/market-data/support-resistance?symbol=BTC-USD&timeframe=1h");
    test.skip(res.status() === 404, "no market data for this symbol right now");
    const times = (await res.json()).signals.map((s: any) => s.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  test("historical signals carry per-bar levels, not one global pair", async () => {
    // Regression guard for the lookahead bug: the old implementation computed one set of
    // levels from the whole dataframe and stamped it on every bar, so every signal shared
    // the same handful of `level` values. Causal replay re-derives levels as price moves.
    const res = await ctx.get("/market-data/support-resistance?symbol=BTC-USD&timeframe=1h");
    test.skip(res.status() === 404, "no market data for this symbol right now");
    const { signals, support, resistance } = await res.json();
    test.skip(signals.length < 8, "not enough signals in this window to judge");

    const shown = new Set<number>([...support, ...resistance]);
    const usedByHistory = new Set<number>(signals.map((s: any) => s.level));
    // At least one historical signal should reference a level that is NOT in today's
    // displayed set — proving history was evaluated against its own levels.
    const historical = [...usedByHistory].filter((l) => !shown.has(l));
    expect(
      historical.length,
      "every historical signal used a currently-displayed level — levels may not be causal",
    ).toBeGreaterThan(0);
  });
});

test.describe("candles contract", () => {
  test("returns the CandleBar shape the chart expects", async () => {
    const res = await ctx.get("/market-data/candles?symbol=BTC-USD&timeframe=1h");
    test.skip(res.status() === 404, "no market data for this symbol right now");
    expect(res.ok()).toBeTruthy();

    const bars = await res.json();
    expect(Array.isArray(bars)).toBeTruthy();
    expect(bars.length).toBeGreaterThan(0);

    for (const b of bars.slice(0, 5)) {
      for (const k of ["time", "open", "high", "low", "close"]) {
        expect(typeof b[k], `${k} must be numeric`).toBe("number");
      }
      expect(b.high).toBeGreaterThanOrEqual(b.low);
    }
    const times = bars.map((b: any) => b.time);
    expect(times, "candles must be in time order").toEqual([...times].sort((a, b) => a - b));
  });

  test("an unknown symbol 404s rather than returning junk", async () => {
    const res = await ctx.get("/market-data/candles?symbol=NOT_A_REAL_SYMBOL_XYZ");
    expect([404, 400]).toContain(res.status());
  });
});

test.describe("strategy library", () => {
  test("is readable and every entry has what the beginner cards render", async () => {
    const res = await ctx.get("/strategy-library");
    expect(res.ok()).toBeTruthy();
    const items = await res.json();
    expect(items.length).toBeGreaterThan(0);

    for (const s of items) {
      expect(typeof s.id).toBe("string");
      expect(typeof s.name).toBe("string");
      expect(typeof s.timeframe).toBe("string");
      // describeStrategy() derives the plain-English line from buy.indicators — without it
      // the library card falls back to "No entry rules set yet."
      expect(Array.isArray(s.buy?.indicators), `${s.id} has no buy.indicators`).toBeTruthy();
      for (const ind of s.buy.indicators) {
        expect(typeof ind.indicator_type).toBe("string");
        expect(typeof ind.condition).toBe("string");
      }
    }
  });
});
