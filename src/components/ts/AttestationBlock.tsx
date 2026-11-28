"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import { cn } from "./cn";
import { controlClass } from "./Field";
import { daysBetween, fmtStamp } from "./format";

export interface Attestation { confirmed: boolean; name: string }
export const attestationValid = (a: Attestation) => a.confirmed && a.name.trim().length >= 2;

/**
 * Shown when the event time is earlier than the moment of recording.
 * The person confirms the stated time and types their name; the signature line
 * shows exactly what will be sealed with the entry.
 */
export function AttestationBlock({ occurredAt, recordedAt, value, onChange, className }: {
  occurredAt: Date; recordedAt: Date; value: Attestation; onChange: (a: Attestation) => void; className?: string;
}) {
  const id = useId();
  const days = daysBetween(occurredAt, recordedAt);
  const gap = days === 0 ? "earlier the same day" : `${days} ${days === 1 ? "day" : "days"} earlier`;
  return (
    <section
      aria-labelledby={`${id}-h`}
      data-testid="attestation"
      className={cn("rounded-sheet bg-sheet p-5 shadow-sheet", className)}
    >
      <h2 id={`${id}-h`} className="text-lg font-semibold text-ink">Confirm when this happened</h2>
      <p className="mt-2 text-base text-ink-2">
        You are recording this on <span className="font-semibold text-ink tnum">{fmtStamp(recordedAt)}</span>.
        The entry says it happened on <span className="font-semibold text-ink tnum">{fmtStamp(occurredAt)}</span>, {gap}.
      </p>

      <label className="mt-5 flex min-h-touch cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={value.confirmed}
          onChange={(e) => onChange({ ...value, confirmed: e.target.checked })}
          data-testid="attestation-check"
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={cn(
            "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[6px] border-2 transition-[background-color,border-color] duration-[var(--ts-dur-quick)] ease-out",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-sheet",
            value.confirmed ? "border-ink bg-ink text-ink-on" : "border-edge bg-sheet",
          )}
        >
          {value.confirmed && <Check size={16} strokeWidth={3} />}
        </span>
        <span className="text-base text-ink">
          I confirm this happened at the date and time stated, to the best of my knowledge.
        </span>
      </label>

      <div className="mt-4 flex flex-col gap-2">
        <label htmlFor={`${id}-n`} className="text-sm font-semibold text-ink">Type your full name</label>
        <input
          id={`${id}-n`}
          autoComplete="name"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          data-testid="attestation-name"
          className={controlClass}
          placeholder="Full name"
        />
      </div>

      <div className="mt-5" aria-live="polite">
        <div className="flex min-h-[44px] items-end border-b border-ink/70 pb-1.5">
          <span className={cn("record-text text-lg italic", value.name ? "text-ink" : "text-ink-2")}>
            {value.name || "Your signature appears here"}
          </span>
        </div>
        <p className="mt-2 text-sm text-ink-2 tnum">Signed {fmtStamp(recordedAt)}. Sealed with the entry.</p>
      </div>
    </section>
  );
}
