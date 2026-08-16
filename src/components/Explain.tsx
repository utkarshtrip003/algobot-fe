"use client";
import { useEffect, useId, useRef, useState } from "react";
import { term, signalMeaning, BIAS_LABEL } from "@/lib/explain";
import { cn } from "@/lib/utils";

/**
 * A jargon word the reader can tap to find out what it means.
 *
 * The technical name stays on screen — this adds the explanation beside it rather than
 * replacing it, so the same UI serves a beginner and someone who already knows the term.
 *
 * Click/keyboard rather than hover-only: hover explanations are invisible on touch, which
 * is where most first-time users are.
 */
export function Explain({
  k,
  children,
  className,
}: {
  /** Key into TERMS — usually an indicator_type like "RSI". */
  k: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = term(k);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Unknown term: render the label plainly rather than a dead control.
  if (!t) return <>{children ?? k}</>;

  return (
    <span ref={wrapRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title={t.short}
        className="inline-flex items-center gap-0.5 text-inherit font-inherit cursor-help border-b border-dotted border-current/50 hover:border-current focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[2px]"
      >
        {children ?? k}
        <span aria-hidden className="text-[9px] leading-none opacity-60">?</span>
      </button>

      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-0 top-[calc(100%+6px)] z-50 block w-[260px] rounded-lg border border-border bg-surface p-3 shadow-lg normal-case tracking-normal"
        >
          <span className="block text-[12px] font-semibold text-text-primary">
            {k} — {t.short}
          </span>
          <span className="block text-[11.5px] text-text-secondary leading-relaxed mt-1">
            {t.long}
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * A signal with its textbook reading: an arrow for the expected direction, and the
 * significance on hover or tap.
 *
 * The caveat is not optional. These are classical interpretations, not forecasts, and every
 * one of them fails routinely — showing "expect a move up" without "here's when it doesn't"
 * teaches a beginner exactly the wrong lesson.
 */
export function SignalBias({
  condition,
  label,
  className,
}: {
  condition: string;
  /** Defaults to the standard wording; pass a label to show the rule text instead. */
  label?: React.ReactNode;
  className?: string;
}) {
  const m = signalMeaning(condition);
  // Hover and click are tracked separately on purpose. Sharing one flag meant a click
  // focused the button first (opening it), then the click handler toggled it shut — so
  // tapping never opened the tooltip at all, which is every touch user.
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const id = useId();

  useEffect(() => {
    if (!pinned) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setPinned(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPinned(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pinned]);

  if (!m) return <>{label ?? null}</>;

  const tone =
    m.bias === "up"   ? "text-bull border-bull-border bg-bull-soft" :
    m.bias === "down" ? "text-bear border-bear-border bg-bear-soft" :
                        "text-text-secondary border-border-strong bg-surface-2";
  const arrow = m.bias === "up" ? "↑" : m.bias === "down" ? "↓" : "→";

  return (
    <span
      ref={wrapRef}
      className={cn("relative inline-block", className)}
      // Hover previews for mouse users; click pins it open for touch and keyboard.
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={() => setPinned((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={BIAS_LABEL[m.bias]}
        className={cn(
          "inline-flex items-center gap-1 border rounded-pill px-1.5 py-px text-[10px] font-semibold leading-none",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-help",
          tone,
        )}
      >
        <span aria-hidden>{arrow}</span>
        {label}
      </button>

      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-0 top-[calc(100%+6px)] z-50 block w-[280px] rounded-lg border border-border bg-surface p-3 shadow-lg normal-case tracking-normal text-left"
        >
          <span className={cn("block text-[11.5px] font-bold", m.bias === "up" ? "text-bull" : m.bias === "down" ? "text-bear" : "text-text-secondary")}>
            {BIAS_LABEL[m.bias]}
          </span>
          <span className="block text-[11.5px] text-text-primary leading-relaxed mt-1.5">{m.textbook}</span>
          <span className="block text-[11px] text-text-muted leading-relaxed mt-1.5 pt-1.5 border-t border-border-faint">
            <span className="font-semibold">But: </span>{m.caveat}
          </span>
        </span>
      )}
    </span>
  );
}

/** Inline list of the concepts a strategy uses, each tappable. */
export function TermChips({ terms, className }: { terms: string[]; className?: string }) {
  if (!terms.length) return null;
  return (
    <span className={cn("inline-flex flex-wrap gap-1.5", className)}>
      {terms.map((t) => (
        <span
          key={t}
          className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-surface-2 border border-border text-text-secondary"
        >
          <Explain k={t} />
        </span>
      ))}
    </span>
  );
}
