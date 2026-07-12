"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Clock, Menu } from "lucide-react";
import { api, type PaperPortfolio } from "@/lib/api";

// Title/subtitle per route. Longest prefix wins so /strategies/new and /strategies/[id]
// inherit the Strategies heading.
const PAGES: Array<[string, string, string]> = [
  ["/dashboard",      "Dashboard",     "Paper trading · virtual money"],
  ["/strategies/new", "New Strategy",  "Define indicators and entry logic"],
  ["/strategies",     "Strategies",    "Build, backtest and go live"],
  ["/chart",          "Charts",        "Price action, indicators & signals"],
  ["/alerts",         "Alerts",        "Signals fired by your strategies"],
  ["/intel",          "Intelligence",  "Market news & momentum"],
  ["/onboarding",     "Create",        "Describe an idea — Claude builds it"],
];

function inr(v: number) {
  return `₹${Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function AppHeader({ onMenu }: { onMenu?: () => void }) {
  const pathname = usePathname();
  const [pf, setPf]     = useState<PaperPortfolio | null>(null);
  const [time, setTime] = useState("");

  useEffect(() => {
    let alive = true;
    const load = () => api.paperPortfolio().then((p) => alive && setPf(p)).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false,
    }));
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);

  const match = PAGES.find(([p]) => pathname === p || pathname.startsWith(p + "/"));
  const [, title, sub] = match ?? ["", "AlgoBot", "Paper trading"];

  const pnl    = pf?.summary.total_pnl_inr ?? 0;
  const wallet = pf?.summary.wallet_total_inr;

  return (
    <header
      className="flex-shrink-0 flex items-center justify-between bg-surface border-b border-border"
      style={{ height: 60, position: "relative", zIndex: 5 }}
    >
      <div className="flex items-center gap-3 min-w-0 pl-4 sm:pl-6">
        <button
          onClick={onMenu}
          aria-label="Open menu"
          className="lg:hidden flex-shrink-0 -ml-1 p-1.5 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-2 transition-colors"
        >
          <Menu size={20} />
        </button>
        <div className="flex flex-col leading-[1.2] min-w-0">
          <h1 className="text-[16px] sm:text-[18px] font-bold tracking-tight text-text-primary m-0 truncate">{title}</h1>
          <span className="text-[12px] text-text-muted truncate">{sub}</span>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-[18px] flex-shrink-0 pr-4 sm:pr-6">
        <div className="hidden sm:flex flex-col items-end leading-[1.1]">
          <span className="text-[10px] font-semibold uppercase text-text-muted" style={{ letterSpacing: "0.06em" }}>
            Total P&amp;L
          </span>
          <span
            className="font-mono text-[14px] font-bold"
            style={{ color: pf ? (pnl >= 0 ? "var(--bull)" : "var(--bear)") : "var(--text-muted)" }}
          >
            {pf ? `${pnl >= 0 ? "+" : "-"}${inr(pnl)}` : "—"}
          </span>
        </div>

        <div className="hidden sm:block w-px h-[26px] bg-border" />

        <div className="hidden sm:flex flex-col items-end leading-[1.1]">
          <span className="text-[10px] font-semibold uppercase text-text-muted" style={{ letterSpacing: "0.06em" }}>
            Wallet
          </span>
          <span className="font-mono text-[14px] font-bold text-text-primary">
            {wallet === undefined ? "—" : inr(wallet)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-pill bg-surface-2 border border-border" style={{ padding: "6px 11px" }}>
          <Clock size={13} className="text-text-muted" />
          <span className="font-mono text-[12px] font-semibold text-text-primary">{time} IST</span>
        </div>
      </div>
    </header>
  );
}
