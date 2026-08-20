"use client";
import { useCallback, useEffect, useState } from "react";
import { api, type PaperPosition, type PaperOrder, type PaperOpenOrder } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Tab = "Positions" | "Open Orders" | "Stop Orders" | "Fills" | "Order History";
const TABS: Tab[] = ["Positions", "Open Orders", "Stop Orders", "Fills", "Order History"];

/** The bottom rail of the terminal. Everything here is paper-trading state. */
export function PositionsPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const [tab,        setTab]        = useState<Tab>("Positions");
  const [positions,  setPositions]  = useState<PaperPosition[]>([]);
  const [orders,     setOrders]     = useState<PaperOrder[]>([]);
  const [openOrders, setOpenOrders] = useState<PaperOpenOrder[]>([]);

  const load = useCallback(async () => {
    const [p, o, oo] = await Promise.allSettled([
      api.paperPositions(), api.paperOrders(), api.paperOpenOrders(),
    ]);
    if (p.status  === "fulfilled") setPositions(p.value);
    if (o.status  === "fulfilled") setOrders(o.value);
    if (oo.status === "fulfilled") setOpenOrders(oo.value);
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);
  // Positions move with the market, so the panel refreshes itself rather than waiting for a click.
  useEffect(() => {
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  const close = async (symbol: string) => {
    try {
      const res = await api.paperClose(symbol);
      toast.success(res.message);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not close position");
    }
  };

  const cancel = async (id: string) => {
    try {
      const res = await api.paperCancel(id);
      toast.success(res.message);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not cancel order");
    }
  };

  // Stop Orders are the SL/TP levels riding on open positions — the paper broker holds them
  // per position rather than as separate orders, so they're derived here, not fetched.
  const stops = positions.filter(p => p.stop_loss_price || p.take_profit_price || p.trailing_stop_pct);
  const fills = orders.filter(o => o.status.toLowerCase() === "filled");

  const th = "px-3 py-1.5 text-left text-[11px] font-medium text-text-secondary";
  const td = "px-3 py-2 text-xs font-mono text-text-primary";
  const empty = (msg: string) => <p className="px-3 py-6 text-xs text-text-secondary">{msg}</p>;

  return (
    <div className="flex flex-col h-full min-h-0 border-t border-border">
      <div className="flex items-center gap-4 px-3 border-b border-border overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn("py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors",
              tab === t ? "border-accent text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary")}
          >{t}</button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        {tab === "Positions" && (positions.length ? (
          <table className="w-full">
            <thead><tr>
              {["Symbol", "Qty", "Avg", "LTP", "P&L", ""].map(h => <th key={h} className={th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {positions.map(p => (
                <tr key={p.symbol} className="border-t border-border">
                  <td className={td}>{p.symbol}</td>
                  <td className={td}>{p.qty}</td>
                  <td className={td}>{p.avg_price}</td>
                  <td className={td}>{p.ltp}</td>
                  <td className={cn(td, p.unrealized_pnl >= 0 ? "text-bull" : "text-bear")}>
                    {p.unrealized_pnl >= 0 ? "+" : ""}{p.unrealized_pnl}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => close(p.symbol)}
                      className="text-xs font-semibold text-bear hover:underline">Close</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : empty("No open positions."))}

        {tab === "Open Orders" && (openOrders.length ? (
          <table className="w-full">
            <thead><tr>
              {["Symbol", "Side", "Qty", "Limit", "Leverage", ""].map(h => <th key={h} className={th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {openOrders.map(o => (
                <tr key={o.id} className="border-t border-border">
                  <td className={td}>{o.symbol}</td>
                  <td className={cn(td, o.side === "BUY" ? "text-bull" : "text-bear")}>{o.side}</td>
                  <td className={td}>{o.qty}</td>
                  <td className={td}>{o.limit_price}</td>
                  <td className={td}>{o.leverage}x</td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => cancel(o.id)}
                      className="text-xs font-semibold text-bear hover:underline">Cancel</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : empty("No resting limit orders."))}

        {tab === "Stop Orders" && (stops.length ? (
          <table className="w-full">
            <thead><tr>
              {["Symbol", "Qty", "Stop loss", "Take profit", "Trailing"].map(h => <th key={h} className={th}>{h}</th>)}
            </tr></thead>
            <tbody>
              {stops.map(p => (
                <tr key={p.symbol} className="border-t border-border">
                  <td className={td}>{p.symbol}</td>
                  <td className={td}>{p.qty}</td>
                  <td className={cn(td, "text-bear")}>{p.stop_loss_price ?? "—"}</td>
                  <td className={cn(td, "text-bull")}>{p.take_profit_price ?? "—"}</td>
                  <td className={td}>{p.trailing_stop_pct ? `${p.trailing_stop_pct}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : empty("No stop loss or take profit set on any position."))}

        {(tab === "Fills" || tab === "Order History") && (() => {
          const rows = tab === "Fills" ? fills : orders;
          return rows.length ? (
            <table className="w-full">
              <thead><tr>
                {["Time", "Symbol", "Side", "Qty", "Price", "Status"].map(h => <th key={h} className={th}>{h}</th>)}
              </tr></thead>
              <tbody>
                {rows.map(o => (
                  <tr key={o.id} className="border-t border-border">
                    <td className={td}>{o.ts ? new Date(o.ts).toLocaleTimeString([], { hour12: false }) : "—"}</td>
                    <td className={td}>{o.symbol}</td>
                    <td className={cn(td, o.side === "BUY" ? "text-bull" : "text-bear")}>{o.side}</td>
                    <td className={td}>{o.qty}</td>
                    <td className={td}>{o.price ?? "—"}</td>
                    <td className={cn(td, "text-text-secondary")}>{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : empty(tab === "Fills" ? "Nothing filled yet." : "No orders yet.");
        })()}
      </div>
    </div>
  );
}
