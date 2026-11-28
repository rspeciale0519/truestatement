"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CATEGORIES, type Category, type SealedEntry } from "@/lib/types";
import { categoryLabel, dayKey, formatDay, formatLocal, timestampLabel } from "@/lib/format";
import { useVault } from "./VaultContext";
import { Badge, Card, Input, Select } from "./ui";

function EntryRow({ entry }: { entry: SealedEntry }) {
  const recordedLater = Boolean(entry.payload.attestation);
  return (
    <Link href={`/log/${entry.payload.id}`} className="block">
      <Card>
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm text-muted">{formatLocal(entry.payload.occurredAt)}</p>
          <span aria-label="Sealed" className="text-xs text-muted">
            sealed
          </span>
        </div>
        <p className="mt-1 line-clamp-3">{entry.payload.body}</p>
        <div className="mt-2 flex flex-wrap gap-1">
          <Badge>{categoryLabel(entry.payload.category)}</Badge>
          {recordedLater && <Badge tone="warn">Recorded later</Badge>}
          {entry.payload.incident && <Badge tone="danger">Incident</Badge>}
          {entry.payload.isImport && <Badge>Import</Badge>}
          {entry.payload.correctsId && <Badge>Correction</Badge>}
          <Badge tone="accent">{timestampLabel(entry.timestamp.status)}</Badge>
        </div>
      </Card>
    </Link>
  );
}

export function TimelineView() {
  const { entries, children } = useVault();
  const [query, setQuery] = useState("");
  const [childId, setChildId] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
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

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="search"
        />
        <Select value={category} onChange={(e) => setCategory(e.target.value as Category | "")}>
          <option value="">All categories</option>
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {categoryLabel(item)}
            </option>
          ))}
        </Select>
        <Select value={childId} onChange={(e) => setChildId(e.target.value)}>
          <option value="">All children</option>
          {children.map((child) => (
            <option key={child.id} value={child.id}>
              {child.name}
            </option>
          ))}
        </Select>
        <div className="flex gap-2">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
      </div>
      {groups.length === 0 && <p className="text-sm text-muted">No entries yet.</p>}
      {groups.map(([day, dayEntries]) => (
        <section key={day} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted">{formatDay(dayEntries[0].payload.occurredAt)}</h2>
          {dayEntries.map((entry) => (
            <EntryRow key={entry.payload.id} entry={entry} />
          ))}
        </section>
      ))}
    </div>
  );
}
