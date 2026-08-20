"use client";
import { useEffect, useRef, useState } from "react";
import { subscribeDepth, cumulative, binanceSymbol, type Book, type Trade } from "@/lib/depth";
import { api, type PaperOpenOrder } from "@/lib/api";
import { cn } from "@/lib/utils";

const ROWS = 12;
// A book that has not ticked for this long is shown as stale rather than live. Binance's
// depth stream sends every 100ms, so seconds of silence means something is wrong.
const STALE_AFTER_MS = 4_000;

/**
 * Depth ladder + trade tape, with your own resting paper orders marked on it.
 *
 * Two sources, deliberately: the market depth is real (Binance, crypto only) because a paper
 * book of one user's handful of orders tells you nothing about liquidity — but the orders that
 * matter to *you* are the ones this platform is holding, so they are drawn on the ladder and,
 * for symbols with no exchange feed, they are the ladder.
 */
export function OrderBook({
  symbol,
  onPickPrice,
  refreshKey = 0,
}: {
  symbol: string;
  onPickPrice?: (price: number) => void;
  /** Bumped by the page after an order is placed, so your orders appear without a poll wait. */
  refreshKey?: number;
}) {
  const [book,   setBook]   = useState<Book>({ bids: [], asks: [] });
  const [trades, setTrades] = useState<Trade[]>([]);
  const [live,   setLive]   = useState(false);
  const [mine,   setMine]   = useState<PaperOpenOrder[]>([]);
  const [stale,  setStale]  = useState(false);
  const lastFrame = useRef(0);
  // The tape arrives one trade at a time and can burst — buffering in a ref and flushing on a
  // timer keeps a busy market from queueing hundreds of renders a second.
  const buffer = useRef<Trade[]>([]);

  // Your resting orders on this symbol, from the paper engine. Polled rather than pushed:
  // they only change when you place or cancel one.
  useEffect(() => {
    let alive = true;
    const load = () => api.paperOpenOrders()
      .then(o => { if (alive) setMine(o.filter(x => x.symbol === symbol)); })
      .catch(() => { /* the market side of the book still works */ });
    load();
    const t = setInterval(load, 5_000);
    return () => { alive = false; clearInterval(t); };
  }, [symbol, refreshKey]);

  useEffect(() => {
    setBook({ bids: [], asks: [] });
    setTrades([]);
    buffer.current = [];
    lastFrame.current = 0;
    setStale(false);
    const seen = () => { lastFrame.current = Date.now(); };
    const stop = subscribeDepth(
      symbol,
      b => { seen(); setBook(b); },
      t => { seen(); buffer.current.unshift(t); },
      ok => { setLive(ok); if (!ok) lastFrame.current = 0; },
    );
    const watchdog = setInterval(() => {
      setStale(Boolean(lastFrame.current) && Date.now() - lastFrame.current > STALE_AFTER_MS);
    }, 1_000);
    const flush = setInterval(() => {
      if (!buffer.current.length) return;
      // Take the batch out of the ref BEFORE handing it to setState. A state updater runs
      // later, so one that reads buffer.current sees the array this line already emptied —
      // which is why the tape stayed on "Waiting for trades…" forever.
      const batch = buffer.current;
      buffer.current = [];
      setTrades(prev => [...batch, ...prev].slice(0, 30));
    }, 400);
    return () => { stop(); clearInterval(flush); clearInterval(watchdog); };
  }, [symbol]);

  if (!binanceSymbol(symbol)) {
    const buys  = mine.filter(o => o.side === "BUY").sort((a, b) => (b.limit_price ?? 0) - (a.limit_price ?? 0));
    const sells = mine.filter(o => o.side === "SELL").sort((a, b) => (a.limit_price ?? 0) - (b.limit_price ?? 0));
    const own = (o: PaperOpenOrder, side: "bid" | "ask") => (
      <button
        key={o.id}
        onClick={() => o.limit_price != null && onPickPrice?.(o.limit_price)}
        className="w-full grid grid-cols-3 gap-2 px-3 py-[3px] text-xs font-mono hover:bg-surface/80"
      >
        <span className={cn("text-left", side === "bid" ? "text-bull" : "text-bear")}>
          <span aria-hidden="true" className="mr-1">{side === "bid" ? "▲" : "▼"}</span>
          <span className="sr-only">{side === "bid" ? "bid" : "ask"} </span>
          {o.limit_price?.toLocaleString()}
        </span>
        <span className="text-right text-text-primary">{o.qty}</span>
        <span className="text-right text-text-secondary">{o.leverage}x</span>
      </button>
    );

    return (
      <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border">
          <span className="text-sm font-semibold text-text-primary">Your orders</span>
          <span className="text-[11px] text-text-muted">{symbol}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 px-3 py-1 text-[11px] text-text-secondary border-b border-border">
          <span>Price</span><span className="text-right">Qty</span><span className="text-right">Leverage</span>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {sells.map(o => own(o, "ask"))}
          {(sells.length > 0 || buys.length > 0) && (
            <div className="px-3 py-1.5 border-y border-border bg-surface/60 text-[11px] text-text-secondary">
              your resting orders
            </div>
          )}
          {buys.map(o => own(o, "bid"))}
          {!mine.length && (
            <p className="px-3 py-4 text-xs text-text-secondary leading-relaxed">
              No resting orders on {symbol}. Place a limit order and it shows here.
              <span className="mt-2 block text-text-muted">
                Exchange depth is crypto-only (it streams from Binance), so for this symbol the
                book shows what this platform is holding for you rather than the wider market.
              </span>
            </p>
          )}
        </div>
      </div>
    );
  }

  const asks = book.asks.slice(0, ROWS).reverse();   // best ask nearest the middle
  const bids = book.bids.slice(0, ROWS);
  const askTotals = cumulative(book.asks.slice(0, ROWS)).reverse();
  const bidTotals = cumulative(bids);
  const maxTotal = Math.max(askTotals[0] ?? 0, bidTotals[bidTotals.length - 1] ?? 0, 1);
  const spread = book.asks[0] && book.bids[0] ? book.asks[0].price - book.bids[0].price : null;
  const last = trades[0];

  /** Your resting quantity at (or within half a tick of) a ladder price. */
  const myQtyAt = (price: number) => mine.reduce((sum, o) => {
    const p = o.limit_price;
    return p != null && Math.abs(p - price) < 0.5 ? sum + o.qty : sum;
  }, 0);

  const row = (
    price: number, size: number, total: number, side: "bid" | "ask", key: number,
  ) => {
    const owned = myQtyAt(price);
    return (
    <button
      key={key}
      onClick={() => onPickPrice?.(price)}
      title={owned ? `You have ${owned} resting here` : "Use this price in the order ticket"}
      className="relative w-full grid grid-cols-3 gap-2 px-3 py-[3px] text-xs font-mono hover:bg-surface/80"
    >
      {/* Your own order at this price — the one row in the book you actually control. */}
      {owned > 0 && (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-accent" />
      )}
      {/* Depth bar: how much size sits between here and the top of the book. */}
      <span
        className={cn("absolute inset-y-0 right-0", side === "bid" ? "bg-bull/10" : "bg-bear/10")}
        style={{ width: `${(total / maxTotal) * 100}%` }}
      />
      {/* Colour alone fails the ~8% of men with red/green colour blindness, so the side is
          spelled out with a glyph too. */}
      <span className={cn("relative text-left", side === "bid" ? "text-bull" : "text-bear")}>
        <span aria-hidden="true" className="mr-1">{side === "bid" ? "▲" : "▼"}</span>
        <span className="sr-only">{side === "bid" ? "bid" : "ask"} </span>
        {price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </span>
      <span className="relative text-right text-text-primary">{size.toFixed(3)}</span>
      <span className="relative text-right text-text-secondary">
        {owned > 0 && <span className="mr-1 text-accent font-semibold">you {owned}</span>}
        {total.toFixed(2)}
      </span>
    </button>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <span className="text-sm font-semibold text-text-primary">Order Book</span>
        {/* Three states, not two: connected-and-ticking, connected-but-silent, and not
            connected. A frozen book that still says "live" is the dangerous one. */}
        <span className={cn("text-[11px] font-medium",
          stale ? "text-warning" : live ? "text-bull" : "text-text-muted")}>
          {stale ? "⏸ stale — no updates" : live ? "● live" : "connecting…"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 px-3 py-1 text-[11px] text-text-secondary border-b border-border">
        <span>Price</span><span className="text-right">Size</span><span className="text-right">Total</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {asks.map((l, i) => row(l.price, l.size, askTotals[i], "ask", i))}

        <div className="flex items-baseline justify-between px-3 py-2 border-y border-border bg-surface/60">
          <span className={cn("text-base font-mono font-bold",
            last?.buyerMaker ? "text-bear" : "text-bull")}>
            {last && <span aria-hidden="true" className="mr-1">{last.buyerMaker ? "↓" : "↑"}</span>}
            {last ? last.price.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}
          </span>
          {spread !== null && (
            <span className="text-[11px] text-text-secondary font-mono">
              spread {spread.toFixed(2)}
            </span>
          )}
        </div>

        {bids.map((l, i) => row(l.price, l.size, bidTotals[i], "bid", i))}
      </div>

      <div className="border-t border-border">
        <div className="px-3 py-2 text-sm font-semibold text-text-primary">Recent Trades</div>
        <div className="grid grid-cols-3 gap-2 px-3 py-1 text-[11px] text-text-secondary border-b border-border">
          <span>Price</span><span className="text-right">Size</span><span className="text-right">Time</span>
        </div>
        <div className="max-h-40 overflow-y-auto">
          {trades.map((t, i) => (
            <div key={`${t.ts}-${i}`} className="grid grid-cols-3 gap-2 px-3 py-[3px] text-xs font-mono">
              {/* buyerMaker means the buyer was resting, so the aggressor sold — a down-tick. */}
              <span className={t.buyerMaker ? "text-bear" : "text-bull"}>
                <span aria-hidden="true" className="mr-1">{t.buyerMaker ? "↓" : "↑"}</span>
                <span className="sr-only">{t.buyerMaker ? "sell" : "buy"} </span>
                {t.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </span>
              <span className="text-right text-text-primary">{t.size.toFixed(3)}</span>
              <span className="text-right text-text-secondary">
                {new Date(t.ts).toLocaleTimeString([], { hour12: false })}
              </span>
            </div>
          ))}
          {!trades.length && (
            <p className="px-3 py-3 text-xs text-text-secondary">Waiting for trades…</p>
          )}
        </div>
      </div>
    </div>
  );
}
