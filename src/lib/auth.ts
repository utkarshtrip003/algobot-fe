"use client";

/**
 * Identity, provided by innovest's Django API.
 *
 * Replaces Supabase auth. The endpoints issue a DRF token — an opaque 40-character key backed
 * by a row in `authtoken_token` — which the algobot backend resolves against the same database
 * its own tables live in.
 *
 * The token is kept in a cookie rather than localStorage because Next's middleware runs on the
 * server and can only see cookies; a token the middleware cannot read means every protected
 * route bounces to /login no matter who is signed in.
 */

// Same backend astroai signs into. The fallback is the production host rather than
// localhost: an unset variable on a deploy should still reach a real API, not nothing.
const INNOVEST = process.env.NEXT_PUBLIC_INNOVEST_API_BASE_URL?.trim().replace(/\/$/, "")
  || "https://api.chatbay.in";

export const TOKEN_COOKIE = "algobot_token";
export const USER_COOKIE  = "algobot_user";

export interface Session { token: string; userId: string }

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${INNOVEST}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    // Django answers with { reason } on every failure path here.
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.reason || detail.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

/** Sends the OTP. Django rate-limits per number, so a resend is not free. */
export const requestOtp = (phoneNumber: string) =>
  post<{ message?: string }>("/api/homepage/generate-otp/", { phone_number: phoneNumber });

export async function verifyOtp(phoneNumber: string, otp: string, fullName = ""): Promise<Session> {
  const r = await post<{ token: string; user_id: string }>(
    "/api/homepage/validate-otp/",
    { phone_number: phoneNumber, otp, full_name: fullName },
  );
  return store({ token: r.token, userId: r.user_id });
}

/** `credential` is the ID token Google Identity Services hands back; Django verifies it. */
export async function signInWithGoogle(credential: string): Promise<Session> {
  const r = await post<{ token: string; user_id: string }>(
    "/api/homepage/auth-google/", { id_token: credential },
  );
  return store({ token: r.token, userId: r.user_id });
}

function store(session: Session): Session {
  // Lax, not Strict: a Strict cookie is withheld on the redirect back from Google, so the
  // first request after sign-in would look signed out.
  const attrs = "path=/; max-age=2592000; samesite=lax" + (
    typeof location !== "undefined" && location.protocol === "https:" ? "; secure" : ""
  );
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(session.token)}; ${attrs}`;
  document.cookie = `${USER_COOKIE}=${encodeURIComponent(session.userId)}; ${attrs}`;
  return session;
}

export function getToken(): string | null {
  if (typeof document === "undefined") return null;
  const hit = document.cookie.split("; ").find(c => c.startsWith(`${TOKEN_COOKIE}=`));
  return hit ? decodeURIComponent(hit.split("=").slice(1).join("=")) : null;
}

export function getUserId(): string | null {
  if (typeof document === "undefined") return null;
  const hit = document.cookie.split("; ").find(c => c.startsWith(`${USER_COOKIE}=`));
  return hit ? decodeURIComponent(hit.split("=").slice(1).join("=")) : null;
}

export function signOut() {
  for (const name of [TOKEN_COOKIE, USER_COOKIE]) {
    document.cookie = `${name}=; path=/; max-age=0`;
  }
  // Hard navigation: middleware only re-evaluates on a real request.
  window.location.href = "/";
}
