import { hexToBytes } from "./bytes";

function encodeLength(length: number): Uint8Array {
  if (length < 0x80) {
    return Uint8Array.of(length);
  }
  const bytes: number[] = [];
  let n = length;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

function tlv(tag: number, body: Uint8Array): Uint8Array {
  const len = encodeLength(body.length);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = tag;
  out.set(len, 1);
  out.set(body, 1 + len.length);
  return out;
}

function derSequence(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const body = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }
  return tlv(0x30, body);
}

function derInteger(value: number | Uint8Array): Uint8Array {
  let bytes: Uint8Array;
  if (typeof value === "number") {
    if (value === 0) {
      bytes = Uint8Array.of(0);
    } else {
      const tmp: number[] = [];
      let n = value;
      while (n > 0) {
        tmp.unshift(n & 0xff);
        n >>= 8;
      }
      bytes = Uint8Array.from(tmp);
    }
  } else {
    bytes = value;
  }
  if (bytes[0] & 0x80) {
    const padded = new Uint8Array(bytes.length + 1);
    padded.set(bytes, 1);
    bytes = padded;
  }
  return tlv(0x02, bytes);
}

function derOctetString(bytes: Uint8Array): Uint8Array {
  return tlv(0x04, bytes);
}

function derNull(): Uint8Array {
  return Uint8Array.of(0x05, 0x00);
}

function derBoolean(value: boolean): Uint8Array {
  return Uint8Array.of(0x01, 0x01, value ? 0xff : 0x00);
}

function derOid(oid: string): Uint8Array {
  const parts = oid.split(".").map((p) => Number(p));
  const body: number[] = [parts[0] * 40 + parts[1]];
  for (const part of parts.slice(2)) {
    if (part < 128) {
      body.push(part);
      continue;
    }
    const stack: number[] = [];
    let n = part;
    stack.push(n & 0x7f);
    n >>= 7;
    while (n > 0) {
      stack.push(0x80 | (n & 0x7f));
      n >>= 7;
    }
    body.push(...stack.reverse());
  }
  return tlv(0x06, Uint8Array.from(body));
}

const SHA256_OID = "2.16.840.1.101.3.4.2.1";

export function buildTimeStampQuery(hashHex: string, nonce: Uint8Array): Uint8Array {
  const hash = hexToBytes(hashHex);
  const messageImprint = derSequence([
    derSequence([derOid(SHA256_OID), derNull()]),
    derOctetString(hash),
  ]);
  return derSequence([
    derInteger(1),
    messageImprint,
    derInteger(nonce),
    derBoolean(true),
  ]);
}

interface Tlv {
  tag: number;
  value: Uint8Array;
}

function readTlv(bytes: Uint8Array, offset = 0): { tlv: Tlv; next: number } {
  const tag = bytes[offset];
  let len = bytes[offset + 1];
  let pos = offset + 2;
  if (len & 0x80) {
    const count = len & 0x7f;
    len = 0;
    for (let i = 0; i < count; i += 1) {
      len = (len << 8) | bytes[pos];
      pos += 1;
    }
  }
  return {
    tlv: { tag, value: bytes.slice(pos, pos + len) },
    next: pos + len,
  };
}

function firstInteger(bytes: Uint8Array): number | null {
  let offset = 0;
  while (offset < bytes.length) {
    const { tlv: node, next } = readTlv(bytes, offset);
    if (node.tag === 0x02) {
      let n = 0;
      for (const b of node.value) {
        n = (n << 8) | b;
      }
      return n;
    }
    if (node.tag === 0x30) {
      const inner = firstInteger(node.value);
      if (inner !== null) {
        return inner;
      }
    }
    offset = next;
  }
  return null;
}

export function rfc3161StatusGranted(response: Uint8Array): boolean {
  try {
    const outer = readTlv(response, 0).tlv;
    if (outer.tag !== 0x30) {
      return false;
    }
    const status = firstInteger(outer.value);
    return status === 0 || status === 1;
  } catch {
    return false;
  }
}
