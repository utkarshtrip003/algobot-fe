/** Live order book and trade tape, straight from Binance's public streams.
 *
 *  No backend hop and no API key: the exchange serves these anonymously with CORS open, so
 *  proxying them through our own API would only add latency and a server to keep running.
 *
 *  The `@depth20` stream sends a full top-20 snapshot every 100ms, so there is no diff-book
 *  to maintain — no sequence numbers, no resync-on-gap, no drift. `@depth` (the diff stream)
 *  would be lighter on bandwidth and far heavier on code; this is a display, so snapshots win.
 *
 *  Only crypto has a feed here. NSE depth would need a broker session (Zerodha gives 5 levels),
 *  so `binanceSymbol` returns null for anything else and the UI says so rather than sitting empty.
 */

export interface Level { price: number; size: number }
export interface Book { bids: Level[]; asks: Level[] }
export interface Trade { price: number; size: number; ts: number; buyerMaker: boolean }

/** "BTC-USD" → "btcusdt". Returns null for symbols Binance has no market for. */
export function binanceSymbol(symbol: string): string | null {
  if (!symbol.endsWith("-USD")) return null;
  return symbol.slice(0, -4).toLowerCase() + "usdt";
}

const toLevels = (raw: [string, string][]): Level[] =>
  raw.map(([p, q]) => ({ price: +p, size: +q })).filter(l => l.size > 0);

/**
 * Subscribes to both streams for one symbol. Returns an unsubscribe function.
 * Reconnects on drop with a fixed 3s delay — enough for a display, and it can't
 * stampede the exchange the way an immediate retry loop would.
 */
export function subscribeDepth(
  symbol: string,
  onBook: (b: Book) => void,
  onTrade: (t: Trade) => void,
  onStatus?: (live: boolean) => void,
): () => void {
  const pair = binanceSymbol(symbol);
  if (!pair) { onStatus?.(false); return () => {}; }

  let ws: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const connect = () => {
    if (closed) return;
    ws = new WebSocket(
      `wss://stream.binance.com:9443/stream?streams=${pair}@depth20@100ms/${pair}@trade`
    );
    ws.onopen  = () => onStatus?.(true);
    ws.onclose = () => {
      onStatus?.(false);
      if (!closed) retry = setTimeout(connect, 3_000);
    };
    ws.onerror = () => ws?.close();
    ws.onmessage = (ev) => {
      try {
        const { stream, data } = JSON.parse(ev.data);
        // An open socket is not the same as a moving market: exchanges keep connections up
        // through outages. The caller times the gap between frames to tell the difference.
        onStatus?.(true);
        if (stream.endsWith("@trade")) {
          onTrade({ price: +data.p, size: +data.q, ts: data.T, buyerMaker: data.m });
        } else {
          onBook({ bids: toLevels(data.bids), asks: toLevels(data.asks) });
        }
      } catch { /* a malformed frame must not kill the stream */ }
    };
  };
  connect();

  return () => {
    closed = true;
    if (retry) clearTimeout(retry);
    ws?.close();
  };
}

/** Running totals down each side — the depth bars in the ladder are drawn from these. */
export function cumulative(levels: Level[]): number[] {
  let sum = 0;
  return levels.map(l => (sum += l.size));
}
