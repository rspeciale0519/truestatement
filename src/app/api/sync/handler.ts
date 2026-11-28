import { clientIp, rateLimitAllow } from "@/lib/rate-limit";
import {
  authorizeVaultToken,
  fetchTimeout,
  genericErrorResponse,
  MAX_SYNC_BYTES,
  objectUrlPath,
  parseVaultIdParam,
  readVaultToken,
  rotateVaultToken,
  TokenConflictError,
  TokenStoreError,
  type TokenStore,
  withinSizeCap,
} from "@/lib/sync-auth";
import { timingSafeEqual } from "@/lib/timing";

const BUCKET = "vault-backups";

export interface SyncConfig {
  url: string;
  key: string;
}

export function supabaseConfig(): SyncConfig | null {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return null;
  }
  return { url, key };
}

function restHeaders(key: string, extra?: Record<string, string>) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export function supabaseTokenStore(cfg: SyncConfig, fetchFn: typeof fetch = fetch): TokenStore {
  async function getHash(vaultId: string): Promise<string | null> {
    const response = await fetchFn(
      `${cfg.url}/rest/v1/vault_auth?vault_id=eq.${vaultId}&select=token_hash`,
      { headers: restHeaders(cfg.key), signal: fetchTimeout() },
    );
    if (response.status !== 200) {
      throw new TokenStoreError(`vault_auth read ${response.status}`);
    }
    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows)) {
      throw new TokenStoreError("vault_auth read shape");
    }
    if (rows.length === 0) {
      return null;
    }
    const hash = (rows[0] as { token_hash?: string })?.token_hash;
    return typeof hash === "string" ? hash : null;
  }

  return {
    getHash,
    async putHash(vaultId, tokenHash) {
      const response = await fetchFn(`${cfg.url}/rest/v1/vault_auth`, {
        method: "POST",
        headers: restHeaders(cfg.key, { Prefer: "return=minimal" }),
        body: JSON.stringify({ vault_id: vaultId, token_hash: tokenHash }),
        signal: fetchTimeout(),
      });
      if (response.status === 201) {
        return;
      }
      if (response.status === 409) {
        const existing = await getHash(vaultId);
        if (existing && timingSafeEqual(existing, tokenHash)) {
          return;
        }
        throw new TokenConflictError();
      }
      throw new TokenStoreError(`vault_auth write ${response.status}`);
    },
    async replaceHash(vaultId, tokenHash) {
      const response = await fetchFn(`${cfg.url}/rest/v1/vault_auth?vault_id=eq.${vaultId}`, {
        method: "PATCH",
        headers: restHeaders(cfg.key, { Prefer: "return=minimal" }),
        body: JSON.stringify({ token_hash: tokenHash }),
        signal: fetchTimeout(),
      });
      if (response.status !== 200 && response.status !== 204) {
        throw new TokenStoreError(`vault_auth rotate ${response.status}`);
      }
    },
  };
}

export async function handleSync(
  request: Request,
  deps: {
    cfg: SyncConfig | null;
    store?: TokenStore;
    fetchFn?: typeof fetch;
  } = { cfg: supabaseConfig() },
): Promise<Response> {
  const ip = clientIp(request);
  if (!rateLimitAllow(`sync:${ip}`)) {
    return genericErrorResponse(429);
  }
  const cfg = deps.cfg;
  if (!cfg) {
    return genericErrorResponse(501);
  }
  const fetchFn = deps.fetchFn ?? fetch;
  const store = deps.store ?? supabaseTokenStore(cfg, fetchFn);

  try {
    if (request.method === "GET") {
      return await handleGet(request, cfg, store, fetchFn);
    }
    if (request.method === "POST") {
      return await handlePost(request, cfg, store, fetchFn);
    }
    return genericErrorResponse(405);
  } catch {
    return genericErrorResponse(500);
  }
}

