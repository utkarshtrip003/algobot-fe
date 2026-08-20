"use client";
import { useCallback, useEffect, useState } from "react";
import { api, type PaperMargin } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { HoldToConfirm } from "./HoldToConfirm";

const LEVERAGES = [1, 2, 3, 5, 10, 20];
const PRESETS   = [10, 25, 50, 75, 100];

/** Paper order ticket: side, leverage, market/limit, size, and an optional TP/SL bracket. */
export function OrderTicket({
  symbol,
  price,
  limitSeed,
  onPlaced,
}: {
  symbol: string;
  /** Last traded price — used for the market-order estimate. */
  price: number | null;
  /** A price clicked in the order book; drops into the limit field. The counter makes a
   *  repeat click on the same price still count as a new pick. */
  limitSeed?: { price: number; n: number } | null;
  onPlaced?: () => void;
}) {
  const [side,     setSide]     = useState<"BUY" | "SELL">("BUY");
  const [type,     setType]     = useState<"MARKET" | "LIMIT">("MARKET");
  const [leverage, setLeverage] = useState(1);
  const [qty,      setQty]      = useState("");
  const [limit,    setLimit]    = useState("");
  const [bracket,  setBracket]  = useState(false);
  const [sl,       setSl]       = useState("");
  const [tp,       setTp]       = useState("");
  const [trail,    setTrail]    = useState("");
  const [margin,   setMargin]   = useState<PaperMargin | null>(null);
  const [held,     setHeld]     = useState(0);
  const [busy,     setBusy]     = useState(false);
  // Orders go through a review step: nothing is sent from the ticket itself.
  const [review,   setReview]   = useState(false);

  const loadMargin = useCallback(async () => {
    try { setMargin(await api.paperMargin()); } catch { /* panel still works without it */ }
    try {
      const positions = await api.paperPositions();
      setHeld(positions.find(p => p.symbol === symbol)?.qty ?? 0);
    } catch { setHeld(0); }
  }, [symbol]);
  useEffect(() => { loadMargin(); }, [loadMargin]);

  // Clicking the book switches to a limit order — that's the only reason to click a price.
  useEffect(() => {
    if (!limitSeed) return;
    setLimit(String(limitSeed.price));
    setType("LIMIT");
  }, [limitSeed]);

  const entry = type === "LIMIT" ? Number(limit) || 0 : price ?? 0;
  const qtyNum = Number(qty) || 0;
  const funds = entry * qtyNum / leverage;
  const available = margin?.available ?? 0;

  /** Buying, a preset is a share of available margin (leverage included). Selling, it is a
   *  share of what is actually held — sizing a sell off margin would suggest a short. */
  const applyPreset = (pct: number) => {
    if (side === "SELL") {
      setQty(held ? String(Math.max(1, Math.floor(held * pct / 100))) : "");
      return;
    }
    if (!entry) return;
    const affordable = (available * (pct / 100) * leverage) / entry;
    setQty(String(Math.max(1, Math.floor(affordable))));
  };

  /** Ticket → review. Validation lives here so the review screen only ever shows a real order. */
  const startReview = () => {
    if (qtyNum < 1) { toast.error("Enter a quantity"); return; }
    if (type === "LIMIT" && !Number(limit)) { toast.error("Enter a limit price"); return; }
    setReview(true);
  };

  const place = async () => {
    setBusy(true);
    try {
      const res = await api.paperManualOrder({
        symbol,
        side,
        qty: qtyNum,
        order_type: type,
        ...(type === "LIMIT" ? { limit_price: Number(limit) } : {}),
        leverage,
        ...(bracket && Number(sl) ? { stop_loss_pct: Number(sl) } : {}),
        ...(bracket && Number(tp) ? { take_profit_pct: Number(tp) } : {}),
        ...(bracket && Number(trail) ? { trailing_stop_pct: Number(trail) } : {}),
      });
      toast.success(res.message);
      setQty("");
      setReview(false);
      loadMargin();
      onPlaced?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Order rejected");
    } finally {
      setBusy(false);
    }
  };

  const field = "w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm font-mono text-text-primary focus:outline-none focus:border-accent";
  const money = (v: number) =>
    v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  if (review) {
    const buy = side === "BUY";
    const row = (k: string, v: string, tone?: string) => (
      <div className="flex justify-between gap-3 py-1 border-b border-border-faint last:border-0">
        <span className="text-text-secondary">{k}</span>
        <span className={cn("font-mono text-text-primary", tone)}>{v}</span>
      </div>
    );

    return (
      <div className="flex flex-col gap-3 p-3" role="group" aria-label="Confirm order">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Review order</h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Check it, then hold the button to send. Nothing is placed until you do.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface p-3 text-xs">
          {row("Action", `${buy ? "Buy / Long" : "Sell / Close long"} ${symbol}`,
               buy ? "text-bull" : "text-bear")}
          {row("Quantity", String(qtyNum))}
          {row("Order type", type === "LIMIT" ? `Limit at ${money(Number(limit))}` : "Market (fills now)")}
          {row("Est. price", entry ? money(entry) : "market")}
          {row("Position value", money(entry * qtyNum))}
          {leverage > 1 && row("Leverage", `${leverage}x`, "text-accent")}
          {row("Margin required", money(funds), funds > available ? "text-bear" : undefined)}
          {row("Margin after", money(Math.max(available - funds, 0)))}
          {bracket && Number(sl)    ? row("Stop loss",     `${sl}%`,    "text-bear") : null}
          {bracket && Number(tp)    ? row("Take profit",   `${tp}%`,    "text-bull") : null}
          {bracket && Number(trail) ? row("Trailing stop", `${trail}%`, "text-bear") : null}
        </div>

        {funds > available && (
          <p className="text-xs text-bear">
            This needs more margin than you have — the engine will refuse it.
          </p>
        )}

        {leverage > 1 && (
          <p className="text-xs text-text-secondary leading-relaxed">
            At {leverage}x, a {(100 / leverage).toFixed(1)}% move against you wipes out the
            margin on this position. Leverage multiplies losses exactly as it multiplies gains.
          </p>
        )}

        <HoldToConfirm
          label={busy ? "Placing…" : `Hold to ${buy ? "buy" : "sell"}`}
          disabled={busy}
          onConfirm={place}
          className={buy ? "bg-bull hover:bg-bull/90" : "bg-bear hover:bg-bear/90"}
        />

        <Button variant="ghost" size="sm" onClick={() => setReview(false)} className="w-full justify-center">
          Back to ticket
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      {/* Side */}
      <div className="grid grid-cols-2 gap-2">
        {(["BUY", "SELL"] as const).map(s => (
          <button
            key={s}
            onClick={() => setSide(s)}
            className={cn("py-2 rounded-lg text-sm font-semibold transition-colors",
              side === s
                ? s === "BUY" ? "bg-bull text-white" : "bg-bear text-white"
                : "bg-surface border border-border text-text-secondary hover:text-text-primary")}
          >{s === "BUY" ? "Buy | Long" : "Sell | Short"}</button>
        ))}
      </div>

      {/* Leverage */}
      <label className="flex items-center justify-between gap-2 bg-surface border border-border rounded-lg px-3 py-2">
        <span className="text-sm font-semibold text-text-primary" id="lev-label">Leverage</span>
        <select
          value={leverage}
          aria-labelledby="lev-label"
          onChange={e => setLeverage(Number(e.target.value))}
          className="bg-transparent text-accent text-sm font-semibold focus:outline-none"
        >
          {LEVERAGES.map(l => <option key={l} value={l}>{l}x</option>)}
        </select>
      </label>

      {/* Order type */}
      <div className="flex items-center gap-4 border-b border-border">
        {(["LIMIT", "MARKET"] as const).map(t => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={cn("pb-1.5 text-sm font-semibold border-b-2 -mb-px transition-colors",
              type === t ? "border-accent text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary")}
          >{t === "LIMIT" ? "Limit" : "Market"}</button>
        ))}
      </div>

      {type === "LIMIT" && (
        <div>
          <span className="text-xs text-text-secondary">Limit price</span>
          <input
            className={cn(field, "mt-1")}
            aria-label="Limit price"
            inputMode="decimal"
            value={limit}
            onChange={e => setLimit(e.target.value)}
            placeholder={price ? String(price) : "0.00"}
          />
        </div>
      )}

      {/* Quantity */}
      <div>
        <span className="text-xs text-text-secondary">Quantity</span>
        <input
          className={cn(field, "mt-1")}
          aria-label="Quantity"
          inputMode="numeric"
          value={qty}
          onChange={e => setQty(e.target.value.replace(/[^0-9]/g, ""))}
          placeholder="0"
        />
        <div className="grid grid-cols-5 gap-1 mt-1">
          {PRESETS.map(p => (
            <button
              key={p}
              onClick={() => applyPreset(p)}
              className="py-1 rounded text-[11px] font-semibold text-text-secondary bg-surface border border-border hover:text-text-primary"
            >{p}%</button>
          ))}
        </div>
      </div>

      {/* Bracket */}
      <div>
        <button
          onClick={() => setBracket(b => !b)}
          className="flex items-center justify-between w-full text-sm font-semibold text-text-primary"
        >
          <span>Bracket order</span>
          <span className="text-accent text-xs">{bracket ? "− Remove" : "+ Add TP/SL"}</span>
        </button>
        {bracket && (
          <div className="grid grid-cols-2 gap-2 mt-2">
            <label className="text-xs text-text-secondary">
              Stop loss %
              <input className={cn(field, "mt-1")} inputMode="decimal" value={sl}
                onChange={e => setSl(e.target.value)} placeholder="2" />
            </label>
            <label className="text-xs text-text-secondary">
              Take profit %
              <input className={cn(field, "mt-1")} inputMode="decimal" value={tp}
                onChange={e => setTp(e.target.value)} placeholder="4" />
            </label>
            <label className="text-xs text-text-secondary col-span-2">
              Trailing stop %
              <input className={cn(field, "mt-1")} inputMode="decimal" value={trail}
                onChange={e => setTrail(e.target.value)} placeholder="off"
                aria-label="Trailing stop percent" />
              <span className="mt-1 block text-[11px] text-text-muted leading-relaxed">
                Follows the price up and closes the trade if it gives back this much of its best level.
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Funds */}
      <div className="text-sm space-y-1">
        <div className="flex justify-between">
          <span className="text-text-secondary">Funds req.</span>
          <span className={cn("font-mono", funds > available ? "text-bear" : "text-text-primary")}>
            {funds.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Available margin</span>
          <span className="font-mono text-text-primary">
            {available.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <Button
        variant="primary"
        disabled={busy}
        onClick={startReview}
        className={cn("w-full justify-center py-2.5",
          side === "BUY" ? "!bg-bull hover:!bg-bull/90" : "!bg-bear hover:!bg-bear/90")}
      >
        {side === "BUY" ? "Review buy" : "Review sell"}
      </Button>

      {side === "SELL" && (
        <p className="text-[11px] text-text-secondary leading-relaxed">
          Sell closes an existing long — paper trading cannot open a short position.
          {" "}Holding <span className="font-mono text-text-primary">{held}</span> {symbol}.
        </p>
      )}

      <p className="text-[11px] text-text-muted leading-relaxed">
        Paper trading — simulated fills at last price, no real money. Limit orders rest until
        the market reaches them.
      </p>
    </div>
  );
}
