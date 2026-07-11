import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth";
import { TrendingUp, Sparkles, LineChart, Play, Check, ArrowRight } from "lucide-react";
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

// Free while in beta — matches the actual enforced limits.
const FREE_FEATURES = [
  "10 strategies",
  "AI strategy generation from plain English",
  "3 AI optimizations per strategy",
  "Unlimited backtesting",
  "₹10,00,000 paper-money wallet",
  "24/7 paper auto-trading (long & short)",
  "Charts, signals & market intelligence",
];

export default function Landing() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (session) navigate("/dashboard", { replace: true }); }, [session, navigate]);

  async function start() {
    setLoading(true);
    try { await signInWithGoogle(); }
    catch (e: any) { toast.error(e?.message || "Sign-in failed"); setLoading(false); }
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-base)" }}>
      {/* Nav */}
      <header className="flex items-center justify-between px-6 py-4 max-w-[1000px] mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md bg-accent flex items-center justify-center"><TrendingUp size={16} className="text-white" /></div>
          <span className="text-[16px] font-bold text-text-primary">Algo<span className="text-accent">Bot</span></span>
        </div>
        <button onClick={start} className="text-[13px] font-medium text-text-secondary hover:text-text-primary">Sign in</button>
      </header>

      {/* Hero */}
      <section className="text-center px-6 pt-16 pb-14 max-w-[720px] mx-auto"
        style={{ background: "radial-gradient(120% 70% at 50% 0%, rgba(37,99,235,0.06), transparent 60%)" }}>
        <h1 className="text-[40px] leading-[1.1] font-bold tracking-tight text-text-primary">
          AI trading bots.<br /><span className="text-accent">No code. No risk.</span>
        </h1>
        <p className="text-[15px] text-text-muted mt-4 max-w-[480px] mx-auto">
          Describe a trading idea in plain English. Claude builds it, backtests it, and paper-trades
          it for you — all before you ever risk a rupee.
        </p>
        <div className="flex items-center justify-center gap-3 mt-7">
          <button onClick={start} disabled={loading}
            className="h-11 px-5 flex items-center gap-2.5 rounded-md bg-white border border-border-strong text-[14px] font-medium text-[#3c4043] hover:bg-[#f8f9fa] transition-colors disabled:opacity-60">
            <GoogleG /> {loading ? "Redirecting…" : "Start free with Google"}
          </button>
          <a href="#pricing" className="h-11 px-4 flex items-center text-[14px] font-medium text-text-secondary hover:text-text-primary">
            What's included <ArrowRight size={14} className="ml-1" />
          </a>
        </div>
        <div className="text-[11px] text-text-disabled mt-4">Paper trading by default. No return guarantees.</div>
      </section>

      {/* Features */}
      <section className="grid md:grid-cols-3 gap-4 px-6 max-w-[900px] mx-auto pb-16">
        {FEATURES.map((f) => (
          <div key={f.title} className="bg-surface border border-border rounded-lg p-5">
            <div className="w-9 h-9 rounded-md bg-accent-soft text-accent flex items-center justify-center mb-3">{f.icon}</div>
            <div className="text-[14px] font-semibold text-text-primary">{f.title}</div>
            <div className="text-[12.5px] text-text-muted mt-1.5 leading-relaxed">{f.body}</div>
          </div>
        ))}
      </section>

      {/* Free while in beta */}
      <section id="pricing" className="px-6 pb-20 max-w-[520px] mx-auto">
        <h2 className="text-[24px] font-bold text-text-primary text-center">Free while in beta</h2>
        <p className="text-[13px] text-text-muted text-center mt-1.5 mb-8">
          Everything included. No card, no trial clock.
        </p>
        <div className="rounded-lg p-6 border flex flex-col"
          style={{ borderColor: "var(--accent)", background: "var(--surface)", boxShadow: "0 0 0 1px var(--accent)" }}>
          <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--accent)" }}>Beta</div>
          <div className="mt-1.5 flex items-end gap-1">
            <span className="text-[26px] font-bold text-text-primary">₹0</span>
          </div>
          <ul className="flex flex-col gap-2 mt-4 mb-5">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-[12.5px] text-text-secondary">
                <Check size={14} className="text-bull flex-shrink-0 mt-0.5" /> {f}
              </li>
            ))}
          </ul>
          <button onClick={start}
            className="h-10 rounded-md text-[13px] font-medium transition-colors"
            style={{ background: "var(--accent)", color: "white" }}>
            Start free with Google
          </button>
        </div>
      </section>

      <footer className="text-center text-[11px] text-text-disabled pb-10 px-6 max-w-[600px] mx-auto leading-relaxed">
        AlgoBot is a strategy lab and paper-trading tool. Backtests show past performance, not predictions.
        Trading involves risk. Not financial advice.
      </footer>
    </div>
  );
}
