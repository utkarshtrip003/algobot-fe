"use client";
import { useEffect, useRef, useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { api, type SymbolHit } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Typeahead for picking a tradeable symbol. Free text was letting people type symbols the
 *  data provider doesn't serve (silently producing empty backtests) — and pair a crypto
 *  symbol with an NSE exchange. */
export function SymbolSearch({
  value, market, onSelect,
}: {
  value: string;
  market: "crypto" | "stocks";
  onSelect: (symbol: string, exchange: string | null) => void;
}) {
  const [query, setQuery]   = useState(value);
  const [hits, setHits]     = useState<SymbolHit[]>([]);
  const [open, setOpen]     = useState(false);
  const [loading, setLoad]  = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Keep in sync when the parent swaps market or loads an existing strategy.
  useEffect(() => { setQuery(value); }, [value]);

  useEffect(() => {
    if (!open) return;
    setLoad(true);
    // Debounced: the stocks path hits Finnhub, so don't fire per keystroke.
    const t = setTimeout(() => {
      api.searchSymbols(query, market)
        .then(setHits)
        .catch(() => setHits([]))
        .finally(() => setLoad(false));
    }, 220);
    return () => clearTimeout(t);
  }, [query, market, open]);

  // Click-away closes the list.
  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, []);

  function pick(h: SymbolHit) {
    setQuery(h.symbol);
    onSelect(h.symbol, h.exchange);
    setOpen(false);
  }

  return (
    <div ref={boxRef} className="relative">
      <label className="block text-[12px] font-medium text-text-secondary mb-1.5">Symbol</label>
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={market === "crypto" ? "Search coins — BTC, ETH, DOGE…" : "Search US stocks — Tesla, Apple, NVDA…"}
          className="w-full h-10 pl-9 pr-8 rounded-md bg-surface-2 border border-border text-[13.5px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
        />
        {loading && open && (
          <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted animate-spin" />
        )}
      </div>

      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-[260px] overflow-y-auto rounded-md border border-border bg-elevated shadow-xl">
          {!hits.length ? (
            <div className="px-3 py-3 text-[12.5px] text-text-muted">
              {loading ? "Searching…" : query ? "No matches" : "Start typing to search"}
            </div>
          ) : (
            hits.map((h) => (
              <button
                key={h.symbol}
                type="button"
                onClick={() => pick(h)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-surface-2 transition-colors",
                  h.symbol === value && "bg-accent-soft",
                )}
              >
                <span className="font-mono text-[13px] font-semibold text-text-primary flex-shrink-0">{h.symbol}</span>
                <span className="text-[12px] text-text-muted truncate">{h.name}</span>
                {h.exchange && (
                  <span className="ml-auto text-[10px] font-bold text-text-muted flex-shrink-0">{h.exchange}</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
