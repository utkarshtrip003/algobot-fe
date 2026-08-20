"use client";
import { useCallback, useEffect, useState } from "react";
import { TradingChart } from "@/components/charts/TradingChart";
import { OrderBook } from "@/components/trade/OrderBook";
import { OrderTicket } from "@/components/trade/OrderTicket";
import { PositionsPanel } from "@/components/trade/PositionsPanel";
import { TerminalTour, tourSeen } from "@/components/trade/TerminalTour";
import { useSearchParams } from "next/navigation";
import { PanelRightClose, PanelRightOpen, HelpCircle } from "lucide-react";

export default function ChartPage() {
  const params = useSearchParams();
  const [symbol, setSymbol] = useState(params.get("symbol") || "^NSEI");
  const [price,  setPrice]  = useState<number | null>(null);
  // Carries a counter so clicking the same price twice still re-seeds the ticket.
  const [picked, setPicked] = useState<{ price: number; n: number } | null>(null);
  const [showTrade, setShowTrade] = useState(true);
  // Bumped after an order goes in, so the bottom panel reloads without polling faster.
  const [placed, setPlaced] = useState(0);
  // localStorage is client-only, so the tour opens from an effect rather than initial state —
  // reading it during render would mismatch the server-rendered HTML.
  const [tour, setTour] = useState(false);
  useEffect(() => { if (!tourSeen()) setTour(true); }, []);

  const onQuote = useCallback((q: { price: number }) => setPrice(q.price), []);

  return (
    <div className="h-screen flex flex-col relative">
      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0">
            <TradingChart
              defaultSymbol={symbol}
              onSymbolChange={(yf) => setSymbol(yf)}
              onQuote={onQuote}
            />
          </div>
          <div className="h-56 shrink-0">
            <PositionsPanel refreshKey={placed} />
          </div>
        </div>

        {showTrade && (
          <aside className="hidden lg:flex w-[520px] shrink-0 border-l border-border">
            <div className="w-1/2 border-r border-border min-h-0">
              <OrderBook symbol={symbol} onPickPrice={p => setPicked(prev => ({ price: p, n: (prev?.n ?? 0) + 1 }))} />
            </div>
            <div className="w-1/2 overflow-y-auto">
              <OrderTicket
                symbol={symbol}
                price={price}
                limitSeed={picked}
                onPlaced={() => setPlaced(n => n + 1)}
              />
            </div>
          </aside>
        )}

        <div className="hidden lg:flex flex-col border-l border-border">
          <button
            onClick={() => setTour(true)}
            title="How this terminal works"
            aria-label="How this terminal works"
            className="flex items-start pt-3 px-1 text-text-secondary hover:text-text-primary"
          >
            <HelpCircle size={16} />
          </button>
        </div>

        <button
          onClick={() => setShowTrade(v => !v)}
          title={showTrade ? "Hide trading panel" : "Show trading panel"}
          className="hidden lg:flex items-start pt-3 px-1 border-l border-border text-text-secondary hover:text-text-primary"
        >
          {showTrade ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
        </button>
      </div>

      <TerminalTour open={tour} onClose={() => setTour(false)} />
    </div>
  );
}
