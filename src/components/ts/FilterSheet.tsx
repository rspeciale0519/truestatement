"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";
import { cn } from "./cn";

/**
 * Bottom sheet for one filter (child, category or dates). Uses a native <dialog> for
 * focus trapping and Escape; `inline` renders it in place for mockups and tests.
 */
export function FilterSheet({ open, title, onClose, onApply, applyLabel, onReset, children, inline, className }: {
  open: boolean; title: string; onClose: () => void; onApply: () => void; applyLabel: string;
  onReset?: () => void; children: ReactNode; inline?: boolean; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d || inline) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open, inline]);

  const body = (
    <div className={cn("rounded-t-[20px] bg-sheet px-gutter pt-2 pb-8 shadow-raised", className)}>
      <div aria-hidden className="mx-auto mb-2 h-1 w-10 rounded-pill bg-edge" />
      <div className="flex items-center justify-between">
        <h2 id={id} className="text-lg font-semibold text-ink">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid h-touch w-touch place-items-center rounded-pill text-ink-2 hover:bg-sunk hover:text-ink">
          <X size={20} aria-hidden />
        </button>
      </div>
      <div className="mt-2">{children}</div>
      <div className="mt-5 flex items-center gap-3">
        {onReset && <Button variant="quiet" onClick={onReset}>Reset</Button>}
        <Button className="flex-1 min-h-[52px]" onClick={onApply}>{applyLabel}</Button>
      </div>
    </div>
  );

  if (inline) {
    return open ? (
      <div className="absolute inset-0 z-30 flex flex-col justify-end bg-[rgba(13,19,26,0.42)]" role="dialog" aria-modal="true" aria-labelledby={id}>{body}</div>
    ) : null;
  }
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-[rgba(13,19,26,0.42)]">
      {body}
    </dialog>
  );
}
