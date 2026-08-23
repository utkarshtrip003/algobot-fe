"use client";
import { GoogleOAuthProvider } from "@react-oauth/google";

/**
 * Client-side providers for the app shell.
 *
 * Same setup as astroai, which signs into the same Django backend: `@react-oauth/google`
 * obtains the ID token, and `/api/homepage/auth-google/` verifies it server-side against this
 * client id. The two must match or every sign-in fails with "Invalid Google token".
 *
 * The fallback is deliberate — Vercel sometimes injects an empty string for an unset variable,
 * and an empty client id breaks OAuth in a way that looks like a Google outage.
 */
export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
  "662250230043-buu4u3095rvdjndealrekkbgaa6ic387.apps.googleusercontent.com";

export function Providers({ children }: { children: React.ReactNode }) {
  return <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{children}</GoogleOAuthProvider>;
}
