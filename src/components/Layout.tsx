import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { useEffect } from "react";
import { useAlertsStore } from "@/store/alerts";

export function Layout() {
  useEffect(() => {
    if (Notification.permission === "default") {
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
        <Outlet />
      </main>
    </div>
  );
}
