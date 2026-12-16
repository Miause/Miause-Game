// Miause service worker — önce internet, yoksa önbellek.
// Böylece Netlify'a yeni sürüm yüklendiğinde oyuncular hemen yeni oyunu görür,
// internet yokken de son açılan sürüm çalışmaya devam eder.
// Not: Bundan sonraki güncellemelerde bu dosyayı değiştirmen GEREKMEZ.
const CACHE_NAME = "miause-pwa-v3";
const APP_SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./apple-touch-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL.map(u => new Request(u, { cache: "reload" }))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  const done = (async () => {
    const keys = await caches.keys();
    const old = keys.filter(key => key !== CACHE_NAME);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
    return old.some(key => key.startsWith("miause-pwa-"));
  })();
  event.waitUntil(done.catch(() => {}));
  // Eski (önce-önbellek çalışan) sürümden geçiliyorsa açık sayfayı bir kez yenile ki yeni oyun hemen gelsin.
  // (Etkinleşme bittikten sonra yapılır; içeride beklenirse sayfa kilitlenir.)
  done.then(upgraded => {
    if (!upgraded) return;
    setTimeout(() => {
      self.clients.matchAll({ type: "window" })
        .then(wins => wins.forEach(w => { try { w.navigate(w.url).catch(() => {}); } catch (e) {} }))
        .catch(() => {});
    }, 50);
  }).catch(() => {});
});

function fromNetwork(request) {
  return fetch(request).then(response => {
    if (response && response.ok && response.type === "basic") {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
    }
    return response;
  });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const net = fromNetwork(request);
    net.catch(() => {});
    // İnternet çok yavaşsa 6 saniye sonra önbellekteki sürümü aç.
    const slow = new Promise(resolve => setTimeout(resolve, 6000, null));
    try {
      const r = await Promise.race([net, slow]);
      if (r) return r;
    } catch (e) {}
    const cached = await caches.match(request, { ignoreSearch: request.mode === "navigate" })
      || (request.mode === "navigate" ? await caches.match("./index.html") : null);
    if (cached) return cached;
    return net; // önbellekte yoksa internet cevabını beklemeye devam et
  })());
});
