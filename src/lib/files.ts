import { sha256Hex } from "./hash";
import type { AttachmentKind, AttachmentMeta } from "./types";

export const FILE_CHUNK_BYTES = 1024 * 1024;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES_PER_ENTRY = 10;

const AUDIO_EXT = ["mp3", "m4a", "aac", "wav", "ogg", "amr", "opus", "webm", "caf", "3gp"];
const SPREADSHEET_EXT = ["xlsx", "xls", "csv", "ods", "numbers"];
const IMAGE_EXT = ["jpg", "jpeg", "png", "heic", "heif", "webp", "gif"];
const DOCUMENT_EXT = ["docx", "doc", "txt", "rtf", "odt", "pages"];
const PDF_EXT = ["pdf"];

const KIND_EXT: Record<Exclude<AttachmentKind, "other">, string[]> = {
  audio: AUDIO_EXT,
  spreadsheet: SPREADSHEET_EXT,
  image: IMAGE_EXT,
  document: DOCUMENT_EXT,
  pdf: PDF_EXT,
};

export const ALLOWED_EXTENSIONS = [
  ...AUDIO_EXT,
  ...SPREADSHEET_EXT,
  ...IMAGE_EXT,
  ...DOCUMENT_EXT,
  ...PDF_EXT,
];

const MIME_TO_KIND: Record<string, AttachmentKind> = {
  "audio/mpeg": "audio",
  "audio/mp3": "audio",
  "audio/mp4": "audio",
  "audio/x-m4a": "audio",
  "audio/aac": "audio",
  "audio/wav": "audio",
  "audio/wave": "audio",
  "audio/x-wav": "audio",
  "audio/ogg": "audio",
  "audio/opus": "audio",
  "audio/amr": "audio",
  "audio/amr-wb": "audio",
  "audio/webm": "audio",
  "audio/x-caf": "audio",
  "audio/3gpp": "audio",
  "audio/3gpp2": "audio",
  "video/3gpp": "audio",
  "image/jpeg": "image",
  "image/png": "image",
  "image/heic": "image",
  "image/heif": "image",
  "image/webp": "image",
  "image/gif": "image",
  "application/pdf": "pdf",
  "text/csv": "spreadsheet",
  "application/csv": "spreadsheet",
  "application/vnd.ms-excel": "spreadsheet",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "spreadsheet",
  "application/vnd.oasis.opendocument.spreadsheet": "spreadsheet",
  "application/vnd.apple.numbers": "spreadsheet",
  "text/plain": "document",
  "application/rtf": "document",
  "text/rtf": "document",
  "application/msword": "document",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
  "application/vnd.oasis.opendocument.text": "document",
  "application/vnd.apple.pages": "document",
};

export const FILE_ACCEPT = [
  "audio/*",
  "image/*",
  "application/pdf",
  "text/csv",
  "text/plain",
  ".mp3",
  ".m4a",
  ".aac",
  ".wav",
  ".ogg",
  ".amr",
  ".opus",
  ".webm",
  ".caf",
  ".3gp",
  ".xlsx",
  ".xls",
  ".csv",
  ".ods",
  ".numbers",
  ".jpg",
  ".jpeg",
  ".png",
  ".heic",
  ".webp",
  ".gif",
  ".docx",
  ".doc",
  ".txt",
  ".rtf",
  ".odt",
  ".pages",
  ".pdf",
].join(",");

export class FileIntakeError extends Error {
  constructor(
    message: string,
    readonly code: "TYPE" | "SIZE" | "COUNT",
  ) {
    super(message);
    this.name = "FileIntakeError";
  }
}

export function extensionOf(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export function kindOfFile(name: string, mimeType: string): AttachmentKind | null {
  const ext = extensionOf(name);
  for (const [kind, exts] of Object.entries(KIND_EXT) as [Exclude<AttachmentKind, "other">, string[]][]) {
    if (exts.includes(ext)) {
      return kind;
    }
  }
  const mime = mimeType.toLowerCase();
  if (MIME_TO_KIND[mime]) {
    return MIME_TO_KIND[mime];
  }
  if (mime.startsWith("audio/")) {
    return "audio";
  }
  return null;
}

export function isAllowedFile(name: string, mimeType: string): boolean {
  return kindOfFile(name, mimeType) !== null;
}

export async function sha256Blob(blob: Blob): Promise<string> {
  const buffer = new Uint8Array(blob.size);
  let offset = 0;
  for (let start = 0; start < blob.size; start += FILE_CHUNK_BYTES) {
    const slice = new Uint8Array(
      await blob.slice(start, Math.min(start + FILE_CHUNK_BYTES, blob.size)).arrayBuffer(),
    );
    buffer.set(slice, offset);
    offset += slice.length;
  }
  return sha256Hex(buffer);
}

export function formatBytes(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function readAudioDuration(blob: Blob): Promise<number | undefined> {
  if (typeof Audio === "undefined") {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const done = (value: number | undefined) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const duration = audio.duration;
      done(Number.isFinite(duration) ? duration : undefined);
    };
    audio.onerror = () => done(undefined);
    audio.src = url;
  });
}

export async function metaFromFile(
  file: File | Blob,
  opts: { id: string; name: string; mimeType: string; lastModified?: number },
): Promise<AttachmentMeta> {
  const kind = kindOfFile(opts.name, opts.mimeType);
  if (!kind) {
    throw new FileIntakeError(
      `${opts.name} is not a supported file type. Use audio, a spreadsheet, an image, a document, or a PDF.`,
      "TYPE",
    );
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new FileIntakeError(
      `${opts.name} is larger than ${formatBytes(MAX_FILE_BYTES)}. Split it or keep a copy in the encrypted backup instead.`,
      "SIZE",
    );
  }
  const sha256 = await sha256Blob(file);
  const durationSeconds = kind === "audio" ? await readAudioDuration(file) : undefined;
  const fileDate =
    typeof opts.lastModified === "number" && Number.isFinite(opts.lastModified)
      ? new Date(opts.lastModified).toISOString()
      : undefined;
  return {
    id: opts.id,
    name: opts.name,
    mimeType: opts.mimeType || "application/octet-stream",
    size: file.size,
    sha256,
    kind,
    fileDate,
    fileDateUnverified: true,
    durationSeconds,
  };
}

export function assertFileCount(current: number, incoming: number): void {
  if (current + incoming > MAX_FILES_PER_ENTRY) {
    throw new FileIntakeError(
      `You can attach up to ${MAX_FILES_PER_ENTRY} files on one entry.`,
      "COUNT",
    );
  }
}
