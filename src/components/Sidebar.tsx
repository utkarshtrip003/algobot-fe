"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, CandlestickChart, GitBranch, Bell, Search,
  LogOut, PanelLeftClose, PanelLeftOpen, Newspaper, Sparkles, Plus, Link2, MessageSquarePlus,
} from "lucide-react";
import { useAuthStore } from "@/store/auth";
import { useAlertsStore } from "@/store/alerts";
import { useSession } from "@/lib/useSession";
import { Logo, Wordmark } from "@/components/Logo";
import { FeedbackModal } from "@/components/FeedbackModal";
import { cn } from "@/lib/utils";

// ponytail: Arbitrage/External(Quiver+QuantConnect)/Paper Trading hidden for launch;
// Library folded into the Strategies page as a view tab; Portfolio merged into Dashboard.
const TRADING = [
  { to: "/dashboard",  icon: LayoutDashboard,  label: "Dashboard"    },
  { to: "/strategies", icon: GitBranch,        label: "Strategies"   },
  { to: "/chart",      icon: CandlestickChart, label: "Charts"       },
  { to: "/scanner",    icon: Search,           label: "Scanner"      },
  { to: "/alerts",     icon: Bell,             label: "Alerts"       },
];
const RESEARCH = [
  { to: "/intel",      icon: Newspaper,        label: "Intelligence" },
  // ponytail: Brokers (exchange connectors) hidden for all users — real-money trading is off.
  // Restore this line to re-expose the connector page.
];

