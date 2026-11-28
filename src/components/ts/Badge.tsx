import { CloudCheck, FileInput, Hourglass, PencilLine, TriangleExclamationPoint } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Status only. Every badge states a fact about the record that a reader must see
 * (never decoration, never a category tag).
 */
export type BadgeKind = "later" | "import" | "incident" | "amended" | "timestamp" | "timestamp-pending";

const map: Record<BadgeKind, { label: string; icon: ReactNode; cls: string }> = {
  later: { label: "Recorded later", icon: <Hourglass size={14} aria-hidden />, cls: "bg-later-wash text-later" },
  import: { label: "Import", icon: <FileInput size={14} aria-hidden />, cls: "bg-sunk text-ink-2" },
  incident: { label: "Incident", icon: <TriangleExclamationPoint size={14} aria-hidden />, cls: "bg-alert-wash text-alert" },
  amended: { label: "Corrected", icon: <PencilLine size={14} aria-hidden />, cls: "bg-sunk text-ink" },
  timestamp: { label: "Timestamp unverified, check externally", icon: <CloudCheck size={14} aria-hidden />, cls: "bg-sunk text-ink-2" },
  "timestamp-pending": { label: "Timestamp pending", icon: <Hourglass size={14} aria-hidden />, cls: "bg-sunk text-ink-2" },
};

export function Badge({ kind, children, className }: { kind: BadgeKind; children?: ReactNode; className?: string }) {
  const m = map[kind];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-pill pl-2 pr-2.5 text-sm font-medium whitespace-nowrap", m.cls, className)}>
      {m.icon}
      {children ?? m.label}
    </span>
  );
}
