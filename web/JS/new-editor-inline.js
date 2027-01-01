/* هامشي — أدوات داخل النص: لينك، لون النص، وهايليت. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  function sel() {
    var s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    if (!paper.contains(s.anchorNode)) return null;
    return s;
  }
  function save() { if (window.__edSave) window.__edSave(); }

  /* آخر تحديد جوه الورقة: بيفضل محفوظ حتى بعد ما التركيز يروح لزرار في التولبار */
  var lastRange = null;      // آخر تحديد فيه كلام (بيفضل حتى لو اللمس شاله)
  var lastCaret = null;      // آخر مكان للمؤشر
  document.addEventListener('selectionchange', function () {
    var s = window.getSelection();
    if (!s || !s.rangeCount || !paper.contains(s.anchorNode)) return;
    var r = s.getRangeAt(0).cloneRange();
    if (r.collapsed) lastCaret = r; else lastRange = r;
  });
  function withSelection(fn) {
    var s = window.getSelection();
    var live = s && s.rangeCount && paper.contains(s.anchorNode) && !s.isCollapsed;
    if (!live && lastRange) {
      paper.focus({ preventScroll: true });
      try { s.removeAllRanges(); s.addRange(lastRange); } catch (e) {}
    }
    return fn();
  }
  function isDark() { return paper.classList.contains('dark'); }

  /* ---------------- لينك ---------------- */
  var lp = document.createElement('div');
  lp.className = 'linkpop';
  lp.hidden = true;
  lp.innerHTML =
    '<input type="url" class="lk" inputmode="url" placeholder="https://" spellcheck="false" autocomplete="off">' +
    '<div class="lkrow"><button type="button" class="lkgo">' + T('Add link') + '</button>' +
    '<button type="button" class="lkrm">' + T('Remove') + '</button></div>';
  document.body.appendChild(lp);
  var lkInput = lp.querySelector('.lk');
  var lkGo = lp.querySelector('.lkgo');
  var lkRm = lp.querySelector('.lkrm');
  var savedRange = null;

  function anchorInSelection() {
    var s = sel();
    if (!s) return null;
    var n = s.anchorNode;
    if (n && n.nodeType === 3) n = n.parentNode;
    return n && n.closest ? n.closest('#paper a') : null;
  }
  function viewH() {
    var vv = window.visualViewport;
    return (vv && vv.height) ? vv.height : window.innerHeight;
  }
  function placePop(pop, trigger) {
    var r = trigger.getBoundingClientRect();
    var narrow = window.innerWidth <= 860;
    pop.style.top = '0px';
    if (narrow) { pop.style.left = '8px'; pop.style.right = '8px'; pop.style.width = 'auto'; }
    else {
      pop.style.right = 'auto'; pop.style.width = '280px';
      pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 288)) + 'px';
    }
    var h = pop.offsetHeight, top = r.bottom + 8;
    /* على الموبايل الكيبورد بيقص الشاشة: نخلي البوب-أب فوقه دايماً */
    if (top + h > viewH() - 8) top = Math.max(8, viewH() - h - 12);
    pop.style.top = top + 'px';
  }
  function anchorInRange(r) {
    if (!r) return null;
    var n = r.startContainer;
    if (n && n.nodeType === 3) n = n.parentNode;
    return n && n.closest ? n.closest('#paper a') : null;
  }
  /* على الموبايل اللمس على الزرار بيشيل التحديد قبل ما الكود يشتغل،
     فبناخد آخر تحديد فيه كلام، ولو مفيش بناخد مكان المؤشر. */
  function bestRange() {
    var s = sel();
    if (s && s.rangeCount && !s.isCollapsed) return s.getRangeAt(0).cloneRange();
    if (lastRange && !lastRange.collapsed) return lastRange.cloneRange();
    if (s && s.rangeCount) return s.getRangeAt(0).cloneRange();
    return lastCaret ? lastCaret.cloneRange() : null;
  }
  window.__openLink = function () {
    if (window.__closePops) window.__closePops();
    savedRange = bestRange();
    var a = anchorInSelection() || anchorInRange(savedRange);
    lkInput.value = a ? a.getAttribute('href') || '' : '';
    lkGo.textContent = a ? T('Update') : T('Add link');
    lkRm.style.display = a ? '' : 'none';
    lp.hidden = false;
    placePop(lp, document.querySelector('[data-act="link"]'));
    try {
      requestAnimationFrame(function () {
        try { lkInput.focus(); lkInput.select(); } catch (e) {}
        reposition();
      });
    } catch (e) {}
  };
  function closeLink() { lp.hidden = true; }
  function reposition() { if (!lp.hidden) placePop(lp, document.querySelector('[data-act="link"]')); }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', reposition);
    window.visualViewport.addEventListener('scroll', reposition);
  }
  window.addEventListener('resize', reposition);
  /* زرار الرابط: بيرد على اللمس كمان، مش على mousedown بس */
  (function bindLinkBtn(){
    var btn = document.querySelector('[data-act="link"]');
    if (!btn) return;
    var last = 0;
    var hit = function (e) {
      if (Date.now() - last < 600) return;
      last = Date.now();
      if (e && e.cancelable) e.preventDefault();
      /* الضغطة على الزرار نفسه متوصلش لمستمع الضغط بره،
         وإلا بيقفل البوب-أب في نفس اللحظة اللي بيتفتح فيها */
      if (e && e.stopPropagation) e.stopPropagation();
      window.__openLink();
    };
    var grab = function () {
      var s = window.getSelection();
      if (s && s.rangeCount && !s.isCollapsed && paper.contains(s.anchorNode)) lastRange = s.getRangeAt(0).cloneRange();
    };
    btn.addEventListener('touchstart', grab, { passive: true });
    btn.addEventListener('mousedown', grab);
    btn.addEventListener('click', hit);
    btn.addEventListener('touchend', hit);
  })();
  function caretAfter(el) {
    try {
      var r = document.createRange();
      r.setStartAfter(el); r.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
      lastCaret = r.cloneRange();
    } catch (e) {}
  }
  /* تحويل التحديد لرابط بشكل يدوي بدل execCommand:
     execCommand('createLink') مش مضمون على أندرويد وبيسيب النص من غير رابط. */
  function wrapRangeInLink(range, url) {
    try {
      var a = document.createElement('a');
      a.setAttribute('href', url);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      var frag = range.extractContents();
      a.appendChild(frag);
      range.insertNode(a);
      return a;
    } catch (e) { return null; }
  }
  function lastBlock() {
    var kids = paper.children;
    for (var i = kids.length - 1; i >= 0; i--) {
      var el = kids[i];
      if (el.tagName === 'SVG' || el.id === 'inkLayer') continue;
      return el;
    }
    return paper;
  }
  function placeCaretEnd(el) {
    try {
      var r = document.createRange();
      r.selectNodeContents(el); r.collapse(false);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      return r;
    } catch (e) { return null; }
  }
  function applyLink() {
    var focusEl = null;
    var url = (lkInput.value || '').trim();
    if (!url) { closeLink(); return; }
    if (!/^https?:\/\//i.test(url) && !/^mailto:/i.test(url)) url = 'https://' + url;
    var a = anchorInSelection() || anchorInRange(savedRange);
    if (a) {
      a.setAttribute('href', url);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      focusEl = a;
      caretAfter(a);
    } else if (savedRange && !savedRange.collapsed) {
      paper.focus({ preventScroll: true });
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(savedRange);
      var made = wrapRangeInLink(savedRange, url);
      if (made) {
        made.setAttribute('target', '_blank'); made.setAttribute('rel', 'noopener noreferrer');
        focusEl = made;
        caretAfter(made);
      }
    } else {
      /* مفيش تحديد: اللينك بيتحط عند المؤشر، ولو مفيش مؤشر في آخر سطر مكتوب
         (مش أول الورقة) وبنرحّل الشاشة عليه عشان تشوفه. */
      var wasFocused = (document.activeElement === paper);
      paper.focus({ preventScroll: true });
      var sel2 = window.getSelection();
      if (savedRange) { sel2.removeAllRanges(); sel2.addRange(savedRange); }
      var a2 = document.createElement('a');
      a2.setAttribute('href', url);
      a2.setAttribute('target', '_blank');
      a2.setAttribute('rel', 'noopener noreferrer');
      a2.textContent = url;
      var r2 = sel2.rangeCount ? sel2.getRangeAt(0) : null;
      var placed = false;
      if (wasFocused && r2 && paper.contains(r2.commonAncestorContainer)) {
        try {
          r2.deleteContents();
          r2.insertNode(a2);
          var after = document.createTextNode(' ');
          a2.parentNode.insertBefore(after, a2.nextSibling);
          var nr = document.createRange();
          nr.setStart(after, 1); nr.collapse(true);
          sel2.removeAllRanges(); sel2.addRange(nr);
          placed = true;
        } catch (e) {}
      }
      if (placed) { focusEl = a2; }
      if (!placed) {
        var host = lastBlock();
        host.appendChild(a2);
        host.appendChild(document.createTextNode(' '));
        placeCaretEnd(host);
        focusEl = a2;
      }
    }
    try { if (focusEl) focusEl.scrollIntoView({ block: 'center' }); } catch (e) {}
    normalizeLinks();
    closeLink(); save();
    if (window.__edToast) window.__edToast(T('Link added'));
  }
  lkGo.addEventListener('mousedown', function (e) { e.preventDefault(); });
  lkGo.addEventListener('click', function (e) { e.preventDefault(); applyLink(); });
  lkGo.addEventListener('touchstart', function (e) {
    if (e.cancelable) e.preventDefault();
    if (Date.now() - (lkGo.__t || 0) < 700) return;
    lkGo.__t = Date.now();
    applyLink();
  }, { passive: false });
  lkRm.addEventListener('mousedown', function (e) { e.preventDefault(); });
  lkRm.addEventListener('click', function (e) {
    e.preventDefault();
    var a = anchorInSelection() || anchorInRange(savedRange);
    if (a) { var t = document.createTextNode(a.textContent); a.parentNode.replaceChild(t, a); }
    closeLink(); save();
  });
  lkInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
    if (e.key === 'Escape') { e.preventDefault(); closeLink(); paper.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (lp.hidden) return;
    var t = e.target;
    if (t.closest && (t.closest('.linkpop') || t.closest('[data-act="link"]'))) return;
    closeLink();
  });

  /* كل لينك في الورقة بيفتح في تاب جديد، والضغط عليه في الإديتور بيفتحه
     بدل ما يحطّ المؤشر جواه. */
  function normalizeLinks() {
    [].forEach.call(paper.querySelectorAll('a[href]'), function (a) {
      var h = a.getAttribute('href') || '';
      if (!/^(https?:|mailto:)/i.test(h)) return;
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      a.style.cursor = 'pointer';
    });
  }
  normalizeLinks();
  window.addEventListener('load', normalizeLinks);
  paper.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || !paper.contains(a)) return;
    if (!lp.hidden) return;                       /* بوب-أب اللينك مفتوح */
    var s = window.getSelection();
    if (s && !s.isCollapsed) return;              /* فيه تحديد: سيبها للتحديد */
    var href = a.getAttribute('href') || '';
    if (!/^(https?:|mailto:)/i.test(href)) return;
    e.preventDefault();
    window.open(href, '_blank', 'noopener');
  }, true);

  /* ---------------- لينكات بجد: اللي بتكتبيه أو تلزقيه بيتحول لـ a ----------------
     قبل كده اللينك كان بيتحول لـ a بس من بوب-أب اللينك. أي لينك بتكتبيه أو
     تلزقيه في النص كان بيفضل نص عادي، فماكانش بيبان ولا بيتفتح. */
  var URL_START = /^(?:https?:\/\/|www\.)/i;
  function isUrl(t) {
    t = (t || '').replace(/[.,;:!?)\]]+$/, '');
    return URL_START.test(t) && t.length > 4 && !/\s/.test(t);
  }
  function mkLink(text, href) {
    var h = href || text;
    if (/^www\./i.test(h)) h = 'http://' + h;
    var a = document.createElement('a');
    a.setAttribute('href', h);
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
    a.textContent = text;
    return a;
  }
  function caretAfterNode(node) {
    try {
      var r = document.createRange();
      r.setStartAfter(node); r.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
    } catch (e) {}
  }
  /* لزق نص فيه لينك: كل لينك جوّه النص بيتحول لـ a، وباقي الكلام زي ما هو */
  paper.addEventListener('paste', function (e) {
    var dt = e.clipboardData;
    if (!dt) return;
    if (dt.getData('text/html')) return;              /* لزق منسق: سيبيه للمتصفح */
    var text = dt.getData('text/plain');
    if (!text || !/(https?:\/\/|(^|\s)www\.)/i.test(text)) return;
    e.preventDefault();
    var frag = document.createDocumentFragment();
    var last = null;
    text.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { last = document.createTextNode(part); frag.appendChild(last); return; }
      var core = part.replace(/[.,;:!?)\]]+$/, '');
      var tail = part.slice(core.length);
      if (isUrl(core)) {
        last = mkLink(core, core); frag.appendChild(last);
        if (tail) { last = document.createTextNode(tail); frag.appendChild(last); }
      } else {
        last = document.createTextNode(part); frag.appendChild(last);
      }
    });
    var s = window.getSelection();
    if (!s || !s.rangeCount || !paper.contains(s.anchorNode)) {
      paper.appendChild(frag);
    } else {
      var r = s.getRangeAt(0);
      r.deleteContents();
      r.insertNode(frag);
    }
    if (last) caretAfterNode(last);
    normalizeLinks(); save();
  });
  /* كتابة لينك وبعدها مسافة أو إنتر: الكلمة بتتحول لـ a في مكانها */
  paper.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    var s = window.getSelection();
    if (!s || !s.rangeCount || !s.isCollapsed) return;
    var node = s.anchorNode;
    if (!node || node.nodeType !== 3 || !paper.contains(node)) return;
    var off = s.anchorOffset;
    var before = node.textContent.slice(0, off);
    var m = before.match(/((?:https?:\/\/|www\.)[^\s<>"']+)$/i);
    if (!m || !isUrl(m[1])) return;
    var url = m[1];
    var r = document.createRange();
    r.setStart(node, off - url.length); r.setEnd(node, off);
    r.deleteContents();
    var a = mkLink(url, url);
    r.insertNode(a);
    var after = document.createTextNode(e.key === ' ' ? ' ' : '');
    a.parentNode.insertBefore(after, a.nextSibling);
    caretAfterNode(after);
    if (e.key === ' ') e.preventDefault();
    normalizeLinks(); save();
  });
  /* أي لينك في الورقة بعد التحميل: نفس الشكل ونفس السلوك */
  setTimeout(normalizeLinks, 0);

  /* ---------------- هايليت ---------------- */
  var HI_LIGHT = ['#f7e08a', '#bfe3a8', '#b9d7f7', '#f3bcd6'];
  var HI_DARK = ['#6b5a1e', '#33502f', '#274766', '#5a2b40'];
  var hp = document.createElement('div');
  hp.className = 'hipop';
  hp.hidden = true;
  document.body.appendChild(hp);
  function paintHi() {
    hp.innerHTML = '';
    var list = (isDark() ? HI_DARK : HI_LIGHT).slice();
    list.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.style.background = c; b.dataset.c = c;
      b.setAttribute('aria-label', T('Highlight'));
      hp.appendChild(b);
    });
    var none = document.createElement('button');
    none.type = 'button'; none.className = 'none'; none.textContent = T('None');
    hp.appendChild(none);
  }
  function wrap(prop, value) {
    var out = withSelection(function () {
      var s = window.getSelection();
      if (!s || !s.rangeCount) return false;
      var r = s.getRangeAt(0);
      if (r.collapsed) return false;
      var span = document.createElement('span');
      if (value === null) { return false; }
      span.style[prop] = value;
      try { r.surroundContents(span); }
      catch (e) {
        try { var frag = r.extractContents(); span.appendChild(frag); r.insertNode(span); }
        catch (e2) { return false; }
      }
      var sel2 = window.getSelection();
      var r2 = document.createRange(); r2.selectNodeContents(span);
      sel2.removeAllRanges(); sel2.addRange(r2);
      return true;
    });
    if (out) save();
    else if (window.__edToast) window.__edToast(T('Select some text first'));
    return out;
  }
  function unwrap(prop) {
    var out = withSelection(function () {
      var s = window.getSelection();
      if (!s || !s.rangeCount) return false;
      var n = s.anchorNode;
      if (n && n.nodeType === 3) n = n.parentNode;
      var host = n && n.closest ? n.closest('#paper span') : null;
      var touched = false;
      while (host && paper.contains(host)) {
        if (host.style && host.style[prop]) { host.style[prop] = ''; touched = true;
          if (!host.getAttribute('style')) { var pa = host.parentNode; while (host.firstChild) pa.insertBefore(host.firstChild, host); pa.removeChild(host); }
        }
        host = host.parentNode && host.parentNode.closest ? host.parentNode.closest('#paper span') : null;
      }
      return touched;
    });
    if (out) save();
    return out;
  }
  function applyHi(colour) {
    if (!colour) { unwrap('backgroundColor'); return; }
    var done = withSelection(function () {
      var sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
      try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
      var ok = false;
      try { ok = document.execCommand('hiliteColor', false, colour); } catch (e) { ok = false; }
      return !!ok;
    });
    if (!done) done = wrap('backgroundColor', colour);
    if (done) save();
    else if (window.__edToast) window.__edToast(T('Select some text first'));
  }
  document.addEventListener('hameshi:close-menus', function () { hp.hidden = true; lp.hidden = true; });
  window.__applyColour = function (hex) { wrap('color', hex); };
  window.__openHighlight = function () {
    if (window.__closePops) window.__closePops();
    paintHi();
    hp.hidden = false;
    placePop(hp, document.getElementById('btnHi'));
  };
  hp.addEventListener('mousedown', function (e) { e.preventDefault(); });
  hp.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    e.preventDefault();
    hp.hidden = true;
    if (b.classList.contains('none')) applyHi(null);
    else if (b.dataset.c) applyHi(b.dataset.c);
  });
  document.addEventListener('click', function (e) {
    if (hp.hidden) return;
    var t = e.target;
    if (t.closest && (t.closest('.hipop') || t.closest('#btnHi'))) return;
    hp.hidden = true;
  });
  window.__markColour = function (colour) {
    var btn = document.getElementById('btnColor');
    if (btn) btn.style.setProperty('--inkdot', colour);
  };
})();

