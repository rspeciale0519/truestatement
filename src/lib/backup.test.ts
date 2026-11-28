import { describe, expect, it } from "vitest";
import { encryptBackup, type VaultSnapshot } from "./backup";

const snapshot: VaultSnapshot = {
  version: 1,
  vaultId: "vault-1",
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
    await expect(encryptBackup("", snapshot, 1000)).rejects.toThrow(/at least 8/);
    await expect(encryptBackup("short", snapshot, 1000)).rejects.toThrow(/at least 8/);
  });
});
