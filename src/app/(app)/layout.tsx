"use client";
import { useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { useAlertsStore } from "@/store/alerts";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
    // Access connect directly from store state — avoids unstable selector dep
    const disconnect = useAlertsStore.getState().connect();
    return disconnect;
  }, []); // run once on mount

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--bg-base)" }}>
      <Sidebar />
      <main className="flex-1 overflow-auto min-h-0 flex flex-col">
        {children}
      </main>
    </div>
  );
}
