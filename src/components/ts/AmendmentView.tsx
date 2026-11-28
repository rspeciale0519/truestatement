"use client";

import { cn } from "./cn";
import { fmtStamp, groupHash } from "./format";
import { SealMark } from "./SealMark";
import type { Amendment } from "./types";

/**
 * Original and its corrections, in order. The original is never hidden, struck through
 * or replaced: corrections are added after it, each sealed on its own.
 */
export function AmendmentView({ original, amendments, className }: {
  original: { text: string; sealedAt: string; hash: string }; amendments: Amendment[]; className?: string;
}) {
  const items = [
    { key: "o", title: "Original", when: original.sealedAt, hash: original.hash, text: original.text, reason: undefined as string | undefined },
    ...amendments.map((a, i) => ({ key: a.id, title: amendments.length > 1 ? `Correction ${i + 1}` : "Correction", when: a.recordedAt, hash: a.hash, text: a.text, reason: a.reason })),
  ];
  return (
    <ol className={cn("relative flex flex-col gap-6", className)}>
      <span aria-hidden className="absolute left-[13px] top-7 bottom-7 w-px bg-edge" />
      {items.map((it) => (
        <li key={it.key} className="relative grid grid-cols-[28px_1fr] gap-x-3">
          <SealMark size={28} className="relative bg-paper" label={`${it.title}, sealed`} />
          <div className="min-w-0">
            <div className="flex min-h-7 flex-wrap items-baseline justify-between gap-x-3">
              <h3 className="text-base font-semibold text-ink">{it.title}</h3>
              <span className="text-sm text-ink-2 tnum">Sealed {fmtStamp(it.when)}</span>
            </div>
            {it.reason && <p className="mt-1 text-sm text-ink-2">Reason: {it.reason}</p>}
            <p className="record-text mt-2 text-base text-ink">{it.text}</p>
            <p className="mt-2 text-sm text-ink-2 tnum">SHA-256 {groupHash(it.hash, 4)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
