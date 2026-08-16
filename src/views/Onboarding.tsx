"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, type Strategy, type BacktestResult } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { toast } from "sonner";
import { Bitcoin, LineChart, Sparkles, ArrowLeft, ArrowRight, Play, Pencil, RefreshCw } from "lucide-react";
import { Explain, TermChips, SignalBias } from "@/components/Explain";
import { describeStrategy, termsUsed } from "@/lib/explain";

type Market = "crypto" | "stocks";
type Step = "market" | "goal" | "loading" | "result";

// Chip shows the short label; clicking inserts the full detailed prompt.
const EXAMPLES: Record<Market, { label: string; prompt: string }[]> = {
  crypto: [
    {
      label: "Long/short trend flip · DOGE 4h",
      prompt: "Trade DOGE on the 4h chart in both directions: go long when SuperTrend flips bullish, close and go short when it flips bearish. Always in the market, ride each trend until it reverses.",
    },
    {
      label: "Dip-buy in uptrend · SOL 1h",
      prompt: "Buy SOL dips on the 1h chart: price touches the lower Bollinger Band and RSI is below 35, but only while price is still above the 100 EMA so I'm buying pullbacks in an uptrend, not falling knives.",
    },
    {
      label: "Momentum breakout · BTC 4h",
      prompt: "Ride Bitcoin momentum on the 4h chart: enter when price breaks above the 20-period Donchian high with volume above average, and stay in while the trend holds.",
    },
    {
      label: "Bollinger bounce · ETH 1h",
      prompt: "Buy ETH on the 1h chart when it bounces off the lower Bollinger Band with RSI recovering above 30. I want quick mean-reversion trades, small and frequent.",
    },
    {
      label: "MACD + trend filter · BTC 1d",
      prompt: "On the Bitcoin daily chart, buy when the MACD line crosses above its signal line while price is above the 200 EMA. Conservative — I'd rather have fewer, higher-quality trades.",
    },
    {
      label: "Oversold reversal · XRP 4h",
      prompt: "Catch XRP reversals on the 4h chart: enter when RSI crosses back above 30 from oversold and the stochastic confirms, exit when the move is done. Keep drawdown small.",
    },
  ],
  stocks: [
    {
      label: "Oversold pullback · Reliance",
      prompt: "Buy Reliance when RSI drops below 30 but price is still above the 50 EMA — I want to buy pullbacks in stocks that are still trending up.",
    },
    {
      label: "MACD breakout · NIFTY",
      prompt: "Momentum breakout on NIFTY: enter when MACD crosses above its signal line and price breaks the recent 20-day high with above-average volume.",
    },
    {
      label: "Golden cross · HDFC Bank",
      prompt: "Trade HDFC Bank on the daily chart: buy when the 20 EMA crosses above the 50 EMA and hold while the fast EMA stays on top.",
    },
    {
      label: "Intraday VWAP · TCS 15m",
      prompt: "Intraday TCS on the 15-minute chart: buy when price crosses above VWAP with a volume spike, tight stops, book profits quickly.",
    },
  ],
};

