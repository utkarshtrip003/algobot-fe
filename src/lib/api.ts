import { supabase } from "@/lib/supabase";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

function send(path: string, token: string | undefined, init?: RequestInit) {
  return fetch(`${BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    ...init,
  });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Attach the signed-in user's JWT so the backend can scope data to them.
  const { data } = await supabase.auth.getSession();
  let res = await send(path, data.session?.access_token, init);

  // The cached access token can be stale (expired, or refreshed by another tab), which the
  // backend rejects. Force a refresh and retry once rather than surfacing a spurious 401 —
  // every API call goes through here, so one guard covers all of them.
  if (res.status === 401) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    if (refreshed.session?.access_token) {
      res = await send(path, refreshed.session.access_token, init);
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Market data ────────────────────────────────────────────────────────────────
export const api = {
  candles: (symbol: string, timeframe = "5m") =>
    request<CandleBar[]>(`/market-data/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}`),

  searchSymbols: (q: string, market: "crypto" | "stocks") =>
    request<SymbolHit[]>(`/market-data/search?q=${encodeURIComponent(q)}&market=${market}`),

  quote: (symbol: string) =>
    request<Quote>(`/market-data/quote?symbol=${encodeURIComponent(symbol)}`),

  indicatorPreview: (params: Record<string, string | number>) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))
    ).toString();
    return request<{ time: number; value: number }[]>(`/market-data/indicator-preview?${qs}`);
  },

  // ── Strategies ──────────────────────────────────────────────────────────────
  listStrategies: () => request<Strategy[]>("/strategies"),
  getStrategy:    (id: string) => request<Strategy>(`/strategies/${id}`),
  createStrategy: (body: CreateStrategyBody) =>
    request<Strategy>("/strategies", { method: "POST", body: JSON.stringify(body) }),
  updateStrategy: (id: string, body: Partial<Strategy>) =>
    request<Strategy>(`/strategies/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteStrategy: (id: string) =>
    request<void>(`/strategies/${id}`, { method: "DELETE" }),
  addIndicator:   (strategyId: string, body: IndicatorBody) =>
    request<StrategyIndicator>(`/strategies/${strategyId}/indicators`, {
      method: "POST", body: JSON.stringify(body),
    }),
  deleteIndicator: (strategyId: string, indicatorId: string) =>
    request<void>(`/strategies/${strategyId}/indicators/${indicatorId}`, { method: "DELETE" }),

  // ── Alerts ──────────────────────────────────────────────────────────────────
  listAlerts:   (limit = 50) => request<AlertRecord[]>(`/alerts?limit=${limit}`),
  dismissAlert: (id: string) => request<void>(`/alerts/${id}/dismiss`, { method: "PATCH" }),
  deleteAlert:  (id: string) => request<void>(`/alerts/${id}`, { method: "DELETE" }),

  // ── Brokers (bring-your-own API key) ────────────────────────────────────────
  supportedBrokers: () => request<SupportedBroker[]>("/brokers/supported"),
  myBrokers:        () => request<BrokerConnection[]>("/brokers"),
  connectBroker:    (broker: string, body: { api_key: string; api_secret: string }) =>
    request<{ broker: string; status: string; balances?: Record<string, number> }>(`/brokers/${broker}`, {
      method: "POST", body: JSON.stringify(body),
    }),
  disconnectBroker: (broker: string) =>
    request<void>(`/brokers/${broker}`, { method: "DELETE" }),
  brokerBalances:   (broker: string) =>
    request<{ balances: Record<string, number> }>(`/brokers/${broker}/balances`),

  // ── Go live (real money) ────────────────────────────────────────────────────
  liveEligibility: (strategyId: string) =>
    request<LiveEligibility>(`/live/eligibility/${strategyId}`),
  goLive: (strategyId: string, body: { broker: string; capital: number; confirm: boolean }) =>
    request<{ status: string; broker: string; capital: number; message: string }>(`/live/${strategyId}`, {
      method: "POST", body: JSON.stringify(body),
    }),
  stopLive: (strategyId: string) =>
    request<{ status: string; note: string }>(`/live/${strategyId}`, { method: "DELETE" }),

  // ── Zerodha ─────────────────────────────────────────────────────────────────
  zerodhaStatus:   () => request<ZerodhaStatus>("/zerodha/status"),
  zerodhaLoginUrl: () => request<{ url: string }>("/zerodha/login-url"),
  zerodhaOrder:    (body: ZerodhaOrderBody) =>
    request("/zerodha/orders", { method: "POST", body: JSON.stringify(body) }),

  // ── Custom formula ──────────────────────────────────────────────────────────
  customIndicator: (body: { symbol: string; timeframe: string; formula: string; name: string }) =>
    request<{ time: number; value: number }[]>("/market-data/custom-indicator", {
      method: "POST", body: JSON.stringify(body),
    }),

  pineIndicator: (body: { symbol: string; timeframe: string; script: string; name: string }) =>
    request<{ time: number; value: number }[]>("/market-data/pine-indicator", {
      method: "POST", body: JSON.stringify(body),
    }),

  // Costs an Anthropic call, so only ever fire this from an explicit user action.
  aiLevels: (p: { symbol: string; timeframe: string }) =>
    request<AiLevels>(
      `/market-data/ai-levels?symbol=${encodeURIComponent(p.symbol)}&timeframe=${p.timeframe}`
    ),

  // Also an Anthropic call — fired only when a new candlestick pattern prints, never on a timer.
  aiWatch: (p: { symbol: string; timeframe: string; pattern?: string }) => {
    const qs = new URLSearchParams({
      symbol: p.symbol, timeframe: p.timeframe,
      ...(p.pattern ? { pattern: p.pattern } : {}),
    }).toString();
    return request<AiWatch>(`/market-data/ai-watch?${qs}`);
  },

  pivotPoints: (p: { symbol: string; timeframe: string }) =>
    request<PivotPoints>(`/market-data/pivot-points?symbol=${encodeURIComponent(p.symbol)}&timeframe=${p.timeframe}`),

  supportResistance: (p: { symbol: string; timeframe: string; lookback?: number; levels?: number }) => {
    const qs = new URLSearchParams({
      symbol: p.symbol, timeframe: p.timeframe,
      ...(p.lookback ? { lookback: String(p.lookback) } : {}),
      ...(p.levels  ? { levels:   String(p.levels)   } : {}),
    }).toString();
    return request<SRLevels>(`/market-data/support-resistance?${qs}`);
  },

  // ── Scanner ─────────────────────────────────────────────────────────────────
  scannerPresets: () => request<ScanPreset[]>("/scanner/presets"),
  scannerRun: (body: {
    universe?: string; timeframe?: string; preset?: string;
    indicators?: ScanIndicator[]; logic?: "AND" | "OR"; symbols?: string[];
  }) => request<ScanResult>("/scanner/run", { method: "POST", body: JSON.stringify(body) }),

  // ── Dashboard ───────────────────────────────────────────────────────────────
  dashboardSummary: () => request<DashboardSummary>("/dashboard/summary"),

  // ── Paper Trading ───────────────────────────────────────────────────────────
  paperSummary: () => request<PaperSummary>("/paper/summary"),
  paperPositions: () => request<PaperPosition[]>("/paper/positions"),
  paperOrders: () => request<PaperOrder[]>("/paper/orders"),
  paperPortfolio: () => request<PaperPortfolio>("/paper/portfolio"),
  arbScan: (token = "ethereum", size_usd = 1000, gas_usd = 6) =>
    request<ArbScan>(`/arb/scan?token=${encodeURIComponent(token)}&size_usd=${size_usd}&gas_usd=${gas_usd}`),
  paperExecute: (strategyId: string, body?: { stop_loss_pct?: number; take_profit_pct?: number }) =>
    request<{ message: string; order: PaperOrder }>(`/paper/execute/${strategyId}`, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    }),
  paperClose: (symbol: string) =>
    request<{ message: string; pnl: number }>(`/paper/close/${encodeURIComponent(symbol)}`, { method: "POST" }),
  paperMargin:     () => request<PaperMargin>("/paper/margin"),
  paperOpenOrders: () => request<PaperOpenOrder[]>("/paper/open-orders"),
  paperCancel:     (orderId: string) =>
    request<{ message: string; status: string }>(`/paper/cancel/${orderId}`, { method: "POST" }),
  paperManualOrder: (body: { symbol: string; side: "BUY" | "SELL"; qty: number; stop_loss_pct?: number; take_profit_pct?: number; trailing_stop_pct?: number; order_type?: "MARKET" | "LIMIT"; limit_price?: number; leverage?: number }) =>
    request<{ message: string; order: PaperOrder }>("/paper/order", { method: "POST", body: JSON.stringify(body) }),
  paperSetExit: (symbol: string, body: { stop_loss_pct?: number; take_profit_pct?: number }) =>
    request<{ message: string }>(`/paper/set-exit/${encodeURIComponent(symbol)}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // ── AI ──────────────────────────────────────────────────────────────────────
  aiGenerateStrategy: (text: string) =>
    request<CreateStrategyBody & { indicators: IndicatorBody[] }>("/ai/generate-strategy", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  aiCreateFromGoal: (text: string, market: "crypto" | "stocks" = "crypto") =>
    request<Strategy>("/ai/create-from-goal", {
      method: "POST",
      body: JSON.stringify({ text, market }),
    }),
  aiImproveStrategy: (id: string) =>
    request<{ message: string; reasoning: string }>(`/ai/improve/${id}`, { method: "POST" }),
  aiImprovements: (strategyId: string) =>
    request<ImprovementLogEntry[]>(`/ai/improvements/${strategyId}`),
  aiPineScript: (prompt: string) =>
    request<{ name: string; overlay: boolean; script: string }>("/ai/pine-script", {
      method: "POST",
      body: JSON.stringify({ prompt }),
    }),
  aiOptimizeStrategy: (id: string, days = 30, instructions?: string) =>
    request<{
      accepted: boolean;
      reasoning: string;
      message: string;
      score_before: number;
      score_after: number;
      baseline: { total_return_pct: number; win_rate: number; max_drawdown: number; total_trades: number };
      improved: { total_return_pct: number; win_rate: number; max_drawdown: number; total_trades: number };
    }>(`/ai/optimize/${id}?days=${days}`, {
      method: "POST",
      body: JSON.stringify({ instructions: instructions || null }),
    }),

  // ── News / Market Intelligence ──────────────────────────────────────────────
  newsFeed: (category: "general" | "crypto" | "forex" = "general", limit = 25) =>
    request<NewsFeedResponse>(`/news/feed?category=${category}&limit=${limit}`),
  newsMomentum: () =>
    request<NewsMomentumResponse>("/news/momentum"),
  newsTopPicks: () =>
    request<NewsTopPicksResponse>("/news/top-picks"),

  // ── Backtest ────────────────────────────────────────────────────────────────
  backtest: (strategyId: string, days = 90) =>
    request<BacktestResult>(`/backtest/${strategyId}?days=${days}`),
  strategySignals: (strategyId: string) =>
    request<{ signals: StrategySignal[] }>(`/backtest/${strategyId}/signals`),
  backtestPair: (buyStrategyId: string, days = 30) =>
    request<BacktestResult>(`/backtest/pair/${buyStrategyId}?days=${days}`),

  // ── Feedback ────────────────────────────────────────────────────────────────
  submitFeedback: (message: string) =>
    request<{ ok: boolean }>("/feedback", { method: "POST", body: JSON.stringify({ message }) }),

  // ── Strategy Library ────────────────────────────────────────────────────────
  libraryStrategies: () =>
    request<any[]>("/strategy-library"),
  libraryStrategy: (id: string) =>
    request<any>(`/strategy-library/${id}`),
  importLibraryStrategy: (id: string, symbol: string) =>
    request<any>(`/strategy-library/${id}/import`, {
      method: "POST",
      body: JSON.stringify({ symbol }),
    }),

  // ── External Strategies ─────────────────────────────────────────────────────
  qqTemplates: () =>
    request<any[]>("/external-strategies/quiverquant/templates"),
  qqTest: () =>
    request<{ connected: boolean }>("/external-strategies/quiverquant/test"),
  qqSignal: (strategyType: string, symbol: string) =>
    request<any>(`/external-strategies/quiverquant/signal/${strategyType}?symbol=${encodeURIComponent(symbol)}`),

  qcTest: () =>
    request<{ connected: boolean }>("/external-strategies/quantconnect/test"),
  qcProjects: () =>
    request<any[]>("/external-strategies/quantconnect/projects"),
  qcBacktests: (projectId: number) =>
    request<any[]>(`/external-strategies/quantconnect/projects/${projectId}/backtests`),
  qcBacktestSignals: (projectId: number, backtestId: string) =>
    request<any>(`/external-strategies/quantconnect/projects/${projectId}/backtests/${backtestId}/signals`),
  qcImportSignals: (projectId: number, backtestId: string) =>
    request<{ imported: number; total: number; backtest_name: string; stats: any }>(
      "/external-strategies/quantconnect/import",
      { method: "POST", body: JSON.stringify({ project_id: projectId, backtest_id: backtestId }) }
    ),

  listExternalStrategies: () =>
    request<any[]>("/external-strategies"),
  createExternalStrategy: (body: { source: string; strategy_type: string; name: string; symbol?: string; config?: Record<string, unknown> }) =>
    request<any>("/external-strategies", { method: "POST", body: JSON.stringify(body) }),
  updateExternalStrategy: (id: string, body: { is_active?: boolean; config?: Record<string, unknown>; name?: string; symbol?: string }) =>
    request<any>(`/external-strategies/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteExternalStrategy: (id: string) =>
    request<void>(`/external-strategies/${id}`, { method: "DELETE" }),
  refreshExternalStrategy: (id: string) =>
    request<any>(`/external-strategies/${id}/refresh`, { method: "POST" }),
};

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Quote {
  price:      number;
  prev_close: number;
  change:     number;
  change_pct: number;
  day_high:   number;
  day_low:    number;
  volume:     number;
  open:       number;
}

export interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StrategyIndicator {
  id: string;
  strategy_id: string;
  indicator_type: string;
  params: IndicatorParams;
  condition: string;
  threshold: number | null;
}

export interface SupportedBroker {
  id: string;
  name: string;
  asset: string;
  region: string;
  help: string;
}

export interface BrokerConnection {
  broker: string;
  status: "connected" | "error";
  last_error: string | null;
  connected_at: string;
}

export interface SymbolHit {
  symbol: string;
  name: string;
  exchange: string | null;   // null for crypto — there is no exchange to pick
}

export interface Strategy {
  id: string;
  name: string;
  symbol: string;
  exchange: string;
  timeframe: string;
  logic: "AND" | "OR";
  action: "BUY" | "SELL" | "BOTH";
  auto_execute: boolean;      // paper auto-trading
  auto_improve: boolean;   // nightly AI optimization until switched off
  qty: number | null;
  is_active: boolean;
  paper_capital: number | null;
  /** Trailing stop, % off the peak since entry. null = off. */
  trailing_stop_pct: number | null;
  /** Daily loss cap, % of allocated capital. Blocks new entries only. */
  max_daily_loss_pct: number | null;
  live_execute: boolean;      // real-money auto-trading on a connected exchange
  live_broker: string | null;
  live_capital: number | null;
  created_at: string;
  strategy_indicators: StrategyIndicator[];
}

