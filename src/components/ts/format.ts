const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayLong = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const dayShort = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const dateYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export const fmtTime = (iso: string | Date) => time.format(new Date(iso));
export const fmtDayLong = (iso: string | Date) => dayLong.format(new Date(iso));
export const fmtDayShort = (iso: string | Date) => dayShort.format(new Date(iso));
export const fmtDate = (iso: string | Date) => dateYear.format(new Date(iso));
export const fmtStamp = (iso: string | Date) => `${dayShort.format(new Date(iso))}, ${time.format(new Date(iso))}`;

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "9F2C 41A7 0B3E" : hashes read in groups of four, never as one unbroken string. */
export function groupHash(hash: string, groups = 4): string {
  return (hash.toUpperCase().match(/.{1,4}/g) ?? []).slice(0, groups).join(" ");
}

export function daysBetween(a: string | Date, b: string | Date): number {
  const d = (x: string | Date) => { const t = new Date(x); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); };
  return Math.round((d(b) - d(a)) / 86_400_000);
}
