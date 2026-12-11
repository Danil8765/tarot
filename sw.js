// Сохраняет приложение и все карты на телефоне, чтобы работало без интернета.
const VERSION = "tarot-v3";
const CORE = ["./", "index.html", "style.css", "app.js", "cards.js", "manifest.webmanifest",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

const IMAGES = [];
for (let i = 0; i < 22; i++) IMAGES.push(`cards/m${String(i).padStart(2, "0")}.jpg`);
for (const s of ["wands", "cups", "swords", "pents"])
  for (let i = 1; i <= 14; i++) IMAGES.push(`cards/${s}${String(i).padStart(2, "0")}.jpg`);

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then(async (cache) => {
      // cache: "reload" — берём свежие файлы с сервера, а не из кэша браузера
      await cache.addAll(CORE.map((u) => new Request(u, { cache: "reload" })));
      // картинки — по одной, чтобы одна неудача не ломала установку
      await Promise.all(IMAGES.map((u) => cache.add(u).catch(() => {})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const isImage = req.url.includes("/cards/") || req.url.includes("/icons/");

  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (isImage && cached) return cached; // картинки не меняются
      // остальное: показываем сохранённое сразу, а в фоне подтягиваем обновление
      const network = fetch(req, { cache: "no-cache" }).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
