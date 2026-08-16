/** Plain-English layer for a jargon-heavy product.
 *
 * One source of truth so the dashboard, the library cards, the builder and the chart all
 * describe the same concept the same way. Written for someone who has never traded: the
 * technical name stays visible everywhere, the explanation sits next to it.
 *
 * Deliberately derives descriptions from a strategy's indicators rather than hand-writing
 * copy per strategy — that way AI-generated and user-built strategies get plain English
 * for free, not just the 19 in the backend library.
 */

export interface Term {
  /** How a beginner would say it. */
  short: string;
  /** Two sentences, no jargon, no hedging. */
  long: string;
}

/** Indicator and metric vocabulary. Keys match `indicator_type` from the backend
 *  (engine/indicators.py SUPPORTED_INDICATORS) plus the stats we show. */
export const TERMS: Record<string, Term> = {
  RSI: {
    short: "how overbought or oversold a price is",
    long: "RSI scores recent price moves from 0 to 100. Under 30 suggests it has fallen hard and may be due a bounce; over 70 suggests it has run up fast and may cool off.",
  },
  MACD: {
    short: "whether momentum is turning up or down",
    long: "MACD compares a fast and a slow average of the price. When the fast one crosses above the slow one, momentum is turning upward — and the other way for down.",
  },
  BB: {
    short: "whether price is unusually far from its average",
    long: "Bollinger Bands draw a channel around the average price. Touching the lower band means unusually cheap versus recent history; the upper band means unusually expensive.",
  },
  EMA: {
    short: "the recent average price, weighted to the latest bars",
    long: "An exponential moving average smooths out the noise to show the underlying direction. Price above it is generally read as an uptrend, below it a downtrend.",
  },
  SMA: {
    short: "the plain average price over a period",
    long: "A simple moving average adds up the last N prices and divides by N. It is the most basic way to see direction through day-to-day noise.",
  },
  EMA_CROSS: {
    short: "a fast average crossing a slow one",
    long: "When a short-term average rises above a long-term one it is often read as a trend turning up. Traders call the classic version a golden cross.",
  },
  STOCH: {
    short: "where price sits inside its recent range",
    long: "The stochastic scores where the current price sits between the recent low and high, from 0 to 100. Low readings mean it is near the bottom of its range.",
  },
  VOLUME: {
    short: "how much is actually being traded",
    long: "Volume counts how much changed hands. A move on high volume has more participation behind it than the same move on quiet trading.",
  },
  VWAP: {
    short: "the average price weighted by volume",
    long: "VWAP is the average price paid across the day, weighted by how much traded at each level. Many intraday traders treat it as the fair price for the session.",
  },
  ATR: {
    short: "how much this market typically moves",
    long: "Average True Range measures a market's normal daily swing. It is used to size stops so a normal wiggle does not close your position.",
  },
  SUPERTREND: {
    short: "a line that flips with the trend",
    long: "SuperTrend sits below price in an uptrend and above it in a downtrend. The flip is the signal.",
  },
  PSAR: {
    short: "dots that trail the trend",
    long: "Parabolic SAR places dots that follow price and flip to the other side when the trend reverses. It is mostly used to trail an exit.",
  },
  ADX: {
    short: "how strong the trend is",
    long: "ADX rates trend strength from 0 to 100 without saying which direction. Above about 25 means there is a real trend rather than choppy drift.",
  },
  CCI: {
    short: "how far price is from its usual level",
    long: "The Commodity Channel Index measures how unusual the current price is versus its recent average. Extreme readings suggest a stretched move.",
  },
  DONCHIAN: {
    short: "the highest high and lowest low recently",
    long: "Donchian channels track the highest and lowest price over a period. Breaking above the high is a classic breakout signal.",
  },
  HEIKIN_ASHI: {
    short: "smoothed candles that make trends clearer",
    long: "Heikin-Ashi averages each candle with the one before it. Runs of one colour stand out, which makes a trend easier to see and choppiness easier to ignore.",
  },
  WILLR: {
    short: "another overbought and oversold gauge",
    long: "Williams %R scores where price closed inside its recent range. Like RSI, it flags stretched moves in both directions.",
  },
  MFI: {
    short: "overbought or oversold, counting volume too",
    long: "The Money Flow Index is RSI with volume included. It weights moves by how much actually traded behind them.",
  },
  ROC: {
    short: "how fast price is changing",
    long: "Rate of Change measures the percentage move over a set number of bars. It is a direct read on speed rather than level.",
  },
  WMA: {
    short: "an average that leans on recent prices",
    long: "A weighted moving average gives newer bars more say than older ones. It reacts faster than a simple average.",
  },
  HMA: {
    short: "a fast-reacting smooth average",
    long: "The Hull moving average is built to reduce lag while staying smooth. It turns sooner than a standard average.",
  },
  OBV: {
    short: "whether volume is flowing in or out",
    long: "On-Balance Volume adds volume on up days and subtracts it on down days. A rising line suggests buyers are accumulating.",
  },
  TREND: {
    short: "whether the market is trending or going sideways",
    long: "A combined check on direction and strength. It is used to avoid taking trend signals while the market is drifting sideways.",
  },
  SR: {
    short: "price levels that have held before",
    long: "Support is a level price has bounced off; resistance is one it has struggled to break. They come from recent highs and lows.",
  },
  AI_SR: {
    short: "support and resistance levels chosen by AI",
    long: "Claude reads the chart and picks the levels a trader would actually draw, keeping the ones price has respected more than once. The prices are then saved so results stay repeatable.",
  },

  // ── Metrics a beginner meets on their first result screen ──────────────────
  backtest: {
    short: "a test run on past prices",
    long: "A backtest replays a strategy over real historical prices to see how it would have done. It is evidence, not a forecast — markets change.",
  },
  win_rate: {
    short: "how often trades ended in profit",
    long: "The share of closed trades that made money. A high win rate is not automatically good: many small wins can still be wiped out by a few big losses.",
  },
  max_drawdown: {
    short: "the worst drop from a peak",
    long: "The largest fall from a high point to the following low. This is the number that tells you how uncomfortable holding the strategy would have felt.",
  },
  paper_trading: {
    short: "trading with fake money",
    long: "Paper trading runs a strategy against live prices using pretend money. Nothing real is bought, sold or lost.",
  },
  timeframe: {
    short: "how long each candle covers",
    long: "The timeframe sets how much time one bar on the chart represents. Shorter frames mean more trades and more noise.",
  },
  take_profit: {
    short: "where a winning trade closes",
    long: "A take-profit closes the position once it has gained a set amount. It locks the gain in rather than hoping for more.",
  },
  stop_loss: {
    short: "where a losing trade closes",
    long: "A stop-loss closes the position once it has lost a set amount. It caps how bad a single trade can get.",
  },
};

