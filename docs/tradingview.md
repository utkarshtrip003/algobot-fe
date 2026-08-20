# TradingView Advanced Charts

We keep our own chart (`TradingChart.tsx`, lightweight-charts) for the AI layer, and can render
TradingView's Advanced Charts instead for the drawing experience. This is what it takes.

## Why

Hand-drawn tools are where our own implementation loses. Ours places a shape and forgets it:
you cannot drag an endpoint afterwards, restyle it, or keep it across a reload. Advanced Charts
does all of that, plus pitchforks, freehand, templates, saved layouts and bar replay — and its
shape API (`createShape`, `createMultipointShape`) can carry our AI S/R levels and pattern
markers across, so adopting it does not mean losing them.

## Status

| Piece | State |
|---|---|
| UDF datafeed (`/udf/config`, `/symbols`, `/search`, `/history`, `/time`) | **done**, serving live bars |
| `TradingViewChart.tsx` (loads the library, wires the datafeed) | **done**, inert until the library exists |
| The library itself | **manual step, see below** |
| Porting AI S/R / patterns / signals onto their shape API | not started |

## Getting the library

1. Request access at <https://www.tradingview.com/advanced-charts/>. They send a GitHub repo
   invite; the library is not on npm and cannot be committed here.
2. Unpack it into `public/charting_library/` (the folder must contain `charting_library.js` and
   the `datafeeds/udf/` bundle).
3. Render `<TradingViewChart symbol="BTC-USD" />`. It reads `NEXT_PUBLIC_API_BASE_URL` + `/udf`.

## Licence — read before building on it

The free agreement covers implementations offered **free to the public**, and grants TradingView
unlimited access to the product to verify compliance. The backend already returns
*"Free plan limit reached (10 strategies)"*, so a paid tier likely needs a commercial agreement.
Settle that before porting the overlays, not after.

<https://s3.amazonaws.com/tradingview/charting_library_license_agreement.pdf>

## Data

The datafeed serves whatever `engine/data.fetch_candles` returns, which is yfinance. Their terms
do not really contemplate redistribution through a public product — a pre-existing problem, but
a TradingView-branded chart makes it more visible.

## Resolutions

`1, 5, 15, 30, 60, 240, 1D` map to our `1m, 5m, 15m, 30m, 1h, 4h, 1d` in `api/routes/udf.py`.
Sessions are set per instrument: `24x7` for crypto, `0915-1530` for NSE — get this wrong and the
library draws empty candles overnight, which reads as missing data rather than a closed market.