export interface LiveEligibility {
  eligible: boolean;
  blockers: string[];
  connected_brokers: string[];
  min_capital: number;
  backtest: {
    total_return_pct: number;
    win_rate: number;
    total_trades: number;
    max_drawdown: number;
    tds_rate_pct: number;
    fee_rate_pct: number;
  } | null;
}

export interface CreateStrategyBody {
  name: string;
  symbol: string;
  exchange?: string;
  timeframe: string;
  logic: "AND" | "OR";
  action: "BUY" | "SELL" | "BOTH";
  auto_execute?: boolean;
  qty?: number | null;
  indicators?: IndicatorBody[];
}

/** A signal marker on the chart, plus the rules that were true on that bar — `reasons` is
 *  what the chart tooltip explains. Older backends omit it, so treat it as optional. */
export interface StrategySignal {
  time: number;
  action: "BUY" | "SELL";
  reasons?: Array<{ indicator_type: string; condition: string; threshold?: number | null }>;
}

export type IndicatorParams = Record<string, number | number[]>;

export interface IndicatorBody {
  indicator_type: string;
  /** Mostly scalar knobs (period, multiplier). AI_SR also carries frozen level lists
   *  (support/resistance) so the filter evaluates against fixed prices, not a model call. */
  params: IndicatorParams;
  condition: string;
  threshold?: number | null;
}

