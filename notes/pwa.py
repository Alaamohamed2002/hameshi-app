# -*- coding: utf-8 -*-
"""PWA pieces for the /new/ build: manifest, service worker, client script.

The new UI gets its own manifest and its own service worker scoped to /new/,
so installing the app opens the new build and never touches the old pages.
"""

import json

from django.http import HttpResponse, JsonResponse

MANIFEST = {
    "id": "/new/",
    "name": "هامشي — دفترك الشخصي",
    "short_name": "هامشي",
    "description": "دفتر واحد لكل أفكارك: نوتات، قوالب، وبلوكات تقدم — براحة للعين ومساحة تتنفّس.",
    "lang": "ar",
    "dir": "rtl",
    "start_url": "/new/",
    "scope": "/new/",
    "display": "standalone",
    "display_override": ["standalone", "minimal-ui"],
    "orientation": "any",
    "background_color": "#f3e7d6",
    "theme_color": "#c26a12",
    "categories": ["productivity", "utilities"],
    "icons": [
        {"src": "/assets/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "/assets/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "/assets/icons/maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
        {"src": "/assets/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}


def manifest(request):
    body = json.dumps(MANIFEST, ensure_ascii=False)
    resp = HttpResponse(body, content_type="application/manifest+json")
    resp["Cache-Control"] = "public, max-age=300"
    return resp


SW = r"""
/* هامشي — عامل خدمة الواجهة الجديدة (/new/).
   بيخلي التطبيق يفتح من غير نت، وبيسيب أي حاجة بتاعة الحساب أو الـAPI على الشبكة.
   الصفحات: الشبكة الأول، ولو مفيش نت نرجّع آخر نسخة متخزنة.
   الملفات الساكنة: الكاش الأول. */
const VERSION = 'new-4';
const CACHE = 'hameshi-new-v' + VERSION;
const SHELL = ['/new/', '/new/login/', '/new/notes/', '/new/editor/', '/new/settings/',
               '/assets/icons/icon-192.png', '/assets/icons/icon-512.png'];

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    for (const u of SHELL) {
      try {
        const res = await fetch(new Request(u, {credentials: 'same-origin', redirect: 'follow'}));
        if (res && (res.ok || res.type === 'opaqueredirect')) {
          await cache.put(new Request(u), res.clone());
          if (res.url) { try { await cache.put(new Request(res.url), res.clone()); } catch (e) {} }
        }
      } catch (e) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('message', function (event) {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'KILL') {
    event.waitUntil((async function () {
      const keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      await self.registration.unregister();
    })());
  }
});

function isStatic(url) {
  return /^\/(CSS|JS|assets|vendor)\//.test(url.pathname);
}
function isPrivate(url) {
  return url.pathname.indexOf('/api/') === 0 ||
         url.pathname.indexOf('/accounts/') === 0 ||
         url.pathname.indexOf('/admin/') === 0;
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (isPrivate(url)) return;
  if (url.pathname.indexOf('/new/') !== 0) return;

  if (isStatic(url)) {
    event.respondWith((async function () {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        return hit || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async function () {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req, {credentials: 'same-origin'});
      if (res && res.ok) {
        cache.put(req, res.clone());
        if (res.url) { try { cache.put(new Request(res.url), res.clone()); } catch (e) {} }
      }
      return res;
    } catch (e) {
      /* مفيش نت: نرجّع الصفحة نفسها لو متخزنة، بأي شكل من أشكال العنوان */
      let hit = await cache.match(req, {ignoreSearch: true});
      if (hit) return hit;
      const bare = new URL(req.url);
      bare.search = '';
      hit = await cache.match(bare.href, {ignoreSearch: true});
      if (hit) return hit;
      for (const u of ['/new/login/', '/new/', '/new/notes/', '/new/editor/']) {
        hit = await cache.match(u, {ignoreSearch: true});
        if (hit) return hit;
      }
      /* آخر أمل: أي صفحة HTML متخزنة من /new/ */
      const keys = await cache.keys();
      for (const k of keys) {
        if (new URL(k.url).pathname.indexOf('/new/') !== 0) continue;
        const r = await cache.match(k);
        if (r && ((r.headers.get('content-type') || '').indexOf('text/html') >= 0)) return r;
      }
      return new Response('Hameshi is offline', {status: 503, headers: {'Content-Type': 'text/plain'}});
    }
  })());
});
"""


def service_worker(request):
    resp = HttpResponse(SW, content_type="application/javascript")
    resp["Service-Worker-Allowed"] = "/new/"
    resp["Cache-Control"] = "no-cache"
    return resp


CLIENT_JS = r"""
/* هامشي — عميل الـPWA: تسجيل العامل، زر التثبيت، وحفظ التعديلات وقت انقطاع النت. */
(function () {
  'use strict';
  var AR = (document.documentElement.getAttribute('lang') === 'ar');
  var T = function (ar, en) { return AR ? ar : en; };

  /* ---------- تسجيل عامل الخدمة ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/new/sw.js', {scope: '/new/'}).catch(function () {});
    });
  }

  /* ---------- زر التثبيت ---------- */
  var installEvt = null, chip = null;
  function makeChip() {
    if (chip) return chip;
    chip = document.createElement('button');
    chip.type = 'button';
    chip.id = 'pwaChip';
    chip.style.cssText = 'position:fixed;inset-inline-start:16px;bottom:16px;z-index:9999;border:0;border-radius:999px;' +
      'padding:10px 16px;font:600 13px/1 "Segoe UI",Tahoma,sans-serif;cursor:pointer;' +
      'background:#c26a12;color:#fff;box-shadow:0 10px 24px #7a4d1f40;display:none';
    document.body.appendChild(chip);
    return chip;
  }
  function showInstall() {
    var c = makeChip();
    c.textContent = T('ثبّت التطبيق', 'Install app');
    c.style.display = 'block';
    c.onclick = function () {
      if (!installEvt) return;
      installEvt.prompt();
      installEvt.userChoice.then(function () { installEvt = null; c.style.display = 'none'; });
    };
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    installEvt = e;
    showInstall();
  });
  window.addEventListener('appinstalled', function () {
    if (chip) chip.style.display = 'none';
    installEvt = null;
  });

  /* ---------- حالة الاتصال ---------- */
  function netChip() {
    var c = makeChip();
    if (navigator.onLine) {
      if (installEvt) { showInstall(); } else { c.style.display = 'none'; }
      return;
    }
    c.textContent = T('غير متصل — شغلك محفوظ على الجهاز', 'Offline — your work is saved here');
    c.style.background = '#8d4706';
    c.style.display = 'block';
    c.onclick = null;
  }
  window.addEventListener('online', function () { flush(); netChip(); });
  window.addEventListener('offline', netChip);

  /* ---------- طابور الحفظ ---------- */
  var QKEY = 'hameshi_offline_queue';
  function readQ() {
    try { return JSON.parse(localStorage.getItem(QKEY) || '[]'); } catch (e) { return []; }
  }
  function writeQ(q) {
    try { localStorage.setItem(QKEY, JSON.stringify(q)); } catch (e) {}
  }
  function keyOf(body) {
    try {
      var d = JSON.parse(body);
      return d.client_id || d.id || 'note';
    } catch (e) { return 'note'; }
  }
  function queue(body) {
    if (!body) return;
    var k = keyOf(body), q = readQ().filter(function (x) { return keyOf(x) !== k; });
    q.push(body);
    writeQ(q);
    pendingChip(q.length);
  }
  function pendingChip(n) {
    if (!n) { netChip(); return; }
    var c = makeChip();
    c.textContent = T('فيه تعديلات محفوظة هنا — هتترفع لما النت يرجع',
                      'Changes saved here — they upload when you are back online');
    c.style.background = '#8d4706';
    c.style.display = 'block';
    c.onclick = function () { flush(); };
  }
  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function flush() {
    var q = readQ();
    if (!q.length || !navigator.onLine) return;
    var rest = [];
    var chain = Promise.resolve();
    q.forEach(function (body) {
      chain = chain.then(function () {
        return fetch('/new/api/save/', {
          method: 'POST',
          headers: {'Content-Type': 'application/json', 'X-CSRFToken': csrf()},
          credentials: 'same-origin',
          body: body
        }).then(function (r) { if (!r.ok) rest.push(body); })
          .catch(function () { rest.push(body); });
      });
    });
    chain.then(function () {
      writeQ(rest);
      if (!rest.length) {
        pendingChip(0);
        var c = makeChip();
        c.textContent = T('اترفعت كل التعديلات', 'All changes uploaded');
        c.style.background = '#3f6b3f';
        c.style.display = 'block';
        setTimeout(function () { netChip(); }, 2600);
      } else {
        pendingChip(rest.length);
      }
    });
  }

  /* ---------- مراقبة حفظ المحرر ---------- */
  var origFetch = window.fetch;
  window.fetch = function (input, init) {
    var url = (typeof input === 'string') ? input : ((input && input.url) || '');
    var isSave = url.indexOf('/new/api/save/') >= 0;
    var body = isSave && init && init.body ? init.body : null;
    var p = origFetch.apply(this, arguments);
    if (isSave) {
      p.then(function (r) {
        if (r && r.ok) { var q = readQ().filter(function (x) { return keyOf(x) !== keyOf(body); }); writeQ(q); pendingChip(q.length); }
        else { queue(body); }
      }).catch(function () { queue(body); });
    }
    return p;
  };

  /* ---------- على التحميل ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    var q = readQ();
    if (!navigator.onLine) netChip();
    else if (q.length) pendingChip(q.length);
    setTimeout(function () { flush(); }, 1200);
  });
  window.HameshiPWA = {flush: flush, pending: function () { return readQ().length; }};
})();
"""


def client_js(request):
    resp = HttpResponse(CLIENT_JS, content_type="application/javascript")
    resp["Cache-Control"] = "no-cache"
    return resp
