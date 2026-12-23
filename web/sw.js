/* هامشي — عامل الخدمة: يخلي التطبيق يفتح من غير نت على الموبايل.
   الصفحة بتتجاب من الشبكة الأول (عشان أي تحديث يوصل فورًا)، ولو مفيش نت بترجع من الكاش.
   الملفات بتتخدم من الكاش وبتتحدث في الخلفية. */
const CACHE = 'hameshi-v1';
// مش بنحط '/' هنا: لو الصفحة اتجابت وهي مش مسجّلة دخول، الكاش هيمسك صفحة الدخول.
// الصفحة نفسها بتتخزن أول ما تفتح وهي شغالة.
const SHELL = ['/manifest.webmanifest', '/assets/icons/icon-192.png', '/assets/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    // بنحفظ صفحة التطبيق مرة واحدة وقت التنشيط، بشرط إنها هي الصفحة فعلًا
    // ومش صفحة الدخول (لو اتحوّلت لصفحة تانية مش بنخزنها).
    try {
      const cache = await caches.open(CACHE);
      const response = await fetch(new Request('/', { cache: 'reload', credentials: 'same-origin' }));
      if (response && response.ok && !response.redirected) await cache.put('/', response.clone());
    } catch (e) { /* مفيش نت دلوقتي: الصفحة هتتخزن أول ما تتفتح */ }
    await self.clients.claim();
  })());
});

function isApi(url) {
  return url.pathname.startsWith('/api/') ||
         url.pathname.startsWith('/accounts/') ||
         url.pathname.startsWith('/admin/');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isApi(url)) return;                       // الحساب والنوتات: شبكة بس، مفيش كاش

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('/', copy)).catch(() => undefined);
          return response;
        })
        .catch(() => caches.match('/').then((hit) => hit || caches.match(request)))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => hit);
      return hit || network;
    })
  );
});
