const SHARE_TTL_MS = 5 * 60 * 1000;

export const SHARE_TTL = SHARE_TTL_MS;

/** Cross-site POSTs to the share target are rejected. Same-origin and user-initiated (none) are allowed. */
export function isSharePostAllowed(
  headers: { get(name: string): string | null },
  selfOrigin: string,
): boolean {
  const site = (headers.get("sec-fetch-site") || "").toLowerCase();
  if (site === "cross-site" || site === "same-site") {
    return false;
  }
  const origin = headers.get("origin");
  if (origin && origin !== "null" && origin !== selfOrigin) {
    return false;
  }
  return true;
}

export function shareExpired(storedAt: number, now = Date.now()): boolean {
  return now - storedAt > SHARE_TTL_MS;
}

export interface PendingShare {
  text: string;
  files: { name: string; type: string; bytes: ArrayBuffer }[];
  storedAt: number;
}

export function takeIfFresh(pending: PendingShare | null, now = Date.now()): PendingShare | null {
  if (!pending || shareExpired(pending.storedAt, now)) {
    return null;
  }
  return pending;
}
