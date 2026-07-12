import { create } from "zustand";
import { supabase } from "@/lib/supabase";

// The session lives in cookies and is read server-side by middleware, so there's
// no client session state to mirror here — just the two actions.
interface AuthState {
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>(() => ({
  signInWithGoogle: async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // Without this Google silently reuses the still-signed-in account and
        // never shows a chooser, so signing out looks like it did nothing.
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) throw error;
  },

  signOut: async () => {
    // scope: "local" — the default is "global", which revokes every refresh token for the
    // user, so signing out in one browser also signs them out on their phone and every
    // other tab. Sign out this browser only.
    await supabase.auth.signOut({ scope: "local" });
    // Hard nav, not router.push: forces middleware to re-run against the now-cleared cookies.
    window.location.href = "/";
  },
}));
