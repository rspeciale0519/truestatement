import { describe, expect, it } from "vitest";
import { encryptBackup, type VaultSnapshot } from "./backup";
import { sealEntry } from "./chain";
import { KDF_MIN_ITERATIONS } from "./crypto";
import { RestoreError, assertRestoreAllowed, inspectBackup } from "./restore";
import { currentIsPrefixOf, validateSnapshot } from "./snapshot";
import type { BackupFile, EntryPayload } from "./types";

const VAULT = "11111111-2222-4333-8444-555555555555";

function payload(partial: Partial<EntryPayload> = {}): Omit<EntryPayload, "attestation"> {
  return {
    id: partial.id ?? "e1",
    body: partial.body ?? "Note",
    category: partial.category ?? "other",
    childIds: [],
    people: [],
    occurredAt: partial.occurredAt ?? new Date("2026-03-12T18:00:00.000Z").toISOString(),
    incident: false,
    isImport: false,
    attachmentIds: [],
  };
}

function snapshotOf(entries: VaultSnapshot["entries"]): VaultSnapshot {
  return {
    version: 1,
    vaultId: VAULT,
    entries,
    children: [],
    settings: { displayName: "Rob", syncEnabled: false, timestampPref: "opentimestamps" },
    files: [],
  };
}

describe("restore snapshot guards", () => {
  it("rejects a backup whose KDF iterations are out of range", async () => {
    const file = {
      version: 1 as const,
      vaultId: VAULT,
      kdf: { name: "PBKDF2" as const, hash: "SHA-256" as const, iterations: 12, saltBase64: "AA==" },
      ivBase64: "AA==",
      ciphertextBase64: "AA==",
    } satisfies BackupFile;
    await expect(inspectBackup("passphrase-ok", file, [])).rejects.toMatchObject({
      code: "INVALID",
    } satisfies Partial<RestoreError>);
  });

  it("rejects a diverging chain unless replace is confirmed", async () => {
    const first = await sealEntry({
      payload: payload({ id: "a", body: "First" }),
      attachments: [],
      prevHash: null,
      sealedAt: new Date("2026-03-12T18:00:00.000Z"),
    });
    const second = await sealEntry({
      payload: payload({ id: "b", body: "Second" }),
      attachments: [],
      prevHash: first.hash,
      sealedAt: new Date("2026-03-12T18:05:00.000Z"),
    });
    const other = await sealEntry({
      payload: payload({ id: "z", body: "Other history" }),
      attachments: [],
      prevHash: null,
      sealedAt: new Date("2026-03-12T18:00:00.000Z"),
    });
    expect(currentIsPrefixOf([first], [first, second])).toBe(true);
    expect(currentIsPrefixOf([first, second], [first])).toBe(false);
    expect(currentIsPrefixOf([first], [other])).toBe(false);
    expect(() => assertRestoreAllowed(true, "apply")).toThrow(RestoreError);
    expect(() => assertRestoreAllowed(true, "replace")).not.toThrow();

    const backup = await encryptBackup("passphrase-ok", snapshotOf([other]), KDF_MIN_ITERATIONS);
    const inspected = await inspectBackup("passphrase-ok", backup, [first]);
    expect(inspected.needsReplace).toBe(true);
  });

  it("does not treat a wrong passphrase as an empty new vault", async () => {
    const sealed = await sealEntry({
      payload: payload({ id: "keep" }),
      attachments: [],
      prevHash: null,
      sealedAt: new Date("2026-03-12T18:00:00.000Z"),
    });
    const backup = await encryptBackup("passphrase-ok", snapshotOf([sealed]), KDF_MIN_ITERATIONS);
    await expect(inspectBackup("wrong-passphrase", backup, [sealed])).rejects.toMatchObject({
      code: "PASSPHRASE",
    } satisfies Partial<RestoreError>);
  });

  it("validates snapshot schema", () => {
    expect(() => validateSnapshot({ version: 1, vaultId: "nope" })).toThrow(/invalid/i);
    const sealedLike = {
      payload: {
        id: "e",
        body: "x",
        category: "other" as const,
        childIds: [],
        people: [],
        occurredAt: "2026-03-12T18:00:00.000Z",
        incident: false,
        isImport: false,
        attachmentIds: [],
      },
      attachments: [],
      prevHash: null,
      hash: "a".repeat(64),
      sealedAt: "2026-03-12T18:00:00.000Z",
      timestamp: { status: "pending" as const },
    };
    const ok = validateSnapshot(snapshotOf([sealedLike]));
    expect(ok.vaultId).toBe(VAULT);
  });
});
