import { describe, expect, it } from "vitest";
import { encryptBackup, decryptBackup, type VaultSnapshot } from "./backup";
import { KDF_MIN_ITERATIONS } from "./crypto";

const snapshot: VaultSnapshot = {
  version: 1,
  vaultId: "11111111-2222-4333-8444-555555555555",
  entries: [],
  children: [],
  settings: {
    displayName: "Test",
    syncEnabled: false,
    timestampPref: "opentimestamps",
  },
  files: [],
};

describe("encrypted backup", () => {
  it("rejects an empty or short passphrase", async () => {
    await expect(encryptBackup("", snapshot, KDF_MIN_ITERATIONS)).rejects.toThrow(/at least 8/);
    await expect(encryptBackup("short", snapshot, KDF_MIN_ITERATIONS)).rejects.toThrow(/at least 8/);
  });

  it("rejects out-of-range KDF iterations", async () => {
    await expect(encryptBackup("passphrase-ok", snapshot, 12)).rejects.toThrow(/invalid/);
  });

  it("round-trips a backup", async () => {
    const file = await encryptBackup("passphrase-ok", snapshot, KDF_MIN_ITERATIONS);
    const opened = await decryptBackup("passphrase-ok", file);
    expect(opened.vaultId).toBe(snapshot.vaultId);
  });
});
