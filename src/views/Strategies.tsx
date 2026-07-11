"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, type Strategy } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ImprovementSidebar } from "@/components/ImprovementSidebar";
import { BacktestModal } from "@/components/BacktestModal";
import { AllocateModal } from "@/components/AllocateModal";
import StrategyLibraryPage from "@/views/StrategyLibrary";
import { Plus, Pencil, Trash2, GitBranch, Sparkles, ArrowLeftRight, Play, Square, BarChart2 } from "lucide-react";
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
        width: 34, height: 18,
        borderRadius: 999,
        background: checked ? "var(--bull)" : "var(--border-strong)",
      }}
    >
      <span
        className="absolute top-[2px] rounded-full bg-white transition-transform duration-[160ms]"
        style={{
          width: 14, height: 14,
          left: 2,
          transform: checked ? "translateX(16px)" : "translateX(0)",
        }}
      />
    </button>
  );
}

// ── Pair grouping ─────────────────────────────────────────────────────────────

interface PairedStrategy {
  type: "pair";
  key: string;
  buy: Strategy;
  sell: Strategy;
}
interface SingleStrategy {
  type: "single";
  key: string;
  strategy: Strategy;
}
type StrategyRow = PairedStrategy | SingleStrategy;

function groupStrategies(strategies: Strategy[]): StrategyRow[] {
  const baseName = (s: Strategy) =>
    s.name.replace(/ —\s*(BUY|SELL)$/i, "").trim();

  // index by baseName+symbol
  const buyMap  = new Map<string, Strategy>();
  const sellMap = new Map<string, Strategy>();
  const rest: Strategy[] = [];

  for (const s of strategies) {
    const isPairCandidate = / —\s*(BUY|SELL)$/i.test(s.name);
    if (!isPairCandidate) { rest.push(s); continue; }
    const k = `${baseName(s)}|||${s.symbol}`;
    if (s.action === "BUY")  buyMap.set(k, s);
    else                     sellMap.set(k, s);
  }

  const rows: StrategyRow[] = [];

  // Pair matched BUY+SELL
  for (const [k, buy] of buyMap) {
    const sell = sellMap.get(k);
    if (sell) {
      rows.push({ type: "pair", key: k, buy, sell });
      sellMap.delete(k);
    } else {
      rows.push({ type: "single", key: buy.id, strategy: buy });
    }
  }
  // Leftover SELL without a BUY pair
  for (const sell of sellMap.values()) {
    rows.push({ type: "single", key: sell.id, strategy: sell });
  }
  // Non-pair strategies
  for (const s of rest) {
    rows.push({ type: "single", key: s.id, strategy: s });
  }

  return rows;
}

// ── Column layout ─────────────────────────────────────────────────────────────
// Fixed-width actions column: fr tracks size to content minimums, so a content-heavy
// cell (5 action buttons) would make row tracks diverge from the header's.
const COL = "minmax(0,2fr) 1fr 0.9fr 1.1fr 0.9fr 0.7fr 226px";

// ── Pair row ──────────────────────────────────────────────────────────────────
function PairRow({
  row, first, onToggle, onDelete, onImprove,
}: {
  row: PairedStrategy;
  first: boolean;
  onToggle: (ids: string[], active: boolean) => void;
  onDelete: (ids: string[]) => void;
  onImprove: (s: Strategy) => void;
}) {
  const [hover, setHover] = useState(false);
  const { buy, sell } = row;
  const active = buy.is_active && sell.is_active;
  const baseName = buy.name.replace(/ —\s*BUY$/i, "").trim();

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => onImprove(buy)}
      className="grid items-center transition-colors duration-[160ms] cursor-pointer"
      style={{
        display: "grid",
        gridTemplateColumns: COL,
        gap: 12,
        padding: "13px 18px",
        borderTop: first ? "none" : "1px solid var(--border-faint)",
        background: hover ? "var(--bg-surface-2, #f1f3f6)" : "transparent",
      }}
    >
      {/* Name + BIDIR badge */}
      <div className="flex items-center gap-2 min-w-0">
        <ArrowLeftRight size={13} className="flex-shrink-0 text-purple-500" />
        <span className="text-[13.5px] font-medium text-text-primary truncate">{baseName}</span>
      </div>

      <span className="font-mono text-[13px] text-text-primary">
        {buy.symbol.replace(".NS", "")}
      </span>
      <span className="font-mono text-[13px] text-text-secondary text-center">{buy.timeframe}</span>

      {/* Action: BIDIR pill */}
      <span className="text-center">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border border-purple-300 bg-purple-50 text-purple-700">
          <ArrowLeftRight size={9} />BIDIR
        </span>
      </span>

      {/* Indicators: buy N / sell M */}
      <span className="font-mono text-[12px] text-text-secondary text-center">
        {buy.strategy_indicators?.length ?? 0}L · {sell.strategy_indicators?.length ?? 0}S
      </span>

      {/* Toggle both */}
      <span onClick={(e) => e.stopPropagation()}>
        <Toggle checked={active} onChange={() => onToggle([buy.id, sell.id], !active)} />
      </span>

      {/* Actions */}
      <span
        className="flex gap-1 justify-end transition-opacity duration-[160ms]"
        style={{ opacity: hover ? 1 : 0.3 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          title="Improve BUY side"
          onClick={() => onImprove(buy)}
          className="inline-flex items-center justify-center w-7 h-7 border border-accent/30 rounded-xs hover:bg-accent-soft transition-colors"
        >
          <Sparkles size={13} className="text-accent" />
        </button>
        <Link href={`/strategies/${buy.id}`} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Edit BUY side"
            className="inline-flex items-center justify-center w-7 h-7 border border-border-strong rounded-xs hover:bg-surface-2 transition-colors"
          >
            <Pencil size={13} className="text-text-secondary" />
          </button>
        </Link>
        <button
          type="button"
          title="Delete pair"
          onClick={() => onDelete([buy.id, sell.id])}
          className="inline-flex items-center justify-center w-7 h-7 border border-bear-border rounded-xs hover:bg-bear-soft transition-colors"
        >
          <Trash2 size={13} className="text-bear" />
        </button>
      </span>
    </div>
  );
}

