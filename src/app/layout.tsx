import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { Toaster } from "sonner";
import { Providers } from "./providers";
import "@/index.css";

// Self-hosted via next/font — replaces the render-blocking @import chain to Google Fonts
// (CSS → import → font CSS → font files), which was the biggest LCP drag on the landing page.
const fontSans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fontMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", display: "swap" });

const SITE = "https://www.tradepilotai.co.in";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  // "TradePilot" leads the title so the brand query matches exactly; "TradePilot AI"
  // appears in the description because the domain (tradepilotai) will pull that variant too.
  title: {
    default: "TradePilot — AI Trading Bots. No Code. Paper Trade Risk-Free.",
    template: "%s · TradePilot",
  },
  description:
    "TradePilot (Trade Pilot AI) turns plain-English ideas into real trading strategies — " +
    "AI-built, backtested on live market data, and paper-traded 24/7 on virtual money. Free to use.",
  keywords: [
    "TradePilot", "TradePilot AI", "Trade Pilot AI", "Trade Pilot", "tradepilotai", "AI trading bot", "no-code trading strategies",
    "algo trading India", "paper trading app", "backtesting", "NSE algo trading", "crypto trading bot",
  ],
  applicationName: "TradePilot",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "TradePilot",
    url: SITE,
    title: "TradePilot — AI Trading Bots. No Code. Paper Trade Risk-Free.",
    description:
      "Describe a trading idea in plain English. TradePilot builds it, backtests it, and paper-trades it for you.",
    images: [{ url: "/brand/og.png", width: 1440, height: 440, alt: "TradePilot — AI strategies · backtest · paper trade" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "TradePilot — AI Trading Bots. No Code. Paper Trade Risk-Free.",
    description: "AI strategies · backtest · paper trade. Free to use.",
    images: ["/brand/og.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/tradepilot-icon-32.png",  type: "image/png", sizes: "32x32"   },
      { url: "/brand/tradepilot-icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/brand/tradepilot-icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

// Structured data: tells Google the brand entity behind the domain — name, the
// "TradePilot AI" alias, logo, and that it's a free finance web app.
// Three schemas in one graph: WebSite is what Google reads to pick the SITE NAME shown in
// search results; Organization supplies the logo (knowledge panel); WebApplication describes
// the product itself.
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "TradePilot",
      alternateName: ["TradePilot AI", "Trade Pilot AI", "Trade Pilot", "tradepilotai"],
      url: SITE,
      publisher: { "@id": `${SITE}/#org` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE}/#org`,
      name: "TradePilot",
      url: SITE,
      logo: { "@type": "ImageObject", url: `${SITE}/brand/tradepilot-icon-512.png`, width: 512, height: 512 },
    },
    {
      "@type": "WebApplication",
      name: "TradePilot",
      alternateName: ["TradePilot AI", "Trade Pilot AI", "Trade Pilot", "tradepilotai"],
      url: SITE,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      publisher: { "@id": `${SITE}/#org` },
      description:
        "AI trading strategy lab: build strategies in plain English, backtest on real market data, and paper-trade them risk-free.",
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontMono.variable}`}>
      <body>
        <Providers>{children}</Providers>
        <Toaster position="top-right" theme="dark" richColors />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","xp0cy0tywp");`}
        </Script>
      </body>
    </html>
  );
}
