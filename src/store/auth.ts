import { create } from "zustand";
import { supabase } from "@/lib/supabase";

// The session lives in cookies and is read server-side by middleware, so there's
// no client session state to mirror here — just the two actions.
interface AuthState {
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** Resolves to true when a session exists, false when Supabase wants the email confirmed first. */
  signUpWithEmail: (email: string, password: string) => Promise<boolean>;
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

  signInWithEmail: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    // Hard nav, not router.push: the session is a cookie, and middleware only sees it on a
    // fresh request. A client-side push bounces straight back to /login.
    window.location.href = "/dashboard";
  },

  signUpWithEmail: async (email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
    // With "Confirm email" on, Supabase returns a user but no session — the account is real
    // but unusable until they click the link, so the caller has to say so rather than
    // redirecting into a page that will bounce them back.
    if (!data.session) return false;
    window.location.href = "/dashboard";
    return true;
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
