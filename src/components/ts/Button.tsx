"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";

type Variant = "primary" | "seal" | "secondary" | "quiet";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Stretch to the container width (bottom actions on phone). */
  block?: boolean;
  icon?: ReactNode;
}

const variants: Record<Variant, string> = {
  primary: "bg-ink text-ink-on hover:bg-ink/90 active:bg-ink/80",
  // Reserved for the act of sealing. One per screen at most.
  seal: "bg-seal-fill text-seal-on hover:brightness-110 active:brightness-95",
  secondary: "border border-edge bg-transparent text-ink hover:bg-sunk",
  quiet: "bg-transparent text-ink hover:bg-sunk",
};

/** Buttons name their action ("Seal entry", "Export PDF"), never "Submit". */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", block, icon, className, children, type = "button", ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex min-h-touch appearance-none items-center justify-center gap-2 rounded-control px-5 text-base font-semibold",
        "transition-[background-color,filter,transform] duration-[var(--ts-dur-quick)] ease-out active:scale-[0.98]",
        "disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        block && "w-full",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
});
