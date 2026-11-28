"use client";

import { NotebookPen, ScrollText, UserRound } from "lucide-react";
import { cn } from "./cn";

export type TabId = "log" | "record" | "you";
const tabs: { id: TabId; label: string; Icon: typeof NotebookPen }[] = [
  { id: "log", label: "Log", Icon: NotebookPen },
  { id: "record", label: "Record", Icon: ScrollText },
  { id: "you", label: "You", Icon: UserRound },
];

/** Bottom navigation. Pads for the home indicator with env(safe-area-inset-bottom). */
export function TabBar({ active, onChange, className }: {
  active: TabId; onChange?: (t: TabId) => void; className?: string;
}) {
  return (
    <nav
      aria-label="Main"
      className={cn(
        "border-t border-rule bg-sheet/95 pb-[max(env(safe-area-inset-bottom),20px)] backdrop-blur-md",
        className,
      )}
    >
      <ul className="mx-auto flex max-w-md">
        {tabs.map(({ id, label, Icon }) => {
          const on = id === active;
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                data-testid={`tab-${id}`}
                aria-current={on ? "page" : undefined}
                onClick={() => onChange?.(id)}
                className={cn(
                  "flex min-h-[56px] w-full flex-col items-center justify-center gap-1 pt-1.5 text-sm",
                  "transition-[color] duration-[var(--ts-dur-quick)] ease-out",
                  on ? "font-semibold text-ink" : "font-medium text-ink-2 hover:text-ink",
                )}
              >
                <span className={cn("grid h-7 w-14 place-items-center rounded-pill transition-[background-color] duration-[var(--ts-dur-base)] ease-out", on && "bg-sunk")}>
                  <Icon size={21} strokeWidth={on ? 2.2 : 1.8} aria-hidden />
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
