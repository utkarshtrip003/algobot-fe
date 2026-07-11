import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { X, BookOpen, ChevronDown, ChevronUp, Sparkles, RefreshCw } from "lucide-react";

const PINE_EXAMPLES = [
  {
    label: "RSI",
    value: `//@version=5
indicator("RSI", overlay=false)
length = input.int(14, "Length")
rsiVal = ta.rsi(close, length)
plot(rsiVal)`,
  },
  {
    label: "EMA Cross",
    value: `//@version=5
indicator("EMA Cross", overlay=false)
fast = ta.ema(close, 9)
slow = ta.ema(close, 21)
plot(fast - slow)`,
  },
  {
    label: "BB %B",
    value: `//@version=5
indicator("BB %B", overlay=false)
length = input.int(20)
mult   = input.float(2.0)
[upper, mid, lower] = ta.bb(close, length, mult)
bbpb = (close - lower) / (upper - lower) * 100
plot(bbpb)`,
  },
  {
    label: "MACD",
    value: `//@version=5
indicator("MACD", overlay=false)
fast   = input.int(12)
slow   = input.int(26)
signal = input.int(9)
[macdLine, signalLine, hist] = ta.macd(close, fast, slow, signal)
plot(macdLine)`,
  },
  {
    label: "Price vs VWAP",
    value: `//@version=5
indicator("Price vs VWAP %", overlay=false)
diff = (close / ta.vwap - 1) * 100
plot(diff)`,
  },
  {
    label: "Buy/Sell Signal",
    value: `//@version=5
indicator("Buy Sell Signal", overlay=false)

rsiLen  = input.int(14, "RSI Length")
emaFast = input.int(9,  "Fast EMA")
emaSlow = input.int(21, "Slow EMA")
volLen  = input.int(20, "Volume Period")

rsi      = ta.rsi(close, rsiLen)
fast     = ta.ema(close, emaFast)
slow     = ta.ema(close, emaSlow)
volAvg   = ta.sma(volume, volLen)

emaCrossUp   = ta.crossover(fast, slow)  * 1.0
emaCrossDown = ta.crossunder(fast, slow) * 1.0
rsiNotOB     = (rsi < 65) * 1.0
rsiNotOS     = (rsi > 35) * 1.0
strongVol    = (volume > volAvg * 1.2) * 1.0

buy  = emaCrossUp   * rsiNotOB * strongVol
sell = emaCrossDown * rsiNotOS * strongVol
plot(buy - sell)`,
  },
];

const PINE_REF = [
  { sig: "── Supported ──", desc: "" },
  { sig: "ta.rsi(src, len)", desc: "RSI" },
  { sig: "ta.sma(src, len) / ta.ema(src, len)", desc: "Moving averages" },
  { sig: "ta.macd(src, fast, slow, sig)", desc: "Returns [macd, signal, hist]" },
  { sig: "ta.bb(src, len, mult)", desc: "Returns [upper, mid, lower]" },
  { sig: "ta.vwap", desc: "Intraday VWAP" },
  { sig: "ta.atr(len) / ta.stoch(c, h, l, k)", desc: "ATR / Stochastic" },
  { sig: "ta.crossover(a,b) / ta.crossunder(a,b)", desc: "Cross detection" },
  { sig: "ta.highest(src, len) / ta.lowest(src, len)", desc: "Rolling max/min" },
  { sig: "ta.change(src, len=1)", desc: "Diff vs N bars ago" },
  { sig: "input.int/float/bool(default)", desc: "Parameters (uses default value)" },
  { sig: "src[n]", desc: "Historical value (n bars ago)" },
  { sig: "na, na(x), nz(x, 0)", desc: "NaN handling" },
  { sig: "math.max/min/abs/floor/sqrt/log", desc: "Math functions" },
  { sig: "plot(value)", desc: "What gets drawn on chart" },
  { sig: "── ORB (use directly, no ta. prefix) ──", desc: "" },
  { sig: "orb_high(minutes=15)", desc: "Opening range high, NaN while forming" },
  { sig: "orb_low(minutes=15)",  desc: "Opening range low" },
  { sig: "orb_signal(min, vol_mult, vol_period)", desc: "+1 long · -1 short · 0 none" },
  { sig: "── Not supported ──", desc: "" },
  { sig: "strategy.entry / strategy.exit", desc: "Broker calls" },
  { sig: "var / label.new / request.security", desc: "Stateful, drawing, multi-TF" },
];