/* ---------- سحب لتحت بيقفل شيت إعدادات النوتة على الموبايل ---------- */
(function(){
  var panel=document.getElementById('panel'), x=document.getElementById('panelX');
  if(!panel||!x) return;
  var y0=null, dy=0;
  panel.addEventListener('touchstart',function(e){
    if(window.innerWidth>860||panel.scrollTop>0){ y0=null; return; }
    y0=e.touches[0].clientY; dy=0; panel.style.transition='none';
  },{passive:true});
  panel.addEventListener('touchmove',function(e){
    if(y0===null) return;
    dy=Math.max(0,e.touches[0].clientY-y0);
    panel.style.transform='translateY('+dy+'px)';
  },{passive:true});
  function end(){
    if(y0===null) return;
    panel.style.transition=''; panel.style.transform='';
    var close=dy>70; y0=null;
    if(close) x.click();
  }
  panel.addEventListener('touchend',end);
  panel.addEventListener('touchcancel',end);
})();

/* ---------- السطر الجديد ما يورّثش لون السطر اللي قبله ----------
   لما الكلام كله متلوّن وبتدوس Enter في آخر السطر، المتصفح بيكمّل جوه نفس الـspan،
   فالسطر الجديد يطلع بنفس اللون. هنا بنطلع من الـspan ونبدأ سطر نضيف بلون النص الافتراضي. */