export interface AlertRecord {
  id: string;
  strategy_id: string | null;
  strategy_name: string;
  symbol: string;
  action: "BUY" | "SELL";
  triggered_at: string;
  snapshot: Record<string, number>;
  order_placed: boolean;
  dismissed: boolean;
}

export interface ZerodhaStatus {
  api_configured: boolean;
  authenticated: boolean;
}

export interface ZerodhaOrderBody {
  symbol: string;
  side: "BUY" | "SELL";
  qty: number;
  order_type?: string;
  price?: number;
}

export interface PivotPoints {
  PP: number;
  R1: number; R2: number; R3: number;
  S1: number; S2: number; S3: number;
}

export interface SRLevels {
  support:       number[];
  resistance:    number[];
  signals:       Array<{ time: number; action: "BUY" | "SELL"; level: number }>;
  current_price: number;
  atr:           number;
}

/** Claude-picked S/R. Plain numbers — freeze them onto a strategy (indicator AI_SR)
 *  and the filter stays deterministic. */
export interface AiWatch {
  bias: "up" | "down" | "neutral";
  headline: string;
  note: string;
  /** Price that would prove the read wrong — null when the model wouldn't commit. */
  invalidation: number | null;
  current_price: number;
  symbol: string;
  timeframe: string;
  pattern: string | null;
}