interface Props {
  onAdd: (name: string, code: string, overlay: boolean) => Promise<void>;
  onClose: () => void;
}

export function CustomFormulaPanel({ onAdd, onClose }: Props) {
  const [name,       setName]       = useState("Custom");
  const [code,       setCode]       = useState(PINE_EXAMPLES[0].value);
  const [overlay,    setOverlay]    = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState("");
  const [showRef,    setShowRef]    = useState(false);
  const [aiPrompt,   setAiPrompt]   = useState("");
  const [generating, setGenerating] = useState(false);

  async function generateWithAI() {
    if (!aiPrompt.trim()) return;
    setGenerating(true);
    setError("");
    try {
      const res = await api.aiPineScript(aiPrompt.trim());
      setName(res.name);
      setCode(res.script);
      setOverlay(res.overlay);
    } catch (e: any) {
      setError(e.message ?? "AI generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function handleAdd() {
    if (!code.trim()) return;
    setLoading(true);
    setError("");
    try {
      await onAdd(name || "Custom", code.trim(), overlay);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border-b border-border bg-surface px-4 py-3 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-text-primary">Pine Script Indicator</span>
        <button onClick={onClose} className="text-text-muted hover:text-text-primary transition-colors">
          <X size={15} />
        </button>
      </div>

      {/* AI generation */}
      <div className="flex items-center gap-2">
        <input
          value={aiPrompt}
          onChange={e => setAiPrompt(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") generateWithAI(); }}
          placeholder='Describe an indicator — e.g. "RSI but smoothed with a 5-period EMA" — and let AI write the Pine Script'
          className="flex-1 bg-surface-2 border border-border rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent/50"
        />
        <Button size="sm" onClick={generateWithAI} disabled={generating || !aiPrompt.trim()}>
          {generating
            ? <><RefreshCw size={13} className="animate-spin" /> Generating…</>
            : <><Sparkles size={13} /> Generate with AI</>}
        </Button>
      </div>

      {/* Name + overlay */}
      <div className="flex items-center gap-3 flex-wrap">
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Indicator name"
          className="w-40 bg-surface-2 border border-border rounded-lg px-2.5 py-1.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
        <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={overlay}
            onChange={e => setOverlay(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-accent"
          />
          Overlay on price chart
          <span className="text-xs text-text-muted">(uncheck = separate pane)</span>
        </label>
      </div>

      {/* Code editor */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs text-text-muted">Pine Script v5 (indicator only)</label>
          <div className="flex items-center gap-2">
            <select
              className="bg-surface-2 border border-border rounded px-2 py-0.5 text-xs text-text-secondary focus:outline-none"
              value=""
              onChange={e => { if (e.target.value) setCode(e.target.value); }}
            >
              <option value="">Examples…</option>
              {PINE_EXAMPLES.map(ex => (
                <option key={ex.label} value={ex.value}>{ex.label}</option>
              ))}
            </select>
            <button
              onClick={() => setShowRef(v => !v)}
              className="flex items-center gap-1 text-xs text-accent hover:text-accent/80 transition-colors"
            >
              <BookOpen size={11} />
              Reference
              {showRef ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
            </button>
          </div>
        </div>

        <textarea
          value={code}
          onChange={e => setCode(e.target.value)}
          rows={8}
          spellCheck={false}
          className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-sm text-text-primary font-mono placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 resize-y leading-relaxed"
          placeholder={`//@version=5\nindicator("My Indicator")\nrsiVal = ta.rsi(close, 14)\nplot(rsiVal)`}
        />

        {error && (
          <p className="text-xs text-bear bg-bear-soft border border-bear-border rounded px-2 py-1 font-mono whitespace-pre-wrap">{error}</p>
        )}
      </div>

      {/* Reference */}
      {showRef && (
        <div className="bg-surface-2 border border-border rounded-lg p-3 text-xs space-y-0.5 max-h-52 overflow-y-auto">
          {PINE_REF.map(r =>
            r.desc === "" ? (
              <p key={r.sig} className="text-text-muted font-semibold mt-2 pt-1 border-t border-border text-xs tracking-wide first:mt-0 first:border-0 first:pt-0">
                {r.sig}
              </p>
            ) : (
              <div key={r.sig} className="flex gap-2">
                <code className="text-accent font-mono shrink-0 text-xs">{r.sig}</code>
                <span className="text-text-muted">— {r.desc}</span>
              </div>
            )
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <Button size="sm" onClick={handleAdd} disabled={loading || !code.trim()}>
          {loading ? "Loading…" : "Add to Chart"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}
