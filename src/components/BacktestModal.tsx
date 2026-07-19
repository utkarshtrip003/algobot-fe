import { useEffect, useState } from "react";
import { api, type BacktestResult, type Strategy } from "@/lib/api";
import { X, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const DAY_OPTIONS = [30, 90, 365, 730];

function Tile({ label, value, tone }: { label: string; value: string; tone?: "bull" | "bear" }) {
  const color = tone === "bull" ? "var(--bull)" : tone === "bear" ? "var(--bear)" : "var(--text-primary)";
  return (
    <div className="flex-1 min-w-[100px] bg-surface-2/60 border border-border rounded-md px-3 py-2.5">
      <div className="text-[10px] text-text-muted uppercase tracking-wide">{label}</div>
      <div className="font-mono text-[18px] font-bold mt-0.5" style={{ color }}>{value}</div>
    </div>
  );
}

function EquityLine({ daily }: { daily: BacktestResult["daily"] }) {
  if (daily.length < 2) return null;
  const vals = daily.map((d) => d.pnl_pct);
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  const range = max - min || 1;
  const up = vals[vals.length - 1] >= 0;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${38 - ((v - min) / range) * 36}`).join(" ");
  const zeroY = 38 - ((0 - min) / range) * 36;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-20">
      <line x1="0" y1={zeroY} x2="100" y2={zeroY} stroke="var(--border)" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
      <polyline points={pts} fill="none" stroke={up ? "var(--bull)" : "var(--bear)"} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// `pair` runs the bidirectional backtest (BUY+SELL legs together) via backtestPair,
// keyed on the BUY strategy's id. Same result shape, so the rest of the modal is unchanged.
export function BacktestModal({ strategy, pair = false, onClose }: { strategy: Strategy; pair?: boolean; onClose: () => void }) {
  const [days, setDays] = useState(90);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    (pair ? api.backtestPair(strategy.id, days) : api.backtest(strategy.id, days))
      .then((r) => { if (alive) setResult(r); })
      .catch((e: any) => { if (alive) setError(e.message ?? "Backtest failed"); })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [strategy.id, days, pair]);

  const up = (result?.total_return_pct ?? 0) >= 0;

  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/25" onClick={onClose} />
      <div
        className="fixed top-1/2 left-1/2 z-40 w-[92vw] max-w-[620px] max-h-[86vh] flex flex-col bg-surface border border-border rounded-lg overflow-hidden"
        style={{ transform: "translate(-50%, -50%)", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border flex-shrink-0">
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-text-primary truncate">Backtest — {strategy.name}</div>
            <div className="font-mono text-[11.5px] text-text-muted mt-0.5">
              {strategy.symbol} · {strategy.timeframe} · {strategy.action === "BOTH" ? "long/short" : strategy.action.toLowerCase()}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-sm border border-border overflow-hidden">
              {DAY_OPTIONS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={cn(
                    "px-2.5 h-7 text-[11.5px] font-semibold transition-colors",
                    d === days ? "bg-accent text-text-on-accent" : "bg-surface text-text-secondary hover:bg-surface-2",
                  )}
                >
                  {d >= 365 ? `${d / 365}y` : `${d}d`}
                </button>
              ))}
            </div>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-text-muted">
              <RefreshCw size={14} className="animate-spin" /> Running backtest…
            </div>
          ) : error ? (
            <div className="py-16 text-center text-[13px] text-bear">{error}</div>
          ) : result ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Tile label="Return" value={`${up ? "+" : ""}${result.total_return_pct.toFixed(1)}%`} tone={up ? "bull" : "bear"} />
                <Tile label="Max drawdown" value={`${result.max_drawdown_pct.toFixed(1)}%`} tone="bear" />
                <Tile label="Win rate" value={`${result.win_rate.toFixed(0)}%`} />
                <Tile label="Trades" value={String(result.total_trades)} />
              </div>

              <EquityLine daily={result.daily} />

              {result.total_trades === 0 ? (
                <div className="text-[12.5px] text-text-muted text-center py-4">
                  No trades in this period — the strategy's conditions never fired.
                </div>
              ) : (
                <div>
                  <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wide mb-1.5">
                    Trades (latest {Math.min(result.trades.length, 12)})
                  </div>
                  {result.trades.slice(-12).reverse().map((t, i) => {
                    const tup = t.pnl_pct >= 0;
                    return (
                      <div key={i} className="grid items-center py-1.5 border-b border-border-faint last:border-0 text-[12px]"
                           style={{ gridTemplateColumns: "56px 1fr 56px 70px", gap: 8 }}>
                        <span className="font-mono font-bold text-[10.5px]"
                              style={{ color: t.side === "SHORT" ? "var(--bear)" : "var(--bull)" }}>
                          {t.side ?? "LONG"}
                        </span>
                        <span className="font-mono text-text-muted text-[11px] truncate">
                          {t.entry_ts} → {t.exit_ts}
                        </span>
                        <span className="text-[10px] text-text-muted uppercase">{t.exit_reason}</span>
                        <span className="font-mono font-semibold text-right" style={{ color: tup ? "var(--bull)" : "var(--bear)" }}>
                          {tup ? "+" : ""}{t.pnl_pct.toFixed(2)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="text-[10.5px] text-text-disabled text-center">
                Simulated on ₹{result.capital.toLocaleString("en-IN")} · fees {result.charge_rate_pct}% per round trip · past performance ≠ future results
              </p>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
