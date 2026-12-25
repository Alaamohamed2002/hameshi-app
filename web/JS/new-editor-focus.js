/* هامشي — سلوك المحرر على الموبايل.
   ١) لمسة على أي زرار في التولبار أو البانل ما تسيبش الورقة: التركيز بيفضل
      مكانه، الكيبورد ما يتقفلش ويفتح تاني، والمؤشر بيرجع زي ما كان.
   ٢) زرار الرجوع في أندرويد بيمشي جوّه التطبيق: من المحرر للرئيسية،
      ومن الرئيسية يخرج براحته. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var hadFocus = false;
  var lastRange = null;

  paper.addEventListener('focus', function () { hadFocus = true; });
  paper.addEventListener('blur', function () {
    setTimeout(function () { hadFocus = false; }, 0);
  });

  document.addEventListener('selectionchange', function () {
    var sel = window.getSelection();
    if (sel && sel.rangeCount && paper.contains(sel.anchorNode)) {
      lastRange = sel.getRangeAt(0).cloneRange();
    }
  });

  function restoreCaret() {
    if (document.activeElement === paper) return;
    try {
      paper.focus({ preventScroll: true });
      if (lastRange) {
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(lastRange);
      }
    } catch (e) { /* متصفح قديم: التركيز لوحده كفاية */ }
  }

  /* اللي محتاج التحديد بس هو اللي بيرجّع المؤشر. أي زرار تاني في التولبار أو النافبار
     ما يفتحش الكيبورد ولا يرجّع التركيز للورقة. */
  var CONTROLS = '.tools [data-cmd], .tools [data-block], .tools .fontpick, .panel .dot';
  function afterControl(e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest(CONTROLS) || !hadFocus) return;
    setTimeout(restoreCaret, 0);
  }
  document.addEventListener('mousedown', afterControl);
  document.addEventListener('touchstart', afterControl, { passive: true });

  /* ---------- المؤشر ما يغيبش تحت الكيبورد ---------- */
  function caretRect() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width || r.height || r.top)) return r;
    var rects = sel.getRangeAt(0).getClientRects();
    return rects && rects.length ? rects[0] : null;
  }

  function keepCaretVisible() {
    if (document.activeElement !== paper) return;
    var sel = window.getSelection();
    /* التحديد مش كتابة: ما نزوّمش ولا نحرّك الصفحة تحت إيدها */
    if (sel && !sel.isCollapsed) return;
    var r = caretRect();
    if (!r) return;
    /* مستطيل فاضي معناه إن المتصفح مش عارف مكان المؤشر: ما نحركش الورقة */
    if (!r.width && !r.height && !r.top) return;
    var vv = window.visualViewport;
    var viewTop = vv ? vv.offsetTop : 0;
    var viewH = vv ? vv.height : window.innerHeight;
    var topLimit = viewTop + 90;
    var bottomLimit = viewTop + viewH - 70;
    if (r.top >= topLimit && r.bottom <= bottomLimit) return;
    var box = paper;
    var delta = r.top < topLimit ? r.top - topLimit - 40 : r.bottom - bottomLimit + 40;
    var before = box.scrollTop;
    box.scrollTop = before + delta;
    if (Math.abs(box.scrollTop - before) < 2) window.scrollBy(0, delta);
  }

  var pending = null;
  function scheduleKeep() {
    var sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    if (pending) clearTimeout(pending);
    pending = setTimeout(keepCaretVisible, 60);
  }
  paper.addEventListener('focus', scheduleKeep);
  paper.addEventListener('keyup', scheduleKeep);
  paper.addEventListener('input', scheduleKeep);
  document.addEventListener('selectionchange', scheduleKeep);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleKeep);
    window.visualViewport.addEventListener('scroll', scheduleKeep);
  }

  /* ---------- زرار الرجوع في أندرويد: كل رجوع بيلغي آخر حركة ---------- */
  var histDepth = 1;
  function snapNow(){ return paper.innerHTML; }
  var histSnap = snapNow();
  function pushEditorState(){
    try { history.pushState({ hameshiEditor: 1, g: ++histDepth }, '', location.href); } catch (e) {}
  }
  if (history.state && history.state.hameshiEditor) histDepth = history.state.g || 1;
  else pushEditorState();

  window.addEventListener('popstate', function () {
    var before = snapNow();
    var changed = false;
    try {
      if (window.__undoHistory) {
        changed = window.__undoHistory();
      } else {
        var wasFocused = (document.activeElement === paper);
        if (!wasFocused) paper.focus({ preventScroll: true });
        document.execCommand('undo');
        if (!wasFocused) paper.blur();
        changed = snapNow() !== before;
      }
    } catch (e) {}
    if (changed) { histSnap = snapNow(); pushEditorState(); return; }
    /* مفيش حاجة تترجع: الرجوع يخرج من النوتة زي الطبيعي */
    location.replace('/new/');
  });
})();
