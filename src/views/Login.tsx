"use client";
import { useState } from "react";
import { useAuthStore } from "@/store/auth";
import { Logo, Wordmark } from "@/components/Logo";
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
  const signInWithEmail  = useAuthStore((s) => s.signInWithEmail);
  const signUpWithEmail  = useAuthStore((s) => s.signUpWithEmail);
  const [loading, setLoading] = useState(false);
  const [mode,     setMode]     = useState<"signin" | "signup">("signin");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [sent,     setSent]     = useState(false);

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

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) { toast.error("Enter your email and password"); return; }
    setLoading(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(email, password);
        // Redirects on success; nothing to do here.
      } else {
        const signedIn = await signUpWithEmail(email, password);
        if (!signedIn) {
          // Account created but gated on a confirmation link — saying "check your email" is
          // the only honest thing here, since nothing will work until they click it.
          setSent(true);
          setLoading(false);
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Sign-in failed");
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
            <Logo size={44} />
            <div className="text-center">
              <Wordmark className="text-[22px]" />
              <div className="text-[13px] text-text-secondary mt-2" style={{ lineHeight: 1.55 }}>
                Build &amp; test AI trading strategies.<br />Paper-trade them risk-free.
              </div>
            </div>
          </div>

          {/* Email sign-in */}
          {sent ? (
            <p className="text-[13px] text-text-secondary text-center leading-relaxed">
              Check <span className="text-text-primary font-semibold">{email}</span> for a
              confirmation link. You can sign in once you have clicked it.
            </p>
          ) : (
            <form onSubmit={handleEmail} className="flex flex-col gap-2.5">
              <input
                type="email"
                aria-label="Email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 rounded-lg bg-background border border-border px-3 text-[14px] text-text-primary placeholder:text-text-disabled focus:outline-none focus:border-accent"
              />
              <input
                type="password"
                aria-label="Password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 rounded-lg bg-background border border-border px-3 text-[14px] text-text-primary placeholder:text-text-disabled focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-accent text-[14px] font-semibold text-text-on-accent hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </button>
            </form>
          )}

          {!sent && (
            <button
              type="button"
              onClick={() => setMode(m => (m === "signin" ? "signup" : "signin"))}
              className="w-full mt-2.5 text-[12px] text-text-secondary hover:text-text-primary transition-colors"
            >
              {mode === "signin"
                ? "New here? Create an account"
                : "Already have an account? Sign in"}
            </button>
          )}

          {/* Divider */}
          <div className="flex items-center gap-3 my-4">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] text-text-disabled">or</span>
            <span className="h-px flex-1 bg-border" />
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
