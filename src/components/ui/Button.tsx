import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "bull" | "bear";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  full?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary:   "bg-accent text-text-on-accent border border-accent hover:bg-accent-hover hover:border-accent-hover font-semibold",
  secondary: "bg-transparent text-text-primary border border-border-strong hover:bg-surface-2 font-medium",
  ghost:     "bg-transparent text-text-secondary border border-transparent hover:bg-surface-2 hover:text-text-primary font-medium",
  danger:    "bg-transparent text-bear border border-bear-border hover:bg-bear-soft font-medium",
  bull:      "bg-bull text-white border border-bull hover:brightness-105 font-semibold",
  bear:      "bg-bear text-white border border-bear hover:brightness-105 font-semibold",
};

const SIZES: Record<Size, string> = {
  sm: "h-7 px-2.5 text-xs gap-1.5",
  md: "h-[34px] px-3.5 text-sm gap-1.5",
  lg: "h-10 px-4.5 text-sm gap-2",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", full = false, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-sm font-sans transition-all duration-[160ms]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30",
        "disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap leading-none",
        VARIANTS[variant],
        SIZES[size],
        full && "w-full",
        className
      )}
      {...props}
    />
  )
);
Button.displayName = "Button";
