import { useState } from "react";

function toTVSymbol(yf: string): string {
  if (yf.startsWith("^"))   return "NSE:NIFTY50";
  if (yf.endsWith(".NS"))   return `NSE:${yf.replace(".NS", "")}`;
  if (yf.endsWith(".BO"))   return `BSE:${yf.replace(".BO", "")}`;
  return yf;
}

const TF_MAP: Record<string, string> = {
  "1m": "1", "5m": "5", "15m": "15", "30m": "30",
  "1h": "60", "4h": "240", "1d": "D",
};

export function TradingViewChart({
  defaultSymbol = "RELIANCE.NS",
  defaultTimeframe = "5m",
}: {
  defaultSymbol?: string;
  defaultTimeframe?: string;
}) {
  const [sym, setSym]   = useState(defaultSymbol);
  const [tf, setTf]     = useState(defaultTimeframe);
  const [showBanner, setShowBanner] = useState(true);

  const tvSym      = toTVSymbol(sym);
  const tvInterval = TF_MAP[tf] ?? "5";

  const embedUrl =
    `https://www.tradingview.com/widgetembed/` +
    `?frameElementId=tv_embed` +
    `&symbol=${encodeURIComponent(tvSym)}` +
    `&interval=${tvInterval}` +
    `&timezone=Asia%2FKolkata` +
    `&theme=dark` +
    `&style=1` +
    `&locale=en` +
    `&hide_side_toolbar=0` +
    `&allow_symbol_change=1` +
    `&withdateranges=1` +
    `&save_image=1` +
    `&studies=[]` +
    `&hide_top_toolbar=0`;

  const openUrl = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSym)}&interval=${tvInterval}`;

  const TIMEFRAMES = ["1m","5m","15m","30m","1h","1d"];
  const NSE_STOCKS = [
    { sym:"RELIANCE.NS", label:"RELIANCE" },
    { sym:"TCS.NS",      label:"TCS" },
    { sym:"INFY.NS",     label:"INFY" },
    { sym:"HDFCBANK.NS", label:"HDFCBANK" },
    { sym:"ICICIBANK.NS",label:"ICICIBANK" },
    { sym:"SBIN.NS",     label:"SBIN" },
    { sym:"BAJFINANCE.NS",label:"BAJFINANCE" },
    { sym:"KOTAKBANK.NS",label:"KOTAKBANK" },
    { sym:"WIPRO.NS",    label:"WIPRO" },
    { sym:"LT.NS",       label:"LT" },
    { sym:"AXISBANK.NS", label:"AXISBANK" },
    { sym:"MARUTI.NS",   label:"MARUTI" },
    { sym:"ITC.NS",      label:"ITC" },
    { sym:"TATAMOTORS.NS",label:"TATAMOTORS"},
    { sym:"ADANIENT.NS", label:"ADANIENT" },
    { sym:"BHARTIARTL.NS",label:"AIRTEL" },
    { sym:"SUNPHARMA.NS",label:"SUNPHARMA" },
    { sym:"HCLTECH.NS",  label:"HCLTECH" },
    { sym:"NTPC.NS",     label:"NTPC" },
    { sym:"TITAN.NS",    label:"TITAN" },
  ];

  return (
    <div style={{ width:"100%", height:"100%", display:"flex", flexDirection:"column", background:"#0f1117" }}>

      {/* ── Login banner ── */}
      {showBanner && (
        <div style={{
          background:"#1a1d27", borderBottom:"1px solid #2a2d3a",
          padding:"8px 16px", display:"flex", alignItems:"center",
          gap:12, fontSize:12, color:"#9ca3af", flexShrink:0,
        }}>
          <span style={{ color:"#f59e0b", fontWeight:600 }}>⚠</span>
          <span>Indian stocks require a free TradingView account. </span>
          <a
            href="https://www.tradingview.com/accounts/signin/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color:"var(--accent)", textDecoration:"underline", fontWeight:600 }}
          >
            Log in / Sign up free →
          </a>
          <span style={{ marginLeft:"auto", cursor:"pointer", color:"#6b7280" }}
            onClick={() => setShowBanner(false)}>✕</span>
        </div>
      )}

      {/* ── Toolbar ── */}
      <div style={{
        display:"flex", alignItems:"center", gap:8,
        padding:"6px 12px", borderBottom:"1px solid #2a2d3a",
        background:"#0f1117", flexShrink:0, flexWrap:"wrap",
      }}>
        {/* Symbol picker */}
        <select
          value={sym}
          onChange={e => setSym(e.target.value)}
          style={{
            background:"#1a1d27", border:"1px solid #2a2d3a", color:"#e5e7eb",
            borderRadius:6, padding:"4px 8px", fontSize:13, fontFamily:"monospace",
          }}
        >
          {NSE_STOCKS.map(s => (
            <option key={s.sym} value={s.sym}>{s.label}</option>
          ))}
        </select>

        {/* Timeframe */}
        <div style={{ display:"flex", gap:2, background:"#1a1d27", border:"1px solid #2a2d3a", borderRadius:6, padding:2 }}>
          {TIMEFRAMES.map(t => (
            <button
              key={t}
              onClick={() => setTf(t)}
              style={{
                background: tf === t ? "var(--accent)" : "transparent",
                color: tf === t ? "var(--text-on-accent)" : "#9ca3af",
                border:"none", borderRadius:4, padding:"3px 10px",
                fontSize:12, cursor:"pointer", fontWeight: tf === t ? 600 : 400,
              }}
            >{t}</button>
          ))}
        </div>

        {/* Open full TradingView */}
        <a
          href={openUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            marginLeft:"auto", background:"#1a1d27", border:"1px solid #2a2d3a",
            color:"#9ca3af", fontSize:12, padding:"4px 12px",
            borderRadius:6, textDecoration:"none",
          }}
        >
          ↗ Full TradingView (Pine Script)
        </a>
      </div>

      {/* ── Chart iframe ── */}
      <iframe
        id="tv_embed"
        key={`${tvSym}-${tvInterval}`}
        src={embedUrl}
        style={{ flex:1, border:"none", width:"100%" }}
        allowFullScreen
        allow="fullscreen"
      />
    </div>
  );
}
