"use client";

import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

/** Compact bar for pushed screens: back on the left, title centred, one action on the right. */
export function TopBar({ title, backLabel = "Back", onBack, action, className }: {
  title: string; backLabel?: string; onBack?: () => void; action?: ReactNode; className?: string;
}) {
  return (
    <header className={cn("grid h-[52px] grid-cols-[1fr_auto_1fr] items-center px-2", className)}>
      <div>
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex min-h-touch items-center gap-0.5 rounded-control pl-1 pr-3 text-base font-medium text-ink hover:bg-sunk">
            <ChevronLeft size={22} aria-hidden />{backLabel}
          </button>
        )}
      </div>
      <h1 className="text-base font-semibold text-ink">{title}</h1>
      <div className="flex justify-end">{action}</div>
    </header>
  );
}

/** Large left-aligned title for the three tab roots. */
export function ScreenTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <header className={cn("flex items-end justify-between gap-4 px-gutter pt-3 pb-4", className)}>
      <h1 className="text-display font-semibold text-ink">{children}</h1>
      {action}
    </header>
  );
}
