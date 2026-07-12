"use client";
import { useState } from "react";
import { useAuthStore } from "@/store/auth";
import { CandlestickChart } from "lucide-react";
import { toast } from "sonner";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

export default function Login() {
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const [loading, setLoading] = useState(false);

  async function handleGoogle() {
    setLoading(true);
    try {
      await signInWithGoogle();
      // Redirects to Google; on return, the auth listener picks up the session.
    } catch (err: any) {
      toast.error(err.message || "Google sign-in failed");
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden"
      style={{ background: "var(--bg-base)" }}
    >
      <div
        className="pointer-events-none absolute"
        style={{
          top: -200, left: "50%", transform: "translateX(-50%)",
          width: 820, height: 520, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(245,197,24,0.16), transparent 62%)",
        }}
      />

      <div className="w-full max-w-[380px] relative">
        <div
          className="bg-surface border border-border"
          style={{ padding: "38px 30px", borderRadius: 14, boxShadow: "0 24px 60px -30px rgba(0,0,0,0.6)" }}
        >
          {/* Logo + promise */}
          <div className="flex flex-col items-center gap-3.5 mb-7">
            <div className="w-11 h-11 rounded-lg bg-accent flex items-center justify-center">
              <CandlestickChart size={21} className="text-text-on-accent" />
            </div>
            <div className="text-center">
              <div className="text-[22px] font-bold tracking-tight text-text-primary">AlgoBot</div>
              <div className="text-[13px] text-text-secondary mt-2" style={{ lineHeight: 1.55 }}>
                Build &amp; test AI trading strategies.<br />Paper-trade them risk-free.
              </div>
            </div>
          </div>

          {/* Google sign-in */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full h-12 flex items-center justify-center gap-2.5 rounded-lg bg-white text-[14px] font-semibold text-[#1f2328] hover:bg-[#f2f4f7] transition-colors disabled:opacity-60"
          >
            <GoogleIcon />
            {loading ? "Redirecting…" : "Continue with Google"}
          </button>

          <div className="mt-5 text-center text-[11px] text-text-disabled" style={{ lineHeight: 1.6 }}>
            Paper trading only. No return guarantees.
          </div>
        </div>
      </div>
    </div>
  );
}
