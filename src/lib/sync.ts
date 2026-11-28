import type { BackupFile } from "./types";

export interface SyncResult {
  ok: boolean;
  message: string;
}

function authHeaders(syncToken: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${syncToken}`,
  };
}

export async function uploadSnapshot(backup: BackupFile, syncToken: string): Promise<SyncResult> {
  const body = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const init = await fetch("/api/sync", {
    method: "POST",
    headers: authHeaders(syncToken),
    body: JSON.stringify({ action: "upload-url", vaultId: backup.vaultId, size: body.size }),
  });
  if (init.status === 501) {
    return { ok: false, message: "Online copy is not configured on this server." };
  }
  if (!init.ok) {
    return { ok: false, message: "Could not start sync." };
  }
  const { uploadUrl, token } = (await init.json()) as { uploadUrl: string; token?: string };
  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
  });
  if (!put.ok) {
    return { ok: false, message: "Could not start sync." };
  }
  const commit = await fetch("/api/sync", {
    method: "POST",
    headers: authHeaders(syncToken),
    body: JSON.stringify({
      action: "commit",
      vaultId: backup.vaultId,
      size: body.size,
    }),
  });
  if (!commit.ok) {
    return { ok: false, message: "Could not start sync." };
  }
  return { ok: true, message: "Encrypted copy saved." };
}

export async function rotateSyncToken(
  vaultId: string,
  previousToken: string,
  nextToken: string,
): Promise<boolean> {
  const response = await fetch("/api/sync", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${previousToken}`,
    },
    body: JSON.stringify({ action: "rotate-token", vaultId, token: nextToken }),
  });
  if (response.status === 501) {
    return true;
  }
  return response.ok;
}

export async function downloadSnapshot(vaultId: string, syncToken: string): Promise<BackupFile | null> {
  const response = await fetch(`/api/sync?vaultId=${encodeURIComponent(vaultId)}`, {
    headers: { Authorization: `Bearer ${syncToken}` },
  });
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
