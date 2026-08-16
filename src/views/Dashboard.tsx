"use client";
import { useEffect, useState } from "react";
import { api, type Strategy } from "@/lib/api";
import { usePortfolio } from "@/store/portfolio";
import {
  TrendingUp, TrendingDown, GitBranch, Percent, Wallet, Briefcase, Activity,
} from "lucide-react";
import Link from "next/link";
import { FirstRun } from "@/components/FirstRun";
import { GettingStarted } from "@/components/GettingStarted";
import { Explain } from "@/components/Explain";

const inr    = (v: number) => `₹${Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const signed = (v: number) => `${v >= 0 ? "+" : "-"}${inr(v)}`;

/** Path pair (line + filled area) for an equity series, scaled into a w×h viewBox. */
function paths(points: number[], w: number, h: number, pad = 5) {
  if (points.length < 2) return { line: "", area: "" };
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const step = w / (points.length - 1);
  const coords = points.map((p, i) => [i * step, h - ((p - min) / span) * (h - pad * 2) - pad]);
  const line = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c[0].toFixed(1)} ${c[1].toFixed(1)}`).join(" ");
  return { line, area: `${line} L${w} ${h} L0 ${h} Z` };
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-surface border border-border rounded-lg ${className}`}>{children}</div>
  );
}

function PanelHead({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border-faint" style={{ padding: "14px 18px" }}>
      <span className="text-[11px] font-bold uppercase text-text-secondary" style={{ letterSpacing: "0.06em" }}>{title}</span>
      {action}
    </div>
  );
}

function Kpi({ label, value, sub, icon: Icon, color }: {
  label: string; value: string; sub?: React.ReactNode; icon: any; color?: string;
}) {
  return (
    <div
      className="bg-surface border border-border rounded-lg hover:border-border-strong transition-colors"
      style={{ padding: "16px 18px" }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase text-text-secondary truncate" style={{ letterSpacing: "0.06em" }}>{label}</span>
        <Icon size={15} className="text-text-muted flex-shrink-0" />
      </div>
      {/* ₹10,00,000 in tabular mono is wide — it overflows a half-width tile at 26px on phones. */}
      <div
        className="font-mono text-[19px] sm:text-[22px] xl:text-[26px] font-bold leading-none mt-3 truncate"
        style={{ color: color ?? "var(--text-primary)" }}
      >
        {value}
      </div>
      {sub && <div className="text-[11.5px] text-text-muted mt-[7px] truncate">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  // Portfolio comes from the shared store — the header renders it too, and two independent
  // pollers meant /paper/portfolio was fetched twice on every tick.
  const { pf, loading } = usePortfolio();
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [showAllTrades, setShowAllTrades] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => api.listStrategies().then((s) => alive && setStrategies(s)).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const s   = pf?.summary;
  const pnl = s?.total_pnl_inr ?? 0;
  const up  = pnl >= 0;
  const activeCount = strategies.filter((x) => x.is_active).length;
  const liveCount   = strategies.filter((x) => x.auto_execute).length;
  const equityPts   = pf ? [0, ...pf.equity.map((e) => e.value)] : [];
  const hasActivity = !!(s && (s.closed_trades > 0 || s.open_positions > 0));

  const wallet    = s?.wallet_total_inr ?? 1_000_000;
  const invested  = s?.wallet_locked_inr ?? 0;
  const available = s?.wallet_available_inr ?? 1_000_000;
  const investedPct = wallet > 0 ? Math.min(100, (invested / wallet) * 100) : 0;

  const eq = paths(equityPts, 720, 130);

  // A brand-new account has nothing to plot: the normal dashboard would render zeros in every
  // tile and bury the only useful action below the fold. Show the welcome instead until they
  // actually have something. `loading` guards against flashing it during the first fetch.
  const isNewUser = !loading && strategies.length === 0 && !hasActivity;
  if (isNewUser) {
    return <FirstRun onChanged={() => api.listStrategies().then(setStrategies).catch(() => {})} />;
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6" style={{ background: "var(--bg-base)" }}>
      {/* Above the hero on purpose: someone still finding their way needs the next step
          before the numbers. It removes itself once every step is genuinely done. */}
      <GettingStarted
        strategies={strategies}
        closedTrades={s?.closed_trades ?? 0}
        openPositions={s?.open_positions ?? 0}
      />

      {/* Hero: portfolio value + capital allocation */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="relative overflow-hidden" >
          <div style={{ padding: "20px 22px" }}>
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase text-text-muted" style={{ letterSpacing: "0.08em" }}>
                  Portfolio value
                </div>
                {/* The whole paper wallet, not total_capital_inr — that's only the capital
                    currently deployed into strategies, which reads as a contradiction next to
                    the Wallet tile below. */}
                <div className="font-mono text-[30px] sm:text-[38px] font-bold leading-none mt-2 text-text-primary" style={{ letterSpacing: "-0.02em" }}>
                  {loading ? "—" : inr(wallet)}
                </div>
                <div className="flex items-center flex-wrap gap-2.5 mt-2.5">
                  <span
                    className="inline-flex items-center gap-1 h-[22px] rounded-pill text-[11px] font-semibold"
                    style={{
                      padding: "2px 9px",
                      background: up ? "var(--bull-soft)" : "var(--bear-soft)",
                      color:      up ? "var(--bull)"      : "var(--bear)",
                      border: `1px solid ${up ? "var(--bull-border)" : "var(--bear-border)"}`,
                    }}
                  >
                    {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {loading ? "—" : signed(pnl)}
                  </span>
                  <span className="font-mono text-[12px] font-semibold" style={{ color: up ? "var(--bull)" : "var(--bear)" }}>
                    {(s?.total_pnl_pct ?? 0) >= 0 ? "+" : ""}{(s?.total_pnl_pct ?? 0).toFixed(2)}%
                  </span>
                  <span className="text-[12px] text-text-muted">all-time · paper</span>
                </div>
              </div>
            </div>

            {hasActivity && eq.line ? (
              <svg viewBox="0 0 720 130" preserveAspectRatio="none" style={{ width: "100%", height: 130, display: "block", marginTop: 14 }}>
                <defs>
                  <linearGradient id="eq-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor={up ? "rgba(38,166,154,0.24)" : "rgba(239,83,80,0.24)"} />
                    <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                  </linearGradient>
                </defs>
                <path d={eq.area} fill="url(#eq-grad)" />
                <path d={eq.line} fill="none" stroke={up ? "var(--bull)" : "var(--bear)"} strokeWidth="2" strokeLinejoin="round" />
              </svg>
            ) : (
              <div className="flex flex-col items-center justify-center text-center" style={{ height: 130, marginTop: 14 }}>
                <div className="text-[13px] text-text-muted">No trades yet</div>
                <div className="text-[12px] text-text-disabled mt-0.5">
                  Create a strategy and go live — your equity will chart here.
                </div>
              </div>
            )}
          </div>
        </Panel>

        {/* Capital allocation */}
        <Panel className="flex flex-col" >
          <div className="flex flex-col flex-1" style={{ padding: 20 }}>
            <div className="text-[11px] font-semibold uppercase text-text-muted" style={{ letterSpacing: "0.08em" }}>
              Capital allocation
            </div>
            <div className="flex items-baseline gap-2 mt-2.5">
              <span className="font-mono text-[24px] font-bold text-text-primary">{loading ? "—" : inr(invested)}</span>
              <span className="text-[12px] text-text-muted">deployed</span>
            </div>

            <div className="flex overflow-hidden rounded-pill border border-border bg-surface-2 mt-3.5" style={{ height: 9 }}>
              <div style={{ width: `${investedPct}%`, background: "var(--accent)" }} />
            </div>

            <div className="flex flex-col gap-3 mt-4">
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-xs" style={{ background: "var(--accent)" }} />
                <span className="text-[12.5px] text-text-secondary">Invested</span>
                <span className="ml-auto font-mono text-[12.5px] font-semibold text-text-primary">{inr(invested)}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-xs" style={{ background: "var(--border-strong)" }} />
                <span className="text-[12.5px] text-text-secondary">Available</span>
                <span className="ml-auto font-mono text-[12.5px] font-semibold text-text-primary">{inr(available)}</span>
              </div>
            </div>

            <div className="flex gap-2 mt-auto" style={{ paddingTop: 16 }}>
              <div className="flex-1 text-center rounded-md bg-surface-2 border border-border" style={{ padding: "10px 0" }}>
                <div className="font-mono text-[17px] font-bold text-text-primary">{liveCount}</div>
                <div className="text-[10.5px] text-text-muted mt-0.5">live now</div>
              </div>
              <div className="flex-1 text-center rounded-md bg-surface-2 border border-border" style={{ padding: "10px 0" }}>
                <div className="font-mono text-[17px] font-bold text-text-primary">{s?.open_positions ?? 0}</div>
                <div className="text-[10.5px] text-text-muted mt-0.5">open pos.</div>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* KPI strip */}
      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        <Kpi label="Wallet" icon={Wallet} value={loading ? "—" : inr(wallet)}
             sub={<Explain k="paper_trading">practice money — not real</Explain>} color="var(--accent)" />
        <Kpi label="Available" icon={Briefcase} value={loading ? "—" : inr(available)} sub="free to allocate" />
        <Kpi label="Win rate" icon={Percent} value={loading ? "—" : `${s?.win_rate?.toFixed(0) ?? 0}%`}
             sub={<Explain k="win_rate">{`${s?.closed_trades ?? 0} closed trades`}</Explain>} />
        <Kpi label="Strategies" icon={GitBranch} value={loading ? "—" : String(activeCount)}
             sub={`${strategies.length} total · ${liveCount} live`} />
      </div>

      {/* Strategy performance + right rail */}
      <div className="grid gap-4 items-start grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          <PanelHead
            title="Strategy performance"
            action={<Link href="/strategies" className="text-[12px] font-medium text-accent hover:text-accent-hover">Manage all →</Link>}
          />
          {!pf?.strategies?.length ? (
            <div className="text-center text-[13px] text-text-muted" style={{ padding: "32px 16px" }}>
              No strategies running yet
            </div>
          ) : (
            pf.strategies.map((sp, i) => {
              const sup = sp.pnl_inr >= 0;
              // Per-strategy sparkline from its own closed trades — cumulative P&L, so the
              // shape says whether it has been grinding up or bleeding.
              const cum: number[] = [0];
              (pf.trades ?? [])
                .filter((t) => t.strategy_id === sp.strategy_id)
                .forEach((t) => cum.push(cum[cum.length - 1] + (t.pnl_inr ?? 0)));
              const sp2 = paths(cum, 96, 32, 3);
              return (
                <Link
                  key={sp.strategy_id}
                  href={`/strategies/${sp.strategy_id}`}
                  className="flex items-center gap-3.5 hover:bg-surface-2 transition-colors"
                  style={{ padding: "14px 18px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}
                >
                  <div
                    className="w-[34px] h-[34px] rounded-md flex items-center justify-center flex-shrink-0"
                    style={{ background: sup ? "var(--bull-soft)" : "var(--bear-soft)" }}
                  >
                    <Activity size={16} style={{ color: sup ? "var(--bull)" : "var(--bear)" }} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-text-primary truncate">{sp.name ?? sp.symbol}</span>
                      {sp.live && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold rounded-pill flex-shrink-0"
                              style={{ padding: "2px 6px", background: "var(--bull-soft)", color: "var(--bull)" }}>
                          <span className="w-[5px] h-[5px] rounded-full animate-ping-slow" style={{ background: "var(--bull)" }} />
                          LIVE
                        </span>
                      )}
                      {sp.in_position && sp.side && (
                        <span className="text-[9px] font-bold uppercase rounded-sm flex-shrink-0"
                              style={{
                                padding: "2px 6px",
                                color:      sp.side === "SHORT" ? "var(--bear)"      : "var(--bull)",
                                background: sp.side === "SHORT" ? "var(--bear-soft)" : "var(--bull-soft)",
                              }}>
                          {sp.side}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-text-muted mt-[3px] truncate">
                      {sp.symbol} · {sp.closed_trades} trades · {sp.win_rate.toFixed(0)}% wins · {inr(sp.capital_inr)} of {inr(sp.alloc_inr)}
                    </div>
                  </div>

                  <div className="flex-shrink-0 hidden sm:block" style={{ width: 96, height: 32 }}>
                    {sp2.line && (
                      <svg viewBox="0 0 96 32" preserveAspectRatio="none" style={{ width: "100%", height: "100%" }}>
                        <path d={sp2.line} fill="none" strokeWidth="1.5" stroke={sup ? "var(--bull)" : "var(--bear)"} />
                      </svg>
                    )}
                  </div>

                  <div className="text-right flex-shrink-0" style={{ width: 120 }}>
                    <div className="font-mono text-[13.5px] font-bold" style={{ color: sup ? "var(--bull)" : "var(--bear)" }}>
                      {signed(sp.pnl_inr)}
                    </div>
                    <div className="font-mono text-[11px] text-text-muted mt-0.5">
                      {sp.pnl_pct >= 0 ? "+" : ""}{sp.pnl_pct.toFixed(2)}%
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </Panel>

        <div className="flex flex-col gap-4">
          {/* Open positions */}
          <Panel>
            <PanelHead title="Open positions" />
            {!pf?.open_positions?.length ? (
              <div className="text-center text-[13px] text-text-muted" style={{ padding: "26px 16px" }}>No open positions</div>
            ) : (
              pf.open_positions.map((p, i) => (
                <div key={p.strategy_id} className="flex items-center gap-2.5"
                     style={{ padding: "13px 18px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                  <span className="inline-flex items-center h-5 rounded-sm text-[10px] font-bold flex-shrink-0"
                        style={{
                          padding: "0 8px",
                          color:      p.side === "SHORT" ? "var(--bear)"      : "var(--bull)",
                          background: p.side === "SHORT" ? "var(--bear-soft)" : "var(--bull-soft)",
                        }}>
                    {p.side}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[13px] font-bold text-text-primary truncate">{p.symbol}</div>
                    <div className="font-mono text-[10.5px] text-text-muted mt-0.5 truncate">{p.name ?? ""}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-mono text-[12.5px] font-semibold text-text-primary">{p.units}</div>
                    <div className="font-mono text-[10.5px] text-text-muted mt-0.5">@ {p.entry_price}</div>
                  </div>
                </div>
              ))
            )}
          </Panel>

          {/* Recent trades */}
          <Panel>
            <PanelHead
              title="Recent trades"
              action={(pf?.trades?.length ?? 0) > 5 ? (
                <button onClick={() => setShowAllTrades((v) => !v)} className="text-[12px] text-accent hover:text-accent-hover">
                  {showAllTrades ? "Show less" : `All (${pf!.trades.length})`}
                </button>
              ) : undefined}
            />
            {!pf?.trades?.length ? (
              <div className="text-center text-[13px] text-text-muted" style={{ padding: "26px 16px" }}>No closed trades yet</div>
            ) : (
              pf.trades.slice(0, showAllTrades ? undefined : 5).map((t, i) => {
                const tup = (t.pnl_inr ?? 0) >= 0;
                return (
                  <div key={i} className="flex items-center gap-2.5"
                       style={{ padding: "11px 18px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}>
                    <span className="text-[9px] font-bold flex-shrink-0" style={{ width: 38, color: t.side === "SHORT" ? "var(--bear)" : "var(--bull)" }}>
                      {t.side}
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-text-primary flex-1 min-w-0 truncate">{t.symbol}</span>
                    <span className="text-[9.5px] uppercase text-text-muted flex-shrink-0" style={{ letterSpacing: "0.04em" }}>{t.reason}</span>
                    <span className="font-mono text-[12px] font-semibold text-right flex-shrink-0"
                          style={{ width: 66, color: tup ? "var(--bull)" : "var(--bear)" }}>
                      {signed(t.pnl_inr ?? 0)}
                    </span>
                  </div>
                );
              })
            )}
          </Panel>
        </div>
      </div>

    </div>
  );
}