// ── Single row ────────────────────────────────────────────────────────────────
function SingleRow({
  strategy: s, first, onToggle, onDelete, onImprove, onExecute, onBacktest,
}: {
  strategy: Strategy; first: boolean;
  onToggle: () => void; onDelete: () => void; onImprove: () => void; onExecute: () => void; onBacktest: () => void;
}) {
  const [hover, setHover] = useState(false);
  const live = s.auto_execute;

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onImprove}
      className="grid items-center transition-colors duration-[160ms] cursor-pointer"
      style={{
        display: "grid",
        gridTemplateColumns: COL,
        gap: 12,
        padding: "13px 18px",
        borderTop: first ? "none" : "1px solid var(--border-faint)",
        background: hover ? "var(--bg-surface-2, #f1f3f6)" : "transparent",
      }}
    >
      <span className="flex items-center gap-2 min-w-0">
        <span className="text-[13.5px] font-medium text-text-primary truncate">{s.name}</span>
        {live && (
          <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-bull-soft text-bull flex-shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-bull animate-pulse" /> LIVE
          </span>
        )}
      </span>
      <span className="font-mono text-[13px] text-text-primary">{s.symbol.replace(".NS", "")}</span>
      <span className="font-mono text-[13px] text-text-secondary text-center">{s.timeframe}</span>
      <span className="text-center">
        <Badge tone={s.action === "BUY" ? "buy" : s.action === "BOTH" ? "accent" : "sell"}>
          {s.action === "BOTH" ? "LONG/SHORT" : s.action}
        </Badge>
      </span>
      <span className="font-mono text-[13px] text-text-secondary text-center">
        {s.strategy_indicators?.length ?? 0}
      </span>
      <span onClick={(e) => e.stopPropagation()}>
        <Toggle checked={s.is_active} onChange={onToggle} />
      </span>
      <span
        className="flex gap-1 justify-end items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          title={live ? "Stop paper trading" : "Execute — start paper auto-trading"}
          onClick={onExecute}
          className={`inline-flex items-center gap-1 h-7 px-2 rounded-xs border transition-colors text-[11px] font-semibold ${
            live
              ? "border-bear-border bg-bear-soft text-bear hover:bg-bear-soft/80"
              : "border-bull-border bg-bull-soft text-bull hover:bg-bull-soft/80"
          }`}
        >
          {live ? <><Square size={11} /> Stop</> : <><Play size={11} /> Execute</>}
        </button>
        <span
          className="flex gap-1 transition-opacity duration-[160ms]"
          style={{ opacity: hover ? 1 : 0.3 }}
        >
          <button
            type="button"
            title="Backtest"
            onClick={onBacktest}
            className="inline-flex items-center justify-center w-7 h-7 border border-border-strong rounded-xs hover:bg-surface-2 transition-colors"
          >
            <BarChart2 size={13} className="text-text-secondary" />
          </button>
          <button
            type="button"
            title="AI Optimize"
            onClick={onImprove}
            className="inline-flex items-center justify-center w-7 h-7 border border-accent/30 rounded-xs hover:bg-accent-soft transition-colors"
          >
            <Sparkles size={13} className="text-accent" />
          </button>
          <Link href={`/strategies/${s.id}`} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              title="Edit"
              className="inline-flex items-center justify-center w-7 h-7 border border-border-strong rounded-xs hover:bg-surface-2 transition-colors"
            >
              <Pencil size={13} className="text-text-secondary" />
            </button>
          </Link>
          <button
            type="button"
            title="Delete"
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="inline-flex items-center justify-center w-7 h-7 border border-bear-border rounded-xs hover:bg-bear-soft transition-colors"
          >
            <Trash2 size={13} className="text-bear" />
          </button>
        </span>
      </span>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function StrategiesPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [improvementTarget, setImprovementTarget] = useState<Strategy | null>(null);
  const [backtestTarget, setBacktestTarget] = useState<Strategy | null>(null);
  const [allocateTarget, setAllocateTarget] = useState<Strategy | null>(null);
  const [view, setView] = useState<"mine" | "library">("mine");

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
    if (!s.auto_execute) {
      setAllocateTarget(s);
      return;
    }
    api.updateStrategy(s.id, { auto_execute: false })
      .then((updated) => {
        setStrategies((p) => p.map((x) => x.id === s.id ? updated : x));
        toast.success(`Stopped ${s.name}`);
      })
      .catch(() => toast.error("Failed to stop strategy"));
  }

  async function goLive(s: Strategy, capital: number) {
    try {
      // Enabling execution also activates the strategy so the evaluator runs it.
      const updated = await api.updateStrategy(s.id, { auto_execute: true, is_active: true, paper_capital: capital });
      setStrategies((p) => p.map((x) => x.id === s.id ? updated : x));
      setAllocateTarget(null);
      toast.success(`${s.name} is live — ₹${capital.toLocaleString("en-IN")} allocated`);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to start strategy");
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

  const rows = groupStrategies(strategies);
  const activeCount = strategies.filter((s) => s.is_active).length;

  return (
    <div className="p-5 min-h-full" style={{ background: "var(--bg-base)" }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Strategies</h1>
          <p className="text-[13px] text-text-muted mt-1">
            {view === "mine"
              ? `${rows.length} strategies · ${activeCount} active`
              : "Research-backed templates · import with one click"}
          </p>
        </div>
        <Link href="/strategies/new">
          <Button size="sm">
            <Plus size={15} /> New Strategy
          </Button>
        </Link>
      </div>

      {/* View tabs */}
      <div className="flex gap-0.5 mb-4 border-b border-border">
        {([["mine", "My Strategies"], ["library", "Browse Library"]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={cn(
              "px-4 py-2 text-[13px] font-medium transition-colors duration-[160ms] border-b-2 -mb-px",
              view === key
                ? "border-accent text-accent"
                : "border-transparent text-text-secondary hover:text-text-primary",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "library" ? (
        <StrategyLibraryPage embedded onImported={load} />
      ) : loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-surface border border-border rounded-md animate-pulse" />
          ))}
        </div>
      ) : !rows.length ? (
        <Card padding="none">
          <div className="flex flex-col items-center py-20 text-center">
            <div className="w-14 h-14 rounded-lg bg-surface-2 border border-border flex items-center justify-center mb-4">
              <GitBranch size={24} className="text-text-muted" />
            </div>
            <div className="text-[15px] font-semibold text-text-primary">No strategies yet</div>
            <div className="text-[13px] text-text-muted mt-1.5 mb-5">Create your first automated trading strategy.</div>
            <Link href="/strategies/new">
              <Button size="sm"><Plus size={14} /> Create Strategy</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card padding="none">
          {/* Header */}
          <div
            className="grid items-center px-[18px] border-b border-border sticky top-0 bg-surface z-10"
            style={{ display: "grid", gridTemplateColumns: COL, gap: 12, padding: "10px 18px" }}
          >
            {["Name", "Symbol", "Timeframe", "Action", "Indicators", "Status", ""].map((h, i) => (
              <span
                key={i}
                className="text-[11px] font-semibold text-text-muted uppercase"
                style={{ letterSpacing: "0.06em", textAlign: i >= 2 && i <= 4 ? "center" : "left" }}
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
              />
            )
          )}
        </Card>
      )}

      {improvementTarget && (
        <ImprovementSidebar
          strategy={improvementTarget}
          onClose={() => setImprovementTarget(null)}
        />
      )}

      {backtestTarget && (
        <BacktestModal
          strategy={backtestTarget}
          onClose={() => setBacktestTarget(null)}
        />
      )}

      {allocateTarget && (
        <AllocateModal
          strategy={allocateTarget}
          onConfirm={(amount) => goLive(allocateTarget, amount)}
          onClose={() => setAllocateTarget(null)}
        />
      )}
    </div>
  );
}
