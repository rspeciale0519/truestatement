const INBOX = "truestatement-share-inbox";

export async function consumeShareInbox(): Promise<{ text: string; files: File[] }> {
  if (typeof caches === "undefined") {
    return { text: "", files: [] };
  }
  const cache = await caches.open(INBOX);
  const textRes = await cache.match("/share-text");
  const text = textRes ? await textRes.text() : "";
  const files: File[] = [];
  for (const request of await cache.keys()) {
    if (!request.url.includes("/share-file/")) {
      continue;
    }
    const response = await cache.match(request);
    if (!response) {
      continue;
    }
    const blob = await response.blob();
    const name = decodeURIComponent(request.url.split("/").pop() || "shared");
    files.push(new File([blob], name, { type: blob.type }));
  }
  await caches.delete(INBOX);
  return { text, files };
}
