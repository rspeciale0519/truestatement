import type { Attestation } from "./types";

export const BACKDATE_GRACE_MS = 15 * 60 * 1000;

export function isBackdated(
  occurredAt: Date,
  sealedAt: Date,
  graceMs: number = BACKDATE_GRACE_MS,
): boolean {
  return sealedAt.getTime() - occurredAt.getTime() > graceMs;
}

export function formatUtcStamp(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date");
  }
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm} UTC`;
}

export function buildAttestationStatement(occurredAt: Date, sealedAt: Date): string {
  return `I attest that this event happened on ${formatUtcStamp(occurredAt)} as I have described, and that I am recording it after the fact on ${formatUtcStamp(sealedAt)}.`;
}

export function requiresAttestation(opts: {
  occurredAt: Date;
  sealedAt: Date;
  correctsId?: string;
  originalOccurredAt?: Date;
}): boolean {
  if (isBackdated(opts.occurredAt, opts.sealedAt)) {
    return true;
  }
  if (
    opts.correctsId &&
    opts.originalOccurredAt &&
    opts.originalOccurredAt.getTime() !== opts.occurredAt.getTime()
  ) {
    return true;
  }
  return false;
}

export function buildAttestation(opts: {
  signerName: string;
  occurredAt: Date;
  sealedAt: Date;
}): Attestation {
  const signerName = opts.signerName.trim();
  if (signerName.length < 2) {
    throw new Error("Type your full name or initials to sign");
  }
  return {
    statement: buildAttestationStatement(opts.occurredAt, opts.sealedAt),
    signerName,
    occurredAt: opts.occurredAt.toISOString(),
    sealedAt: opts.sealedAt.toISOString(),
    gapMs: opts.sealedAt.getTime() - opts.occurredAt.getTime(),
  };
}

export function attestationIsValid(
  attestation: Attestation | undefined,
  occurredAt: Date,
  sealedAt: Date,
): boolean {
  if (!attestation) {
    return false;
  }
  if (attestation.signerName.trim().length < 2) {
    return false;
  }
  const expected = buildAttestation( {
    signerName: attestation.signerName,
    occurredAt,
    sealedAt,
  });
  return (
    attestation.statement === expected.statement &&
    attestation.signerName.trim() === expected.signerName &&
    attestation.occurredAt === expected.occurredAt &&
    attestation.sealedAt === expected.sealedAt &&
    attestation.gapMs === expected.gapMs
  );
}
