"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "./Button";
import { cn } from "./cn";
import { controlClass } from "./Field";
import { SealEmblem } from "./SealEmblem";

/**
 * Lock screen. The emblem uses a fixed decorative hash so nothing from the vault
 * is shown before unlock.
 */
export function PassphraseLock({ headHash, error, busy, onUnlock, defaultValue = "", className }: {
  headHash: string; error?: string; busy?: boolean; onUnlock: (passphrase: string) => void;
  /** Only for demos and tests. */
  defaultValue?: string; className?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [show, setShow] = useState(false);
  const submit = (e: FormEvent) => { e.preventDefault(); if (value) onUnlock(value); };

  return (
    <main className={cn("flex min-h-full flex-col px-7", className)}>
      <div className="flex flex-1 flex-col items-center justify-center pt-10 text-center">
        <SealEmblem hash={headHash} label="Record head" size={164} className="drop-shadow-[0_12px_18px_rgba(110,26,39,0.28)]" />
        <h1 className="record-text mt-9 text-display font-semibold text-ink">TrueStatement</h1>
        <p className="mt-2 max-w-[30ch] text-base text-ink-2">Your record is locked. Enter your passphrase to open it.</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3 pb-10">
        <label htmlFor={`${id}-p`} className="sr-only">Passphrase</label>
        <div className="relative">
          <input
            id={`${id}-p`}
            type={show ? "text" : "password"}
            autoComplete="current-password"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            data-testid="passphrase"
            placeholder="Passphrase"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? `${id}-e` : undefined}
            className={cn(controlClass, "min-h-[52px] pr-12 text-base", error && "border-alert focus:border-alert focus:ring-alert/30")}
          />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide passphrase" : "Show passphrase"}
            aria-pressed={show}
            className="absolute right-1 top-1/2 grid h-touch w-touch -translate-y-1/2 place-items-center rounded-control text-ink-2 hover:text-ink">
            {show ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </button>
        </div>
        {error && <p id={`${id}-e`} role="alert" className="text-sm text-alert">{error}</p>}
        <Button type="submit" block disabled={!value || busy} data-testid="unlock" className="min-h-[52px]">
          {busy ? "Unlocking" : "Unlock"}
        </Button>
        <p className="mt-2 text-center text-sm text-ink-2">Locks again after 5 minutes away. Nothing can be read without your passphrase.</p>
      </form>
    </main>
  );
}
