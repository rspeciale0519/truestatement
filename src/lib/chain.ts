import { attestationIsValid, isBackdated, requiresAttestation } from "./attestation";
import { base64ToBytes } from "./bytes";
import { computeEntryHash, hashMaterial, sha256Hex } from "./hash";
import { otsBitcoinAttested, otsConfirmsHash, parseOtsProof } from "./ots";
import { parseRfc3161, rfc3161TimeNear } from "./rfc3161";
import type {
  AttachmentMeta,
  Attestation,
  EntryPayload,
  IntegrityIssue,
  IntegrityReport,
  SealedEntry,
  TimestampProof,
} from "./types";

export class SealError extends Error {
  constructor(
    message: string,
    readonly code: "ATTESTATION_REQUIRED" | "INVALID_ATTESTATION" | "EMPTY_BODY" | "APPEND_ONLY",
  ) {
    super(message);
    this.name = "SealError";
  }
}

export function lastHash(entries: SealedEntry[]): string | null {
  if (entries.length === 0) {
    return null;
  }
  return entries[entries.length - 1].hash;
}

export async function hashAttachmentBytes(bytes: Uint8Array): Promise<string> {
  return sha256Hex(bytes);
}

export async function sealEntry(opts: {
  payload: Omit<EntryPayload, "attestation">;
  attachments: AttachmentMeta[];
  prevHash: string | null;
  sealedAt?: Date;
  attestation?: Attestation;
  originalOccurredAt?: Date;
}): Promise<SealedEntry> {
  const body = opts.payload.body.trim();
  if (!body) {
    throw new SealError("Write what happened before sealing.", "EMPTY_BODY");
  }

  const sealedAt = opts.sealedAt ?? new Date();
  const occurredAt = new Date(opts.payload.occurredAt);
  if (Number.isNaN(occurredAt.getTime())) {
    throw new Error("Event time is invalid");
  }

  const needs = requiresAttestation({
    occurredAt,
    sealedAt,
    correctsId: opts.payload.correctsId,
    originalOccurredAt: opts.originalOccurredAt,
  });

  if (needs && !opts.attestation) {
    throw new SealError(
      "This event is being recorded after the fact. Complete the attestation before sealing.",
      "ATTESTATION_REQUIRED",
    );
  }

  if (needs && opts.attestation && !attestationIsValid(opts.attestation, occurredAt, sealedAt)) {
    throw new SealError("The attestation does not match this entry.", "INVALID_ATTESTATION");
  }

  const payload: EntryPayload = {
    ...opts.payload,
    body,
    attestation: needs ? opts.attestation : undefined,
  };

  const sealedAtIso = sealedAt.toISOString();
  const hash = await computeEntryHash({
    payload,
    attachments: opts.attachments,
    prevHash: opts.prevHash,
    attestation: payload.attestation ?? null,
    sealedAt: sealedAtIso,
  });

  return {
    payload,
    attachments: opts.attachments,
    prevHash: opts.prevHash,
    hash,
    sealedAt: sealedAtIso,
    timestamp: { status: "pending" },
  };
}

export function assertAppendOnly(existing: SealedEntry[], next: SealedEntry): void {
  const expectedPrev = lastHash(existing);
  if (next.prevHash !== expectedPrev) {
    throw new SealError(
      "Entries are append-only. Corrections must be new sealed entries.",
      "APPEND_ONLY",
    );
  }
  if (existing.some((entry) => entry.payload.id === next.payload.id)) {
    throw new SealError("An entry with this id already exists.", "APPEND_ONLY");
  }
}

export function appendSealed(existing: SealedEntry[], next: SealedEntry): SealedEntry[] {
  assertAppendOnly(existing, next);
  return [...existing, next];
}

export function replaceEntry(): never {
  throw new SealError(
    "Entries cannot be edited in place. Add a correction that links to the original.",
    "APPEND_ONLY",
  );
}