export function term(key: string): Term | undefined {
  return TERMS[key] ?? TERMS[key?.toUpperCase?.()];
}

// ── Conditions → sentences ───────────────────────────────────────────────────

/** Condition strings come from the backend (engine/indicators.py). Anything unmapped falls
 *  back to the raw string, so a new condition degrades to today's behaviour, never blank. */
export const CONDITIONS: Record<string, string> = {
  crosses_below: "drops below",
  crosses_above: "rises above",
  below: "is below",
  above: "is above",
  // {ind} is replaced by the indicator name — without it these read "price is above."
  price_crosses_above: "price rises above the {ind}",
  price_crosses_below: "price drops below the {ind}",
  price_above: "price is above the {ind}",
  price_below: "price is below the {ind}",
  macd_crosses_above_signal: "momentum turns upward",
  macd_crosses_below_signal: "momentum turns downward",
  price_touches_lower: "price touches the cheap end of its range",
  price_touches_upper: "price touches the expensive end of its range",
  above_avg: "trading is busier than usual",
  below_avg: "trading is quieter than usual",
  is_uptrend: "the market is trending up",
  is_downtrend: "the market is trending down",
  is_sideways: "the market is going sideways",
  turns_up: "the trend turns up",
  turns_down: "the trend turns down",
  bounce_support: "price bounces off a level that held before",
  reject_resistance: "price stalls at a level it struggled to break",
  breaks_resistance: "price breaks above a level it struggled to break",
  breaks_support: "price breaks below a level that held before",
  bullish_flip: "the trend flips upward",
  bearish_flip: "the trend flips downward",
};

