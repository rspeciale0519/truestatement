import { BACKDATE_GRACE_MS } from "./attestation";
import type { AttachmentKind, AttachmentMeta, SealedEntry, TimestampStatus } from "./types";
import type { Amendment, Attachment, Entry, TimestampStatus as UiTimestamp } from "@/components/ts/types";

export function isRecordedLater(occurredAt: string, recordedAt: string): boolean {
  return new Date(recordedAt).getTime() - new Date(occurredAt).getTime() > BACKDATE_GRACE_MS;
}

function uiKind(kind: AttachmentKind): Attachment["kind"] {
  if (kind === "spreadsheet") return "sheet";
  if (kind === "document" || kind === "other") return "doc";
  return kind;
}

export function toUiAttachment(meta: AttachmentMeta, previewUrl?: string): Attachment {
  return {
    id: meta.id,
    kind: uiKind(meta.kind),
    name: meta.name,
    size: meta.size,
    durationSec: meta.durationSeconds,
    previewUrl,
  };
}

function uiTimestamp(status: TimestampStatus): UiTimestamp {
  if (status === "confirmed") return "confirmed";
  if (status === "failed") return "failed";
  return "pending";
}

export function toUiEntry(entry: SealedEntry, corrections: SealedEntry[] = []): Entry {
  const amendments: Amendment[] = corrections.map((item) => ({
    id: item.payload.id,
    recordedAt: item.sealedAt,
    text: item.payload.body,
    reason: item.payload.attestation ? "Event time confirmed later" : "Correction",
    hash: item.hash,
  }));
  return {
    id: entry.payload.id,
    occurredAt: entry.payload.occurredAt,
    recordedAt: entry.sealedAt,
    sealedAt: entry.sealedAt,
    category: entry.payload.category,
    childIds: entry.payload.childIds,
    people: entry.payload.people.map((person, index) => ({
      id: `${entry.payload.id}-p${index}`,
      name: person.name,
      role: person.role as Entry["people"][number]["role"],
    })),
    place: entry.payload.place,
    incident: entry.payload.incident,
    text: entry.payload.body,
    attachments: entry.attachments.map((file) => toUiAttachment(file)),
    source: entry.payload.isImport ? "import" : "app",
    timestamp: uiTimestamp(entry.timestamp.status),
    hash: entry.hash,
    attestedBy: entry.payload.attestation?.signerName,
    amendments: amendments.length ? amendments : undefined,
  };
}

export function correctionsOf(entries: SealedEntry[], originalId: string): SealedEntry[] {
  return entries
    .filter((entry) => entry.payload.correctsId === originalId)
    .sort((a, b) => a.sealedAt.localeCompare(b.sealedAt));
}

export function originalsFirst(entries: SealedEntry[]): SealedEntry[] {
  return entries.filter((entry) => !entry.payload.correctsId);
}
