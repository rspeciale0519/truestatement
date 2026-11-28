"use client";

import { Check } from "lucide-react";
import { cn } from "./cn";
import type { Child } from "./types";

/** Multi-select: an entry can involve one child, several, or none. */
export function ChildPicker({ kids, value, onChange, className }: {
  kids: Child[]; value: string[]; onChange: (ids: string[]) => void; className?: string;
}) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <div className={cn("flex flex-col gap-2", className)} role="group" aria-labelledby="child-picker-label">
      <span id="child-picker-label" className="text-sm font-semibold text-ink">Child</span>
      <div className="flex flex-wrap gap-2">
        {kids.map((k) => {
          const on = value.includes(k.id);
          return (
            <button
              key={k.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(k.id)}
              className={cn(
                "inline-flex min-h-touch items-center gap-2 rounded-pill pl-1.5 pr-4 text-base font-semibold",
                "transition-[background-color,color] duration-[var(--ts-dur-quick)] ease-out",
                on ? "bg-ink text-ink-on" : "border border-edge bg-sheet text-ink hover:bg-sunk",
              )}
            >
              <span aria-hidden className={cn("grid h-8 w-8 place-items-center rounded-pill text-sm", on ? "bg-ink-on text-ink" : "bg-sunk text-ink-2")}>
                {on ? <Check size={16} strokeWidth={2.6} /> : k.name.slice(0, 1)}
              </span>
              {k.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
