const CACHE_NAME = "flora-new-year-preload-v1";

function rangeResponse(cached, rangeHeader) {
  return cached.arrayBuffer().then((buffer) => {
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader || "");
    if (!match) {
      return cached;
    }

    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : buffer.byteLength - 1;
    if (!Number.isFinite(start) || start >= buffer.byteLength) {
      return new Response(null, {
        status: 416,
        headers: {
          "Content-Range": `bytes */${buffer.byteLength}`
        }
      });
    }

    const safeEnd = Math.min(end, buffer.byteLength - 1);
    const slice = buffer.slice(start, safeEnd + 1);
    return new Response(slice, {
      status: 206,
      statusText: "Partial Content",
      headers: {
        "Content-Range": `bytes ${start}-${safeEnd}/${buffer.byteLength}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(slice.byteLength),
        "Content-Type": cached.headers.get("Content-Type") || "application/octet-stream"
      }
    });
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const url = new URL(event.request.url);
      const refreshFirst =
        url.pathname.endsWith("/playlist.json") || url.pathname.endsWith("/new-year-preload.json");
      const cached = await cache.match(event.request, { ignoreSearch: true });

      if (refreshFirst) {
        try {
          const fresh = await fetch(event.request);
          if (fresh.ok) {
            await cache.put(event.request, fresh.clone());
          }
          return fresh;
        } catch {
          if (cached) {
            return cached;
          }
          throw new Error("New Year manifest is unavailable");
        }
      }

      if (!cached) {
        return fetch(event.request);
      }

      const range = event.request.headers.get("range");
      if (range) {
        return rangeResponse(cached, range);
      }
      return cached;
    })
  );
});