export async function verifyTimestampProof(
  hash: string,
  proof: TimestampProof,
  sealedAt?: string,
): Promise<IntegrityIssue | null> {
  if (proof.status === "pending") {
    return {
      severity: "warning",
      message: "Independent timestamp is still pending",
    };
  }
  if (proof.status === "failed") {
    return {
      severity: "warning",
      message: proof.error ?? "Independent timestamp failed",
    };
  }
  if (!proof.proofBase64) {
    return {
      severity: "warning",
      message: "Timestamp is marked submitted but no proof is stored",
    };
  }
  const bytes = base64ToBytes(proof.proofBase64);
  if (proof.method === "rfc3161") {
    const info = parseRfc3161(bytes);
    if (!info.granted || info.imprintHex !== hash.toLowerCase()) {
      return {
        severity: "break",
        message: "Timestamp proof does not bind to this entry hash",
      };
    }
    const sealed = sealedAt ? new Date(sealedAt) : null;
    if (sealed && !rfc3161TimeNear(info.genTime, sealed)) {
      return {
        severity: "warning",
        message: "RFC 3161 generation time is not near the seal time",
      };
    }
    return null;
  }
  const ots = parseOtsProof(bytes);
  if (!ots || !otsConfirmsHash(bytes, hash)) {
    return {
      severity: "break",
      message: "Timestamp proof does not bind to this entry hash",
    };
  }
  if (otsBitcoinAttested(bytes) || proof.status === "confirmed") {
    if (proof.status === "confirmed" && !ots.bitcoin) {
      return {
        severity: "break",
        message: "Timestamp is marked confirmed but has no Bitcoin attestation",
      };
    }
    return null;
  }
  return {
    severity: "warning",
    message: "OpenTimestamps proof is submitted but not yet on Bitcoin",
  };
}

export async function verifyChain(
  entries: SealedEntry[],
  fileBytes?: Record<string, Uint8Array>,
): Promise<IntegrityReport> {
  const breaks: IntegrityIssue[] = [];
  const warnings: IntegrityIssue[] = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const expectedPrev = i === 0 ? null : entries[i - 1].hash;
    if (entry.prevHash !== expectedPrev) {
      breaks.push({
        severity: "break",
        entryId: entry.payload.id,
        message: `Hash chain break at index ${i}: previous hash does not match`,
      });
    }

    const recomputed = await computeEntryHash(
      hashMaterial({
        payload: entry.payload,
        attachments: entry.attachments,
        prevHash: entry.prevHash,
        attestation: entry.payload.attestation ?? null,
        sealedAt: entry.sealedAt,
      }),
    );
    if (recomputed !== entry.hash) {
      breaks.push({
        severity: "break",
        entryId: entry.payload.id,
        message: "Stored hash does not match recomputed canonical hash",
      });
    }

    if (fileBytes) {
      for (const attachment of entry.attachments) {
        const bytes = fileBytes[attachment.id];
        if (!bytes) {
          breaks.push({
            severity: "break",
            entryId: entry.payload.id,
            message: `Missing file bytes for ${attachment.name}`,
          });
          continue;
        }
        const actual = await sha256Hex(bytes);
        if (actual !== attachment.sha256) {
          breaks.push({
            severity: "break",
            entryId: entry.payload.id,
            message: `Attachment ${attachment.name} does not match its sealed hash`,
          });
        }
      }
    }

    const occurredAt = new Date(entry.payload.occurredAt);
    const sealedAt = new Date(entry.sealedAt);
    if (occurredAt.getTime() > sealedAt.getTime() + 60_000) {
      warnings.push({
        severity: "warning",
        entryId: entry.payload.id,
        message: "Event time is after the seal time",
      });
    }
    if (isBackdated(occurredAt, sealedAt) && !entry.payload.attestation) {
      breaks.push({
        severity: "break",
        entryId: entry.payload.id,
        message: "Backdated entry is missing a required attestation",
      });
    }
    if (entry.payload.attestation) {
      if (entry.payload.attestation.sealedAt !== entry.sealedAt) {
        breaks.push({
          severity: "break",
          entryId: entry.payload.id,
          message: "Attestation seal time does not match the entry seal time",
        });
      }
      const valid = attestationIsValid(
        entry.payload.attestation,
        occurredAt,
        sealedAt,
      );
      if (!valid) {
        warnings.push({
          severity: "warning",
          entryId: entry.payload.id,
          message: "Stored attestation fields are inconsistent",
        });
      }
    }

    const tsIssue = await verifyTimestampProof(entry.hash, entry.timestamp, entry.sealedAt);
    if (tsIssue) {
      const tagged = { ...tsIssue, entryId: entry.payload.id };
      if (tsIssue.severity === "break") {
        breaks.push(tagged);
      } else {
        warnings.push(tagged);
      }
    }
  }

  return {
    ok: breaks.length === 0,
    entryCount: entries.length,
    breaks,
    warnings,
    headHash: lastHash(entries),
  };
}

export function originalUnchanged(
  before: SealedEntry,
  afterList: SealedEntry[],
): boolean {
  const found = afterList.find((entry) => entry.payload.id === before.payload.id);
  if (!found) {
    return false;
  }
  return JSON.stringify(found) === JSON.stringify(before);
}
