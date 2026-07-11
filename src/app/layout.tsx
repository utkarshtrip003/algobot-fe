import type { Metadata } from "next";
import { Toaster } from "sonner";
import "@/index.css";

export const metadata: Metadata = {
  title: "AlgoBot",
  description: "Build & test AI trading strategies. Paper-trade them risk-free.",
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
