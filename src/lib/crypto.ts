import { recordAad } from "./aad";
import { base64ToBytes, bytesToBase64, concatBytes, utf8Decode, utf8Encode } from "./bytes";
import { sha256Hex } from "./hash";

export const KDF_ITERATIONS = 600_000;
export const KDF_MIN_ITERATIONS = 100_000;
export const KDF_MAX_ITERATIONS = 5_000_000;
export const VERIFIER_PLAINTEXT = "truestatement-vault-v1";
const SYNC_TOKEN_INFO = utf8Encode("truestatement-sync-v1");

export interface EncryptedBlob {
  ivBase64: string;
  ciphertextBase64: string;
  /** Pre-AAD ciphertext. Decrypt without AAD, then re-encrypt with AAD. */
  legacy?: boolean;
}

export interface VaultSecrets {
  key: CryptoKey;
  syncToken: string;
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

export function clampKdfIterations(iterations: number): number {
  if (!Number.isFinite(iterations)) {
    return KDF_ITERATIONS;
  }
  return Math.min(KDF_MAX_ITERATIONS, Math.max(KDF_MIN_ITERATIONS, Math.round(iterations)));
}

export function kdfIterationsInRange(iterations: number): boolean {
  return (
    Number.isFinite(iterations) &&
    iterations >= KDF_MIN_ITERATIONS &&
    iterations <= KDF_MAX_ITERATIONS
  );
}

async function pbkdf2Bits(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const baseKey = await subtle().importKey(
    "raw",
    utf8Encode(passphrase) as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await subtle().deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    256,
  );
  return new Uint8Array(bits);
}

export async function deriveVaultSecrets(
  passphrase: string,
  salt: Uint8Array,
  iterations: number = KDF_ITERATIONS,
): Promise<VaultSecrets> {
  const bits = await pbkdf2Bits(passphrase, salt, iterations);
  const key = await subtle().importKey("raw", bits as BufferSource, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
  const syncToken = await sha256Hex(concatBytes(SYNC_TOKEN_INFO, bits));
  bits.fill(0);
  return { key, syncToken };
}

export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number = KDF_ITERATIONS,
): Promise<CryptoKey> {
  const secrets = await deriveVaultSecrets(passphrase, salt, iterations);
  return secrets.key;
}

function aesParams(iv: Uint8Array, aad?: Uint8Array): AesGcmParams {
  const params: AesGcmParams = { name: "AES-GCM", iv: iv as BufferSource };
  if (aad && aad.length) {
    params.additionalData = aad as BufferSource;
  }
  return params;
}

export async function encryptBytes(
  key: CryptoKey,
  plaintext: Uint8Array,
  aad?: Uint8Array,
): Promise<EncryptedBlob> {
  const iv = randomBytes(12);
  const ciphertext = await subtle().encrypt(
    aesParams(iv, aad),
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
  aad?: Uint8Array,
): Promise<Uint8Array> {
  const iv = base64ToBytes(blob.ivBase64);
  const ciphertext = base64ToBytes(blob.ciphertextBase64);
  const plaintext = await subtle().decrypt(
    blob.legacy ? aesParams(iv) : aesParams(iv, aad),
    key,
    ciphertext as BufferSource,
  );
  return new Uint8Array(plaintext);
}

/** Decrypt a legacy (no-AAD) blob and return a new AAD-bound blob. */
export async function rebindAad(
  key: CryptoKey,
  blob: EncryptedBlob,
  aad: Uint8Array,
): Promise<{ plaintext: Uint8Array; blob: EncryptedBlob }> {
  const plaintext = await decryptBytes(key, { ...blob, legacy: true });
  return { plaintext, blob: await encryptBytes(key, plaintext, aad) };
}

export async function encryptJson(
  key: CryptoKey,
  value: unknown,
  aad?: Uint8Array,
): Promise<EncryptedBlob> {
  return encryptBytes(key, utf8Encode(JSON.stringify(value)), aad);
}

export async function decryptJson<T>(
  key: CryptoKey,
  blob: EncryptedBlob,
  aad?: Uint8Array,
): Promise<T> {
  return JSON.parse(utf8Decode(await decryptBytes(key, blob, aad))) as T;
}

export async function makeVerifier(key: CryptoKey, vaultId: string): Promise<EncryptedBlob> {
  return encryptBytes(key, utf8Encode(VERIFIER_PLAINTEXT), recordAad(vaultId, "verifier"));
}

export async function verifyPassphrase(
  key: CryptoKey,
  blob: EncryptedBlob,
  vaultId?: string,
): Promise<boolean> {
  try {
    const aad = vaultId ? recordAad(vaultId, "verifier") : undefined;
    const text = utf8Decode(await decryptBytes(key, blob, aad));
    return text === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}
