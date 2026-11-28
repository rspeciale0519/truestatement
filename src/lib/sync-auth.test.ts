import { describe, expect, it, beforeEach } from "vitest";
import { handleSync, type SyncConfig } from "@/app/api/sync/handler";
import { resetRateLimits, RATE_LIMIT_MAX } from "./rate-limit";
import {
  authorizeVaultToken,
  hashSyncToken,
  memoryTokenStore,
  objectUrlPath,
  parseVaultIdParam,
  withinSizeCap,
  MAX_SYNC_BYTES,
} from "./sync-auth";
import { backupObjectPath, isVaultId } from "./vault-id";

const VAULT = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
const TOKEN = "a".repeat(64);
const OTHER = "b".repeat(64);
const CFG: SyncConfig = { url: "https://example.supabase.co", key: "service-role" };

function request(
  url: string,
  init: RequestInit & { token?: string; vaultHeader?: boolean } = {},
): Request {
  const headers = new Headers(init.headers);
  if (init.token) {
    headers.set("authorization", `Bearer ${init.token}`);
  }
  return new Request(url, { ...init, headers });
}

describe("vault id and object path", () => {
  it("accepts only a UUID and builds the path from that id", () => {
    expect(isVaultId(VAULT)).toBe(true);
    expect(parseVaultIdParam(VAULT)).toBe(VAULT);
    expect(objectUrlPath(VAULT)).toBe(`${VAULT}.json`);
    expect(backupObjectPath(VAULT)).toBe(`${VAULT}.json`);
  });

  it("rejects path traversal and fragments in vaultId", () => {
    const attacks = [
      "../other-bucket/x#",
      "../other-bucket/x",
      "foo/bar",
      `${VAULT}/../secrets`,
      "not-a-uuid",
      "A1B2C3D4-E5F6-7890-ABCD-EF1234567890",
      null,
      "",
    ];
    for (const value of attacks) {
      expect(isVaultId(value)).toBe(false);
      expect(parseVaultIdParam(value)).toBeNull();
      expect(() => objectUrlPath(String(value))).toThrow(/invalid-vault/);
    }
  });
});

describe("per-vault sync token", () => {
  it("stores only a hash on first use and then requires a match", async () => {
    const store = memoryTokenStore();
    expect(await authorizeVaultToken(VAULT, TOKEN, store)).toBe("ok");
    expect(await store.getHash(VAULT)).toBe(await hashSyncToken(TOKEN));
    expect(await authorizeVaultToken(VAULT, TOKEN, store)).toBe("ok");
    expect(await authorizeVaultToken(VAULT, OTHER, store)).toBe("unauthorized");
    expect(await authorizeVaultToken(VAULT, null, store)).toBe("unauthorized");
  });
});

describe("size cap", () => {
  it("rejects oversized objects", () => {
    expect(withinSizeCap(0)).toBe(true);
    expect(withinSizeCap(MAX_SYNC_BYTES)).toBe(true);
    expect(withinSizeCap(MAX_SYNC_BYTES + 1)).toBe(false);
    expect(withinSizeCap(-1)).toBe(false);
  });
});

describe("/api/sync handler", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("does not put an unvalidated vaultId into the storage URL", async () => {
    const calls: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      calls.push(String(input));
      return new Response("{}", { status: 200 });
    };
    const store = memoryTokenStore();
    const res = await handleSync(
      request("http://local/api/sync?vaultId=../other-bucket/x%23", { token: TOKEN }),
      { cfg: CFG, store, fetchFn },
    );
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("Request failed");
    expect(calls.some((url) => url.includes("other-bucket") || url.includes(".."))).toBe(false);
  });

  it("requires a matching token on every call after the first", async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(JSON.stringify({ signedURL: "/object/sign/ok" }), { status: 200 });
    const store = memoryTokenStore();
    const first = await handleSync(
      request(`http://local/api/sync?vaultId=${VAULT}`, { token: TOKEN }),
      { cfg: CFG, store, fetchFn },
    );
    expect(first.status).toBe(200);
    const missing = await handleSync(request(`http://local/api/sync?vaultId=${VAULT}`), {
      cfg: CFG,
      store,
      fetchFn,
    });
    expect(missing.status).toBe(401);
    const wrong = await handleSync(
      request(`http://local/api/sync?vaultId=${VAULT}`, { token: OTHER }),
      { cfg: CFG, store, fetchFn },
    );
    expect(wrong.status).toBe(401);
    expect(await wrong.text()).toBe("Request failed");
  });

  it("echoes a generic error instead of upstream text", async () => {
    const fetchFn: typeof fetch = async () => new Response("bucket secrets leaked", { status: 500 });
    const store = memoryTokenStore();
    const res = await handleSync(
      request("http://local/api/sync", {
        method: "POST",
        token: TOKEN,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "upload-url", vaultId: VAULT, size: 12 }),
      }),
      { cfg: CFG, store, fetchFn },
    );
    expect(res.status).toBe(502);
    expect(await res.text()).toBe("Request failed");
  });

  it("caps upload size", async () => {
    const fetchFn: typeof fetch = async () => new Response("{}", { status: 200 });
    const store = memoryTokenStore();
    const res = await handleSync(
      request("http://local/api/sync", {
        method: "POST",
        token: TOKEN,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "upload-url",
          vaultId: VAULT,
          size: MAX_SYNC_BYTES + 10,
        }),
      }),
      { cfg: CFG, store, fetchFn },
    );
    expect(res.status).toBe(413);
  });

  it("rate-limits by IP", async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(JSON.stringify({ signedURL: "/object/sign/ok" }), { status: 200 });
    const store = memoryTokenStore();
    let last = new Response();
    for (let i = 0; i < RATE_LIMIT_MAX + 1; i += 1) {
      last = await handleSync(
        request(`http://local/api/sync?vaultId=${VAULT}`, {
          token: TOKEN,
          headers: { "x-forwarded-for": "203.0.113.9" },
        }),
        { cfg: CFG, store, fetchFn },
      );
    }
    expect(last.status).toBe(429);
  });
});

