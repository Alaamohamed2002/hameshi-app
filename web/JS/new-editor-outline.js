/* هامشي — عرض القايمة: فهرس للعناصر المدرجة في النوتة بس (جدول، كود، PDF، صورة، شكل، ملحوظة، تقدّم).
   الكلام العادي والعناوين والقوايم مش جزء من الفهرس. الضغط على سطر بيوديك للعنصر وينوّره. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  var alt = document.getElementById('alt');
  if (!paper || !alt) return;

  var ICON = {
    table: '<rect x="4" y="5" width="16" height="14" rx="2.4"/><path d="M4 10h16M10.4 10v9"/>',
    code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
    pdf: '<path d="M6.4 4h7.2L18 8.4V20H6.4z"/><path d="M13.4 4v4.6H18"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2.4"/><circle cx="9" cy="9.6" r="1.5"/><path d="m5.2 17.4 4.2-4.2 2.8 2.8 2.6-2.4 4 4"/>',
    rect: '<rect x="4.6" y="7" width="14.8" height="10" rx="2"/>',
    circle: '<circle cx="12" cy="12" r="7.4"/>',
    arrow: '<path d="M4.6 19.4 19.4 4.6M13.4 4.6h6v6"/>',
    line: '<path d="M4.6 19.4 19.4 4.6"/>',
    callout: '<rect x="4" y="5" width="16" height="14" rx="4"/><path d="M12 9.4v3.8"/><circle cx="12" cy="16.2" r="1" fill="currentColor" stroke="none"/>',
    progress: '<circle cx="12" cy="12" r="7.6"/><path d="M12 7.4V12l3 1.8"/>'
  };

  function esc(s) {
    return String(s || '').replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function row(kind, icon, name, label, el) {
    var idx = [].indexOf.call(paper.children, el);
    return '<button type="button" class="oli k-' + kind + '" data-i="' + idx + '">' +
      '<span class="oi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[icon] || ICON.image) + '</svg></span>' +
      '<span class="ot">' + esc(name) + '</span>' +
      '<span class="ok">' + esc(label) + '</span></button>';
  }

  function collect() {
    var rows = [];
    [].forEach.call(paper.children, function (el) {
      if (!el.tagName || el.tagName.toLowerCase() === 'svg') return;
      var cls = el.classList;

      if (cls.contains('tblwrap') || (el.querySelector && el.querySelector('table'))) {
        var tb = el.querySelector('table');
        var cols = tb && tb.rows.length ? tb.rows[0].cells.length : 0;
        var rws = tb ? tb.rows.length : 0;
        rows.push(row('table', 'table', 'Table ' + cols + ' × ' + rws, 'Table', el));
        return;
      }
      if (cls.contains('code')) {
        var head = el.querySelector('.codeh');
        var lang = head ? head.textContent.replace(/Copy/i, '').trim() : '';
        if (!lang || /^code$/i.test(lang)) lang = 'Code block';
        rows.push(row('code', 'code', lang, 'Code', el));
        return;
      }
      if (cls.contains('pdfcard')) {
        var b = el.querySelector('b');
        rows.push(row('pdf', 'pdf', b ? b.textContent : 'PDF file', 'PDF', el));
        return;
      }
      if (cls.contains('imgblock') || (el.querySelector && el.querySelector('img'))) {
        rows.push(row('image', 'image', 'Image', 'Image', el));
        return;
      }
      if (cls.contains('shpblock') || cls.contains('shapeblock')) {
        var k = (el.dataset.kind || 'rect').toLowerCase();
        var names = { rect: 'Rectangle', rectangle: 'Rectangle', circle: 'Circle', ellipse: 'Circle', arrow: 'Arrow', line: 'Line' };
        rows.push(row(k, k, names[k] || 'Shape', 'Shape', el));
        return;
      }
      if (cls.contains('icallout')) {
        rows.push(row('callout', 'callout', 'Important Note', 'Note', el));
        return;
      }
      if (cls.contains('pblock') || (el.querySelector && el.querySelector('.pblock__sring'))) {
        var shapeName = el.dataset.shape === 'course' ? 'Course' : el.dataset.shape === 'budget' ? 'Budget' : 'Progress';
        var nm = (el.dataset.name || '').trim() || shapeName;
        var tot = el.dataset.total, dn = el.dataset.done;
        if (tot) nm += ' · ' + (dn || 0) + '/' + tot;
        rows.push(row('progress', 'progress', nm, 'Progress', el));
        return;
      }
    });
    return rows;
  }

  function closeSheet() {
    /* على الموبايل: نقفل شيت الإعدادات عشان الفهرس يبان */
    if (!window.matchMedia('(max-width:860px)').matches) return;
    var panel = document.getElementById('panel');
    var scrim = document.getElementById('pscrim');
    if (panel && panel.classList.contains('open')) panel.classList.remove('open');
    if (scrim) scrim.classList.remove('on');
  }
  function render() {
    closeSheet();
    var rows = collect();
    if (!rows.length) {
      alt.innerHTML = '<div class="li-empty">مفيش عناصر مدرجة في النوتة دي لسه.</div>';
      return;
    }
    alt.innerHTML = '<div class="li-list">' + rows.join('') + '</div>';
  }

  function flash(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); }
    el.classList.add('oli-flash');
    setTimeout(function () { el.classList.remove('oli-flash'); }, 1400);
  }

  alt.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.oli') : null;
    if (!b) return;
    var el = paper.children[+b.dataset.i];
    flash(el);
  });

  function currentView() {
    var b = document.querySelector('#viewMode button[aria-pressed="true"]');
    return b ? b.dataset.view : 'doc';
  }
  function sync() {
    if (alt.hidden) return;
    /* بس في عرض القايمة: عرض الكود بيفضل كوده */
    if (currentView() !== 'list') return;
    render();
  }
  new MutationObserver(function () { setTimeout(sync, 0); }).observe(alt, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#viewMode [data-view]')) setTimeout(sync, 60);
  });
  setTimeout(sync, 200);
  window.__outlineRender = render;
})();