export interface IndicatorLike {
  indicator_type: string;
  condition: string;
  threshold?: number | null;
}

// ── Textbook meaning of a signal ─────────────────────────────────────────────

/** Which way the classic reading expects price to go. */
export type Bias = "up" | "down" | "neutral";

export interface SignalMeaning {
  bias: Bias;
  /** What the textbook says this signal means. */
  textbook: string;
  /** When it does not work. Always shown — a signal presented as a prediction is how
   *  beginners lose money, and every one of these fails routinely. */
  caveat: string;
}

/** Keyed by condition, because the direction lives in the condition, not the indicator:
 *  RSI crossing below 30 is bullish, crossing above 70 is bearish, same indicator. */
export const SIGNAL_MEANING: Record<string, SignalMeaning> = {
  crosses_below: {
    bias: "up",
    textbook: "Dropping below the threshold is read as oversold — sellers may be exhausted and a bounce is expected.",
    caveat: "In a strong downtrend a market can stay oversold for a long time and keep falling.",
  },
  crosses_above: {
    bias: "down",
    textbook: "Rising above the threshold is read as overbought — buyers may be exhausted and a pullback is expected.",
    caveat: "Strong rallies routinely stay overbought for weeks while price keeps climbing.",
  },
  below: {
    bias: "up",
    textbook: "Sitting below the threshold is the classic oversold zone, where reversal buyers look for entries.",
    caveat: "Being cheap is not a reason to rise. Oversold can get more oversold.",
  },
  above: {
    bias: "down",
    textbook: "Sitting above the threshold is the classic overbought zone, where traders look to take profit.",
    caveat: "Overbought readings are normal in a healthy uptrend and often mean strength, not a top.",
  },
  price_crosses_above: {
    bias: "up",
    textbook: "Price crossing above its average is the classic signal that the trend has turned upward.",
    caveat: "In sideways markets price crosses back and forth repeatedly, producing false starts.",
  },
  price_crosses_below: {
    bias: "down",
    textbook: "Price crossing below its average is the classic signal that the trend has turned downward.",
    caveat: "A single dip below the average is often noise rather than a real trend change.",
  },
  price_above: {
    bias: "up",
    textbook: "Price holding above its average is read as an uptrend still being intact.",
    caveat: "It says the trend has been up, not that it will continue.",
  },
  price_below: {
    bias: "down",
    textbook: "Price holding below its average is read as a downtrend still being intact.",
    caveat: "It says the trend has been down, not that it will continue.",
  },
  macd_crosses_above_signal: {
    bias: "up",
    textbook: "The fast line crossing above the slow one is the classic sign momentum has turned upward.",
    caveat: "MACD lags price, so the cross often arrives after a good part of the move.",
  },
  macd_crosses_below_signal: {
    bias: "down",
    textbook: "The fast line crossing below the slow one is the classic sign momentum has turned downward.",
    caveat: "MACD lags price, and it whipsaws badly when the market is going sideways.",
  },
  price_touches_lower: {
    bias: "up",
    textbook: "Touching the lower band means price is unusually cheap versus recent history, so a snap back toward the middle is expected.",
    caveat: "In a sharp sell-off price can ride the lower band down for many bars.",
  },
  price_touches_upper: {
    bias: "down",
    textbook: "Touching the upper band means price is unusually expensive versus recent history, so a pullback toward the middle is expected.",
    caveat: "In a strong breakout price can ride the upper band up for many bars.",
  },
  above_avg: {
    bias: "neutral",
    textbook: "Higher than usual volume means real participation, which confirms whatever move is happening.",
    caveat: "Volume confirms direction, it does not choose one. Heavy volume accompanies crashes too.",
  },
  below_avg: {
    bias: "neutral",
    textbook: "Lighter than usual volume means few participants, so the current move carries little conviction.",
    caveat: "Quiet periods can precede a large move in either direction.",
  },
  is_uptrend: {
    bias: "up",
    textbook: "A confirmed uptrend is the classic backdrop for buying pullbacks rather than selling.",
    caveat: "Trend measures tell you what has already happened; trends end without warning.",
  },
  is_downtrend: {
    bias: "down",
    textbook: "A confirmed downtrend is the classic backdrop for selling rallies rather than buying.",
    caveat: "Trend measures tell you what has already happened; trends end without warning.",
  },
  is_sideways: {
    bias: "neutral",
    textbook: "No trend worth trading. Range strategies suit this, trend strategies tend to bleed in it.",
    caveat: "Sideways periods can break out sharply in either direction.",
  },
  turns_up: {
    bias: "up",
    textbook: "The trend flipping upward is the classic entry point for trend followers.",
    caveat: "Early flips reverse often; the first signal is the least reliable one.",
  },
  turns_down: {
    bias: "down",
    textbook: "The trend flipping downward is the classic exit or short entry for trend followers.",
    caveat: "Early flips reverse often; the first signal is the least reliable one.",
  },
  bounce_support: {
    bias: "up",
    textbook: "Price holding at a level that stopped falls before suggests buyers are defending it again.",
    caveat: "Every level breaks eventually, and the more often it is tested the weaker it gets.",
  },
  reject_resistance: {
    bias: "down",
    textbook: "Price stalling at a level that capped rallies before suggests sellers are defending it again.",
    caveat: "Every level breaks eventually, and the more often it is tested the weaker it gets.",
  },
  breaks_resistance: {
    bias: "up",
    textbook: "Breaking above a level that capped rallies is the classic breakout — the old ceiling often becomes a floor.",
    caveat: "False breakouts are common: price pokes through, traps buyers, then falls back.",
  },
  breaks_support: {
    bias: "down",
    textbook: "Breaking below a level that held before is the classic breakdown — the old floor often becomes a ceiling.",
    caveat: "False breakdowns are common: price pokes through, traps sellers, then recovers.",
  },
  bullish_flip: {
    bias: "up",
    textbook: "The trend indicator flipping to bullish is its signal to be long.",
    caveat: "Flip indicators whipsaw in choppy markets, flipping repeatedly at a loss each time.",
  },
  bearish_flip: {
    bias: "down",
    textbook: "The trend indicator flipping to bearish is its signal to be out or short.",
    caveat: "Flip indicators whipsaw in choppy markets, flipping repeatedly at a loss each time.",
  },
};

