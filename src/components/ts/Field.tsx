"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

/** Label above, control below, optional hint or error under it. Sentence case labels. */
export function Field({ label, hint, error, children, htmlFor, className }: {
  label: string; hint?: ReactNode; error?: string; children: ReactNode; htmlFor?: string; className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">{label}</label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-alert">{error}</p>
      ) : hint ? (
        <p className="text-sm text-ink-2">{hint}</p>
      ) : null}
    </div>
  );
}

export const controlClass =
  "min-h-touch w-full rounded-control border border-edge bg-sheet px-3.5 text-base text-ink placeholder:text-ink-2 " +
  "transition-[border-color,box-shadow] duration-[var(--ts-dur-quick)] ease-out " +
  "focus:border-focus focus:outline-none focus:ring-2 focus:ring-focus/30";

export function TextInput({ label, hint, error, className, id, ...rest }:
  InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={className}>
      <input id={fid} aria-invalid={!!error || undefined} className={cn(controlClass, error && "border-alert focus:border-alert focus:ring-alert/30")} {...rest} />
    </Field>
  );
}

/** The statement itself is set in the record serif: it reads as testimony, not a form field. */
export function StatementInput({ label, hint, className, id, ...rest }:
  TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} htmlFor={fid} className={className}>
      <textarea
        id={fid}
        rows={6}
        className={cn(controlClass, "record-text resize-none py-3 text-base")}
        {...rest}
      />
    </Field>
  );
}

/** Switch for yes/no settings like the incident flag. */
export function Switch({ checked, onChange, label, description, id }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; id?: string;
}) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className="flex min-h-touch items-center justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={fid} className="text-base font-semibold text-ink">{label}</label>
        {description && <p className="text-sm text-ink-2">{description}</p>}
      </div>
      <button
        id={fid}
        role="switch"
        type="button"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-[30px] w-[50px] shrink-0 items-center rounded-pill p-[3px]",
          "transition-[background-color] duration-[var(--ts-dur-base)] ease-out",
          checked ? "bg-alert" : "bg-edge",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "h-6 w-6 rounded-pill bg-white shadow-sheet transition-transform duration-[var(--ts-dur-base)] ease-out",
            checked && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}

/** Connected segmented control for small mode choices (not a wall of buttons). */
export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-control bg-sunk p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-[40px] flex-1 rounded-[8px] px-2 text-sm font-semibold transition-[background-color,color] duration-[var(--ts-dur-quick)] ease-out",
            o.value === value ? "bg-sheet text-ink shadow-sheet" : "text-ink-2 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
