"use client";

import { CloudCheck, Hourglass, Paperclip, RotateCw } from "lucide-react";
import { Badge } from "./Badge";
import { cn } from "./cn";
import { fmtTime } from "./format";
import { SealMark } from "./SealMark";
import { categoryById, isRecordedLater, type Child, type Entry } from "./types";

export function TimestampLine({
  status,
  onRetry,
  className,
}: {
  status: Entry["timestamp"];
  onRetry?: () => void;
  className?: string;
}) {
  if (status === "none") return null;
  if (status === "confirmed") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-sm text-ink-2", className)}>
        <CloudCheck size={15} aria-hidden />
        Unverified, check externally
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-sm text-later", className)}>
        <Hourglass size={15} aria-hidden />
        Timestamp failed
        {onRetry && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onRetry();
            }}
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
          >
            <RotateCw size={13} aria-hidden />
            Retry
          </button>
        )}
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm text-ink-2", className)}>
      <Hourglass size={15} aria-hidden />
      Timestamp pending
    </span>
  );
}

/**
 * One entry in the timeline. The whole sheet is the tap target.
 * Exceptions (recorded later, import, incident, corrected) get a status badge;
 * the normal case stays quiet.
 */
export function EntryCard({ entry, kids, selected, onOpen, className }: {
  entry: Entry; kids: Child[]; selected?: boolean; onOpen?: (id: string) => void; className?: string;
}) {
  const cat = categoryById(entry.category);
  const CatIcon = cat.icon;
  const later = isRecordedLater(entry);
  const names = entry.childIds.map((id) => kids.find((k) => k.id === id)?.name).filter(Boolean).join(" and ");
  const sealed = !!entry.sealedAt;
  const hasBadges = later || entry.source === "import" || entry.incident || !!entry.amendments?.length;

  return (
    <button
      type="button"
      onClick={() => onOpen?.(entry.id)}
      aria-label={`${cat.label}, ${fmtTime(entry.occurredAt)}${sealed ? ", sealed" : ""}`}
      className={cn(
        "group w-full rounded-sheet bg-sheet p-4 text-left shadow-sheet",
        "transition-[transform,box-shadow,outline-color] duration-[var(--ts-dur-quick)] ease-out active:scale-[0.99]",
        "outline outline-2 outline-transparent -outline-offset-2",
        selected && "outline-ink",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="text-base font-semibold text-ink tnum">{fmtTime(entry.occurredAt)}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-ink-2">
            <CatIcon size={15} aria-hidden className="shrink-0" />
            <span className="truncate">{cat.label}</span>
          </span>
        </div>
        <SealMark sealed={sealed} size={26} className="-mt-0.5 -mr-0.5" />
      </div>

      <p className="record-text mt-2 line-clamp-3 text-base text-ink">{entry.text}</p>

      {hasBadges && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {entry.incident && <Badge kind="incident" />}
          {later && <Badge kind="later" />}
          {entry.source === "import" && <Badge kind="import" />}
          {!!entry.amendments?.length && <Badge kind="amended" />}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-rule pt-3">
        <span className="flex min-w-0 items-center gap-3 text-sm text-ink-2">
          <span className="truncate">{names || "No child selected"}</span>
          {entry.attachments.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 tnum" aria-label={`${entry.attachments.length} attachments`}>
              <Paperclip size={14} aria-hidden />{entry.attachments.length}
            </span>
          )}
        </span>
        <TimestampLine status={entry.timestamp} className="shrink-0" />
      </div>
    </button>
  );
}
