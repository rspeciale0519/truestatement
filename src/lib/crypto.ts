import { base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from "./bytes";

export const KDF_ITERATIONS = 210_000;
export const VERIFIER_PLAINTEXT = "truestatement-vault-v1";

export interface EncryptedBlob {
  ivBase64: string;
  ciphertextBase64: string;
}

function subtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error("Web Crypto is not available");
  }
  return cryptoObj.subtle;
}

export function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  globalThis.crypto.getRandomValues(out);
  return out;
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number = KDF_ITERATIONS,
): Promise<CryptoKey> {
  const baseKey = await subtle().importKey(
    "raw",
    utf8Encode(passphrase) as BufferSource,
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle().deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBytes(
  key: CryptoKey,
  plaintext: Uint8Array,
): Promise<EncryptedBlob> {
  const iv = randomBytes(12);
  const ciphertext = await subtle().encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    plaintext as BufferSource,
  );
  return {
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptBytes(
  key: CryptoKey,
  blob: EncryptedBlob,
): Promise<Uint8Array> {
  const iv = base64ToBytes(blob.ivBase64);
  const ciphertext = base64ToBytes(blob.ciphertextBase64);
  const plaintext = await subtle().decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    ciphertext as BufferSource,
  );
  return new Uint8Array(plaintext);
}

export async function encryptJson(
  key: CryptoKey,
  value: unknown,
): Promise<EncryptedBlob> {
  return encryptBytes(key, utf8Encode(JSON.stringify(value)));
}

export async function decryptJson<T>(
  key: CryptoKey,
  blob: EncryptedBlob,
): Promise<T> {
  return JSON.parse(utf8Decode(await decryptBytes(key, blob))) as T;
}

export async function makeVerifier(key: CryptoKey): Promise<EncryptedBlob> {
  return encryptBytes(key, utf8Encode(VERIFIER_PLAINTEXT));
}

export async function verifyPassphrase(key: CryptoKey, blob: EncryptedBlob): Promise<boolean> {
  try {
    const text = utf8Decode(await decryptBytes(key, blob));
    return text === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}
