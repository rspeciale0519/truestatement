const BUCKET = "vault-backups";

function supabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return null;
  }
  return { url, key };
}

function authorize(request: Request): boolean {
  const secret = process.env.SYNC_SECRET;
  if (!secret) {
    return true;
  }
  return request.headers.get("x-sync-secret") === secret;
}

function restHeaders(key: string, extra?: Record<string, string>) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function GET(request: Request) {
  if (!authorize(request)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const cfg = supabaseConfig();
  if (!cfg) {
    return new Response("Sync is not configured", { status: 501 });
  }
  const vaultId = new URL(request.url).searchParams.get("vaultId");
  if (!vaultId) {
    return new Response("vaultId required", { status: 400 });
  }
  const sign = await fetch(
    `${cfg.url}/storage/v1/object/sign/${BUCKET}/${vaultId}.json`,
    {
      method: "POST",
      headers: restHeaders(cfg.key),
      body: JSON.stringify({ expiresIn: 60 }),
    },
  );
  if (sign.status === 404) {
    return new Response("No copy stored", { status: 404 });
  }
  if (!sign.ok) {
    return new Response("Could not sign download", { status: 502 });
  }
  const data = (await sign.json()) as { signedURL?: string; signedUrl?: string };
  const path = data.signedURL ?? data.signedUrl;
  if (!path) {
    return new Response("Could not sign download", { status: 502 });
  }
  const downloadUrl = path.startsWith("http") ? path : `${cfg.url}/storage/v1${path}`;
  return Response.json({ downloadUrl });
}

export async function POST(request: Request) {
  if (!authorize(request)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const cfg = supabaseConfig();
  if (!cfg) {
    return new Response("Sync is not configured", { status: 501 });
  }
  const body = (await request.json()) as {
    action?: string;
    vaultId?: string;
    size?: number;
  };
  if (!body.vaultId) {
    return new Response("vaultId required", { status: 400 });
  }
  const path = `${body.vaultId}.json`;
  if (body.action === "upload-url") {
    const sign = await fetch(`${cfg.url}/storage/v1/object/upload/sign/${BUCKET}/${path}`, {
      method: "POST",
      headers: restHeaders(cfg.key),
      body: JSON.stringify({ expiresIn: 120 }),
    });
    if (!sign.ok) {
      const text = await sign.text();
      return new Response(text || "Could not create upload URL", { status: 502 });
    }
    const data = (await sign.json()) as { url?: string; token?: string };
    if (!data.url) {
      return new Response("Could not create upload URL", { status: 502 });
    }
    const uploadUrl = data.url.startsWith("http")
      ? data.url
      : `${cfg.url}/storage/v1${data.url}`;
    return Response.json({ uploadUrl, token: data.token });
  }
  if (body.action === "commit") {
    await fetch(`${cfg.url}/rest/v1/vault_snapshots`, {
      method: "POST",
      headers: restHeaders(cfg.key, { Prefer: "resolution=merge-duplicates" }),
      body: JSON.stringify({
        vault_id: body.vaultId,
        storage_path: path,
        updated_at: new Date().toISOString(),
      }),
    });
    return Response.json({ ok: true });
  }
  return new Response("Unknown action", { status: 400 });
}
