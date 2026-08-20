import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useCallback } from "react";

export interface TradingChartHandle {
  setSymbol: (yfSym: string, disp: string) => void;
  addIndicator: (type: string, params: Record<string, number>) => Promise<void>;
  clearAllIndicators: () => void;
  waitForReady: () => Promise<void>;
}
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  createSeriesMarkers,
} from "lightweight-charts";
import { api, type CandleBar, type Quote, type PivotPoints, type Strategy, type SymbolHit, type IndicatorParams, type StrategySignal, type AiWatch } from "@/lib/api";
import { signalMeaning, explainCondition, BIAS_LABEL } from "@/lib/explain";
import { detectPatterns, outlook, type PatternHit, type Outlook } from "@/lib/patterns";
import {
  FIB_LEVELS, TWO_CLICK, fibPrice, measure, rayData, snapToBar, trendData,
  type Drawing, type Point, type Tool,
} from "@/lib/drawings";
import { Button } from "@/components/ui/Button";
import { RefreshCw, Plus, X, ChevronDown, Code2, Wifi, GitBranch, Sparkles, MousePointer2, Minus, TrendingUp, Trash2, CandlestickChart, Compass, Eye, Maximize2, Minimize2,
  Crosshair, MoveUpRight, GitCommitVertical, Ruler, Type as TypeIcon, Magnet,
  EyeOff, Undo2, Spline } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { CustomFormulaPanel } from "./CustomFormulaPanel";

// ── Symbol databases ──────────────────────────────────────────────────────────
type SymbolEntry = { symbol: string; display: string; name: string; group: "NSE" | "Crypto" };

const NSE_STOCKS: SymbolEntry[] = [
  { symbol: "^NSEI",        display: "NIFTY 50",    name: "Nifty 50 Index",                group: "NSE" },
  { symbol: "^NSEBANK",     display: "BANKNIFTY",   name: "Bank Nifty Index",              group: "NSE" },
  { symbol: "^CNXIT",       display: "NIFTY IT",    name: "Nifty IT Index",                group: "NSE" },
  { symbol: "RELIANCE.NS",  display: "RELIANCE",    name: "Reliance Industries",           group: "NSE" },
  { symbol: "TCS.NS",       display: "TCS",         name: "Tata Consultancy Services",     group: "NSE" },
  { symbol: "INFY.NS",      display: "INFY",        name: "Infosys",                       group: "NSE" },
  { symbol: "HDFCBANK.NS",  display: "HDFCBANK",    name: "HDFC Bank",                     group: "NSE" },
  { symbol: "ICICIBANK.NS", display: "ICICIBANK",   name: "ICICI Bank",                    group: "NSE" },
  { symbol: "WIPRO.NS",     display: "WIPRO",       name: "Wipro",                         group: "NSE" },
  { symbol: "SBIN.NS",      display: "SBIN",        name: "State Bank of India",           group: "NSE" },
  { symbol: "BAJFINANCE.NS",display: "BAJFINANCE",  name: "Bajaj Finance",                 group: "NSE" },
  { symbol: "KOTAKBANK.NS", display: "KOTAKBANK",   name: "Kotak Mahindra Bank",           group: "NSE" },
  { symbol: "LT.NS",        display: "LT",          name: "Larsen & Toubro",               group: "NSE" },
  { symbol: "AXISBANK.NS",  display: "AXISBANK",    name: "Axis Bank",                     group: "NSE" },
  { symbol: "MARUTI.NS",    display: "MARUTI",      name: "Maruti Suzuki",                 group: "NSE" },
  { symbol: "ADANIENT.NS",  display: "ADANIENT",    name: "Adani Enterprises",             group: "NSE" },
  { symbol: "BHARTIARTL.NS",display: "BHARTIARTL",  name: "Bharti Airtel",                 group: "NSE" },
  { symbol: "ITC.NS",       display: "ITC",         name: "ITC",                           group: "NSE" },
  { symbol: "TATAMOTORS.NS",display: "TATAMOTORS",  name: "Tata Motors",                   group: "NSE" },
  { symbol: "TATASTEEL.NS", display: "TATASTEEL",   name: "Tata Steel",                    group: "NSE" },
  { symbol: "SUNPHARMA.NS", display: "SUNPHARMA",   name: "Sun Pharmaceutical",            group: "NSE" },
  { symbol: "HCLTECH.NS",   display: "HCLTECH",     name: "HCL Technologies",              group: "NSE" },
  { symbol: "TECHM.NS",     display: "TECHM",       name: "Tech Mahindra",                 group: "NSE" },
  { symbol: "ONGC.NS",      display: "ONGC",        name: "ONGC",                          group: "NSE" },
  { symbol: "NTPC.NS",      display: "NTPC",        name: "NTPC",                          group: "NSE" },
  { symbol: "TITAN.NS",     display: "TITAN",       name: "Titan Company",                 group: "NSE" },
  { symbol: "ASIANPAINT.NS",display: "ASIANPAINT",  name: "Asian Paints",                  group: "NSE" },
  { symbol: "BAJAJFINSV.NS",display: "BAJAJFINSV",  name: "Bajaj Finserv",                 group: "NSE" },
  { symbol: "DRREDDY.NS",   display: "DRREDDY",     name: "Dr. Reddy's Laboratories",      group: "NSE" },
  { symbol: "CIPLA.NS",     display: "CIPLA",       name: "Cipla",                         group: "NSE" },
  { symbol: "NESTLEIND.NS", display: "NESTLEIND",   name: "Nestle India",                  group: "NSE" },
  { symbol: "ULTRACEMCO.NS",display: "ULTRACEMCO",  name: "UltraTech Cement",              group: "NSE" },
  { symbol: "GRASIM.NS",    display: "GRASIM",      name: "Grasim Industries",             group: "NSE" },
  { symbol: "EICHERMOT.NS", display: "EICHERMOT",   name: "Eicher Motors",                 group: "NSE" },
  { symbol: "BPCL.NS",      display: "BPCL",        name: "Bharat Petroleum",              group: "NSE" },
  { symbol: "COALINDIA.NS", display: "COALINDIA",   name: "Coal India",                    group: "NSE" },
  { symbol: "POWERGRID.NS", display: "POWERGRID",   name: "Power Grid Corp",               group: "NSE" },
  { symbol: "DIVISLAB.NS",  display: "DIVISLAB",    name: "Divi's Laboratories",           group: "NSE" },
  { symbol: "HINDUNILVR.NS",display: "HINDUNILVR",  name: "Hindustan Unilever",            group: "NSE" },
];

const CRYPTO_SYMBOLS: SymbolEntry[] = [
  { symbol: "BTC-USD",  display: "BTC",   name: "Bitcoin",          group: "Crypto" },
  { symbol: "ETH-USD",  display: "ETH",   name: "Ethereum",         group: "Crypto" },
  { symbol: "SOL-USD",  display: "SOL",   name: "Solana",           group: "Crypto" },
  { symbol: "BNB-USD",  display: "BNB",   name: "Binance Coin",     group: "Crypto" },
  { symbol: "XRP-USD",  display: "XRP",   name: "XRP",              group: "Crypto" },
  { symbol: "ADA-USD",  display: "ADA",   name: "Cardano",          group: "Crypto" },
  { symbol: "AVAX-USD", display: "AVAX",  name: "Avalanche",        group: "Crypto" },
  { symbol: "DOGE-USD", display: "DOGE",  name: "Dogecoin",         group: "Crypto" },
  { symbol: "DOT-USD",  display: "DOT",   name: "Polkadot",         group: "Crypto" },
  { symbol: "LINK-USD", display: "LINK",  name: "Chainlink",        group: "Crypto" },
  { symbol: "MATIC-USD",display: "MATIC", name: "Polygon",          group: "Crypto" },
  { symbol: "LTC-USD",  display: "LTC",   name: "Litecoin",         group: "Crypto" },
  { symbol: "UNI-USD",  display: "UNI",   name: "Uniswap",          group: "Crypto" },
  { symbol: "ATOM-USD", display: "ATOM",  name: "Cosmos",           group: "Crypto" },
  { symbol: "NEAR-USD", display: "NEAR",  name: "NEAR Protocol",    group: "Crypto" },
];

const ALL_SYMBOLS = [...CRYPTO_SYMBOLS, ...NSE_STOCKS];

export function isCrypto(symbol: string): boolean {
  return symbol.endsWith("-USD") || symbol.endsWith("-USDT");
}

// Indian symbols price in ₹; everything else (crypto, US stocks) in $.
export function isINR(symbol: string): boolean {
  return symbol.endsWith(".NS") || symbol.endsWith(".BO") || symbol.startsWith("^");
}

function symbolToYF(input: string): string {
  const upper = input.trim().toUpperCase();
  // Already a valid yfinance symbol
  if (upper.startsWith("^") || upper.endsWith(".NS") || upper.endsWith(".BO") || upper.endsWith("-USD")) return upper;
  const match = ALL_SYMBOLS.find(s => s.display === upper || s.symbol === upper);
  if (match) return match.symbol;
  // Crypto shorthand: BTC → BTC-USD
  const cryptoMatch = CRYPTO_SYMBOLS.find(s => s.display === upper);
  if (cryptoMatch) return cryptoMatch.symbol;
  // Fallback: a plain ticker is a US stock (yfinance serves US symbols with no suffix).
  return upper;
}

function displayName(symbol: string): string {
  const match = ALL_SYMBOLS.find(s => s.symbol === symbol);
  if (match) return match.display;
  if (symbol.endsWith("-USD")) return symbol.replace("-USD", "");
  return symbol.replace(".NS", "").replace(".BO", "");
}

// ── Indicator catalogue ────────────────────────────────────────────────────────

const COLORS = ["#f59e0b","#3b82f6","#ec4899","#10b981","#8b5cf6","#f97316","#06b6d4","#84cc16"];

