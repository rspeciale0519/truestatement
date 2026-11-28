import { canonicalize } from "./canonical";
import { bytesToHex, utf8Encode } from "./bytes";
import type { AttachmentMeta, Attestation, EntryPayload } from "./types";

export type AttachmentSealFields = Pick<
  AttachmentMeta,
  | "id"
  | "name"
  | "mimeType"
  | "size"
  | "sha256"
  | "kind"
  | "fileDate"
  | "fileDateUnverified"
  | "durationSeconds"
>;

export interface HashInput {
  payload: EntryPayload;
  attachments: AttachmentSealFields[];
  prevHash: string | null;
  attestation: Attestation | null;
  sealedAt: string;
}

export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? utf8Encode(data) : data;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return bytesToHex(new Uint8Array(digest));
}

export function attachmentHashList(attachments: AttachmentSealFields[]): AttachmentSealFields[] {
  return [...attachments]
    .map((item) => ({
      id: item.id,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size,
      sha256: item.sha256,
      kind: item.kind,
      fileDate: item.fileDate,
      fileDateUnverified: true as const,
      durationSeconds: item.durationSeconds,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function hashMaterial(input: HashInput): HashInput {
  const attestation = input.payload.attestation ?? input.attestation ?? null;
  return {
    payload: input.payload,
    attachments: attachmentHashList(input.attachments),
    prevHash: input.prevHash,
    attestation,
    sealedAt: input.sealedAt,
  };
}

export async function computeEntryHash(input: HashInput): Promise<string> {
  return sha256Hex(canonicalize(hashMaterial(input)));
}
