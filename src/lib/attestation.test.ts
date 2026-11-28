import { describe, expect, it } from "vitest";
import {
  BACKDATE_GRACE_MS,
  attestationIsValid,
  buildAttestation,
  isBackdated,
  requiresAttestation,
} from "./attestation";
import { SealError, appendSealed, sealEntry, verifyChain } from "./chain";
import type { EntryPayload } from "./types";

function payload(partial: Partial<EntryPayload> = {}): Omit<EntryPayload, "attestation"> {
  return {
    id: partial.id ?? "entry-1",
    body: partial.body ?? "School pickup was late.",
    category: partial.category ?? "pickup_dropoff",
    childIds: partial.childIds ?? [],
    people: partial.people ?? [],
    occurredAt: partial.occurredAt ?? new Date().toISOString(),
    incident: partial.incident ?? false,
    isImport: partial.isImport ?? false,
    attachmentIds: partial.attachmentIds ?? [],
    correctsId: partial.correctsId,
    place: partial.place,
    importSource: partial.importSource,
  };
}

describe("backdated attestation", () => {
  it("does not require attestation inside the grace window", () => {
    const sealedAt = new Date("2026-03-12T18:00:00.000Z");
    const occurredAt = new Date(sealedAt.getTime() - BACKDATE_GRACE_MS + 1000);
    expect(isBackdated(occurredAt, sealedAt)).toBe(false);
    expect(requiresAttestation({ occurredAt, sealedAt })).toBe(false);
  });

  it("rejects sealing a backdated entry without attestation", async () => {
    const sealedAt = new Date("2026-03-12T18:00:00.000Z");
    const occurredAt = new Date("2026-03-12T12:00:00.000Z");
    await expect(
      sealEntry({
        payload: payload({ occurredAt: occurredAt.toISOString() }),
        attachments: [],
        prevHash: null,
        sealedAt,
      }),
    ).rejects.toMatchObject({ code: "ATTESTATION_REQUIRED" } satisfies Partial<SealError>);
  });

  it("covers attestation fields in the hash and detects tampering", async () => {
    const sealedAt = new Date("2026-03-12T18:00:00.000Z");
    const occurredAt = new Date("2026-03-12T12:00:00.000Z");
    const attestation = buildAttestation({
      signerName: "R.S.",
      occurredAt,
      sealedAt,
    });
    expect(attestationIsValid(attestation, occurredAt, sealedAt)).toBe(true);
    const sealed = await sealEntry({
      payload: payload({ occurredAt: occurredAt.toISOString() }),
      attachments: [],
      prevHash: null,
      sealedAt,
      attestation,
    });
    expect(sealed.payload.attestation?.signerName).toBe("R.S.");
    expect(sealed.payload.attestation?.statement).toContain("2026-03-12 12:00 UTC");
    const ok = await verifyChain([sealed]);
    expect(ok.ok).toBe(true);

    const tampered = {
      ...sealed,
      payload: {
        ...sealed.payload,
        attestation: { ...sealed.payload.attestation!, signerName: "Other" },
      },
    };
    const report = await verifyChain([tampered]);
    expect(report.ok).toBe(false);
    expect(report.breaks.some((issue) => issue.message.includes("recomputed"))).toBe(true);
  });

  it("requires a new attestation when a correction changes the event time", () => {
    const sealedAt = new Date("2026-03-12T18:00:00.000Z");
    const originalOccurredAt = new Date("2026-03-12T17:50:00.000Z");
    const occurredAt = new Date("2026-03-12T16:00:00.000Z");
    expect(
      requiresAttestation({
        occurredAt,
        sealedAt,
        correctsId: "original",
        originalOccurredAt,
      }),
    ).toBe(true);
  });
});

describe("append-only", () => {
  it("keeps the original entry when a correction is appended", async () => {
    const now = new Date();
    const original = await sealEntry({
      payload: payload({ id: "orig", body: "Original note" }),
      attachments: [],
      prevHash: null,
      sealedAt: now,
    });
    const snapshot = structuredClone(original);
    const correction = await sealEntry({
      payload: payload({
        id: "corr",
        body: "Corrected note",
        correctsId: "orig",
        occurredAt: now.toISOString(),
      }),
      attachments: [],
      prevHash: original.hash,
      sealedAt: now,
    });
    const chain = appendSealed([original], correction);
    expect(chain[0]).toEqual(snapshot);
    expect(chain[1].payload.correctsId).toBe("orig");
    expect(() => appendSealed(chain, original)).toThrow(/append-only/i);
  });
});
