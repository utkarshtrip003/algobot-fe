import { cn } from "@/lib/utils";
import { HTMLAttributes } from "react";

type Tone = "buy" | "sell" | "bull" | "bear" | "accent" | "neutral" | "live" | "warning";
type Size = "sm" | "md";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: Tone;
  tone?: Tone;
  size?: Size;
  dot?: boolean;
}

const TONES: Record<Tone, string> = {
  buy:     "bg-bull-soft text-bull border-bull-border",
  sell:    "bg-bear-soft text-bear border-bear-border",
  bull:    "bg-bull-soft text-bull border-bull-border",
  bear:    "bg-bear-soft text-bear border-bear-border",
  accent:  "bg-accent-soft text-accent border-accent/30",
  neutral: "bg-surface-2 text-text-secondary border-border-strong",
  live:    "bg-bull-soft text-bull border-bull-border",
  warning: "bg-warning/10 text-warning border-warning/30",
};

const SIZES: Record<Size, string> = {
  sm: "px-1.5 py-px text-[10px] h-[18px]",
  md: "px-2 py-0.5 text-[11px] h-[22px]",
};

export function Badge({
  variant = "neutral",
  tone,
  size = "md",
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  const t = tone ?? variant;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 border rounded-pill font-semibold uppercase tracking-wide leading-none whitespace-nowrap",
        TONES[t] ?? TONES.neutral,
        SIZES[size],
        className
      )}
      style={{ letterSpacing: "0.03em" }}
      {...props}
    >
      {dot && (
        <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
      )}
      {children}
    </span>
  );
}