const IND_DEFS: Record<string, {
  label: string; category: string; oscillator: boolean;
  params: Array<{ key: string; label: string; default: number; step?: number }>;
}> = {
  // Trend
  EMA:   { label:"EMA",             category:"Trend",      oscillator:false, params:[{key:"period",label:"Period",default:20}] },
  SMA:   { label:"SMA",             category:"Trend",      oscillator:false, params:[{key:"period",label:"Period",default:20}] },
  MACD:  { label:"MACD",            category:"Trend",      oscillator:true,  params:[{key:"fast",label:"Fast",default:12},{key:"slow",label:"Slow",default:26},{key:"signal",label:"Signal",default:9}] },
  // Momentum
  RSI:   { label:"RSI",             category:"Momentum",   oscillator:true,  params:[{key:"period",label:"Period",default:14}] },
  STOCH: { label:"Stochastic",      category:"Momentum",   oscillator:true,  params:[{key:"k",label:"%K",default:14},{key:"d",label:"%D",default:3},{key:"smooth",label:"Smooth",default:3}] },
  // Volatility
  BB:    { label:"Bollinger Bands", category:"Volatility", oscillator:false, params:[{key:"period",label:"Period",default:20},{key:"std",label:"Std Dev",default:2}] },
  ATR:   { label:"ATR",             category:"Volatility", oscillator:true,  params:[{key:"period",label:"Period",default:14}] },
  // ORB
  VWAP:  { label:"VWAP",            category:"ORB",        oscillator:false, params:[] },
  ORB:   { label:"ORB Suite",       category:"ORB",        oscillator:false,
    params:[
      {key:"minutes",    label:"ORB Min",    default:15},
      {key:"vol_mult",   label:"Vol Mult",   default:1.2, step:0.1},
      {key:"vol_period", label:"Vol Period", default:20},
    ]
  },
  // Support & Resistance
  SR:    { label:"Support & Resistance", category:"S/R", oscillator:false,
    params:[{key:"lookback",label:"Lookback",default:5},{key:"levels",label:"Levels",default:3}]
  },
  AI_SR: { label:"AI Support & Resistance", category:"S/R", oscillator:false, params:[] },
  PIVOT: { label:"Pivot Points",        category:"S/R", oscillator:false, params:[] },
  // Trend overlay
  SUPERTREND: { label:"Supertrend", category:"Trend", oscillator:false,
    params:[{key:"period",label:"Period",default:10},{key:"multiplier",label:"Multiplier",default:3,step:0.5}]
  },
  PSAR: { label:"Parabolic SAR", category:"Trend", oscillator:false,
    params:[{key:"step",label:"Step",default:0.02,step:0.01},{key:"max_step",label:"Max Step",default:0.2,step:0.05}]
  },
  // Oscillators
  ADX: { label:"ADX", category:"Momentum", oscillator:true,
    params:[{key:"period",label:"Period",default:14}]
  },
  CCI: { label:"CCI", category:"Momentum", oscillator:true,
    params:[{key:"period",label:"Period",default:20}]
  },
};

interface ActiveIndicator {
  id: string; type: string; params: Record<string,number>;
  color: string; series: ISeriesApi<any>[]; pane: number;
  priceLines?: any[]; // IPriceLine[] — for S/R horizontal levels
}

const TIMEFRAMES = ["1m","5m","15m","30m","1h","4h","1d"];

// ── Component ──────────────────────────────────────────────────────────────────

export const TradingChart = forwardRef<
  TradingChartHandle,
  {
    defaultSymbol?: string;
    onSymbolChange?: (yfSymbol: string, displaySym: string) => void;
    /** Every quote poll, so a sibling panel can price an order without polling again. */
    onQuote?: (q: Quote) => void;
    /** Full-screen lives on the page (it covers the whole terminal), but the control belongs
     *  here — on the chart toolbar, where someone looking at the chart will find it. */
    onToggleFullscreen?: () => void;
    fullscreen?: boolean;
  }
