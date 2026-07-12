"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { AppHeader } from "@/components/AppHeader";
import { useAlertsStore } from "@/store/alerts";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Below lg the sidebar is an off-canvas drawer; at lg+ it's always in the flow.
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
    // Access connect directly from store state — avoids unstable selector dep
    const disconnect = useAlertsStore.getState().connect();
    return disconnect;
  }, []); // run once on mount

  // Navigating on mobile should close the drawer, not leave it covering the page.
  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg-base)" }}>
      {/* Scrim — only rendered while the drawer is open on small screens */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          aria-hidden
        />
      )}

      <Sidebar drawerOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <main className="flex-1 min-w-0 flex flex-col h-full">
        <AppHeader onMenu={() => setDrawerOpen(true)} />
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col">
          {children}
        </div>
      </main>
    </div>
  );
}
