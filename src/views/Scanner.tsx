"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, type ScanPreset, type ScanResult } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { Search, RefreshCw, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";

/**
 * "Which symbols are doing this right now?" — the opposite question to the chart page.
 *
 * Every screen here is the same indicator shape the strategy builder produces and the alert
 * evaluator runs, so a scanner hit means exactly what a strategy condition means.
 */

const UNIVERSES = [
  { id: "nse",    label: "NSE stocks" },
  { id: "crypto", label: "Crypto"     },
  { id: "all",    label: "Everything" },
];
const TIMEFRAMES = ["15m", "30m", "1h", "4h", "1d"];

/** Indicator readings, rendered the way a person would say them. */
function values(v: Record<string, number | string>) {
  return Object.entries(v)
    .filter(([k]) => k !== "price" && k !== "period")
    .map(([k, val]) => `${k.replace(/_/g, " ")} ${typeof val === "number" ? val.toLocaleString() : val}`)
    .join(" · ");
}

export default function Scanner() {
  const [presets,   setPresets]   = useState<ScanPreset[]>([]);
  const [preset,    setPreset]    = useState("oversold");
  const [universe,  setUniverse]  = useState("nse");
  const [timeframe, setTimeframe] = useState("1h");
  const [result,    setResult]    = useState<ScanResult | null>(null);
  const [busy,      setBusy]      = useState(false);

  useEffect(() => { api.scannerPresets().then(setPresets).catch(() => {}); }, []);

  const run = useCallback(async () => {
    setBusy(true);
    try {
      setResult(await api.scannerRun({ preset, universe, timeframe }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }, [preset, universe, timeframe]);

  // Run once on arrival so the page is never an empty form.
  useEffect(() => { run(); }, [run]);

  const active = presets.find(p => p.id === preset);

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto flex flex-col gap-4">
      <header>
        <h1 className="text-xl font-bold text-text-primary flex items-center gap-2">
          <Search size={18} className="text-accent" /> Scanner
        </h1>
        <p className="text-sm text-text-secondary mt-1">
          Find symbols matching a condition right now, instead of checking charts one by one.
        </p>
      </header>

      {/* Screens */}
      <div className="flex flex-wrap gap-2">
        {presets.map(p => (
          <button
            key={p.id}
            onClick={() => setPreset(p.id)}
            className={cn("px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors",
              preset === p.id
                ? "bg-accent-soft border-accent/40 text-accent"
                : "bg-surface border-border text-text-secondary hover:text-text-primary")}
          >{p.name}</button>
        ))}
      </div>

      {active && (
        <p className="text-xs text-text-secondary -mt-1">{active.blurb}</p>
      )}

      {/* Universe + timeframe */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-0.5 bg-surface border border-border rounded-lg p-0.5">
          {UNIVERSES.map(u => (
            <button
              key={u.id}
              onClick={() => setUniverse(u.id)}
              className={cn("px-2.5 py-1 rounded text-xs font-semibold transition-colors",
                universe === u.id ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
            >{u.label}</button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 bg-surface border border-border rounded-lg p-0.5">
          {TIMEFRAMES.map(tf => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={cn("px-2.5 py-1 rounded text-xs font-semibold transition-colors",
                timeframe === tf ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
            >{tf}</button>
          ))}
        </div>

        <Button variant="ghost" size="sm" disabled={busy} onClick={run}>
          <RefreshCw size={13} className={busy ? "animate-spin" : ""} />
          <span className="ml-1 text-xs font-semibold">Rescan</span>
        </Button>
      </div>

      {/* Results */}
      <div className="border border-border rounded-lg overflow-hidden">
        {busy && !result ? (
          <p className="px-4 py-8 text-sm text-text-secondary text-center">Scanning…</p>
        ) : !result || !result.hits.length ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm text-text-primary font-semibold">Nothing matches right now</p>
            <p className="text-xs text-text-secondary mt-1">
              That is a real answer, not an error — try another screen, timeframe or universe.
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-surface/60">
                {["Symbol", "Price", "Change", "Why it matched", ""].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-[11px] font-medium text-text-secondary">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.hits.map(h => (
                <tr key={h.symbol} className="border-t border-border">
                  <td className="px-3 py-2 text-sm font-semibold text-text-primary">{h.symbol}</td>
                  <td className="px-3 py-2 text-sm font-mono text-text-primary">{h.price.toLocaleString()}</td>
                  <td className={cn("px-3 py-2 text-sm font-mono",
                    h.change_pct >= 0 ? "text-bull" : "text-bear")}>
                    {h.change_pct >= 0 ? "+" : ""}{h.change_pct}%
                  </td>
                  <td className="px-3 py-2 text-xs text-text-secondary font-mono">{values(h.values)}</td>
                  <td className="px-3 py-2 text-right">
                    <Link
                      href={`/chart?symbol=${encodeURIComponent(h.symbol)}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                    >
                      Chart <ArrowUpRight size={12} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {result && (
        <p className="text-[11px] text-text-muted">
          {result.hits.length} of {result.scanned} symbols matched on the {result.timeframe} chart
          {result.skipped ? `, ${result.skipped} skipped for want of data` : ""}. A match is a
          starting point for research, not a trade.
        </p>
      )}
    </div>
  );
}
