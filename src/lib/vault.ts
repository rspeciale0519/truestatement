import { encryptBackup, decryptBackup, type VaultSnapshot } from "./backup";
import {
  deriveKey,
  KDF_ITERATIONS,
  makeVerifier,
  randomBytes,
  verifyPassphrase,
} from "./crypto";
import { bytesToBase64, base64ToBytes } from "./bytes";
import {
  clearFiles,
  loadChildren,
  loadDraft,
  loadEntries,
  loadFile,
  loadMeta,
  loadSettings,
  listFileIds,
  saveChildren,
  saveDraft,
  saveEntries,
  saveFile,
  saveMeta,
  saveSettings,
} from "./db";
import type { Child, Draft, SealedEntry, Settings, VaultMeta } from "./types";

export interface OpenVault {
  key: CryptoKey;
  meta: VaultMeta;
  entries: SealedEntry[];
  children: Child[];
  draft: Draft | null;
  settings: Settings;
}

export async function createVault(passphrase: string, displayName: string): Promise<OpenVault> {
  const salt = randomBytes(16);
  const key = await deriveKey(passphrase, salt, KDF_ITERATIONS);
  const verifier = await makeVerifier(key);
  const meta: VaultMeta = {
    vaultId: globalThis.crypto.randomUUID(),
    saltBase64: bytesToBase64(salt),
    iterations: KDF_ITERATIONS,
    verifierIvBase64: verifier.ivBase64,
    verifierCtBase64: verifier.ciphertextBase64,
    createdAt: new Date().toISOString(),
  };
  const settings: Settings = {
    displayName: displayName.trim(),
    syncEnabled: false,
    timestampPref: "opentimestamps",
    appearance: "system",
  };
  await saveMeta(meta);
  await saveEntries(key, []);
  await saveChildren(key, []);
  await saveDraft(key, null);
  await saveSettings(key, settings);
  return { key, meta, entries: [], children: [], draft: null, settings };
}

export async function unlockVault(passphrase: string): Promise<OpenVault> {
  const meta = await loadMeta();
  if (!meta) {
    throw new Error("No vault on this device");
  }
  const key = await deriveKey(passphrase, base64ToBytes(meta.saltBase64), meta.iterations);
  const ok = await verifyPassphrase(key, {
    ivBase64: meta.verifierIvBase64,
    ciphertextBase64: meta.verifierCtBase64,
  });
  if (!ok) {
    throw new Error("That passphrase does not unlock this vault");
  }
  const [entries, children, draft, settings] = await Promise.all([
    loadEntries(key),
    loadChildren(key),
    loadDraft(key),
    loadSettings(key),
  ]);
  return { key, meta, entries, children, draft, settings };
}

export async function snapshotOf(open: OpenVault): Promise<VaultSnapshot> {
  const ids = await listFileIds();
  const files: { id: string; bytesBase64: string }[] = [];
  for (const id of ids) {
    const bytes = await loadFile(open.key, id);
    if (bytes) {
      files.push({ id, bytesBase64: bytesToBase64(bytes) });
    }
  }
  return {
    version: 1,
    vaultId: open.meta.vaultId,
    entries: open.entries,
    children: open.children,
    settings: open.settings,
    files,
  };
}

export async function assertVaultPassphrase(open: OpenVault, passphrase: string): Promise<void> {
  if (passphrase.length < 8) {
    throw new Error("Enter your vault passphrase (at least 8 characters).");
  }
  const key = await deriveKey(passphrase, base64ToBytes(open.meta.saltBase64), open.meta.iterations);
  const ok = await verifyPassphrase(key, {
    ivBase64: open.meta.verifierIvBase64,
    ciphertextBase64: open.meta.verifierCtBase64,
  });
  if (!ok) {
    throw new Error("That passphrase does not unlock this vault");
  }
}

export async function exportEncryptedBackup(
  open: OpenVault,
  passphrase: string,
) {
  await assertVaultPassphrase(open, passphrase);
  return encryptBackup(passphrase, await snapshotOf(open), open.meta.iterations);
}

export async function importEncryptedBackup(
  passphrase: string,
  file: Parameters<typeof decryptBackup>[1],
) {
  return decryptBackup(passphrase, file);
}

export async function restoreSnapshot(
  key: CryptoKey,
  meta: VaultMeta,
  snapshot: VaultSnapshot,
): Promise<void> {
  await saveMeta({ ...meta, vaultId: snapshot.vaultId });
  await saveEntries(key, snapshot.entries);
  await saveChildren(key, snapshot.children);
  await saveSettings(key, snapshot.settings);
  await saveDraft(key, null);
  await clearFiles();
  for (const file of snapshot.files) {
    await saveFile(key, file.id, base64ToBytes(file.bytesBase64));
  }
}
