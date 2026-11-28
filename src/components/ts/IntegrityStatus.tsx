"use client";

import { RefreshCw, ShieldCheck, ShieldX } from "lucide-react";
import { Button } from "./Button";
import { cn } from "./cn";
import { fmtStamp } from "./format";

export type IntegrityState =
  | { kind: "ok"; entries: number; files: number; checkedAt: Date }
  | { kind: "running"; done: number; total: number }
  | { kind: "problem"; failing: number; checkedAt: Date };

/** Result of re-hashing every entry and file and walking the chain. */
export function IntegrityStatus({ state, onRun, onReview, className }: {
  state: IntegrityState; onRun: () => void; onReview?: () => void; className?: string;
}) {
  const ok = state.kind === "ok";
  const running = state.kind === "running";
  return (
    <section
      aria-live="polite"
      data-testid="integrity-result"
      className={cn("rounded-sheet bg-sheet p-5 shadow-sheet", className)}
    >
      <div className="flex items-start gap-4">
        <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-pill",
          ok ? "bg-verified-wash text-verified" : running ? "bg-sunk text-ink-2" : "bg-alert-wash text-alert")}>
          {state.kind === "problem" ? <ShieldX size={24} aria-hidden /> : running ? <RefreshCw size={22} aria-hidden className="motion-safe:animate-spin" /> : <ShieldCheck size={24} aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-ink">
            {ok ? "Record intact" : running ? "Checking your record" : "Something does not match"}
          </h2>
          <p className="mt-1 text-base text-ink-2">
            {state.kind === "ok" && <>All <span className="tnum text-ink">{state.entries}</span> entries and <span className="tnum text-ink">{state.files}</span> files match their seals. The chain is unbroken.</>}
            {state.kind === "running" && <span className="tnum">{state.done} of {state.total} entries checked.</span>}
            {state.kind === "problem" && <><span className="tnum">{state.failing}</span> {state.failing === 1 ? "entry no longer matches its seal" : "entries no longer match their seals"}. Restore from your encrypted backup, or export to keep a copy of the result.</>}
          </p>
          {state.kind !== "running" && <p className="mt-2 text-sm text-ink-2 tnum">Checked {fmtStamp(state.checkedAt)}</p>}
          {running && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-pill bg-sunk" role="progressbar" aria-valuemin={0} aria-valuemax={state.total} aria-valuenow={state.done}>
              <div className="h-full rounded-pill bg-ink transition-[width] duration-[var(--ts-dur-base)] ease-out" style={{ width: `${(state.done / state.total) * 100}%` }} />
            </div>
          )}
        </div>
      </div>
      {!running && (
        <div className="mt-4 flex gap-2">
          {state.kind === "problem" && onReview && <Button onClick={onReview} className="flex-1">Review entries</Button>}
          <Button
            variant="secondary"
            onClick={onRun}
            data-testid="integrity-check"
            className={state.kind === "problem" ? "flex-1" : "w-full"}
          >
            Check again
          </Button>
        </div>
      )}
    </section>
  );
}
