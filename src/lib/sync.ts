import type { BackupFile } from "./types";

export interface SyncResult {
  ok: boolean;
  message: string;
}

export async function uploadSnapshot(backup: BackupFile): Promise<SyncResult> {
  const init = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "upload-url", vaultId: backup.vaultId }),
  });
  if (init.status === 501) {
    return { ok: false, message: "Online copy is not configured on this server." };
  }
  if (!init.ok) {
    return { ok: false, message: (await init.text()) || "Could not start sync." };
  }
  const { uploadUrl, token } = (await init.json()) as { uploadUrl: string; token?: string };
  const body = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
  });
  if (!put.ok) {
    return { ok: false, message: "Upload of the encrypted copy failed." };
  }
  const commit = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "commit",
      vaultId: backup.vaultId,
      chainHead: backup.vaultId,
      size: body.size,
    }),
  });
  if (!commit.ok) {
    return { ok: false, message: "Encrypted copy uploaded but metadata did not save." };
  }
  return { ok: true, message: "Encrypted copy saved." };
}

export async function downloadSnapshot(vaultId: string): Promise<BackupFile | null> {
  const response = await fetch(`/api/sync?vaultId=${encodeURIComponent(vaultId)}`);
  if (response.status === 404 || response.status === 501) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Could not download the encrypted copy.");
  }
  const data = (await response.json()) as { downloadUrl?: string; backup?: BackupFile };
  if (data.backup) {
    return data.backup;
  }
  if (!data.downloadUrl) {
    return null;
  }
  const file = await fetch(data.downloadUrl);
  return (await file.json()) as BackupFile;
}

