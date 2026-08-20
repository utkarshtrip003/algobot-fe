"use client";
import { useEffect, useRef } from "react";

/**
 * Google's own sign-in button, rendered by Google Identity Services.
 *
 * We no longer run the OAuth redirect ourselves — innovest's `/api/homepage/auth-google/`
 * verifies the ID token server-side against its own client id, so the browser's only job is to
 * obtain that token. That also means no callback route and no PKCE dance to maintain here.
 *
 * Renders nothing when the client id is unset rather than a button that cannot work.
 */
export function GoogleSignIn({
  onCredential,
  text = "signin_with",
}: {
  onCredential: (credential: string) => void;
  text?: "signin_with" | "continue_with";
}) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId || !host.current) return;

    const render = () => {
      const google = (window as any).google;
      if (!google?.accounts?.id || !host.current) return;
      google.accounts.id.initialize({
        client_id: clientId,
        callback: (r: { credential: string }) => cb.current(r.credential),
      });
      google.accounts.id.renderButton(host.current, {
        theme: "filled_black", size: "large", width: 320, text,
      });
    };

    if ((window as any).google?.accounts?.id) { render(); return; }
    const el = document.createElement("script");
    el.src = "https://accounts.google.com/gsi/client";
    el.async = true;
    el.onload = render;
    document.head.appendChild(el);
  }, [clientId, text]);

  if (!clientId) return null;
  return <div ref={host} className="flex justify-center" />;
}
