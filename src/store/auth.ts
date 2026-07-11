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
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
  },

  signOut: async () => {
    await supabase.auth.signOut();
    // Hard nav, not router.push: forces middleware to re-run against the now-cleared cookies.
    window.location.href = "/";
  },
}));
