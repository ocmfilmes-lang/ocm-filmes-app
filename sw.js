// Cache simples: tenta a rede primeiro e usa o cache quando estiver offline.
const CACHE = 'ocm-v35';
const VIDEOS = 'ocm-abertura-1'; // vídeos da abertura: ficam guardados entre versões
const MP4 = ['abertura/ocm-em-pe.mp4', 'abertura/ocm-deitado.mp4'];
const SHELL = ['./', 'index.html', 'styles.css', 'inicio.css', 'telas.css', 'app.js', 'abertura.js', 'manifest.webmanifest', 'icons/icon-180.png?v=30', 'icons/icon.svg?v=30',
  'abertura/ocm-fim-em-pe.jpg', 'abertura/ocm-fim-deitado.jpg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  caches.open(VIDEOS).then((c) => Promise.all(MP4.map((u) => c.match(u).then((r) => r || c.add(u))))).catch(() => {});
  self.skipWaiting();
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== VIDEOS && !k.startsWith('ocm-capas')).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (/\/abertura\/[^/]+\.mp4$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(VIDEOS).then((c) => c.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((n) => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});

// Notificações (prazos do dia)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'OCM Filmes', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) { if ('focus' in w) { w.navigate?.(url); return w.focus(); } }
    return self.clients.openWindow(url);
  }));
});
