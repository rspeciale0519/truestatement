import { bytesToHex, concatBytes, hexToBytes } from "./bytes";

/** OpenTimestamps detached-file magic (spec: OpenTimestamps Proof). */
export const OTS_MAGIC = hexToBytes(
  "004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294",
);
const OTS_VERSION = 1;
const OTS_SHA256 = 0x08;
const BITCOIN_TAG = hexToBytes("0588960d73d71901");
const PENDING_TAG = hexToBytes("83dfe30d2ef90c8e");

function contains(haystack: Uint8Array, needle: Uint8Array): boolean {
  if (needle.length === 0 || needle.length > haystack.length) {
    return false;
  }
  outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        continue outer;
      }
    }
    return true;
  }
  return false;
}

export function wrapOtsProof(hashHex: string, timestampBytes: Uint8Array): Uint8Array {
  const hash = hexToBytes(hashHex);
  if (hash.length !== 32) {
    throw new Error("OTS hash must be SHA-256");
  }
  if (timestampBytes.length >= OTS_MAGIC.length && contains(timestampBytes.slice(0, OTS_MAGIC.length + 8), OTS_MAGIC)) {
    return timestampBytes;
  }
  return concatBytes(OTS_MAGIC, Uint8Array.of(OTS_VERSION, OTS_SHA256), hash, timestampBytes);
}

export interface OtsInfo {
  hash: string;
  bitcoin: boolean;
  pending: boolean;
}

export function parseOtsProof(bytes: Uint8Array): OtsInfo | null {
  if (bytes.length < OTS_MAGIC.length + 2 + 32) {
    return null;
  }
  for (let i = 0; i < OTS_MAGIC.length; i += 1) {
    if (bytes[i] !== OTS_MAGIC[i]) {
      return null;
    }
  }
  const version = bytes[OTS_MAGIC.length];
  const hashOp = bytes[OTS_MAGIC.length + 1];
  if (version !== OTS_VERSION || hashOp !== OTS_SHA256) {
    return null;
  }
  const hashStart = OTS_MAGIC.length + 2;
  const hash = bytesToHex(bytes.slice(hashStart, hashStart + 32));
  const rest = bytes.slice(hashStart + 32);
  return {
    hash,
    bitcoin: contains(rest, BITCOIN_TAG),
    pending: contains(rest, PENDING_TAG),
  };
}

export function otsConfirmsHash(bytes: Uint8Array, hashHex: string): boolean {
  const info = parseOtsProof(bytes);
  return !!info && info.hash === hashHex.toLowerCase();
}

export function otsBitcoinAttested(bytes: Uint8Array): boolean {
  return parseOtsProof(bytes)?.bitcoin === true;
}
