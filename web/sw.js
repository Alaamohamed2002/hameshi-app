/* هامشي — عامل الخدمة.
   وظيفته الوحيدة: يخلي التطبيق يفتح من غير نت.
   - الملفات الساكنة بس (CSS/JS/assets) هي اللي بتتخزن. مفيش أي بيانات نوتات هنا.
   - صفحة التطبيق بتتجاب من الشبكة الأول دايمًا لما يكون فيه نت.
   - صفحة الدخول أو أي تحويل مابيتخزنوش أبدًا: الكاش بيتحط على مفتاح خاص بالشل بس.
   - لو النسخة اتغيّرت، الكاش القديم بيتمسح. ولو احتجنا نوقف العامل: رسالة KILL. */
const VERSION = '4';
const CACHE = 'hameshi-shell-v' + VERSION;
const SHELL_KEY = '/__app-shell';
const OFFLINE_URL = '/assets/offline.html';
const PRECACHE = [OFFLINE_URL, '/manifest.webmanifest',
                  '/assets/icons/icon-192.png', '/assets/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => undefined)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'KILL') {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
    })());
  }
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
});

function isPrivate(url) {
  return url.pathname.startsWith('/api/') ||
         url.pathname.startsWith('/accounts/') ||
         url.pathname.startsWith('/admin/');
}

function isStatic(url) {
  return /^\/(CSS|JS|assets|vendor)\//.test(url.pathname);
}

async function appShell() {
  const cache = await caches.open(CACHE);
  return (await cache.match(SHELL_KEY)) || (await cache.match(OFFLINE_URL)) || null;
}

async function networkFirstPage(request) {
  try {
    const res = await fetch(request, { credentials: 'same-origin' });
    const type = (res.headers.get('content-type') || '');
    const samePath = new URL(res.url).pathname === '/';
    if (res.ok && !res.redirected && samePath && type.indexOf('text/html') > -1) {
      const cache = await caches.open(CACHE);
      cache.put(SHELL_KEY, res.clone()).catch(() => undefined);
    }
    return res;
  } catch (e) {
    const hit = await appShell();
    if (hit) return hit;
    return new Response('', { status: 503, statusText: 'offline' });
  }
}

async function cacheFirstAsset(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  const network = fetch(request).then((res) => {
    if (res && res.ok && !res.redirected) cache.put(request, res.clone()).catch(() => undefined);
    return res;
  }).catch(() => null);
  if (hit) { network.catch(() => {}); return hit; }
  const res = await network;
  if (res) return res;
  return new Response('', { status: 504, statusText: 'offline' });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isPrivate(url)) return;
  if (request.mode === 'navigate') { event.respondWith(networkFirstPage(request)); return; }
  if (isStatic(url)) { event.respondWith(cacheFirstAsset(request)); return; }
  event.respondWith(fetch(request).catch(() => caches.match(request).then((h) => h || new Response('', { status: 504 }))));
});
