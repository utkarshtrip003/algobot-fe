import type { Metadata } from "next";
import { Toaster } from "sonner";
import "@/index.css";

export const metadata: Metadata = {
  title: "TradePilot",
  description: "AI strategies · backtest · paper trade. Build & test AI trading strategies risk-free.",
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-right" theme="dark" richColors />
      </body>
    </html>
  );
}