export interface AiLevels {
  support:       number[];
  resistance:    number[];
  note:          string;
  current_price: number;
  timeframe:     string;
  symbol:        string;
}

export interface PaperSummary {
  daily_pnl: number;
  open_positions: number;
  total_trades: number;
  mode: string;
}

export interface ScanIndicator {
  indicator_type: string;
  params: Record<string, number>;
  condition: string;
  threshold: number | null;
}

export interface ScanPreset {
  id: string;
  name: string;
  blurb: string;
  indicators: ScanIndicator[];
}

export interface ScanHit {
  symbol: string;
  price: number;
  change_pct: number;
  /** The indicator readings that made this symbol match. */
  values: Record<string, number | string>;
}

export interface ScanResult {
  hits: ScanHit[];
  scanned: number;
  skipped: number;
  timeframe: string;
  universe: string;
}

export interface PaperMargin {
  capital: number;
  used: number;
  available: number;
}

export interface PaperOpenOrder {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  qty: number;
  limit_price: number | null;
  leverage: number;
  status: string;
  ts: string | null;
}

export interface PaperPosition {
  symbol: string;
  qty: number;
  avg_price: number;
  ltp: number;
  unrealized_pnl: number;
  realized_pnl: number;
  stop_loss_price: number | null;
  take_profit_price: number | null;
  trailing_stop_pct: number | null;
}

export interface PaperOrder {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  qty: number;
  /** null while a limit order is still resting — it has no fill price yet. */
  price: number | null;
  status: string;
  broker_order_id: string;
  ts: string | null;
}

export interface ImprovementIndicator {
  indicator_type: string;
  params: Record<string, number>;
  condition: string;
  threshold: number | null;
}

export interface ImprovementLogEntry {
  id: string;
  improved_at: string;
  reasoning: string;
  before_indicators: ImprovementIndicator[];
  after_indicators: ImprovementIndicator[];
}

export interface NewsArticle {
  id:       number | null;
  headline: string;
  summary:  string;
  source:   string;
  url:      string;
  image:    string;
  datetime: number | null;
  related:  string;
  category: string;
}

export interface NewsFeedResponse {
  configured: boolean;
  items:      NewsArticle[];
}

export interface NewsMomentumPick {
  symbol:      string;
  mentions:    number;
  bullish_pct: number;
  bearish_pct: number;
  news_score:  number;
  buzz:        number;
}