export function signalMeaning(condition: string): SignalMeaning | undefined {
  return SIGNAL_MEANING[condition];
}

export const BIAS_LABEL: Record<Bias, string> = {
  up: "Textbook: expect a move up",
  down: "Textbook: expect a move down",
  neutral: "Textbook: confirms, doesn't predict",
};

/** Net textbook bias of a whole rule set. Mixed or unknown resolves to neutral rather than
 *  guessing — an arrow pointing the wrong way is worse than no arrow. */
export function strategyBias(indicators: IndicatorLike[] | undefined): Bias {
  const biases = (indicators ?? [])
    .map((i) => signalMeaning(i.condition)?.bias)
    .filter((b): b is Bias => b === "up" || b === "down");
  if (!biases.length) return "neutral";
  return biases.every((b) => b === "up") ? "up"
       : biases.every((b) => b === "down") ? "down"
       : "neutral";
}

/** One indicator condition as a readable clause, e.g. "RSI drops below 30". */
export function explainCondition(ind: IndicatorLike): string {
  const template = CONDITIONS[ind.condition] ?? ind.condition.replace(/_/g, " ");
  const t = ind.threshold;

  // A template naming {ind} places the indicator itself, so no prefix.
  if (template.includes("{ind}")) {
    return template.replace("{ind}", ind.indicator_type) + (t != null ? ` ${t}` : "");
  }
  // Phrases that already carry their own subject would otherwise read "BB price touches…".
  const selfDescribing = /^(price|the|momentum|trading) /.test(template);
  const subject = selfDescribing ? "" : `${ind.indicator_type} `;
  return `${subject}${template}${t != null ? ` ${t}` : ""}`.trim();
}

