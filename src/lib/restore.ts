import { decryptBackup, type VaultSnapshot } from "./backup";
import { verifyChain } from "./chain";
import { kdfIterationsInRange } from "./crypto";
import { currentIsPrefixOf, validateSnapshot } from "./snapshot";
import type { BackupFile, SealedEntry } from "./types";

export type RestoreMode = "apply" | "replace";

export class RestoreError extends Error {
  constructor(
    message: string,
    readonly code: "PASSPHRASE" | "INVALID" | "NEEDS_REPLACE" | "CHAIN",
  ) {
    super(message);
    this.name = "RestoreError";
  }
}

export function assertBackupKdf(file: BackupFile): void {
  if (!file?.kdf || file.kdf.name !== "PBKDF2" || file.kdf.hash !== "SHA-256") {
    throw new RestoreError("Backup key derivation is invalid.", "INVALID");
  }
  if (!kdfIterationsInRange(file.kdf.iterations)) {
    throw new RestoreError("Backup key derivation is invalid.", "INVALID");
  }
}

export async function inspectBackup(
  passphrase: string,
  file: BackupFile,
  current: SealedEntry[],
): Promise<{ snapshot: VaultSnapshot; needsReplace: boolean }> {
  assertBackupKdf(file);
  let raw: VaultSnapshot;
  try {
    raw = await decryptBackup(passphrase, file);
  } catch {
    throw new RestoreError("Could not open this backup with that passphrase.", "PASSPHRASE");
  }
  let snapshot: VaultSnapshot;
  try {
    snapshot = validateSnapshot(raw);
  } catch {
    throw new RestoreError("Backup is not a vault snapshot.", "INVALID");
  }
  const report = await verifyChain(snapshot.entries);
  if (!report.ok) {
    throw new RestoreError("The backup chain does not verify.", "CHAIN");
  }
  const needsReplace = !currentIsPrefixOf(current, snapshot.entries);
  return { snapshot, needsReplace };
}

export function assertRestoreAllowed(needsReplace: boolean, mode: RestoreMode): void {
  if (needsReplace && mode !== "replace") {
    throw new RestoreError(
      "This backup is not a continuation of the current record. Confirm replace to overwrite it.",
      "NEEDS_REPLACE",
    );
  }
}
