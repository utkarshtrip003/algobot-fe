import { useEffect, useState } from "react";
import { api, type Strategy, type LiveEligibility } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { X, Zap, AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const inr = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const BROKER_NAMES: Record<string, string> = { coindcx: "CoinDCX", binance: "Binance" };

// Real-money go-live. Mirrors AllocateModal (paper) but talks to /live: picks a connected
// exchange, re-enters capital, and requires explicit "real money" confirmation.
export function GoLiveModal({
  strategy, onConfirm, onClose,
}: {
  strategy: Strategy;
  onConfirm: () => void;          // parent reloads strategies after success
  onClose: () => void;
}) {
  const [elig, setElig] = useState<LiveEligibility | null>(null);
  const [broker, setBroker] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.liveEligibility(strategy.id)
      .then((e) => {
        setElig(e);
        setBroker(e.connected_brokers[0] ?? "");
        setAmount(String(Math.max(e.min_capital, 1000)));
      })
      .catch(() => setElig({ eligible: false, blockers: ["Could not load eligibility."], connected_brokers: [], min_capital: 1000, backtest: null }));
  }, [strategy.id]);

  const parsed = Number(amount.replace(/[,\s]/g, ""));
  const minCap = elig?.min_capital ?? 1000;

  // ponytail: temporary test bypass — drop the "unprofitable 30-day backtest" blocker so a
  // losing strategy can be taken live for end-to-end testing. Delete these two lines (and use
  // elig.blockers / elig.eligible directly again) to restore the guard.
  const blockers = (elig?.blockers ?? []).filter((b) => !/not profitable/i.test(b));
  const eligible = !!elig && blockers.length === 0;

  const valid =
    eligible && !!broker && confirm &&
    Number.isFinite(parsed) && parsed >= minCap;

  async function submit() {
    setBusy(true);
    try {
      await api.goLive(strategy.id, { broker, capital: parsed, confirm });
      onConfirm();
    } catch (e: any) {
      // eslint-disable-next-line no-alert
      alert(e?.message ?? "Could not go live");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-30 bg-black/25" onClick={onClose} />
      <div
        className="fixed top-1/2 left-1/2 z-40 w-[92vw] max-w-[420px] bg-surface border border-border rounded-lg overflow-hidden"
        style={{ transform: "translate(-50%, -50%)", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="min-w-0 flex items-center gap-2">
            <Zap size={16} className="text-bull flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-text-primary">Go live — real money</div>
              <div className="text-[12px] text-text-muted truncate">{strategy.name}</div>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {!elig ? (
            <div className="flex items-center gap-2 text-[13px] text-text-muted py-6 justify-center">
              <Loader2 size={16} className="animate-spin" /> Checking eligibility…
            </div>
          ) : blockers.length ? (
            <div className="flex flex-col gap-2">
              {blockers.map((b, i) => (
                <div key={i} className="flex items-start gap-2 bg-bear-soft border border-bear-border rounded-md px-3 py-2.5">
                  <AlertTriangle size={15} className="text-bear flex-shrink-0 mt-0.5" />
                  <span className="text-[12.5px] text-text-secondary">{b}</span>
                </div>
              ))}
            </div>
          ) : (
            <>
              {elig.backtest && (
                <div className="bg-surface-2/60 border border-border rounded-md px-3 py-2.5 text-[12px] text-text-secondary">
                  30-day backtest:{" "}
                  <span className={cn("font-mono font-bold", elig.backtest.total_return_pct >= 0 ? "text-bull" : "text-bear")}>
                    {elig.backtest.total_return_pct >= 0 ? "+" : ""}{elig.backtest.total_return_pct.toFixed(1)}%
                  </span>{" "}
                  net of {elig.backtest.fee_rate_pct.toFixed(2)}% fees and {elig.backtest.tds_rate_pct.toFixed(0)}% TDS ·{" "}
                  {elig.backtest.win_rate.toFixed(0)}% win rate
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">Exchange</label>
                <div className="flex gap-1.5 mt-1.5">
                  {elig.connected_brokers.map((b) => (
                    <button
                      key={b}
                      onClick={() => setBroker(b)}
                      className={cn(
                        "flex-1 h-9 rounded-sm border text-[13px] font-semibold transition-colors",
                        broker === b
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-border text-text-secondary hover:border-accent/50",
                      )}
                    >
                      {BROKER_NAMES[b] ?? b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
                  Capital to allocate (₹) · min {inr(minCap)}
                </label>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="numeric"
                  className={cn(
                    "mt-1.5 h-10 w-full bg-surface-2 border rounded-sm px-3 font-mono text-[15px] text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20",
                    parsed >= minCap ? "border-border focus:border-accent/50" : "border-bear",
                  )}
                />
                {parsed < minCap && (
                  <p className="text-[11.5px] text-bear mt-1">Minimum live capital is {inr(minCap)}.</p>
                )}
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => setConfirm(e.target.checked)}
                  className="mt-0.5 accent-[var(--bull)]"
                />
                <span className="text-[12.5px] text-text-secondary">
                  I understand this trades <b className="text-text-primary">real money</b> on my{" "}
                  {BROKER_NAMES[broker] ?? broker} account. A 1% TDS applies to crypto sells.
                </span>
              </label>

              <Button full variant="bull" disabled={!valid || busy} onClick={submit}>
                <Zap size={14} /> {busy ? "Going live…" : `Trade real money${valid ? ` · ${inr(parsed)}` : ""}`}
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
