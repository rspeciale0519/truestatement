const CACHE = "truestatement-shell-v1";
const SHARE_TTL_MS = 5 * 60 * 1000;

let pendingShare = null;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function originOf(url) {
  if (!url || url === "null") {
    return null;
  }
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function isSharePostAllowed(headers, selfOrigin, referrer) {
  const site = (headers.get("sec-fetch-site") || "").toLowerCase();
  if (site === "cross-site" || site === "same-site") {
    return false;
  }
  const origin = headers.get("origin");
  if (origin && origin !== "null" && origin !== selfOrigin) {
    return false;
  }
  const ref = referrer || headers.get("referer") || headers.get("referrer");
  const refOrigin = originOf(ref);
  if (refOrigin && refOrigin !== selfOrigin) {
    return false;
  }
  return true;
}

function freshPending() {
  if (!pendingShare) {
    return null;
  }
  if (Date.now() - pendingShare.storedAt > SHARE_TTL_MS) {
    pendingShare = null;
    return null;
  }
  return pendingShare;
}

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  const port = event.ports && event.ports[0];
  if (!port) {
    return;
  }
  if (type === "peek-share") {
    port.postMessage(freshPending());
    return;
  }
  if (type === "take-share") {
    const current = freshPending();
    pendingShare = null;
    port.postMessage(current);
    return;
  }
  if (type === "discard-share") {
    pendingShare = null;
    port.postMessage(null);
  }
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname === "/share" && event.request.method === "POST") {
    event.respondWith(handleShare(event.request));
    return;
  }
  if (event.request.method !== "GET") {
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    return;
  }
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      try {
        const fresh = await fetch(event.request);
        if (fresh.ok && url.origin === self.location.origin) {
          cache.put(event.request, fresh.clone());
        }
        return fresh;
      } catch {
        const cached = await cache.match(event.request);
        return cached || cache.match("/") || Response.error();
      }
    }),
  );
});

async function handleShare(request) {
  if (!isSharePostAllowed(request.headers, self.location.origin, request.referrer)) {
    return new Response("Forbidden", { status: 403 });
  }
  const form = await request.formData();
  const files = [];
  for (const value of form.getAll("files")) {
    if (!(value instanceof File)) {
      continue;
    }
    files.push({
      name: value.name,
      type: "application/octet-stream",
      bytes: await value.arrayBuffer(),
    });
  }
  const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
  pendingShare = { text, files, storedAt: Date.now() };
  return Response.redirect(new URL("/log?shared=1", self.location.origin), 303);
}
