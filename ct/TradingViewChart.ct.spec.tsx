import { expect, test } from "@playwright/experimental-ct-react";
import { TradingViewChart } from "../src/components/charts/TradingViewChart";

/**
 * The library is not committed (TradingView distributes it after you request access), so the
 * only thing worth testing here is the state everyone will hit first: not installed. A blank
 * box would send someone hunting through the console for a 404.
 */

test.describe("TradingViewChart", () => {
  test("says what is missing and where the datafeed already is", async ({ mount }) => {
    const c = await mount(<TradingViewChart symbol="BTC-USD" />);

    await expect(c).toContainText("TradingView library not installed");
    await expect(c).toContainText("public/charting_library/");
    await expect(c).toContainText("/udf");
    await expect(c).toContainText("docs/tradingview.md");
  });
});
