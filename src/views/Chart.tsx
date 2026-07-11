"use client";
import { TradingChart } from "@/components/charts/TradingChart";
import { useSearchParams } from "next/navigation";

export default function ChartPage() {
  const params = useSearchParams();
  const symbol = params.get("symbol") || "^NSEI";

  return (
    <div className="h-screen flex flex-col">
      <div className="flex-1 min-h-0">
        <TradingChart defaultSymbol={symbol} />
      </div>
    </div>
  );
}
