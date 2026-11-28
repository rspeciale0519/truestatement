"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "./cn";

export function SearchField({ value, onChange, placeholder = "Search entries", className }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2" />
      <input
        type="search"
        aria-label="Search entries"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "min-h-touch w-full rounded-control bg-sunk dark:bg-sheet pl-10 pr-10 text-base text-ink placeholder:text-ink-2",
          "focus:bg-sheet focus:outline-none focus:ring-2 focus:ring-focus [&::-webkit-search-cancel-button]:hidden",
        )}
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")}
          className="absolute right-0 top-0 grid h-touch w-touch place-items-center text-ink-2 hover:text-ink">
          <X size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}

export interface FilterChip { id: string; label: string; value?: string }

/**
 * Three filter triggers (child, category, date). Each opens a picker sheet.
 * A filter with a value set turns ink so the active scope is obvious at a glance.
 */
export function FilterBar({ filters, onOpen, onClear, className }: {
  filters: FilterChip[]; onOpen: (id: string) => void; onClear?: () => void; className?: string;
}) {
  const anySet = filters.some((f) => f.value);
  return (
    <div className={cn("-mx-gutter flex gap-2 overflow-x-auto px-gutter [scrollbar-width:none]", className)} role="group" aria-label="Filters">
      {filters.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => onOpen(f.id)}
          aria-haspopup="dialog"
          className={cn(
            "inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-pill pl-4 pr-3 text-sm font-semibold",
            "transition-[background-color,color] duration-[var(--ts-dur-quick)] ease-out",
            f.value ? "bg-ink text-ink-on" : "border border-edge bg-sheet text-ink hover:bg-sunk",
          )}
        >
          {f.value ? f.value : f.label}
          <ChevronDown size={16} aria-hidden />
        </button>
      ))}
      {anySet && onClear && (
        <button type="button" onClick={onClear} className="min-h-touch shrink-0 px-2 text-sm font-semibold text-ink underline underline-offset-4">
          Clear
        </button>
      )}
    </div>
  );
}
