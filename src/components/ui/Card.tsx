import { cn } from "@/lib/utils";
import { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  action?: ReactNode;
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
}

const PADS = { none: "", sm: "p-3", md: "p-4", lg: "p-6" };

export function Card({
  title,
  action,
  padding = "md",
  interactive = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "bg-surface border border-border rounded-md transition-colors duration-[160ms]",
        interactive && "cursor-pointer hover:border-border-strong",
        className
      )}
      {...props}
    >
      {title && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border-faint">
          <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide" style={{ letterSpacing: "0.04em" }}>
            {title}
          </span>
          {action}
        </div>
      )}
      <div className={PADS[padding]}>{children}</div>
    </div>
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-3 flex items-center justify-between gap-3", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn("text-xs font-semibold text-text-secondary uppercase tracking-wide", className)}
      style={{ letterSpacing: "0.04em" }}
      {...props}
    />
  );
}