/** A whole strategy as one sentence a beginner can judge. */
export function describeStrategy(
  indicators: IndicatorLike[] | undefined,
  logic: string = "AND",
  action: string = "BUY",
): string {
  const parts = (indicators ?? []).map(explainCondition).filter(Boolean);
  if (!parts.length) return "No entry rules set yet.";
  const joiner = logic === "OR" ? " or " : " and ";
  const verb =
    action === "SELL" ? "Sells (bets on a fall)" :
    action === "BOTH" ? "Switches between buying and selling" :
    "Buys";
  return `${verb} when ${parts.join(joiner)}.`;
}

/** The distinct concepts a strategy uses, for showing explainers next to it. */
export function termsUsed(indicators: IndicatorLike[] | undefined): string[] {
  return [...new Set((indicators ?? []).map((i) => i.indicator_type))].filter((t) => TERMS[t]);
}

// ── Risk framing ─────────────────────────────────────────────────────────────

export type RiskLevel = "Calm" | "Moderate" | "Bumpy";
export type PaceLevel = "Slow" | "Steady" | "Busy";

/** Pull the first number out of strings like "~10%", "+20% BTC / +17% ETH", "~90/month".
 *  The library stores these as free text, so parse leniently and return null when unsure —
 *  a wrong risk badge is worse than no badge. */
export function firstNumber(v: string | number | null | undefined): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (!v) return null;
  const m = String(v).match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

/** Translate max drawdown into how it would have felt to hold. */
export function riskFromDrawdown(drawdown: string | number | null | undefined): {
  level: RiskLevel; note: string;
} | null {
  const dd = Math.abs(firstNumber(drawdown) ?? NaN);
  if (!Number.isFinite(dd)) return null;
  if (dd <= 8)  return { level: "Calm",     note: `Worst dip was about ${dd.toFixed(0)}% — a mild ride.` };
  if (dd <= 20) return { level: "Moderate", note: `Worst dip was about ${dd.toFixed(0)}% — expect some uncomfortable stretches.` };
  return { level: "Bumpy", note: `Worst dip was about ${dd.toFixed(0)}% — this one swings hard.` };
}

/** Translate trade frequency into how much is going on. */
export function paceFromTrades(trades: string | number | null | undefined, timeframe?: string): {
  level: PaceLevel; note: string;
} | null {
  const n = firstNumber(trades);
  if (n == null || n <= 0) return null;
  if (n <= 10) return { level: "Slow",   note: `About ${n} trades in the test — slow and selective.` };
  if (n <= 50) return { level: "Steady", note: `About ${n} trades in the test — a steady pace.` };
  return { level: "Busy", note: `About ${n} trades in the test — lots of activity${timeframe ? ` on the ${timeframe} chart` : ""}.` };
}

export const RISK_TONE: Record<RiskLevel, "bull" | "warning" | "bear"> = {
  Calm: "bull", Moderate: "warning", Bumpy: "bear",
};
