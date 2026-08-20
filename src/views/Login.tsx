"use client";
import { useState } from "react";
import { useAuthStore } from "@/store/auth";
import { GoogleSignIn } from "@/components/GoogleSignIn";
import { Logo, Wordmark } from "@/components/Logo";
import { toast } from "sonner";

/**
 * Sign in with a phone number and an OTP, or with Google — both against innovest's Django API,
 * which owns identity for both products now.
 *
 * Two steps rather than one form: asking for a code before one has been sent is the classic way
 * to make people think the page is broken.
 */
export default function Login() {
  const requestOtp = useAuthStore((s) => s.requestOtp);
  const verifyOtp  = useAuthStore((s) => s.verifyOtp);
  const withGoogle = useAuthStore((s) => s.signInWithGoogle);

  const [step,    setStep]    = useState<"phone" | "otp">("phone");
  const [phone,   setPhone]   = useState("");
  const [otp,     setOtp]     = useState("");
  const [name,    setName]    = useState("");
  const [loading, setLoading] = useState(false);

  /** Django's PhoneNumberField wants E.164; a bare 10-digit number is what people type. */
  const e164 = (v: string) => {
    const digits = v.replace(/[^\d+]/g, "");
    if (digits.startsWith("+")) return digits;
    return digits.length === 10 ? `+91${digits}` : `+${digits}`;
  };

  async function sendCode() {
    if (phone.replace(/\D/g, "").length < 10) { toast.error("Enter your phone number"); return; }
    setLoading(true);
    try {
      await requestOtp(e164(phone));
      setStep("otp");
      toast.success("Code sent");
    } catch (e: any) {
      toast.error(e?.message || "Could not send the code");
    } finally {
      setLoading(false);
    }
  }

  async function submitCode() {
    if (!otp.trim()) { toast.error("Enter the code"); return; }
    setLoading(true);
    try {
      await verifyOtp(e164(phone), otp.trim(), name.trim());
      // Redirects on success.
    } catch (e: any) {
      toast.error(e?.message || "That code did not work");
      setLoading(false);
    }
  }

  async function google(credential: string) {
    setLoading(true);
    try {
      await withGoogle(credential);
    } catch (e: any) {
      toast.error(e?.message || "Google sign-in failed");
      setLoading(false);
    }
  }

  const field = "w-full h-11 rounded-lg bg-background border border-border px-3 text-[14px] text-text-primary placeholder:text-text-disabled focus:outline-none focus:border-accent";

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
          <div className="flex flex-col items-center gap-3.5 mb-7">
            <Logo size={44} />
            <div className="text-center">
              <Wordmark className="text-[22px]" />
              <div className="text-[13px] text-text-secondary mt-2" style={{ lineHeight: 1.55 }}>
                Build &amp; test AI trading strategies.<br />Paper-trade them risk-free.
              </div>
            </div>
          </div>

          {step === "phone" ? (
            <form onSubmit={(e) => { e.preventDefault(); sendCode(); }} className="flex flex-col gap-2.5">
              <input
                type="tel"
                aria-label="Phone number"
                autoComplete="tel"
                inputMode="numeric"
                placeholder="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={field}
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-accent text-[14px] font-semibold text-text-on-accent hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {loading ? "Sending…" : "Send code"}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); submitCode(); }} className="flex flex-col gap-2.5">
              <p className="text-[12.5px] text-text-secondary">
                Code sent to <span className="text-text-primary font-semibold">{e164(phone)}</span>.
              </p>
              <input
                aria-label="Verification code"
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder="6-digit code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className={field}
                autoFocus
              />
              <input
                aria-label="Full name"
                placeholder="Your name (new accounts only)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={field}
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-accent text-[14px] font-semibold text-text-on-accent hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {loading ? "Checking…" : "Sign in"}
              </button>
              <button
                type="button"
                onClick={() => { setStep("phone"); setOtp(""); }}
                className="text-[12px] text-text-secondary hover:text-text-primary transition-colors"
              >
                Use a different number
              </button>
            </form>
          )}

          <div className="flex items-center gap-3 my-4">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] text-text-disabled">or</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <GoogleSignIn onCredential={google} />

          <div className="mt-5 text-center text-[11px] text-text-disabled" style={{ lineHeight: 1.6 }}>
            Paper trading only. No return guarantees.
          </div>
        </div>
      </div>
    </div>
  );
}
