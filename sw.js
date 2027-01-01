importScripts("./chinese.js?v=4");
const CACHE_NAME = "little-letter-practice-v21";
const CHINESE_CODES = self.ChinesePractice.guideCodes();
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=15",
  "./guides.js?v=9",
  "./scoring.js?v=9",
  "./vocabulary.js?v=13",
  "./phonics.js?v=12",
  "./speech.js?v=17",
  "./chinese.js?v=4",
  "./locales.js?v=7",
  "./tasklist.js?v=3",
  "./app.js?v=23",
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
