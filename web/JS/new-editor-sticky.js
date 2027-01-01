/* هامشي — بلوك «ورقة ستيكي»: ورقة كريمي بزاوية مطوية، مايلة شوية، تتسحب وتتحرك في أي مكان جوه الورقة.
   الورقة بتتحفظ جوه HTML النوتة زي أي بلوك تاني (class + inline style)، فالحركة والزاوية بيفضلوا بعد الحفظ. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var AR = (document.documentElement.lang || '').indexOf('ar') === 0;
  var TXT = {
    ph: AR ? 'اكتب هنا…' : 'Write here…',
    del: AR ? 'حذف الورقة' : 'Delete note',
    drag: AR ? 'اسحب الورقة' : 'Drag note',
    yellow: AR ? 'ورقة صفرا' : 'Yellow paper',
    pink: AR ? 'ورقة بمبي' : 'Pink paper'
  };

  function save() { if (window.__edSave) window.__edSave(); }
  function isPhone() { return window.matchMedia('(max-width:860px)').matches; }

  function topBlock() {
    var s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    var n = s.anchorNode;
    if (!n || !paper.contains(n)) return null;
    var el = n.nodeType === 1 ? n : n.parentElement;
    while (el && el.parentElement !== paper) el = el.parentElement;
    return el && el.parentElement === paper ? el : null;
  }
  function emptyLine() {
    var p = document.createElement('p');
    p.innerHTML = '<br>';
    return p;
  }

  var GRIP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/>' +
    '<circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>' +
    '<circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/></svg>';
  var X = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function make() {
    var d = document.createElement('div');
    d.className = 'isticky';
    d.setAttribute('contenteditable', 'false');
    d.dataset.c = 'yellow';
    /* الميل بيتحفظ في --rot عشان يفضل زي ما هو بعد الحفظ */
    d.style.setProperty('--rot', '-1.5deg');
    d.innerHTML =
      '<button type="button" class="igrip" aria-label="' + TXT.drag + '" title="' + TXT.drag + '">' + GRIP + '</button>' +
      '<button type="button" class="irm" aria-label="' + TXT.del + '" title="' + TXT.del + '">' + X + '</button>' +
      '<span class="idots" contenteditable="false">' +
        '<button type="button" class="idot on" data-c="yellow" aria-label="' + TXT.yellow + '" title="' + TXT.yellow + '"></button>' +
        '<button type="button" class="idot" data-c="pink" aria-label="' + TXT.pink + '" title="' + TXT.pink + '"></button>' +
      '</span>' +
      '<div class="ibody is-empty" contenteditable="true" data-ph="' + TXT.ph + '"><br></div>';
    return d;
  }

  function insert() {
    if (window.__closePops) window.__closePops();
    var wasFocused = (document.activeElement === paper);
    var blk = make(), b = topBlock();
    if (isPhone() && !wasFocused) { try { window.getSelection().removeAllRanges(); } catch (e) {} }
    if (!b) paper.appendChild(blk);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.classList.contains('isticky') && !b.classList.contains('icallout') && !b.textContent.trim() && !b.querySelector('img,pre,.icallout,.isticky,.tblwrap')) b.replaceWith(blk);
    else b.after(blk);
    var nx = blk.nextElementSibling;
    if (!nx || !/^(P|DIV)$/.test(nx.tagName)) { nx = emptyLine(); blk.after(nx); }
    if (!isPhone()) {
      paper.focus({ preventScroll: true });
      var r = document.createRange();
      r.selectNodeContents(blk.querySelector('.ibody'));
      r.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
    } else {
      try { blk.scrollIntoView({ block: 'center' }); } catch (e) {}
      [0, 60, 200].forEach(function (ms) {
        setTimeout(function () {
          if (document.activeElement === paper) { try { paper.blur(); } catch (e) {} }
        }, ms);
      });
    }
    save();
  }
  window.__insertSticky = insert;

  /* ---------- كتابة: سطر فاضي + Enter = خروج من الورقة ---------- */
  paper.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.shiftKey) return;
    var body = e.target.closest ? e.target.closest('.isticky .ibody') : null;
    if (!body) return;
    if (body.textContent.trim()) return;
    e.preventDefault();
    var st = body.closest('.isticky');
    var p = emptyLine();
    st.after(p);
    var r = document.createRange();
    r.setStart(p, 0); r.collapse(true);
    var s = window.getSelection();
    s.removeAllRanges(); s.addRange(r);
    save();
  }, true);

  /* placeholder */
  paper.addEventListener('input', function (e) {
    var body = e.target.closest ? e.target.closest('.isticky .ibody') : null;
    if (!body) return;
    body.classList.toggle('is-empty', !body.textContent.trim());
  }, true);

  /* ---------- حذف ---------- */
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest ? e.target.closest('.isticky .irm') : null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var st = b.closest('.isticky');
    if (st) { st.remove(); save(); }
  }, true);

  /* ---------- لون الورقة: أصفر / بمبي ---------- */
  document.addEventListener('pointerdown', function (e) {
    var dot = e.target.closest ? e.target.closest('.isticky .idot') : null;
    if (!dot) return;
    e.preventDefault(); e.stopPropagation();
    var st = dot.closest('.isticky');
    if (!st) return;
    st.dataset.c = dot.dataset.c;
    [].forEach.call(st.querySelectorAll('.idot'), function (b) {
      b.classList.toggle('on', b.dataset.c === dot.dataset.c);
    });
    save();
  }, true);

  /* ---------- سحب ---------- */
  var drag = null;

  paper.addEventListener('pointerdown', function (e) {
    var g = e.target.closest ? e.target.closest('.isticky .igrip') : null;
    if (!g) return;
    var st = g.closest('.isticky');
    if (!st) return;
    e.preventDefault(); e.stopPropagation();
    var r = st.getBoundingClientRect(), pr = paper.getBoundingClientRect();
    drag = {
      el: st, x0: e.clientX, y0: e.clientY, moved: false,
      dx: parseFloat(st.style.getPropertyValue('--dx')) || 0,
      dy: parseFloat(st.style.getPropertyValue('--dy')) || 0,
      /* الحركة محصورة في الورقة وفي الشاشة اللي باينة، عشان الورقة ما تطلعش برّه */
      minX: Math.max(pr.left, 0) - r.left, maxX: Math.min(pr.right, window.innerWidth) - r.right,
      minY: Math.max(pr.top, 0) - r.top, maxY: Math.min(pr.bottom, window.innerHeight) - r.bottom
    };
    st.classList.add('dragging');
    try { g.setPointerCapture(e.pointerId); } catch (err) {}
  }, true);

  function move(e) {
    if (!drag) return;
    var dx = drag.dx + (e.clientX - drag.x0);
    var dy = drag.dy + (e.clientY - drag.y0);
    dx = Math.max(drag.minX, Math.min(drag.maxX, dx));
    dy = Math.max(drag.minY, Math.min(drag.maxY, dy));
    drag.el.style.setProperty('--dx', dx.toFixed(1) + 'px');
    drag.el.style.setProperty('--dy', dy.toFixed(1) + 'px');
    drag.moved = true;
    e.preventDefault();
  }
  function end() {
    if (!drag) return;
    drag.el.classList.remove('dragging');
    if (drag.moved) save();
    drag = null;
  }
  window.addEventListener('pointermove', move, { passive: false });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* الضغط على أي حاجة جوه الورقة ما يقفلش التحديد برّه */
  paper.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.isticky')) e.stopPropagation();
  });
})();
