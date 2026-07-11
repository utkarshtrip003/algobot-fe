import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth";
import { TrendingUp } from "lucide-react";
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
  const { signInWithGoogle } = useAuthStore();
  const session = useAuthStore((s) => s.session);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (session) navigate("/dashboard", { replace: true }); }, [session, navigate]);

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
      className="min-h-screen flex items-center justify-center px-6"
      style={{
        background:
          "radial-gradient(120% 80% at 50% -10%, rgba(37,99,235,0.06), transparent 60%), var(--bg-base)",
      }}
    >
      <div className="w-full max-w-[360px]">
        <div className="bg-surface border border-border rounded-lg" style={{ padding: "36px 28px" }}>
          {/* Logo + promise */}
          <div className="flex flex-col items-center gap-3.5 mb-7">
            <div className="w-11 h-11 rounded-md bg-accent flex items-center justify-center">
              <TrendingUp size={20} className="text-white" />
            </div>
            <div className="text-center">
              <div className="text-[22px] font-bold tracking-tight text-text-primary">
                Algo<span className="text-accent">Bot</span>
              </div>
              <div className="text-[13px] text-text-muted mt-1.5 leading-snug">
                Build & test AI trading strategies.<br />Paper-trade them risk-free.
              </div>
            </div>
          </div>

          {/* Google sign-in */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full h-11 flex items-center justify-center gap-2.5 rounded-md border border-border-strong bg-white text-[14px] font-medium text-[#3c4043] hover:bg-[#f8f9fa] transition-colors disabled:opacity-60"
          >
            <GoogleIcon />
            {loading ? "Redirecting…" : "Continue with Google"}
          </button>

          <div className="mt-5 text-center text-[11px] text-text-disabled leading-relaxed">
            Paper trading only. No return guarantees.
          </div>
        </div>
      </div>
    </div>
  );
}
