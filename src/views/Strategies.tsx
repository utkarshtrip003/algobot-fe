"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Strategy } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ImprovementSidebar } from "@/components/ImprovementSidebar";
import { BacktestModal } from "@/components/BacktestModal";
import { AllocateModal } from "@/components/AllocateModal";
import { GoLiveModal } from "@/components/GoLiveModal";
import StrategyLibraryPage from "@/views/StrategyLibrary";
import {
  Plus, Pencil, Trash2, GitBranch, Sparkles, ArrowLeftRight, Play, Square, BarChart2,
  Activity, Zap, PauseCircle, TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className="relative flex-shrink-0 transition-colors duration-[160ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
      style={{
        width: 30, height: 17,
        borderRadius: 999,
        background: checked ? "var(--bull)" : "var(--border-strong)",
      }}
    >
      <span
        className="absolute top-[2px] rounded-full bg-white transition-transform duration-[160ms]"
        style={{
          width: 13, height: 13,
          left: 2,
          transform: checked ? "translateX(13px)" : "translateX(0)",
        }}
      />
    </button>
  );
}

// ── Pair grouping ─────────────────────────────────────────────────────────────

interface PairedStrategy { type: "pair";   key: string; buy: Strategy; sell: Strategy; }
interface SingleStrategy { type: "single"; key: string; strategy: Strategy; }
type StrategyRow = PairedStrategy | SingleStrategy;

function groupStrategies(strategies: Strategy[]): StrategyRow[] {
  const baseName = (s: Strategy) => s.name.replace(/ —\s*(BUY|SELL)$/i, "").trim();

  const buyMap  = new Map<string, Strategy>();
  const sellMap = new Map<string, Strategy>();
  const rest: Strategy[] = [];

  for (const s of strategies) {
    const isPairCandidate = / —\s*(BUY|SELL)$/i.test(s.name);
    if (!isPairCandidate) { rest.push(s); continue; }
    const k = `${baseName(s)}|||${s.symbol}`;
    if (s.action === "BUY") buyMap.set(k, s);
    else                    sellMap.set(k, s);
  }

  const rows: StrategyRow[] = [];
  for (const [k, buy] of buyMap) {
    const sell = sellMap.get(k);
    if (sell) { rows.push({ type: "pair", key: k, buy, sell }); sellMap.delete(k); }
    else      { rows.push({ type: "single", key: buy.id, strategy: buy }); }
  }
  for (const sell of sellMap.values()) rows.push({ type: "single", key: sell.id, strategy: sell });
  for (const s of rest)                rows.push({ type: "single", key: s.id, strategy: s });
  return rows;
}

// Fixed-width actions column: fr tracks size to content minimums, so a content-heavy
// cell (5 action buttons) would make row tracks diverge from the header's.
const COL = "minmax(0,2.2fr) 1fr 0.8fr 1fr 1.2fr 330px";

function IconBtn({ title, onClick, children, tone = "default", href }: {
  title: string; onClick?: () => void; children: React.ReactNode;
  tone?: "default" | "accent" | "bear"; href?: string;
}) {
  const cls = cn(
    "inline-flex items-center justify-center w-7 h-7 rounded-sm border transition-colors",
    tone === "accent" ? "border-accent bg-accent-soft text-accent hover:bg-accent-soft/70"
      : tone === "bear" ? "border-bear-border bg-bear-soft text-bear hover:bg-bear-soft/70"
      : "border-border-strong text-text-secondary hover:bg-surface-2",
  );
  const inner = <button type="button" title={title} onClick={onClick} className={cls}>{children}</button>;
  return href ? <Link href={href} onClick={(e) => e.stopPropagation()}>{inner}</Link> : inner;
}

