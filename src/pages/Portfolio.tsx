import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type PaperPortfolio } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Sparkles, TrendingUp } from "lucide-react";

function Stat({ label, value, tone }: { label: string; value: string; tone?: "bull" | "bear" }) {
  const color = tone === "bull" ? "var(--bull)" : tone === "bear" ? "var(--bear)" : "var(--text-primary)";
  return (
    <div className="flex-1 min-w-[120px]">
      <div className="text-[22px] font-bold leading-none" style={{ color }}>{value}</div>
      <div className="text-[11px] text-text-muted mt-1.5 uppercase tracking-wide">{label}</div>
    </div>
  );
}

function EquityChart({ data }: { data: { ts: string; value: number }[] }) {
  if (data.length < 2) return null;
  const vals = data.map((d) => d.value);
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  const range = max - min || 1;
  const up = vals[vals.length - 1] >= 0;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${40 - ((v - min) / range) * 38}`).join(" ");
  const zeroY = 40 - ((0 - min) / range) * 38;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-24">
      <line x1="0" y1={zeroY} x2="100" y2={zeroY} stroke="var(--border)" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
      <polyline points={pts} fill="none" stroke={up ? "var(--bull)" : "var(--bear)"} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function Portfolio() {
  const [data, setData] = useState<PaperPortfolio | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = () => api.paperPortfolio().then((d) => { if (alive) setData(d); }).catch(() => {}).finally(() => alive && setLoading(false));
    load();
    const t = setInterval(load, 30_000); // refresh every 30s for a live feel
    return () => { alive = false; clearInterval(t); };
  }, []);

  const s = data?.summary;
  const pnl = s?.total_pnl_inr ?? 0;
  const inr = (v: number) => `₹${Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  return (
    <div className="p-5 min-h-full" style={{ background: "var(--bg-base)" }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-text-primary">Portfolio</h1>
          <p className="text-[13px] text-text-muted mt-1">Paper trading{s?.total_alloc_inr ? ` · ${inr(s.total_alloc_inr)} allocated` : ""}</p>
        </div>
        <Link to="/onboarding"><Button size="sm"><Sparkles size={15} /> New strategy</Button></Link>
      </div>

      {loading ? (
        <div className="h-40 bg-surface border border-border rounded-md animate-pulse" />
      ) : !data || (s && s.closed_trades === 0 && s.open_positions === 0) ? (
        <Card padding="none">
          <div className="flex flex-col items-center py-16 text-center">
            <div className="w-14 h-14 rounded-lg bg-surface-2 border border-border flex items-center justify-center mb-4">
              <TrendingUp size={24} className="text-text-muted" />
            </div>
            <div className="text-[15px] font-semibold text-text-primary">No paper trades yet</div>
            <div className="text-[13px] text-text-muted mt-1.5 mb-5 max-w-[320px]">
              Create a strategy and hit <span className="font-medium text-text-secondary">Execute</span> — it'll
              auto-trade on paper and your fills will show up here.
            </div>
            <Link to="/onboarding"><Button size="sm"><Sparkles size={14} /> Create a strategy</Button></Link>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Summary + equity */}
          <Card>
            <div className="flex flex-wrap gap-5">
              <Stat label="Total P&L" value={`${pnl >= 0 ? "+" : "-"}${inr(pnl)}`} tone={pnl >= 0 ? "bull" : "bear"} />
              <Stat label="Return" value={`${(s?.total_pnl_pct ?? 0) >= 0 ? "+" : ""}${s?.total_pnl_pct?.toFixed(1)}%`} tone={(s?.total_pnl_pct ?? 0) >= 0 ? "bull" : "bear"} />
              <Stat label="Win rate" value={`${s?.win_rate?.toFixed(0)}%`} />
              <Stat label="Closed trades" value={`${s?.closed_trades}`} />
              <Stat label="Open positions" value={`${s?.open_positions}`} />
            </div>
            {data.equity.length > 1 && <div className="mt-4"><EquityChart data={data.equity} /></div>}
          </Card>

          {/* Open positions */}
          {data.open_positions.length > 0 && (
            <Card>
              <div className="text-[13px] font-semibold text-text-primary mb-3">Open positions</div>
              <div className="flex flex-col gap-2">
                {data.open_positions.map((p) => (
                  <div key={p.strategy_id} className="flex items-center justify-between text-[13px] border-b border-border-faint pb-2 last:border-0">
                    <span className="text-text-primary truncate">{p.name ?? p.symbol} <span className="font-mono text-[10px] font-bold" style={{ color: p.side === "SHORT" ? "var(--bear)" : "var(--bull)" }}>{p.side}</span></span>
                    <span className="font-mono text-text-secondary">{p.symbol} · {p.units} @ {p.entry_price}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Trade log */}
          <Card>
            <div className="text-[13px] font-semibold text-text-primary mb-3">Recent trades</div>
            {data.trades.length === 0 ? (
              <div className="text-[12px] text-text-muted py-2">No closed trades yet — positions are still open.</div>
            ) : (
              <div className="flex flex-col">
                {data.trades.map((t, i) => {
                  const up = (t.pnl_inr ?? 0) >= 0;
                  return (
                    <div key={i} className="grid items-center py-2 border-b border-border-faint last:border-0" style={{ gridTemplateColumns: "1.6fr 1fr 0.8fr 0.9fr", gap: 10 }}>
                      <span className="text-[12.5px] text-text-primary truncate">{t.strategy_name ?? t.symbol} <span className="font-mono text-[10px] font-bold" style={{ color: t.side === "SHORT" ? "var(--bear)" : "var(--bull)" }}>{t.side}</span></span>
                      <span className="font-mono text-[11.5px] text-text-muted">{t.entry_price} → {t.exit_price}</span>
                      <span className="text-[10px] text-text-muted uppercase">{t.reason}</span>
                      <span className="text-right font-mono text-[12.5px] font-semibold" style={{ color: up ? "var(--bull)" : "var(--bear)" }}>
                        {up ? "+" : ""}{t.pnl_pct?.toFixed(1)}% · {up ? "+" : "-"}{inr(t.pnl_inr)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
