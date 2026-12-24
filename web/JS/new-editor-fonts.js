/* هامشي — قوائم المحرر المنسدلة: الخط وحجم الخط.
   الزرار بيفتح قايمة، والاسم والقوس جنب بعض. كل خط مكتوب باسمه في خطه. */
(function () {
  'use strict';

  var POP = null;

  function close() {
    if (POP) { POP.pop.remove(); POP.trigger.setAttribute('aria-expanded', 'false'); POP = null; }
    [].forEach.call(document.querySelectorAll('.fontpop'), function (p) { p.remove(); });
  }

  function place(pop, trigger) {
    var r = trigger.getBoundingClientRect();
    var narrow = window.innerWidth <= 860;
    pop.style.top = '0px';
    if (narrow) {
      pop.style.left = '8px'; pop.style.right = '8px';
      pop.style.width = 'auto'; pop.style.minWidth = '0';
    } else {
      pop.style.right = 'auto'; pop.style.width = 'auto';
      var w = Math.max(200, Math.min(300, window.innerWidth - 24));
      pop.style.minWidth = w + 'px';
      pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
    }
    var h = pop.offsetHeight;
    var top = r.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    pop.style.top = top + 'px';
  }

  function closeEveryOtherMenu() {
    /* قايمة واحدة مفتوحة في المحرر: البوب-أبس بتاعة التولبار والقوايم بتاعتنا */
    [].forEach.call(document.querySelectorAll('.pop'), function (p) { p.hidden = true; });
    var bar = document.getElementById('tableBar');
    if (bar) bar.hidden = true;
    document.dispatchEvent(new CustomEvent('hameshi:close-menus'));
    close();
  }

  function openMenu(cfg, trigger) {
    if (POP && POP.trigger === trigger) { close(); return; }
    closeEveryOtherMenu();
    [].forEach.call(document.querySelectorAll('.fontpop'), function (p) { p.remove(); });
    var pop = document.createElement('div');
    pop.className = 'fontpop';
    pop.id = cfg.id;
    pop.setAttribute('role', 'listbox');
    cfg.items().forEach(function (it, i) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'frow';
      row.setAttribute('role', 'option');
      row.dataset.i = i;
      if (it.font) row.style.fontFamily = it.font;
      var name = document.createElement('span');
      name.className = 'fname';
      name.textContent = it.label;
      row.appendChild(name);
      if (it.font) {
        /* كلمة عربية بنفس الخط، عشان الفرق يبان حتى لو الاسم لاتيني */
        var sample = document.createElement('span');
        sample.className = 'fsample';
        sample.textContent = 'هامشي';
        row.appendChild(sample);
      }
      var tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = '✓';
      row.appendChild(tick);
      if (i === cfg.current()) row.classList.add('on');
      row.addEventListener('mousedown', function (e) { e.preventDefault(); });
      row.addEventListener('click', function () { cfg.pick(i); close(); });
      pop.appendChild(row);
    });
    document.body.appendChild(pop);
    pop.hidden = false;
    place(pop, trigger);
    trigger.setAttribute('aria-expanded', 'true');
    POP = { pop: pop, trigger: trigger, cfg: cfg };
    var on = pop.querySelector('.frow.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }

  function wire(cfg, triggers) {
    triggers.forEach(function (b) {
      if (!b) return;
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openMenu(cfg, b); });
    });
    cfg.sync = function (i) {
      var it = cfg.items()[i];
      triggers.forEach(function (b) {
        if (!b || !it) return;
        var lab = b.querySelector('.fname');
        if (lab) lab.textContent = it.label;
      });
    };
    return cfg;
  }

  var fams = wire({
    id: 'fontPop',
    items: function () {
      return ((window.__getFams && window.__getFams()) || []).map(function (f) { return { label: f.n, font: f.v }; });
    },
    current: function () { return window.__famIdx || 0; },
    pick: function (i) { if (window.__setFam) window.__setFam(i); }
  }, [document.getElementById('famTop'), document.getElementById('famPanel')]);

  var sizes = wire({
    id: 'sizePop',
    items: function () {
      return ((window.__getSizes && window.__getSizes()) || []).map(function (s) { return { label: s + 'px' }; });
    },
    current: function () { return window.__sizeIdx || 0; },
    pick: function (i) { if (window.__setSize) window.__setSize(i); }
  }, [document.getElementById('sizeTop'), document.getElementById('sizeVal')]);

  window.__syncFontLabel = function (i) { if (fams.sync) fams.sync(+i || 0); };
  window.__syncSizeLabel = function (i) { if (sizes.sync) sizes.sync(+i || 0); };

  document.addEventListener('hameshi:close-menus', function () { close(); });
  document.addEventListener('click', function (e) {
    if (!POP) return;
    if (e.target.closest && e.target.closest('.fontpop')) return;
    close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', function () { if (POP) place(POP.pop, POP.trigger); });

  fams.sync(window.__famIdx || 0);
  sizes.sync(window.__sizeIdx || 0);
})();
