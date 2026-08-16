"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { api, type Strategy, type IndicatorBody, type AiLevels } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { SymbolSearch } from "@/components/SymbolSearch";
import { BacktestModal } from "@/components/BacktestModal";
import { Plus, Trash2, ArrowLeft, Save, TrendingUp, Sparkles, Wand2, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import Link from "next/link";

// ── Indicator metadata ──────────────────────────────────────────────────────────

const INDICATOR_DEFS: Record<string, {
  label: string;
  params: Array<{ key: string; label: string; default: number }>;
  conditions: Array<{ value: string; label: string; needsThreshold: boolean }>;
}> = {
  RSI: {
    label: "RSI (Relative Strength Index)",
    params: [{ key: "period", label: "Period", default: 14 }],
    conditions: [
      { value: "crosses_below", label: "Crosses below threshold", needsThreshold: true },
      { value: "crosses_above", label: "Crosses above threshold", needsThreshold: true },
      { value: "below",         label: "Is below threshold",      needsThreshold: true },
      { value: "above",         label: "Is above threshold",      needsThreshold: true },
    ],
  },
  EMA: {
    label: "EMA (Exponential MA)",
    params: [{ key: "period", label: "Period", default: 20 }],
    conditions: [
      { value: "price_crosses_above", label: "Price crosses above EMA", needsThreshold: false },
      { value: "price_crosses_below", label: "Price crosses below EMA", needsThreshold: false },
      { value: "price_above",         label: "Price is above EMA",      needsThreshold: false },
      { value: "price_below",         label: "Price is below EMA",      needsThreshold: false },
    ],
  },
  SMA: {
    label: "SMA (Simple MA)",
    params: [{ key: "period", label: "Period", default: 20 }],
    conditions: [
      { value: "price_crosses_above", label: "Price crosses above SMA", needsThreshold: false },
      { value: "price_crosses_below", label: "Price crosses below SMA", needsThreshold: false },
      { value: "price_above",         label: "Price is above SMA",      needsThreshold: false },
      { value: "price_below",         label: "Price is below SMA",      needsThreshold: false },
    ],
  },
  MACD: {
    label: "MACD",
    params: [
      { key: "fast",   label: "Fast",   default: 12 },
      { key: "slow",   label: "Slow",   default: 26 },
      { key: "signal", label: "Signal", default: 9  },
    ],
    conditions: [
      { value: "macd_crosses_above_signal", label: "MACD crosses above signal (bullish)", needsThreshold: false },
      { value: "macd_crosses_below_signal", label: "MACD crosses below signal (bearish)", needsThreshold: false },
    ],
  },
  BB: {
    label: "Bollinger Bands",
    params: [
      { key: "period", label: "Period", default: 20 },
      { key: "std",    label: "Std Dev", default: 2 },
    ],
    conditions: [
      { value: "price_touches_upper", label: "Price touches upper band (overbought)", needsThreshold: false },
      { value: "price_touches_lower", label: "Price touches lower band (oversold)",   needsThreshold: false },
      { value: "price_crosses_above", label: "Price breaks above upper band",         needsThreshold: false },
      { value: "price_crosses_below", label: "Price breaks below lower band",         needsThreshold: false },
    ],
  },
  STOCH: {
    label: "Stochastic",
    params: [
      { key: "k",      label: "%K",     default: 14 },
      { key: "d",      label: "%D",     default: 3  },
      { key: "smooth", label: "Smooth", default: 3  },
    ],
    conditions: [
      { value: "crosses_below", label: "Stoch crosses below (oversold)", needsThreshold: true },
      { value: "crosses_above", label: "Stoch crosses above (overbought)", needsThreshold: true },
    ],
  },
  ATR: {
    label: "ATR (Average True Range)",
    params: [{ key: "period", label: "Period", default: 14 }],
    conditions: [
      { value: "above", label: "ATR above threshold", needsThreshold: true },
      { value: "below", label: "ATR below threshold", needsThreshold: true },
    ],
  },
  SUPERTREND: {
    label: "Supertrend",
    params: [
      { key: "period",     label: "Period",     default: 10 },
      { key: "multiplier", label: "Multiplier", default: 3  },
    ],
    conditions: [
      { value: "buy_signal",  label: "Flips to BUY (direction change)",   needsThreshold: false },
      { value: "sell_signal", label: "Flips to SELL (direction change)",   needsThreshold: false },
      { value: "is_bull",     label: "Currently bullish (price above ST)", needsThreshold: false },
      { value: "is_bear",     label: "Currently bearish (price below ST)", needsThreshold: false },
    ],
  },
  PSAR: {
    label: "Parabolic SAR",
    params: [
      { key: "step",     label: "Step",     default: 0.02 },
      { key: "max_step", label: "Max Step", default: 0.2  },
    ],
    conditions: [
      { value: "buy_signal",  label: "SAR flips below price (BUY)",   needsThreshold: false },
      { value: "sell_signal", label: "SAR flips above price (SELL)",  needsThreshold: false },
      { value: "is_bull",     label: "SAR is below price (uptrend)",  needsThreshold: false },
      { value: "is_bear",     label: "SAR is above price (downtrend)",needsThreshold: false },
    ],
  },
  ADX: {
    label: "ADX (Average Directional Index)",
    params: [{ key: "period", label: "Period", default: 14 }],
    conditions: [
      { value: "above",        label: "ADX above threshold (strong trend)", needsThreshold: true  },
      { value: "below",        label: "ADX below threshold (weak trend)",   needsThreshold: true  },
      { value: "di_cross_up",  label: "+DI crosses above -DI (bullish)",    needsThreshold: false },
      { value: "di_cross_down",label: "-DI crosses above +DI (bearish)",    needsThreshold: false },
    ],
  },
  CCI: {
    label: "CCI (Commodity Channel Index)",
    params: [{ key: "period", label: "Period", default: 20 }],
    conditions: [
      { value: "crosses_above", label: "CCI crosses above threshold", needsThreshold: true },
      { value: "crosses_below", label: "CCI crosses below threshold", needsThreshold: true },
      { value: "above",         label: "CCI is above threshold",      needsThreshold: true },
      { value: "below",         label: "CCI is below threshold",      needsThreshold: true },
    ],
  },
  AI_SR: {
    label: "AI Support & Resistance",
    // No numeric knobs — the levels themselves are fetched once and frozen onto the
    // strategy (see the AI levels panel in AddIndicatorModal).
    params: [
      { key: "atr_mult",   label: "Touch tolerance (×ATR)", default: 0.5 },
      { key: "atr_period", label: "ATR period",             default: 14  },
    ],
    conditions: [
      { value: "bounce_support",     label: "Bounces off support",     needsThreshold: false },
      { value: "reject_resistance",  label: "Rejects at resistance",   needsThreshold: false },
      { value: "breaks_resistance",  label: "Breaks above resistance", needsThreshold: false },
      { value: "breaks_support",     label: "Breaks below support",    needsThreshold: false },
    ],
  },
};

// Demo strategies come from the backend library — entries tagged with a `demo` block.
// See engine/strategy_library.py. Clicking one imports the EXACT proven strategy
// (deterministic, matches the backtest) rather than an AI approximation.
type DemoPrompt = { id: string; label: string; stat: string; symbol: string };

const TIMEFRAMES = ["1m","5m","15m","30m","1h","4h","1d"].map((v) => ({ value: v, label: v }));
const LOGICS     = [{ value: "AND", label: "ALL conditions must match (AND)" }, { value: "OR", label: "ANY condition matches (OR)" }];
const ACTIONS    = [{ value: "BUY", label: "BUY Signal" }, { value: "SELL", label: "SELL Signal" }, { value: "BOTH", label: "LONG/SHORT (flip)" }];

// ── Add Indicator Modal ────────────────────────────────────────────────────────

interface IndicatorFormState {
  indicator_type: string;
  params: Record<string, number>;
  condition: string;
  threshold: number | null;
}

function AddIndicatorModal({
  open,
  onClose,
  onAdd,
  symbol,
  timeframe,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (ind: IndicatorBody) => void;
  symbol: string;
  timeframe: string;
}) {
  const [type, setType]       = useState("RSI");
  const [params, setParams]   = useState<Record<string, number>>({});
  const [condition, setCond]  = useState("");
  const [threshold, setThresh]= useState<number>(30);
  // AI_SR only: levels fetched once here and frozen into params on add, so the strategy
  // evaluates against fixed prices and backtests reproducibly.
  const [ai, setAi]           = useState<AiLevels | null>(null);
  const [aiBusy, setAiBusy]   = useState(false);

  const def = INDICATOR_DEFS[type];

  useEffect(() => {
    // Reset to defaults when type changes
    const defaults: Record<string, number> = {};
    def.params.forEach((p) => (defaults[p.key] = p.default));
    setParams(defaults);
    setCond(def.conditions[0].value);
    setAi(null);
  }, [type]);

  // Levels belong to the symbol+timeframe they were picked on — drop them if either moves.
  useEffect(() => { setAi(null); }, [symbol, timeframe]);

  const selectedCond = def.conditions.find((c) => c.value === condition) ?? def.conditions[0];
  const needsLevels  = type === "AI_SR";

  async function fetchLevels() {
    setAiBusy(true);
    try {
      setAi(await api.aiLevels({ symbol, timeframe }));
    } catch (e: any) {
      toast.error(e?.message || "Could not get AI levels");
    } finally {
      setAiBusy(false);
    }
  }

  function handleAdd() {
    if (needsLevels && !ai) return;   // button is disabled too; belt and braces
    onAdd({
      indicator_type: type,
      params: ai
        ? { ...params, support: ai.support, resistance: ai.resistance }
        : params,
      condition: selectedCond.value,
      threshold: selectedCond.needsThreshold ? threshold : null,
    });
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Add Indicator" className="max-w-md">
      <div className="space-y-4">
        <Select
          label="Indicator"
          options={Object.entries(INDICATOR_DEFS).map(([k, v]) => ({ value: k, label: v.label }))}
          value={type}
          onChange={(e) => setType(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          {def.params.map((p) => (
            <Input
              key={p.key}
              label={p.label}
              type="number"
              value={params[p.key] ?? p.default}
              onChange={(e) =>
                setParams((prev) => ({ ...prev, [p.key]: Number(e.target.value) }))
              }
            />
          ))}
        </div>

        <Select
          label="Condition"
          options={def.conditions.map((c) => ({ value: c.value, label: c.label }))}
          value={condition || def.conditions[0].value}
          onChange={(e) => setCond(e.target.value)}
        />

        {selectedCond.needsThreshold && (
          <Input
            label="Threshold"
            type="number"
            value={threshold}
            onChange={(e) => setThresh(Number(e.target.value))}
          />
        )}

        {needsLevels && (
          <div className="rounded-lg border border-border bg-surface/50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-text-secondary">
                Levels for <span className="font-mono text-text-primary">{symbol}</span> on{" "}
                <span className="font-mono text-text-primary">{timeframe}</span>
              </div>
              <Button size="sm" variant="secondary" onClick={fetchLevels} disabled={aiBusy}>
                {aiBusy ? "Reading chart…" : ai ? "Re-pick" : "Pick with AI"}
              </Button>
            </div>

            {ai ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {ai.support.map((l) => (
                    <span key={`s${l}`} className="px-2 py-0.5 rounded-full text-xs font-mono bg-success/10 text-success border border-success/30">
                      S {l.toLocaleString("en-IN")}
                    </span>
                  ))}
                  {ai.resistance.map((l) => (
                    <span key={`r${l}`} className="px-2 py-0.5 rounded-full text-xs font-mono bg-danger/10 text-danger border border-danger/30">
                      R {l.toLocaleString("en-IN")}
                    </span>
                  ))}
                </div>
                {ai.note && <p className="text-xs text-text-secondary leading-relaxed">{ai.note}</p>}
                <p className="text-[11px] text-text-secondary/70 leading-relaxed">
                  These prices are saved with the strategy, so backtests stay reproducible.
                  Re-pick when price structure changes.
                </p>
              </>
            ) : (
              <p className="text-xs text-text-secondary">
                Pick levels before adding — the condition needs prices to test against.
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button onClick={handleAdd} className="flex-1" disabled={needsLevels && !ai}>
            Add Indicator
          </Button>
          <Button variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Main Strategy Builder ──────────────────────────────────────────────────────

export default function StrategyBuilder() {
  const { id } = useParams<{ id: string }>();
  const isNew  = id === "new" || !id;
  const router = useRouter();

  const [loading, setSaving] = useState(false);
  const [showAddInd, setShowAddInd] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [demos, setDemos] = useState<DemoPrompt[]>([]);
  const [improving, setImproving] = useState(false);
  const [showBacktest, setShowBacktest] = useState(false);

  // Form state
  const [name,        setName]        = useState("My Strategy");
  const [symbol,      setSymbol]      = useState("RELIANCE.NS");
  const [exchange,    setExchange]    = useState("NSE");
  const [timeframe,   setTimeframe]   = useState("5m");
  const [logic,       setLogic]       = useState<"AND"|"OR">("AND");
  const [action,      setAction]      = useState<"BUY"|"SELL"|"BOTH">("BUY");
  const [autoExec,    setAutoExec]    = useState(false);
  const [qty,         setQty]         = useState<number | null>(null);
  const [indicators,  setIndicators]  = useState<(IndicatorBody & { _id?: string })[]>([]);

  // Crypto has no exchange — the data source keys off the "-USD" suffix, so the symbol itself
  // decides the market. (This is why the form could show DOGE-USD sitting on "NSE".)
  const market: "crypto" | "stocks" = /-USD[T]?$/i.test(symbol) ? "crypto" : "stocks";

  useEffect(() => {
    if (!isNew) {
      api.getStrategy(id!).then((s) => {
        setName(s.name);
        setSymbol(s.symbol);
        setExchange(s.exchange);
        setTimeframe(s.timeframe);
        setLogic(s.logic);
        setAction(s.action);
        setAutoExec(s.auto_execute);
        setQty(s.qty);
        setIndicators(
          s.strategy_indicators.map((i) => ({
            _id: i.id,
            indicator_type: i.indicator_type,
            params: i.params,
            condition: i.condition,
            threshold: i.threshold,
          }))
        );
      }).catch(() => toast.error("Failed to load strategy"));
    }
  }, [id]);

  // Only entries the backend tagged with a `demo` block become prompt chips.
  useEffect(() => {
    api.libraryStrategies()
      .then((lib) => setDemos(
        lib.filter((s: any) => s.demo).map((s: any) => ({
          id: s.id,
          label: s.demo.label,
          stat: s.demo.stat ?? "", // verified stat from the demo block, not the library claim
          symbol: s.demo.symbol,
        })),
      ))
      .catch(() => {}); // demos are optional — silent if the library is unreachable
  }, []);

  // Import the exact proven strategy pair, then jump to the list to see it.
  async function importDemo(d: DemoPrompt) {
    setAiLoading(true);
    try {
      const r = await api.importLibraryStrategy(d.id, d.symbol);
      toast.success(`Added "${r.template}" for ${d.symbol}`);
      router.push("/strategies");
    } catch (e: any) {
      toast.error(e.message ?? "Failed to import demo strategy");
    } finally {
      setAiLoading(false);
    }
  }

  async function generateFromAI(text?: string) {
    const prompt = (text ?? aiText).trim();
    if (!prompt) return;
    if (text) setAiText(text);
    setAiLoading(true);
    try {
      const result = await api.aiGenerateStrategy(prompt);
      setName(result.name ?? "AI Strategy");
      setSymbol(result.symbol ?? "RELIANCE.NS");
      setExchange(result.exchange ?? "NSE");
      setTimeframe(result.timeframe ?? "5m");
      setLogic((result.logic as "AND" | "OR") ?? "AND");
      setAction((result.action as "BUY" | "SELL" | "BOTH") ?? "BUY");
      if (result.indicators?.length) setIndicators(result.indicators);
      toast.success("Strategy generated — review and save");
    } catch (e: any) {
      toast.error(e.message ?? "AI generation failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function improveWithAI() {
    if (isNew || !id) return toast.error("Save the strategy first before improving");
    setImproving(true);
    try {
      const res = await api.aiImproveStrategy(id);
      toast.success("AI improved this strategy");
      if (res.reasoning) toast.info(res.reasoning, { duration: 6000 });
      // Reload updated indicators
      const updated = await api.getStrategy(id);
      setIndicators(
        updated.strategy_indicators.map((i) => ({
          _id: i.id,
          indicator_type: i.indicator_type,
          params: i.params,
          condition: i.condition,
          threshold: i.threshold,
        }))
      );
    } catch (e: any) {
      toast.error(e.message ?? "AI improvement failed");
    } finally {
      setImproving(false);
    }
  }

  function addIndicator(ind: IndicatorBody) {
    setIndicators((prev) => [...prev, ind]);
  }

  function removeIndicator(index: number) {
    setIndicators((prev) => prev.filter((_, i) => i !== index));
  }

  async function save() {
    if (!name || !symbol) return toast.error("Name and symbol are required");
    setSaving(true);
    try {
      if (isNew) {
        const s = await api.createStrategy({
          name, symbol, exchange, timeframe, logic, action,
          auto_execute: autoExec, qty, indicators,
        });
        toast.success("Strategy created!");
        router.push(`/strategies/${s.id}`);
      } else {
        await api.updateStrategy(id!, { name, symbol, exchange, timeframe, logic, action, auto_execute: autoExec, qty });
        // Re-sync indicators: delete all existing, re-add
        // (simple approach — full replace)
        const current = await api.getStrategy(id!);
        for (const ind of current.strategy_indicators) {
          await api.deleteIndicator(id!, ind.id);
        }
        for (const ind of indicators) {
          await api.addIndicator(id!, { indicator_type: ind.indicator_type, params: ind.params, condition: ind.condition, threshold: ind.threshold });
        }
        toast.success("Strategy saved!");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 w-full">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/strategies">
          <Button variant="ghost" size="sm"><ArrowLeft size={14} /></Button>
        </Link>
        <h1 className="text-lg font-semibold text-gray-100">
          {isNew ? "New Strategy" : "Edit Strategy"}
        </h1>
      </div>

      {/* AI Strategy Generator */}
      <Card className="mb-4 border-accent/30 bg-accent/5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={15} className="text-accent" />
          <h2 className="text-sm font-semibold text-accent">Generate with Claude AI</h2>
          <Badge variant="accent" className="text-xs ml-auto">AI</Badge>
        </div>
        <p className="text-xs text-muted mb-3">
          Describe your strategy in plain English — Claude will fill in all the fields below.
        </p>
        <textarea
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-gray-200 placeholder:text-muted resize-none focus:outline-none focus:ring-1 focus:ring-accent"
          rows={3}
          placeholder="e.g. Buy RELIANCE when RSI crosses below 30 and price is above the 200 EMA on a 15-minute chart. Sell when RSI goes above 70."
          value={aiText}
          onChange={(e) => setAiText(e.target.value)}
        />
        {/* Demo strategies — one click imports a proven, profitable crypto strategy exactly as backtested. */}
        {demos.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {demos.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => importDemo(d)}
              disabled={aiLoading}
              title={`Import proven strategy for ${d.symbol}`}
              className="flex items-center gap-2 px-2.5 py-1 rounded-full border border-accent/30 bg-accent/5 text-xs text-gray-200 hover:bg-accent/10 disabled:opacity-50 transition-colors"
            >
              <Sparkles size={12} className="text-accent" />
              {d.label}
              {d.stat && <span className="font-mono text-[10px] text-bull">{d.stat}</span>}
            </button>
          ))}
        </div>
        )}
        <div className="flex gap-2 mt-2">
          <Button
            onClick={() => generateFromAI()}
            disabled={aiLoading || !aiText.trim()}
            className="flex items-center gap-2"
          >
            <Wand2 size={14} />
            {aiLoading ? "Generating…" : "Generate Strategy"}
          </Button>
          {!isNew && (
            <Button
              variant="secondary"
              onClick={improveWithAI}
              disabled={improving}
              className="flex items-center gap-2"
            >
              <TrendingUp size={14} />
              {improving ? "Improving…" : "Improve with AI"}
            </Button>
          )}
        </div>
      </Card>

      {/* Basic settings */}
      <Card className="mb-4 space-y-4">
        <h2 className="text-sm font-semibold text-gray-300">Basic Settings</h2>
        <Input label="Strategy Name" value={name} onChange={(e) => setName(e.target.value)} />
        {/* Market picker — decides which universe the symbol search covers. */}
        <div className="inline-flex gap-0.5 rounded-sm bg-surface-2 border border-border" style={{ padding: 3 }}>
          {([["crypto", "Crypto"], ["stocks", "Stocks (US)"]] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                // Switching market invalidates the symbol — a crypto pair is meaningless for a stock.
                if (key === market) return;
                setSymbol(key === "crypto" ? "BTC-USD" : "AAPL");
                setExchange(key === "crypto" ? "" : "US");
              }}
              className={cn(
                "h-[26px] px-3 rounded-xs text-[12px] transition-colors",
                market === key
                  ? "bg-elevated text-text-primary font-semibold"
                  : "text-text-secondary hover:text-text-primary font-medium",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Exchange isn't user-picked — the symbol itself decides the market (yfinance keys off
            the ticker/suffix), and the search fills it in. No connectors yet, so it's metadata. */}
        <SymbolSearch
          value={symbol}
          market={market}
          onSelect={(sym, exch) => { setSymbol(sym); setExchange(exch ?? ""); }}
        />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Timeframe" options={TIMEFRAMES} value={timeframe} onChange={(e) => setTimeframe(e.target.value)} />
          <Select label="Signal Type" options={ACTIONS} value={action} onChange={(e) => setAction(e.target.value as "BUY"|"SELL"|"BOTH")} />
        </div>
        <Select label="Logic" options={LOGICS} value={logic} onChange={(e) => setLogic(e.target.value as "AND"|"OR")} />
      </Card>

      {/* Indicators */}
      <Card className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-300">Indicators & Conditions</h2>
          <Button size="sm" onClick={() => setShowAddInd(true)}>
            <Plus size={13} /> Add Indicator
          </Button>
        </div>

        {!indicators.length ? (
          <div className="text-center py-8 border border-dashed border-border rounded-lg">
            <p className="text-sm text-muted mb-2">No indicators yet</p>
            <p className="text-xs text-muted">Add RSI, EMA, MACD, Bollinger Bands or other indicators to define when this strategy triggers.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {indicators.map((ind, i) => {
              const def = INDICATOR_DEFS[ind.indicator_type];
              const cond = def?.conditions.find((c) => c.value === ind.condition);
              return (
                <div key={i} className="flex items-start gap-3 p-3 bg-background rounded-lg border border-border">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">{ind.indicator_type}</Badge>
                      <span className="text-sm text-gray-200">{cond?.label ?? ind.condition}</span>
                      {ind.threshold != null && (
                        <span className="text-sm font-mono text-accent">{ind.threshold}</span>
                      )}
                    </div>
                    <div className="mt-1 flex gap-2 flex-wrap">
                      {Object.entries(ind.params).map(([k, v]) => (
                        <span key={k} className="text-xs text-muted">
                          {k}={v}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => removeIndicator(i)}>
                    <Trash2 size={13} className="text-bear" />
                  </Button>
                </div>
              );
            })}
            {indicators.length > 1 && (
              <p className="text-xs text-center text-muted py-1">
                ↑ These {indicators.length} conditions are combined with <strong className="text-accent">{logic}</strong>
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Save + Backtest. Backtest runs on the backend by id, i.e. the last *saved* version —
          so it's only offered once the strategy exists. Save edits first to backtest them. */}
      <div className="flex gap-2">
        {!isNew && (
          <Button variant="secondary" onClick={() => setShowBacktest(true)} size="lg">
            <BarChart3 size={16} /> Backtest
          </Button>
        )}
        <Button onClick={save} disabled={loading} className="flex-1" size="lg">
          <Save size={16} />
          {loading ? "Saving…" : isNew ? "Create Strategy" : "Save Changes"}
        </Button>
      </div>

      <AddIndicatorModal
        open={showAddInd}
        onClose={() => setShowAddInd(false)}
        onAdd={addIndicator}
        symbol={symbol}
        timeframe={timeframe}
      />

      {showBacktest && !isNew && (
        // Modal only reads id/name/symbol/timeframe/action; the rest of Strategy is unused here.
        <BacktestModal
          strategy={{ id: id!, name, symbol, timeframe, action } as Strategy}
          onClose={() => setShowBacktest(false)}
        />
      )}
    </div>
  );
}
