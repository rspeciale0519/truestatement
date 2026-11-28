import { recordAad } from "./aad";
import { base64ToBytes, bytesToBase64 } from "./bytes";
import {
  decryptBytes,
  deriveKey,
  encryptBytes,
  KDF_ITERATIONS,
  kdfIterationsInRange,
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

function backupAad(vaultId: string): Uint8Array {
  return recordAad(vaultId, "backup");
}

export async function encryptBackup(
  passphrase: string,
  snapshot: VaultSnapshot,
  iterations: number = KDF_ITERATIONS,
): Promise<BackupFile> {
  if (passphrase.length < 8) {
    throw new Error("A backup passphrase must be at least 8 characters.");
  }
  if (!kdfIterationsInRange(iterations)) {
    throw new Error("Backup key derivation is invalid.");
  }
  const salt = randomBytes(16);
  const key = await deriveKey(passphrase, salt, iterations);
  const blob = await encryptBytes(
    key,
    new TextEncoder().encode(JSON.stringify(snapshot)),
    backupAad(snapshot.vaultId),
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
    aad: true,
  };
}

export async function decryptBackup(
  passphrase: string,
  file: BackupFile,
): Promise<VaultSnapshot> {
  if (!kdfIterationsInRange(file.kdf.iterations)) {
    throw new Error("Backup key derivation is invalid.");
  }
  const salt = base64ToBytes(file.kdf.saltBase64);
  const key = await deriveKey(passphrase, salt, file.kdf.iterations);
  const blob = {
    ivBase64: file.ivBase64,
    ciphertextBase64: file.ciphertextBase64,
  };
  const extra = backupAad(file.vaultId);
  try {
    const bytes = await decryptBytes(key, blob, extra);
    return JSON.parse(new TextDecoder().decode(bytes)) as VaultSnapshot;
  } catch (error) {
    if (file.aad) {
      throw error;
    }
    const bytes = await decryptBytes(key, { ...blob, legacy: true });
    return JSON.parse(new TextDecoder().decode(bytes)) as VaultSnapshot;
  }
}