export function Sidebar({ drawerOpen = false, onClose }: { drawerOpen?: boolean; onClose?: () => void } = {}) {
  const [expanded, setExpanded] = useState(true);
  // Restored after mount, not during render: localStorage does not exist on the server.
  useEffect(() => {
    try { if (localStorage.getItem("algobot.sidebar") === "collapsed") setExpanded(false); }
    catch { /* private mode — the default is fine */ }
  }, []);
  const toggleExpanded = () => setExpanded(e => {
    try { localStorage.setItem("algobot.sidebar", e ? "collapsed" : "expanded"); } catch {}
    return !e;
  });
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const pathname    = usePathname();
  const signOut     = useAuthStore((s) => s.signOut);
  const unread      = useAlertsStore((s) => s.unread);
  const markAllRead = useAlertsStore((s) => s.markAllRead);
  const user        = useSession();

  const W = expanded ? 236 : 60;

  const email   = user?.email ?? "";
  const name    = user?.full_name || user?.user_name || user?.phone_number || email.split("@")[0] || "Trader";
  const initials = name.split(/[\s.]+/).filter(Boolean).slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase()).join("") || "AB";

  function NavItem({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
    const isActive = pathname === to || pathname.startsWith(to + "/");
    return (
      <Link
        key={to}
        href={to}
        onClick={label === "Alerts" ? markAllRead : undefined}
        title={!expanded ? label : undefined}
        className={cn(
          "relative flex items-center gap-[11px] h-[38px] rounded-md transition-colors duration-[160ms] whitespace-nowrap",
          expanded ? "px-[11px] justify-start" : "px-0 justify-center",
          isActive
            ? "bg-accent-soft text-accent font-semibold"
            : "text-text-secondary hover:bg-surface-2 hover:text-text-primary font-medium",
        )}
      >
        <Icon size={17} className="flex-shrink-0" />
        {expanded && <span className="text-[13.5px]">{label}</span>}
        {label === "Alerts" && unread > 0 && (
          <span
            className={cn(
              "inline-flex items-center justify-center min-w-[18px] h-[18px] px-[5px] rounded-pill font-mono font-bold bg-bear text-white",
              expanded ? "ml-auto" : "absolute top-1 right-1.5",
            )}
            style={{ fontSize: 10 }}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    );
  }

  return (
    <aside
      className={cn(
        "h-screen flex flex-col border-r border-border bg-surface overflow-hidden",
        // lg+: part of the flex row. Below lg: fixed drawer that slides in over the content.
        "fixed inset-y-0 left-0 z-50 lg:static lg:z-auto lg:flex-shrink-0 lg:translate-x-0",
        drawerOpen ? "translate-x-0" : "-translate-x-full",
      )}
      style={{
        width: W,
        transition: "width 240ms cubic-bezier(0.4,0,0.2,1), transform 240ms cubic-bezier(0.4,0,0.2,1)",
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center gap-2.5 border-b border-border-faint flex-shrink-0"
        style={{ height: 60, padding: expanded ? "0 18px" : "0 14px" }}
      >
        <Logo size={30} />
        {expanded && (
          <div className="flex flex-col leading-[1.05] whitespace-nowrap">
            <Wordmark className="text-[15px]" />
            <span className="text-[10.5px] font-medium text-text-muted">Trading engine</span>
          </div>
        )}
      </div>

      {/* Primary CTA */}
      <div style={{ padding: expanded ? "14px 14px 6px" : "12px 10px 4px" }}>
        <Link
          href="/onboarding"
          title={!expanded ? "New Strategy" : undefined}
          className="flex items-center justify-center gap-[7px] h-[38px] rounded-lg bg-accent border border-accent text-text-on-accent text-[13px] font-semibold hover:bg-accent-hover transition-colors duration-[160ms]"
        >
          {expanded ? <><Sparkles size={15} /> New Strategy</> : <Plus size={16} />}
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col gap-0.5 overflow-y-auto" style={{ padding: expanded ? "8px 12px" : "8px 10px" }}>
        {expanded && (
          <div className="text-[10px] font-bold uppercase text-text-muted" style={{ letterSpacing: "0.1em", padding: "10px 10px 6px" }}>
            Trading
          </div>
        )}
        {TRADING.map((n) => <NavItem key={n.to} {...n} />)}

        {expanded && (
          <div className="text-[10px] font-bold uppercase text-text-muted" style={{ letterSpacing: "0.1em", padding: "14px 10px 6px" }}>
            Research
          </div>
        )}
        {RESEARCH.map((n) => <NavItem key={n.to} {...n} />)}

        {/* Feedback — a button (opens a modal), styled like a nav item. */}
        <button
          onClick={() => setFeedbackOpen(true)}
          title={!expanded ? "Feedback" : undefined}
          className={cn(
            "relative flex items-center gap-[11px] h-[38px] w-full rounded-md transition-colors duration-[160ms] whitespace-nowrap",
            expanded ? "px-[11px] justify-start" : "px-0 justify-center",
            "text-text-secondary hover:bg-surface-2 hover:text-text-primary font-medium",
          )}
        >
          <MessageSquarePlus size={17} className="flex-shrink-0" />
          {expanded && <span className="text-[13.5px]">Feedback</span>}
        </button>
      </nav>

      {/* Footer */}
      <div className="flex flex-col gap-2.5 border-t border-border-faint flex-shrink-0" style={{ padding: 12 }}>
        {/* Live feed status */}
        {expanded ? (
          <div className="flex items-center gap-[9px] rounded-lg bg-surface-2 border border-border" style={{ padding: "9px 11px" }}>
            <span className="relative w-[9px] h-[9px] flex-shrink-0">
              <span className="absolute inset-0 rounded-full bg-online opacity-50 animate-ping-slow" />
              <span className="absolute inset-0 rounded-full bg-online" />
            </span>
            <div className="flex flex-col leading-[1.15] min-w-0">
              <span className="text-[12px] font-semibold text-text-primary">Live feed</span>
              <span className="font-mono text-[10.5px] text-text-muted">Paper engine</span>
            </div>
            <span
              className="ml-auto text-[10px] font-bold rounded-sm"
              style={{ color: "var(--warning)", background: "var(--warning-soft)", padding: "2px 6px", letterSpacing: "0.04em" }}
            >
              PAPER
            </span>
          </div>
        ) : (
          <div className="flex justify-center" title="Live feed · paper">
            <span className="relative w-[9px] h-[9px]">
              <span className="absolute inset-0 rounded-full bg-online opacity-50 animate-ping-slow" />
              <span className="absolute inset-0 rounded-full bg-online" />
            </span>
          </div>
        )}

        {/* User + sign out */}
        <div className={cn("flex items-center gap-[9px]", expanded ? "px-1" : "justify-center")}>
          <div className="w-7 h-7 rounded-pill bg-accent text-text-on-accent flex items-center justify-center text-[12px] font-semibold flex-shrink-0">
            {initials}
          </div>
          {expanded && (
            <div className="flex flex-col leading-[1.15] min-w-0">
              <span className="text-[12.5px] font-semibold text-text-primary truncate">{name}</span>
              <span className="text-[10.5px] text-text-muted truncate">{email}</span>
            </div>
          )}
          {expanded && (
            <button
              onClick={signOut}
              title="Sign out"
              className="ml-auto text-text-muted hover:text-text-primary transition-colors duration-[160ms]"
            >
              <LogOut size={15} />
            </button>
          )}
        </div>
        {!expanded && (
          <button
            onClick={signOut}
            title="Sign out"
            className="flex items-center justify-center h-[30px] rounded-md text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors duration-[160ms]"
          >
            <LogOut size={17} />
          </button>
        )}

        {/* Collapse toggle */}
        <button
          onClick={toggleExpanded}
          title={expanded ? "Collapse" : "Expand"}
          className={cn(
            "flex items-center gap-[11px] h-[30px] rounded-md text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors duration-[160ms]",
            expanded ? "px-[7px] justify-start" : "justify-center",
          )}
        >
          {expanded
            ? <PanelLeftClose size={16} className="flex-shrink-0" />
            : <PanelLeftOpen  size={16} className="flex-shrink-0" />
          }
          {expanded && <span className="text-[12.5px]">Collapse</span>}
        </button>
      </div>

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </aside>
  );
}
