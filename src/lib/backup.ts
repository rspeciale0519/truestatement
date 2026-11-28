import { base64ToBytes, bytesToBase64 } from "./bytes";
import {
  decryptBytes,
  deriveKey,
  encryptBytes,
  KDF_ITERATIONS,
  randomBytes,
} from "./crypto";
import type { BackupFile, Child, SealedEntry, Settings } from "./types";

export interface VaultSnapshot {
  version: 1;
  vaultId: string;
  entries: SealedEntry[];
  children: Child[];
  settings: Settings;
  files: { id: string; bytesBase64: string }[];
}

export async function encryptBackup(
  passphrase: string,
  snapshot: VaultSnapshot,
  iterations: number = KDF_ITERATIONS,
): Promise<BackupFile> {
  if (passphrase.length < 8) {
    throw new Error("A backup passphrase must be at least 8 characters.");
  }
  const salt = randomBytes(16);
  const key = await deriveKey(passphrase, salt, iterations);
  const blob = await encryptBytes(
    key,
    new TextEncoder().encode(JSON.stringify(snapshot)),
  );
  return {
    version: 1,
    vaultId: snapshot.vaultId,
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations,
      saltBase64: bytesToBase64(salt),
    },
    ivBase64: blob.ivBase64,
    ciphertextBase64: blob.ciphertextBase64,
  };
}

export async function decryptBackup(
  passphrase: string,
  file: BackupFile,
): Promise<VaultSnapshot> {
  const salt = base64ToBytes(file.kdf.saltBase64);
  const key = await deriveKey(passphrase, salt, file.kdf.iterations);
  const bytes = await decryptBytes(key, {
    ivBase64: file.ivBase64,
    ciphertextBase64: file.ciphertextBase64,
  });
  return JSON.parse(new TextDecoder().decode(bytes)) as VaultSnapshot;
}
