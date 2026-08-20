"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  CandlestickChart, Eye, Layers, Receipt, PencilRuler, Compass, X,
} from "lucide-react";

/**
 * The one-time walkthrough of the trading terminal.
 *
 * A first-time visitor lands on a screen with a depth ladder, an order ticket, leverage and
 * two buttons that spend money if you don't know what they do. This explains each one in
 * plain English before they click. It shows once, remembers that, and can be replayed from
 * the "?" button in the chart toolbar — so it is never in the way of someone who knows.
 */

const SEEN_KEY = "algobot.terminalTour.v1";

/** Has this browser already been walked through? Written only when the tour is finished or skipped. */
export function tourSeen(): boolean {
  try { return localStorage.getItem(SEEN_KEY) === "done"; } catch { return true; }
}

function markSeen() {
  try { localStorage.setItem(SEEN_KEY, "done"); } catch { /* private mode — just show it again */ }
}

interface Step {
  icon: typeof Eye;
  title: string;
  body: string;
  /** The thing a beginner would otherwise learn the expensive way. */
  caution?: string;
}

const STEPS: Step[] = [
  {
    icon: CandlestickChart,
    title: "This is a paper trading terminal",
    body:
      "The chart, the order book and the ticket on the right all work like a real exchange — " +
      "but every order here is simulated. Nothing you click spends real money, so click things.",
  },
  {
    icon: CandlestickChart,
    title: "Patterns marks the shapes traders look for",
    body:
      "Turn it on and the chart labels textbook candlestick patterns — Hammer, Doji, Bullish " +
      "Engulfing, Morning Star and the rest. Hover any marker and it tells you what the shape " +
      "means and what would confirm or kill it.",
    caution: "It is free to toggle: the detection runs in your browser, on the bars already loaded.",
  },
  {
    icon: Compass,
    title: "…and reads where the market is leaning",
    body:
      "With Patterns on, a banner sums up the direction: price against its 20-bar average, " +
      "momentum over the last 10 bars, and the freshest pattern. Three votes, majority wins.",
    caution: "It describes what the chart is doing now. It is not a forecast.",
  },
  {
    icon: Eye,
    title: "AI Watch explains each new pattern as it prints",
    body:
      "Switch it on and Claude reads the chart the moment a new pattern lands on the newest " +
      "bar, then tells you what it sees, what would confirm it, and the price that would prove " +
      "it wrong. You get a banner and a toast.",
    caution:
      "Each read costs an AI call, so it only fires on a genuinely new pattern — never on a " +
      "timer — and stops after 20 reads in a session.",
  },
  {
    icon: Layers,
    title: "The order book shows who is waiting to trade",
    body:
      "Red rows above are sellers, green below are buyers, and the size bars show how much is " +
      "stacked at each price. Click any price to load it into the ticket as a limit order.",
    caution: "Live depth comes from Binance, so it fills in for crypto symbols only.",
  },
  {
    icon: Receipt,
    title: "The ticket places the order",
    body:
      "Pick a side, a size, and either Market (fills now) or Limit (waits for your price). " +
      "Add TP/SL to set a take-profit and stop-loss the moment you enter. The percentage " +
      "buttons size the order off your available margin.",
    caution:
      "Nothing is sent until you review it and hold the confirm button. Leverage multiplies "
      + "both directions. Selling closes a long — this simulator cannot go short.",
  },
  {
    icon: PencilRuler,
    title: "Everything you own is in the rail below",
    body:
      "Positions, resting limit orders, your stop-loss and take-profit levels, fills, and the " +
      "full order history. Close a position or cancel an order from there.",
    caution: "The drawing tools in the toolbar — horizontal line and trendline — are yours to mark up the chart.",
  },
];

export function TerminalTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);

  // Restart from the top each time it opens, so a replay isn't dropped mid-tour.
  useEffect(() => { if (open) setStep(0); }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setStep(s => Math.min(s + 1, STEPS.length - 1));
      if (e.key === "ArrowLeft")  setStep(s => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open) return null;

  const s = STEPS[step];
  const Icon = s.icon;
  const last = step === STEPS.length - 1;

  function finish() {
    markSeen();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trading terminal walkthrough"
      className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-border bg-surface shadow-2xl">
        <div className="flex items-start gap-3 p-5 pb-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Icon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-text-primary">{s.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{s.body}</p>
            {s.caution && (
              <p className="mt-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs leading-relaxed text-text-secondary">
                {s.caution}
              </p>
            )}
          </div>
          <button
            onClick={finish}
            aria-label="Skip walkthrough"
            className="shrink-0 rounded p-1 text-text-muted hover:text-text-primary"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border p-4">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={cn("h-1.5 rounded-full transition-all",
                  i === step ? "w-5 bg-accent" : "w-1.5 bg-border")}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="mr-1 text-xs text-text-muted">{step + 1} of {STEPS.length}</span>
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStep(s => s - 1)}>Back</Button>
            )}
            {last ? (
              <Button variant="primary" size="sm" onClick={finish}>Start trading</Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setStep(s => s + 1)}>Next</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
