"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";
import { fmtStamp, groupHash } from "./format";
import { SealEmblem } from "./SealEmblem";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * The seal moment. The entry (children) settles, the seal presses down onto its lower
 * edge with a small impact, the inner ring is drawn, the hash letters the rim, and the
 * sealed time rises underneath. 1.6 s total. Reduced motion: a 200 ms fade to the end state.
 *
 * Re-run by changing `runKey`. Call `onDone` to move on (e.g. back to the timeline).
 */
export function SealAnimation({ hash, sealedAt, children, runKey = 0, onDone, className }: {
  hash: string; sealedAt: Date; children: ReactNode; runKey?: number; onDone?: () => void; className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const a = (name: string, dur: number, delay: number, ease = "var(--ts-ease-out)"): CSSProperties =>
    reduced ? { animation: `ts-rise 200ms var(--ts-ease-out) both` } : { animation: `${name} ${dur}ms ${ease} ${delay}ms both` };

  return (
    <div key={runKey} className={cn("relative flex flex-col items-center", className)}>
      <div className="relative w-full" style={reduced ? undefined : { animation: "ts-sheet-settle 260ms var(--ts-ease-out) 520ms both" }}>
        {children}
        <div className="pointer-events-none absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-[58%]">
          {/* impact ripple */}
          {!reduced && (
            <span aria-hidden className="absolute inset-0 rounded-full border-2 border-seal-fill"
              style={{ opacity: 0, animation: "ts-impact 620ms var(--ts-ease-out) 470ms forwards" }} />
          )}
          <div className="rounded-full" style={{
            ...a("ts-seal-drop", 720, 60, "var(--ts-ease-press)"),
            ...(reduced ? {} : { animationTimingFunction: "cubic-bezier(0.5,0,0.75,0)" }),
            filter: "drop-shadow(0 10px 14px rgba(110,26,39,.35)) drop-shadow(0 2px 2px rgba(0,0,0,.2))",
          }}>
            <SealEmblem
              hash={hash}
              size={164}
              parts={{
                ring: reduced ? {} : { animation: "ts-seal-ring 700ms var(--ts-ease-out) 600ms both" },
                text: reduced ? {} : { animation: "ts-seal-text 760ms var(--ts-ease-out) 680ms both" },
              }}
            />
          </div>
        </div>
      </div>

      <div className="mt-[118px] flex flex-col items-center gap-1 text-center" style={a("ts-rise", 420, 1180)} role="status">
        <p className="text-lg font-semibold text-ink">Sealed</p>
        <p className="text-base text-ink-2 tnum">{fmtStamp(sealedAt)}</p>
        <p className="mt-1 text-sm text-ink-2 tnum" aria-label={`Hash begins ${groupHash(hash, 4)}`}>SHA-256 {groupHash(hash, 4)}</p>
        {onDone && (
          <button type="button" onClick={onDone} className="mt-4 min-h-touch px-4 text-base font-semibold text-ink underline underline-offset-4">
            Back to log
          </button>
        )}
      </div>
    </div>
  );
}
