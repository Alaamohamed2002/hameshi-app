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
window.addEventListener('resize', function () { if (window.innerWidth > 860) rt.removeAttribute('data-sbopen'); });
