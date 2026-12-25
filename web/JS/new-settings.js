/* هامشي — لوحة الإعدادات: المظهر، ولون التمييز، ومفاتيح المحرر */
(function () {
  'use strict';
  var KEY = 'hameshi_prefs';
  var prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { prefs = {}; }

  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {}
    if (window.hameshiApplyPrefs) window.hameshiApplyPrefs(prefs);
    fetch('/new/api/prefs/', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf(), 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ prefs: prefs })
    }).catch(function () {});
  }

  var nameIn = document.getElementById('nameIn');
  if (nameIn) {
    var commitName = function () {
      var v = (nameIn.value || '').trim().slice(0, 40);
      nameIn.value = v;
      if ((prefs.name || '') === v) return;
      prefs.name = v;
      save();
    };
    nameIn.addEventListener('change', commitName);
    nameIn.addEventListener('blur', commitName);
  }

  var tabs = document.querySelectorAll('.stab');
  Array.prototype.forEach.call(tabs, function (t) {
    t.addEventListener('click', function () {
      Array.prototype.forEach.call(tabs, function (x) { x.classList.toggle('on', x === t); });
      Array.prototype.forEach.call(document.querySelectorAll('.spanel'), function (p) {
        p.classList.toggle('on', p.id === 'tab-' + t.getAttribute('data-tab'));
      });
    });
  });

  var thumbs = document.querySelectorAll('.sthumb');
  function markTheme(v) {
    Array.prototype.forEach.call(thumbs, function (b) { b.classList.toggle('on', b.getAttribute('data-theme') === v); });
  }
  Array.prototype.forEach.call(thumbs, function (b) {
    b.addEventListener('click', function () {
      prefs.theme = b.getAttribute('data-theme');
      markTheme(prefs.theme);
      save();
    });
  });

  var sws = document.querySelectorAll('.ssw');
  function markAccent(v) {
    Array.prototype.forEach.call(sws, function (s) {
      s.classList.toggle('on', (s.getAttribute('data-accent') || '').toLowerCase() === (v || '').toLowerCase());
    });
  }
  Array.prototype.forEach.call(sws, function (s) {
    s.addEventListener('click', function () {
      prefs.accent = s.getAttribute('data-accent');
      prefs.accent_d = s.getAttribute('data-accent-d') || prefs.accent;
      markAccent(prefs.accent);
      save();
    });
  });

  function markToggle(b, on) {
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.classList.toggle('off', !on);
  }
  Array.prototype.forEach.call(document.querySelectorAll('.stoggle'), function (b) {
    var key = b.getAttribute('data-pref');
    var on = prefs[key] !== undefined ? !!prefs[key] : b.getAttribute('aria-checked') === 'true';
    markToggle(b, on);
    b.addEventListener('click', function () {
      var now = b.getAttribute('aria-checked') !== 'true';
      markToggle(b, now);
      prefs[key] = now;
      save();
    });
  });

  fetch('/new/api/prefs/', { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.prefs) return;
      prefs = d.prefs;
      try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {}
      if (window.hameshiApplyPrefs) window.hameshiApplyPrefs(prefs);
      markTheme(prefs.theme || 'light');
      markAccent(prefs.accent || '#e98220');
      Array.prototype.forEach.call(document.querySelectorAll('.stoggle'), function (b) {
        var key = b.getAttribute('data-pref');
        if (prefs[key] === undefined) return;
        markToggle(b, !!prefs[key]);
      });
    }).catch(function () {});

  markTheme(prefs.theme || 'light');
  markAccent(prefs.accent || '#e98220');

  /* الرجوع لإعدادات المحرر الافتراضية */
  var resetBtn = document.getElementById('btnResetEditor');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      prefs.autosave = true;
      prefs.wordcount = true;
      prefs.sidebar_min = false;
      Array.prototype.forEach.call(document.querySelectorAll('.stoggle'), function (b) {
        var key = b.getAttribute('data-pref');
        if (prefs[key] === undefined) return;
        markToggle(b, !!prefs[key]);
      });
      save();
    });
  }
})();