function vaultAuthFetch(opts: {
  getStatus?: number | number[];
  getBodies?: unknown[];
  postStatus?: number;
  patchStatus?: number;
}) {
  const calls: { url: string; method: string; headers: Headers }[] = [];
  let getIndex = 0;
  const fetchFn: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = ((init as RequestInit | undefined)?.method ?? "GET").toUpperCase();
    const headerInit = (init as RequestInit | undefined)?.headers;
    calls.push({
      url,
      method,
      headers: headerInit ? new Headers(headerInit) : new Headers(),
    });
    if (url.includes("/rest/v1/vault_auth") && method === "GET") {
      const status = Array.isArray(opts.getStatus)
        ? (opts.getStatus[getIndex] ?? 200)
        : (opts.getStatus ?? 200);
      const body = opts.getBodies?.[getIndex] ?? [];
      getIndex += 1;
      return new Response(JSON.stringify(body), { status });
    }
    if (url.includes("/rest/v1/vault_auth") && method === "POST") {
      return new Response(null, { status: opts.postStatus ?? 201 });
    }
    if (url.includes("/rest/v1/vault_auth") && method === "PATCH") {
      return new Response(null, { status: opts.patchStatus ?? 204 });
    }
    if (url.includes("/object/upload/sign")) {
      return new Response(JSON.stringify({ url: "/storage/v1/object/upload/ok" }), { status: 200 });
    }
    if (url.includes("/object/sign")) {
      return new Response(JSON.stringify({ signedURL: "/object/sign/leaked" }), { status: 200 });
    }
    return new Response("{}", { status: 200 });
  };
  return { fetchFn, calls };
}

function signed(calls: { url: string }[]) {
  return calls.some((call) => call.url.includes("/object/sign"));
}

describe("sync auth fails closed", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("does not issue a signed URL when vault_auth read returns 500", async () => {
    const { fetchFn, calls } = vaultAuthFetch({ getStatus: 500 });
    const res = await handleSync(request(`http://local/api/sync?vaultId=${VAULT}`, { token: TOKEN }), {
      cfg: CFG,
      fetchFn,
    });
    expect(res.status).toBe(500);
    expect(await res.text()).toBe("Request failed");
    expect(signed(calls)).toBe(false);
  });

  it("does not issue a signed URL when vault_auth is missing (404)", async () => {
    const { fetchFn, calls } = vaultAuthFetch({ getStatus: 404 });
    const res = await handleSync(request(`http://local/api/sync?vaultId=${VAULT}`, { token: TOKEN }), {
      cfg: CFG,
      fetchFn,
    });
    expect(res.status).toBe(500);
    expect(signed(calls)).toBe(false);
  });

  it("does not issue a signed URL when first insert races (409) with a different hash", async () => {
    const winner = await hashSyncToken(OTHER);
    const { fetchFn, calls } = vaultAuthFetch({
      getBodies: [[], [{ token_hash: winner }]],
      postStatus: 409,
    });
    const res = await handleSync(request(`http://local/api/sync?vaultId=${VAULT}`, { token: TOKEN }), {
      cfg: CFG,
      fetchFn,
    });
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("Request failed");
    expect(signed(calls)).toBe(false);
  });

  it("does not issue a signed URL for a wrong token", async () => {
    const stored = await hashSyncToken(TOKEN);
    const { fetchFn, calls } = vaultAuthFetch({
      getBodies: [[{ token_hash: stored }]],
    });
    const res = await handleSync(request(`http://local/api/sync?vaultId=${VAULT}`, { token: OTHER }), {
      cfg: CFG,
      fetchFn,
    });
    expect(res.status).toBe(401);
    expect(signed(calls)).toBe(false);
  });

  it("rotates the stored hash only when the old token matches", async () => {
    const stored = await hashSyncToken(TOKEN);
    const { fetchFn, calls } = vaultAuthFetch({
      getBodies: [[{ token_hash: stored }]],
      patchStatus: 204,
    });
    const ok = await handleSync(
      request("http://local/api/sync", {
        method: "POST",
        token: TOKEN,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "rotate-token", vaultId: VAULT, token: OTHER }),
      }),
      { cfg: CFG, fetchFn },
    );
    expect(ok.status).toBe(200);
    expect(calls.some((call) => call.method === "PATCH")).toBe(true);
    expect(signed(calls)).toBe(false);

    const wrong = await handleSync(
      request("http://local/api/sync", {
        method: "POST",
        token: OTHER,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "rotate-token", vaultId: VAULT, token: TOKEN }),
      }),
      { cfg: CFG, fetchFn: vaultAuthFetch({ getBodies: [[{ token_hash: stored }]] }).fetchFn },
    );
    expect(wrong.status).toBe(401);
  });

  it("sends x-upsert on the upload sign request, not as a client PUT header", async () => {
    const stored = await hashSyncToken(TOKEN);
    const { fetchFn, calls } = vaultAuthFetch({ getBodies: [[{ token_hash: stored }]] });
    const res = await handleSync(
      request("http://local/api/sync", {
        method: "POST",
        token: TOKEN,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "upload-url", vaultId: VAULT, size: 12 }),
      }),
      { cfg: CFG, fetchFn },
    );
    expect(res.status).toBe(200);
    const sign = calls.find((call) => call.url.includes("/object/upload/sign"));
    expect(sign?.headers.get("x-upsert")).toBe("true");
  });
});

