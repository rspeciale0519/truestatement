"use client";

import { cn } from "./cn";
import { CATEGORIES, type CategoryId } from "./types";

/** Nine categories as a radio grid. Arrow keys move between options (native radio behaviour). */
export function CategoryPicker({ value, onChange, name = "category", className }: {
  value?: CategoryId; onChange: (v: CategoryId) => void; name?: string; className?: string;
}) {
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-sm font-semibold text-ink">Category</legend>
      <div className="grid grid-cols-3 gap-2">
        {CATEGORIES.map(({ id, label, icon: Icon }) => {
          const on = id === value;
          return (
            <label
              key={id}
              className={cn(
                "relative flex min-h-[76px] cursor-pointer flex-col items-start justify-between gap-2 rounded-control px-2.5 py-3",
                "transition-[background-color,color,box-shadow] duration-[var(--ts-dur-quick)] ease-out",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-paper",
                on ? "bg-ink text-ink-on" : "bg-sheet text-ink shadow-sheet hover:bg-sunk",
              )}
            >
              <input
                type="radio"
                name={name}
                value={id}
                checked={on}
                onChange={() => onChange(id)}
                data-testid={`category-${id}`}
                className="sr-only"
              />
              <Icon size={20} aria-hidden strokeWidth={on ? 2.1 : 1.8} />
              <span lang="en" className="text-sm font-semibold leading-tight [overflow-wrap:anywhere] hyphens-auto">{label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
