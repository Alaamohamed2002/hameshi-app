/* هامشي — الرجوع والتكرار (Undo / Redo) بتاريخ بيفضل بعد الريلود.
   بنحفظ صور من الورقة في المتصفح نفسه، مربوطة بالنوتة، فالرجوع بيشتغل
   حتى لو الصفحة اتقفلت وفتحت تاني. طبقة الحبر (الرسم) مش بتتلمس. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var MAX_ENTRIES = 40;
  var MAX_CHARS = 1200000;
  var KEY = null;                 /* مفتاح التخزين: بيتحدد بعد ما نعرف رقم النوتة */
  var stack = [];                 /* [[html, caretOffset], ...] */
  var ptr = -1;
  var timer = null, ticker = null, lastHtml = null;

  function noteId() {
    if (window.NOTE_ID) return String(window.NOTE_ID);
    var m = location.pathname.match(/\/new\/editor\/([^\/]+)\//);
    return m ? m[1] : '';
  }
  function keyFor() {
    var id = noteId();
    return id ? 'hameshi:hist:' + id : '';
  }

  /* ---------- الحبر: بنسيب الرسم زي ما هو ---------- */
  function snapshotHtml() {
    var c = paper.cloneNode(true);
    /* طبقة الحبر مش جزء من التاريخ: بنشيلها من الصورة وبنرجّعها زي ما هي */
    [].forEach.call(c.querySelectorAll('svg.inklayer'), function (sv) { sv.remove(); });
    return c.innerHTML;
  }
  function restoreHtml(html) {
    var ink = document.getElementById('inkLayer');
    paper.innerHTML = html;
    if (ink && !paper.contains(ink)) paper.appendChild(ink);
    if (window.__edRenderCode) { try { window.__edRenderCode(); } catch (e) {} }
  }

  /* ---------- مكان المؤشر ---------- */
  function caretOffset() {
    var s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    var r = s.getRangeAt(0);
    if (!r.startContainer || !paper.contains(r.startContainer)) return null;
    var pre = document.createRange();
    pre.selectNodeContents(paper);
    try { pre.setEnd(r.startContainer, r.startOffset); } catch (e) { return null; }
    return pre.toString().length;
  }
  function setCaretOffset(off) {
    if (off == null) return;
    var walker = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT, null);
    var acc = 0, node;
    while ((node = walker.nextNode())) {
      if (acc + node.length >= off) {
        var r = document.createRange();
        r.setStart(node, Math.max(0, off - acc));
        r.collapse(true);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        return;
      }
      acc += node.length;
    }
  }

  /* ---------- التخزين ---------- */
  function persist() {
    if (!KEY) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ s: stack, p: ptr }));
    } catch (e) {
      /* المساحة اتملّت: نشيل الأقدم ونحاول تاني */
      try {
        stack = stack.slice(-8);
        ptr = Math.min(ptr, stack.length - 1);
        localStorage.setItem(KEY, JSON.stringify({ s: stack, p: ptr }));
      } catch (e2) {}
    }
  }
  function load() {
    if (!KEY) return false;
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw) return false;
    try {
      var d = JSON.parse(raw);
      if (!d || !d.s || !d.s.length) return false;
      stack = d.s.map(function (e) { return [String(e[0] || ''), e[1] == null ? null : +e[1]]; });
      ptr = Math.min(d.p == null ? stack.length - 1 : +d.p, stack.length - 1);
      if (ptr < 0) ptr = stack.length - 1;
      return true;
    } catch (e) { return false; }
  }
  function trim() {
    var total = 0, i;
    for (i = 0; i < stack.length; i++) total += stack[i][0].length;
    while ((stack.length > 2 && total > MAX_CHARS) || stack.length > MAX_ENTRIES) {
      total -= stack[0][0].length;
      stack.shift();
      ptr = Math.max(0, ptr - 1);
    }
  }

  /* ---------- تسجيل صورة جديدة ---------- */
  function record() {
    var html = snapshotHtml();
    if (lastHtml === null) lastHtml = html;
    if (ptr >= 0 && stack[ptr] && stack[ptr][0] === html) return false;
    if (html === lastHtml && ptr >= 0) return false;
    stack = stack.slice(0, ptr + 1);           /* تعديل بعد رجوع: بنقطع التكرار القديم */
    stack.push([html, caretOffset()]);
    lastHtml = html;
    trim();
    ptr = stack.length - 1;
    persist();
    return true;
  }

  function apply() {
    var entry = stack[ptr];
    if (!entry) return;
    restoreHtml(entry[0]);
    setCaretOffset(entry[1]);
    lastHtml = entry[0];
    persist();
    if (window.__edSave) window.__edSave();
  }

  function undo() {
    record();
    if (ptr <= 0) return false;
    ptr--;
    apply();
    return true;
  }
  function redo() {
    if (ptr >= stack.length - 1) return false;
    ptr++;
    apply();
    return true;
  }
  window.__edUndo = undo;
  window.__edRedo = redo;
  /* نفس الأسماء اللي زرار الرجوع في new-editor-focus.js بينده عليها */
  window.__undoHistory = undo;
  window.__redoHistory = redo;
  window.__undoPush = function () { record(); };
  window.__undoDepth = function () {
    return { undo: ptr + 1, redo: Math.max(0, stack.length - 1 - ptr) };
  };

  /* ---------- بداية الشغل ---------- */
  KEY = keyFor();
  var had = load();
  if (!had) {
    stack = [];
    ptr = -1;
    record();
  } else if (stack[ptr][0] !== snapshotHtml()) {
    /* اللي على الشاشة مش زي آخر صورة (مثلاً تعديل ما اتحفظش) — نسجله */
    record();
  }
  lastHtml = snapshotHtml();

  /* ---------- الزراير ---------- */
  function wire(sel, fn) {
    var b = document.querySelector('.tools ' + sel);
    if (!b) return;
    b.addEventListener('mousedown', function (e) {
      e.preventDefault(); e.stopPropagation(); fn();
    }, true);
    b.addEventListener('touchstart', function (e) {
      e.preventDefault(); e.stopPropagation(); fn();
    }, { capture: true, passive: false });
  }
  wire('[data-cmd="undo"]', undo);
  wire('[data-cmd="redo"]', redo);

  /* ---------- الكيبورد ---------- */
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    var inside = document.activeElement === paper || paper.contains(document.activeElement);
    if (!inside) return;
    var k = (e.key || '').toLowerCase();
    if (k === 'z') { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo(); }
    else if (k === 'y') { e.preventDefault(); e.stopPropagation(); redo(); }
  }, true);

  /* ---------- تسجيل التعديلات ---------- */
  function later() {
    clearTimeout(timer);
    timer = setTimeout(record, 700);
  }
  paper.addEventListener('input', later);
  paper.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === 'Tab') later(); });
  paper.addEventListener('paste', function () { setTimeout(record, 60); });
  paper.addEventListener('blur', record);
  document.addEventListener('visibilitychange', function () { if (document.hidden) record(); });

  /* أي تغيير برمجي (زر تولبار، صورة، جدول، رسم) بيتسجل كمان */
  ticker = setInterval(function () {
    var nowKey = keyFor();
    if (nowKey && nowKey !== KEY) {          /* النوتة أخدت رقم بعد أول حفظ */
      KEY = nowKey;
      persist();
    }
    if (snapshotHtml() !== (stack[ptr] ? stack[ptr][0] : null)) record();
  }, 900);
})();
