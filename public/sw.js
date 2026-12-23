'use strict';
// Service worker do Lumière: guarda só os arquivos do app (HTML, CSS, JS, ícones) para abrir rápido
// e abrir mesmo sem internet. Nunca guarda respostas de /api/, que têm dados financeiros.
const CACHE = 'lumiere-shell-v23';
const SHELL = ['./', 'index.html', 'styles.css', 'calc.js', 'exportar.js', 'armazenamento.js', 'servicos.js', 'ilustracoes.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'playfair.ttf'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  // Rede primeiro (o app sempre atualiza); se estiver sem internet, usa o que foi guardado.
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined)).then((r) => r || Response.error()))
  );
});