async function authorize(request: Request, vaultId: string, store: TokenStore) {
  const token = readVaultToken(request);
  return authorizeVaultToken(vaultId, token, store);
}

function signedUrlPayload(data: { signedURL?: string; signedUrl?: string }, cfg: SyncConfig): string | null {
  const signed = data.signedURL ?? data.signedUrl;
  if (!signed) {
    return null;
  }
  return signed.startsWith("http") ? signed : `${cfg.url}/storage/v1${signed}`;
}

async function handleGet(
  request: Request,
  cfg: SyncConfig,
  store: TokenStore,
  fetchFn: typeof fetch,
): Promise<Response> {
  const vaultId = parseVaultIdParam(new URL(request.url).searchParams.get("vaultId"));
  if (!vaultId) {
    return genericErrorResponse(400);
  }
  if ((await authorize(request, vaultId, store)) !== "ok") {
    return genericErrorResponse(401);
  }
  const path = objectUrlPath(vaultId);
  const sign = await fetchFn(`${cfg.url}/storage/v1/object/sign/${BUCKET}/${path}`, {
    method: "POST",
    headers: restHeaders(cfg.key),
    body: JSON.stringify({ expiresIn: 60 }),
    signal: fetchTimeout(),
  });
  if (sign.status === 404) {
    return genericErrorResponse(404);
  }
  if (!sign.ok) {
    return genericErrorResponse(502);
  }
  const data = (await sign.json()) as { signedURL?: string; signedUrl?: string };
  const downloadUrl = signedUrlPayload(data, cfg);
  if (!downloadUrl) {
    return genericErrorResponse(502);
  }
  return Response.json({ downloadUrl });
}

async function handlePost(
  request: Request,
  cfg: SyncConfig,
  store: TokenStore,
  fetchFn: typeof fetch,
): Promise<Response> {
  let body: { action?: string; vaultId?: string; size?: number; token?: string };
  try {
    body = (await request.json()) as { action?: string; vaultId?: string; size?: number; token?: string };
  } catch {
    return genericErrorResponse(400);
  }
  const vaultId = parseVaultIdParam(body.vaultId ?? null);
  if (!vaultId) {
    return genericErrorResponse(400);
  }

  if (body.action === "rotate-token") {
    const result = await rotateVaultToken(vaultId, readVaultToken(request), body.token ?? null, store);
    if (result !== "ok") {
      return genericErrorResponse(401);
    }
    return Response.json({ ok: true });
  }

  if ((await authorize(request, vaultId, store)) !== "ok") {
    return genericErrorResponse(401);
  }
  const path = objectUrlPath(vaultId);
  if (body.action === "upload-url") {
    if (!withinSizeCap(body.size ?? MAX_SYNC_BYTES + 1)) {
      return genericErrorResponse(413);
    }
    const sign = await fetchFn(`${cfg.url}/storage/v1/object/upload/sign/${BUCKET}/${path}`, {
      method: "POST",
      headers: restHeaders(cfg.key, { "x-upsert": "true" }),
      body: JSON.stringify({ expiresIn: 120 }),
      signal: fetchTimeout(),
    });
    if (!sign.ok) {
      return genericErrorResponse(502);
    }
    const data = (await sign.json()) as { url?: string; token?: string };
    if (!data.url) {
      return genericErrorResponse(502);
    }
    const uploadUrl = data.url.startsWith("http") ? data.url : `${cfg.url}/storage/v1${data.url}`;
    return Response.json({ uploadUrl, token: data.token });
  }
  if (body.action === "commit") {
    await fetchFn(`${cfg.url}/rest/v1/vault_snapshots`, {
      method: "POST",
      headers: restHeaders(cfg.key, { Prefer: "resolution=merge-duplicates" }),
      body: JSON.stringify({
        vault_id: vaultId,
        storage_path: path,
        updated_at: new Date().toISOString(),
      }),
      signal: fetchTimeout(),
    });
    return Response.json({ ok: true });
  }
  return genericErrorResponse(400);
}
