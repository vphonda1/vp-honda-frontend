// my-sw.js — 📱 ग्राहक ऐप की सूचना 🆕 (scope: /my/). स्टाफ़ वाले ऐप का service-worker.js इससे अलग है.
// ग्राहक का कोई data फ़ोन के cache में नहीं रखता. सिर्फ़ internet न होने पर ऐप का ढाँचा खुले, इतना ही.
const V = 'vpc-v1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(['/my/index.html', '/logo.png'])).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('vpc-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('/my/index.html'))); return; }
  if (u.pathname.startsWith('/assets/') || u.pathname === '/index.html') e.respondWith((async () => { const c = await caches.open(V), old = await c.match(e.request); if (old && u.pathname !== '/index.html') return old; try { const r = await fetch(e.request); if (r.ok && !(u.pathname.startsWith('/assets/') && (r.headers.get('content-type') || '').includes('text/html'))) { c.put(e.request, r.clone()); const ks = await c.keys(); if (ks.length > 40) await Promise.all(ks.slice(2, ks.length - 38).map(k => c.delete(k))); } return r; } catch (x) { if (old) return old; throw x; } })());
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let d = {}; try { d = e.data.json(); } catch { /* ख़ाली */ } const url = d.url || '/my/', cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); cs.filter(c => new URL(c.url).pathname.startsWith('/my')).forEach(c => c.postMessage({ type: 'PUSH', url }));
  await self.registration.showNotification(d.title || 'V P HONDA', { body: d.body || '', icon: '/icons/icon-192x192.png', badge: '/icons/icon-96x96.png', tag: d.tag || `vpc-${Date.now()}`, renotify: true, vibrate: d.call ? [500, 200, 500, 200, 500, 200, 500] : [200, 100, 200], requireInteraction: !!d.call, data: { url } });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); const url = String(e.notification.data?.url || '/my/'); const to = url.startsWith('/my') ? url : '/my/'; e.waitUntil((async () => { const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = cs.find(x => new URL(x.url).pathname.startsWith('/my')); if (c) { await c.focus(); c.postMessage({ type: 'GO', url: to }); } else await self.clients.openWindow(to); })()); });
