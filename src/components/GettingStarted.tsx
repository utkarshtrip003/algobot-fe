"use client";
import { useState } from "react";
import Link from "next/link";
import { type Strategy } from "@/lib/api";
import { Explain } from "@/components/Explain";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A short path out of "I made one strategy, now what?".
 *
 * Progress is derived from real account state, never from stored flags — a checklist that
 * ticks itself because you clicked something, rather than because you actually did it, is
 * worse than none. It disappears for good once every step is genuinely complete.
 */

export interface Progress {
  strategies: Strategy[];
  closedTrades: number;
  openPositions: number;
}

interface Step {
  id: string;
  title: string;
  body: React.ReactNode;
  done: boolean;
  href: string;
  cta: string;
}

function buildSteps({ strategies, closedTrades, openPositions }: Progress): Step[] {
  const hasStrategy = strategies.length > 0;
  const running     = strategies.filter((s) => s.auto_execute && s.is_active).length;
  const traded      = closedTrades > 0 || openPositions > 0;

  return [
    {
      id: "create",
      title: "Build a strategy",
      body: <>Describe a trading idea in plain English and let Claude turn it into real rules.</>,
      done: hasStrategy,
      href: "/onboarding",
      cta: "Build one",
    },
    {
      id: "run",
      title: "Turn on paper trading",
      body: (
        <>
          Switch it on and it trades live prices with practice money.{" "}
          <Explain k="paper_trading">What's paper trading?</Explain>
        </>
      ),
      done: running > 0,
      href: "/strategies",
      cta: "Turn one on",
    },
    {
      id: "trade",
      title: "Wait for your first trade",
      body: (
        <>
          Your strategy only trades when its rules are met — that can take hours or days. Nothing to
          do here but let it run.
        </>
      ),
      done: traded,
      href: "/alerts",
      cta: "Check alerts",
    },
    {
      id: "judge",
      title: "Read the result",
      body: (
        <>
          Once a few trades close, look at <Explain k="win_rate">win rate</Explain> and{" "}
          <Explain k="max_drawdown">max drawdown</Explain> together — a strategy can win often and
          still lose money overall.
        </>
      ),
      done: closedTrades >= 5,
      href: "/strategies",
      cta: "Review",
    },
  ];
}

export function GettingStarted(p: Progress) {
  const steps = buildSteps(p);
  const doneCount = steps.filter((s) => s.done).length;
  const [open, setOpen] = useState(true);

  // Fully finished: they've found their feet, stop taking up room.
  if (doneCount === steps.length) return null;

  const next = steps.find((s) => !s.done);

  return (
    <div className="bg-surface border border-border rounded-lg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 text-left hover:bg-surface-2/40 transition-colors rounded-t-lg"
        style={{ padding: "14px 18px" }}
      >
        <span className="text-[11px] font-bold uppercase text-text-secondary" style={{ letterSpacing: "0.06em" }}>
          Getting started
        </span>
        <span className="text-[11px] font-mono text-text-muted">{doneCount}/{steps.length}</span>

        {/* Progress bar doubles as the collapsed summary */}
        <span className="flex-1 h-1 rounded-full bg-surface-2 overflow-hidden max-w-[160px]">
          <span
            className="block h-full bg-accent transition-all"
            style={{ width: `${(doneCount / steps.length) * 100}%` }}
          />
        </span>

        {!open && next && (
          <span className="text-[12px] text-text-muted truncate hidden sm:inline">Next: {next.title}</span>
        )}
        <span className="ml-auto text-text-muted flex-shrink-0">
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </span>
      </button>

      {open && (
        <div className="border-t border-border-faint">
          {steps.map((s, i) => {
            const isNext = !s.done && s.id === next?.id;
            return (
              <div
                key={s.id}
                className={cn("flex items-start gap-3", isNext && "bg-accent-soft/30")}
                style={{ padding: "13px 18px", borderTop: i === 0 ? "none" : "1px solid var(--border-faint)" }}
              >
                <span
                  className={cn(
                    "w-[18px] h-[18px] rounded-full border flex items-center justify-center flex-shrink-0 mt-0.5",
                    s.done ? "bg-bull-soft border-bull-border text-bull" : "border-border-strong text-text-disabled",
                  )}
                >
                  {s.done ? <Check size={11} strokeWidth={3} /> : <span className="text-[10px] font-bold">{i + 1}</span>}
                </span>

                <div className="flex-1 min-w-0">
                  <div className={cn("text-[13px] font-semibold", s.done ? "text-text-muted line-through" : "text-text-primary")}>
                    {s.title}
                  </div>
                  {!s.done && (
                    <div className="text-[12px] text-text-secondary leading-relaxed mt-0.5">{s.body}</div>
                  )}
                </div>

                {isNext && (
                  <Link href={s.href} className="flex-shrink-0">
                    <span className="inline-flex items-center text-[12px] font-semibold text-accent hover:text-accent-hover whitespace-nowrap">
                      {s.cta} →
                    </span>
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
