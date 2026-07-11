import { useEffect, useState } from "react";
import { api, type ImprovementLogEntry, type ImprovementIndicator, type Strategy } from "@/lib/api";
import { X, Sparkles, RefreshCw, Bot } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// ── helpers ────────────────────────────────────────────────────────────────────

function indKey(ind: ImprovementIndicator) {
  return `${ind.indicator_type}|${ind.condition}|${ind.threshold ?? "null"}|${JSON.stringify(ind.params)}`;
}

function indLabel(ind: ImprovementIndicator) {
  const params = Object.entries(ind.params ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join(", ");
  const cond =
    ind.threshold !== null && ind.threshold !== undefined
      ? `${ind.condition} ${ind.threshold}`
      : ind.condition;
  return `${ind.indicator_type}${params ? `(${params})` : ""} ${cond}`;
}

type DiffKind = "added" | "removed" | "kept";
interface DiffEntry { ind: ImprovementIndicator; kind: DiffKind }

function diffIndicators(
  before: ImprovementIndicator[],
  after: ImprovementIndicator[]
): DiffEntry[] {
  const beforeKeys = new Set((before ?? []).map(indKey));
  const afterKeys  = new Set((after  ?? []).map(indKey));
  const result: DiffEntry[] = [];
  for (const ind of (after ?? []))
    result.push({ ind, kind: beforeKeys.has(indKey(ind)) ? "kept" : "added" });
  for (const ind of (before ?? []))
    if (!afterKeys.has(indKey(ind))) result.push({ ind, kind: "removed" });
  return result;
}

function DiffBadge({ kind }: { kind: DiffKind }) {
  if (kind === "added")
    return <span className="text-[10px] font-bold text-bull bg-bull-soft border border-bull-border rounded-pill px-1.5 py-0.5">+</span>;
  if (kind === "removed")
    return <span className="text-[10px] font-bold text-bear bg-bear-soft border border-bear-border rounded-pill px-1.5 py-0.5">−</span>;
  return <span className="text-[10px] font-bold text-text-muted bg-surface-2 border border-border rounded-pill px-1.5 py-0.5">·</span>;
}

function IndicatorRow({ entry }: { entry: DiffEntry }) {
  return (
    <div className={cn(
      "flex items-center gap-2 px-3 py-2 rounded-sm text-[12px]",
      entry.kind === "added"   && "bg-bull-soft/60",
      entry.kind === "removed" && "bg-bear-soft/60 opacity-70",
      entry.kind === "kept"    && "bg-surface-2/40",
    )}>
      <DiffBadge kind={entry.kind} />
      <span className={cn(
        "font-mono flex-1 leading-snug",
        entry.kind === "removed" ? "text-text-muted line-through" : "text-text-primary",
      )}>
        {indLabel(entry.ind)}
      </span>
    </div>
  );
}

function LogEntry({ entry, index }: { entry: ImprovementLogEntry & { _local?: boolean }; index: number }) {
  const [expanded, setExpanded] = useState(index === 0);
  const diff    = diffIndicators(entry.before_indicators, entry.after_indicators);
  const added   = diff.filter(d => d.kind === "added").length;
  const removed = diff.filter(d => d.kind === "removed").length;
  const kept    = diff.filter(d => d.kind === "kept").length;

  const ts      = new Date(entry.improved_at);
  const dateStr = ts.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  const timeStr = ts.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="border border-border rounded-md overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-start gap-3 p-3 text-left hover:bg-surface-2 transition-colors"
      >
        <div className="w-8 h-8 rounded-sm bg-accent-soft flex items-center justify-center flex-shrink-0 mt-0.5">
          <Bot size={14} className="text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-mono text-[11px] text-text-muted">{dateStr} · {timeStr}</span>
            {index === 0 && <Badge tone="live" dot size="sm">Latest</Badge>}
            {entry._local && <Badge tone="warning" size="sm">Session only</Badge>}
          </div>
          <p className="text-[12.5px] text-text-primary leading-snug">
            {entry.reasoning || "AI rewrote the indicator set."}
          </p>
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {added   > 0 && <span className="text-[11px] font-semibold text-bull   bg-bull-soft  border border-bull-border  rounded-pill px-2 py-0.5">+{added} added</span>}
            {removed > 0 && <span className="text-[11px] font-semibold text-bear   bg-bear-soft  border border-bear-border  rounded-pill px-2 py-0.5">−{removed} removed</span>}
            {kept    > 0 && <span className="text-[11px] font-semibold text-text-muted bg-surface-2 border border-border rounded-pill px-2 py-0.5">{kept} kept</span>}
            {added === 0 && removed === 0 && <span className="text-[11px] text-text-muted">No indicator changes this run</span>}
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border-faint px-3 pb-3 pt-2 flex flex-col gap-1">
          {diff.length === 0
            ? <p className="text-[12px] text-text-muted px-1 py-2">Indicators unchanged this run.</p>
            : diff.map((d, i) => <IndicatorRow key={i} entry={d} />)
          }
        </div>
      )}
    </div>
  );
}

