/* the v2 shell, kept on the device so the page still opens with no connection.
   The API is never cached: her notes are always the server's, and writes queue in the page. */
const C = 'hameshi-v2-3';
const SHELL = ['/', '/JS/export.js', '/JS/v2-extras.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.indexOf('hameshi-v2-') === 0 && k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  let u;
  try { u = new URL(r.url); } catch (err) { return; }
  if (u.origin !== self.location.origin) return;
  if (u.pathname.indexOf('/api/') === 0) return;

  if (r.mode === 'navigate' && (u.pathname === '/' || u.pathname === '/index.html')) {
    e.respondWith(
      fetch(r).then(res => {
        const cp = res.clone();
        caches.open(C).then(c => c.put('/', cp)).catch(() => {});
        return res;
      }).catch(() => caches.match('/').then(hit => hit || new Response(
        '<!doctype html><meta charset="utf-8"><title>Hameshi</title>' +
        '<body style="margin:0;display:grid;place-items:center;height:100vh;background:#171413;color:#fff0df;' +
        'font:16px Inter,system-ui,sans-serif;text-align:center"><div><h1 style="font-weight:800">Hameshi</h1>' +
        '<p>No connection right now. Open this page once online and it will work offline.</p></div></body>',
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))
    );
    return;
  }

  if (u.pathname.indexOf('/JS/') === 0 || u.pathname.indexOf('/CSS/') === 0) {
    /* a file on the device answers at once, and the fresh copy is fetched behind it */
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => {
        const cp = res.clone();
        caches.open(C).then(c => c.put(r, cp)).catch(() => {});
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});
