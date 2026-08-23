"use client";
import { GoogleLogin } from "@react-oauth/google";
import type { CredentialResponse } from "@react-oauth/google";
import { toast } from "sonner";

/**
 * Google's own button, via `@react-oauth/google` — the same library and the same backend
 * endpoint astroai uses, so both products sign into one Django identity.
 *
 * The library only obtains the ID token; `/api/homepage/auth-google/` is what verifies it and
 * issues the DRF token. That is why there is no OAuth callback route in this app.
 */
export function GoogleSignIn({ onCredential }: { onCredential: (credential: string) => void }) {
  return (
    <div className="flex justify-center">
      <GoogleLogin
        onSuccess={(r: CredentialResponse) => {
          if (r.credential) onCredential(r.credential);
          else toast.error("Google did not return a credential");
        }}
        onError={() => toast.error("Google sign-in failed")}
        useOneTap={false}
        theme="filled_black"
        size="large"
        text="signin_with"
        shape="rectangular"
        width={320}
      />
    </div>
  );
}
