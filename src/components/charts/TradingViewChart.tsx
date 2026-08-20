"use client";
import { useEffect, useRef, useState } from "react";

/**
 * TradingView Advanced Charts, wired to our own UDF datafeed (`/udf/*` on the backend).
 *
 * Why this exists alongside TradingChart: hand-drawn tools are the one part of charting where
 * building our own loses badly. Ours places a shape and forgets it — no dragging an endpoint
 * later, no restyling, nothing that survives a reload. Advanced Charts does all of that, and
 * its shape API (`createShape`, `createMultipointShape`) can carry our AI levels and pattern
 * markers across, so adopting it does not mean giving them up.
 *
 * The library is NOT in this repo and cannot be: TradingView distributes it after you request
 * access, under a licence for publicly-accessible free services. Drop the unpacked
 * `charting_library/` folder into `public/` and this renders; until then it says so rather
 * than showing an empty box. See docs/tradingview.md.
 */

const LIB = "/charting_library/charting_library.js";

declare global {
  interface Window { TradingView?: any; Datafeeds?: any }
}

export function TradingViewChart({
  symbol,
  interval = "5",
  onReady,
}: {
  symbol: string;
  /** A TradingView resolution: 1, 5, 15, 30, 60, 240, 1D. */
  interval?: string;
  onReady?: (widget: any) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<any>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const boot = () => {
      if (cancelled || !host.current || !window.TradingView?.widget) return;
      const base = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

      widgetRef.current = new window.TradingView.widget({
        container: host.current,
        library_path: "/charting_library/",
        // UDFCompatibleDatafeed ships with the library bundle (datafeeds/udf/).
        datafeed: new window.Datafeeds.UDFCompatibleDatafeed(`${base}/udf`, undefined, {
          maxResponseLength: 1000,
          expectedOrder: "latestFirst",
        }),
        symbol,
        interval,
        theme: "dark",
        autosize: true,
        timezone: "Asia/Kolkata",
        // Everything a chartist expects to find, left on: drawings, magnet, templates.
        disabled_features: ["use_localstorage_for_settings", "header_symbol_search"],
        enabled_features: ["side_toolbar_in_fullscreen_mode", "hide_left_toolbar_by_default"],
      });
      widgetRef.current.onChartReady?.(() => onReady?.(widgetRef.current));
    };

    if (window.TradingView?.widget) { boot(); return; }

    // Loaded by hand rather than with next/script: the file only exists once someone has
    // downloaded the library, and a missing <Script> fails silently.
    const el = document.createElement("script");
    el.src = LIB;
    el.async = true;
    el.onload = boot;
    el.onerror = () => { if (!cancelled) setMissing(true); };
    document.head.appendChild(el);

    return () => {
      cancelled = true;
      try { widgetRef.current?.remove?.(); } catch { /* already torn down */ }
    };
  }, [symbol, interval, onReady]);

  if (missing) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="max-w-md text-sm leading-relaxed text-text-secondary">
          <p className="font-semibold text-text-primary mb-1">TradingView library not installed</p>
          <p>
            Advanced Charts is distributed by TradingView after you request access, so it is not
            committed here. Unpack it into <code className="text-text-primary">public/charting_library/</code>{" "}
            and this chart appears — the datafeed it reads is already live at{" "}
            <code className="text-text-primary">/udf</code>.
          </p>
          <p className="mt-2">See <code className="text-text-primary">docs/tradingview.md</code>.</p>
        </div>
      </div>
    );
  }

  return <div ref={host} className="w-full h-full" />;
}
