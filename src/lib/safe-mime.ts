import { extensionOf } from "./files";
import type { AttachmentKind } from "./types";

const IMAGE_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

const AUDIO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  amr: "audio/amr",
  webm: "audio/webm",
  caf: "audio/x-caf",
  "3gp": "audio/3gpp",
};

/**
 * Blob type used for previews. Never trust the file's declared MIME type —
 * an HTML payload named .pdf must not run as text/html.
 */
export function safePreviewType(kind: AttachmentKind, name: string): string {
  if (kind === "pdf") {
    return "application/pdf";
  }
  const ext = extensionOf(name);
  if (kind === "image") {
    return IMAGE_MIME[ext] ?? "application/octet-stream";
  }
  if (kind === "audio") {
    return AUDIO_MIME[ext] ?? "application/octet-stream";
  }
  return "application/octet-stream";
}
