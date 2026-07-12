"use client";
import { useEffect, useRef, useState } from "react";
import {
  api,
  type NewsArticle,
  type NewsMomentumPick,
  type NewsTopPicksResponse,
} from "@/lib/api";
import {
  Newspaper, RefreshCw, ExternalLink, TrendingUp, TrendingDown,
  Zap, Globe, Bitcoin, BarChart2, KeyRound, Star,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── helpers ───────────────────────────────────────────────────────────────────

type Category = "general" | "crypto" | "forex";
type PageTab  = Category | "picks";

const NEWS_TABS: { id: Category; label: string; icon: LucideIcon }[] = [
  { id: "general", label: "Market",  icon: Globe   },
  { id: "crypto",  label: "Crypto",  icon: Bitcoin },
  { id: "forex",   label: "Forex",   icon: BarChart2 },
];

function timeAgo(unix: number | null): string {
  if (!unix) return "";
  const diff = Math.floor((Date.now() / 1000) - unix);
  if (diff < 60)  return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function sentimentBadge(headline: string): { label: string; cls: string } | null {
  const h = headline.toLowerCase();
  const bullWords = ["surge", "rally", "gain", "jump", "rise", "soar", "bullish", "beat", "strong", "record", "high", "up", "boost", "positive"];
  const bearWords = ["fall", "drop", "crash", "decline", "loss", "weak", "miss", "fear", "risk", "down", "cut", "bearish", "concern", "plunge"];
  const b = bullWords.filter(w => h.includes(w)).length;
  const s = bearWords.filter(w => h.includes(w)).length;
  if (b > s && b > 0) return { label: "Bullish", cls: "text-bull bg-bull-soft border-bull-border" };
  if (s > b && s > 0) return { label: "Bearish", cls: "text-bear bg-bear-soft border-bear-border" };
  return null;
}

// ── News card ─────────────────────────────────────────────────────────────────

function NewsCard({ article }: { article: NewsArticle }) {
  const badge = sentimentBadge(article.headline);
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex gap-3 p-3.5 rounded-lg border border-border hover:border-accent/30 hover:bg-surface-2/60 transition-all duration-150"
    >
      {article.image && (
        <img
          src={article.image}
          alt=""
          className="w-[72px] h-[52px] object-cover rounded-md flex-shrink-0 border border-border"
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
        />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">
            {article.source}
          </span>
          <span className="text-[11px] text-text-muted">·</span>
          <span className="text-[11px] text-text-muted">{timeAgo(article.datetime)}</span>
          {badge && (
            <span className={cn("text-[10px] font-bold border rounded-pill px-1.5 py-0.5 ml-auto", badge.cls)}>
              {badge.label}
            </span>
          )}
        </div>
        <p className="text-[13px] font-semibold text-text-primary leading-snug line-clamp-2 group-hover:text-accent transition-colors">
          {article.headline}
        </p>
        {article.summary && (
          <p className="text-[12px] text-text-secondary mt-1 line-clamp-1 leading-relaxed">
            {article.summary}
          </p>
        )}
        <div className="flex items-center gap-2 mt-1.5">
          {article.related && (
            <span className="text-[10.5px] font-mono text-text-muted bg-surface-2 border border-border rounded-sm px-1.5 py-0.5">
              {article.related.split(",").slice(0, 3).join(" · ")}
            </span>
          )}
          <ExternalLink size={10} className="ml-auto text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
    </a>
  );
}

// ── Momentum pick card ────────────────────────────────────────────────────────

function MomentumCard({ pick, rank }: { pick: NewsMomentumPick; rank: number }) {
  const isBull = pick.bullish_pct >= 50;
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-surface hover:bg-surface-2 transition-colors">
      <div className="flex items-center justify-center w-7 h-7 rounded-sm bg-surface-2 border border-border flex-shrink-0">
        <span className="text-[11px] font-bold font-mono text-text-muted">#{rank}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="font-mono font-bold text-[13px] text-text-primary">{pick.symbol}</span>
          <span className="text-[10px] text-text-muted">{pick.mentions} articles</span>
          {isBull
            ? <TrendingUp size={12} className="ml-auto text-bull" />
            : <TrendingDown size={12} className="ml-auto text-bear" />}
        </div>
        {/* Sentiment bar */}
        <div className="flex rounded-pill overflow-hidden h-1.5 bg-surface-2 border border-border">
          <div
            className="bg-bull transition-all"
            style={{ width: `${pick.bullish_pct}%` }}
          />
          <div
            className="bg-bear transition-all"
            style={{ width: `${pick.bearish_pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10.5px] font-medium text-bull">{pick.bullish_pct}% bull</span>
          <span className="text-[10.5px] font-medium text-bear">{pick.bearish_pct}% bear</span>
        </div>
      </div>
    </div>
  );
}

// ── Top Picks panel ──────────────────────────────────────────────────────────

function PickColumn({
  title, emoji, picks, emptyMsg,
}: {
  title: string; emoji: string; picks: NewsMomentumPick[]; emptyMsg: string;
}) {
  return (
    <div className="flex flex-col flex-1 min-w-0 border-b lg:border-b-0 lg:border-r border-border last:border-b-0 lg:last:border-r-0">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-surface-2/40">
        <span className="text-base">{emoji}</span>
        <span className="text-[13px] font-bold text-text-primary">{title}</span>
        <span className="ml-auto text-[11px] text-text-muted">Top 5</span>
      </div>
      <div className="flex flex-col gap-2 p-3 lg:flex-1 lg:overflow-y-auto">
        {picks.length === 0 ? (
          <p className="text-[12px] text-text-muted text-center pt-8">{emptyMsg}</p>
        ) : (
          picks.map((p, i) => (
            <div
              key={p.symbol}
              className="flex items-start gap-3 p-3 rounded-lg border border-border bg-surface hover:bg-surface-2 transition-colors"
            >
              <div className="flex items-center justify-center w-7 h-7 rounded-md bg-surface-2 border border-border flex-shrink-0 font-mono font-bold text-[12px] text-text-muted">
                #{i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono font-bold text-[14px] text-text-primary">{p.symbol}</span>
                  <span className="text-[10.5px] text-text-muted">{p.mentions} article{p.mentions !== 1 ? "s" : ""}</span>
                  {p.bullish_pct > 0 && (
                    <span className={cn(
                      "ml-auto text-[10px] font-bold border rounded-pill px-1.5 py-0.5",
                      p.bullish_pct >= 50
                        ? "text-bull bg-bull-soft border-bull-border"
                        : "text-bear bg-bear-soft border-bear-border"
                    )}>
                      {p.bullish_pct >= 50 ? `${p.bullish_pct}% bull` : `${p.bearish_pct}% bear`}
                    </span>
                  )}
                </div>
                {p.bullish_pct > 0 ? (
                  <>
                    <div className="flex rounded-pill overflow-hidden h-1.5 bg-surface-2 border border-border">
                      <div className="bg-bull" style={{ width: `${p.bullish_pct}%` }} />
                      <div className="bg-bear" style={{ width: `${p.bearish_pct}%` }} />
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-[10px] text-bull font-medium">{p.bullish_pct}%</span>
                      <span className="text-[10px] text-bear font-medium">{p.bearish_pct}%</span>
                    </div>
                  </>
                ) : (
                  <div className="h-1.5 bg-surface-2 border border-border rounded-pill" />
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function TopPicksPanel({ loading }: { loading: boolean }) {
  const [picks, setPicks] = useState<NewsTopPicksResponse | null>(null);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    setFetching(true);
    api.newsTopPicks()
      .then(setPicks)
      .finally(() => setFetching(false));
  }, []);

  if (loading || fetching) {
    return (
      <div className="flex flex-col lg:flex-row gap-3 p-4 flex-1">
        {[1, 2, 3].map(i => (
          <div key={i} className="flex-1 flex flex-col gap-2">
            {Array.from({ length: 5 }).map((_, j) => (
              <div key={j} className="h-[80px] bg-surface border border-border rounded-lg animate-pulse" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (!picks?.configured) return <NoKeyBanner />;

  return (
    <div className="flex flex-col lg:flex-row flex-1 min-h-0 lg:overflow-hidden">
      <PickColumn title="Stocks"  emoji="📈" picks={picks.stocks} emptyMsg="No stock mentions found today" />
      <PickColumn title="Crypto"  emoji="₿"  picks={picks.crypto} emptyMsg="No crypto mentions found today" />
      <PickColumn title="Forex"   emoji="💱" picks={picks.forex}  emptyMsg="No forex mentions found today" />
    </div>
  );
}

// ── No key banner ─────────────────────────────────────────────────────────────

function NoKeyBanner() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-14 h-14 rounded-xl bg-surface-2 border border-border flex items-center justify-center mb-4">
        <KeyRound size={24} className="text-text-muted" />
      </div>
      <p className="text-[15px] font-semibold text-text-primary">Finnhub API key not set</p>
      <p className="text-[13px] text-text-secondary mt-1.5 max-w-sm">
        Sign up at{" "}
        <a href="https://finnhub.io" target="_blank" rel="noopener noreferrer" className="text-accent underline">
          finnhub.io
        </a>{" "}
        for a free key, then add it to <code className="font-mono text-[12px] bg-surface-2 px-1 rounded">.env</code>:
      </p>
      <pre className="mt-3 text-[12px] font-mono bg-surface-2 border border-border rounded-lg px-4 py-2 text-text-primary">
        FINNHUB_API_KEY=your_key_here
      </pre>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function MarketIntelligence() {
  const [pageTab, setPageTab]     = useState<PageTab>("general");
  const [articles, setArticles]   = useState<NewsArticle[]>([]);
  const [picks, setPicks]         = useState<NewsMomentumPick[]>([]);
  const [loading, setLoading]     = useState(true);
  const [configured, setConf]     = useState(true);
  const [lastRefresh, setRefresh] = useState<Date>(new Date());
  const [secAgo, setSecAgo]       = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function load(cat: Category, showLoading = false) {
    if (showLoading) setLoading(true);
    try {
      const [feed, momentum] = await Promise.all([
        api.newsFeed(cat),
        api.newsMomentum(),
      ]);
      setConf(feed.configured);
      setArticles(feed.items);
      setPicks(momentum.picks);
      setRefresh(new Date());
      setSecAgo(0);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (pageTab !== "picks") load(pageTab, true);
    const interval = setInterval(() => { if (pageTab !== "picks") load(pageTab as Category); }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [pageTab]);

  // Tick the "X seconds ago" counter
  useEffect(() => {
    timerRef.current = setInterval(() => setSecAgo(s => s + 1), 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [lastRefresh]);

  return (
    <div className="flex flex-col lg:h-full min-h-0" style={{ background: "var(--bg-base)" }}>
      {/* Toolbar. The page title lives in AppHeader now, so it isn't repeated here —
          that also frees the width the tabs need on a phone. */}
      <div className="flex items-center justify-between flex-wrap gap-2 px-4 sm:px-5 py-3 border-b border-border flex-shrink-0 bg-surface">
        <div className="flex items-center gap-2">
          {/* Top-level page tabs — scroll rather than wrap, so the row stays one line */}
          <div className="flex items-center gap-0.5 bg-surface-2 border border-border rounded-lg p-0.5 overflow-x-auto max-w-full">
            {NEWS_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setPageTab(id)}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors flex-shrink-0 whitespace-nowrap",
                  pageTab === id ? "bg-surface-2 text-text-primary shadow-sm" : "text-text-muted hover:text-text-primary"
                )}
              >
                <Icon size={12} />{label}
              </button>
            ))}
            <button
              onClick={() => setPageTab("picks")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors flex-shrink-0 whitespace-nowrap",
                pageTab === "picks" ? "bg-accent text-text-on-accent shadow-sm" : "text-text-muted hover:text-text-primary"
              )}
            >
              <Star size={12} />Top Picks
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="hidden sm:inline text-[11px] text-text-muted whitespace-nowrap">
            {secAgo < 10 ? "Just updated" : `${secAgo}s ago`}
          </span>
          <button
            onClick={() => pageTab !== "picks" ? load(pageTab as Category, true) : undefined}
            disabled={loading}
            className="flex items-center gap-1.5 text-[12px] text-text-secondary hover:text-text-primary border border-border rounded-lg px-2.5 py-1.5 transition-colors flex-shrink-0"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {!configured ? (
        <NoKeyBanner />
      ) : pageTab === "picks" ? (
        <TopPicksPanel loading={false} />
      ) : (
        // Below lg the rail stacks under the feed and the page scrolls as one; at lg+ the two
        // become independent scroll panes side by side.
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 lg:overflow-hidden">
          {/* ── Left: news feed ─────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 lg:border-r border-border">

            {/* Articles */}
            <div className="lg:flex-1 lg:overflow-y-auto px-3 sm:px-4 py-3 flex flex-col gap-2">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[78px] bg-surface border border-border rounded-lg animate-pulse" />
                ))
              ) : articles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Newspaper size={28} className="text-text-muted mb-3" />
                  <p className="text-[14px] font-semibold text-text-primary">No articles found</p>
                  <p className="text-[12px] text-text-muted mt-1">Try refreshing or switch category</p>
                </div>
              ) : (
                articles.map((a) => <NewsCard key={a.id ?? a.url} article={a} />)
              )}
            </div>
          </div>

          {/* ── Right: momentum picks ────────────────────────── */}
          <div className="w-full lg:w-[300px] flex-shrink-0 flex flex-col bg-surface border-t lg:border-t-0 border-border">
            {/* Panel header */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border flex-shrink-0">
              <Zap size={14} className="text-accent" />
              <span className="text-[13px] font-semibold text-text-primary">Momentum Picks</span>
              <span className="text-[11px] text-text-muted ml-auto">by news volume</span>
            </div>

            {/* Split: bullish / bearish */}
            <div className="lg:flex-1 lg:overflow-y-auto px-3 py-3 flex flex-col gap-4">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-[72px] bg-surface-2 border border-border rounded-lg animate-pulse" />
                ))
              ) : picks.length === 0 ? (
                <p className="text-[12px] text-text-muted text-center pt-8">
                  No momentum data right now.<br />Check back later.
                </p>
              ) : (
                <>
                  {/* Bull picks */}
                  {picks.filter(p => p.bullish_pct >= 50).length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 mb-2">
                        <TrendingUp size={11} className="text-bull" />
                        <span className="text-[11px] font-bold text-bull uppercase tracking-wide">Bullish</span>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {picks
                          .filter(p => p.bullish_pct >= 50)
                          .slice(0, 5)
                          .map((p, i) => <MomentumCard key={p.symbol} pick={p} rank={i + 1} />)}
                      </div>
                    </div>
                  )}
                  {/* Bear picks */}
                  {picks.filter(p => p.bullish_pct < 50).length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 mb-2 mt-1">
                        <TrendingDown size={11} className="text-bear" />
                        <span className="text-[11px] font-bold text-bear uppercase tracking-wide">Bearish</span>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {picks
                          .filter(p => p.bullish_pct < 50)
                          .slice(0, 5)
                          .map((p, i) => <MomentumCard key={p.symbol} pick={p} rank={i + 1} />)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Refresh note */}
            <div className="px-3 py-2.5 border-t border-border flex-shrink-0">
              <p className="text-[11px] text-text-muted text-center">
                Auto-refreshes every 5 min · Finnhub free tier
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