// ── Pair row ──────────────────────────────────────────────────────────────────
function PairRow({ row, first, onToggle, onDelete, onImprove, onExecute, onBacktest }: {
  row: PairedStrategy; first: boolean;
  onToggle: (ids: string[], active: boolean) => void;
  onDelete: (ids: string[]) => void;
  onImprove: (s: Strategy) => void;
  onExecute: () => void;
  onBacktest: () => void;
}) {
  const { buy, sell } = row;
  const active = buy.is_active && sell.is_active;
  const paper = buy.auto_execute && sell.auto_execute;
  const baseName = buy.name.replace(/ —\s*BUY$/i, "").trim();

  return (
    <div
      onClick={() => onImprove(buy)}
      className="group grid items-center cursor-pointer transition-colors duration-[160ms] hover:bg-surface-2"
      style={{
        gridTemplateColumns: COL, gap: 14, padding: "14px 20px",
        borderTop: first ? "none" : "1px solid var(--border-faint)",
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0"
             style={{ background: "var(--accent-soft)" }}>
          <ArrowLeftRight size={15} style={{ color: "var(--accent)" }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-[7px]">
            <span className="text-[13.5px] font-semibold text-text-primary truncate">{baseName}</span>
            {paper && (
              <span title="Paper auto-trading (virtual money)"
                    className="inline-flex items-center text-[8.5px] font-bold rounded-pill flex-shrink-0"
                    style={{ padding: "2px 6px", background: "var(--accent-soft)", color: "var(--accent)" }}>
                PAPER
              </span>
            )}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5 truncate">
            {buy.strategy_indicators?.length ?? 0} long · {sell.strategy_indicators?.length ?? 0} short indicators
          </div>
        </div>
      </div>

      <span className="font-mono text-[13px] font-semibold text-text-primary">{buy.symbol.replace(".NS", "")}</span>
      <span className="font-mono text-[13px] text-text-secondary text-center">{buy.timeframe}</span>
      <span className="text-center"><Badge tone="accent">BIDIR</Badge></span>

      <div className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
        <Toggle checked={active} onChange={() => onToggle([buy.id, sell.id], !active)} />
        <span className="text-[11.5px]" style={{ color: active ? "var(--text-secondary)" : "var(--text-muted)" }}>
          {active ? "Active" : "Paused"}
        </span>
      </div>

      <div className="flex gap-1.5 justify-end items-center" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          title={paper ? "Stop paper trading (both sides)" : "Execute — paper trade both sides"}
          onClick={onExecute}
          className={cn(
            "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-sm border text-[11.5px] font-semibold transition-colors",
            paper
              ? "border-bear-border bg-bear-soft text-bear hover:bg-bear-soft/70"
              : "border-border-strong text-text-secondary hover:bg-surface-2",
          )}
        >
          {paper ? <><Square size={11} /> Stop</> : <><Play size={11} /> Paper</>}
        </button>
        <div className="flex gap-1.5 opacity-50 group-hover:opacity-100 transition-opacity duration-[160ms]">
          <IconBtn title="Backtest pair" onClick={onBacktest}><BarChart2 size={13} /></IconBtn>
          <IconBtn title="Improve BUY side" tone="accent" onClick={() => onImprove(buy)}><Sparkles size={13} /></IconBtn>
          <IconBtn title="Edit BUY side" href={`/strategies/${buy.id}`}><Pencil size={13} /></IconBtn>
          <IconBtn title="Delete pair" tone="bear" onClick={() => onDelete([buy.id, sell.id])}><Trash2 size={13} /></IconBtn>
        </div>
      </div>
    </div>
  );
}

// ── Single row ────────────────────────────────────────────────────────────────
function SingleRow({ strategy: s, first, onToggle, onDelete, onImprove, onExecute, onBacktest, onGoReal, onStopReal }: {
  strategy: Strategy; first: boolean;
  onToggle: () => void; onDelete: () => void; onImprove: () => void; onExecute: () => void; onBacktest: () => void;
  onGoReal: () => void; onStopReal: () => void;
}) {
  const paper = s.auto_execute;
  const real = s.live_execute;
  const isShort = s.action === "SELL";

  return (
    <div
      onClick={onImprove}
      className="group grid items-center cursor-pointer transition-colors duration-[160ms] hover:bg-surface-2"
      style={{
        gridTemplateColumns: COL, gap: 14, padding: "14px 20px",
        borderTop: first ? "none" : "1px solid var(--border-faint)",
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-8 h-8 rounded-md flex items-center justify-center flex-shrink-0"
          style={{ background: isShort ? "var(--bear-soft)" : "var(--bull-soft)" }}
        >
          <Activity size={15} style={{ color: isShort ? "var(--bear)" : "var(--bull)" }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-[7px]">
            <span className="text-[13.5px] font-semibold text-text-primary truncate">{s.name}</span>
            {real ? (
              <span title={`Real money on ${s.live_broker ?? "exchange"}`}
                    className="inline-flex items-center gap-1 text-[8.5px] font-bold rounded-pill flex-shrink-0"
                    style={{ padding: "2px 6px", background: "var(--bull-soft)", color: "var(--bull)" }}>
                <span className="w-[5px] h-[5px] rounded-full animate-ping-slow" style={{ background: "var(--bull)" }} />
                REAL
              </span>
            ) : paper ? (
              <span title="Paper auto-trading (virtual money)"
                    className="inline-flex items-center gap-1 text-[8.5px] font-bold rounded-pill flex-shrink-0"
                    style={{ padding: "2px 6px", background: "var(--accent-soft)", color: "var(--accent)" }}>
                PAPER
              </span>
            ) : null}
            {s.auto_improve && (
              <span title="Improving daily" className="flex-shrink-0">
                <Sparkles size={11} style={{ color: "var(--accent)" }} />
              </span>
            )}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5 truncate">
            {s.strategy_indicators?.length ?? 0} indicator{(s.strategy_indicators?.length ?? 0) === 1 ? "" : "s"} · {s.logic}
          </div>
        </div>
      </div>

      <span className="font-mono text-[13px] font-semibold text-text-primary">{s.symbol.replace(".NS", "")}</span>
      <span className="font-mono text-[13px] text-text-secondary text-center">{s.timeframe}</span>
      <span className="text-center">
        <Badge tone={s.action === "BUY" ? "buy" : s.action === "BOTH" ? "accent" : "sell"}>
          {s.action === "BOTH" ? "LONG/SHORT" : s.action}
        </Badge>
      </span>

      <div className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
        <Toggle checked={s.is_active} onChange={onToggle} />
        <span className="text-[11.5px]" style={{ color: s.is_active ? "var(--text-secondary)" : "var(--text-muted)" }}>
          {s.is_active ? "Active" : "Paused"}
        </span>
      </div>

      <div className="flex gap-1.5 justify-end items-center" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          title={paper ? "Stop paper trading" : "Execute — start paper auto-trading"}
          onClick={onExecute}
          className={cn(
            "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-sm border text-[11.5px] font-semibold transition-colors",
            paper
              ? "border-bear-border bg-bear-soft text-bear hover:bg-bear-soft/70"
              : "border-border-strong text-text-secondary hover:bg-surface-2",
          )}
        >
          {paper ? <><Square size={11} /> Stop</> : <><Play size={11} /> Paper</>}
        </button>
        {/* ponytail: Go-live (real money) button hidden for all users. Restore this block to
            re-expose real-money trading. */}
        <div className="flex gap-1.5 opacity-50 group-hover:opacity-100 transition-opacity duration-[160ms]">
          <IconBtn title="Backtest" onClick={onBacktest}><BarChart2 size={13} /></IconBtn>
          <IconBtn title="AI Optimize" tone="accent" onClick={onImprove}><Sparkles size={13} /></IconBtn>
          <IconBtn title="Edit" href={`/strategies/${s.id}`}><Pencil size={13} /></IconBtn>
          <IconBtn title="Delete" tone="bear" onClick={onDelete}><Trash2 size={13} /></IconBtn>
        </div>
      </div>
    </div>
  );
}

function SummaryTile({ icon: Icon, value, label, iconBg, iconColor, color }: {
  icon: any; value: string; label: string; iconBg: string; iconColor: string; color?: string;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg flex items-center gap-3" style={{ padding: "14px 16px" }}>
      <div className="w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: iconBg }}>
        <Icon size={17} style={{ color: iconColor }} />
      </div>
      <div>
        <div className="font-mono text-[20px] font-bold leading-none" style={{ color: color ?? "var(--text-primary)" }}>{value}</div>
        <div className="text-[11px] text-text-muted mt-1">{label}</div>
      </div>
    </div>
  );
}

type Filter = "all" | "live" | "paused";

// ── Page ──────────────────────────────────────────────────────────────────────
export default function StrategiesPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [improvementTarget, setImprovementTarget] = useState<Strategy | null>(null);
  const [backtestTarget, setBacktestTarget] = useState<Strategy | null>(null);
  const [allocateTarget, setAllocateTarget] = useState<Strategy | null>(null);
  const [allocatePairTarget, setAllocatePairTarget] = useState<PairedStrategy | null>(null);
  const [pairBacktestTarget, setPairBacktestTarget] = useState<Strategy | null>(null);
  const [goLiveTarget, setGoLiveTarget] = useState<Strategy | null>(null);
  const [view, setView] = useState<"mine" | "library">("mine");
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => { load(); }, []);

  async function load() {
    try { setStrategies(await api.listStrategies()); }
    finally { setLoading(false); }
  }

  async function toggleActive(s: Strategy) {
    try {
      const updated = await api.updateStrategy(s.id, { is_active: !s.is_active });
      setStrategies((p) => p.map((x) => x.id === s.id ? updated : x));
    } catch {
      toast.error("Failed to update strategy");
    }
  }

  // Enabling opens the allocation modal; the modal calls goLive with the ₹ amount.
  function toggleExecute(s: Strategy) {
    if (!s.auto_execute) { setAllocateTarget(s); return; }
    api.updateStrategy(s.id, { auto_execute: false })
      .then((updated) => {
        setStrategies((p) => p.map((x) => x.id === s.id ? updated : x));
        toast.success(`Stopped ${s.name}`);
      })
      .catch(() => toast.error("Failed to stop strategy"));
  }

  async function goLive(
    s: Strategy,
    capital: number,
    risk: { trailing_stop_pct: number | null; max_daily_loss_pct: number | null } = {
      trailing_stop_pct: null, max_daily_loss_pct: null,
    },
  ) {
    try {
      // Enabling execution also activates the strategy so the evaluator runs it.
      const updated = await api.updateStrategy(s.id, {
        auto_execute: true, is_active: true, paper_capital: capital, ...risk,
      });
      setStrategies((p) => p.map((x) => x.id === s.id ? updated : x));
      setAllocateTarget(null);
      toast.success(`${s.name} is live — ₹${capital.toLocaleString("en-IN")} allocated`);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to start strategy");
    }
  }

  async function stopReal(s: Strategy) {
    if (!confirm(`Stop real-money trading for ${s.name}? Any open position stays open on your exchange.`)) return;
    try {
      await api.stopLive(s.id);
      setStrategies((p) => p.map((x) => x.id === s.id ? { ...x, live_execute: false } : x));
      toast.success(`Stopped real trading for ${s.name}`);
    } catch {
      toast.error("Failed to stop real trading");
    }
  }

  // Paper-trade a pair = enable auto_execute on both legs. Enabling opens the allocation
  // modal; disabling stops both immediately. Capital is split evenly across the two legs.
  function togglePairExecute(row: PairedStrategy) {
    if (!(row.buy.auto_execute && row.sell.auto_execute)) { setAllocatePairTarget(row); return; }
    Promise.all([row.buy, row.sell].map((s) => api.updateStrategy(s.id, { auto_execute: false })))
      .then((upd) => {
        setStrategies((p) => p.map((x) => upd.find((u) => u.id === x.id) ?? x));
        toast.success("Stopped paper trading");
      })
      .catch(() => toast.error("Failed to stop strategies"));
  }

  async function goLivePair(row: PairedStrategy, capital: number) {
    try {
      const half = Math.round(capital / 2);
      const upd = await Promise.all([row.buy, row.sell].map((s) =>
        api.updateStrategy(s.id, { auto_execute: true, is_active: true, paper_capital: half })));
      setStrategies((p) => p.map((x) => upd.find((u) => u.id === x.id) ?? x));
      setAllocatePairTarget(null);
      toast.success(`Paper trading — ₹${capital.toLocaleString("en-IN")} allocated`);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to start strategies");
    }
  }

  async function togglePair(ids: string[], active: boolean) {
    try {
      await Promise.all(ids.map((id) => api.updateStrategy(id, { is_active: active })));
      setStrategies((p) => p.map((x) => ids.includes(x.id) ? { ...x, is_active: active } : x));
    } catch {
      toast.error("Failed to update strategies");
    }
  }

  async function deleteStrategy(id: string) {
    try {
      await api.deleteStrategy(id);
      setStrategies((p) => p.filter((s) => s.id !== id));
      toast.success("Strategy deleted");
    } catch {
      toast.error("Failed to delete strategy");
    }
  }

  async function deletePair(ids: string[]) {
    if (!confirm("Delete this bidirectional strategy pair?")) return;
    try {
      await Promise.all(ids.map((id) => api.deleteStrategy(id)));
      setStrategies((p) => p.filter((s) => !ids.includes(s.id)));
      toast.success("Strategy pair deleted");
    } catch {
      toast.error("Failed to delete strategies");
    }
  }

  const allRows     = groupStrategies(strategies);
  const activeCount = strategies.filter((s) => s.is_active).length;
  const liveCount   = strategies.filter((s) => s.auto_execute).length;
  const indCount    = strategies.reduce((n, s) => n + (s.strategy_indicators?.length ?? 0), 0);

  const head = (r: StrategyRow) => r.type === "pair" ? r.buy : r.strategy;
  const rows = allRows.filter((r) => {
    const s = head(r);
    if (filter === "live")   return s.auto_execute;
    if (filter === "paused") return !s.is_active;
    return true;
  });

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6" style={{ background: "var(--bg-base)" }}>
      {/* Summary tiles */}
      <div className="grid gap-3.5 grid-cols-2 xl:grid-cols-4">
        <SummaryTile icon={GitBranch} value={String(strategies.length)} label="Total strategies"
                     iconBg="var(--accent-soft)" iconColor="var(--accent)" />
        <SummaryTile icon={Zap} value={String(liveCount)} label="Live (auto-trading)"
                     iconBg="var(--bull-soft)" iconColor="var(--bull)" color="var(--bull)" />
        <SummaryTile icon={PauseCircle} value={String(strategies.length - activeCount)} label="Paused"
                     iconBg="var(--bg-surface-2)" iconColor="var(--text-muted)" />
        <SummaryTile icon={TrendingUp} value={String(indCount)} label="Indicators configured"
                     iconBg="var(--warning-soft)" iconColor="var(--warning)" />
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-0.5 border-b border-border">
          {([["mine", "My Strategies"], ["library", "Browse Library"]] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setView(key)}
              className={cn(
                "text-[13px] transition-colors duration-[160ms] border-b-2 -mb-px",
                view === key
                  ? "border-accent text-accent font-semibold"
                  : "border-transparent text-text-muted hover:text-text-primary font-medium",
              )}
              style={{ padding: "8px 14px" }}
            >
              {label}
            </button>
          ))}
        </div>

        {view === "mine" && (
          <div className="flex items-center gap-2.5">
            <div className="inline-flex gap-0.5 rounded-sm bg-surface-2 border border-border" style={{ padding: 3 }}>
              {([["all", "All"], ["live", "Live"], ["paused", "Paused"]] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "h-[26px] rounded-xs text-[12px] transition-colors duration-[160ms]",
                    filter === key
                      ? "bg-elevated text-text-primary font-semibold"
                      : "text-text-secondary hover:text-text-primary font-medium",
                  )}
                  style={{ padding: "0 11px" }}
                >
                  {label}
                </button>
              ))}
            </div>
            <Link href="/strategies/new">
              <Button size="sm"><Plus size={14} /> New Strategy</Button>
            </Link>
          </div>
        )}
      </div>

      {view === "library" ? (
        <StrategyLibraryPage embedded onImported={load} />
      ) : loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-surface border border-border rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !rows.length ? (
        <div className="bg-surface border border-border rounded-lg">
          <div className="flex flex-col items-center py-20 text-center">
            <div className="w-14 h-14 rounded-lg bg-surface-2 border border-border flex items-center justify-center mb-4">
              <GitBranch size={24} className="text-text-muted" />
            </div>
            <div className="text-[15px] font-semibold text-text-primary">
              {strategies.length ? `No ${filter} strategies` : "No strategies yet"}
            </div>
            <div className="text-[13px] text-text-muted mt-1.5 mb-5">
              {strategies.length
                ? "Try a different filter."
                : "Create your first automated trading strategy."}
            </div>
            {!strategies.length && (
              <Link href="/strategies/new">
                <Button size="sm"><Plus size={14} /> Create Strategy</Button>
              </Link>
            )}
          </div>
        </div>
      ) : (
        // The 6-column grid can't compress below ~900px without the action buttons
        // colliding, so it scrolls inside its own container — the page never scrolls sideways.
        <div className="bg-surface border border-border rounded-lg overflow-x-auto">
          <div style={{ minWidth: 900 }}>
            {/* Header */}
            <div
              className="grid items-center border-b border-border bg-surface-2"
              style={{ gridTemplateColumns: COL, gap: 14, padding: "11px 20px" }}
            >
              {["Strategy", "Symbol", "Timeframe", "Action", "Status", ""].map((h, i) => (
                <span
                  key={i}
                  className="text-[10.5px] font-bold text-text-muted uppercase"
                  style={{ letterSpacing: "0.07em", textAlign: i === 2 || i === 3 ? "center" : "left" }}
                >
                  {h}
                </span>
              ))}
            </div>

            {/* Rows */}
            {rows.map((row, i) =>
              row.type === "pair" ? (
                <PairRow
                  key={row.key}
                  row={row}
                  first={i === 0}
                  onToggle={togglePair}
                  onDelete={deletePair}
                  onImprove={setImprovementTarget}
                  onExecute={() => togglePairExecute(row)}
                  onBacktest={() => setPairBacktestTarget(row.buy)}
                />
              ) : (
                <SingleRow
                  key={row.key}
                  strategy={row.strategy}
                  first={i === 0}
                  onToggle={() => toggleActive(row.strategy)}
                  onDelete={() => { if (confirm("Delete this strategy?")) deleteStrategy(row.strategy.id); }}
                  onImprove={() => setImprovementTarget(row.strategy)}
                  onExecute={() => toggleExecute(row.strategy)}
                  onBacktest={() => setBacktestTarget(row.strategy)}
                  onGoReal={() => setGoLiveTarget(row.strategy)}
                  onStopReal={() => stopReal(row.strategy)}
                />
              ),
            )}
          </div>
        </div>
      )}

      {improvementTarget && (
        <ImprovementSidebar strategy={improvementTarget} onClose={() => setImprovementTarget(null)} />
      )}
      {backtestTarget && (
        <BacktestModal strategy={backtestTarget} onClose={() => setBacktestTarget(null)} />
      )}
      {pairBacktestTarget && (
        <BacktestModal strategy={pairBacktestTarget} pair onClose={() => setPairBacktestTarget(null)} />
      )}
      {allocatePairTarget && (
        <AllocateModal
          strategy={allocatePairTarget.buy}
          onConfirm={(amount) => goLivePair(allocatePairTarget, amount)}
          onClose={() => setAllocatePairTarget(null)}
        />
      )}
      {allocateTarget && (
        <AllocateModal
          strategy={allocateTarget}
          onConfirm={(amount, risk) => goLive(allocateTarget, amount, risk)}
          onClose={() => setAllocateTarget(null)}
        />
      )}
      {goLiveTarget && (
        <GoLiveModal
          strategy={goLiveTarget}
          onConfirm={() => { setGoLiveTarget(null); load(); }}
          onClose={() => setGoLiveTarget(null)}
        />
      )}
    </div>
  );
}
