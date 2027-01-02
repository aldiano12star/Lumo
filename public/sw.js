const CACHE_NAME = "lumo-v40";

const STATIC_PRECACHE = [
  "/manifest.json",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/lumo-badge-96.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API endpoints (auth, export, cron, health, push)
  if (url.pathname.startsWith("/api/")) return;

  // Lazy runtime cache for BGM files (/audio/*.mp3, /audio/*.ogg)
  // Strictly caches full HTTP 200 responses only (never 206 Partial Content from Range requests)
  if (
    url.pathname.startsWith("/audio/") &&
    (url.pathname.endsWith(".mp3") || url.pathname.endsWith(".ogg"))
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached && !request.headers.has("range")) {
          return cached;
        }
        return fetch(request)
          .then((response) => {
            if (response.ok && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || Response.error());
      })
    );
    return;
  }

  // Cache-First for immutable Next.js static assets, icons, fonts, SVGs, Rive & WASM
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname.endsWith(".riv") ||
    url.pathname.endsWith(".wasm");

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-First for HTML navigations
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
  }
});

function sanitizeNotificationUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "/";
  const trimmed = rawUrl.trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }
  if (trimmed === "/kabar" || trimmed.startsWith("/kabar?")) {
    return "/";
  }
  return trimmed;
}

// Web Push Notification handler (with sound, vibration, renotify & in-app chime broadcast)
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "Lumo",
    body: "Ada pengingat baru untukmu.",
    url: "/",
    tag: "lumo-general",
    renotify: true,
  };

  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  const safeUrl = sanitizeNotificationUrl(payload.url);

  const notifyTask = self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/lumo-badge-96.png",
    tag: typeof payload.tag === "string" && payload.tag ? payload.tag : "lumo-general",
    renotify: payload.renotify !== false,
    silent: false,
    vibrate: [180, 90, 180],
    data: { url: safeUrl },
  });

  const chimeTask = self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) {
        if (client.visibilityState === "visible") {
          client.postMessage({
            type: "LUMO_PUSH_RECEIVED",
            title: payload.title,
          });
        }
      }
    });

  event.waitUntil(Promise.all([notifyTask, chimeTask]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = sanitizeNotificationUrl(event.notification.data?.url);

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
