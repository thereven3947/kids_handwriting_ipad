const CACHE_NAME = "little-letter-practice-v14";
const CHINESE_CODES = [
  "4E00", "4E8C", "4E09", "5341", "4EBA", "5927", "5C0F", "4E2D", "53E3", "5C71",
  "6C34", "706B", "6728", "7530", "65E5", "6708", "9580", "95E8", "9CE5", "9E1F",
];
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=11",
  "./guides.js?v=8",
  "./scoring.js?v=9",
  "./vocabulary.js?v=10",
  "./phonics.js?v=12",
  "./speech.js?v=17",
  "./chinese.js?v=2",
  "./locales.js?v=3",
  "./app.js?v=18",
  "./manifest.webmanifest?v=2",
  "./icons/icon-192.png?v=2",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  ...CHINESE_CODES.map((code) => `./chinese-data/${code}.json`),
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener("activate", (event) => {
  self.clients.claim();
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("little-letter-practice-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => new Response("Offline", { status: 503 }));
    })
  );
});
