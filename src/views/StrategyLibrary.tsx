import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BookOpen, TrendingUp, BarChart2, Repeat2, Zap, Loader2, CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { TermChips, SignalBias } from "@/components/Explain";
import { describeStrategy, paceFromTrades, riskFromDrawdown, termsUsed, RISK_TONE } from "@/lib/explain";

// ── Types ─────────────────────────────────────────────────────────────────────

interface BacktestMeta {
  asset?: string;
  period?: string;
  cagr?: string | null;
  total_return?: string | null;
  win_rate?: string | null;
  avg_win_loss?: string | null;
  max_drawdown?: string | null;
  trades?: number | null;
  sharpe?: string | null;
  profit_factor?: string | null;
  source?: string;
}

interface LibraryStrategy {
  id: string;
  name: string;
  category: string;
  timeframe: string;
  description: string;
  backtest: BacktestMeta;
  buy: { logic: string; indicators: any[] };
  sell: { logic: string; indicators: any[] };
}

// ── Category icon ─────────────────────────────────────────────────────────────

function CategoryIcon({ cat }: { cat: string }) {
  const cls = "flex-shrink-0";
  if (cat.includes("Trend"))    return <TrendingUp size={16} className={cls} />;
  if (cat.includes("Break"))    return <Zap        size={16} className={cls} />;
  if (cat.includes("Momentum")) return <BarChart2  size={16} className={cls} />;
  if (cat.includes("Mean"))     return <Repeat2    size={16} className={cls} />;
  return <BookOpen size={16} className={cls} />;
}

const CATEGORY_COLOR: Record<string, string> = {
  "AI Optimized":           "bg-purple-50 border-purple-200 text-purple-700",
  "Day Trading":                "bg-cyan-50 border-cyan-200 text-cyan-700",
  "Trend Following":            "bg-blue-50 border-blue-200 text-blue-700",
  "Breakout":                   "bg-violet-50 border-violet-200 text-violet-700",
  "Momentum":                   "bg-amber-50 border-amber-200 text-amber-700",
  "Multi-Indicator Momentum":   "bg-amber-50 border-amber-200 text-amber-700",
  "Mean Reversion":             "bg-emerald-50 border-emerald-200 text-emerald-700",
};

// ── Stat pill ─────────────────────────────────────────────────────────────────

function Stat({ label, value, positive }: { label: string; value: string | null | undefined; positive?: boolean }) {
  if (!value) return null;
  const color = positive === true ? "text-bull" : positive === false ? "text-bear" : "text-text-primary";
  return (
    <div className="flex flex-col items-center rounded-md bg-surface-2 border border-border px-3 py-1.5 min-w-[70px]">
      <span className={`text-[13.5px] font-bold ${color}`}>{value}</span>
      <span className="text-[10px] text-text-muted uppercase tracking-wide mt-0.5">{label}</span>
    </div>
  );
}

// ── Strategy card ─────────────────────────────────────────────────────────────

