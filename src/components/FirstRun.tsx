"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { TermChips } from "@/components/Explain";
import {
  describeStrategy, paceFromTrades, riskFromDrawdown, termsUsed,
  firstNumber, RISK_TONE,
} from "@/lib/explain";
import { Sparkles, ShieldCheck, Loader2, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";

/**
 * What a first-time visitor sees instead of an empty cockpit of zeros.
 *
 * A brand-new user has no P&L, no win rate and no strategies, so the normal dashboard
 * renders a wall of zeros with the only useful action below the fold. This answers the
 * three things a beginner actually arrives with:
 *   1. "Am I about to lose real money?"  — no, and we say so first, not in grey subtext.
 *   2. "What do I do?"                   — one primary action.
 *   3. "I don't have an idea yet."       — ready-made strategies, one click.
 */

const PAPER_WALLET = 1_000_000;   // matches Dashboard's default wallet

interface LibEntry {
  id: string; name: string; category: string; timeframe: string; description: string;
  backtest?: { max_drawdown?: string | null; trades?: number | null; total_return?: string | null; win_rate?: string | null };
  buy?: { logic: string; indicators: any[] };
}

/** Slower timeframes are easier to follow — a 15m bot fires while you're not looking. */
const TF_RANK: Record<string, number> = { "1d": 0, "4h": 1, "1h": 2, "30m": 3, "15m": 4, "5m": 5, "1m": 6 };

/** Pick three the way you'd hand them to a friend: gentlest drawdown first, and prefer
 *  slower charts so the beginner can actually watch what happens. */
function starterPicks(all: LibEntry[]): LibEntry[] {
  return [...all]
    .sort((a, b) => {
      const da = Math.abs(firstNumber(a.backtest?.max_drawdown) ?? 99);
      const db = Math.abs(firstNumber(b.backtest?.max_drawdown) ?? 99);
      if (da !== db) return da - db;
      return (TF_RANK[a.timeframe] ?? 9) - (TF_RANK[b.timeframe] ?? 9);
    })
    .slice(0, 3);
}

function StarterCard({ s, onDone }: { s: LibEntry; onDone: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const risk = riskFromDrawdown(s.backtest?.max_drawdown);
  const pace = paceFromTrades(s.backtest?.trades, s.timeframe);
  const plain = describeStrategy(s.buy?.indicators, s.buy?.logic, "BUY");
  // Crypto trades round the clock, so a new user sees activity sooner than with NSE hours.
  const symbol = "BTC-USD";

  async function use() {
    setBusy(true);
    try {
      await api.importLibraryStrategy(s.id, symbol);
      toast.success("Added to your strategies — open it to start paper trading.");
      onDone();
      router.push("/strategies");
    } catch (e: any) {
      toast.error(e?.message || "Could not add that strategy");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col rounded-lg border border-border bg-surface p-4 hover:border-border-strong transition-colors">
      <div className="flex flex-wrap items-center gap-1.5">
        {risk && <Badge variant={RISK_TONE[risk.level]} size="sm">{risk.level}</Badge>}
        {pace && <Badge variant="neutral" size="sm">{pace.level}</Badge>}
        <Badge variant="neutral" size="sm">{s.timeframe}</Badge>
      </div>

      <div className="text-[13.5px] font-semibold text-text-primary mt-2.5 leading-snug">{s.name}</div>
      <p className="text-[12px] text-text-secondary leading-relaxed mt-1.5 flex-1">{plain}</p>

      {risk && <p className="text-[11px] text-text-muted mt-2">{risk.note}</p>}

      <TermChips terms={termsUsed(s.buy?.indicators)} className="mt-2.5" />

      <Button size="sm" variant="secondary" className="mt-3.5" onClick={use} disabled={busy}>
        {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
        {busy ? "Adding…" : "Use this one"}
      </Button>
    </div>
  );
}

export function FirstRun({ onChanged }: { onChanged?: () => void }) {
  const [lib, setLib] = useState<LibEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api.libraryStrategies()
      .then((r) => alive && setLib(starterPicks(r as LibEntry[])))
      .catch(() => {})          // starters are a bonus; the main CTA works regardless
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6" style={{ background: "var(--bg-base)" }}>

      {/* Hero — reassurance before anything else */}
      <div className="rounded-lg border border-border bg-surface overflow-hidden">
        <div style={{ padding: "28px 26px" }}>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-pill bg-bull-soft text-bull border border-bull-border">
            <ShieldCheck size={12} /> Practice mode — no real money
          </span>

          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-text-primary mt-4 leading-tight">
            Learn to trade without losing money
          </h1>

          <p className="text-[14px] text-text-secondary mt-2.5 max-w-[620px] leading-relaxed">
            You have <span className="font-semibold text-text-primary">₹{PAPER_WALLET.toLocaleString("en-IN")}</span> in
            practice money. Describe a trading idea in plain English, and Claude builds it into a real
            strategy, tests it on real historical prices, and trades it against live markets — all with
            pretend money. Nothing real is bought, sold, or lost.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 mt-6">
            <Link href="/onboarding">
              <Button size="lg"><Sparkles size={15} /> Build my first strategy <ArrowRight size={15} /></Button>
            </Link>
            <span className="text-[12.5px] text-text-muted">Takes about a minute.</span>
          </div>
        </div>

        {/* How it works — sets expectations so the next screens aren't a surprise */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-border-faint">
          {[
            { n: "1", t: "Describe your idea", d: "Plain English — “buy dips on Bitcoin when it's oversold”. No code, no formulas." },
            { n: "2", t: "See how it did", d: "We replay it over real past prices so you can judge it before risking anything." },
            { n: "3", t: "Watch it trade", d: "Turn it on and it trades live prices with practice money while you watch." },
          ].map((s, i) => (
            <div key={s.n} className={i > 0 ? "border-t sm:border-t-0 sm:border-l border-border-faint" : ""} style={{ padding: "16px 18px" }}>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-accent-soft text-accent text-[11px] font-bold flex items-center justify-center flex-shrink-0">{s.n}</span>
                <span className="text-[13px] font-semibold text-text-primary">{s.t}</span>
              </div>
              <p className="text-[12px] text-text-muted leading-relaxed mt-1.5">{s.d}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Ready-made escape hatch for anyone without an idea of their own */}
      {(loading || lib.length > 0) && (
        <div>
          <div className="flex items-baseline justify-between gap-3 mb-3">
            <div>
              <h2 className="text-[15px] font-bold text-text-primary">No idea yet? Start from a proven one</h2>
              <p className="text-[12.5px] text-text-muted mt-0.5">
                Ready-made strategies with real backtest results. Add one and it's yours to edit.
              </p>
            </div>
            <Link href="/strategies" className="text-[12px] font-medium text-accent hover:text-accent-hover whitespace-nowrap">
              See all →
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-[13px] text-text-muted" style={{ padding: "24px 0" }}>
              <Loader2 size={14} className="animate-spin" /> Loading starter strategies…
            </div>
          ) : (
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {lib.map((s) => <StarterCard key={s.id} s={s} onDone={() => onChanged?.()} />)}
            </div>
          )}
        </div>
      )}

      <p className="text-[11.5px] text-text-disabled leading-relaxed max-w-[720px]">
        Backtest results describe what already happened, not what will happen. Markets change, and a
        strategy that did well last quarter can lose next quarter. This is a place to practise and
        learn, not financial advice.
      </p>
    </div>
  );
}
