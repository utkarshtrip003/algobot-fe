import { create } from "zustand";
import { requestOtp, signInWithGoogle, signOut as clearSession, verifyOtp } from "@/lib/auth";

// The session is a cookie holding innovest's DRF token, so there is no client session object
// to mirror here — just the actions.
interface AuthState {
  requestOtp: (phoneNumber: string) => Promise<void>;
  verifyOtp: (phoneNumber: string, otp: string, fullName?: string) => Promise<void>;
  signInWithGoogle: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>(() => ({
  requestOtp: async (phoneNumber) => { await requestOtp(phoneNumber); },

  verifyOtp: async (phoneNumber, otp, fullName = "") => {
    await verifyOtp(phoneNumber, otp, fullName);
    // Hard nav, not router.push: middleware reads the cookie server-side and only sees it on
    // a fresh request. A client-side push bounces straight back to /login.
    window.location.href = "/dashboard";
  },

  signInWithGoogle: async (credential) => {
    await signInWithGoogle(credential);
    window.location.href = "/dashboard";
  },

  signOut: async () => { clearSession(); },
}));
