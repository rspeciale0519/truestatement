import { base64ToBytes, hexToBytes } from "./bytes";
import { rfc3161StatusGranted } from "./rfc3161";
import type { TimestampMethod, TimestampProof } from "./types";

const DEFAULT_OTS_CALENDARS = [
  "https://alice.btc.calendar.opentimestamps.org",
  "https://bob.btc.calendar.opentimestamps.org",
  "https://finney.calendar.eternitywall.com",
];

export function calendarUrls(): string[] {
  const fromEnv = process.env.OTS_CALENDAR_URLS;
  if (fromEnv && fromEnv.trim()) {
    return fromEnv.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return DEFAULT_OTS_CALENDARS;
}

export async function stampViaOpenTimestamps(hashHex: string): Promise<TimestampProof> {
  const response = await fetch("/api/stamp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hash: hashHex, method: "opentimestamps" }),
  });
  if (!response.ok) {
    const message = await response.text();
    return {
      status: "failed",
      method: "opentimestamps",
      error: message.slice(0, 300) || `HTTP ${response.status}`,
    };
  }
  const data = (await response.json()) as { proofBase64: string };
  return {
    status: "submitted",
    method: "opentimestamps",
    proofBase64: data.proofBase64,
    submittedAt: new Date().toISOString(),
  };
}

export async function stampViaRfc3161(hashHex: string): Promise<TimestampProof> {
  const response = await fetch("/api/stamp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hash: hashHex, method: "rfc3161" }),
  });
  if (!response.ok) {
    const message = await response.text();
    return {
      status: "failed",
      method: "rfc3161",
      error: message.slice(0, 300) || `HTTP ${response.status}`,
    };
  }
  const data = (await response.json()) as { proofBase64: string };
  const proof = base64ToBytes(data.proofBase64);
  const granted = rfc3161StatusGranted(proof);
  return {
    status: granted ? "submitted" : "failed",
    method: "rfc3161",
    proofBase64: data.proofBase64,
    submittedAt: new Date().toISOString(),
    error: granted ? undefined : "TSA did not grant the timestamp",
  };
}

function digestContains(hashHex: string, proof: Uint8Array): boolean {
  const needle = hexToBytes(hashHex);
  for (let i = 0; i <= proof.length - needle.length; i += 1) {
    let ok = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (proof[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return true;
    }
  }
  return false;
}

export async function stampHash(
  hashHex: string,
  preferred: TimestampMethod = "opentimestamps",
): Promise<TimestampProof> {
  try {
    if (preferred === "rfc3161") {
      const rfc = await stampViaRfc3161(hashHex);
      if (rfc.status !== "failed") {
        return rfc;
      }
      return stampViaOpenTimestamps(hashHex);
    }
    const ots = await stampViaOpenTimestamps(hashHex);
    if (ots.status !== "failed") {
      return ots;
    }
    return stampViaRfc3161(hashHex);
  } catch (error) {
    return {
      status: "pending",
      error: error instanceof Error ? error.message : "Offline or stamp failed",
    };
  }
}

export { digestContains };
