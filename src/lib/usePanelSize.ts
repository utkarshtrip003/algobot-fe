"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * A draggable panel size that survives a reload.
 *
 * Layout preferences are the kind of thing a user sets once and expects to stay set — a
 * terminal that resets its panel widths on every visit gets resized on every visit.
 *
 * Pointer capture is what makes the drag survive the cursor leaving the 5px handle, which is
 * otherwise the whole difficulty here: without it a fast drag drops after a few pixels.
 */
export function usePanelSize(
  key: string,
  initial: number,
  { min, max, axis = "x", invert = false }:
    { min: number; max: number; axis?: "x" | "y"; invert?: boolean },
) {
  const [size, setSize] = useState(initial);

  // localStorage is client-only, so the stored value is applied after mount rather than as
  // initial state — reading it during render would mismatch the server-rendered HTML.
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved >= min && saved <= max) setSize(saved);
    } catch { /* private mode — the default is fine */ }
  }, [key, min, max]);

  const store = useCallback((v: number) => {
    try { localStorage.setItem(key, String(Math.round(v))); } catch { /* ignore */ }
  }, [key]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const start = axis === "x" ? e.clientX : e.clientY;
    const from = size;

    const move = (ev: PointerEvent) => {
      const now = axis === "x" ? ev.clientX : ev.clientY;
      // A left/top handle grows the panel as the pointer moves the other way.
      const delta = (invert ? start - now : now - start);
      setSize(Math.min(max, Math.max(min, from + delta)));
    };
    const up = (ev: PointerEvent) => {
      el.releasePointerCapture(ev.pointerId);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      setSize(s => { store(s); return s; });
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }, [axis, invert, min, max, size, store]);

  /** Keyboard resizing, so the panel is not mouse-only. */
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 48 : 16;
    const keys = axis === "x" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const dir = (e.key === keys[0] ? -1 : 1) * (invert ? -1 : 1);
    setSize(s => {
      const next = Math.min(max, Math.max(min, s + dir * step));
      store(next);
      return next;
    });
  }, [axis, invert, min, max, store]);

  return { size, setSize, handleProps: { onPointerDown, onKeyDown } };
}
