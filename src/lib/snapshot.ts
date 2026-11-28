import { CATEGORIES, type AttachmentKind, type SealedEntry, type TimestampStatus } from "./types";
import { isVaultId } from "./vault-id";
import type { VaultSnapshot } from "./backup";

const KINDS = new Set<AttachmentKind>(["audio", "image", "pdf", "spreadsheet", "document", "other"]);
const TS_STATUS = new Set<TimestampStatus>(["pending", "submitted", "confirmed", "failed"]);
const CATEGORY_SET = new Set<string>(CATEGORIES);

export function isSealedEntry(value: unknown): value is SealedEntry {
  if (!value || typeof value !== "object") {
    return false;
  }
  const entry = value as SealedEntry;
  const payload = entry.payload;
  if (!payload || typeof payload !== "object") {
    return false;
  }
  if (typeof payload.id !== "string" || typeof payload.body !== "string") {
    return false;
  }
  if (!CATEGORY_SET.has(payload.category)) {
    return false;
  }
  if (!Array.isArray(payload.childIds) || !Array.isArray(payload.people) || !Array.isArray(payload.attachmentIds)) {
    return false;
  }
  if (typeof payload.occurredAt !== "string" || typeof payload.incident !== "boolean") {
    return false;
  }
  if (!Array.isArray(entry.attachments)) {
    return false;
  }
  for (const file of entry.attachments) {
    if (!file || typeof file.id !== "string" || typeof file.sha256 !== "string") {
      return false;
    }
    if (!KINDS.has(file.kind)) {
      return false;
    }
  }
  if (typeof entry.hash !== "string" || !/^[0-9a-f]{64}$/.test(entry.hash)) {
    return false;
  }
  if (typeof entry.sealedAt !== "string") {
    return false;
  }
  if (!entry.timestamp || !TS_STATUS.has(entry.timestamp.status)) {
    return false;
  }
  return true;
}

export function validateSnapshot(value: unknown): VaultSnapshot {
  if (!value || typeof value !== "object") {
    throw new Error("Backup is not a vault snapshot.");
  }
  const snap = value as VaultSnapshot;
  if (snap.version !== 1) {
    throw new Error("Backup version is not supported.");
  }
  if (!isVaultId(snap.vaultId)) {
    throw new Error("Backup vault id is invalid.");
  }
  if (!Array.isArray(snap.entries) || !snap.entries.every(isSealedEntry)) {
    throw new Error("Backup entries are invalid.");
  }
  if (!Array.isArray(snap.children) || !Array.isArray(snap.files)) {
    throw new Error("Backup files are invalid.");
  }
  if (!snap.settings || typeof snap.settings.displayName !== "string") {
    throw new Error("Backup settings are invalid.");
  }
  for (const file of snap.files) {
    if (!file || typeof file.id !== "string" || typeof file.bytesBase64 !== "string") {
      throw new Error("Backup files are invalid.");
    }
  }
  return snap;
}

/** True when every current entry appears, in order, at the start of the snapshot. */
export function currentIsPrefixOf(current: SealedEntry[], snapshot: SealedEntry[]): boolean {
  if (current.length > snapshot.length) {
    return false;
  }
  return current.every((entry, index) => entry.hash === snapshot[index]?.hash);
}