(function () {
  var paper = document.getElementById('paper');
  if (!paper) return;

  function colourSpanOf(node) {
    var el = node && node.nodeType === 3 ? node.parentElement : node;
    if (!el || !el.closest) return null;
    var span = el.closest('span[style*="color"],font[color]');
    if (!span || !paper.contains(span)) return null;
    /* لون الورقة نفسه مش لون سطر: لو اللون جاي من .paper نسيبه */
    return span;
  }

  function restIsEmpty(span) {
    var blk = span.parentElement;
    if (!blk) return true;
    var seen = false, empty = true;
    for (var n = blk.firstChild; n; n = n.nextSibling) {
      if (n === span) { seen = true; continue; }
      if (!seen) continue;
      if (n.nodeType === 3) { if (n.textContent.trim()) return false; }
      else if (n.nodeName === 'BR') { continue; }
      else return false;
    }
    return empty;
  }

  paper.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    var s = window.getSelection();
    if (!s || !s.rangeCount || !s.isCollapsed) return;
    var n = s.anchorNode;
    if (!n || !paper.contains(n)) return;
    var span = colourSpanOf(n);
    if (!span) return;

    var caret = s.getRangeAt(0).cloneRange();
    var contents = document.createRange();
    contents.selectNodeContents(span);
    var atEnd = false;
    try { atEnd = caret.compareBoundaryPoints(Range.END_TO_END, contents) === 0; } catch (err) {}
    if (!atEnd && !restIsEmpty(span)) return;

    e.preventDefault();
    var blk = span.closest('p,div,li,h1,h2,h3,blockquote') || span;
    var tag = /^(H1|H2|H3|LI|BLOCKQUOTE)$/.test(blk.tagName) ? 'p' : blk.tagName.toLowerCase();
    var np = document.createElement(tag);
    np.innerHTML = '<br>';
    blk.after(np);
    var r = document.createRange();
    r.setStart(np, 0); r.collapse(true);
    s.removeAllRanges(); s.addRange(r);
    if (window.__edSave) window.__edSave();
  }, true);
})();