function Sparkline({ result }: { result: BacktestResult }) {
  const vals = (result.daily ?? []).map((d) => d.value);
  if (vals.length < 2) return null;
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const up = vals[vals.length - 1] >= vals[0];
  const pts = vals
    .map((v, i) => `${(i / (vals.length - 1)) * 100},${30 - ((v - min) / range) * 28}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="w-full h-14">
      <polyline
        points={pts}
        fill="none"
        stroke={up ? "var(--bull)" : "var(--bear)"}
        strokeWidth={1.2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("market");
  const [market, setMarket] = useState<Market>("crypto");
  const [goal, setGoal] = useState("");
  const [strategy, setStrategy] = useState<Strategy | null>(null);
  const [result, setResult] = useState<BacktestResult | null>(null);

  async function build() {
    if (!goal.trim()) return;
    setStep("loading");
    try {
      const s = await api.aiCreateFromGoal(goal.trim(), market);
      setStrategy(s);
      const bt = await api.backtest(s.id, 90);
      setResult(bt);
      setStep("result");
    } catch (e: any) {
      toast.error(e?.message || "Couldn't build that strategy — try rephrasing.");
      setStep("goal");
    }
  }

  async function paperTrade() {
    if (!strategy) return;
    try {
      await api.updateStrategy(strategy.id, { auto_execute: true, is_active: true } as any);
      toast.success("Live on paper — it'll auto-trade from here.");
      router.push("/dashboard");
    } catch {
      toast.error("Couldn't start paper trading");
    }
  }

  function reset() {
    setGoal(""); setStrategy(null); setResult(null); setStep("goal");
  }

  const ret = result?.total_return_pct ?? 0;
  const good = ret >= 0;

  return (
    <div className="min-h-full flex items-center justify-center p-6" style={{ background: "var(--bg-base)" }}>
      <div className="w-full max-w-[520px]">

        {/* Step 1: market */}
        {step === "market" && (
          <div className="text-center">
            <h1 className="text-[26px] font-bold tracking-tight text-text-primary">Build a trading bot in 60 seconds</h1>
            <p className="text-[14px] text-text-muted mt-2 mb-7">No code. No risk. Pick a market to start.</p>
            <div className="grid grid-cols-2 gap-3">
              {([
                { m: "crypto" as Market, icon: <Bitcoin size={22} />, title: "Crypto", sub: "BTC · ETH · SOL · 24/7" },
                { m: "stocks" as Market, icon: <LineChart size={22} />, title: "Stocks", sub: "NSE · BSE" },
              ]).map((o) => (
                <button
                  key={o.m}
                  onClick={() => { setMarket(o.m); setStep("goal"); }}
                  className="flex flex-col items-center gap-2.5 p-6 rounded-lg border border-border bg-surface hover:border-accent hover:bg-accent-soft transition-colors"
                >
                  <span className="text-accent">{o.icon}</span>
                  <span className="text-[15px] font-semibold text-text-primary">{o.title}</span>
                  <span className="text-[11.5px] text-text-muted">{o.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: goal */}
        {step === "goal" && (
          <div className="bg-surface border border-border rounded-lg p-6">
            <button onClick={() => setStep("market")} className="flex items-center gap-1 text-[12px] text-text-muted hover:text-text-primary mb-4">
              <ArrowLeft size={13} /> {market === "crypto" ? "Crypto" : "Stocks"}
            </button>
            <h2 className="text-[19px] font-bold text-text-primary">What's your trading idea?</h2>
            <p className="text-[13px] text-text-muted mt-1 mb-3">Describe it in plain English — Claude turns it into a real strategy.</p>
            <textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={3}
              autoFocus
              placeholder="e.g. Buy dips on SOL when it's oversold but still in an uptrend"
              className="w-full text-[14px] p-3 rounded-md border border-border-strong bg-surface-2 text-text-primary resize-none focus:outline-none focus:border-accent"
            />
            <div className="flex flex-wrap gap-2 mt-3">
              {EXAMPLES[market].map((ex) => (
                <button key={ex.label} onClick={() => setGoal(ex.prompt)} title={ex.prompt}
                  className="text-[11.5px] px-2.5 py-1 rounded-full border border-border text-text-secondary hover:border-accent hover:text-accent transition-colors">
                  {ex.label}
                </button>
              ))}
            </div>
            <Button full size="lg" className="mt-5" onClick={build} disabled={!goal.trim()}>
              <Sparkles size={15} /> Generate strategy <ArrowRight size={15} />
            </Button>
          </div>
        )}

        {/* Loading */}
        {step === "loading" && (
          <div className="bg-surface border border-border rounded-lg p-10 text-center">
            <Sparkles size={26} className="text-accent mx-auto animate-pulse" />
            <div className="text-[15px] font-semibold text-text-primary mt-4">Building your strategy…</div>
            <div className="text-[13px] text-text-muted mt-1">Claude is designing it, then backtesting on real data.</div>
          </div>
        )}

        {/* Step 3: aha result */}
        {step === "result" && strategy && result && (
          <div className="bg-surface border border-border rounded-lg p-6">
            <div className="text-[12px] text-text-muted">Your strategy</div>
            <div className="text-[17px] font-bold text-text-primary leading-tight mt-0.5">{strategy.name}</div>

            <div className="mt-5 rounded-lg border border-border p-5 text-center" style={{ background: "var(--bg-surface-2, #f1f3f6)" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">Backtest · last 3 months</div>
              <div className="text-[40px] font-bold leading-none mt-2" style={{ color: good ? "var(--bull)" : "var(--bear)" }}>
                {good ? "+" : ""}{ret.toFixed(1)}%
              </div>
              <div className="flex justify-center gap-6 mt-4 text-center">
                <div>
                  <div className="text-[15px] font-semibold text-text-primary">{result.win_rate?.toFixed(0)}%</div>
                  <div className="text-[10.5px] text-text-muted"><Explain k="win_rate">win rate</Explain></div>
                </div>
                <div>
                  <div className="text-[15px] font-semibold text-text-primary">{result.max_drawdown_pct?.toFixed(0)}%</div>
                  <div className="text-[10.5px] text-text-muted"><Explain k="max_drawdown">max drawdown</Explain></div>
                </div>
                <div>
                  <div className="text-[15px] font-semibold text-text-primary">{result.total_trades}</div>
                  <div className="text-[10.5px] text-text-muted">trades</div>
                </div>
              </div>
              <div className="mt-3"><Sparkline result={result} /></div>
            </div>

            {/* What it actually does, in words — this is the first strategy most users ever
                see, and "RSI crosses_below 30" means nothing to them. Raw rules stay below. */}
            <div className="mt-4 rounded-md bg-surface-2 border border-border p-3">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-text-muted">In plain English</div>
              <p className="text-[13px] text-text-primary leading-relaxed mt-1">
                {describeStrategy(strategy.strategy_indicators, (strategy as any).logic, (strategy as any).action)}
              </p>
              <TermChips terms={termsUsed(strategy.strategy_indicators)} className="mt-2.5" />
            </div>

            {/* Each rule with its textbook reading — hover or tap the arrow for why. */}
            <div className="mt-2.5 flex flex-wrap gap-1.5 items-center">
              {(strategy.strategy_indicators ?? []).map((i, idx) => (
                <span key={idx} className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-surface-2 border border-border text-text-secondary">
                  {i.indicator_type} {i.condition}{i.threshold != null ? ` ${i.threshold}` : ""}
                  <SignalBias condition={i.condition} />
                </span>
              ))}
            </div>

            <div className="text-[11px] text-text-disabled mt-3">Past performance, not a prediction. {result.total_trades < 3 ? "Few trades in this window — results are noisy." : ""}</div>

            <div className="flex gap-2 mt-5">
              <Button full size="lg" onClick={paperTrade}><Play size={15} /> Paper-trade this</Button>
              <Button variant="secondary" size="lg" onClick={() => router.push(`/strategies/${strategy.id}`)} title="Edit"><Pencil size={15} /></Button>
              <Button variant="secondary" size="lg" onClick={reset} title="Try another"><RefreshCw size={15} /></Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
