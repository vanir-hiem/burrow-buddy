// Burrow Buddy phone app: keeps the app shell so it opens (and says "can't reach Burrow Buddy") even when Homebase is off.
// Live data (/api) is never cached.
const CACHE = 'burrow-shell-8';
const SHELL = ['/', '/burrow-ui.css', '/skin-osrs.css', '/phone.css', '/glass.css', '/skins.js', '/phone.js', '/head.png', '/icon-180.png', '/assets/fonts/runescape-uf-fixed.ttf', '/fonts/atkinson-400.woff2', '/fonts/atkinson-700.woff2', '/fonts/literata.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/manifest.webmanifest') return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && SHELL.includes(u.pathname)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(u.pathname, copy)); } return r; })
    .catch(() => caches.match(u.pathname === '/' || u.pathname === '/index.html' ? '/' : u.pathname).then(r => r || Response.error())));
});
