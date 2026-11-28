"use client";

import { CloudCheck, CloudOff, RefreshCw, TriangleExclamationPoint } from "lucide-react";
import { cn } from "./cn";
import { fmtStamp } from "./format";

export type SyncState =
  | { kind: "synced"; at: Date }
  | { kind: "syncing"; pending: number }
  | { kind: "offline"; pending: number }
  | { kind: "error"; message: string };

/** One row: is the encrypted backup copy current? */
export function SyncStatus({ state, className }: { state: SyncState; className?: string }) {
  const m = {
    synced: { Icon: CloudCheck, tone: "text-verified", title: "Encrypted backup is up to date" },
    syncing: { Icon: RefreshCw, tone: "text-ink-2", title: "Backing up" },
    offline: { Icon: CloudOff, tone: "text-ink-2", title: "Offline. Saved on this phone" },
    error: { Icon: TriangleExclamationPoint, tone: "text-alert", title: "Backup paused" },
  }[state.kind];
  const detail =
    state.kind === "synced" ? `Last backed up ${fmtStamp(state.at)}. Only encrypted data leaves this phone.`
    : state.kind === "syncing" ? `${state.pending} ${state.pending === 1 ? "change" : "changes"} encrypting and uploading.`
    : state.kind === "offline" ? `${state.pending} ${state.pending === 1 ? "change waits" : "changes wait"} for a connection.`
    : state.message;
  return (
    <div className={cn("flex items-start gap-3 py-1", className)} aria-live="polite">
      <m.Icon size={22} aria-hidden className={cn("mt-0.5 shrink-0", m.tone, state.kind === "syncing" && "motion-safe:animate-spin")} />
      <div className="min-w-0">
        <p className="text-base font-semibold text-ink">{m.title}</p>
        <p className="mt-0.5 text-sm text-ink-2 tnum">{detail}</p>
      </div>
    </div>
  );
}
