import { bytesToBase64, hexToBytes } from "@/lib/bytes";
import { buildTimeStampQuery } from "@/lib/rfc3161";
import { calendarUrls } from "@/lib/timestamps";

export const runtime = "nodejs";

interface StampBody {
  hash?: string;
  method?: "opentimestamps" | "rfc3161";
}

export async function POST(request: Request) {
  const body = (await request.json()) as StampBody;
  const hash = body.hash?.trim().toLowerCase();
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) {
    return new Response("hash must be a SHA-256 hex digest", { status: 400 });
  }

  if (body.method === "rfc3161") {
    return stampRfc3161(hash);
  }
  return stampOts(hash);
}

async function stampOts(hash: string) {
  const digest = hexToBytes(hash);
  let lastError = "No OpenTimestamps calendar responded";
  for (const base of calendarUrls()) {
    try {
      const url = `${base.replace(/\/$/, "")}/digest`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: Buffer.from(digest),
      });
      if (!response.ok) {
        lastError = `Calendar ${base} returned ${response.status}`;
        continue;
      }
      const proof = new Uint8Array(await response.arrayBuffer());
      return Response.json({
        method: "opentimestamps",
        proofBase64: bytesToBase64(proof),
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Calendar failed";
    }
  }
  return new Response(lastError, { status: 502 });
}

async function stampRfc3161(hash: string) {
  const tsa = process.env.RFC3161_TSA_URL?.trim();
  if (!tsa) {
    return new Response("RFC3161_TSA_URL is not set", { status: 501 });
  }
  const nonce = crypto.getRandomValues(new Uint8Array(8));
  const query = buildTimeStampQuery(hash, nonce);
  const response = await fetch(tsa, {
    method: "POST",
    headers: { "Content-Type": "application/timestamp-query" },
    body: Buffer.from(query),
  });
  if (!response.ok) {
    return new Response(`TSA returned ${response.status}`, { status: 502 });
  }
  const proof = new Uint8Array(await response.arrayBuffer());
  return Response.json({
    method: "rfc3161",
    proofBase64: bytesToBase64(proof),
  });
}
