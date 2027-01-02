'use strict';
const CACHE = 'cora-shell-v71';
const ESPERA = 1200;
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'playfair.ttf', 'fontes/gabarito.woff2', 'fontes/familjen-grotesk-600.woff2', 'entrar-dia.webp', 'entrar-noite.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/') || url.pathname.includes('/ocr/')) return;
  const rede = fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  e.waitUntil(rede.catch(() => { }));
  const demorou = new Promise((ok) => { setTimeout(() => caches.match(req).then((hit) => { if (hit) ok(hit); }), ESPERA); });
  e.respondWith(
    Promise.race([rede, demorou]).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined)).then((r) => r || Response.error()))
  );
});

self.addEventListener('push', (e) => {
  let a = {};
  try { a = e.data.json(); } catch { a = {}; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(a.titulo || 'Cora', { body: a.texto || '', tag: a.tag, icon: 'icon-192.png', data: { ir: a.ir || '' } }),
    a.tag !== 'ligados' && 'setAppBadge' in navigator ? navigator.setAppBadge().catch(() => { }) : null
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ir = (e.notification.data && e.notification.data.ir) || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    if (!l[0]) return self.clients.openWindow(ir ? './?ir=' + encodeURIComponent(ir) : './');
    l[0].postMessage({ ir });
    return l[0].focus();
  }));
});
