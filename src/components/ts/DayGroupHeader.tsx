import { cn } from "./cn";
import { daysBetween, fmtDayLong, fmtDayShort } from "./format";

/** Sticky day heading in the timeline. "Today" and "Yesterday" lead when they apply. */
export function DayGroupHeader({ date, count, now = new Date(), className }: {
  date: string | Date; count: number; now?: Date; className?: string;
}) {
  const diff = daysBetween(date, now);
  const lead = diff === 0 ? "Today" : diff === 1 ? "Yesterday" : null;
  return (
    <h2 className={cn("sticky top-0 z-10 flex items-baseline justify-between bg-paper/95 px-gutter pt-6 pb-3 backdrop-blur-sm", className)}>
      <span className="text-lg font-semibold tracking-[-0.01em] text-ink">
        {lead ? <>{lead}<span className="font-normal text-ink-2">, {fmtDayShort(date)}</span></> : fmtDayLong(date)}
      </span>
      <span className="text-sm text-ink-2 tnum">{count} {count === 1 ? "entry" : "entries"}</span>
    </h2>
  );
}
