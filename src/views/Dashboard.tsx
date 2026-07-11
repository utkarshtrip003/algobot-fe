"use client";
import { useEffect, useState } from "react";
import { api, type PaperPortfolio, type Strategy } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TrendingUp, TrendingDown, GitBranch, Percent, Wallet, Sparkles, Briefcase, Coins } from "lucide-react";
import Link from "next/link";

function Sparkline({ points, up }: { points: number[]; up: boolean }) {
  const w = 560, h = 90;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const step = w / (points.length - 1);
  const coords = points.map((p, i) => [i * step, h - ((p - min) / span) * (h - 10) - 5]);
  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c[0].toFixed(1)} ${c[1].toFixed(1)}`).join(" ");
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  const stroke = up ? "var(--bull)" : "var(--bear)";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: "100%", height: h, display: "block" }}>
      <defs>
        <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={up ? "rgba(8,153,129,0.20)" : "rgba(239,68,68,0.18)"} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark-grad)" />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function StatCard({ label, value, sub, icon: Icon, tone, accent }: {
  label: string; value: string; sub?: string; icon: any; tone?: "bull" | "bear"; accent?: boolean;
}) {
  const color = tone === "bull" ? "var(--bull)" : tone === "bear" ? "var(--bear)" : accent ? "var(--accent)" : "var(--text-primary)";
  return (
    <Card padding="md">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide" style={{ letterSpacing: "0.06em" }}>{label}</span>
        <span className={`flex items-center justify-center w-8 h-8 rounded-sm ${accent ? "bg-accent-soft text-accent" : "bg-surface-2 text-text-muted"}`}><Icon size={16} /></span>
      </div>
      <div className="text-[28px] font-bold font-mono leading-none tracking-tight" style={{ color }}>{value}</div>
      {sub && <div className="text-[12px] mt-1.5 font-medium text-text-muted">{sub}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const [pf, setPf] = useState<PaperPortfolio | null>(null);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllTrades, setShowAllTrades] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([api.paperPortfolio().catch(() => null), api.listStrategies().catch(() => [])])
        .then(([p, s]) => { if (!alive) return; if (p) setPf(p); setStrategies(s); })
        .finally(() => alive && setLoading(false));
    };
    load();
    const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const s = pf?.summary;
  const pnl = s?.total_pnl_inr ?? 0;
  const up = pnl >= 0;
  const activeCount = strategies.filter((x) => x.is_active).length;
  const liveCount = strategies.filter((x) => x.auto_execute).length;
  const equityPts = pf ? [0, ...pf.equity.map((e) => e.value)] : [0];
  const hasActivity = !!(s && (s.closed_trades > 0 || s.open_positions > 0));
  const inr = (v: number) => `₹${Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  const signed = (v: number) => `${v >= 0 ? "+" : "-"}${inr(v)}`;

  return (
    <div className="p-5 flex flex-col gap-4 min-h-full" style={{ background: "var(--bg-base)" }}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-text-primary">Dashboard</h1>
          <p className="text-[13px] text-text-muted mt-0.5">Paper trading · virtual money</p>
        </div>
        <Link href="/onboarding"><Button size="sm"><Sparkles size={15} /> New strategy</Button></Link>
      </div>

      {/* Wallet row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="Wallet Balance" icon={Wallet} accent
          value={loading ? "—" : inr(s?.wallet_total_inr ?? 1_000_000)}
          sub="total paper money" />
        <StatCard label="Invested" icon={Briefcase}
          value={loading ? "—" : inr(s?.wallet_locked_inr ?? 0)}
          sub={`in ${liveCount} live ${liveCount === 1 ? "strategy" : "strategies"}`} />
        <StatCard label="Available" icon={Coins}
          value={loading ? "—" : inr(s?.wallet_available_inr ?? 1_000_000)}
          sub="free to allocate" />
        <StatCard label="Total P&L" icon={up ? TrendingUp : TrendingDown} tone={up ? "bull" : "bear"}
          value={loading ? "—" : signed(pnl)}
          sub={loading ? undefined : `${(s?.total_pnl_pct ?? 0) >= 0 ? "+" : ""}${(s?.total_pnl_pct ?? 0).toFixed(1)}% return`} />
      </div>

      {/* Operational row */}
      <div className="grid grid-cols-3 gap-3.5">
        <StatCard label="Active Strategies" icon={GitBranch} value={loading ? "—" : String(activeCount)}
          sub={`${strategies.length} total`} />
        <StatCard label="Win Rate" icon={Percent} value={loading ? "—" : `${s?.win_rate?.toFixed(0) ?? 0}%`}
          sub={`${s?.closed_trades ?? 0} closed`} />
        <StatCard label="Open Positions" icon={Wallet} value={loading ? "—" : String(s?.open_positions ?? 0)} />
      </div>

      {/* Strategy P&L */}
      {!!pf?.strategies?.length && (
        <Card title="Strategy P&L (paper)" padding="none">
          {pf.strategies.map((sp, i) => {
            const sup = sp.pnl_inr >= 0;
            return (
              <div key={sp.strategy_id} className="flex items-center gap-3 px-4"
                   style={{ padding: "12px 16px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-text-primary truncate">{sp.name ?? sp.symbol}</span>
                    {sp.live && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-sm bg-accent-soft text-accent">LIVE</span>
                    )}
                    {sp.in_position && sp.side && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-sm"
                            style={{ color: sp.side === "SHORT" ? "var(--bear)" : "var(--bull)",
                                     background: sp.side === "SHORT" ? "rgba(239,68,68,0.12)" : "rgba(8,153,129,0.12)" }}>
                        {sp.side}
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-text-muted mt-0.5">
                    {sp.symbol} · {sp.closed_trades} trades · {sp.win_rate.toFixed(0)}% wins
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[13px] font-bold" style={{ color: sup ? "var(--bull)" : "var(--bear)" }}>
                    {signed(sp.pnl_inr)} ({sp.pnl_pct >= 0 ? "+" : ""}{sp.pnl_pct.toFixed(2)}%)
                  </div>
                  <div className="font-mono text-[11px] text-text-muted mt-0.5">
                    {inr(sp.capital_inr)} of {inr(sp.alloc_inr)}
                  </div>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Middle row */}
      <div className="grid gap-4" style={{ gridTemplateColumns: "1fr 320px" }}>
        <div className="flex flex-col gap-4">
          {/* Equity curve */}
          <Card title="Equity curve" padding="none"
            action={<span className="font-mono text-[13px] font-semibold" style={{ color: up ? "var(--bull)" : "var(--bear)" }}>{signed(pnl)}</span>}>
            <div className="p-4 pt-3">
              {hasActivity && equityPts.length > 1 ? (
                <Sparkline points={equityPts} up={up} />
              ) : (
                <div className="h-[90px] flex flex-col items-center justify-center text-center">
                  <div className="text-[13px] text-text-muted">No trades yet</div>
                  <div className="text-[12px] text-text-disabled mt-0.5">Create a strategy and hit Execute — your equity will chart here.</div>
                </div>
              )}
            </div>
          </Card>

          {/* Recent trades */}
          <Card title="Recent trades" padding="none"
            action={(pf?.trades?.length ?? 0) > 5 ? (
              <Button variant="ghost" size="sm" onClick={() => setShowAllTrades((v) => !v)}>
                {showAllTrades ? "Show less" : `View all (${pf!.trades.length})`}
              </Button>
            ) : undefined}>
            {!pf?.trades?.length ? (
              <div className="px-4 py-8 text-center text-[13px] text-text-muted">No closed trades yet</div>
            ) : (
              pf.trades.slice(0, showAllTrades ? undefined : 5).map((t, i) => {
                const tup = (t.pnl_inr ?? 0) >= 0;
                return (
                  <div key={i} className="flex items-center gap-3 px-4" style={{ padding: "11px 16px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                    <span className="font-mono text-[12.5px] font-bold text-text-primary w-[92px] truncate">{t.symbol}</span>
                    <span className="text-[10px] font-bold uppercase w-[44px]" style={{ color: t.side === "SHORT" ? "var(--bear)" : "var(--bull)" }}>{t.side}</span>
                    <span className="text-[12px] text-text-secondary flex-1 truncate">{t.strategy_name}</span>
                    <span className="text-[10px] text-text-muted uppercase">{t.reason}</span>
                    <span className="font-mono text-[12.5px] font-semibold whitespace-nowrap" style={{ color: tup ? "var(--bull)" : "var(--bear)" }}>
                      {signed(t.pnl_inr)}
                    </span>
                  </div>
                );
              })
            )}
          </Card>
        </div>

        {/* Open positions */}
        <Card title="Open positions" padding="none">
          {!pf?.open_positions?.length ? (
            <div className="px-4 py-8 text-center text-[13px] text-text-muted">No open positions</div>
          ) : (
            pf.open_positions.map((p, i) => (
              <div key={p.strategy_id} className="flex items-center gap-2.5 px-4" style={{ padding: "12px 16px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold text-text-primary truncate">{p.name ?? p.symbol}</div>
                  <div className="font-mono text-[11px] text-text-muted mt-1">
                    <span style={{ color: p.side === "SHORT" ? "var(--bear)" : "var(--bull)" }}>{p.side}</span>
                    {" "}· {p.symbol} · {p.units} @ {p.entry_price}
                  </div>
                </div>
              </div>
            ))
          )}
        </Card>
      </div>

      {/* First-run nudge */}
      {!loading && !hasActivity && strategies.length === 0 && (
        <Card padding="md">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-sm bg-accent-soft text-accent flex items-center justify-center flex-shrink-0"><Sparkles size={17} /></div>
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-semibold text-text-primary">Build your first strategy</div>
              <div className="text-[12.5px] text-text-muted mt-0.5">Describe a trading idea in plain English — Claude builds & backtests it in seconds.</div>
            </div>
            <Link href="/onboarding"><Button size="sm"><Sparkles size={14} /> Create</Button></Link>
          </div>
        </Card>
      )}
    </div>
  );
}
