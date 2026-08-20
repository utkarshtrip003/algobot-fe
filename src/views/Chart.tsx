"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { TradingChart } from "@/components/charts/TradingChart";
import { OrderBook } from "@/components/trade/OrderBook";
import { OrderTicket } from "@/components/trade/OrderTicket";
import { PositionsPanel } from "@/components/trade/PositionsPanel";
import { TerminalTour, tourSeen } from "@/components/trade/TerminalTour";
import { usePanelSize } from "@/lib/usePanelSize";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  PanelRightClose, PanelRightOpen, PanelBottomClose, PanelBottomOpen,
  HelpCircle, Maximize2, Minimize2,
} from "lucide-react";

/**
 * The trading terminal: chart, depth, ticket and positions in one screen.
 *
 * Sizing rule for the whole page: `h-full` inside the app layout, never `h-screen`. The layout
 * already spends part of the viewport on the header, so 100vh here overflowed and left a dead
 * band of scroll under the terminal.
 *
 * Every pane is resizable and each preference is remembered, because how much room the chart
 * deserves versus the book is a matter of what you are doing that day, not something a default
 * can settle.
 */
export default function ChartPage() {
  const params = useSearchParams();
  const [symbol, setSymbol] = useState(params?.get("symbol") || "^NSEI");
  const [price,  setPrice]  = useState<number | null>(null);
  const [picked, setPicked] = useState<{ price: number; n: number } | null>(null);
  const [showTrade, setShowTrade] = useState(true);
  const [showRail,  setShowRail]  = useState(true);
  const [full,      setFull]      = useState(false);
  const [placed,    setPlaced]    = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const trade = usePanelSize("algobot.panel.trade",  520, { min: 340, max: 900, axis: "x", invert: true });
  const rail  = usePanelSize("algobot.panel.rail",   224, { min: 120, max: 560, axis: "y", invert: true });

  const [tour, setTour] = useState(false);
  useEffect(() => { if (!tourSeen()) setTour(true); }, []);

  const onQuote = useCallback((q: { price: number }) => setPrice(q.price), []);

  /** Native fullscreen: the browser hides its own chrome and the app's sidebar with it. */
  const toggleFull = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => setFull(f => !f));   // fall back to in-page focus mode
  }, []);

  // Esc leaves fullscreen on its own, so mirror the browser's state rather than tracking ours.
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const handle = "group relative flex items-center justify-center bg-transparent hover:bg-accent/30 transition-colors";

  return (
    <div ref={rootRef} className="h-full min-h-0 flex flex-col relative bg-background">
      <div className="flex-1 min-h-0 flex">
        {/* Chart + positions rail */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0">
            <TradingChart
              defaultSymbol={symbol}
              onSymbolChange={(yf) => setSymbol(yf)}
              onQuote={onQuote}
            />
          </div>

          {showRail && (
            <>
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize positions panel"
                tabIndex={0}
                {...rail.handleProps}
                className={cn(handle, "h-1.5 cursor-row-resize shrink-0")}
              >
                <span className="h-0.5 w-8 rounded-full bg-border group-hover:bg-accent" />
              </div>
              <div style={{ height: rail.size }} className="shrink-0 min-h-0">
                <PositionsPanel refreshKey={placed} />
              </div>
            </>
          )}
        </div>

        {/* Trading panel */}
        {showTrade && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize trading panel"
              tabIndex={0}
              {...trade.handleProps}
              className={cn(handle, "w-1.5 cursor-col-resize shrink-0 hidden lg:flex")}
            >
              <span className="w-0.5 h-8 rounded-full bg-border group-hover:bg-accent" />
            </div>

            <aside
              style={{ width: trade.size }}
              className="hidden lg:flex shrink-0 border-l border-border min-h-0"
            >
              <div className="w-[46%] border-r border-border min-h-0 h-full overflow-hidden">
                <OrderBook
                  symbol={symbol}
                  refreshKey={placed}
                  onPickPrice={p => setPicked(prev => ({ price: p, n: (prev?.n ?? 0) + 1 }))}
                />
              </div>
              <div className="flex-1 min-w-0 h-full overflow-y-auto">
                <OrderTicket
                  symbol={symbol}
                  price={price}
                  limitSeed={picked}
                  onPlaced={() => setPlaced(n => n + 1)}
                />
              </div>
            </aside>
          </>
        )}

        {/* Panel controls */}
        <div className="hidden lg:flex flex-col gap-1 border-l border-border px-1 pt-3">
          <button
            onClick={toggleFull}
            title={full ? "Exit full screen (Esc)" : "Full screen chart"}
            aria-label={full ? "Exit full screen" : "Full screen chart"}
            className="p-1 text-text-secondary hover:text-text-primary"
          >
            {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            onClick={() => setShowTrade(v => !v)}
            title={showTrade ? "Hide trading panel" : "Show trading panel"}
            aria-label={showTrade ? "Hide trading panel" : "Show trading panel"}
            className="p-1 text-text-secondary hover:text-text-primary"
          >
            {showTrade ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
          </button>
          <button
            onClick={() => setShowRail(v => !v)}
            title={showRail ? "Hide positions panel" : "Show positions panel"}
            aria-label={showRail ? "Hide positions panel" : "Show positions panel"}
            className="p-1 text-text-secondary hover:text-text-primary"
          >
            {showRail ? <PanelBottomClose size={16} /> : <PanelBottomOpen size={16} />}
          </button>
          <button
            onClick={() => setTour(true)}
            title="How this terminal works"
            aria-label="How this terminal works"
            className="p-1 text-text-secondary hover:text-text-primary"
          >
            <HelpCircle size={16} />
          </button>
        </div>
      </div>

      <TerminalTour open={tour} onClose={() => setTour(false)} />
    </div>
  );
}
