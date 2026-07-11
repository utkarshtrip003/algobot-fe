"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, CandlestickChart, GitBranch, Bell,
  LogOut, PanelLeftClose, PanelLeftOpen, TrendingUp, Newspaper, Sparkles,
} from "lucide-react";
import { useAuthStore } from "@/store/auth";
import { useAlertsStore } from "@/store/alerts";
import { cn } from "@/lib/utils";

// ponytail: Arbitrage/External(Quiver+QuantConnect)/Paper Trading hidden for launch;
// Library folded into the Strategies page as a view tab; Portfolio merged into Dashboard.
const NAV = [
  { to: "/onboarding", icon: Sparkles,         label: "Create"        },
  { to: "/dashboard",  icon: LayoutDashboard,  label: "Dashboard"     },
  { to: "/chart",      icon: CandlestickChart, label: "Charts"        },
  { to: "/strategies", icon: GitBranch,        label: "Strategies"    },
  { to: "/intel",      icon: Newspaper,        label: "Intelligence"  },
  { to: "/alerts",     icon: Bell,             label: "Alerts"        },
];

export function Sidebar() {
  const [expanded, setExpanded] = useState(true);
  const pathname    = usePathname();
  const signOut     = useAuthStore((s) => s.signOut);
  const unread      = useAlertsStore((s) => s.unread);
  const markAllRead = useAlertsStore((s) => s.markAllRead);

  const W = expanded ? 220 : 56;

  return (
    <aside
      className="flex-shrink-0 h-screen flex flex-col border-r border-border bg-surface overflow-hidden"
      style={{ width: W, transition: "width 240ms cubic-bezier(0.4,0,0.2,1)" }}
    >
      {/* Logo */}
      <div
        className="flex items-center gap-2.5 border-b border-border-faint flex-shrink-0"
        style={{ height: 56, padding: "0 12px" }}
      >
        <div className="w-[30px] h-[30px] rounded-md bg-accent flex items-center justify-center flex-shrink-0">
          <TrendingUp size={15} className="text-white" />
        </div>
        {expanded && (
          <span className="font-bold text-text-primary text-[16px] tracking-tight whitespace-nowrap">
            Algo<span className="text-accent">Bot</span>
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col gap-0.5 overflow-hidden" style={{ padding: "10px 8px" }}>
        {NAV.map(({ to, icon: Icon, label }) => {
          const isActive = pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              href={to}
              onClick={label === "Alerts" ? markAllRead : undefined}
              title={!expanded ? label : undefined}
              className={cn(
                "relative flex items-center gap-[11px] h-[38px] rounded-sm transition-colors duration-[160ms] whitespace-nowrap",
                expanded ? "px-[11px] justify-start" : "px-0 justify-center",
                isActive
                  ? "bg-accent-soft text-accent font-semibold"
                  : "text-text-secondary hover:bg-surface-2 hover:text-text-primary font-medium"
              )}
            >
              <Icon size={18} className="flex-shrink-0" />
              {expanded && <span className="text-[13.5px]">{label}</span>}
              {label === "Alerts" && unread > 0 && (
                <span
                  className={cn(
                    "inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-pill font-mono font-bold bg-bear text-white",
                    expanded ? "ml-auto" : "absolute top-1 right-1.5",
                  )}
                  style={{ fontSize: 10 }}
                >
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="flex flex-col gap-2 border-t border-border-faint flex-shrink-0" style={{ padding: "10px 8px" }}>
        {/* Sign out */}
        <button
          onClick={signOut}
          title={!expanded ? "Sign out" : undefined}
          className={cn(
            "flex items-center gap-[11px] h-[34px] rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors duration-[160ms]",
            expanded ? "px-[11px] justify-start" : "justify-center"
          )}
        >
          <LogOut size={18} className="flex-shrink-0" />
          {expanded && <span className="text-[13px]">Sign out</span>}
        </button>

        {/* Collapse toggle */}
        <button
          onClick={() => setExpanded((e) => !e)}
          title={expanded ? "Collapse" : "Expand"}
          className={cn(
            "flex items-center gap-[11px] h-[34px] rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors duration-[160ms]",
            expanded ? "px-[11px] justify-start" : "justify-center"
          )}
        >
          {expanded
            ? <PanelLeftClose size={18} className="flex-shrink-0" />
            : <PanelLeftOpen  size={18} className="flex-shrink-0" />
          }
          {expanded && <span className="text-[13px]">Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
