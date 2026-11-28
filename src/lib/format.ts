import { CATEGORY_LABELS, type Category, type TimestampStatus } from "./types";

export function categoryLabel(category: Category): string {
  return CATEGORY_LABELS[category];
}

export function formatLocal(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function dayKey(iso: string): string {
  const date = new Date(iso);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalValue(value: string): string {
  const date = new Date(value);
  return date.toISOString();
}

export function timestampLabel(status: TimestampStatus): string {
  switch (status) {
    case "pending":
      return "Timestamp pending";
    case "submitted":
      return "Timestamp submitted";
    case "confirmed":
      return "Timestamp unverified, check externally";
    case "failed":
      return "Timestamp failed";
    default:
      return status;
  }
}

export function shortHash(hash: string, size = 10): string {
  return hash.slice(0, size);
}

/** Hashes read in groups of four, never as one unbroken string. */
export function groupHash(hash: string, groups = 4): string {
  return (hash.toUpperCase().match(/.{1,4}/g) ?? []).slice(0, groups).join(" ");
}

export function formatGap(gapMs: number): string {
  const abs = Math.abs(gapMs);
  const minutes = Math.round(abs / 60000);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `${hours} hr`;
  }
  const days = Math.round(hours / 24);
  return `${days} days`;
}
