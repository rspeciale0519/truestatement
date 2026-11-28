import { encryptBackup, decryptBackup, type VaultSnapshot } from "./backup";
import {
  deriveVaultSecrets,
  KDF_ITERATIONS,
  kdfIterationsInRange,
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
import { RestoreError, type RestoreMode, inspectBackup, assertRestoreAllowed } from "./restore";
import type { BackupFile, Child, Draft, SealedEntry, Settings, VaultMeta } from "./types";

export interface OpenVault {
  key: CryptoKey;
  syncToken: string;
  meta: VaultMeta;
  entries: SealedEntry[];
  children: Child[];
  draft: Draft | null;
  settings: Settings;
}

async function persistOpen(open: OpenVault): Promise<void> {
  const { key, meta } = open;
  await saveMeta(meta);
  await saveEntries(key, meta.vaultId, open.entries);
  await saveChildren(key, meta.vaultId, open.children);
  await saveDraft(key, meta.vaultId, open.draft);
  await saveSettings(key, meta.vaultId, open.settings);
}

export async function createVault(passphrase: string, displayName: string): Promise<OpenVault> {
  const salt = randomBytes(16);
  const { key, syncToken } = await deriveVaultSecrets(passphrase, salt, KDF_ITERATIONS);
  const vaultId = globalThis.crypto.randomUUID();
  const verifier = await makeVerifier(key, vaultId);
  const meta: VaultMeta = {
    vaultId,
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
  const open: OpenVault = { key, syncToken, meta, entries: [], children: [], draft: null, settings };
  await persistOpen(open);
  return open;
}

async function migrateKdf(open: OpenVault, passphrase: string): Promise<OpenVault> {
  if (open.meta.iterations === KDF_ITERATIONS) {
    return open;
  }
  const salt = randomBytes(16);
  const { key, syncToken } = await deriveVaultSecrets(passphrase, salt, KDF_ITERATIONS);
  const verifier = await makeVerifier(key, open.meta.vaultId);
  const ids = await listFileIds();
  const files: { id: string; bytes: Uint8Array }[] = [];
  for (const id of ids) {
    const bytes = await loadFile(open.key, open.meta.vaultId, id);
    if (bytes) {
      files.push({ id, bytes });
    }
  }
  const next: OpenVault = {
    ...open,
    key,
    syncToken,
    meta: {
      ...open.meta,
      saltBase64: bytesToBase64(salt),
      iterations: KDF_ITERATIONS,
      verifierIvBase64: verifier.ivBase64,
      verifierCtBase64: verifier.ciphertextBase64,
    },
  };
  await persistOpen(next);
  await clearFiles();
  for (const file of files) {
    await saveFile(next.key, next.meta.vaultId, file.id, file.bytes);
  }
  return next;
}

export async function unlockVault(passphrase: string): Promise<OpenVault> {
  const meta = await loadMeta();
  if (!meta) {
    throw new Error("No vault on this device");
  }
  if (!kdfIterationsInRange(meta.iterations) && meta.iterations !== 210_000) {
    throw new Error("Vault key derivation is invalid.");
  }
  const { key, syncToken } = await deriveVaultSecrets(
    passphrase,
    base64ToBytes(meta.saltBase64),
    meta.iterations,
  );
  const ok = await verifyPassphrase(key, {
    ivBase64: meta.verifierIvBase64,
    ciphertextBase64: meta.verifierCtBase64,
  }, meta.vaultId);
  if (!ok) {
    throw new Error("That passphrase does not unlock this vault");
  }
  const [entries, children, draft, settings] = await Promise.all([
    loadEntries(key, meta.vaultId),
    loadChildren(key, meta.vaultId),
    loadDraft(key, meta.vaultId),
    loadSettings(key, meta.vaultId),
  ]);
  const open: OpenVault = { key, syncToken, meta, entries, children, draft, settings };
  return migrateKdf(open, passphrase);
}

export async function snapshotOf(open: OpenVault): Promise<VaultSnapshot> {
  const ids = await listFileIds();
  const files: { id: string; bytesBase64: string }[] = [];
  for (const id of ids) {
    const bytes = await loadFile(open.key, open.meta.vaultId, id);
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
  const { key } = await deriveVaultSecrets(
    passphrase,
    base64ToBytes(open.meta.saltBase64),
    open.meta.iterations,
  );
  const ok = await verifyPassphrase(key, {
    ivBase64: open.meta.verifierIvBase64,
    ciphertextBase64: open.meta.verifierCtBase64,
  }, open.meta.vaultId);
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
  await saveEntries(key, snapshot.vaultId, snapshot.entries);
  await saveChildren(key, snapshot.vaultId, snapshot.children);
  await saveSettings(key, snapshot.vaultId, snapshot.settings);
  await saveDraft(key, snapshot.vaultId, null);
  await clearFiles();
  for (const file of snapshot.files) {
    await saveFile(key, snapshot.vaultId, file.id, base64ToBytes(file.bytesBase64));
  }
}

export async function restoreFromBackup(
  open: OpenVault,
  passphrase: string,
  file: BackupFile,
  mode: RestoreMode = "apply",
): Promise<OpenVault> {
  await assertVaultPassphrase(open, passphrase);
  const { snapshot, needsReplace } = await inspectBackup(passphrase, file, open.entries);
  assertRestoreAllowed(needsReplace, mode);
  let meta = open.meta;
  if (snapshot.vaultId !== open.meta.vaultId) {
    const verifier = await makeVerifier(open.key, snapshot.vaultId);
    meta = {
      ...open.meta,
      vaultId: snapshot.vaultId,
      verifierIvBase64: verifier.ivBase64,
      verifierCtBase64: verifier.ciphertextBase64,
    };
  }
  await restoreSnapshot(open.key, meta, snapshot);
  return unlockVault(passphrase);
}

export { RestoreError };
export type { RestoreMode };
