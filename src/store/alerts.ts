import { create } from "zustand";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { AlertRecord } from "@/lib/api";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
const WS_URL = BASE.replace(/^http/, "ws") + "/alerts/ws";

function playAlertSound(action: "BUY" | "SELL") {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const now = ctx.currentTime;
    // BUY: two ascending tones  |  SELL: two descending tones
    const freqs = action === "BUY" ? [660, 880] : [880, 550];
    freqs.forEach((freq, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = now + i * 0.18;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch {
    // Audio not available — silently ignore
  }
}

interface AlertsState {
  alerts: AlertRecord[];
  unread: number;
  connected: boolean;
  push: (alert: AlertRecord) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
  connect: () => () => void;
}

export const useAlertsStore = create<AlertsState>((set, get) => ({
  alerts: [],
  unread: 0,
  connected: false,

  push: (alert) => {
    set((s) => ({ alerts: [alert, ...s.alerts].slice(0, 200), unread: s.unread + 1 }));
    playAlertSound(alert.action as "BUY" | "SELL");

    // In-app toast — always visible regardless of browser permission
    const price = alert.snapshot?.price ? ` ₹${Number(alert.snapshot.price).toLocaleString("en-IN")}` : "";
    const toastFn = alert.action === "BUY" ? toast.success : toast.error;
    toastFn(`${alert.action} Signal — ${alert.symbol}${price}`, {
      description: `Strategy: ${alert.strategy_name}`,
      duration: 8000,
    });

    // OS-level browser notification (requires granted permission)
    if (Notification.permission === "granted") {
      new Notification(`${alert.action} Signal — ${alert.symbol}`, {
        body: `Strategy: ${alert.strategy_name}${price}`,
        icon: "/favicon.ico",
      });
    }
  },

  markAllRead: () => set({ unread: 0 }),

  remove: (id) =>
    set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),

  connect: () => {
    let ws: WebSocket | null = null;
    let retryTimeout: ReturnType<typeof setTimeout>;
    let closed = false;

    // The socket is per-user now, so it has to prove who it is. A WebSocket handshake can't
    // carry headers from the browser, so the (short-lived) access token goes in the query.
    const open = async () => {
      if (closed) return;
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {                       // signed out — retry rather than connect anonymously
        retryTimeout = setTimeout(open, 3000);
        return;
      }
      ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);

      ws.onopen  = () => set({ connected: true });
      ws.onclose = () => {
        set({ connected: false });
        retryTimeout = setTimeout(open, 3000);
      };
      ws.onerror = () => ws?.close();
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "alert") get().push(msg.payload);
        } catch {}
      };
    };

    open();
    return () => {
      closed = true;
      clearTimeout(retryTimeout);
      ws?.close();
    };
  },
}));
