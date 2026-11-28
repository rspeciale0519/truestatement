"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Category, SealedEntry } from "@/lib/types";
import { dayKey } from "@/lib/format";
import { correctionsOf, originalsFirst, toUiEntry } from "@/lib/ui-entry";
import { useVault } from "./VaultContext";
import { DayGroupHeader } from "./ts/DayGroupHeader";
import { EntryCard } from "./ts/EntryCard";
import { FilterBar, SearchField, type FilterChip } from "./ts/FilterBar";
import { FilterSheet } from "./ts/FilterSheet";
import { CATEGORIES } from "./ts/types";
import { Button } from "./ts/Button";
import { cn } from "./ts/cn";

export function TimelineView({
  selectedId,
  className,
}: {
  selectedId?: string;
  className?: string;
}) {
  const router = useRouter();
  const { entries, children } = useVault();
  const [query, setQuery] = useState("");
  const [childId, setChildId] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sheet, setSheet] = useState<"child" | "category" | "date" | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return originalsFirst(entries)
      .filter((entry) => {
        if (q && !entry.payload.body.toLowerCase().includes(q)) return false;
        if (childId && !entry.payload.childIds.includes(childId)) return false;
        if (category && entry.payload.category !== category) return false;
        const t = new Date(entry.payload.occurredAt).getTime();
        if (from && t < new Date(from).getTime()) return false;
        if (to && t > new Date(to).getTime() + 86400000) return false;
        return true;
      })
      .slice()
      .sort((a, b) => b.payload.occurredAt.localeCompare(a.payload.occurredAt));
  }, [entries, query, childId, category, from, to]);

  const groups = useMemo(() => {
    const map = new Map<string, SealedEntry[]>();
    for (const entry of filtered) {
      const key = dayKey(entry.payload.occurredAt);
      map.set(key, [...(map.get(key) ?? []), entry]);
    }
    return [...map.entries()];
  }, [filtered]);

  const filters: FilterChip[] = [
    { id: "child", label: "Child", value: childId ? children.find((c) => c.id === childId)?.name : undefined },
    {
      id: "category",
      label: "Category",
      value: category ? CATEGORIES.find((c) => c.id === category)?.label : undefined,
    },
    { id: "date", label: "Date", value: from || to ? [from, to].filter(Boolean).join(" – ") : undefined },
  ];

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="px-gutter">
        <SearchField value={query} onChange={setQuery} />
      </div>
      <FilterBar
        filters={filters}
        onOpen={(id) => setSheet(id as "child" | "category" | "date")}
        onClear={() => {
          setChildId("");
          setCategory("");
          setFrom("");
          setTo("");
        }}
      />
      {groups.length === 0 && (
        <p className="px-gutter py-8 text-base text-ink-2">No entries yet. Seal your first note to start the record.</p>
      )}
      {groups.map(([day, dayEntries]) => (
        <section key={day}>
          <DayGroupHeader date={dayEntries[0].payload.occurredAt} count={dayEntries.length} />
          <div className="flex flex-col gap-3 px-gutter">
            {dayEntries.map((entry) => {
              const ui = toUiEntry(entry, correctionsOf(entries, entry.payload.id));
              return (
                <EntryCard
                  key={entry.payload.id}
                  entry={ui}
                  kids={children}
                  selected={selectedId === entry.payload.id}
                  onOpen={(id) => router.push(`/log/${id}`)}
                />
              );
            })}
          </div>
        </section>
      ))}

      <FilterSheet
        open={sheet === "child"}
        title="Child"
        applyLabel="Show entries"
        onClose={() => setSheet(null)}
        onApply={() => setSheet(null)}
        onReset={() => setChildId("")}
      >
        <div className="flex flex-col gap-1">
          <button type="button" className="min-h-touch text-left" onClick={() => setChildId("")}>
            All children
          </button>
          {children.map((child) => (
            <button
              key={child.id}
              type="button"
              className={cn("min-h-touch text-left", childId === child.id && "font-semibold")}
              onClick={() => setChildId(child.id)}
            >
              {child.name}
            </button>
          ))}
        </div>
      </FilterSheet>
      <FilterSheet
        open={sheet === "category"}
        title="Category"
        applyLabel="Show entries"
        onClose={() => setSheet(null)}
        onApply={() => setSheet(null)}
        onReset={() => setCategory("")}
      >
        <div className="flex flex-col gap-1">
          <button type="button" className="min-h-touch text-left" onClick={() => setCategory("")}>
            All categories
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn("min-h-touch text-left", category === item.id && "font-semibold")}
              onClick={() => setCategory(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </FilterSheet>
      <FilterSheet
        open={sheet === "date"}
        title="Date"
        applyLabel="Show entries"
        onClose={() => setSheet(null)}
        onApply={() => setSheet(null)}
        onReset={() => {
          setFrom("");
          setTo("");
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm font-semibold text-ink">
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 block w-full" />
          </label>
          <label className="text-sm font-semibold text-ink">
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 block w-full" />
          </label>
        </div>
      </FilterSheet>
    </div>
  );
}

export function NewEntryButton() {
  const router = useRouter();
  return (
    <Button
      data-testid="new-entry"
      onClick={() => router.push("/log")}
      className="fixed right-5 z-10 min-h-[52px] rounded-pill px-5 shadow-raised bottom-[calc(5.5rem+env(safe-area-inset-bottom))]"
    >
      New entry
    </Button>
  );
}
