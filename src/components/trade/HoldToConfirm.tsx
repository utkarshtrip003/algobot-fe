"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A button that only fires after the user holds it down.
 *
 * Sending an order is not an action to lose to a stray click — every serious platform puts
 * deliberate friction on the final step. A hold is better than a second "are you sure?" dialog
 * here: it cannot be dismissed by muscle memory the way a confirm dialog can.
 *
 * Keyboard users get the same gate without the hold: Space or Enter fires it directly, because
 * a timed hold is hostile to anyone using a switch device or voice control.
 */
export function HoldToConfirm({
  label,
  holdMs = 700,
  disabled = false,
  className,
  onConfirm,
}: {
  label: string;
  holdMs?: number;
  disabled?: boolean;
  className?: string;
  onConfirm: () => void;
}) {
  const [progress, setProgress] = useState(0);   // 0…1
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const start = useRef(0);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  }, []);

  // A pointer released outside the button still has to cancel the hold, or the fill sits
  // there looking armed.
  useEffect(() => {
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      if (timer.current) clearInterval(timer.current);
    };
  }, [stop]);

  const begin = () => {
    if (disabled || timer.current) return;
    start.current = Date.now();
    timer.current = setInterval(() => {
      const pct = (Date.now() - start.current) / holdMs;
      if (pct >= 1) {
        stop();
        onConfirm();
      } else {
        setProgress(pct);
      }
    }, 16);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      // Keyboard activation fires immediately — see the note above.
      onKeyDown={e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!disabled) onConfirm(); }
      }}
      className={cn(
        "relative w-full overflow-hidden rounded-lg py-2.5 text-sm font-semibold text-white",
        "transition-opacity disabled:opacity-60 select-none touch-none",
        className,
      )}
    >
      {/* Fill shows how much of the hold is left. Inert to pointer events so it never
          swallows the release that cancels the hold. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-black/25"
        style={{ width: `${progress * 100}%` }}
      />
      <span className="relative">
        {progress > 0 ? "Keep holding…" : label}
      </span>
    </button>
  );
}
