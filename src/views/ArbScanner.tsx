import { useState } from "react";
import { api, type ArbScan } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ArrowRight, Search, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const EXAMPLES = ["ethereum", "usd-coin", "chainlink", "dai", "wrapped-bitcoin"];

export default function ArbScanner() {
  const [token, setToken] = useState("ethereum");
  const [size, setSize] = useState("1000");
  const [gas, setGas] = useState("6");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ArbScan | null>(null);

  async function scan() {
    setLoading(true);
    try {
      const d = await api.arbScan(token.trim().toLowerCase(), Number(size) || 1000, Number(gas) || 6);
      setData(d);
    } catch (e: any) {
      toast.error(e?.message || "Scan failed — check the token id");
    } finally {
      setLoading(false);
    }
  }

  const o = data?.opportunity;

  return (
    <div className="p-5 min-h-full flex flex-col gap-4" style={{ background: "var(--bg-base)" }}>
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-text-primary">DEX Arbitrage Scanner</h1>
        <p className="text-[13px] text-text-muted mt-0.5">Detect cross-venue price spreads and simulate the round-trip.</p>
      </div>

      {/* Honest banner */}
      <div className="flex items-start gap-2.5 rounded-md border border-bear-border bg-bear-soft px-4 py-2.5">
        <AlertTriangle size={15} className="text-bear flex-shrink-0 mt-0.5" />
        <div className="text-[12px] text-text-secondary leading-relaxed">
          <span className="font-semibold text-bear">Simulation only.</span> This detects real price
          differences across venues and estimates profit after fees + gas. It does <b>not</b> use a wallet,
          smart contract, or on-chain execution — and it ignores slippage, liquidity depth, and MEV/front-running,
          which usually erase small spreads in reality.
        </div>
      </div>

      {/* Controls */}
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">Token (CoinGecko id)</label>
            <input value={token} onChange={(e) => setToken(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && scan()}
              className="w-full mt-1 h-10 px-3 rounded-md border border-border-strong bg-surface-2 text-[14px] text-text-primary focus:outline-none focus:border-accent" />
          </div>
          <div className="w-[120px]">
            <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">Size ($)</label>
            <input value={size} onChange={(e) => setSize(e.target.value)} type="number"
              className="w-full mt-1 h-10 px-3 rounded-md border border-border-strong bg-surface-2 text-[14px] text-text-primary focus:outline-none focus:border-accent" />
          </div>
          <div className="w-[110px]">
            <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">Gas ($)</label>
            <input value={gas} onChange={(e) => setGas(e.target.value)} type="number"
              className="w-full mt-1 h-10 px-3 rounded-md border border-border-strong bg-surface-2 text-[14px] text-text-primary focus:outline-none focus:border-accent" />
          </div>
          <Button size="lg" onClick={scan} disabled={loading}><Search size={15} /> {loading ? "Scanning…" : "Scan"}</Button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setToken(ex)}
              className="text-[11.5px] px-2.5 py-1 rounded-full border border-border text-text-secondary hover:border-accent hover:text-accent transition-colors font-mono">{ex}</button>
          ))}
        </div>
      </Card>

      {/* Opportunity */}
      {data && (o ? (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <span className="text-[13px] font-semibold text-text-primary">Best round-trip · {data.token}</span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={o.profitable ? { background: "var(--bull-soft)", color: "var(--bull)" } : { background: "var(--bear-soft)", color: "var(--bear)" }}>
              {o.profitable ? "PROFITABLE" : "NOT PROFITABLE"}
            </span>
          </div>
          <div className="flex items-center justify-center gap-4 mb-5">
            <div className="text-center">
              <div className="text-[10px] text-text-muted uppercase">Buy</div>
              <div className="text-[14px] font-semibold text-text-primary">{o.buy_venue}</div>
              <div className="font-mono text-[13px] text-text-secondary">${o.buy_price}</div>
              <div className="text-[9px] mt-0.5" style={{ color: o.buy_is_dex ? "var(--accent)" : "var(--text-disabled)" }}>{o.buy_is_dex ? "DEX" : "CEX"}</div>
            </div>
            <ArrowRight size={18} className="text-text-muted" />
            <div className="text-center">
              <div className="text-[10px] text-text-muted uppercase">Sell</div>
              <div className="text-[14px] font-semibold text-text-primary">{o.sell_venue}</div>
              <div className="font-mono text-[13px] text-text-secondary">${o.sell_price}</div>
              <div className="text-[9px] mt-0.5" style={{ color: o.sell_is_dex ? "var(--accent)" : "var(--text-disabled)" }}>{o.sell_is_dex ? "DEX" : "CEX"}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {[
              { l: "Spread", v: `${o.spread_pct}%` },
              { l: "Gross", v: `+$${o.gross_profit_usd}` },
              { l: "Fees + Gas", v: `−$${(o.dex_fees_usd + o.gas_usd).toFixed(2)}` },
              { l: "Net", v: `${o.net_profit_usd >= 0 ? "+" : ""}$${o.net_profit_usd}`, tone: o.net_profit_usd >= 0 ? "bull" : "bear" },
            ].map((s) => (
              <div key={s.l} className="rounded-md border border-border p-2.5">
                <div className="text-[15px] font-bold font-mono" style={{ color: s.tone === "bull" ? "var(--bull)" : s.tone === "bear" ? "var(--bear)" : "var(--text-primary)" }}>{s.v}</div>
                <div className="text-[10px] text-text-muted uppercase mt-0.5">{s.l}</div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card><div className="text-[13px] text-text-muted py-4 text-center">{data.note ?? "No comparable venues found."}</div></Card>
      ))}

      {/* Venues */}
      {data && data.venues.length > 0 && (
        <Card>
          <div className="text-[13px] font-semibold text-text-primary mb-3">Venues · {data.venues.length}</div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
            {data.venues.map((v, i) => (
              <div key={i} className="flex items-center justify-between py-1 border-b border-border-faint text-[12.5px]">
                <span className="flex items-center gap-2 text-text-secondary truncate">
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={v.is_dex ? { background: "var(--accent-soft)", color: "var(--accent)" } : { background: "var(--surface-2)", color: "var(--text-disabled)" }}>{v.is_dex ? "DEX" : "CEX"}</span>
                  <span className="truncate">{v.venue}</span>
                </span>
                <span className="font-mono text-text-primary">${v.price}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
