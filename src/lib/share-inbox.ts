import { takeIfFresh, type PendingShare } from "./share-guard";
import { safePreviewType } from "./safe-mime";
import { kindOfFile } from "./files";

export interface SharedPayload {
  text: string;
  files: File[];
}

function filesFromPending(pending: PendingShare): File[] {
  return pending.files.map((file) => {
    const kind = kindOfFile(file.name, file.type) ?? "other";
    const type = safePreviewType(kind, file.name);
    return new File([file.bytes], file.name, { type });
  });
}

function sw(): ServiceWorker | null {
  if (typeof navigator === "undefined" || !navigator.serviceWorker?.controller) {
    return null;
  }
  return navigator.serviceWorker.controller;
}

function ask<T>(type: string): Promise<T | null> {
  const worker = sw();
  if (!worker) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => resolve(null), 2000);
    channel.port1.onmessage = (event: MessageEvent<T | null>) => {
      window.clearTimeout(timer);
      resolve(event.data ?? null);
    };
    worker.postMessage({ type }, [channel.port2]);
  });
}

export async function peekShareInbox(): Promise<{ text: string; fileNames: string[] } | null> {
  const pending = takeIfFresh(await ask<PendingShare | null>("peek-share"));
  if (!pending) {
    return null;
  }
  return { text: pending.text, fileNames: pending.files.map((f) => f.name) };
}

export async function consumeShareInbox(): Promise<SharedPayload> {
  const pending = takeIfFresh(await ask<PendingShare | null>("take-share"));
  if (!pending) {
    return { text: "", files: [] };
  }
  return { text: pending.text, files: filesFromPending(pending) };
}

export async function discardShareInbox(): Promise<void> {
  await ask("discard-share");
}
