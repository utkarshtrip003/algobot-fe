"use client";
import { useState } from "react";
import { useAuthStore } from "@/store/auth";
import { TrendingUp, Sparkles, LineChart, Play, Check, ArrowRight, CandlestickChart } from "lucide-react";
import { toast } from "sonner";

function GoogleG() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

const FEATURES = [
  { icon: <Sparkles size={20} />, title: "Build in plain English", body: "Describe your idea — Claude turns it into a real, backtested strategy. No code." },
  { icon: <LineChart size={20} />, title: "Backtest instantly", body: "See how it would've performed — return, win rate, drawdown — before risking anything." },
  { icon: <Play size={20} />, title: "Paper-trade live", body: "Run it on virtual money 24/7. It even catches up on trades it missed while you were offline." },
];

// The free plan — matches the actual enforced limits (api/routes/ai.py).
const FREE_FEATURES = [
  "10 strategies",
  "AI strategy generation from plain English",
  "3 AI optimizations per strategy",
  "Unlimited backtesting",
  "₹10,00,000 paper-money wallet",
  "24/7 paper auto-trading (long & short)",
  "Charts, signals & market intelligence",
];

// Illustrative equity curve for the product peek — decorative, not real data.
const PEEK_LINE = (() => {
  const pts = [12, 20, 16, 30, 26, 42, 38, 55, 48, 66, 74, 68, 85, 92, 88, 104, 118, 112, 130, 142];
  const max = Math.max(...pts);
  return pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${((i / (pts.length - 1)) * 880).toFixed(1)} ${(140 - (p / max) * 120).toFixed(1)}`)
    .join(" ");
})();

export default function Landing() {
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    try { await signInWithGoogle(); }
    catch (e: any) { toast.error(e?.message || "Sign-in failed"); setLoading(false); }
  }

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "var(--bg-base)" }}>
      {/* Radial hero glow */}
      <div
        className="pointer-events-none absolute"
        style={{
          top: -180, left: "50%", transform: "translateX(-50%)",
          width: 900, height: 520, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(245,197,24,0.16), transparent 62%)",
        }}
      />

      {/* Nav */}
      <header className="relative flex items-center justify-between max-w-[1000px] mx-auto" style={{ padding: "20px 28px" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-[30px] h-[30px] rounded-md bg-accent flex items-center justify-center">
            <CandlestickChart size={16} className="text-text-on-accent" />
          </div>
          <span className="text-[16px] font-bold tracking-tight text-text-primary">AlgoBot</span>
        </div>
        <div className="flex items-center" style={{ gap: 18 }}>
          <a href="#features" className="hidden sm:inline text-[13px] text-text-secondary hover:text-text-primary">Features</a>
          <a href="#pricing" className="hidden sm:inline text-[13px] text-text-secondary hover:text-text-primary">Pricing</a>
          <button
            onClick={start}
            disabled={loading}
            className="inline-flex items-center gap-2 h-9 rounded-md bg-white text-[13px] font-semibold text-[#1f2328] hover:bg-[#f2f4f7] transition-colors disabled:opacity-60"
            style={{ padding: "0 14px" }}
          >
            <GoogleG /> Sign in
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative text-center max-w-[760px] mx-auto" style={{ padding: "64px 28px 32px" }}>
        <h1 className="text-[34px] sm:text-[44px] md:text-[52px] font-bold text-text-primary m-0" style={{ letterSpacing: "-0.025em", lineHeight: 1.08 }}>
          AI trading bots.<br /><span className="text-accent">No code. No risk.</span>
        </h1>
        <p className="text-[16px] text-text-secondary max-w-[520px] mx-auto" style={{ lineHeight: 1.6, marginTop: 20 }}>
          Describe a trading idea in plain English. Claude builds it, backtests it, and paper-trades
          it for you — all before you ever risk a rupee.
        </p>

        <div className="flex items-center justify-center flex-wrap gap-3" style={{ marginTop: 30 }}>
          <button
            onClick={start}
            disabled={loading}
            className="inline-flex items-center gap-2.5 h-12 rounded-lg bg-white text-[14.5px] font-semibold text-[#1f2328] hover:bg-[#f2f4f7] transition-colors disabled:opacity-60"
            style={{ padding: "0 22px" }}
          >
            <GoogleG /> {loading ? "Redirecting…" : "Start free with Google"}
          </button>
          <a href="#features" className="inline-flex items-center gap-1.5 h-12 text-[14px] font-medium text-text-secondary hover:text-text-primary" style={{ padding: "0 16px" }}>
            See how it works <ArrowRight size={15} />
          </a>
        </div>
        <div className="text-[11.5px] text-text-disabled" style={{ marginTop: 16 }}>
          Paper trading by default. No return guarantees.
        </div>
      </section>

      {/* Product peek */}
      <section className="relative max-w-[920px] mx-auto" style={{ margin: "20px auto 0", padding: "0 28px" }}>
        <div className="bg-surface border border-border overflow-hidden" style={{ borderRadius: "14px 14px 0 0", borderBottom: "none" }}>
          <div className="flex items-center gap-[7px] border-b border-border-faint" style={{ padding: "11px 16px" }}>
            <span className="w-[11px] h-[11px] rounded-full opacity-70" style={{ background: "var(--bear)" }} />
            <span className="w-[11px] h-[11px] rounded-full opacity-70" style={{ background: "var(--warning)" }} />
            <span className="w-[11px] h-[11px] rounded-full opacity-70" style={{ background: "var(--bull)" }} />
            <span className="font-mono text-[11px] text-text-muted ml-2">algobot.in/dashboard</span>
          </div>
          <div className="flex items-center justify-between border-b border-border-faint" style={{ padding: "18px 22px" }}>
            <div>
              <div className="text-[10.5px] font-semibold uppercase text-text-muted" style={{ letterSpacing: "0.06em" }}>
                Portfolio value
              </div>
              <div className="font-mono text-[30px] font-bold text-text-primary mt-1" style={{ letterSpacing: "-0.02em" }}>
                ₹10,18,420
              </div>
            </div>
            <span
              className="inline-flex items-center gap-1.5 h-6 rounded-pill text-[12px] font-semibold"
              style={{
                padding: "2px 10px", background: "var(--bull-soft)", color: "var(--bull)",
                border: "1px solid var(--bull-border)",
              }}
            >
              <TrendingUp size={13} /> +1.84%
            </span>
          </div>
          <svg viewBox="0 0 880 150" preserveAspectRatio="none" style={{ width: "100%", height: 150, display: "block" }}>
            <defs>
              <linearGradient id="land-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(38,166,154,0.28)" />
                <stop offset="100%" stopColor="rgba(38,166,154,0)" />
              </linearGradient>
            </defs>
            <path d={`${PEEK_LINE} L880 150 L0 150 Z`} fill="url(#land-grad)" />
            <path d={PEEK_LINE} fill="none" stroke="var(--bull)" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </div>
        <div style={{ height: 40, marginTop: -40, position: "relative", background: "linear-gradient(180deg, transparent, var(--bg-base))" }} />
      </section>

      {/* Features */}
      <section id="features" className="relative grid md:grid-cols-3 gap-4 max-w-[940px] mx-auto" style={{ margin: "40px auto 0", padding: "0 28px" }}>
        {FEATURES.map((f) => (
          <div
            key={f.title}
            className="bg-surface border border-border rounded-xl hover:border-border-strong transition-colors"
            style={{ padding: 22, borderRadius: 12 }}
          >
            <div className="w-10 h-10 rounded-lg bg-accent-soft text-accent flex items-center justify-center">{f.icon}</div>
            <div className="text-[15px] font-bold text-text-primary" style={{ marginTop: 16 }}>{f.title}</div>
            <div className="text-[13px] text-text-secondary mt-2" style={{ lineHeight: 1.6 }}>{f.body}</div>
          </div>
        ))}
      </section>

      {/* Pricing — free */}
      <section id="pricing" className="relative max-w-[520px] mx-auto" style={{ margin: "56px auto 0", padding: "0 28px" }}>
        <h2 className="text-[28px] font-bold text-text-primary text-center m-0" style={{ letterSpacing: "-0.02em" }}>
          Free to use
        </h2>
        <p className="text-[13.5px] text-text-muted text-center" style={{ margin: "8px 0 26px" }}>
          Everything included. No card, no trial clock.
        </p>

        <div
          className="bg-surface"
          style={{
            borderRadius: 14, border: "1px solid var(--accent)", padding: 26,
            boxShadow: "0 0 0 1px var(--accent-soft), 0 24px 60px -30px rgba(245,197,24,0.5)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-accent" style={{ letterSpacing: "0.08em" }}>Free plan</span>
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-bold rounded-pill"
              style={{ padding: "3px 9px", background: "var(--accent-soft)", color: "var(--accent)" }}
            >
              CURRENT
            </span>
          </div>

          <div className="flex items-end gap-1.5" style={{ marginTop: 14 }}>
            <span className="font-mono text-[40px] font-bold text-text-primary leading-none" style={{ letterSpacing: "-0.02em" }}>₹0</span>
            <span className="text-[13px] text-text-muted" style={{ marginBottom: 4 }}>/ forever</span>
          </div>

          <div className="flex flex-col gap-2.5" style={{ marginTop: 22 }}>
            {FREE_FEATURES.map((f) => (
              <div key={f} className="flex items-start gap-2.5">
                <Check size={15} className="text-bull flex-shrink-0" style={{ marginTop: 1 }} />
                <span className="text-[13px] text-text-secondary">{f}</span>
              </div>
            ))}
          </div>

          <button
            onClick={start}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2.5 h-[46px] rounded-lg bg-accent border border-accent text-text-on-accent text-[14px] font-semibold hover:bg-accent-hover transition-colors disabled:opacity-60"
            style={{ marginTop: 22 }}
          >
            <GoogleG /> {loading ? "Redirecting…" : "Start free with Google"}
          </button>
        </div>
      </section>

      <footer className="relative text-center max-w-[600px] mx-auto" style={{ padding: "48px 28px 40px" }}>
        <div className="text-[11.5px] text-text-disabled" style={{ lineHeight: 1.7 }}>
          AlgoBot is a strategy lab and paper-trading tool. Backtests show past performance, not predictions.
          Trading involves risk. Not financial advice.
        </div>
      </footer>
    </div>
  );
}
