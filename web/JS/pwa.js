/* هامشي — تثبيت التطبيق على الموبايل، والتنبيه لما يفتح في المتصفح. */
(function () {
  'use strict';

  var standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- 1. تنبيه المتصفح (لما النافذة الخاصة مشتغلتش على اللابتوب) ---------- */
  function browserNote() {
    var asked = false;
    try { asked = new URLSearchParams(location.search).get('app') === 'browser'; } catch (e) {}
    if (!asked || standalone) return;
    try { if (localStorage.getItem('hameshi.browserNote') === 'off') return; } catch (e) {}
    var bar = document.createElement('div');
    bar.className = 'pwa-note';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="pwa-note__text">هامشي فتح جوه المتصفح دلوقتي. ' +
      'عشان يبقى تطبيق بنافذته لوحده، افتحيه من اختصار «هامشي» اللي على الديسكتوب.</span>' +
      '<button class="pwa-note__x" type="button">تمام</button>';
    bar.querySelector('button').addEventListener('click', function () {
      bar.remove();
      try { localStorage.setItem('hameshi.browserNote', 'off'); } catch (e) {}
    });
    document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ---------- 2. زرار «تثبيت التطبيق» ---------- */
  var deferred = null;
  var chip = null;

  function mount(button) {
    if (chip || !button) return;
    chip = button;
    var actions = document.querySelector('.nav__actions');
    if (!actions) return;
    actions.insertBefore(chip, actions.firstChild);
  }

  function makeChip(label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--ghost pwa-chip';
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M12 3.6v10.2M7.6 9.8 12 14.2l4.4-4.4M4.6 17.4v1.4a1.6 1.6 0 0 0 1.6 1.6h11.6a1.6 1.6 0 0 0 1.6-1.6v-1.4" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<span class="pwa-chip__text">' + label + '</span>';
    return b;
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferred = event;
    var b = makeChip('تثبيت التطبيق');
    b.addEventListener('click', function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () {
        deferred = null;
        if (b) b.hidden = true;
      });
    });
    mount(b);
  });

  window.addEventListener('appinstalled', function () {
    deferred = null;
    if (chip) chip.hidden = true;
  });

  /* آيفون: مفيش زرار تثبيت من المتصفح، فالشرح بيظهر مكانه */
  function iosHint() {
    if (!ios || standalone) return;
    var b = makeChip('تثبيت التطبيق');
    b.addEventListener('click', function () {
      var box = document.createElement('div');
      box.className = 'pwa-note';
      box.style.position = 'fixed';
      box.style.insetInline = '12px';
      box.style.insetBlockStart = '12px';
      box.style.zIndex = '300';
      box.style.borderRadius = '14px';
      box.innerHTML = '<span class="pwa-note__text">من سفاري: زرار المشاركة <b>↑</b> تحت، ' +
        'وبعدين «إضافة إلى الشاشة الرئيسية».</span>' +
        '<button class="pwa-note__x" type="button">تمام</button>';
      box.querySelector('button').addEventListener('click', function () { box.remove(); });
      document.body.appendChild(box);
    });
    mount(b);
  }

  /* ---------- 3. عامل الخدمة: على الموقع بس (https) ---------- */
  function serviceWorker() {
    if (!('serviceWorker' in navigator)) return;
    /* مفتاح إيقاف: لو العامل عمل مشكلة على جهازها، سطر واحد في الكونسول بيشيله ويمسح الكاش */
    try {
      if (localStorage.getItem('hameshi.sw.kill') === '1') {
        localStorage.removeItem('hameshi.sw.kill');
        navigator.serviceWorker.getRegistrations().then(function (rs) {
          rs.forEach(function (r) { r.unregister(); });
        });
        if (window.caches && caches.keys) {
          caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); });
        }
        return;
      }
    } catch (e) {}
    var secure = location.protocol === 'https:' ||
                 location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(function () {});
    });
    /* المساحة: نطلب من المتصفح ما يمسحش ملاحظاتها لو الجهاز بقى زحم */
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    } catch (e) {}
  }

  /* ---------- 4. نسخة اللابتوب: نبضة بتقول للسيرفر إن الصفحة لسه مفتوحة ---------- */
  function heartbeat() {
    var local = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    if (!local) return;
    function beat() {
      try { fetch('/api/ping/', { cache: 'no-store' }).catch(function () {}); } catch (e) {}
    }
    beat();
    setInterval(beat, 45000);
  }

  function start() {
    heartbeat();
    browserNote();
    if (!standalone) iosHint();
    serviceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
