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
   القاعدة الأولى: أي تنقّل جوه /new/ لازم يرجع صفحة حقيقية، مش شاشة خطأ من المتصفح.
   الشبكة الأول بمهلة قصيرة، وبعدها الكاش، وبعدها صفحة «مفيش نت» بتاعتنا. */
const VERSION = 'new-10';
const CACHE = 'hameshi-new-v' + VERSION;
const NAV_TIMEOUT = 5000;

/* صفحات التطبيق اللي بتتفتح وهي مسجّلة الدخول — بتتحضّر أول ما العامل يتثبت */
/* بس صفحة الدخول والأيقونات: صفحاتها المسجّلة مش بتتحضّر هنا،
   عشان ما تفضلش مقروءة من الكاش على جهاز مشترك بعد الخروج. */
const SHELL = ['/new/login/', '/assets/icons/icon-192.png', '/assets/icons/icon-512.png'];

const OFFLINE_HTML = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>هامشي — مفيش نت</title><style>' +
  'html,body{height:100%;margin:0}' +
  'body{display:grid;place-items:center;background:#f6ecdc;color:#2b2118;' +
  'font-family:"Cairo","Segoe UI",Tahoma,sans-serif;text-align:center;padding:24px}' +
  '.c{max-width:380px}.b{font-family:"Baloo 2","Cairo",sans-serif;font-weight:800;font-size:26px;margin:0 0 6px}' +
  'p{color:#6b5844;line-height:1.7;margin:0 0 18px;font-size:15px}' +
  'button{border:0;border-radius:14px;padding:13px 22px;font:inherit;font-weight:800;font-size:16px;' +
  'background:linear-gradient(180deg,#f59a2e,#ef8317);color:#fff;cursor:pointer;box-shadow:0 10px 22px #ef831740}' +
  'svg{width:54px;height:54px;color:#c26a12;margin:0 0 10px}' +
  '</style></head><body><div class="c">' +
  '<svg viewBox="0 0 24 24" fill="none"><path d="M12 6.4C9.6 4.5 6.4 4 3.4 4.7v13.6c3-.7 6.2-.2 8.6 1.7 2.4-1.9 5.6-2.4 8.6-1.7V4.7C17.6 4 14.4 4.5 12 6.4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6.4v13.6" stroke="currentColor" stroke-width="1.7"/></svg>' +
  '<p class="b">مفيش نت دلوقتي</p>' +
  '<p>الصفحة اللي طلبتيها مش متخزنة على الجهاز. أي حاجة كتبتيها محفوظة هنا، وهتترفع لوحدها أول ما النت يرجع.</p>' +
  '<button onclick="location.reload()">جرّبي تاني</button>' +
  '</div></body></html>';

function offlineResponse() {
  return new Response(OFFLINE_HTML, {status: 200, headers: {'Content-Type': 'text/html; charset=utf-8'}});
}
function withTimeout(promise, ms) {
  return new Promise(function (resolve, reject) {
    const t = setTimeout(function () { reject(new Error('timeout')); }, ms);
    promise.then(function (v) { clearTimeout(t); resolve(v); },
                 function (e) { clearTimeout(t); reject(e); });
  });
}
async function putSafe(cache, key, res) {
  try { await cache.put(typeof key === 'string' ? new Request(key) : key, res); } catch (e) {}
}
function isHtml(res) {
  return !!res && ((res.headers.get('Content-Type') || '').indexOf('text/html') >= 0);
}

/* ملفات الصفحة نفسها (سكربتات وستايلات) بتتحضّر مع الصفحة،
   عشان صفحة ما اتفتحتش أونلاين قبل كده تشتغل برضه وهي مقفولة. */