function StrategyCard({ s, onImported }: { s: LibraryStrategy; onImported: () => void }) {
  const [open,      setOpen]      = useState(false);
  const [symbol,    setSymbol]    = useState("BTC-USD");
  const [importing, setImporting] = useState(false);
  const [imported,  setImported]  = useState(false);

  const catCls = CATEGORY_COLOR[s.category] ?? "bg-surface-2 border-border text-text-secondary";
  const bt = s.backtest;

  // Beginner framing, all derived — no per-strategy copy to keep in sync with the backend.
  const plain = describeStrategy(s.buy?.indicators, s.buy?.logic, "BUY");
  const risk  = riskFromDrawdown(bt?.max_drawdown);
  const pace  = paceFromTrades(bt?.trades, s.timeframe);

  async function doImport() {
    setImporting(true);
    try {
      const r = await api.importLibraryStrategy(s.id, symbol);
      toast.success(`Imported "${r.template}" for ${symbol}`);
      setImported(true);
      onImported();
    } catch (e: any) {
      toast.error(e.message || "Import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <Card padding="none">
      {/* Header row */}
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-surface-2/40 transition-colors"
        onClick={() => setOpen((o) => !o)}
      >
        {/* Category icon */}
        <div className={`w-9 h-9 rounded-md border flex items-center justify-center flex-shrink-0 ${catCls}`}>
          <CategoryIcon cat={s.category} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[14px] font-bold text-text-primary">{s.name}</span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${catCls}`}>
              {s.category}
            </span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-surface-2 border border-border text-text-secondary">
              {s.timeframe}
            </span>
            {/* Risk and pace, derived from the stats already stored on the entry, so a
                beginner can compare cards without decoding drawdown numbers. */}
            {risk && <Badge variant={RISK_TONE[risk.level]} size="sm" title={risk.note}>{risk.level}</Badge>}
            {pace && <Badge variant="neutral" size="sm" title={pace.note}>{pace.level}</Badge>}
          </div>

          {/* Plain English first, the library's technical description underneath. */}
          <p className="text-[12.5px] text-text-primary leading-relaxed">{plain}</p>
          <p className="text-[11.5px] text-text-muted leading-relaxed mt-1">{s.description}</p>

          {(risk || pace) && (
            <p className="text-[11px] text-text-muted mt-1.5">
              {[risk?.note, pace?.note].filter(Boolean).join(" ")}
            </p>
          )}

          <TermChips terms={termsUsed(s.buy?.indicators)} className="mt-2" />
        </div>

        <div className="flex-shrink-0 mt-1">
          {open
            ? <ChevronDown size={16} className="text-text-muted" />
            : <ChevronRight size={16} className="text-text-muted" />
          }
        </div>
      </div>

      {/* Expanded body */}
      {open && (
        <div className="border-t border-border px-4 pb-4 pt-3 flex flex-col gap-4">

          {/* Backtest stats */}
          <div>
            <div className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-2">
              Backtest — {bt.asset} · {bt.period}
            </div>
            <div className="flex flex-wrap gap-2">
              <Stat label="CAGR"        value={bt.cagr}         positive={true} />
              <Stat label="Total Ret"   value={bt.total_return} positive={true} />
              <Stat label="Win Rate"    value={bt.win_rate} />
              <Stat label="Max DD"      value={bt.max_drawdown} positive={false} />
              <Stat label="Sharpe"      value={bt.sharpe} />
              <Stat label="Prof. Factor" value={bt.profit_factor} />
              <Stat label="Win/Loss"    value={bt.avg_win_loss} />
              {bt.trades != null && (
                <Stat label="Trades" value={String(bt.trades)} />
              )}
            </div>
            {bt.source && (
              <div className="text-[10.5px] text-text-muted mt-2 italic">Source: {bt.source}</div>
            )}
          </div>

          {/* Indicators preview */}
          <div className="grid grid-cols-2 gap-3">
            {(["buy", "sell"] as const).map((side) => {
              const cfg = s[side];
              const tone = side === "buy" ? "text-bull" : "text-bear";
              return (
                <div key={side} className="rounded-md bg-surface-2 border border-border p-3">
                  <div className={`text-[11px] font-bold uppercase mb-2 ${tone}`}>
                    {side.toUpperCase()} · {cfg.logic}
                  </div>
                  {cfg.indicators.map((ind: any, i: number) => (
                    <div key={i} className="flex items-start gap-1.5 mb-1.5">
                      {/* Arrow shows the textbook direction; hover or tap it for why. */}
                      <SignalBias condition={ind.condition} className="mt-px flex-shrink-0" />
                      <span className="text-[11.5px] text-text-secondary font-mono leading-snug">
                        {ind.indicator_type}
                        {ind.threshold != null ? ` ${ind.condition} ${ind.threshold}` : ` · ${ind.condition}`}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Import row */}
          <div className="flex items-center gap-3 pt-1">
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="e.g. BTC-USD"
              className="h-8 px-3 text-[13px] font-mono border border-border rounded-sm bg-bg-base text-text-primary focus:outline-none focus:ring-1 focus:ring-accent w-36"
            />
            <span className="text-[11px] text-text-muted">yfinance format: BTC-USD, ETH-USD, SOL-USD</span>
            <div className="ml-auto">
              {imported ? (
                <div className="flex items-center gap-1.5 text-[13px] text-bull font-medium">
                  <CheckCircle2 size={15} /> Imported
                </div>
              ) : (
                <Button size="sm" onClick={doImport} disabled={importing}>
                  {importing
                    ? <Loader2 size={13} className="animate-spin" />
                    : <BookOpen size={13} />
                  }
                  Import Strategy
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

const CATEGORIES = ["All", "AI Optimized", "Day Trading", "Trend Following", "Breakout", "Momentum", "Multi-Indicator Momentum", "Mean Reversion"];

export default function StrategyLibraryPage({ embedded = false, onImported }: { embedded?: boolean; onImported?: () => void } = {}) {
  const [strategies,  setStrategies]  = useState<LibraryStrategy[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [filter,      setFilter]      = useState("All");
  const [importCount, setImportCount] = useState(0);

  useEffect(() => {
    api.libraryStrategies()
      .then(setStrategies)
      .catch(() => toast.error("Failed to load strategy library"))
      .finally(() => setLoading(false));
  }, []);

  const visible = filter === "All"
    ? strategies
    : strategies.filter((s) => s.category === filter);

  if (loading) {
    return (
      <div className={embedded ? "" : "p-5"} style={embedded ? undefined : { background: "var(--bg-base)" }}>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-surface border border-border rounded-md animate-pulse mb-3" />
        ))}
      </div>
    );
  }

  return (
    <div className={embedded ? "" : "p-5 min-h-full"} style={embedded ? undefined : { background: "var(--bg-base)" }}>
      {/* Header */}
      {!embedded && (
        <div className="mb-5">
          <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Strategy Library</h1>
          <p className="text-[13px] text-text-muted mt-1">
            {strategies.length} research-backed crypto strategies · click to expand · import with one click
          </p>
        </div>
      )}

      {/* Category filter */}
      <div className="flex flex-wrap gap-2 mb-5">
        {CATEGORIES.map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className="px-3 py-1 rounded-full text-[12px] font-medium border transition-colors"
              style={{
                background:   active ? "var(--accent)"      : "var(--surface)",
                color:        active ? "white"               : "var(--text-secondary)",
                borderColor:  active ? "var(--accent)"      : "var(--border)",
              }}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-3">
        {visible.map((s) => (
          <StrategyCard
            key={s.id}
            s={s}
            onImported={() => { setImportCount((n) => n + 1); onImported?.(); }}
          />
        ))}
      </div>

      {importCount > 0 && !embedded && (
        <div className="mt-4 text-[12px] text-text-muted text-center">
          {importCount * 2} strategies added →{" "}
          <a href="/strategies" className="text-accent underline">view in Strategies</a>
        </div>
      )}
    </div>
  );
}
