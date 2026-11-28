import { describe, expect, it } from "vitest";
import {
  decryptBytes,
  decryptJson,
  deriveKey,
  encryptBytes,
  encryptJson,
  randomBytes,
  rebindAad,
  verifyPassphrase,
  makeVerifier,
} from "./crypto";
import { recordAad } from "./aad";
import { utf8Decode, utf8Encode } from "./bytes";

describe("encrypt/decrypt", () => {
  it("round-trips bytes and JSON", async () => {
    const key = await deriveKey("correct horse battery", randomBytes(16), 1000);
    const blob = await encryptBytes(key, utf8Encode("hello records"));
    expect(utf8Decode(await decryptBytes(key, blob))).toBe("hello records");
    const json = await encryptJson(key, { n: 3, ok: true });
    expect(await decryptJson<{ n: number; ok: boolean }>(key, json)).toEqual({ n: 3, ok: true });
  });

  it("fails with the wrong passphrase", async () => {
    const salt = randomBytes(16);
    const key = await deriveKey("alpha", salt, 1000);
    const other = await deriveKey("beta", salt, 1000);
    const blob = await encryptBytes(key, utf8Encode("secret"));
    await expect(decryptBytes(other, blob)).rejects.toThrow();
    const vaultId = "11111111-2222-4333-8444-555555555555";
    const verifier = await makeVerifier(key, vaultId);
    expect(await verifyPassphrase(key, verifier, vaultId)).toBe(true);
    expect(await verifyPassphrase(other, verifier, vaultId)).toBe(false);
  });

  it("binds AES-GCM to record AAD", async () => {
    const key = await deriveKey("correct horse battery", randomBytes(16), 1000);
    const vaultId = "11111111-2222-4333-8444-555555555555";
    const blob = await encryptBytes(key, utf8Encode("entry"), recordAad(vaultId, "e1"));
    await expect(decryptBytes(key, blob, recordAad(vaultId, "e1"))).resolves.toBeTruthy();
    await expect(decryptBytes(key, blob, recordAad(vaultId, "e2"))).rejects.toThrow();
  });

  it("decrypts without AAD only when the blob is flagged legacy, then rebinds", async () => {
    const key = await deriveKey("correct horse battery", randomBytes(16), 1000);
    const aad = recordAad("11111111-2222-4333-8444-555555555555", "e1");
    const legacy = await encryptBytes(key, utf8Encode("old"));
    await expect(decryptBytes(key, legacy, aad)).rejects.toThrow();
    const upgraded = await rebindAad(key, legacy, aad);
    expect(utf8Decode(upgraded.plaintext)).toBe("old");
    expect(upgraded.blob.legacy).toBeUndefined();
    await expect(decryptBytes(key, upgraded.blob, aad)).resolves.toBeTruthy();
  });
});
