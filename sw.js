/* Miause servis çalışanı: oyunu telefona uygulama gibi kurar ve internet yokken de açar.
   Oyun sayfası her açılışta önce internetten istenir (yeni sürüm hemen gelsin), internet yoksa kayıtlı kopya açılır. */
const CACHE = 'miause-v25';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('miause-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function netFirst(req, key) {
  return fetch(req).then(r => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(key || req, c)); } return r; })
    .catch(() => caches.match(key || req).then(r => r || caches.match('./index.html') || caches.match('./')));
}
function staleRevalidate(req) {
  return caches.open(CACHE).then(ca => ca.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) ca.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (req.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html')) { e.respondWith(netFirst(req, './index.html')); return; }
    e.respondWith(netFirst(req)); return;
  }
  /* bağlantı kitaplığı (Supabase) gibi sabit dosyalar: önce kayıtlı kopya, arkada güncelle */
  if (u.hostname === 'cdn.jsdelivr.net' || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(staleRevalidate(req)); return; }
  /* Supabase verileri, YouTube, Spotify vb.: her zaman internetten */
});
