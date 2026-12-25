/* هامشي — بلوكين جداد: اقتباس وفاصل. الاتنين بيتحطوا مكان المؤشر،
   والاقتباس بيتكتب جواه وEnter على سطر فاضي بيطلع منه. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  function save() { if (window.__edSave) window.__edSave(); }
  function isPhone() { return window.matchMedia('(max-width:860px)').matches; }
  function emptyLine() { var p = document.createElement('p'); p.innerHTML = '<br>'; return p; }

  function topBlock() {
    var s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    var n = s.anchorNode;
    if (!n || !paper.contains(n)) return null;
    var el = n.nodeType === 1 ? n : n.parentElement;
    while (el && el.parentElement !== paper) el = el.parentElement;
    return el && el.parentElement === paper ? el : null;
  }
  function place(blk) {
    if (window.__closePops) window.__closePops();
    var wasFocused = (document.activeElement === paper);
    var b = topBlock();
    if (isPhone() && !wasFocused) { try { window.getSelection().removeAllRanges(); } catch (e) {} }
    if (!b) paper.appendChild(blk);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.textContent.trim() && !b.querySelector('img,pre,.icallout,.iquote,.idiv,.tblwrap')) b.replaceWith(blk);
    else b.after(blk);
    var nx = blk.nextElementSibling;
    if (!nx || !/^(P|DIV)$/.test(nx.tagName)) { nx = emptyLine(); blk.after(nx); }
    return blk;
  }

  /* ---------- اقتباس ---------- */
  function makeQuote() {
    var d = document.createElement('div');
    d.className = 'iquote';
    d.setAttribute('contenteditable', 'false');
    d.innerHTML = '<span class="iqmk" aria-hidden="true"></span>' +
      '<div class="iqbody is-empty" contenteditable="true" data-ph="' + T('Write a quote…') + '"><br></div>';
    return d;
  }
  window.__insertQuote = function () {
    var blk = place(makeQuote());
    var body = blk.querySelector('.iqbody');
    body.addEventListener('input', function () {
      body.classList.toggle('is-empty', !body.textContent.trim() && !body.querySelector('img,br+br'));
    });
    body.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !body.textContent.trim()) {
        e.preventDefault();
        var p = emptyLine();
        blk.after(p);
        paper.focus({ preventScroll: true });
        var r = document.createRange(); r.setStart(p, 0); r.collapse(true);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        save();
      }
    });
    if (!isPhone()) {
      paper.focus({ preventScroll: true });
      var r = document.createRange(); r.selectNodeContents(body); r.collapse(true);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    } else {
      try { blk.scrollIntoView({ block: 'center' }); } catch (e) {}
      setTimeout(function () { if (document.activeElement === paper) { try { paper.blur(); } catch (e) {} } }, 60);
    }
    save();
  };

  /* ---------- فاصل ---------- */
  window.__insertDivider = function () {
    var d = document.createElement('div');
    d.className = 'idiv';
    d.setAttribute('contenteditable', 'false');
    place(d);
    save();
  };

  function bind(id, fn) {
    var b = document.getElementById(id);
    if (!b) return;
    var last = 0;
    var hit = function (e) {
      if (Date.now() - last < 600) return;
      last = Date.now();
      if (e && e.cancelable) e.preventDefault();
      fn();
    };
    b.addEventListener('click', hit);
    b.addEventListener('touchend', hit);
  }
  bind('tbQuote', function () { window.__insertQuote(); });
  bind('tbDivider', function () { window.__insertDivider(); });
})();
