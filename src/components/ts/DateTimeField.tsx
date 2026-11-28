"use client";

import { Calendar, Clock, Hourglass } from "lucide-react";
import { useId } from "react";
import { cn } from "./cn";
import { controlClass } from "./Field";
import { BACKDATE_GRACE_MS } from "@/lib/attestation";
import { daysBetween } from "./format";

const pad = (n: number) => String(n).padStart(2, "0");
const toDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * When it happened. Defaults to now. Moving it earlier than now shows the
 * notice that a sign-off will be asked for before sealing.
 */
export function DateTimeField({ value, onChange, now = new Date(), className }: {
  value: Date; onChange: (d: Date) => void; now?: Date; className?: string;
}) {
  const id = useId();
  const earlier = now.getTime() - value.getTime() > BACKDATE_GRACE_MS;
  const days = daysBetween(value, now);
  const set = (date: string, time: string) => onChange(new Date(`${date}T${time}`));

  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-sm font-semibold text-ink">When it happened</legend>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Calendar size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-ink-2" />
          <input id={`${id}-d`} aria-label="Date" type="date" value={toDate(value)} max={toDate(now)}
            data-testid="entry-when-date"
            onChange={(e) => set(e.target.value, toTime(value))} className={cn(controlClass, "pl-10 tnum")} />
        </div>
        <div className="relative w-[150px] shrink-0">
          <Clock size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-ink-2" />
          <input id={`${id}-t`} aria-label="Time" type="time" value={toTime(value)}
            data-testid="entry-when-time"
            onChange={(e) => set(toDate(value), e.target.value)} className={cn(controlClass, "pl-10 tnum")} />
        </div>
      </div>
      {earlier ? (
        <p className="flex items-start gap-2 rounded-control bg-later-wash px-3 py-2.5 text-sm text-later" role="status">
          <Hourglass size={16} aria-hidden className="mt-px shrink-0" />
          <span>
            {days === 0 ? "Earlier today." : `${days} ${days === 1 ? "day" : "days"} ago.`} You will sign off on this time before sealing.
            <button type="button" onClick={() => onChange(new Date(now))} className="ml-1 font-semibold underline underline-offset-4">Use now</button>
          </span>
        </p>
      ) : (
        <p className="text-sm text-ink-2">Set to now. Change it if this happened earlier.</p>
      )}
    </fieldset>
  );
}