export interface NewsMomentumResponse {
  configured: boolean;
  picks:      NewsMomentumPick[];
}

export interface NewsTopPicksResponse {
  configured: boolean;
  stocks:     NewsMomentumPick[];
  crypto:     NewsMomentumPick[];
  forex:      NewsMomentumPick[];
}

export interface BacktestDayResult {
  date:         string;
  value:        number;
  pnl:          number;
  pnl_pct:      number;
  daily_change: number;
  daily_pct:    number;
}

export interface BacktestIndicatorDebug {
  type:      string;
  condition: string;
  signals:   number;
}

export interface BacktestTrade {
  entry_ts:      string;
  exit_ts:       string;
  entry_price:   number;
  exit_price:    number;
  gross_pnl_pct: number;
  pnl_pct:       number;   // net after charges
  charges_pct:   number;
  exit_reason:   "TP" | "SL" | "TIME" | "OPEN" | "FLIP" | "SIGNAL";
  side?:         "LONG" | "SHORT";  // present on action=BOTH strategies
}

export interface BacktestResult {
  symbol:              string;
  timeframe:           string;
  capital:             number;
  final_value:         number;
  total_return:        number;
  total_return_pct:    number;
  max_drawdown_pct:    number;
  total_trades:        number;
  win_rate:            number;
  days:                number;
  total_charges:       number;
  charge_rate_pct:     number;
  daily:               BacktestDayResult[];
  trades:              BacktestTrade[];
  indicators:          BacktestIndicatorDebug[];
  combined_signals:    number;
}

export interface DashboardSummary {
  engine: {
    state: string;
    mode: string;
    uptime_seconds: number;
    open_positions: number;
    total_trades: number;
    daily_pnl: number;
  };
  positions: Array<{
    symbol: string;
    qty: number;
    avg_price: number;
    unrealized_pnl: number;
    realized_pnl: number;
  }>;
  total_pnl: number;
}

// ── Paper portfolio (auto-executed strategies) ─────────────────────────────────
export interface PaperTrade {
  strategy_id: string;
  strategy_name: string | null;
  symbol: string;
  side: "LONG" | "SHORT";
  entry_ts: string;
  exit_ts: string;
  entry_price: number;
  exit_price: number;
  pnl_pct: number | null;
  pnl_inr: number;
  reason: string | null;
}
export interface PaperOpenPosition {
  strategy_id: string;
  name: string | null;
  symbol: string | null;
  side: "LONG" | "SHORT";
  entry_price: number | null;
  units: number;
  entry_ts: string | null;
}
export interface PaperStrategyPnl {
  strategy_id: string;
  name: string | null;
  symbol: string | null;
  live: boolean;
  alloc_inr: number;
  capital_inr: number;
  pnl_inr: number;
  pnl_pct: number;
  closed_trades: number;
  win_rate: number;
  in_position: boolean;
  side: "LONG" | "SHORT" | null;
}
export interface PaperPortfolio {
  summary: {
    wallet_total_inr: number;
    wallet_locked_inr: number;
    wallet_available_inr: number;
    total_alloc_inr: number;
    total_capital_inr: number;
    total_pnl_inr: number;
    total_pnl_pct: number;
    closed_trades: number;
    win_rate: number;
    open_positions: number;
  };
  strategies: PaperStrategyPnl[];
  open_positions: PaperOpenPosition[];
  trades: PaperTrade[];
  equity: { ts: string; value: number }[];
}

// ── DEX arbitrage scanner (paper / simulation) ─────────────────────────────────
export interface ArbVenue { venue: string; price: number; is_dex: boolean; pair: string; }
export interface ArbOpportunity {
  buy_venue: string; buy_price: number; buy_is_dex: boolean;
  sell_venue: string; sell_price: number; sell_is_dex: boolean;
  spread_pct: number; gross_profit_usd: number; dex_fees_usd: number;
  gas_usd: number; net_profit_usd: number; profitable: boolean;
}
export interface ArbScan {
  token: string;
  trade_size_usd?: number;
  venues: ArbVenue[];
  opportunity: ArbOpportunity | null;
  disclaimer?: string;
  note?: string;
}