// ── local storage key ─────────────────────────────────────────────────────────

function localKey(strategyId: string) {
  return `hermes_local_log_${strategyId}`;
}

function loadLocal(strategyId: string): (ImprovementLogEntry & { _local: true })[] {
  try {
    return JSON.parse(localStorage.getItem(localKey(strategyId)) ?? "[]");
  } catch { return []; }
}

// ── Sidebar ───────────────────────────────────────────────────────────────────

interface Props { strategy: Strategy; onClose: () => void }

interface OptimizeResult {
  accepted: boolean;
  reasoning: string;
  message: string;
  baseline: { total_return_pct: number; win_rate: number; max_drawdown: number; total_trades: number };
  improved: { total_return_pct: number; win_rate: number; max_drawdown: number; total_trades: number };
}

function OptimizeResultCard({ result }: { result: OptimizeResult }) {
  const gain = result.improved.total_return_pct - result.baseline.total_return_pct;
  return (
    <div className={cn(
      "rounded-md border p-3 text-[11.5px] flex flex-col gap-2",
      result.accepted ? "border-bull-border bg-bull-soft/40" : "border-bear-border bg-bear-soft/30"
    )}>
      <div className="flex items-center gap-2 font-semibold">
        <span>{result.accepted ? "✅ Applied" : "❌ Rejected"}</span>
        {result.accepted && <span className="text-bull font-mono">+{gain.toFixed(1)}% return</span>}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {[
          { label: "Return", before: `${result.baseline.total_return_pct.toFixed(1)}%`, after: `${result.improved.total_return_pct.toFixed(1)}%`, better: result.improved.total_return_pct > result.baseline.total_return_pct },
          { label: "Win Rate", before: `${result.baseline.win_rate.toFixed(0)}%`, after: `${result.improved.win_rate.toFixed(0)}%`, better: result.improved.win_rate > result.baseline.win_rate },
          { label: "Max DD", before: `${result.baseline.max_drawdown.toFixed(1)}%`, after: `${result.improved.max_drawdown.toFixed(1)}%`, better: result.improved.max_drawdown < result.baseline.max_drawdown },
          { label: "Trades", before: String(result.baseline.total_trades), after: String(result.improved.total_trades), better: true },
        ].map(({ label, before, after, better }) => (
          <div key={label} className="bg-surface/60 rounded px-2 py-1.5">
            <div className="text-[10px] text-text-muted uppercase tracking-wide">{label}</div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-text-muted line-through font-mono">{before}</span>
              <span className="text-text-muted">→</span>
              <span className={cn("font-mono font-semibold", better ? "text-bull" : "text-bear")}>{after}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="text-text-secondary italic">{result.reasoning}</p>
    </div>
  );
}

export function ImprovementSidebar({ strategy, onClose }: Props) {
  const [dbLog,        setDbLog]        = useState<ImprovementLogEntry[]>([]);
  const [localLog,     setLocalLog]     = useState<(ImprovementLogEntry & { _local: true })[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [optimizing,   setOptimizing]   = useState(false);
  const [optResult,    setOptResult]    = useState<OptimizeResult | null>(null);
  const [instructions, setInstructions] = useState("");
  const [autoImprove,  setAutoImprove]  = useState(!!strategy.auto_improve);
  const [savingAuto,   setSavingAuto]   = useState(false);

  async function loadDb() {
    setLoading(true);
    try {
      setDbLog(await api.aiImprovements(strategy.id));
    } catch {
      // ignore — local log still shows
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLocalLog(loadLocal(strategy.id));
    loadDb();
  }, [strategy.id]);

  // Merge: DB rows take priority; fill in with local entries not already in DB
  const dbIds  = new Set(dbLog.map(e => e.id));
  const merged = [
    ...dbLog,
    ...localLog.filter(e => !dbIds.has(e.id)),
  ].sort((a, b) => new Date(b.improved_at).getTime() - new Date(a.improved_at).getTime());

  const totalAdded   = merged.reduce((s, e) => s + diffIndicators(e.before_indicators, e.after_indicators).filter(d => d.kind === "added").length, 0);
  const totalRemoved = merged.reduce((s, e) => s + diffIndicators(e.before_indicators, e.after_indicators).filter(d => d.kind === "removed").length, 0);

  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/20" onClick={onClose} />

      <div
        className="fixed top-0 right-0 h-full z-40 flex flex-col bg-surface border-l border-border"
        style={{ width: 400, boxShadow: "-4px 0 24px rgba(0,0,0,0.10)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-accent-soft flex items-center justify-center">
              <Sparkles size={16} className="text-accent" />
            </div>
            <div>
              <div className="text-[15px] font-bold text-text-primary">AI Optimize</div>
              <div className="text-[12px] text-text-muted truncate max-w-[220px]">{strategy.name}</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Stats */}
        {merged.length > 0 && (
          <div className="flex items-center border-b border-border flex-shrink-0 mt-3">
            {[
              { label: "Runs",     value: String(merged.length) },
              { label: "Added",    value: `+${totalAdded}`      },
              { label: "Removed",  value: `−${totalRemoved}`    },
            ].map(({ label, value }, i) => (
              <div key={i} className="flex-1 flex flex-col items-center py-3 border-r border-border last:border-r-0">
                <span className="text-[20px] font-bold font-mono text-text-primary">{value}</span>
                <span className="text-[10.5px] text-text-muted mt-0.5">{label}</span>
              </div>
            ))}
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2.5">
          {loading ? (
            <div className="flex flex-col gap-2 pt-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-24 bg-surface-2 border border-border rounded-md animate-pulse" />
              ))}
            </div>
          ) : !merged.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-lg bg-surface-2 border border-border flex items-center justify-center mb-4">
                <Bot size={24} className="text-text-muted" />
              </div>
              <p className="text-[14px] font-semibold text-text-primary">No optimizations yet</p>
              <p className="text-[12.5px] text-text-muted mt-1.5 max-w-[240px]">
                Hit "Optimize with AI" below. It backtests your strategy, asks AI for a better
                indicator set, re-tests it, and only applies the change if it beats the original.
              </p>
            </div>
          ) : (
            merged.map((entry, i) => (
              <LogEntry key={entry.id} entry={entry} index={i} />
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 px-4 py-4 border-t border-border bg-surface-2/40 flex flex-col gap-2">
          {optResult && <OptimizeResultCard result={optResult} />}

          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder='Optional: tell the AI what to aim for — e.g. "fewer trades, smaller drawdown" or "make it more aggressive"'
            rows={2}
            className="w-full bg-surface border border-border rounded-sm px-3 py-2 text-[12.5px] text-text-primary placeholder:text-text-muted resize-none focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent/50"
          />

          <Button
            full
            variant="primary"
            onClick={async () => {
              setOptimizing(true);
              setOptResult(null);
              try {
                const res = await api.aiOptimizeStrategy(strategy.id, 30, instructions);
                setOptResult(res);
                if (res.accepted) {
                  toast.success(res.message);
                  await loadDb();
                } else {
                  toast.info("Kept original — " + res.message);
                }
              } catch (e: any) {
                toast.error(e.message ?? "Optimization failed");
              } finally {
                setOptimizing(false);
              }
            }}
            disabled={optimizing}
          >
            {optimizing
              ? <><RefreshCw size={13} className="animate-spin" /> Backtesting & optimizing…</>
              : <><Sparkles size={13} /> Optimize once</>
            }
          </Button>

          {/* Keep improving: same optimizer, re-run every night on the day that just closed. */}
          <label className="flex items-start gap-2.5 px-3 py-2.5 rounded-sm bg-surface border border-border cursor-pointer">
            <input
              type="checkbox"
              checked={autoImprove}
              disabled={savingAuto}
              onChange={async (e) => {
                const on = e.target.checked;
                setAutoImprove(on);           // optimistic — reverted below if the save fails
                setSavingAuto(true);
                try {
                  await api.updateStrategy(strategy.id, { auto_improve: on });
                  toast.success(on
                    ? "Keeping this strategy improving — it'll be re-optimized nightly."
                    : "Daily improvement off.");
                } catch (err: any) {
                  setAutoImprove(!on);
                  toast.error(err.message ?? "Could not save");
                } finally {
                  setSavingAuto(false);
                }
              }}
              className="mt-0.5 accent-accent"
            />
            <span className="flex flex-col">
              <span className="text-[12.5px] font-medium text-text-primary">Keep improving daily</span>
              <span className="text-[11px] text-text-muted leading-snug">
                Re-runs this every night on the latest data until you switch it off. Doesn't use
                your optimization quota.
              </span>
            </span>
          </label>

          <p className="text-[11px] text-text-muted text-center">
            Changes are applied only if they beat your current version in a 30-day backtest.
            The AI also sees how your past trades actually went.
          </p>
        </div>
      </div>
    </>
  );
}
