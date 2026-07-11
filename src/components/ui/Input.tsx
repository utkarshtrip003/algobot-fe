import { cn } from "@/lib/utils";
import { InputHTMLAttributes, forwardRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  mono?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, mono, ...props }, ref) => (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-text-secondary">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        className={cn(
          "w-full h-[34px] rounded-sm border border-border bg-surface-2 px-3 text-sm text-text-primary",
          "placeholder:text-text-disabled",
          "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20",
          "transition-colors duration-[160ms]",
          error && "border-bear focus:ring-bear/20",
          mono && "font-mono",
          className
        )}
        {...props}
      />
      {error && <span className="text-xs text-bear">{error}</span>}
    </div>
  )
);
Input.displayName = "Input";
