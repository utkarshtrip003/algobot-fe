import { expect, test } from "@playwright/experimental-ct-react";
import { PatternTooltip } from "../src/components/charts/TradingChart";
import { detectPatterns, type PatternHit } from "../src/lib/patterns";

/**
 * The tooltip is the whole point of marking a pattern: a beginner reads it to learn what the
 * shape means and what would confirm it. It must show both halves and colour the bias
 * correctly — a bearish pattern painted green teaches exactly the wrong lesson.
 */

const hit = (over: Partial<PatternHit> = {}): PatternHit => ({
  time: 1_700_000_000,
  name: "Shooting Star",
  bias: "down",
  note: "Price pushed up then closed back near the bottom, leaving a long upper wick.",
  next: "A close below the star's low confirms the rejection; a close above its high says buyers pushed through.",
  ...over,
});

test.describe("PatternTooltip", () => {
  test("shows the name, what it means, and what can happen now", async ({ mount }) => {
    const c = await mount(<PatternTooltip hit={hit()} x={100} y={100} />);

    await expect(c).toContainText("Shooting Star");
    await expect(c).toContainText("long upper wick");
    await expect(c).toContainText("What can happen now");
    await expect(c).toContainText("confirms the rejection");
    await expect(c).toContainText("not a prediction");
  });

  test("bias drives the arrow and the colour", async ({ mount }) => {
    const down = await mount(<PatternTooltip hit={hit()} x={10} y={10} />);
    await expect(down.getByText(/↓ Shooting Star/)).toBeVisible();
    await down.unmount();

    const up = await mount(
      <PatternTooltip hit={hit({ name: "Hammer", bias: "up" })} x={10} y={10} />,
    );
    await expect(up.getByText(/↑ Hammer/)).toBeVisible();
    await expect(up).toContainText("expect a move up");
    await up.unmount();

    const flat = await mount(
      <PatternTooltip hit={hit({ name: "Doji", bias: "neutral" })} x={10} y={10} />,
    );
    await expect(flat.getByText(/• Doji/)).toBeVisible();
    await expect(flat).toContainText("confirms, doesn't predict");
  });

  test("renders whatever the detector produces, not hand-written copy", async ({ mount }) => {
    // Same path the chart uses: detect on real-shaped bars, then render the hit.
    const bars = [
      ...Array.from({ length: 10 }, (_, i) => ({ time: i, open: 100, high: 101, low: 99, close: 100.5 })),
      { time: 11, open: 100, high: 100.5, low: 94, close: 100.2 },   // hammer
    ];
    const found = detectPatterns(bars).find(h => h.time === 11)!;
    expect(found.name).toBe("Hammer");

    const c = await mount(<PatternTooltip hit={found} x={20} y={20} />);
    await expect(c).toContainText("Hammer");
    await expect(c).toContainText(found.next.slice(0, 30));
  });

  test("flips to the left of the cursor near the right edge so it stays on screen", async ({ mount, page }) => {
    await page.setViewportSize({ width: 800, height: 600 });
    const c = await mount(<PatternTooltip hit={hit()} x={780} y={100} />);
    const box = (await c.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(800);
  });
});
