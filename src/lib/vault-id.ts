/** Canonical UUID (8-4-4-4-12 lowercase hex). Rejects path segments and fragments. */
export const VAULT_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isVaultId(value: string | null | undefined): value is string {
  return typeof value === "string" && VAULT_ID_RE.test(value);
}

export function assertVaultId(value: string | null | undefined): string {
  if (!isVaultId(value)) {
    throw new Error("invalid-vault");
  }
  return value;
}

/** Object key inside the backups bucket. Call only with a validated UUID. */
export function backupObjectPath(vaultId: string): string {
  return `${assertVaultId(vaultId)}.json`;
}