async function cacheSubresources(cache, html, base) {
  const urls = new Set();
  const re = /<(?:script|link)[^>]+?(?:src|href)=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const u = m[1];
    if (!u || u.indexOf('//') === 0 || /^(data:|mailto:|#|javascript:)/i.test(u)) continue;
    try {
      const abs = new URL(u, base);
      if (abs.origin !== self.location.origin) continue;
      if (!/^\/(JS|CSS|assets|vendor)\//.test(abs.pathname) && abs.pathname.indexOf('/new/') !== 0) continue;
      urls.add(abs.href);
    } catch (e) {}
  }
  for (const u of urls) {
    try {
      const r = await fetch(new Request(u, {credentials: 'same-origin'}));
      if (r && r.ok) await putSafe(cache, u, r.clone());
    } catch (e) {}
  }
}

/* التثبيت: نجهّز صفحات التطبيق اللي بتتفتح بعد الدخول.
   لو الصفحة ردّت بتحويل على صفحة الدخول (يعني مش مسجّلة دخول) مش بنخزّنها باسمها. */
self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(CACHE);
    for (const u of SHELL) {
      try {
        const res = await fetch(new Request(u, {credentials: 'same-origin', redirect: 'follow'}));
        if (!res) continue;
        const bounced = res.redirected && res.url.indexOf('/new/login/') >= 0 && u.indexOf('/new/login/') < 0;
        if (res.ok && !bounced) {
          await putSafe(cache, u, res.clone());
          if (res.url && res.url !== u) await putSafe(cache, res.url, res.clone());
          try {
            const html = await res.clone().text();
            await cacheSubresources(cache, html, res.url || u);
          } catch (e) {}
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
  if (data.type === 'PURGE') {
    event.waitUntil((async function () {
      const keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
      const clients = await self.clients.matchAll({type: 'window'});
      clients.forEach(function (c) { c.postMessage({type: 'PURGED'}); });
    })());
  }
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

/* الترتيب الذكي للصفحة البديلة: صفحة من نفس نوع اللي اتطلبت */
function fallbacks(pathname) {
  if (pathname.indexOf('/new/editor/') === 0 || pathname.indexOf('/new/note/') === 0)
    return ['/new/editor/', '/new/notes/', '/new/'];
  if (pathname.indexOf('/new/workspace') === 0)
    return ['/new/workspaces/', '/new/'];
  if (pathname.indexOf('/new/settings') === 0)
    return ['/new/settings/', '/new/'];
  if (pathname.indexOf('/new/favorites') === 0)
    return ['/new/favorites/', '/new/notes/', '/new/'];
  if (pathname.indexOf('/new/trash') === 0)
    return ['/new/trash/', '/new/notes/', '/new/'];
  if (pathname.indexOf('/new/tags') === 0)
    return ['/new/tags/', '/new/notes/', '/new/'];
  if (pathname.indexOf('/new/notes') === 0)
    return ['/new/notes/', '/new/'];
  if (pathname.indexOf('/new/login') === 0)
    return ['/new/login/', '/new/'];
  return ['/new/', '/new/notes/', '/new/editor/', '/new/login/'];
}

async function findPage(cache, url) {
  let hit = null;
  try { hit = await cache.match(url.href); } catch (e) {}
  if (isHtml(hit)) return hit;
  try { hit = await cache.match(url.href, {ignoreSearch: true}); } catch (e) {}
  if (isHtml(hit)) return hit;
  const bare = new URL(url.href); bare.search = '';
  try { hit = await cache.match(bare.href, {ignoreSearch: true}); } catch (e) {}
  if (isHtml(hit)) return hit;
  for (const u of fallbacks(url.pathname)) {
    try { hit = await cache.match(u, {ignoreSearch: true}); } catch (e) {}
    if (isHtml(hit)) return hit;
  }
  /* آخر أمل: أي صفحة HTML متخزنة من /new/ */
  try {
    const keys = await cache.keys();
    for (const k of keys) {
      const p = new URL(k.url).pathname;
      if (p.indexOf('/new/') !== 0) continue;
      const r = await cache.match(k);
      if (isHtml(r)) return r;
    }
  } catch (e) {}
  return null;
}

/* تحديث في الخلفية: الصفحة اللي اتقدمت من الكاش بتتجدد لو النت موجود */
async function revalidate(req, cache) {
  try {
    const res = await withTimeout(fetch(req, {credentials: 'same-origin'}), 12000);
    if (res && res.ok) {
      const bounced = res.redirected && res.url.indexOf('/new/login/') >= 0 &&
                      req.url.indexOf('/new/login/') < 0;
      if (!bounced) {
        await putSafe(cache, req, res.clone());
        if (res.url && res.url !== req.url) await putSafe(cache, res.url, res.clone());
      }
    }
  } catch (e) {}
}

/* الكاش الأول دايمًا: التطبيق بيفتح من الجهاز، والنت بيجيب آخر نسخة في الخلفية.
   كده صفحة محمّلة قبل كده مستحيل تقول «مفيش نت» لمجرد إن النت بطيء. */
async function navStrategy(req, url) {
  const cache = await caches.open(CACHE);
  let hit = null;
  try { hit = await cache.match(req); } catch (e) {}
  if (!hit) { try { hit = await cache.match(req, {ignoreSearch: true}); } catch (e) {} }
  if (isHtml(hit)) {
    revalidate(req, cache);
    return hit;
  }
  try {
    const res = await withTimeout(fetch(req, {credentials: 'same-origin'}), NAV_TIMEOUT);
    if (res && res.ok) {
      await putSafe(cache, req, res.clone());
      if (res.url && res.url !== req.url) await putSafe(cache, res.url, res.clone());
      try {
        const html = await res.clone().text();
        cacheSubresources(cache, html, res.url || req.url);
      } catch (e) {}
      return res;
    }
    if (res && res.status >= 500) {
      const fb = await findPage(cache, url);
      if (fb) return fb;
    }
    return res || offlineResponse();
  } catch (e) {
    const fb = await findPage(cache, url);
    return fb || offlineResponse();
  }
}

async function staticStrategy(req) {
  const cache = await caches.open(CACHE);
  let hit = null;
  try { hit = await cache.match(req); } catch (e) {}
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && res.ok) await putSafe(cache, req, res.clone());
    return res;
  } catch (e) {
    /* مفيش نت: نفس الملف بنسخة ?v قديمة أحسن من مفيش */
    try { hit = await cache.match(req, {ignoreSearch: true}); } catch (e2) {}
    if (hit) return hit;
    return new Response('', {status: 504, headers: {'Content-Type': 'text/plain'}});
  }
}

/* رد الـAPI: بنفرّق بين تلات حالات، لأن «مفيش نت» و«الجلسة خلصت» و«النت بطيء» مش حاجة واحدة.
   - جلسة خلصت: السيرفر حوّل الطلب على صفحة الدخول، أو رد 401/403.
   - بطيء: عدّت المهلة.
   - مفيش نت: الطلب نفسه فشل. */
async function apiStrategy(req) {
  var res;
  try {
    res = await withTimeout(fetch(req, {credentials: 'same-origin', redirect: 'follow'}), 8000);
  } catch (e) {
    var timedOut = e && e.message === 'timeout';
    return new Response(JSON.stringify(timedOut ? {ok: false, slow: true} : {ok: false, offline: true}),
      {status: timedOut ? 504 : 503, headers: {'Content-Type': 'application/json'}});
  }
  if (res) {
    var bounced = res.redirected && (res.url || '').indexOf('/new/login/') >= 0;
    var isHtml = ((res.headers.get('Content-Type') || '').indexOf('text/html') >= 0);
    if (bounced || isHtml) {
      return new Response(JSON.stringify({ok: false, auth: true, login: '/new/login/'}),
        {status: 401, headers: {'Content-Type': 'application/json'}});
    }
    if (res.status === 401 || res.status === 403) {
      return new Response(JSON.stringify({ok: false, auth: true, login: '/new/login/'}),
        {status: 401, headers: {'Content-Type': 'application/json'}});
    }
  }
  return res;
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;              /* الحفظ والإرسال بتروح للشبكة على طول */
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/new/') !== 0) return;

  if (url.pathname.indexOf('/new/api/') === 0) {
    event.respondWith(apiStrategy(req));
    return;
  }
  /* صفحة HTML بس هي اللي بتاخد استراتيجية الصفحات؛ أي ملف تاني (سكربت، ستايل، مانيفست، أيقونة)
     بيمشي على الكاش العادي. من غير التفرقة دي كان /new/pwa.js بيرجع صفحة HTML مكان السكربت. */
  const wantsHtml = req.mode === 'navigate' ||
                    (req.headers.get('Accept') || '').indexOf('text/html') >= 0;
  if (isStatic(url) || !wantsHtml) {
    event.respondWith(staticStrategy(req).catch(function () {
      return new Response('', {status: 504, headers: {'Content-Type': 'text/plain'}});
    }));
    return;
  }
  /* أي صفحة: ممنوع الطلب يفشل ويرجع للطقم بتاع المتصفح */
  event.respondWith(navStrategy(req, url).catch(function () { return offlineResponse(); }));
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
      navigator.serviceWorker.register('/new/sw.js', {scope: '/new/', updateViaCache: 'none'})
        .then(function (reg) {
          try { reg.update(); } catch (e) {}
          /* لو نسخة جديدة من العامل مسكت الصفحة، نعمل reload مرة واحدة بس
             عشان التحديث يوصلها لوحدها من غير ما تمسح أي حاجة */
          var reloaded = false;
          navigator.serviceWorker.addEventListener('controllerchange', function () {
            if (reloaded) return;
            reloaded = true;
            try { location.reload(); } catch (e) {}
          });
        })
        .catch(function () {});
    });
  }

  /* ---------- زر التثبيت ---------- */
  var installEvt = null, chip = null;
  /* زرار الحالة / التثبيت: على اللابتوب بيقف جنب الشريط مش فوقه،
     وعلى الموبايل بينزل جوه الشريط نفسه كأيقونة — عشان ما يغطّيش المحتوى. */
  function chipCss() {
    if (document.getElementById('pwaChipCss')) return;
    var st = document.createElement('style');
    st.id = 'pwaChipCss';
    st.textContent =
      '#pwaChip{position:fixed;z-index:9999;border:0;border-radius:999px;padding:10px 16px;' +
      'font:600 13px/1 "Segoe UI",Tahoma,sans-serif;cursor:pointer;background:#c26a12;color:#fff;' +
      'box-shadow:0 10px 24px #7a4d1f40;display:none;max-width:calc(100vw - 32px);' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '@media (min-width:861px){#pwaChip{inset-inline-start:calc(var(--sbw, 326px) + 34px);bottom:18px}}' +
      '@media (max-width:860px){#pwaChip{inset-inline-start:12px;bottom:12px;padding:9px 13px;font-size:12px}}' +
      '#pwaChip.in-rail{position:static;inset:auto;margin:8px auto 2px;width:30px;height:30px;padding:0;' +
      'box-sizing:border-box;border-radius:10px;font-size:15px;line-height:30px;text-align:center;box-shadow:0 6px 14px #7a4d1f33}';
    document.head.appendChild(st);
  }
  function makeChip() {
    if (chip) return chip;
    chipCss();
    chip = document.createElement('button');
    chip.type = 'button';
    chip.id = 'pwaChip';
    document.body.appendChild(chip);
    return chip;
  }
  function placeChip(c) {
    if (!c) return;
    var mobile = window.matchMedia('(max-width:860px)').matches;
    var sb = document.querySelector('.sb');
    var full = c.getAttribute('data-label') || c.textContent || '';
    if (!c.getAttribute('data-label')) c.setAttribute('data-label', full);
    if (mobile && sb) {
      var foot = sb.querySelector('.sbfoot') || sb;
      if (c.parentNode !== foot) foot.appendChild(c);
      c.classList.add('in-rail');
      c.textContent = '⤓';
      c.title = full;
      c.setAttribute('aria-label', full);
    } else {
      if (c.parentNode !== document.body) document.body.appendChild(c);
      c.classList.remove('in-rail');
      if (full) c.textContent = full;
      c.title = '';
    }
  }
  window.addEventListener('resize', function () { if (chip) placeChip(chip); });
  function showInstall() {
    var c = makeChip();
    c.textContent = T('ثبّت التطبيق', 'Install app');
    c.setAttribute('data-label', c.textContent);
    c.style.background = '#c26a12';
    c.style.display = 'block';
    c.onclick = function () {
      if (!installEvt) return;
      installEvt.prompt();
      installEvt.userChoice.then(function () { installEvt = null; c.style.display = 'none'; });
    };
    placeChip(c);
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

  /* ---------- حالة التطبيق: مفيش نت / الجلسة خلصت / النت بطيء / شغل مستني ----------
     تلات حاجات مختلفة تمامًا، وكل واحدة ليها كلام مختلف. ما ينفعش نقول «أوفلاين»
     لمجرد إن الجلسة خلصت أو الطلب اتأخر. */
  var appState = {auth: false, slow: false, slowT: null};
  function paintChip() {
    var c = makeChip();
    if (appState.auth) {
      setChipText(c, T('الجلسة خلصت — سجّلي الدخول تاني', 'Session ended — sign in again'));
      c.style.background = '#a33b2a';
      c.style.display = 'block';
      c.onclick = function () {
        location.href = '/new/login/?next=' + encodeURIComponent(location.pathname + location.search);
      };
      return;
    }
    if (appState.slow) {
      setChipText(c, T('النت بطيء… بنحاول تاني', 'The connection is slow — retrying'));
      c.style.background = '#6b5644';
      c.style.display = 'block';
      c.onclick = function () { appState.slow = false; paintChip(); location.reload(); };
      return;
    }
    if (!navigator.onLine) {
      setChipText(c, T('غير متصل — شغلك محفوظ على الجهاز', 'Offline — your work is saved here'));
      c.style.background = '#8d4706';
      c.style.display = 'block';
      c.onclick = null;
      return;
    }
    if (readQ().length) {
      setChipText(c, T('فيه تعديلات محفوظة هنا — هتترفع لما النت يرجع',
                        'Changes saved here — they upload when you are back online'));
      c.style.background = '#8d4706';
      c.style.display = 'block';
      c.onclick = function () { flush(); };
      return;
    }
    if (installEvt) { showInstall(); } else { c.style.display = 'none'; }
  }
  function setChipText(c, txt) {
    c.textContent = txt;
    c.setAttribute('data-label', txt);
    placeChip(c);
  }
  function netChip() { paintChip(); }
  function noteAuth() { appState.auth = true; appState.slow = false; paintChip(); }
  function noteSlow() {
    if (appState.auth) return;
    appState.slow = true;
    paintChip();
    clearTimeout(appState.slowT);
    appState.slowT = setTimeout(function () { appState.slow = false; paintChip(); }, 7000);
  }
  function noteOk() {
    appState.auth = false;
    appState.slow = false;
    paintChip();
  }
  window.addEventListener('online', function () { flush(); noteOk(); syncList(); syncState(); });
  window.addEventListener('offline', function () { paintChip(); syncState(); });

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
  function pendingChip() { paintChip(); }
  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }
  var flushing = false;
  function flush() {
    if (flushing) return;              /* مزامنة واحدة في نفس الوقت: من غير كده النوتة بتترفع مرتين */
    var q = readQ();
    if (!q.length || !navigator.onLine) return;
    flushing = true;
    var rest = [], made = [];
    var chain = Promise.resolve();
    q.forEach(function (body) {
      chain = chain.then(function () {
        var still = readQ().some(function (x) { return x === body; });
        if (!still) return;
        return fetch('/new/api/save/', {
          method: 'POST',
          headers: {'Content-Type': 'application/json', 'X-CSRFToken': csrf()},
          credentials: 'same-origin',
          body: body
        }).then(function (r) {
          if (!r.ok) { rest.push(body); return; }
          return r.json().then(function (d) { made.push({body: body, d: d}); }, function () {});
        }).catch(function () { rest.push(body); });
      });
    });
    chain.then(function () {
      writeQ(rest);
      flushing = false;
      /* نوتة جديدة اترفعت: المحرر ياخد رقمها عشان ما يعملش نوتة تانية بنفس الكلام */
      made.forEach(function (it) {
        try {
          var sent = JSON.parse(it.body);
          if (!sent.id && it.d && it.d.id && window.__edAdoptNote) window.__edAdoptNote(it.d.id);
        } catch (e) {}
      });
      document.dispatchEvent(new CustomEvent('hameshi:flushed'));
      if (!rest.length) {
        pendingChip(0);
        var c = makeChip();
        c.textContent = T('اترفعت كل التعديلات', 'All changes uploaded');
        c.style.background = '#3f6b3f';
        c.style.display = 'block';
        setTimeout(function () { netChip(); }, 2600);
        syncList();
        syncState();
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
    var isApi = url.indexOf('/new/api/') >= 0;
    var body = isSave && init && init.body ? init.body : null;
    var p = origFetch.apply(this, arguments);
    if (isApi) {
      p.then(function (r) {
        if (!r) return;
        var bounced = r.redirected && (r.url || '').indexOf('/new/login/') >= 0;
        if (bounced || r.status === 401) noteAuth();
        else if (r.status === 504) noteSlow();
        else if (r.ok) noteOk();
      }).catch(function () {});
    }
    if (isSave) {
      p.then(function (r) {
        if (r && r.ok) { var q = readQ().filter(function (x) { return keyOf(x) !== keyOf(body); }); writeQ(q); pendingChip(q.length); }
        else { queue(body); }
      }).catch(function () { queue(body); });
    }
    return p;
  };

  /* ---------- المحرر بيسأل: فيه حفظ مستني للنوتة دي؟ ---------- */
  function latest(id) {
    var q = readQ();
    if (!q.length) return null;
    var want = id ? String(id) : 'note';
    for (var i = q.length - 1; i >= 0; i--) {
      var d = null;
      try { d = JSON.parse(q[i]); } catch (e) { d = null; }
      if (!d) continue;
      var k = d.id ? String(d.id) : 'note';
      if (k === want) return d;
    }
    return null;
  }

  /* ---------- تقاعد عامل الجذر القديم ----------
     الجذر بقى تحويل على /new/، فالعامل القديم اللي كان على scope / مبقاش له لازمة.
     بنسحب نسخته الجديدة (مفتاح الإيقاف) وبنسيبها تفصل نفسها، ولو ما فيش نت بنفصلها بإيدينا
     ونمسح كاشها القديم بس (كاش /new/ ما بيتمسش). */
  function retireOldWorkers() {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistrations) return;
    navigator.serviceWorker.getRegistrations().then(function (rs) {
      rs.forEach(function (r) {
        var path = '';
        try { path = new URL(r.scope).pathname; } catch (e) { path = r.scope || ''; }
        if (path !== '/') return;                 /* /new/ بتاعنا، بنسيبه */
        try { r.update(); } catch (e) {}
        setTimeout(function () {
          navigator.serviceWorker.getRegistrations().then(function (still) {
            var old = still.filter(function (x) {
              try { return new URL(x.scope).pathname === '/'; } catch (e) { return false; }
            });
            if (!old.length) return;
            Promise.all(old.map(function (x) { return x.unregister(); })).catch(function () {});
            if (window.caches && caches.keys) {
              caches.keys().then(function (ks) {
                ks.filter(function (k) {
                  return k.indexOf('hameshi-shell-') === 0 || k.indexOf('hameshi-v2-') === 0;
                }).forEach(function (k) { caches.delete(k); });
              }).catch(function () {});
            }
          }).catch(function () {});
        }, 2500);
      });
    }).catch(function () {});
  }

  /* ---------- خروج: امسحي نسخ الصفحات والنوتات من الجهاز ---------- */
  function wipeLocal() {
    /* الخروج بيمسح الكاش ويفصل العامل، عشان نوتاتها ما تفضلش مقروءة من الكاش على جهاز مشترك */
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({type: 'KILL'});
      }
    } catch (e) {}
    try { localStorage.removeItem('hameshi_offline_queue'); } catch (e) {}
    try { localStorage.removeItem('hameshi.lastSync'); } catch (e) {}
    try {
      if (window.caches && caches.keys) {
        caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); });
      }
    } catch (e) {}
    try {
      if (indexedDB && indexedDB.deleteDatabase) indexedDB.deleteDatabase('hameshi');
    } catch (e) {}
  }
  try {
    if (new URLSearchParams(location.search).get('bye') === '1') wipeLocal();
  } catch (e) {}

  /* ---------- نوتاتها على الجهاز (IndexedDB): التطبيق بيفتح ويوريك نوتاتك من غير نت ---------- */
  var DB_NAME = 'hameshi', DB_VER = 1, dbPromise = null;
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, DB_VER);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('notes')) d.createObjectStore('notes', {keyPath: 'id'});
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', {keyPath: 'k'});
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbPromise;
  }
  function withStore(store, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(store, mode), s = t.objectStore(store);
        var req = fn(s);
        t.oncomplete = function () { res(req && 'result' in req ? req.result : undefined); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error); };
      });
    });
  }
  function localPut(note) { return withStore('notes', 'readwrite', function (s) { return s.put(note); }); }
  function localGet(id) { return withStore('notes', 'readonly', function (s) { return s.get(String(id)); }); }
  function localAll() { return withStore('notes', 'readonly', function (s) { return s.getAll(); }); }

  function mergeFromServer(n) {
    return localGet(n.id).then(function (old) {
      var rec = {};
      for (var k in n) rec[k] = n[k];
      if (old) {
        if (old.html) { rec.html = old.html; rec.settings = old.settings; }
        if (old.dirty) rec.dirty = true;
        if (old.local) rec.local = true;
      }
      return localPut(rec);
    }).catch(function () {});
  }

  /* نزّل جسم النوتات اللي لسه مش على الجهاز (أحدث ٢٥ في كل مرة) عشان تفتح من غير نت */
  function cacheBodies(list) {
    var todo = [];
    return localAll().then(function (all) {
      var have = {};
      (all || []).forEach(function (n) { if (n && n.html) have[n.id] = 1; });
      todo = (list || []).filter(function (n) { return !have[n.id]; }).slice(0, 40);
      var chain = Promise.resolve();
      todo.forEach(function (n) {
        chain = chain.then(function () { return syncNote(n.id); });
      });
      return chain;
    }).catch(function () {});
  }

  var lastSync = 0;
  function syncList() {
    if (!navigator.onLine) { syncState(); return Promise.resolve(); }
    return fetch('/new/api/notes/', {credentials: 'same-origin', cache: 'no-store'})
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        var list = (d && d.notes) || [];
        return Promise.all(list.map(mergeFromServer)).then(function () {
          lastSync = Date.now();
          try { localStorage.setItem('hameshi.lastSync', String(lastSync)); } catch (e) {}
          syncState();
          return cacheBodies(list);
        });
      })
      .catch(function () { syncState(); });
  }
  function syncNote(id) {
    if (!id || !navigator.onLine) return Promise.resolve(null);
    return fetch('/new/api/note/' + encodeURIComponent(id) + '/', {credentials: 'same-origin', cache: 'no-store'})
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { return mergeFromServer(d).then(function () { return d; }); })
      .catch(function () { return null; });
  }

  /* شارة صغيرة: متزامن / فيه حاجة مستنية */
  var syncChip = null;
  function syncChipShow(text, color) {
    if (!syncChip) {
      syncChip = document.createElement('button');
      syncChip.type = 'button';
      syncChip.id = 'pwaSyncChip';
      syncChip.style.cssText = 'position:fixed;inset-inline-end:14px;bottom:14px;z-index:9997;border:0;' +
        'border-radius:999px;padding:7px 12px;font:600 12px/1 "Segoe UI",Tahoma,sans-serif;cursor:pointer;' +
        'color:#fff;box-shadow:0 8px 18px #00000026;opacity:.94';
      syncChip.onclick = function () { syncList().then(function () { syncState(); }); };
      document.body.appendChild(syncChip);
    }
    syncChip.textContent = text;
    syncChip.style.background = color;
    syncChip.style.display = 'block';
  }
  function syncChipHide() { if (syncChip) syncChip.style.display = 'none'; }

  /* الشارة بتوري حالة المزامنة: أخضر = كله مرفوع، برتقالي = فيه شغل مستني */
  function syncState() {
    var pending = readQ().length;
    if (!navigator.onLine) { syncChipHide(); return; }
    if (pending) { syncChipShow(T('فيه شغل مستني يترفع', 'Waiting to upload'), '#8d4706'); return; }
    var when = 0;
    try { when = parseInt(localStorage.getItem('hameshi.lastSync') || '0', 10) || 0; } catch (e) {}
    if (!when) { syncChipHide(); return; }
    syncChipShow(T('كله متزامن', 'All synced'), '#3f6b3f');
    clearTimeout(syncChip._t);
    syncChip._t = setTimeout(function () { syncChipHide(); }, 4000);
  }

  /* ---------- إعادة ضبط التطبيق: مسح كل اللي على الجهاز والبدء من جديد ---------- */
  function resetApp() {
    var ok = window.confirm(T('هيمسح اللي التطبيق خزّنه على الجهاز ويبدأ من جديد. نوتاتك على السيرفر زي ما هي. نكمّل؟',
                              'This clears what the app keeps on this device and starts fresh. Your notes on the server stay. Continue?'));
    if (!ok) return;
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({type: 'KILL'});
      }
    } catch (e) {}
    var done = function () { location.replace('/new/login/'); };
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
    var jobs = [];
    try {
      if (window.caches && caches.keys) jobs.push(caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return caches.delete(k); }));
      }));
    } catch (e) {}
    try {
      jobs.push(new Promise(function (res) {
        var r = indexedDB.deleteDatabase('hameshi');
        r.onsuccess = r.onerror = r.onblocked = function () { res(); };
      }));
    } catch (e) {}
    try {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) {
        return Promise.all(rs.map(function (r) { return r.unregister(); }));
      }));
    } catch (e) {}
    Promise.all(jobs).then(done, done);
  }
  window.HameshiReset = resetApp;

  window.HameshiLocal = {
    get: localGet, put: localPut, all: localAll,
    sync: syncList, syncNote: syncNote, state: syncState
  };

  /* ---------- على التحميل ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    var q = readQ();
    if (!navigator.onLine) netChip();
    else if (q.length) pendingChip(q.length);
    setTimeout(function () { flush(); }, 1200);
    setTimeout(function () { syncList(); syncState(); }, 900);
    setTimeout(retireOldWorkers, 1500);
    /* النت بيرجع من غير حدث online أحيانًا: نحاول كل نص دقيقة طول ما فيه حاجة مستنية */
    setInterval(function () { if (readQ().length && navigator.onLine) flush(); }, 30000);
  });
  window.HameshiPWA = {flush: flush, latest: latest, pending: function () { return readQ().length; }};
})();
"""


def client_js(request):
    resp = HttpResponse(CLIENT_JS, content_type="application/javascript")
    resp["Cache-Control"] = "no-cache"
    return resp

# مفتاح إيقاف عامل الخدمة القديم اللي كان على الجذر (scope /).
# أي جهاز لسه فيه العامل القديم بيسحب النسخة دي في أول زيارة، فتمسح كاشات النسخة القديمة،
# تفصل نفسها، وتعيد تحميل الصفحات اللي كانت تحت إيدها. كاش /new/ ما بيتمسش.
KILL_SW = r"""
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.filter(function (k) {
        return k.indexOf('hameshi-shell-') === 0 || k.indexOf('hameshi-v2-') === 0;
      }).map(function (k) { return caches.delete(k); }));
    } catch (e) {}
    try { await self.registration.unregister(); } catch (e) {}
    try {
      var clients = await self.clients.matchAll({type: 'window'});
      clients.forEach(function (c) { try { c.navigate(c.url); } catch (e) {} });
    } catch (e) {}
  })());
});
"""

