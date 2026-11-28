import { sha256Hex } from "./hash";
import { timingSafeEqual } from "./timing";
import { assertVaultId, backupObjectPath, isVaultId } from "./vault-id";
import { utf8Encode } from "./bytes";

export const MAX_SYNC_BYTES = 32 * 1024 * 1024;
export const SYNC_TOKEN_HEADER = "x-vault-token";

export class TokenStoreError extends Error {
  constructor(message = "token-store") {
    super(message);
    this.name = "TokenStoreError";
  }
}

export class TokenConflictError extends Error {
  constructor() {
    super("token-conflict");
    this.name = "TokenConflictError";
  }
}

export interface TokenStore {
  getHash(vaultId: string): Promise<string | null>;
  putHash(vaultId: string, tokenHash: string): Promise<void>;
  replaceHash(vaultId: string, tokenHash: string): Promise<void>;
}

export function memoryTokenStore(seed?: Map<string, string>): TokenStore {
  const map = seed ?? new Map<string, string>();
  return {
    async getHash(vaultId) {
      return map.get(vaultId) ?? null;
    },
    async putHash(vaultId, tokenHash) {
      if (map.has(vaultId) && map.get(vaultId) !== tokenHash) {
        throw new TokenConflictError();
      }
      map.set(vaultId, tokenHash);
    },
    async replaceHash(vaultId, tokenHash) {
      map.set(vaultId, tokenHash);
    },
  };
}

export async function hashSyncToken(token: string): Promise<string> {
  return sha256Hex(utf8Encode(token));
}

export function readVaultToken(request: Request): string | null {
  const dedicated = request.headers.get(SYNC_TOKEN_HEADER)?.trim();
  if (dedicated) {
    return dedicated;
  }
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim() || null;
  }
  return null;
}

export function parseVaultIdParam(value: string | null | undefined): string | null {
  if (!isVaultId(value)) {
    return null;
  }
  return value;
}

export function objectUrlPath(vaultId: string): string {
  return backupObjectPath(vaultId);
}

export async function authorizeVaultToken(
  vaultId: string,
  token: string | null,
  store: TokenStore,
): Promise<"ok" | "unauthorized"> {
  assertVaultId(vaultId);
  if (!token || token.length < 32) {
    return "unauthorized";
  }
  const presented = await hashSyncToken(token);
  const stored = await store.getHash(vaultId);
  if (!stored) {
    try {
      await store.putHash(vaultId, presented);
      return "ok";
    } catch (error) {
      if (error instanceof TokenConflictError) {
        return "unauthorized";
      }
      throw error;
    }
  }
  return timingSafeEqual(stored, presented) ? "ok" : "unauthorized";
}

/** Replace the stored hash. Requires the current token; never first-writes. */
export async function rotateVaultToken(
  vaultId: string,
  previous: string | null,
  next: string | null,
  store: TokenStore,
): Promise<"ok" | "unauthorized"> {
  assertVaultId(vaultId);
  if (!previous || previous.length < 32 || !next || next.length < 32) {
    return "unauthorized";
  }
  const stored = await store.getHash(vaultId);
  if (!stored) {
    return "unauthorized";
  }
  const previousHash = await hashSyncToken(previous);
  if (!timingSafeEqual(stored, previousHash)) {
    return "unauthorized";
  }
  await store.replaceHash(vaultId, await hashSyncToken(next));
  return "ok";
}

export function withinSizeCap(size: unknown): boolean {
  return typeof size === "number" && Number.isFinite(size) && size >= 0 && size <= MAX_SYNC_BYTES;
}

export function genericErrorResponse(status = 400): Response {
  return new Response("Request failed", { status });
}

export function fetchTimeout(ms = 10_000): AbortSignal {
  return AbortSignal.timeout(ms);
}
