import Dexie, { type EntityTable } from "dexie";
import { recordAad } from "./aad";
import {
  decryptBytes,
  decryptJson,
  encryptBytes,
  encryptJson,
  type EncryptedBlob,
} from "./crypto";
import { FILE_CHUNK_BYTES } from "./files";
import type { Child, Draft, SealedEntry, Settings, VaultMeta } from "./types";

interface EncryptedRow {
  id: string;
  ivBase64: string;
  ciphertextBase64: string;
}

interface FileRecord {
  id: string;
  chunkSize: number;
  chunks: EncryptedBlob[];
}

class TrueStatementDB extends Dexie {
  meta!: EntityTable<VaultMeta, "vaultId">;
  records!: EntityTable<EncryptedRow, "id">;
  files!: EntityTable<FileRecord, "id">;

  constructor() {
    super("truestatement");
    this.version(1).stores({
      meta: "vaultId",
      records: "id",
      files: "id",
    });
  }
}

const db = new TrueStatementDB();

const KEYS = {
  entries: "entries",
  children: "children",
  draft: "draft",
  settings: "settings",
} as const;

export async function loadMeta(): Promise<VaultMeta | undefined> {
  return db.meta.toCollection().first();
}

export async function saveMeta(meta: VaultMeta): Promise<void> {
  await db.meta.clear();
  await db.meta.put(meta);
}

async function putRecord(id: string, blob: EncryptedBlob): Promise<void> {
  await db.records.put({ id, ...blob });
}

async function getRecord(id: string): Promise<EncryptedBlob | undefined> {
  const row = await db.records.get(id);
  if (!row) {
    return undefined;
  }
  return { ivBase64: row.ivBase64, ciphertextBase64: row.ciphertextBase64 };
}

function aad(vaultId: string, recordId: string): Uint8Array {
  return recordAad(vaultId, recordId);
}

export async function saveEntries(
  key: CryptoKey,
  vaultId: string,
  entries: SealedEntry[],
): Promise<void> {
  await putRecord(KEYS.entries, await encryptJson(key, entries, aad(vaultId, KEYS.entries)));
}

export async function loadEntries(key: CryptoKey, vaultId: string): Promise<SealedEntry[]> {
  const blob = await getRecord(KEYS.entries);
  if (!blob) {
    return [];
  }
  return decryptJson<SealedEntry[]>(key, blob, aad(vaultId, KEYS.entries));
}

export async function saveChildren(key: CryptoKey, vaultId: string, children: Child[]): Promise<void> {
  await putRecord(KEYS.children, await encryptJson(key, children, aad(vaultId, KEYS.children)));
}

export async function loadChildren(key: CryptoKey, vaultId: string): Promise<Child[]> {
  const blob = await getRecord(KEYS.children);
  if (!blob) {
    return [];
  }
  return decryptJson<Child[]>(key, blob, aad(vaultId, KEYS.children));
}

export async function saveDraft(key: CryptoKey, vaultId: string, draft: Draft | null): Promise<void> {
  if (!draft) {
    await db.records.delete(KEYS.draft);
    return;
  }
  await putRecord(KEYS.draft, await encryptJson(key, draft, aad(vaultId, KEYS.draft)));
}

export async function loadDraft(key: CryptoKey, vaultId: string): Promise<Draft | null> {
  const blob = await getRecord(KEYS.draft);
  if (!blob) {
    return null;
  }
  return decryptJson<Draft>(key, blob, aad(vaultId, KEYS.draft));
}

export async function saveSettings(key: CryptoKey, vaultId: string, settings: Settings): Promise<void> {
  await putRecord(KEYS.settings, await encryptJson(key, settings, aad(vaultId, KEYS.settings)));
}

export async function loadSettings(key: CryptoKey, vaultId: string): Promise<Settings> {
  const blob = await getRecord(KEYS.settings);
  if (!blob) {
    return { displayName: "", syncEnabled: false, timestampPref: "opentimestamps" };
  }
  return decryptJson<Settings>(key, blob, aad(vaultId, KEYS.settings));
}

export async function saveFile(
  key: CryptoKey,
  vaultId: string,
  id: string,
  data: Blob | Uint8Array,
): Promise<void> {
  const blob = data instanceof Uint8Array ? new Blob([data as BlobPart]) : data;
  const extra = aad(vaultId, id);
  const chunks: EncryptedBlob[] = [];
  for (let start = 0; start < blob.size; start += FILE_CHUNK_BYTES) {
    const slice = new Uint8Array(
      await blob.slice(start, Math.min(start + FILE_CHUNK_BYTES, blob.size)).arrayBuffer(),
    );
    chunks.push(await encryptBytes(key, slice, extra));
  }
  await db.files.put({ id, chunkSize: FILE_CHUNK_BYTES, chunks });
}

export async function loadFile(
  key: CryptoKey,
  vaultId: string,
  id: string,
): Promise<Uint8Array | undefined> {
  const row = await db.files.get(id);
  if (!row) {
    return undefined;
  }
  const extra = aad(vaultId, id);
  const parts: Uint8Array[] = [];
  let total = 0;
  for (const chunk of row.chunks) {
    const bytes = await decryptBytes(key, chunk, extra);
    parts.push(bytes);
    total += bytes.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export async function deleteFile(id: string): Promise<void> {
  await db.files.delete(id);
}

export async function listFileIds(): Promise<string[]> {
  return db.files.toCollection().primaryKeys() as Promise<string[]>;
}

export async function clearFiles(): Promise<void> {
  await db.files.clear();
}

export async function wipeLocalData(): Promise<void> {
  await db.delete();
}

export { db };
