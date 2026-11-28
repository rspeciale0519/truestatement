/** Joins class names, skipping falsy values. Swap for clsx/tailwind-merge if the app already has them. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
