/* هامشي — تطبيق الوضع واللون على أي صفحة، ومزامنة الاختيار من الحساب */
(function () {
  'use strict';
  var KEY = 'hameshi_prefs';
  var root = document.documentElement;

  function apply(p) {
    if (!p) return;
    root.setAttribute('data-theme', p.theme === 'dark' ? 'dark' : (p.theme === 'auto'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : 'light'));
    if (p.accent) {
      root.style.setProperty('--orange', p.accent);
      root.style.setProperty('--orange-d', p.accent_d || p.accent);
    }
    if (p.sidebar_min) root.setAttribute('data-sidebar', 'min');
    else root.removeAttribute('data-sidebar');
  }
  window.hameshiApplyPrefs = apply;

  var local = null;
  try { local = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (local) apply(local);

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onMq = function () { var p = local || window.hameshiPrefs; if (p && p.theme === 'auto') apply(p); };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
  }

  fetch('/new/api/prefs/', { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.prefs) return;
      window.hameshiPrefs = d.prefs;
      try { localStorage.setItem(KEY, JSON.stringify(d.prefs)); } catch (e) {}
      apply(d.prefs);
      try { document.dispatchEvent(new CustomEvent('hameshi:prefs')); } catch (e) {}
    }).catch(function () {});
})();

/* الموبايل: مقبض بيفتح القائمة بالأسماء فوق المحتوى */
function setupDrawer() {
  if (window.innerWidth > 860) return;
  var rt = document.documentElement;
  if (rt.hasAttribute('data-sidebar')) return;
  if (document.getElementById('sbHandle')) return;
  var sb = document.querySelector('.sb');
  if (!sb) return;
  var btn = document.createElement('button');
  btn.id = 'sbHandle';
  btn.type = 'button';
  btn.className = 'sbhandle';
  btn.setAttribute('aria-label', '\u0627\u0644\u0642\u0627\u0626\u0645\u0629');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var brand = sb.querySelector('.brand');
  if (brand && brand.parentNode === sb) brand.insertAdjacentElement('afterend', btn);
  else sb.insertBefore(btn, sb.firstChild);
  var scrim = document.createElement('div');
  scrim.id = 'sbScrim';
  document.body.appendChild(scrim);
  function close() { rt.removeAttribute('data-sbopen'); }
  btn.addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    rt.setAttribute('data-sbopen', '');
  });
  scrim.addEventListener('click', close);
  sb.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a') : null;
    if (a && rt.hasAttribute('data-sbopen')) close();
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupDrawer);
else setupDrawer();
window.addEventListener('resize', function () {
  if (window.innerWidth > 860) document.documentElement.removeAttribute('data-sbopen');
});

/* السايد بار: مفتاح الوضع شغّال، واللوجو بيرجّع للرئيسية */
(function sidebarExtras(){
  var KEY = 'hameshi_prefs';
  function getPrefs(){ try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function csrf(){ var m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; }
  function save(p){
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
    if (window.hameshiApplyPrefs) window.hameshiApplyPrefs(p);
    fetch('/new/api/prefs/', { method:'POST', credentials:'same-origin',
      headers:{ 'Content-Type':'application/json', 'X-CSRFToken':csrf(), 'X-Requested-With':'fetch' },
      body: JSON.stringify({ prefs: p }) }).catch(function(){});
  }
  function paint(sw){
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    sw.setAttribute('aria-checked', dark ? 'true' : 'false');
    sw.classList.toggle('off', !dark);
  }
  function init(){
    var sw = document.querySelector('.sbfoot .switch');
    if (sw && !sw.dataset.wired){
      sw.dataset.wired = '1';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', T('Dark mode'));
      paint(sw);
      sw.addEventListener('click', function(){
        var now = document.documentElement.getAttribute('data-theme') !== 'dark';
        var p = getPrefs(); p.theme = now ? 'dark' : 'light'; save(p);
        paint(sw);
        var thumbs = document.querySelectorAll('.sthumb');
        Array.prototype.forEach.call(thumbs, function (b) {
          b.classList.toggle('on', b.getAttribute('data-theme') === p.theme);
        });
      });
    }
    var brand = document.querySelector('.sb .brand');
    if (brand && !brand.dataset.wired){
      brand.dataset.wired = '1';
      brand.style.cursor = 'pointer';
      brand.setAttribute('role', 'link');
      brand.setAttribute('tabindex', '0');
      brand.setAttribute('aria-label', T('Home'));
      brand.addEventListener('click', function(){ location.href = '/new/'; });
      brand.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') location.href = '/new/'; });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  /* أي تغيير في الوضع من صفحة الإعدادات لازم يبان على مفتاح السايد بار */
  var applyPrev = window.hameshiApplyPrefs;
  window.hameshiApplyPrefs = function (p) {
    if (applyPrev) applyPrev(p);
    var sw = document.querySelector('.sbfoot .switch');
    if (sw) paint(sw);
  };
})();
