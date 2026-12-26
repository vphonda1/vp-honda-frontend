// my-sw.js — 📱 ग्राहक ऐप की सूचना 🆕 (scope: /my/). स्टाफ़ वाले ऐप का service-worker.js इससे अलग है.
// ग्राहक का कोई data फ़ोन के cache में नहीं रखता. सिर्फ़ internet न होने पर ऐप का ढाँचा खुले, इतना ही.
const V = 'vpc-v1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => Promise.all(['/my/index.html', '/logo.png'].map(x => c.add(x).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('vpc-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// 🆕 📶 पन्ना खोलते समय internet एक पल को टूटे और फ़ोन में रखी प्रति भी न हो, तो पहले यहाँ से "कुछ नहीं" लौटता था
//    और iPhone "Safari can't open the page … Returned response is null" दिखाता था. अब हमेशा कुछ लौटता है:
//    ताज़ा पन्ना → फ़ोन में रखी प्रति → एक और कोशिश → "फिर से कोशिश हो रही है" वाला पन्ना, जो ख़ुद खुल जाता है.
const clean = r => (r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r);      // Safari मुड़ा हुआ जवाब नहीं लेता
const WAIT_PAGE = `<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V P HONDA</title></head><body style="margin:0;background:#f4f5f8;color:#17202e;font-family:system-ui,sans-serif;text-align:center;padding:28vh 24px 0"><div style="font-size:44px">📶</div><h1 style="font-size:20px;margin:12px 0 6px">internet धीमा है या बंद है</h1><p style="font-size:16px;line-height:1.5;margin:0 0 20px">फिर से कोशिश हो रही है, अपने-आप खुल जाएगा।</p><button onclick="location.reload()" style="font:700 17px system-ui;background:#c8102e;color:#fff;border:0;border-radius:12px;padding:14px 26px">🔄 अभी खोलें</button><script>addEventListener('online',function(){location.reload()});setTimeout(function(){location.reload()},6000)</script></body></html>`;
async function openPage(request, shell, keep) {
  try { const r = clean(await fetch(request)); keep?.(r); return r; } catch { /* नीचे देखें */ }
  const old = await caches.match(shell).catch(() => null); if (old) return clean(old);
  await new Promise(ok => setTimeout(ok, 800));
  try { const r = clean(await fetch(request.url, { cache: 'no-store', credentials: 'same-origin' })); keep?.(r); return r; } catch { /* अब भी नहीं */ }
  return new Response(WAIT_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(openPage(e.request, '/my/index.html', r => { if (r.ok && u.pathname === '/my/') { const c2 = r.clone(); caches.open(V).then(c => c.put('/my/index.html', c2)).catch(() => {}); } })); return; }
  if (u.pathname.startsWith('/assets/') || u.pathname === '/index.html') e.respondWith((async () => { const c = await caches.open(V), old = await c.match(e.request); if (old && u.pathname !== '/index.html') return old; try { const r = await fetch(e.request); if (r.ok && !(u.pathname.startsWith('/assets/') && (r.headers.get('content-type') || '').includes('text/html'))) { c.put(e.request, r.clone()); const ks = await c.keys(); if (ks.length > 40) await Promise.all(ks.slice(2, ks.length - 38).map(k => c.delete(k))); } return r; } catch (x) { if (old) return old; throw x; } })());
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let d = {}; try { d = e.data.json(); } catch { /* ख़ाली */ } const url = d.url || '/my/', cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); cs.filter(c => new URL(c.url).pathname.startsWith('/my')).forEach(c => c.postMessage({ type: 'PUSH', url }));
  await self.registration.showNotification(d.title || 'V P HONDA', { body: d.body || '', icon: '/icons/icon-192x192.png', badge: '/icons/icon-96x96.png', tag: d.tag || `vpc-${Date.now()}`, renotify: true, vibrate: d.call ? [500, 200, 500, 200, 500, 200, 500] : [200, 100, 200], requireInteraction: !!d.call, data: { url } });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); const url = String(e.notification.data?.url || '/my/'); const to = url.startsWith('/my') ? url : '/my/'; e.waitUntil((async () => { const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = cs.find(x => new URL(x.url).pathname.startsWith('/my')); if (c) { await c.focus(); c.postMessage({ type: 'GO', url: to }); } else await self.clients.openWindow(to); })()); });