>(function TradingChart({
  defaultSymbol = "^NSEI",
  onSymbolChange,
  onQuote,
  onToggleFullscreen,
  fullscreen = false,
}, ref) {
  const containerRef  = useRef<HTMLDivElement>(null);
  const chartRef      = useRef<IChartApi | null>(null);
  const candleRef     = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lastBarRef    = useRef<CandleBar | null>(null);
  // SR signal times — kept so candle colors survive 60 s refreshes
  const srSignalsRef  = useRef<{ buy: Set<number>; sell: Set<number> } | null>(null);

  const [symbol,      setSymbol]      = useState(defaultSymbol);
  const [inputSym,    setInputSym]    = useState(displayName(defaultSymbol));
  const [timeframe,   setTimeframe]   = useState("5m");
  const [loading,     setLoading]     = useState(false);
  const loadingRef = useRef(false);
  const [quote,       setQuote]       = useState<Quote | null>(null);
  const [liveTs,      setLiveTs]      = useState<number>(0); // last quote fetch time
  const [showSymSug,  setShowSymSug]  = useState(false);
  const [usHits,      setUsHits]      = useState<SymbolHit[]>([]); // live US stock search
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showCustom,  setShowCustom]  = useState(false);
  const [showStratMenu, setShowStratMenu] = useState(false);
  const [myStrats,     setMyStrats]     = useState<Strategy[]>([]);
  const pendingStrategyInds = useRef<Array<{ type: string; params: Record<string, number> }> | null>(null);
  const [appliedStrategy, setAppliedStrategy] = useState<{ id: string; name: string } | null>(null);
  const markersApiRef = useRef<ReturnType<typeof createSeriesMarkers> | null>(null);
  const [activeInds,  setActiveInds]  = useState<ActiveIndicator[]>([]);
  const [nextPane,    setNextPane]    = useState(1);
  // AI-picked levels: the note Claude returned, and the levels themselves so they can be
  // frozen onto a strategy. Tagged with the timeframe they were picked on.
  // Signal markers keyed by bar time, so a crosshair hover can find the one under the cursor.
  const signalsByTimeRef = useRef<Map<number, StrategySignal> | null>(null);
  const [hoveredSignal, setHoveredSignal] = useState<
    { sig: StrategySignal; x: number; y: number } | null
  >(null);

  // ── Drawing tools ──
  // ponytail: drawings live only in this session — no persistence until someone asks.
  // The list below is the source of truth; the chart objects are rebuilt from it, which is why
  // hide/undo/delete are each one line rather than three teardown paths.
  const [tool, setTool] = useState<Tool>("cursor");
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [magnet,   setMagnet]   = useState(true);
  const [hidden,   setHidden]   = useState(false);
  const [pending,  setPending]  = useState<Point | null>(null);   // first click of a 2-click tool
  const [measured, setMeasured] = useState<{ pct: number; change: number; bars: number } | null>(null);

  // Click handling is bound once, so everything it needs is read through refs.
  const toolRef    = useRef(tool);    toolRef.current    = tool;
  const magnetRef  = useRef(magnet);  magnetRef.current  = magnet;
  const pendingRef = useRef<Point | null>(null);
  const nextId     = useRef(1);
  /** Chart objects currently on screen, keyed by drawing id, so a rebuild can clean up. */
  const paintedRef = useRef<Map<number, { series: ISeriesApi<"Line">[]; lines: any[] }>>(new Map());
  /** The dashed shape shown while the pointer is still down. */
  const previewRef = useRef<ISeriesApi<"Line"> | null>(null);

  // ── Candlestick patterns & market outlook ──
  const barsRef = useRef<CandleBar[]>([]);
  const [patterns, setPatterns] = useState<PatternHit[] | null>(null);
  // Bars live in a ref, but the buttons that need them are rendered — without this they
  // stayed clickable while the chart was still loading and simply did nothing.
  const [barsReady, setBarsReady] = useState(false);
  const patternsByTimeRef = useRef<Map<number, PatternHit> | null>(null);
  const [hoveredPattern, setHoveredPattern] = useState<
    { hit: PatternHit; x: number; y: number } | null
  >(null);
  const [view,     setView]     = useState<Outlook | null>(null);
  const patternsOnRef = useRef(false);
  patternsOnRef.current = patterns !== null;

  // ── AI watch ──
  // Each read costs an Anthropic call, so it fires only when a *new* pattern prints on the
  // newest bar, at most once per bar, and stops entirely after MAX_AI_READS in a session.
  const MAX_AI_READS = 20;
  const [watching, setWatching] = useState(false);
  const [aiRead,   setAiRead]   = useState<AiWatch | null>(null);
  const [readCount, setReadCount] = useState(0);
  const watchRef     = useRef({ on: false, reads: 0, lastBar: 0 });
  watchRef.current.on = watching;
  // Two independent marker sources share one series, so each keeps its own list and
  // applyMarkers() writes the union — otherwise whichever ran last wipes the other.
  const strategyMarkersRef = useRef<any[]>([]);
  const patternMarkersRef  = useRef<any[]>([]);

  const [aiNote,      setAiNote]      = useState("");
  const [aiBusy,      setAiBusy]      = useState(false);
  const [aiLevels,    setAiLevels]    = useState<
    { support: number[]; resistance: number[]; timeframe: string } | null
  >(null);

  // ── Init chart ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => css.getPropertyValue(n).trim();
    const chart = createChart(containerRef.current, {
      layout:   { background: { type: ColorType.Solid, color: v("--bg-surface") }, textColor: v("--text-secondary") },
      grid:     { vertLines: { color: v("--chart-grid") }, horzLines: { color: v("--chart-grid") } },
      crosshair:{ mode: 1 },
      rightPriceScale: { borderColor: v("--border") },
      timeScale:       { borderColor: v("--border"), timeVisible: true, secondsVisible: false },
      width:  containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#089981", downColor: "#ef4444",
      borderVisible: false, wickUpColor: "#089981", wickDownColor: "#ef4444",
    });
    chartRef.current  = chart;
    candleRef.current = candles;

    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      chart.resize(width, height);
    });
    ro.observe(containerRef.current);

    // Hovering a bar that carries a signal explains what the signal means. Reads from a ref
    // rather than state so this subscription is set up once and never needs re-binding.
    chart.subscribeCrosshairMove((param) => {
      const t = param.time as number | undefined;
      if (t == null || !param.point) { setHoveredSignal(null); setHoveredPattern(null); return; }
      const { x, y } = param.point;

      const sig = signalsByTimeRef.current?.get(t);
      setHoveredSignal(sig ? { sig, x, y } : null);

      const hit = patternsByTimeRef.current?.get(t);
      setHoveredPattern(hit ? { hit, x, y } : null);
    });

    return () => { ro.disconnect(); chart.remove(); };
  }, []);

  /**
   * Press, drag, release — the way every charting tool works, with a live preview under the
   * cursor. A two-click flow made you guess where the line would land before you saw it; here
   * you see the shape while you are still holding it.
   *
   * A press that never moves still counts as a click, so the one-point tools (horizontal,
   * vertical, note) work with a tap and two-point tools keep a click-click fallback.
   */
  useEffect(() => {
    const el = containerRef.current;
    const chart = chartRef.current;
    const series = candleRef.current;
    if (!el || !chart || !series) return;

    /** Screen pixels → a point on the chart, with the magnet applied. */
    const toPoint = (clientX: number, clientY: number): Point | null => {
      const rect = el.getBoundingClientRect();
      const t = chart.timeScale().coordinateToTime(clientX - rect.left);
      const raw = series.coordinateToPrice(clientY - rect.top);
      if (t == null || raw == null) return null;
      const time = t as number;
      const price = magnetRef.current
        ? snapToBar(raw, barsRef.current.find(b => b.time === time))
        : raw;
      return { time, price };
    };

    const add = (d: Omit<Drawing, "id">) =>
      setDrawings(list => [...list, { ...d, id: nextId.current++ } as Drawing]);

    let anchor: Point | null = null;
    let startPx = { x: 0, y: 0 };
    let dragging = false;
    let frame = 0;

    /** The shape being dragged, drawn on a scratch series and thrown away on release. */
    const showPreview = (a: Point, b: Point, tool: Tool) => {
      if (!previewRef.current) {
        previewRef.current = chart.addSeries(LineSeries, {
          color: "#f59e0b", lineWidth: 2, lineStyle: 2,
          priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
        }, 0);
      }
      const last = barsRef.current.at(-1)?.time ?? b.time;
      previewRef.current.setData(
        (tool === "ray" ? rayData(a, b, last) : trendData(a, b)) as any,
      );
    };
    const dropPreview = () => {
      if (!previewRef.current) return;
      try { chart.removeSeries(previewRef.current); } catch { /* already gone */ }
      previewRef.current = null;
    };

    const onDown = (e: PointerEvent) => {
      const t = toolRef.current;
      if (t === "cursor" || e.button !== 0) return;
      const p = toPoint(e.clientX, e.clientY);
      if (!p) return;
      anchor = p;
      startPx = { x: e.clientX, y: e.clientY };
      dragging = false;
      el.setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (!anchor) return;
      const moved = Math.hypot(e.clientX - startPx.x, e.clientY - startPx.y);
      if (moved < 4) return;              // a hand tremor is not a drag
      dragging = true;
      const t = toolRef.current;
      if (!TWO_CLICK.includes(t)) return; // one-point tools have nothing to preview
      // One preview per frame: pointermove fires far faster than the chart can redraw.
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const p = toPoint(e.clientX, e.clientY);
        if (anchor && p) showPreview(anchor, p, t);
      });
    };

    const onUp = (e: PointerEvent) => {
      const t = toolRef.current;
      const from = anchor;
      anchor = null;
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      dropPreview();
      try { el.releasePointerCapture(e.pointerId); } catch { /* never captured */ }
      if (t === "cursor" || !from) return;

      const to = toPoint(e.clientX, e.clientY);

      if (!dragging) {
        // A tap. One-point tools fire; two-point tools fall back to click-anchor-click.
        if (t === "hline") add({ kind: "hline", price: from.price } as any);
        else if (t === "vline") add({ kind: "vline", time: from.time } as any);
        else if (t === "text") {
          const text = window.prompt("Note for this point on the chart:")?.trim();
          if (text) add({ kind: "text", at: from, text } as any);
        } else {
          const first = pendingRef.current;
          if (!first) { pendingRef.current = from; setPending(from); return; }
          pendingRef.current = null;
          setPending(null);
          if (t === "measure") setMeasured(measure(first, from));
          else add({ kind: t, a: first, b: from } as any);
        }
        return;
      }

      if (!to || !TWO_CLICK.includes(t)) return;
      pendingRef.current = null;
      setPending(null);
      if (t === "measure") setMeasured(measure(from, to));
      else add({ kind: t, a: from, b: to } as any);
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      dropPreview();
    };
  }, []);

  // A drag has to mean one thing at a time: with a tool selected it draws, so the chart must
  // stop panning under it.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const idle = tool === "cursor";
    chart.applyOptions({ handleScroll: idle, handleScale: idle });
  }, [tool]);

  const clearDrawings = useCallback(() => {
    setDrawings([]);
    setMeasured(null);
    pendingRef.current = null;
    setPending(null);
    setTool("cursor");
  }, []);

  const undoDrawing = useCallback(() => setDrawings(list => list.slice(0, -1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      pendingRef.current = null;
      setPending(null);
      setMeasured(null);
      setTool("cursor");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Overlay positions are pixel coordinates, so they must be recomputed on every pan, zoom
  // and resize — none of which re-render React on their own.
  const [overlayTick, setOverlayTick] = useState(0);
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const bump = () => setOverlayTick(n => n + 1);
    chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
    window.addEventListener("resize", bump);
    return () => {
      try { chart.timeScale().unsubscribeVisibleLogicalRangeChange(bump); } catch {}
      window.removeEventListener("resize", bump);
    };
  }, []);

  /**
   * Paints the model onto the chart. Everything is torn down and redrawn: with at most a few
   * dozen drawings that is cheaper than diffing, and it cannot leave an orphan behind — which
   * the previous push-only approach did every time a symbol changed.
   */
  useEffect(() => {
    const chart = chartRef.current;
    const candles = candleRef.current;
    if (!chart || !candles) return;

    for (const painted of paintedRef.current.values()) {
      painted.series.forEach(s => { try { chart.removeSeries(s); } catch {} });
      painted.lines.forEach(l => { try { (candles as any).removePriceLine(l); } catch {} });
    }
    paintedRef.current.clear();
    if (hidden) return;

    const GOLD = "#f59e0b";
    const line = (data: any[], color = GOLD, width = 2, style = 0) => {
      const s = chart.addSeries(LineSeries, {
        color, lineWidth: width as any, lineStyle: style as any,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      }, 0);
      s.setData(data as any);
      return s;
    };
    const priceLine = (price: number, title = "", color = GOLD, style = 0) =>
      (candles as any).createPriceLine({
        price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title,
      });

    const lastTime = barsRef.current.at(-1)?.time ?? 0;

    for (const d of drawings) {
      const painted = { series: [] as ISeriesApi<"Line">[], lines: [] as any[] };
      if (d.kind === "hline") {
        painted.lines.push(priceLine(d.price));
      } else if (d.kind === "trend") {
        painted.series.push(line(trendData(d.a, d.b)));
      } else if (d.kind === "ray") {
        painted.series.push(line(rayData(d.a, d.b, lastTime)));
      } else if (d.kind === "fib") {
        // Levels as labelled price lines: the label is the point of a fib, not the geometry.
        FIB_LEVELS.forEach(lv => painted.lines.push(priceLine(
          fibPrice(d.a, d.b, lv),
          `${(lv * 100).toFixed(1).replace(/\.0$/, "")}%`,
          lv === 0 || lv === 1 ? GOLD : "#8b5cf6",
          lv === 0 || lv === 1 ? 0 : 2,
        )));
      }
      paintedRef.current.set(d.id, painted);
    }
  }, [drawings, hidden, symbol, timeframe]);

  const applyMarkers = useCallback(() => {
    if (!candleRef.current) return;
    const all = [...strategyMarkersRef.current, ...patternMarkersRef.current].sort((a, b) => a.time - b.time);
    if (markersApiRef.current) markersApiRef.current.setMarkers(all);
    else markersApiRef.current = createSeriesMarkers(candleRef.current, all as any) as any;
  }, []);

  /** Called on every candle refresh while watching. One AI read per new pattern, max. */
  const maybeAskAI = useCallback(async (bars: CandleBar[], hits: PatternHit[]) => {
    const w = watchRef.current;
    if (!w.on || !bars.length) return;
    const newest = bars[bars.length - 1];
    const fresh = hits[hits.length - 1];
    // Only a pattern on the newest bar is news; anything older was already read or missed.
    if (!fresh || fresh.time !== newest.time || fresh.time === w.lastBar) return;
    if (w.reads >= MAX_AI_READS) return;

    w.lastBar = fresh.time;
    w.reads += 1;
    setReadCount(w.reads);
    try {
      const read = await api.aiWatch({ symbol, timeframe, pattern: fresh.name });
      if (!watchRef.current.on) return;   // toggled off while the call was in flight
      setAiRead(read);
      toast(`${fresh.name} on ${displayName(symbol)}`, { description: read.headline });
    } catch {
      // A failed read must leave the chart as it was — the local pattern marker still stands.
      w.reads -= 1;
      setReadCount(w.reads);
    }
  }, [symbol, timeframe]);

  const showPatterns = useCallback((bars: CandleBar[]) => {
    const hits = detectPatterns(bars);
    // ponytail: only the newest 30 get drawn — a full year of labels is unreadable.
    const recent = hits.slice(-30);
    patternMarkersRef.current = recent.map(h => ({
      time:     h.time,
      position: h.bias === "down" ? "aboveBar" : "belowBar",
      color:    h.bias === "up" ? "#089981" : h.bias === "down" ? "#ef4444" : "#94a3b8",
      shape:    h.bias === "up" ? "arrowUp" : h.bias === "down" ? "arrowDown" : "circle",
      text:     h.name,
    }));
    applyMarkers();
    patternsByTimeRef.current = new Map(recent.map(h => [h.time, h]));
    setPatterns(recent);
    setView(outlook(bars, hits));
    maybeAskAI(bars, hits);
  }, [applyMarkers, maybeAskAI]);

  const togglePatterns = useCallback(() => {
    if (patterns) {
      patternMarkersRef.current = [];
      applyMarkers();
      patternsByTimeRef.current = null;
      setHoveredPattern(null);
      setPatterns(null);
      setView(null);
      setWatching(false);
      watchRef.current.on = false;
      return;
    }
    if (barsRef.current.length) showPatterns(barsRef.current);
  }, [patterns, applyMarkers, showPatterns]);

  // ── Load full candles ───────────────────────────────────────────────────────
  const loadCandles = useCallback(async (sym = symbol, tf = timeframe) => {
    if (!candleRef.current) return;
    loadingRef.current = true; setLoading(true);
    try {
      const bars = await api.candles(sym, tf);

      // Re-apply SR signal colors if SR indicator is active
      const sr = srSignalsRef.current;
      const colored = sr
        ? bars.map(b => ({
            ...b,
            ...(sr.buy.has(b.time)
              ? { color: "#089981", borderColor: "#089981", wickColor: "#089981" }
              : sr.sell.has(b.time)
              ? { color: "#ef4444", borderColor: "#ef4444", wickColor: "#ef4444" }
              : {}),
          }))
        : bars;

      candleRef.current.setData(colored as any);
      chartRef.current?.timeScale().fitContent();
      barsRef.current = bars;
      setBarsReady(bars.length > 0);
      if (bars.length > 0) lastBarRef.current = bars[bars.length - 1];
      // Markers are keyed by bar time, so they'd point at nothing after a reload.
      if (patternsOnRef.current && bars.length) showPatterns(bars);
    } catch (e) {
      console.error("Candle load error:", e);
    } finally {
      loadingRef.current = false; setLoading(false);
    }
  }, [symbol, timeframe, showPatterns]);

  useEffect(() => { loadCandles(symbol, timeframe); }, [symbol, timeframe]);

  // ── Fast quote poll — every 5 seconds ──────────────────────────────────────
  const fetchQuote = useCallback(async (sym = symbol) => {
    try {
      const q = await api.quote(sym);
      setQuote(q);
      onQuote?.(q);
      setLiveTs(Date.now());

      // Live-update last candle's close price
      if (candleRef.current && lastBarRef.current) {
        const bar = lastBarRef.current;
        const updated: CandleBar = {
          ...bar,
          close: q.price,
          high:  Math.max(bar.high, q.price),
          low:   Math.min(bar.low,  q.price),
        };
        candleRef.current.update(updated as any);
        lastBarRef.current = updated;
      }
    } catch {
      // silently ignore quote errors
    }
  }, [symbol]);

  // Initial quote fetch on symbol change
  useEffect(() => { fetchQuote(symbol); }, [symbol]);

  // Poll every 5 seconds
  useEffect(() => {
    const t = setInterval(() => fetchQuote(symbol), 5_000);
    return () => clearInterval(t);
  }, [symbol, fetchQuote]);

  // Full candle refresh every 60 seconds
  useEffect(() => {
    const t = setInterval(() => loadCandles(symbol, timeframe), 60_000);
    return () => clearInterval(t);
  }, [symbol, timeframe, loadCandles]);

  // ── Apply a saved strategy's indicators to the chart ────────────────────────
  // Maps strategy indicator rows to the chart's built-in indicator types.
  // AI_SR is deliberately absent below: its levels are frozen on the strategy, and calling
  // addIndicator("AI_SR") would re-pick fresh ones — drawing levels the strategy isn't using.
  function mapStrategyInd(ind: { indicator_type: string; params: IndicatorParams | null }) {
    const raw = ind.params ?? {};
    // Params can now hold level arrays (AI_SR); every overlay below wants scalars.
    const p: Record<string, number | undefined> = {};
    for (const [k, v] of Object.entries(raw)) if (typeof v === "number") p[k] = v;
    switch (ind.indicator_type) {
      case "EMA": case "SMA": case "RSI": case "ATR": case "ADX": case "CCI":
        return [{ type: ind.indicator_type, params: { period: p.period ?? 14 } }];
      case "MACD":       return [{ type: "MACD", params: { fast: p.fast ?? 12, slow: p.slow ?? 26, signal: p.signal ?? 9 } }];
      case "BB":         return [{ type: "BB", params: { period: p.period ?? 20, std: p.std ?? 2 } }];
      case "STOCH":      return [{ type: "STOCH", params: { k: p.k ?? 14, d: 3, smooth: p.smooth ?? 3 } }];
      case "VWAP":       return [{ type: "VWAP", params: {} }];
      case "SUPERTREND": return [{ type: "SUPERTREND", params: { period: p.period ?? 10, multiplier: p.multiplier ?? 3 } }];
      case "PSAR":       return [{ type: "PSAR", params: { step: p.step ?? 0.02, max_step: p.max_step ?? 0.2 } }];
      case "EMA_CROSS":  return [{ type: "EMA", params: { period: p.fast ?? 20 } }, { type: "EMA", params: { period: p.slow ?? 50 } }];
      default:           return []; // DONCHIAN / VOLUME have no chart overlay yet
    }
  }

  // BUY/SELL markers for the applied strategy, drawn on the candle series.
  async function loadStrategySignals(strategyId: string) {
    if (!candleRef.current) return;
    try {
      const { signals } = await api.strategySignals(strategyId);
      const markers = signals.map(sig => sig.action === "BUY"
        ? { time: sig.time as any, position: "belowBar" as const, color: "#089981", shape: "arrowUp" as const,   text: "B" }
        : { time: sig.time as any, position: "aboveBar" as const, color: "#ef4444", shape: "arrowDown" as const, text: "S" });
      strategyMarkersRef.current = markers;
      applyMarkers();
      // Keep the signals themselves so hovering a marker can explain what it means.
      signalsByTimeRef.current = new Map(signals.map(s => [s.time, s]));
    } catch { /* markers are best-effort */ }
  }

  function clearAppliedStrategy() {
    strategyMarkersRef.current = [];
    applyMarkers();
    signalsByTimeRef.current = null;
    setHoveredSignal(null);
    setAppliedStrategy(null);
  }

  const pendingStrategyId = useRef<string | null>(null);

  function applyStrategy(strat: Strategy) {
    setShowStratMenu(false);
    [...activeInds].forEach(ind => removeIndicator(ind.id));
    setAppliedStrategy({ id: strat.id, name: strat.name });
    const mapped = (strat.strategy_indicators ?? []).flatMap(mapStrategyInd);
    if (symbol === strat.symbol && timeframe === strat.timeframe) {
      (async () => {
        for (const m of mapped) { try { await addIndicator(m.type, m.params); } catch {} }
        await loadStrategySignals(strat.id);
      })();
    } else {
      pendingStrategyInds.current = mapped;
      pendingStrategyId.current = strat.id;
      setTimeframe(strat.timeframe);
      applySymbol(strat.symbol, displayName(strat.symbol));
    }
  }

  // After a strategy switches symbol/timeframe, apply its indicators with fresh state.
  useEffect(() => {
    const pend = pendingStrategyInds.current;
    if (!pend) return;
    pendingStrategyInds.current = null;
    const sid = pendingStrategyId.current;
    pendingStrategyId.current = null;
    (async () => {
      for (const m of pend) { try { await _latestAddIndicator.current(m.type, m.params); } catch {} }
      if (sid) await loadStrategySignals(sid);
    })();
  }, [symbol, timeframe]);

  // ── Add built-in indicator ──────────────────────────────────────────────────
  async function addIndicator(type: string, params: Record<string,number>) {
    if (!chartRef.current) return;
    const def   = IND_DEFS[type];
    const color = COLORS[activeInds.length % COLORS.length];
    const id    = `${type}-${Date.now()}`;
    const pane  = def.oscillator ? nextPane : 0;
    const seriesList: ISeriesApi<any>[] = [];

    const cf = (formula: string, name: string) =>
      api.customIndicator({ symbol, timeframe, formula, name });

    try {
      if (type === "VWAP") {
        const data = await cf("vwap()", "VWAP");
        const s = chartRef.current.addSeries(LineSeries, {
          color: "#f97316", lineWidth: 1, priceLineVisible: false, title: "VWAP",
        }, 0);
        s.setData(data as any);
        seriesList.push(s);

      } else if (type === "ORB") {
        const { minutes = 15, vol_mult = 1.2, vol_period = 20 } = params;
        const sigPane = nextPane;
        const [ohData, olData, vwData, sigData] = await Promise.all([
          cf(`orb_high(${minutes})`,                            "ORB High"),
          cf(`orb_low(${minutes})`,                             "ORB Low"),
          cf("vwap()",                                          "VWAP"),
          cf(`orb_signal(${minutes}, ${vol_mult}, ${vol_period})`, "ORB Signal"),
        ]);
        const ohS  = chartRef.current.addSeries(LineSeries, { color:"#089981", lineWidth:2, priceLineVisible:false, title:"ORB High"   }, 0);
        const olS  = chartRef.current.addSeries(LineSeries, { color:"#ef4444", lineWidth:2, priceLineVisible:false, title:"ORB Low"    }, 0);
        const vwS  = chartRef.current.addSeries(LineSeries, { color:"#f97316", lineWidth:1, priceLineVisible:false, title:"VWAP"       }, 0);
        const sigS = chartRef.current.addSeries(LineSeries, { color,           lineWidth:1, priceLineVisible:false, title:"ORB Signal" }, sigPane);
        ohS.setData(ohData as any); olS.setData(olData as any);
        vwS.setData(vwData as any); sigS.setData(sigData as any);
        seriesList.push(ohS, olS, vwS, sigS);
        setNextPane(p => p + 1);

      } else if (type === "BB") {
        const [mid, upper, lower] = await Promise.all([
          api.indicatorPreview({ symbol, timeframe, indicator_type: "BB",       ...params }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "BB_UPPER", ...params }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "BB_LOWER", ...params }),
        ]);
        const midS = chartRef.current.addSeries(LineSeries, { color, lineWidth:1, priceLineVisible:false, title:"BB mid"   }, pane);
        const upS  = chartRef.current.addSeries(LineSeries, { color, lineWidth:1, priceLineVisible:false, lineStyle:2, title:"BB upper" }, pane);
        const loS  = chartRef.current.addSeries(LineSeries, { color, lineWidth:1, priceLineVisible:false, lineStyle:2, title:"BB lower" }, pane);
        midS.setData(mid as any); upS.setData(upper as any); loS.setData(lower as any);
        seriesList.push(midS, upS, loS);

      } else if (type === "MACD") {
        const [line, sig] = await Promise.all([
          api.indicatorPreview({ symbol, timeframe, indicator_type: "MACD",        ...params }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "MACD_SIGNAL", ...params }),
        ]);
        const lineS = chartRef.current.addSeries(LineSeries,      { color,           lineWidth:1, priceLineVisible:false, title:"MACD"   }, pane);
        const sigS  = chartRef.current.addSeries(LineSeries,      { color:"#ef4444", lineWidth:1, priceLineVisible:false, title:"Signal" }, pane);
        const histS = chartRef.current.addSeries(HistogramSeries, { color,           priceLineVisible:false, title:"Hist" }, pane);
        lineS.setData(line as any); sigS.setData(sig as any);
        histS.setData(line.map((d:any) => ({ time: d.time, value: d.value })) as any);
        seriesList.push(lineS, sigS, histS);

      } else if (type === "SR") {
        const { lookback = 5, levels = 3 } = params;
        const [srData, bars] = await Promise.all([
          api.supportResistance({ symbol, timeframe, lookback, levels }),
          api.candles(symbol, timeframe),
        ]);

        if (candleRef.current) {
          const priceLines: any[] = [];

          // ── Horizontal S/R price lines ──────────────────────────────────────
          for (const lvl of srData.support) {
            priceLines.push((candleRef.current as any).createPriceLine({
              price: lvl, color: "#089981", lineWidth: 1,
              lineStyle: 2, axisLabelVisible: true,
              title: `S ${lvl.toLocaleString("en-IN")}`,
            }));
          }
          for (const lvl of srData.resistance) {
            priceLines.push((candleRef.current as any).createPriceLine({
              price: lvl, color: "#ef4444", lineWidth: 1,
              lineStyle: 2, axisLabelVisible: true,
              title: `R ${lvl.toLocaleString("en-IN")}`,
            }));
          }

          // ── Recolor signal candles green (BUY) / red (SELL) ─────────────────
          const buyTimes  = new Set(srData.signals.filter(s => s.action === "BUY").map(s => s.time));
          const sellTimes = new Set(srData.signals.filter(s => s.action === "SELL").map(s => s.time));
          srSignalsRef.current = { buy: buyTimes, sell: sellTimes };

          const colored = bars.map(b => ({
            ...b,
            ...(buyTimes.has(b.time)
              ? { color: "#00e676", borderColor: "#00e676", wickColor: "#00e676" }
              : sellTimes.has(b.time)
              ? { color: "#ff1744", borderColor: "#ff1744", wickColor: "#ff1744" }
              : {}),
          }));
          candleRef.current.setData(colored as any);
          lastBarRef.current = bars[bars.length - 1] ?? null;

          // ── Arrow markers (BUY below bar, SELL above bar) ────────────────────
          if (srData.signals.length > 0) {
            const markers = srData.signals
              .sort((a, b) => a.time - b.time)
              .map(sig => ({
                time:     sig.time,
                position: sig.action === "BUY" ? "belowBar" : "aboveBar",
                color:    sig.action === "BUY" ? "#089981"  : "#ef4444",
                shape:    sig.action === "BUY" ? "arrowUp"  : "arrowDown",
                text:     sig.action,
              }));
            try { (candleRef.current as any).setMarkers(markers); } catch {}
          }

          setActiveInds(prev => [...prev, { id, type, params, color, series: [], pane: 0, priceLines }]);
        }

      } else if (type === "AI_SR") {
        // Claude picks the levels a trader would actually draw. One call per click — never
        // on chart load or the 60s refresh, since each call costs tokens.
        const ai = await api.aiLevels({ symbol, timeframe });
        if (candleRef.current) {
          const priceLines: any[] = [];
          const draw = (lvl: number, color: string, prefix: string) =>
            priceLines.push((candleRef.current as any).createPriceLine({
              price: lvl, color, lineWidth: 2,
              lineStyle: 0, axisLabelVisible: true,
              title: `${prefix} ${lvl.toLocaleString("en-IN")}`,
            }));
          // Solid + thicker than the algorithmic SR dashes so the two are tellable apart
          // when both are on the chart.
          for (const lvl of ai.support)    draw(lvl, "#089981", "AI S");
          for (const lvl of ai.resistance) draw(lvl, "#ef4444", "AI R");

          setAiNote(ai.note || "");
          setAiLevels({ support: ai.support, resistance: ai.resistance, timeframe });
          setActiveInds(prev => [...prev, { id, type, params, color, series: [], pane: 0, priceLines }]);
        }

      } else if (type === "SUPERTREND") {
        const { period = 10, multiplier = 3 } = params;
        const [buyData, sellData] = await Promise.all([
          api.indicatorPreview({ symbol, timeframe, indicator_type: "ST_BUY",  period, multiplier }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "ST_SELL", period, multiplier }),
        ]);
        const buyS  = chartRef.current.addSeries(LineSeries, { color:"#089981", lineWidth:2, priceLineVisible:false, title:"ST ↑" }, 0);
        const sellS = chartRef.current.addSeries(LineSeries, { color:"#ef4444", lineWidth:2, priceLineVisible:false, title:"ST ↓" }, 0);
        buyS.setData(buyData as any); sellS.setData(sellData as any);
        seriesList.push(buyS, sellS);

      } else if (type === "PSAR") {
        const { step = 0.02, max_step = 0.2 } = params;
        const [upData, downData] = await Promise.all([
          api.indicatorPreview({ symbol, timeframe, indicator_type: "PSAR_BUY",  step, max_step }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "PSAR_SELL", step, max_step }),
        ]);
        const upS   = chartRef.current.addSeries(LineSeries, { color:"#089981", lineWidth:1, lineStyle:4, priceLineVisible:false, lastValueVisible:false, title:"SAR ↑" }, 0);
        const downS = chartRef.current.addSeries(LineSeries, { color:"#ef4444", lineWidth:1, lineStyle:4, priceLineVisible:false, lastValueVisible:false, title:"SAR ↓" }, 0);
        upS.setData(upData as any); downS.setData(downData as any);
        seriesList.push(upS, downS);

      } else if (type === "ADX") {
        const p = params.period ?? 14;
        const [adxData, plusData, minusData] = await Promise.all([
          api.indicatorPreview({ symbol, timeframe, indicator_type: "ADX",       period: p }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "ADX_PLUS",  period: p }),
          api.indicatorPreview({ symbol, timeframe, indicator_type: "ADX_MINUS", period: p }),
        ]);
        const adxS   = chartRef.current.addSeries(LineSeries, { color:"#f59e0b", lineWidth:2, priceLineVisible:false, title:"ADX" }, pane);
        const plusS  = chartRef.current.addSeries(LineSeries, { color:"#089981", lineWidth:1, priceLineVisible:false, title:"+DI" }, pane);
        const minusS = chartRef.current.addSeries(LineSeries, { color:"#ef4444", lineWidth:1, priceLineVisible:false, title:"-DI" }, pane);
        adxS.setData(adxData as any); plusS.setData(plusData as any); minusS.setData(minusData as any);
        try { (adxS as any).createPriceLine({ price:25, color:"#94a3b8", lineWidth:1, lineStyle:2, axisLabelVisible:true, title:"25" }); } catch {}
        seriesList.push(adxS, plusS, minusS);

      } else if (type === "CCI") {
        const p = params.period ?? 20;
        const cciData = await api.indicatorPreview({ symbol, timeframe, indicator_type: "CCI", period: p });
        const cciS = chartRef.current.addSeries(LineSeries, { color, lineWidth:1, priceLineVisible:false, title:`CCI(${p})` }, pane);
        cciS.setData(cciData as any);
        try {
          (cciS as any).createPriceLine({ price: 100, color:"#ef4444", lineWidth:1, lineStyle:2, axisLabelVisible:true, title:"+100" });
          (cciS as any).createPriceLine({ price:-100, color:"#089981", lineWidth:1, lineStyle:2, axisLabelVisible:true, title:"-100" });
          (cciS as any).createPriceLine({ price:   0, color:"#94a3b8", lineWidth:1, lineStyle:1, axisLabelVisible:false, title:"" });
        } catch {}
        seriesList.push(cciS);

      } else if (type === "PIVOT") {
        const pivotData: PivotPoints = await api.pivotPoints({ symbol, timeframe });
        if (candleRef.current) {
          const priceLines: any[] = [];
          const pivotLevels: Array<{ key: keyof PivotPoints; color: string }> = [
            { key:"PP", color:"#94a3b8" },
            { key:"R1", color:"#ef4444" }, { key:"R2", color:"#ef4444" }, { key:"R3", color:"#ef4444" },
            { key:"S1", color:"#089981" }, { key:"S2", color:"#089981" }, { key:"S3", color:"#089981" },
          ];
          for (const { key, color: c } of pivotLevels) {
            const price = pivotData[key];
            priceLines.push((candleRef.current as any).createPriceLine({
              price, color: c, lineWidth:1, lineStyle:2, axisLabelVisible:true,
              title:`${key} ${price.toLocaleString("en-IN")}`,
            }));
          }
          setActiveInds(prev => [...prev, { id, type, params, color, series:[], pane:0, priceLines }]);
        }

      } else {
        const data = await api.indicatorPreview({ symbol, timeframe, indicator_type: type, ...params });
        const s = chartRef.current.addSeries(LineSeries, {
          color, lineWidth:1, priceLineVisible:false,
          title:`${type}(${Object.values(params).join(",")})`,
        }, pane);
        s.setData(data as any);
        seriesList.push(s);
      }

      if (type === "SR" || type === "PIVOT" || type === "AI_SR") {
        // already registered above inside their own block
      } else if (type !== "ORB") {
        setActiveInds(prev => [...prev, { id, type, params, color, series: seriesList, pane }]);
        if (def.oscillator) setNextPane(p => p + 1);
      } else {
        setActiveInds(prev => [...prev, { id, type, params, color, series: seriesList, pane: 0 }]);
      }
    } catch (e: any) {
      console.error("Failed to add indicator:", e);
      // The user clicked a button and paid a round trip — say so instead of doing nothing.
      toast.error(e?.message || `Could not add ${IND_DEFS[type]?.label ?? type}`);
    }
    setShowAddMenu(false);
  }

  // ── Add Pine Script indicator (hand-written or AI-generated) ───────────────
  async function addCustomIndicator(name: string, code: string, overlay: boolean) {
    if (!chartRef.current) return;
    const color = COLORS[activeInds.length % COLORS.length];
    const id    = `CUSTOM-${Date.now()}`;
    const pane  = overlay ? 0 : nextPane;
    const data  = await api.pineIndicator({ symbol, timeframe, script: code, name });
    const s = chartRef.current.addSeries(LineSeries, { color, lineWidth:1, priceLineVisible:false, title: name }, pane);
    s.setData(data as any);
    setActiveInds(prev => [...prev, { id, type: `f:${name}`, params: {}, color, series: [s], pane }]);
    if (!overlay) setNextPane(p => p + 1);
    setShowCustom(false);
  }

  // ── Remove indicator ────────────────────────────────────────────────────────
  function removeIndicator(id: string) {
    if (!chartRef.current) return;
    const ind = activeInds.find(i => i.id === id);
    if (!ind) return;
    ind.series.forEach(s => { try { chartRef.current!.removeSeries(s); } catch {} });
    if (ind.priceLines && candleRef.current) {
      ind.priceLines.forEach(pl => { try { (candleRef.current as any).removePriceLine(pl); } catch {} });
    }
    if (ind.type === "SR") {
      try { (candleRef.current as any).setMarkers([]); } catch {}
      srSignalsRef.current = null;   // clear color state
      loadCandles(symbol, timeframe); // restore original candle colors
    }
    setActiveInds(prev => prev.filter(i => i.id !== id));
  }

  // ── Param config ────────────────────────────────────────────────────────────
  const [pendingType,   setPendingType]   = useState<string | null>(null);
  const [pendingParams, setPendingParams] = useState<Record<string,number>>({});

  function openParamForm(type: string) {
    const defaults: Record<string,number> = {};
    IND_DEFS[type].params.forEach(p => (defaults[p.key] = p.default));
    setPendingType(type); setPendingParams(defaults);
    setShowAddMenu(false);
  }
  function confirmAdd() {
    if (!pendingType) return;
    addIndicator(pendingType, pendingParams);
    setPendingType(null);
  }

  // ── Symbol search ───────────────────────────────────────────────────────────
  const q = inputSym.toLowerCase();
  const suggestions = q.length === 0
    ? [...CRYPTO_SYMBOLS.slice(0, 5), ...NSE_STOCKS.slice(0, 5)]
    : ALL_SYMBOLS.filter(s =>
        s.display.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.symbol.toLowerCase().includes(q)
      ).slice(0, 10);

  // Live US stock search (NYSE/NASDAQ) — the static lists only cover crypto + a few NSE names,
  // so hit the same backend the strategy builder uses to find any US ticker as you type.
  useEffect(() => {
    const term = inputSym.trim();
    if (term.length < 1) { setUsHits([]); return; }
    const t = setTimeout(() => {
      api.searchSymbols(term, "stocks").then(setUsHits).catch(() => setUsHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [inputSym]);

  // Group suggestions for display
  const cryptoSugs = suggestions.filter(s => s.group === "Crypto");
  const nseSugs    = suggestions.filter(s => s.group === "NSE");
  const usSugs     = q.length === 0 ? [] : usHits;

  function applySymbol(yfSym: string, disp: string) {
    setSymbol(yfSym);
    setInputSym(disp);
    setShowSymSug(false);
    onSymbolChange?.(yfSym, disp);
  }

  function handleEnter() {
    clearAppliedStrategy();
    const yfSym = symbolToYF(inputSym);
    const entry = ALL_SYMBOLS.find(s => s.symbol === yfSym);
    applySymbol(yfSym, entry?.display ?? displayName(yfSym));
  }

  // ── Seconds since last quote ────────────────────────────────────────────────
  const secAgo = liveTs ? Math.round((Date.now() - liveTs) / 1000) : null;

  const categories = [...new Set(Object.values(IND_DEFS).map(d => d.category))];

  // ── Imperative handle (for paper trading) ───────────────────────────────────
  // Keep latest versions of functions so the handle never goes stale.
  const _latestAddIndicator    = useRef(addIndicator);
  const _latestRemoveIndicator = useRef(removeIndicator);
  const _latestActiveInds      = useRef(activeInds);
  const _latestApplySymbol     = useRef(applySymbol);
  _latestAddIndicator.current    = addIndicator;
  _latestRemoveIndicator.current = removeIndicator;
  _latestActiveInds.current      = activeInds;
  _latestApplySymbol.current     = applySymbol;

  // Levels are only valid for the symbol+timeframe they were picked on, and the rest of the
  // chart does NOT refetch overlays on a timeframe switch (see loadCandles' effect) — so an
  // AI_SR overlay left alone would keep drawing 5m levels on a 1h chart. Drop it instead of
  // silently re-picking, since a re-pick costs a Claude call the user didn't ask for.
  const firstLevelSync = useRef(true);
  useEffect(() => {
    if (firstLevelSync.current) { firstLevelSync.current = false; return; }
    const stale = _latestActiveInds.current.filter(i => i.type === "AI_SR");
    if (!stale.length) return;
    stale.forEach(ind => _latestRemoveIndicator.current(ind.id));
    setAiLevels(null);
    setAiNote("");
  }, [symbol, timeframe]);

  useImperativeHandle(ref, () => ({
    setSymbol: (yfSym, disp) => _latestApplySymbol.current(yfSym, disp),
    addIndicator: (type, params) => _latestAddIndicator.current(type, params),
    clearAllIndicators: () => {
      [..._latestActiveInds.current].forEach(ind => _latestRemoveIndicator.current(ind.id));
    },
    waitForReady: () => new Promise<void>((resolve) => {
      // Give React 200ms to trigger loadCandles before we start polling
      setTimeout(() => {
        if (!loadingRef.current) { resolve(); return; }
        const t = setInterval(() => {
          if (!loadingRef.current) { clearInterval(t); resolve(); }
        }, 150);
        // Safety: resolve after 8s regardless
        setTimeout(() => { clearInterval(t); resolve(); }, 8000);
      }, 200);
    }),
  }), []);

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-surface">

      {/* ── Toolbar ─── */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-border flex-wrap relative z-20">

        {/* Symbol search */}
        <div className="relative">
          <input
            value={inputSym}
            onChange={e => { setInputSym(e.target.value); setShowSymSug(true); }}
            onFocus={() => setShowSymSug(true)}
            onBlur={() => setTimeout(() => setShowSymSug(false), 150)}
            onKeyDown={e => e.key === "Enter" && handleEnter()}
            placeholder="Search symbol…"
            className="w-44 bg-surface border border-border rounded-lg px-3 py-1.5 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-accent/40 font-mono font-semibold"
          />
          {showSymSug && (suggestions.length > 0 || usSugs.length > 0) && (
            <div className="absolute top-full left-0 mt-1 w-80 bg-surface border border-border rounded-xl overflow-hidden z-30 max-h-80 overflow-y-auto" style={{ boxShadow: "0 4px 20px rgba(0,0,0,0.12)" }}>
              {cryptoSugs.length > 0 && (
                <>
                  <div className="px-3 py-1.5 text-[10px] font-bold text-text-muted uppercase tracking-wider bg-surface-2/60 border-b border-border">
                    ₿ Crypto · 24/7
                  </div>
                  {cryptoSugs.map(s => (
                    <button key={s.symbol} onMouseDown={() => applySymbol(s.symbol, s.display)}
                      className="w-full text-left px-3 py-2 hover:bg-surface-2 transition-colors flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-accent w-16 shrink-0">{s.display}</span>
                      <span className="text-xs text-text-secondary truncate">{s.name}</span>
                    </button>
                  ))}
                </>
              )}
              {usSugs.length > 0 && (
                <>
                  <div className="px-3 py-1.5 text-[10px] font-bold text-text-muted uppercase tracking-wider bg-surface-2/60 border-b border-border border-t border-border">
                    US · NYSE/NASDAQ
                  </div>
                  {usSugs.map(s => (
                    <button key={s.symbol} onMouseDown={() => applySymbol(s.symbol, s.symbol)}
                      className="w-full text-left px-3 py-2 hover:bg-surface-2 transition-colors flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-text-primary w-24 shrink-0">{s.symbol}</span>
                      <span className="text-xs text-text-secondary truncate">{s.name}</span>
                    </button>
                  ))}
                </>
              )}
              {nseSugs.length > 0 && (
                <>
                  <div className="px-3 py-1.5 text-[10px] font-bold text-text-muted uppercase tracking-wider bg-surface-2/60 border-b border-border border-t border-border">
                    NSE · India
                  </div>
                  {nseSugs.map(s => (
                    <button key={s.symbol} onMouseDown={() => applySymbol(s.symbol, s.display)}
                      className="w-full text-left px-3 py-2 hover:bg-surface-2 transition-colors flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-text-primary w-24 shrink-0">{s.display}</span>
                      <span className="text-xs text-text-secondary truncate">{s.name}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* Timeframe */}
        <div className="flex items-center gap-0.5 bg-surface border border-border rounded-lg p-0.5">
          {TIMEFRAMES.map(tf => (
            <button
              key={tf}
              onClick={() => { clearAppliedStrategy(); setTimeframe(tf); }}
              className={cn("px-2.5 py-1 rounded text-xs font-semibold transition-colors",
                timeframe === tf ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
            >{tf}</button>
          ))}
        </div>

        {/* AI S/R — explicit click only, never automatic (each click costs a Claude call) */}
        <Button
          variant={aiLevels ? "primary" : "ghost"}
          size="sm"
          disabled={aiBusy}
          title={aiLevels ? "Hide AI support & resistance" : "Let AI pick support & resistance"}
          onClick={() => {
            const existing = activeInds.find(i => i.type === "AI_SR");
            if (existing) {
              removeIndicator(existing.id);
              setAiLevels(null);
              setAiNote("");
              return;
            }
            setAiBusy(true);
            addIndicator("AI_SR", {}).finally(() => setAiBusy(false));
          }}
        >
          <Sparkles size={13} className={aiBusy ? "animate-pulse" : ""} />
          <span className="ml-1 text-xs font-semibold">AI S/R</span>
        </Button>

        {/* Candlestick patterns + where the market is leaning. Pure maths on the loaded
            bars, so it's free to toggle — unlike AI S/R above. */}
        <Button
          variant={patterns ? "primary" : "ghost"}
          size="sm"
          disabled={!barsReady}
          title={!barsReady
            ? "Waiting for chart data…"
            : patterns ? "Hide candlestick patterns" : "Mark textbook candlestick patterns and read the outlook"}
          onClick={togglePatterns}
        >
          <CandlestickChart size={13} />
          <span className="ml-1 text-xs font-semibold">Patterns</span>
        </Button>

        {/* AI watch — asks Claude for a read whenever a new pattern prints on the newest bar. */}
        <Button
          variant={watching ? "primary" : "ghost"}
          size="sm"
          disabled={!barsReady}
          title={!barsReady
            ? "Waiting for chart data…"
            : watching
            ? `Stop AI watch (${readCount}/${MAX_AI_READS} reads used this session)`
            : "Let AI watch this chart and explain each new pattern as it prints"}
          onClick={() => {
            if (watching) { setWatching(false); watchRef.current.on = false; return; }
            setWatching(true);
            watchRef.current.on = true;
            // Watching without markers would be confusing — turn patterns on with it.
            if (!patterns && barsRef.current.length) showPatterns(barsRef.current);
          }}
        >
          <Eye size={13} className={watching ? "animate-pulse" : ""} />
          <span className="ml-1 text-xs font-semibold">AI Watch</span>
        </Button>

        {/* Applied strategy chip */}
        {appliedStrategy && (
          <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-accent-soft border border-accent/30 text-accent text-xs font-semibold max-w-[260px]">
            <GitBranch size={11} className="shrink-0" />
            <span className="truncate">{appliedStrategy.name}</span>
            <button
              title="Clear strategy overlay"
              onClick={() => {
                clearAppliedStrategy();
                [..._latestActiveInds.current].forEach(ind => _latestRemoveIndicator.current(ind.id));
              }}
              className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-accent/15 shrink-0"
            >
              <X size={10} />
            </button>
          </span>
        )}

        {/* Refresh */}
        <Button variant="ghost" size="sm" onClick={() => { loadCandles(symbol, timeframe); fetchQuote(symbol); }}>
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
        </Button>

        {/* Live price */}
        {quote && (
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold text-text-primary text-base">
              {isINR(symbol) ? "₹" : "$"}{quote.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
            <span className={cn("text-xs font-mono font-semibold", quote.change >= 0 ? "text-bull" : "text-bear")}>
              {quote.change >= 0 ? "+" : ""}{quote.change.toFixed(2)} ({quote.change_pct.toFixed(2)}%)
            </span>
            <span className="text-xs text-text-secondary font-mono hidden sm:block">
              H:{quote.day_high.toLocaleString("en-IN")} L:{quote.day_low.toLocaleString("en-IN")}
            </span>
            <div className="flex items-center gap-1 text-xs text-text-muted">
              <Wifi size={11} className={secAgo !== null && secAgo < 8 ? "text-bull" : "text-text-muted"} />
              <span>{secAgo !== null ? `${secAgo}s` : ""}</span>
            </div>
          </div>
        )}

        {/* Full screen — on the toolbar, not tucked into a side strip. */}
        {onToggleFullscreen && (
          <button
            onClick={onToggleFullscreen}
            title={fullscreen ? "Exit full screen (Esc)" : "Full screen chart"}
            aria-label={fullscreen ? "Exit full screen" : "Full screen chart"}
            className="text-xs text-text-secondary hover:text-text-primary border border-border rounded-lg px-2 py-1.5 transition-colors flex items-center"
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        )}

        {/* Open in TradingView */}
        <a
          href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(
            symbol.endsWith(".NS")  ? `NSE:${symbol.replace(".NS","")}` :
            symbol.endsWith(".BO")  ? `BSE:${symbol.replace(".BO","")}` :
            isCrypto(symbol)        ? `BINANCE:${symbol.replace("-USD","USDT")}` :
            symbol
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-text-secondary hover:text-text-primary border border-border rounded-lg px-2.5 py-1.5 transition-colors hidden sm:flex items-center gap-1"
        >
          ↗ TradingView
        </a>

        {/* Strategies — pushed right */}
        <div className="relative ml-auto">
          <Button size="sm" variant="secondary" onClick={() => {
            setShowStratMenu(v => !v);
            if (!myStrats.length) api.listStrategies().then(setMyStrats).catch(() => {});
          }}>
            <GitBranch size={13} /> Strategies <ChevronDown size={12} />
          </Button>
          {showStratMenu && (
            <>
              <div className="fixed inset-0 z-30 bg-black/25" onClick={() => setShowStratMenu(false)} />
              <div
                className="fixed top-1/2 left-1/2 z-40 w-[92vw] max-w-[420px] max-h-[75vh] overflow-y-auto bg-surface border border-border rounded-lg"
                style={{ transform: "translate(-50%, -50%)", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }}
              >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border sticky top-0 bg-surface">
                  <span className="text-[15px] font-bold text-text-primary">Show a strategy's indicators</span>
                  <button onClick={() => setShowStratMenu(false)} className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2">
                    <X size={16} />
                  </button>
                </div>
                <div className="py-2">
                  {myStrats.length === 0 ? (
                    <p className="px-5 py-3 text-sm text-text-muted">Loading…</p>
                  ) : (
                    myStrats.map(st => (
                      <button
                        key={st.id}
                        onClick={() => applyStrategy(st)}
                        className="w-full text-left px-5 py-2.5 hover:bg-surface-2 transition-colors"
                      >
                        <span className="text-sm text-text-primary block truncate">{st.name}</span>
                        <span className="text-xs text-text-muted font-mono">
                          {st.symbol} · {st.timeframe} · {st.strategy_indicators?.length ?? 0} indicators
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Add indicator */}
        <div className="relative">
          <Button size="sm" variant="secondary" onClick={() => setShowAddMenu(v => !v)}>
            <Plus size={13} /> Indicator <ChevronDown size={12} />
          </Button>
          {showAddMenu && (
            <>
              <div className="fixed inset-0 z-30 bg-black/25" onClick={() => setShowAddMenu(false)} />
              <div
                className="fixed top-1/2 left-1/2 z-40 w-[92vw] max-w-[560px] max-h-[80vh] overflow-y-auto bg-surface border border-border rounded-lg"
                style={{ transform: "translate(-50%, -50%)", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }}
              >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border sticky top-0 bg-surface z-10">
                  <span className="text-[15px] font-bold text-text-primary">Add indicator</span>
                  <button onClick={() => setShowAddMenu(false)} className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2">
                    <X size={16} />
                  </button>
                </div>
                <div className="p-4 grid grid-cols-2 gap-x-6 gap-y-3">
                  {categories.map(cat => (
                    <div key={cat}>
                      <p className="text-[11px] text-text-muted uppercase tracking-wider font-semibold mb-1">{cat}</p>
                      {Object.entries(IND_DEFS).filter(([,v]) => v.category === cat).map(([key, def]) => (
                        <button
                          key={key}
                          onClick={() => openParamForm(key)}
                          className="w-full text-left px-2.5 py-1.5 rounded-sm text-sm text-text-primary hover:bg-surface-2 transition-colors flex items-center justify-between"
                        >
                          {def.label}
                          {def.oscillator && <span className="text-xs text-text-muted">pane</span>}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="border-t border-border px-4 py-3">
                  <button
                    onClick={() => { setShowCustom(true); setShowAddMenu(false); setPendingType(null); }}
                    className="w-full text-left px-2.5 py-2 rounded-sm text-sm font-semibold text-accent hover:bg-accent-soft transition-colors flex items-center gap-2"
                  >
                    <Code2 size={14} /> Pine Script (AI)… — describe it, AI writes it
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── AI S/R rationale ─── */}
      {aiLevels && aiNote && (
        <div className="flex items-start gap-2 px-4 py-2 border-b border-border bg-accent-soft/40">
          <Sparkles size={13} className="text-accent shrink-0 mt-0.5" />
          <p className="text-xs text-text-secondary leading-relaxed">
            <span className="font-semibold text-text-primary">AI levels ({aiLevels.timeframe}):</span>{" "}
            {aiNote}
          </p>
        </div>
      )}

      {/* ── Latest AI read ─── */}
      {watching && (
        <div className="flex items-start gap-2 px-4 py-2 border-b border-border bg-accent-soft/40">
          <Eye size={13} className="text-accent shrink-0 mt-0.5" />
          <div className="min-w-0">
            {aiRead ? (
              <>
                <p className={cn("text-xs font-semibold",
                  aiRead.bias === "up" ? "text-bull" : aiRead.bias === "down" ? "text-bear" : "text-text-primary")}>
                  {aiRead.pattern ? `${aiRead.pattern} — ` : ""}{aiRead.headline}
                </p>
                <p className="text-xs text-text-secondary leading-relaxed">{aiRead.note}</p>
                {aiRead.invalidation !== null && (
                  <p className="text-xs text-text-secondary mt-0.5">
                    Wrong if price closes past{" "}
                    <span className="font-mono text-text-primary">
                      {isINR(symbol) ? "₹" : "$"}{aiRead.invalidation.toLocaleString("en-IN")}
                    </span>.
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-text-secondary">
                Watching {displayName(symbol)} ({timeframe}) — AI reads the chart the moment a new pattern prints.
              </p>
            )}
            <p className="mt-1 text-[11px] text-text-muted">
              {readCount}/{MAX_AI_READS} AI reads used this session
              {readCount >= MAX_AI_READS ? " — limit reached, patterns still update." : ""}. Not advice.
            </p>
          </div>
        </div>
      )}

      {/* ── Where the market is expected to head ─── */}
      {view && (
        <div className="flex items-start gap-2 px-4 py-2 border-b border-border bg-surface/50">
          <Compass size={13} className={cn("shrink-0 mt-0.5",
            view.bias === "up" ? "text-bull" : view.bias === "down" ? "text-bear" : "text-text-muted")} />
          <div className="min-w-0">
            <p className={cn("text-xs font-semibold",
              view.bias === "up" ? "text-bull" : view.bias === "down" ? "text-bear" : "text-text-primary")}>
              {view.headline}
            </p>
            <ul className="mt-0.5 text-xs text-text-secondary leading-relaxed list-disc pl-4">
              {view.reasons.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
            <p className="mt-1 text-[11px] text-text-muted">
              A read of what the chart is doing now — {patterns?.length ?? 0} pattern
              {patterns?.length === 1 ? "" : "s"} marked. Not a prediction, and not advice.
            </p>
          </div>
        </div>
      )}

      {/* ── Active indicators ─── */}
      {activeInds.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-1.5 border-b border-border flex-wrap bg-surface/50">
          <span className="text-xs text-text-secondary font-medium">Indicators:</span>
          {activeInds.map(ind => (
            <div key={ind.id} className="flex items-center gap-1.5 bg-surface border border-border rounded-full px-2.5 py-0.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: ind.color }} />
              <span className="text-xs text-text-primary font-mono">
                {ind.type.startsWith("f:") ? ind.type.slice(2) : `${ind.type}(${Object.values(ind.params).join(",")})`}
              </span>
              <button onClick={() => removeIndicator(ind.id)} className="text-text-muted hover:text-bear transition-colors ml-0.5">
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ── Param config modal (centered) ─── */}
      {pendingType && (
        <>
          <div className="fixed inset-0 z-30 bg-black/25" onClick={() => setPendingType(null)} />
          <div
            className="fixed top-1/2 left-1/2 z-40 w-[92vw] max-w-[380px] bg-surface border border-border rounded-lg p-5"
            style={{ transform: "translate(-50%, -50%)", boxShadow: "0 12px 40px rgba(0,0,0,0.18)" }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-[15px] font-bold text-text-primary">{IND_DEFS[pendingType].label}</span>
              <button onClick={() => setPendingType(null)} className="w-7 h-7 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary hover:bg-surface-2">
                <X size={16} />
              </button>
            </div>
            {IND_DEFS[pendingType].params.length === 0 ? (
              <p className="text-[13px] text-text-muted mb-4">No parameters — ready to add.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 mb-4">
                {IND_DEFS[pendingType].params.map(p => (
                  <div key={p.key}>
                    <label className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">{p.label}</label>
                    <input
                      type="number"
                      step={p.step ?? 1}
                      value={pendingParams[p.key] ?? p.default}
                      onChange={e => setPendingParams(prev => ({ ...prev, [p.key]: Number(e.target.value) }))}
                      className="mt-1 w-full bg-surface-2 border border-border rounded px-2.5 py-1.5 text-sm text-text-primary font-mono focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Button size="sm" onClick={confirmAdd}>Add to Chart</Button>
              <Button size="sm" variant="ghost" onClick={() => setPendingType(null)}>Cancel</Button>
            </div>
          </div>
        </>
      )}

      {/* ── Custom formula panel ─── */}
      {showCustom && (
        <CustomFormulaPanel onAdd={addCustomIndicator} onClose={() => setShowCustom(false)} />
      )}

      {/* ── Chart canvas ─── */}
      <div className="flex-1 relative min-h-0">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
            <RefreshCw size={20} className="animate-spin text-accent" />
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />

        {/* Drawing rail. Grouped the way a chartist reaches for them: pointer and lines, then
            measurement, then the switches that change how drawing behaves, then delete. */}
        <div
          role="toolbar"
          aria-label="Drawing tools"
          className="absolute left-2 top-2 z-10 flex flex-col gap-0.5 rounded-lg border border-border bg-surface/95 p-1 shadow-lg"
        >
          {([
            { id: "cursor", icon: Crosshair,         label: "Cursor — no drawing" },
            { id: "trend",  icon: MoveUpRight,       label: "Trendline — click two points" },
            { id: "ray",    icon: Spline,            label: "Ray — extends past the second point" },
            { id: "hline",  icon: Minus,             label: "Horizontal line — click a price" },
            { id: "vline",  icon: GitCommitVertical, label: "Vertical line — click a bar" },
            { id: "fib",    icon: TrendingUp,        label: "Fib retracement — click high then low" },
          ] as const).map(t => (
            <button
              key={t.id}
              title={t.label}
              aria-label={t.label}
              aria-pressed={tool === t.id}
              onClick={() => { setTool(t.id); pendingRef.current = null; setPending(null); }}
              className={cn("p-1.5 rounded transition-colors",
                tool === t.id ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
            ><t.icon size={14} /></button>
          ))}

          <div className="my-0.5 border-t border-border" />

          {([
            { id: "measure", icon: Ruler,     label: "Measure — click two points for the move between them" },
            { id: "text",    icon: TypeIcon,  label: "Note — click a point to label it" },
          ] as const).map(t => (
            <button
              key={t.id}
              title={t.label}
              aria-label={t.label}
              aria-pressed={tool === t.id}
              onClick={() => { setTool(t.id); pendingRef.current = null; setPending(null); }}
              className={cn("p-1.5 rounded transition-colors",
                tool === t.id ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
            ><t.icon size={14} /></button>
          ))}

          <div className="my-0.5 border-t border-border" />

          <button
            title={magnet ? "Magnet on — clicks snap to open/high/low/close" : "Magnet off — clicks land where you point"}
            aria-label="Magnet"
            aria-pressed={magnet}
            onClick={() => setMagnet(m => !m)}
            className={cn("p-1.5 rounded transition-colors",
              magnet ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
          ><Magnet size={14} /></button>
          <button
            title={hidden ? "Show drawings" : "Hide drawings"}
            aria-label={hidden ? "Show drawings" : "Hide drawings"}
            aria-pressed={hidden}
            onClick={() => setHidden(h => !h)}
            className={cn("p-1.5 rounded transition-colors",
              hidden ? "bg-accent text-text-on-accent" : "text-text-secondary hover:text-text-primary")}
          ><EyeOff size={14} /></button>

          {drawings.length > 0 && (
            <>
              <div className="my-0.5 border-t border-border" />
              <button
                title="Undo last drawing"
                aria-label="Undo last drawing"
                onClick={undoDrawing}
                className="p-1.5 rounded text-text-secondary hover:text-text-primary transition-colors"
              ><Undo2 size={14} /></button>
              <button
                title="Delete all drawings"
                aria-label="Delete all drawings"
                onClick={clearDrawings}
                className="p-1.5 rounded text-text-secondary hover:text-bear transition-colors"
              ><Trash2 size={14} /></button>
            </>
          )}
        </div>

        {/* What the active tool is waiting for. A two-click tool that says nothing after the
            first click looks broken. */}
        {(tool !== "cursor" || measured) && (
          <div className="absolute left-14 top-2 z-10 rounded-lg border border-border bg-surface/95 px-2.5 py-1.5 text-[11px] text-text-secondary shadow-lg">
            {measured ? (
              <span>
                <span className={cn("font-mono font-semibold",
                  measured.change >= 0 ? "text-bull" : "text-bear")}>
                  {measured.change >= 0 ? "+" : ""}{measured.pct.toFixed(2)}%
                </span>{" "}
                ({measured.change >= 0 ? "+" : ""}{measured.change.toFixed(2)}) over{" "}
                {Math.round(measured.bars / 60)} min
              </span>
            ) : pending ? (
              <span>Click the second point{tool === "fib" ? " (the other end of the move)" : ""} — Esc to cancel</span>
            ) : (
              <span>
                {tool === "text"  ? "Click a point to add a note"
                 : tool === "hline" ? "Click a price to draw the line"
                 : tool === "vline" ? "Click a bar to mark it"
                 : "Drag across the chart to draw — or click both ends"}
              </span>
            )}
          </div>
        )}

        {/* Textbook reading of the signal under the cursor. Follows the crosshair, and is
            pointer-events-none so it can never swallow a chart drag. */}
        <DrawingOverlays
          drawings={hidden ? [] : drawings}
          chart={chartRef.current}
          series={candleRef.current}
          tick={overlayTick}
        />

        {hoveredSignal && <SignalTooltip {...hoveredSignal} />}

        {/* Hovering a pattern marker explains the shape and what would confirm it. The
            strategy tooltip wins when both land on the same bar — it's the more specific one. */}
        {!hoveredSignal && hoveredPattern && <PatternTooltip {...hoveredPattern} />}
      </div>

    </div>
  );
});

/**
 * Vertical lines and notes, drawn as DOM over the canvas.
 *
 * lightweight-charts has no primitive for either — a series needs two distinct times, so a
 * vertical line cannot be one. Positions come from the chart's own coordinate functions, so
 * they track the canvas exactly; `tick` forces the recompute on pan, zoom and resize.
 */
function DrawingOverlays({
  drawings, chart, series, tick,
}: {
  drawings: Drawing[];
  chart: IChartApi | null;
  series: ISeriesApi<"Candlestick"> | null;
  tick: number;
}) {
  if (!chart || !series) return null;
  void tick;   // recompute trigger; positions are read fresh below

  const x = (time: number) => {
    try { return chart.timeScale().timeToCoordinate(time as any); } catch { return null; }
  };
  const y = (price: number) => {
    try { return series.priceToCoordinate(price); } catch { return null; }
  };

  return (
    <>
      {drawings.map(d => {
        if (d.kind === "vline") {
          const left = x(d.time);
          if (left == null) return null;
          return (
            <span
              key={d.id}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-px bg-[#f59e0b]/70"
              style={{ left }}
            />
          );
        }
        if (d.kind === "text") {
          const left = x(d.at.time);
          const top  = y(d.at.price);
          if (left == null || top == null) return null;
          return (
            <span
              key={d.id}
              className="pointer-events-none absolute -translate-y-1/2 rounded border border-[#f59e0b]/40 bg-surface/90 px-1.5 py-0.5 text-[11px] text-text-primary shadow"
              style={{ left: left + 6, top }}
            >
              {d.text}
            </span>
          );
        }
        return null;
      })}
    </>
  );
}

/** What a candlestick pattern means and what happens next, anchored near the hovered bar.
 *  Exported for component tests — hovering a real chart canvas at an exact pixel is far more
 *  fragile than mounting the thing whose content actually matters. */
export function PatternTooltip({ hit, x, y }: { hit: PatternHit; x: number; y: number }) {
  const when = new Date(hit.time * 1000).toLocaleString("en-IN", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
  const tone =
    hit.bias === "up"   ? { color: "var(--bull)", bg: "var(--bull-soft)", border: "var(--bull-border)" } :
    hit.bias === "down" ? { color: "var(--bear)", bg: "var(--bear-soft)", border: "var(--bear-border)" } :
                          { color: "var(--text-secondary)", bg: "var(--bg-surface)", border: "var(--border)" };

  // Flip to the other side of the cursor near the right edge so it stays on screen.
  const flip = typeof window !== "undefined" && x > window.innerWidth - 340;

  return (
    <div
      className="absolute z-30 pointer-events-none w-[290px] rounded-lg border border-border bg-surface p-3 shadow-xl"
      style={{
        left:  flip ? undefined : x + 14,
        right: flip ? 14 : undefined,
        top:   Math.max(8, y - 12),
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1 rounded-pill border px-1.5 py-px text-[10px] font-bold"
          style={{ color: tone.color, background: tone.bg, borderColor: tone.border }}
        >
          {hit.bias === "up" ? "↑ " : hit.bias === "down" ? "↓ " : "• "}{hit.name}
        </span>
        <span className="text-[11px] text-text-muted">{when}</span>
      </div>

      <p className="text-[11.5px] text-text-secondary leading-relaxed mt-2">{hit.note}</p>

      <div className="mt-2 border-t border-border-faint pt-1.5">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-text-muted">
          What can happen now
        </div>
        <p className="text-[11.5px] text-text-secondary leading-relaxed mt-1">{hit.next}</p>
      </div>

      <p className="text-[10.5px] text-text-muted leading-relaxed mt-2">
        {BIAS_LABEL[hit.bias]} — a tendency, not a prediction. Patterns fail often; wait for the
        confirmation above.
      </p>
    </div>
  );
}

/** What a marker means, in textbook terms, anchored near the hovered bar. */
function SignalTooltip({ sig, x, y }: { sig: StrategySignal; x: number; y: number }) {
  const buy = sig.action === "BUY";
  const reasons = sig.reasons ?? [];
  const when = new Date(sig.time * 1000).toLocaleString("en-IN", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });

  // Flip to the other side of the cursor near the right edge so it stays on screen.
  const flip = typeof window !== "undefined" && x > window.innerWidth - 340;

  return (
    <div
      className="absolute z-30 pointer-events-none w-[290px] rounded-lg border border-border bg-surface p-3 shadow-xl"
      style={{
        left: flip ? undefined : x + 14,
        right: flip ? 14 : undefined,
        top: Math.max(8, y - 12),
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1 rounded-pill border px-1.5 py-px text-[10px] font-bold"
          style={{
            color:      buy ? "var(--bull)"        : "var(--bear)",
            background: buy ? "var(--bull-soft)"   : "var(--bear-soft)",
            borderColor:buy ? "var(--bull-border)" : "var(--bear-border)",
          }}
        >
          {buy ? "↑ BUY" : "↓ SELL"}
        </span>
        <span className="text-[11px] text-text-muted">{when}</span>
      </div>

      {reasons.length === 0 ? (
        <p className="text-[11.5px] text-text-muted leading-relaxed mt-2">
          The strategy&apos;s entry rules all lined up on this bar.
        </p>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-text-muted">
            Why it fired
          </div>
          {reasons.map((r, i) => {
            const m = signalMeaning(r.condition);
            return (
              <div key={i} className="border-t border-border-faint pt-1.5 first:border-t-0 first:pt-0">
                <div className="text-[11.5px] font-semibold text-text-primary">
                  {explainCondition(r)}
                </div>
                {m && (
                  <>
                    <div
                      className="text-[10.5px] font-bold mt-0.5"
                      style={{
                        color: m.bias === "up" ? "var(--bull)" : m.bias === "down" ? "var(--bear)" : "var(--text-secondary)",
                      }}
                    >
                      {BIAS_LABEL[m.bias]}
                    </div>
                    <div className="text-[11px] text-text-secondary leading-relaxed mt-0.5">{m.textbook}</div>
                    <div className="text-[10.5px] text-text-muted leading-relaxed mt-1">
                      <span className="font-semibold">But: </span>{m.caveat}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
