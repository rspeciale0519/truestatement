const CACHE = "truestatement-shell-v1";
const INBOX = "truestatement-share-inbox";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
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
  const form = await request.formData();
  const cache = await caches.open(INBOX);
  await cache.put(
    "/share-payload",
    new Response(form, { headers: { "Content-Type": "text/plain" } }),
  );
  const files = form.getAll("files").filter((f) => f instanceof File);
  for (const [index, file] of files.entries()) {
    await cache.put(`/share-file/${index}/${file.name}`, new Response(file));
  }
  const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
  await cache.put("/share-text", new Response(text || "", { headers: { "Content-Type": "text/plain" } }));
  return Response.redirect(new URL("/log?shared=1", request.url), 303);
}
