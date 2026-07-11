"use client";
import { useEffect, useState } from "react";
import { api, type AlertRecord } from "@/lib/api";
import { useAlertsStore } from "@/store/alerts";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CheckCheck, BellOff, Trash2, Check } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

type Filter = "all" | "unread" | "buy" | "sell";

const TABS: { value: Filter; label: string }[] = [
  { value: "all",    label: "All" },
  { value: "unread", label: "Unread" },
  { value: "buy",    label: "Buy" },
  { value: "sell",   label: "Sell" },
];

export default function AlertsPage() {
  const [historical, setHistorical] = useState<AlertRecord[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const { alerts: live, markAllRead, remove } = useAlertsStore();
  const unread = useAlertsStore((s) => s.unread);

  useEffect(() => {
    markAllRead();
    api.listAlerts().then(setHistorical).catch(console.error);
  }, []);

  async function handleDelete(id: string) {
    try {
      await api.deleteAlert(id);
      setHistorical((p) => p.filter((a) => a.id !== id));
      remove(id);
    } catch {
      toast.error("Failed to delete alert");
    }
  }

  const existingIds = new Set(historical.map((a) => a.id));
  const merged = [...live.filter((a) => !existingIds.has(a.id)), ...historical];

  const filtered = merged.filter((a) => {
    if (filter === "unread") return !a.order_placed;
    if (filter === "buy")    return a.action === "BUY";
    if (filter === "sell")   return a.action === "SELL";
    return true;
  });

  return (
    <div className="p-5 min-h-full" style={{ background: "var(--bg-base)" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Alerts</h1>
          <p className="text-[13px] text-text-muted mt-1">
            {unread} unread · {merged.length} total
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={markAllRead}>
            <CheckCheck size={14} /> Mark all read
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { setHistorical([]); }}>
            <Trash2 size={14} /> Clear all
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0.5 mb-4 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setFilter(t.value)}
            className={[
              "px-4 py-2 text-[13px] font-medium transition-colors duration-[160ms] border-b-2 -mb-px",
              filter === t.value
                ? "border-accent text-accent"
                : "border-transparent text-text-secondary hover:text-text-primary",
            ].join(" ")}
          >
            {t.label}
            {t.value === "unread" && unread > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-pill bg-bear text-white font-mono font-bold" style={{ fontSize: 10 }}>
                {unread}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Alert list */}
      {!filtered.length ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 rounded-lg bg-surface border border-border flex items-center justify-center mb-4">
            <BellOff size={24} className="text-text-muted" />
          </div>
          <div className="text-[15px] font-semibold text-text-primary">No {filter === "all" ? "" : filter + " "}alerts</div>
          <div className="text-[13px] text-text-muted mt-1.5 max-w-[280px]">
            Alerts appear here when your active strategies trigger on the live feed.
          </div>
          {filter === "all" && (
            <Link href="/strategies" className="mt-4 text-[13px] text-accent hover:text-accent-hover">
              Go to Strategies →
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((alert) => (
            <AlertRow key={alert.id} alert={alert} onDelete={() => handleDelete(alert.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function AlertRow({ alert, onDelete }: { alert: AlertRecord; onDelete: () => void }) {
  const [hover, setHover] = useState(false);

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="relative flex items-center gap-3.5 bg-surface border border-border rounded-md"
      style={{ padding: "13px 16px" }}
    >
      {/* Unread indicator */}
      {!alert.order_placed && (
        <span
          className="absolute left-0 rounded-full"
          style={{
            top: 12, bottom: 12, width: 2.5,
            background: alert.action === "BUY" ? "var(--bull)" : "var(--bear)",
          }}
        />
      )}

      <Badge tone={alert.action === "BUY" ? "buy" : "sell"}>{alert.action}</Badge>

      <span className="font-mono text-[14px] font-bold text-text-primary w-[110px] flex-shrink-0">
        {alert.symbol}
      </span>

      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium text-text-primary">{alert.strategy_name}</div>
        <div className="font-mono text-[11.5px] text-text-muted mt-0.5 truncate">
          {Object.entries(alert.snapshot || {})
            .filter(([k]) => k !== "price" || Object.keys(alert.snapshot).length === 1)
            .map(([k, v]) => `${k}: ${typeof v === "number" ? Number(v).toFixed(2) : v}`)
            .join(" · ")}
        </div>
      </div>

      {alert.order_placed && (
        <Badge tone="accent" size="sm">
          <Check size={10} /> Order placed
        </Badge>
      )}

      <span className="font-mono text-[11.5px] text-text-muted w-16 text-right flex-shrink-0">
        {new Date(alert.triggered_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
      </span>

      <button
        onClick={onDelete}
        title="Dismiss"
        className="w-6 h-6 flex items-center justify-center text-text-muted hover:text-bear transition-opacity"
        style={{ opacity: hover ? 1 : 0.35 }}
      >
        ×
      </button>

    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function QuickOrderPanel({ symbol, side }: { symbol: string; side: "BUY" | "SELL" }) {
  const [qty, setQty]       = useState(1);
  const [loading, setLoading] = useState(false);

  async function placeOrder() {
    setLoading(true);
    try {
      await api.zerodhaOrder({ symbol, side, qty });
      toast.success(`${side} order placed for ${qty} × ${symbol}`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="absolute right-4 top-16 bg-surface border border-border rounded-md p-4 z-20 w-56 shadow-sm">
      <p className="text-[12px] font-semibold text-text-primary mb-3">Quick Order — {symbol}</p>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[12px] text-text-muted">Qty</span>
        <input
          type="number" min={1} value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
          className="w-20 h-8 border border-border bg-surface-2 rounded-sm px-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 font-mono"
        />
      </div>
      <Button
        size="sm" full
        variant={side === "BUY" ? "bull" : "bear"}
        onClick={placeOrder}
        disabled={loading}
      >
        {loading ? "Placing…" : `Place ${side}`}
      </Button>
    </div>
  );
}
