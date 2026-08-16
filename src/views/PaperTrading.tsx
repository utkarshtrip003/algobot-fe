import { useCallback, useEffect, useRef, useState } from "react";
import { api, type PaperPosition, type PaperOrder, type Strategy, type BacktestResult } from "@/lib/api";
import { TradingChart, type TradingChartHandle, isCrypto } from "@/components/charts/TradingChart";
import { Badge } from "@/components/ui/Badge";
import {
  PlayCircle, X, ShieldAlert, ChevronDown, ChevronUp, RefreshCw,
  TrendingUp, TrendingDown, Activity, BarChart2, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function PnlBadge({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <span className={cn("font-mono font-semibold text-[13px]", up ? "text-bull" : "text-bear")}>
      {up ? "+" : ""}₹{Math.abs(value).toFixed(2)}
    </span>
  );
}

function NumInput({
  label, value, onChange, step = 1, min,
}: {
  label: string; value: string; onChange: (v: string) => void; step?: number; min?: number;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide" style={{ letterSpacing: "0.05em" }}>
        {label}
      </label>
      <input
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full bg-surface-2 border border-border rounded-sm px-3 font-mono text-[13px] text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent/50"
      />
    </div>
  );
}

const PERIODS: { label: string; days: number }[] = [
  { label: "1M",  days: 30  },
  { label: "3M",  days: 90  },
  { label: "6M",  days: 180 },
  { label: "1Y",  days: 365 },
  { label: "2Y",  days: 730 },
];

function BacktestPanel({
  result, symbol, onClose, activeDays, onPeriodChange, loading,
}: {
  result: BacktestResult; symbol: string; onClose: () => void;
  activeDays: number; onPeriodChange: (days: number) => void; loading: boolean;
}) {
  const up = result.total_return >= 0;
  const curr = isCrypto(symbol) ? "$" : "₹";
  const noSignals = result.combined_signals === 0;

  return (
    <div className="mx-3 mb-2 rounded-sm border text-[11.5px]" style={{ background: "var(--surface-2)", borderColor: "var(--border-faint)" }}>
      <div className="flex items-center justify-between px-3 py-2 border-b" style={{ borderColor: "var(--border-faint)" }}>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">Backtest · {curr}1L</span>
          <div className="flex items-center gap-0.5">
            {PERIODS.map(p => (
              <button
                key={p.label}
                onClick={() => onPeriodChange(p.days)}
                disabled={loading}
                className={cn(
                  "px-1.5 py-0.5 text-[9px] font-bold rounded transition-colors",
                  activeDays === p.days
                    ? "bg-accent text-text-on-accent"
                    : "text-text-muted hover:text-text-primary hover:bg-surface"
                )}
              >
                {p.label}
              </button>
            ))}
            {loading && <Loader2 size={10} className="animate-spin text-text-muted ml-1" />}
          </div>
        </div>
        <button onClick={onClose} className="text-text-muted hover:text-text-primary"><X size={11} /></button>
      </div>

      {noSignals ? (
        /* No signals explanation */
        <div className="px-3 py-3">
          <div className="text-[11px] font-semibold text-bear mb-1">No signals fired (AND too strict)</div>
          <div className="text-[10.5px] text-text-muted mb-2.5">
            Each indicator fires on different bars — their AND combination never aligns. Individual signal counts:
          </div>
          <div className="flex flex-col gap-1">
            {result.indicators.map((ind) => (
              <div key={ind.type + ind.condition} className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-text-muted w-24 flex-shrink-0">{ind.type}</span>
                <span className="text-[10px] text-text-muted flex-1 truncate">{ind.condition}</span>
                <span className={cn("font-mono text-[10px] font-semibold", ind.signals > 0 ? "text-bull" : "text-bear")}>
                  {ind.signals} signals
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2.5 text-[10px] text-text-muted border-t pt-2" style={{ borderColor: "var(--border-faint)" }}>
            Tip: switch to <strong>OR</strong> logic in the strategy, or use state-based conditions (e.g. <em>is_bull</em>, <em>price_above</em>) instead of crossing events.
          </div>
        </div>
      ) : (
        <>
          {/* Headline */}
          <div className="px-3 py-2 border-b" style={{ borderColor: "var(--border-faint)" }}>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[10px] text-text-muted font-mono">{curr}1,00,000 →</span>
              <span className={cn("text-[18px] font-bold font-mono", up ? "text-bull" : "text-bear")}>
                {curr}{result.final_value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </span>
              <span className={cn("text-[11px] font-semibold", up ? "text-bull" : "text-bear")}>
                ({up ? "+" : ""}{result.total_return_pct.toFixed(2)}%)
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[9.5px] text-text-muted">{result.combined_signals} signals · {result.total_trades} trades</span>
              <span className="text-[9.5px] text-bear">
                charges: {curr}{result.total_charges.toLocaleString("en-IN", { maximumFractionDigits: 0 })} ({result.charge_rate_pct}% r/t)
              </span>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-4 divide-x" style={{ borderColor: "var(--border-faint)" }}>
            {[
              ["Trades",   String(result.total_trades)],
              ["Win rate", `${result.win_rate.toFixed(0)}%`],
              ["Max DD",   `-${result.max_drawdown_pct.toFixed(1)}%`],
              ["Charges",  `${curr}${result.total_charges.toFixed(0)}`],
            ].map(([label, val]) => (
              <div key={label} className="px-1.5 py-1.5 text-center">
                <div className="text-[9px] text-text-muted">{label}</div>
                <div className={cn("font-mono font-semibold text-[11px]", label === "Charges" ? "text-bear" : "text-text-primary")}>{val}</div>
              </div>
            ))}
          </div>

          {/* Trade history */}
          {result.trades.length > 0 && (() => {
            const maxAbs = Math.max(...result.trades.map(t => Math.abs(t.pnl_pct)), 0.01);
            return (
              <div className="px-3 py-2">
                <div className="text-[9.5px] font-semibold text-text-muted uppercase mb-1.5">Trade history</div>
                <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
                  {[...result.trades].reverse().map((t, i) => {
                    const up = t.pnl_pct >= 0;
                    const barPct = Math.min(100, Math.abs(t.pnl_pct) / maxAbs * 100);
                    const reasonColor: Record<string, string> = {
                      TP: "text-bull", SL: "text-bear", TIME: "text-text-muted", OPEN: "text-accent",
                    };
                    return (
                      <div key={i} className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[9px] text-text-muted">{t.entry_ts.slice(5)}</span>
                          <span className="text-[8px] text-text-muted">→</span>
                          <span className="font-mono text-[9px] text-text-muted">{t.exit_ts.slice(5)}</span>
                          <span className={cn("text-[8.5px] font-bold ml-auto", reasonColor[t.exit_reason])}>{t.exit_reason}</span>
                          <span className={cn("font-mono text-[10px] font-semibold w-12 text-right", up ? "text-bull" : "text-bear")}>
                            {up ? "+" : ""}{t.pnl_pct.toFixed(2)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-surface">
                          <div
                            className={cn("h-full rounded-full", up ? "bg-bull" : "bg-bear")}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}

export default function PaperTrading() {
  const [chartSymbol,  setChartSymbol]  = useState(() => localStorage.getItem("pt_symbol")  ?? "RELIANCE.NS");
  const [chartDisplay, setChartDisplay] = useState(() => localStorage.getItem("pt_display") ?? "RELIANCE");

  const [side,    setSide]    = useState<"BUY" | "SELL">("BUY");
  const [qty,     setQty]     = useState("1");
  const [slPct,   setSlPct]   = useState("");
  const [tpPct,   setTpPct]   = useState("");
  const [placing, setPlacing] = useState(false);

  const [positions,  setPositions]  = useState<PaperPosition[]>([]);
  const [orders,     setOrders]     = useState<PaperOrder[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [dailyPnl,   setDailyPnl]   = useState(0);
  const [executing,  setExecuting]  = useState<string | null>(null);

  const [showStrats,  setShowStrats]  = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [backtestId,     setBacktestId]     = useState<string | null>(null);
  const [backtesting,    setBacktesting]    = useState<string | null>(null);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);
  const [backtestDays,   setBacktestDays]   = useState(365);

  const refreshRef = useRef(0);
  const chartRef   = useRef<TradingChartHandle>(null);

  function persistSymbol(sym: string, disp: string) {
    localStorage.setItem("pt_symbol", sym);
    localStorage.setItem("pt_display", disp);
    setChartSymbol(sym);
    setChartDisplay(disp);
  }

  const load = useCallback(async () => {
    try {
      const [sum, pos, ords, strats] = await Promise.all([
        api.paperSummary(),
        api.paperPositions(),
        api.paperOrders(),
        api.listStrategies(),
      ]);
      setDailyPnl(sum.daily_pnl);
      setPositions(pos);
      setOrders(ords);
      setStrategies(strats.filter((s) => s.is_active));
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, [load]);

  async function placeOrder() {
    const qtyNum = parseInt(qty, 10);
    if (!qtyNum || qtyNum < 1) { toast.error("Invalid quantity"); return; }
    setPlacing(true);
    try {
      const res = await api.paperManualOrder({
        symbol: chartSymbol,
        side,
        qty: qtyNum,
        stop_loss_pct: slPct ? parseFloat(slPct) : undefined,
        take_profit_pct: tpPct ? parseFloat(tpPct) : undefined,
      });
      toast.success(res.message);
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Order failed");
    } finally {
      setPlacing(false);
    }
  }

  async function closePosition(symbol: string) {
    try {
      const res = await api.paperClose(symbol);
      toast.success(res.message);
      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Close failed");
    }
  }

  async function executeStrategy(s: Strategy) {
    setExecuting(s.id);
    try {
      const res = await api.paperExecute(s.id);
      toast.success(res.message);

      // Switch chart to the strategy's symbol and persist selection
      const sym  = s.symbol;
      const disp = isCrypto(sym) ? sym.replace("-USD", "") : sym.replace(".NS", "").replace(".BO", "");
      persistSymbol(sym, disp);
      chartRef.current?.setSymbol(sym, disp);

      // Wait for candles to finish loading, then apply indicators
      if (s.strategy_indicators?.length) {
        await chartRef.current?.waitForReady();
        chartRef.current?.clearAllIndicators();
        for (const ind of s.strategy_indicators) {
          // Params may carry level arrays (AI_SR); the chart overlay only takes scalars.
          const scalars = Object.fromEntries(
            Object.entries(ind.params ?? {}).filter(([, v]) => typeof v === "number")
          ) as Record<string, number>;
          await chartRef.current?.addIndicator(ind.indicator_type, scalars);
        }
        toast.info(`${s.strategy_indicators.length} indicator${s.strategy_indicators.length > 1 ? "s" : ""} applied`, { duration: 2000 });
      }

      await load();
    } catch (e: any) {
      toast.error(e.message ?? "Execution failed");
    } finally {
      setExecuting(null);
    }
  }

  async function runBacktest(s: Strategy, days = backtestDays) {
    setBacktestId(s.id);
    setBacktestResult(null);
    setBacktesting(s.id);
    if (!showStrats) setShowStrats(true);
    try {
      const result = await api.backtest(s.id, days);
      setBacktestResult(result);
    } catch (e: any) {
      toast.error(e.message ?? "Backtest failed");
      setBacktestId(null);
    } finally {
      setBacktesting(null);
    }
  }

  async function runPairBacktest(s: Strategy, days = 30) {
    setBacktestId(s.id);
    setBacktestResult(null);
    setBacktesting(s.id);
    if (!showStrats) setShowStrats(true);
    try {
      const result = await api.backtestPair(s.id, days);
      setBacktestResult(result);
    } catch (e: any) {
      toast.error(e.message ?? "Pair backtest failed — make sure paired SELL strategy exists");
      setBacktestId(null);
    } finally {
      setBacktesting(null);
    }
  }

  function handlePeriodChange(strategyId: string, days: number) {
    setBacktestDays(days);
    const s = strategies.find(s => s.id === strategyId);
    if (s) runBacktest(s, days);
  }

  const pnlUp  = dailyPnl >= 0;
  const openPos = positions.find((p) => p.symbol === chartSymbol);
  const otherPositions = positions.filter((p) => p.symbol !== chartSymbol);

  return (
    <div className="flex h-full" style={{ background: "var(--bg-base)" }}>

      {/* Chart fills left */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden border-r border-border">
        <TradingChart
          ref={chartRef}
          defaultSymbol={chartSymbol}
          onSymbolChange={(yfSym, disp) => persistSymbol(yfSym, disp)}
        />
      </div>

      {/* Right trading sidebar */}
      <div
        className="flex-shrink-0 flex flex-col bg-surface overflow-y-auto"
        style={{ width: 296, minWidth: 296 }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-border">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-text-muted uppercase" style={{ letterSpacing: "0.06em" }}>
                Paper Trading
              </span>
              <Badge tone="neutral" size="sm">Simulated</Badge>
            </div>
            <button
              onClick={() => { refreshRef.current++; load(); }}
              className="text-text-muted hover:text-text-primary transition-colors"
            >
              <RefreshCw size={13} />
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <div className={cn(
              "w-9 h-9 rounded-sm flex items-center justify-center flex-shrink-0",
              pnlUp ? "bg-bull-soft text-bull" : "bg-bear-soft text-bear"
            )}>
              {pnlUp ? <TrendingUp size={17} /> : <TrendingDown size={17} />}
            </div>
            <div>
              <div className="text-[10.5px] text-text-muted">Today's P&L</div>
              <div className={cn("text-[20px] font-bold font-mono leading-tight", pnlUp ? "text-bull" : "text-bear")}>
                {pnlUp ? "+" : ""}₹{Math.abs(dailyPnl).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* Symbol */}
        <div className="px-4 py-2.5 border-b border-border-faint" style={{ background: "var(--surface-2, #f1f3f6)" }}>
          <div className="text-[10.5px] text-text-muted mb-0.5">Selected instrument</div>
          <div className="font-mono text-[17px] font-bold text-text-primary leading-tight">{chartDisplay}</div>
          <div className="text-[10.5px] text-text-muted font-mono">{chartSymbol}</div>
        </div>

        {/* Order form */}
        <div className="px-4 py-3 border-b border-border">
          {/* BUY / SELL toggle */}
          <div className="flex rounded-sm overflow-hidden border border-border mb-3" style={{ height: 36 }}>
            {(["BUY", "SELL"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSide(s)}
                className={cn(
                  "flex-1 text-[13px] font-bold transition-colors duration-[120ms]",
                  side === s
                    ? s === "BUY" ? "bg-bull text-white" : "bg-bear text-white"
                    : s === "BUY" ? "text-bull hover:bg-bull-soft" : "text-bear hover:bg-bear-soft"
                )}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5">
            <NumInput label="Quantity" value={qty} onChange={setQty} min={1} />
            <div className="flex gap-2">
              <NumInput label="SL %" value={slPct} onChange={setSlPct} step={0.5} />
              <NumInput label="TP %" value={tpPct} onChange={setTpPct} step={0.5} />
            </div>

            {(slPct || tpPct) && (
              <div className="flex items-center gap-1.5 text-[11px] text-accent">
                <ShieldAlert size={11} />
                Auto-exit on SL / TP hit
              </div>
            )}

            <button
              onClick={placeOrder}
              disabled={placing}
              className={cn(
                "w-full py-2.5 rounded-sm text-[13.5px] font-bold text-white transition-colors duration-[120ms] mt-0.5",
                placing ? "opacity-60 cursor-not-allowed" : "",
                side === "BUY" ? "bg-bull hover:bg-[#07826d]" : "bg-bear hover:bg-[#dc2626]"
              )}
            >
              {placing ? "Placing…" : `Place ${side} · ${chartDisplay}`}
            </button>
          </div>
        </div>

        {/* Open position for chart symbol */}
        {openPos && (
          <div
            className="mx-3 my-2.5 p-3 rounded-sm border text-[12px]"
            style={{
              background: openPos.unrealized_pnl >= 0 ? "var(--bull-soft)" : "var(--bear-soft)",
              borderColor: openPos.unrealized_pnl >= 0 ? "var(--bull-border)" : "var(--bear-border)",
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-text-primary">Open: {chartDisplay}</span>
              <button
                onClick={() => closePosition(openPos.symbol)}
                className="flex items-center gap-0.5 text-bear font-semibold hover:opacity-80"
              >
                <X size={11} /> Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {[
                ["Qty", String(openPos.qty)],
                ["Avg", `${isCrypto(openPos.symbol) ? "$" : "₹"}${openPos.avg_price.toFixed(2)}`],
                ["LTP", `${isCrypto(openPos.symbol) ? "$" : "₹"}${openPos.ltp.toFixed(2)}`],
              ].map(([k, v]) => (
                <><span key={k+"-k"} className="text-text-muted">{k}</span><span key={k+"-v"} className="font-mono font-semibold text-text-primary text-right">{v}</span></>
              ))}
              <span className="text-text-muted">P&L</span>
              <span className="text-right"><PnlBadge value={openPos.unrealized_pnl} /></span>
            </div>
          </div>
        )}

        {/* Other positions */}
        {otherPositions.length > 0 && (
          <div className="border-t border-border-faint">
            <div className="px-4 py-2 flex items-center gap-1.5">
              <Activity size={12} className="text-text-muted" />
              <span className="text-[11.5px] font-semibold text-text-secondary">Other Positions</span>
            </div>
            {otherPositions.map((p, i) => (
              <div key={p.symbol} className="flex items-center gap-2 px-4 py-2" style={{ borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                <span className="font-mono text-[12px] font-semibold text-text-primary flex-1">
                  {isCrypto(p.symbol) ? p.symbol.replace("-USD","") : p.symbol.replace(".NS","")}
                  {isCrypto(p.symbol) && <span className="ml-1 text-[9px] font-bold text-accent bg-accent-soft border border-accent/20 rounded-pill px-1 py-0.5">CRYPTO</span>}
                </span>
                <PnlBadge value={p.unrealized_pnl} />
                <button onClick={() => closePosition(p.symbol)} className="w-5 h-5 flex items-center justify-center text-text-muted hover:text-bear">
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Active strategies */}
        <div className="border-t border-border">
          <button
            onClick={() => setShowStrats((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-[12px] font-semibold text-text-secondary hover:bg-surface-2 transition-colors"
          >
            <span>Active Strategies ({strategies.length})</span>
            {showStrats ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {showStrats && (
            <div className="border-t border-border-faint">
              {!strategies.length ? (
                <div className="px-4 py-4 text-center text-[11.5px] text-text-muted">No active strategies</div>
              ) : strategies.map((s, i) => (
                <div key={s.id} style={{ borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                  <div className="flex items-center gap-2 px-4 py-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-medium text-text-primary truncate">{s.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge tone={s.action === "BUY" ? "buy" : "sell"} size="sm">{s.action}</Badge>
                        <span className="font-mono text-[11px] text-text-muted">
                          {isCrypto(s.symbol) ? s.symbol.replace("-USD","") : s.symbol.replace(".NS","")}
                        </span>
                        {isCrypto(s.symbol) && <span className="text-[9px] font-bold text-accent bg-accent-soft border border-accent/20 rounded-pill px-1 py-0.5">24/7</span>}
                      </div>
                    </div>
                    {s.action === "BUY" && (
                      <button
                        onClick={() => runPairBacktest(s)}
                        disabled={backtesting === s.id}
                        title="Pair backtest: BUY+SELL together (bidirectional)"
                        className="flex-shrink-0 flex items-center gap-0.5 text-[11px] text-purple-500 hover:text-purple-700 transition-colors disabled:opacity-50"
                      >
                        {backtesting === s.id ? <Loader2 size={12} className="animate-spin" /> : <span className="text-[10px] font-bold">PAIR</span>}
                      </button>
                    )}
                    <button
                      onClick={() => runBacktest(s)}
                      disabled={backtesting === s.id}
                      title="Backtest with ₹1L capital"
                      className="flex-shrink-0 flex items-center gap-0.5 text-[11px] text-text-muted hover:text-accent transition-colors disabled:opacity-50"
                    >
                      {backtesting === s.id ? <Loader2 size={12} className="animate-spin" /> : <BarChart2 size={12} />}
                    </button>
                    <button
                      onClick={() => executeStrategy(s)}
                      disabled={executing === s.id}
                      className="flex-shrink-0 flex items-center gap-1 text-[11.5px] font-semibold text-accent hover:text-accent-hover transition-colors disabled:opacity-50"
                    >
                      <PlayCircle size={13} />
                      {executing === s.id ? "…" : "Run"}
                    </button>
                  </div>

                  {/* Inline backtest results */}
                  {backtestId === s.id && backtestResult && (
                    <BacktestPanel
                      result={backtestResult}
                      symbol={s.symbol}
                      onClose={() => { setBacktestId(null); setBacktestResult(null); }}
                      activeDays={backtestDays}
                      onPeriodChange={(days) => handlePeriodChange(s.id, days)}
                      loading={backtesting === s.id}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Order history */}
        <div className="border-t border-border">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-[12px] font-semibold text-text-secondary hover:bg-surface-2 transition-colors"
          >
            <span>Order History ({orders.length})</span>
            {showHistory ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {showHistory && (
            <div className="border-t border-border-faint">
              {!orders.length ? (
                <div className="px-4 py-4 text-center text-[11.5px] text-text-muted">No orders yet</div>
              ) : orders.slice(0, 30).map((o, i) => (
                <div key={o.id} className="flex items-center gap-2 px-4 py-2" style={{ borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                  <Badge tone={o.side === "BUY" ? "buy" : "sell"} size="sm">{o.side}</Badge>
                  <span className="font-mono text-[12px] text-text-primary flex-1 truncate">{o.symbol.replace(".NS","")}</span>
                  <span className="font-mono text-[11px] text-text-muted">₹{o.price?.toFixed(0) ?? "—"}</span>
                  <span className="font-mono text-[10px] text-text-muted whitespace-nowrap">
                    {o.ts ? new Date(o.ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1" />

        <div className="px-4 py-3 border-t border-border" style={{ background: "var(--surface-2, #f1f3f6)" }}>
          <p className="text-[10.5px] text-text-muted font-mono text-center">
            Paper mode · Real market prices · No real capital
          </p>
        </div>
      </div>
    </div>
  );
}
