import { useEffect, useState } from "react";
import { api, type Strategy } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { X, Wallet, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const inr = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const QUICK = [50_000, 100_000, 250_000, 500_000];

export function AllocateModal({
  strategy, onConfirm, onClose,
}: {
  strategy: Strategy;
  onConfirm: (amount: number, risk: { trailing_stop_pct: number | null; max_daily_loss_pct: number | null }) => Promise<void>;
  onClose: () => void;
}) {
  const [available, setAvailable] = useState<number | null>(null);
  const [amount, setAmount] = useState(String(strategy.paper_capital ?? 100000));
  const [busy, setBusy] = useState(false);
  const [trail, setTrail] = useState(strategy.trailing_stop_pct?.toString() ?? "");
  const [dayCap, setDayCap] = useState(strategy.max_daily_loss_pct?.toString() ?? "");

  useEffect(() => {
    api.paperPortfolio()
      .then((p) => setAvailable(p.summary.wallet_available_inr))
      .catch(() => setAvailable(1_000_000));
  }, []);

  const parsed = Number(amount.replace(/[,\s]/g, ""));
  const valid = Number.isFinite(parsed) && parsed > 0 && (available === null || parsed <= available);

  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/25" onClick={onClose} />
      <div
        className="fixed top-1/2 left-1/2 z-40 w-[92vw] max-w-[400px] bg-surface border border-border rounded-lg overflow-hidden"
        style={{ transform: "translate(-50%, -50%)", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-text-primary">Go live (paper)</div>
            <div className="text-[12px] text-text-muted truncate">{strategy.name}</div>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 bg-surface-2/60 border border-border rounded-md px-3 py-2.5">
            <Wallet size={16} className="text-accent flex-shrink-0" />
            <div className="text-[12.5px] text-text-secondary">
              Paper wallet:{" "}
              <span className="font-mono font-bold text-text-primary">
                {available === null ? "…" : inr(available)}
              </span>{" "}
              available
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
              Amount to allocate (₹)
            </label>
            <input
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="numeric"
              className={cn(
                "mt-1.5 h-10 w-full bg-surface-2 border rounded-sm px-3 font-mono text-[15px] text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20",
                valid ? "border-border focus:border-accent/50" : "border-bear",
              )}
            />
            {!valid && available !== null && parsed > available && (
              <p className="text-[11.5px] text-bear mt-1">Exceeds your wallet balance.</p>
            )}
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {QUICK.map((q) => (
                <button
                  key={q}
                  onClick={() => setAmount(String(q))}
                  disabled={available !== null && q > available}
                  className="text-[11.5px] px-2.5 py-1 rounded-full border border-border text-text-secondary hover:border-accent hover:text-accent transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  {inr(q)}
                </button>
              ))}
            </div>
          </div>

          {/* Risk limits — per strategy, not the app-wide defaults. Both optional. */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
                Trailing stop (%)
              </label>
              <input
                value={trail}
                onChange={(e) => setTrail(e.target.value)}
                inputMode="decimal"
                placeholder="off"
                aria-label="Trailing stop percent"
                className="mt-1.5 h-10 w-full bg-surface-2 border border-border rounded-sm px-3 font-mono text-[14px] text-text-primary focus:outline-none focus:border-accent/50"
              />
              <p className="text-[10.5px] text-text-muted mt-1 leading-relaxed">
                Give back this much of the best price since entry and the trade closes.
              </p>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
                Daily loss cap (%)
              </label>
              <input
                value={dayCap}
                onChange={(e) => setDayCap(e.target.value)}
                inputMode="decimal"
                placeholder="off"
                aria-label="Daily loss cap percent"
                className="mt-1.5 h-10 w-full bg-surface-2 border border-border rounded-sm px-3 font-mono text-[14px] text-text-primary focus:outline-none focus:border-accent/50"
              />
              <p className="text-[10.5px] text-text-muted mt-1 leading-relaxed">
                Down this much in a day and it stops opening new trades. Open ones still exit normally.
              </p>
            </div>
          </div>

          <Button
            full
            variant="primary"
            disabled={!valid || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(parsed, {
                  trailing_stop_pct:  Number(trail)  > 0 ? Number(trail)  : null,
                  max_daily_loss_pct: Number(dayCap) > 0 ? Number(dayCap) : null,
                });
              } finally { setBusy(false); }
            }}
          >
            <Play size={14} /> {busy ? "Starting…" : `Start trading with ${valid ? inr(parsed) : "…"}`}
          </Button>

          <p className="text-[10.5px] text-text-disabled text-center -mt-1">
            Virtual money only. Profits and losses compound into this allocation.
          </p>
        </div>
      </div>
    </>
  );
}
