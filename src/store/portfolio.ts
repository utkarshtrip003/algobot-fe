"use client";
import { useEffect } from "react";
import { create } from "zustand";
import { api, type PaperPortfolio } from "@/lib/api";

interface PortfolioState {
  pf: PaperPortfolio | null;
  loading: boolean;
  refresh: () => Promise<void>;
}

export const usePortfolioStore = create<PortfolioState>((set) => ({
  pf: null,
  loading: true,
  refresh: async () => {
    try {
      set({ pf: await api.paperPortfolio() });
    } catch {
      // keep the last good snapshot rather than blanking the UI on a transient failure
    } finally {
      set({ loading: false });
    }
  },
}));

// ONE poll no matter how many components subscribe. Before this, the header and the dashboard
// each ran their own 30s timer and fetched /paper/portfolio twice on every tick.
let subscribers = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export function usePortfolio() {
  useEffect(() => {
    if (subscribers++ === 0) {
      usePortfolioStore.getState().refresh();
      timer = setInterval(() => usePortfolioStore.getState().refresh(), 30_000);
    }
    return () => {
      if (--subscribers === 0 && timer) clearInterval(timer);
    };
  }, []);

  return usePortfolioStore();
}
