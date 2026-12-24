/* هامشي — القوايم: نقط، أرقام، وتشيك بوكس.
   الزرار بيحوّل السطر لليستة، وبيدوس تاني يرجعها سطر عادي.
   Enter بيكمّل الليستة، وEnter على عنصر فاضي بيقفلها.
   Tab و Shift+Tab بيدخلوا ويطلعوا مستوى واحد. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var SEL_BULLET = '[data-cmd="insertUnorderedList"]';
  var SEL_NUMBER = '[data-cmd="insertOrderedList"]';
  var SEL_CHECK = '[data-act="check"]';

  function sel() { return window.getSelection(); }
  function elOf(node) { return node && node.nodeType === 3 ? node.parentNode : node; }

  function caretRange() {
    var s = sel();
    if (!s || !s.rangeCount) return null;
    var r = s.getRangeAt(0);
    if (!r.startContainer || !paper.contains(r.startContainer)) return null;
    return r;
  }

  /* السطر اللي المؤشر فيه: p، li، h1..h3، أو .ck */
  function blockOf(node) {
    var n = elOf(node);
    if (!n || !paper.contains(n)) return null;
    var b = n.closest ? n.closest('li,p,h1,h2,h3,div,.ck') : null;
    if (!b || b === paper || !paper.contains(b)) return null;
    /* البلوكات اللي مش سطور كتابة (كود، عنوان الصفحة، الكالوت) */
    if (b.classList && (b.classList.contains('code') || b.classList.contains('hrow') ||
        b.classList.contains('callout') || b.classList.contains('txt'))) return null;
    return b;
  }

  function placeCaret(node, atStart) {
    if (!node) return;
    var r = document.createRange();
    r.selectNodeContents(node);
    r.collapse(!!atStart);
    var s = sel();
    if (s) { s.removeAllRanges(); s.addRange(r); }
    try { paper.focus({ preventScroll: true }); } catch (e) { paper.focus(); }
  }

  function caretToEnd() {
    var last = paper.lastElementChild;
    if (!last) { var p = document.createElement('p'); p.innerHTML = '<br>'; paper.appendChild(p); last = p; }
    var target = last.classList && last.classList.contains('ck') ? last.querySelector('.txt') : last;
    placeCaret(target, false);
  }

  function save() { if (window.__edSave) window.__edSave(); }

  function blankNode(node) {
    if (!node) return true;
    if (node.querySelector && node.querySelector('img,table,.code')) return false;
    return !node.textContent.replace(/\u200b/g, '').trim();
  }

  /* ---------- التشيك بوكس ---------- */
  function makeCheck(html, sub) {
    var ck = document.createElement('div');
    ck.className = 'ck' + (sub ? ' sub' : '');
    var box = document.createElement('span');
    box.className = 'box';
    box.setAttribute('contenteditable', 'false');
    var txt = document.createElement('span');
    txt.className = 'txt';
    txt.innerHTML = html || '<br>';
    ck.appendChild(box);
    ck.appendChild(txt);
    return ck;
  }
  function checkText(ck) { return ck.querySelector('.txt') || ck; }

  function uncheck(ck) {
    var txt = checkText(ck);
    var p = document.createElement('p');
    p.innerHTML = txt.innerHTML || '<br>';
    if (blankNode(txt)) p.innerHTML = '<br>';
    ck.parentNode.replaceChild(p, ck);
    placeCaret(p, false);
    return p;
  }

  /* ---------- الليستات ---------- */
  function listOf(node) {
    var b = blockOf(node);
    return b && b.tagName === 'LI' ? b.closest('ul,ol') : null;
  }

  function makeList(tag) { return document.createElement(tag === 'ol' ? 'ol' : 'ul'); }

  /* سطر عادي (أو تشيك) -> عنصر في ليستة */
  function toListItem(tag) {
    var b = blockOf(sel() && sel().anchorNode);
    if (b && b.closest('table')) return;
    var html = '';
    if (b && b.classList.contains('ck')) html = checkText(b).innerHTML;
    else if (b) html = b.innerHTML;
    var li = document.createElement('li');
    li.innerHTML = html || '<br>';
    var list = makeList(tag);
    list.appendChild(li);
    if (b && b.parentNode) b.parentNode.replaceChild(list, b);
    else paper.appendChild(list);
    placeCaret(li, false);
  }

  /* عنصر في ليستة -> سطر عادي، والليستة تتقسم حواليه */
  function unlist(li) {
    var list = li.closest('ul,ol');
    var tag = list.tagName;
    var p = document.createElement('p');
    p.innerHTML = li.innerHTML || '<br>';

    var before = [], after = [];
    var n = li.previousElementSibling;
    while (n) { before.unshift(n); n = n.previousElementSibling; }
    n = li.nextElementSibling;
    while (n) { after.push(n); n = n.nextElementSibling; }

    li.parentNode.removeChild(li);

    if (!before.length && !after.length) {
      list.parentNode.replaceChild(p, list);
    } else {
      if (!before.length) { list.parentNode.replaceChild(p, list); }
      else if (!after.length) { list.parentNode.insertBefore(p, list.nextSibling); }
      else {
        var tail = makeList(tag);
        after.forEach(function (x) { tail.appendChild(x); });
        list.parentNode.insertBefore(p, list.nextSibling);
        p.parentNode.insertBefore(tail, p.nextSibling);
      }
    }
    placeCaret(p, false);
    return p;
  }

  /* تبديل نوع الليستة: نقط <-> أرقام */
  function switchList(list, tag) {
    if (!list) return null;
    var target = tag === 'ol' ? 'OL' : 'UL';
    if (list.tagName === target) return list;
    var fresh = makeList(tag);
    while (list.firstChild) fresh.appendChild(list.firstChild);
    list.parentNode.replaceChild(fresh, list);
    return fresh;
  }

  function toggleList(tag) {
    if (!caretRange()) caretToEnd();
    var b = blockOf(sel() && sel().anchorNode);
    if (!b) return;
    if (b.closest('table')) return;

    if (b.tagName === 'LI') {
      var list = b.closest('ul,ol');
      var wanted = tag === 'ol' ? 'OL' : 'UL';
      if (list.tagName === wanted) unlist(b);
      else { switchList(list, tag); placeCaret(b, false); }
    } else {
      toListItem(tag);
    }
    save();
    refresh();
  }

  function toggleCheck() {
    if (!caretRange()) caretToEnd();
    var b = blockOf(sel() && sel().anchorNode);
    if (!b) return;
    if (b.closest('table')) return;

    if (b.classList.contains('ck')) { uncheck(b); save(); refresh(); return; }

    var html = b.innerHTML;
    var sub = false;
    if (b.tagName === 'LI') {
      var list = b.closest('ul,ol');
      var prev = b.previousElementSibling;
      sub = !!prev;
    }
    var ck = makeCheck(html, sub);
    if (b.tagName === 'LI') {
      var l = b.closest('ul,ol');
      b.parentNode.removeChild(b);
      if (!l.querySelector('li')) l.parentNode.replaceChild(ck, l);
      else l.parentNode.insertBefore(ck, l.nextSibling);
    } else {
      b.parentNode.replaceChild(ck, b);
    }
    placeCaret(checkText(ck), false);
    save();
    refresh();
  }

  /* ---------- Enter و Tab جوه التشيك ---------- */
  function enterInCheck(ck) {
    var txt = checkText(ck);
    if (blankNode(txt)) { uncheck(ck); save(); return; }

    var r = caretRange();
    var next = makeCheck('', ck.classList.contains('sub'));
    if (r && txt.contains(r.startContainer)) {
      var after = document.createRange();
      after.setStart(r.endContainer, r.endOffset);
      after.setEnd(txt, txt.childNodes.length);
      var frag = after.extractContents();
      next.querySelector('.txt').appendChild(frag);
      if (blankNode(next.querySelector('.txt'))) next.querySelector('.txt').innerHTML = '<br>';
    }
    ck.parentNode.insertBefore(next, ck.nextSibling);
    placeCaret(checkText(next), true);
    save();
  }

  /* Tab: مستوى واحد بس، في الليستات والتشيك */
  function nest(e) {
    var b = blockOf(sel() && sel().anchorNode);
    if (!b) return false;
    if (b.closest('table')) return false;

    if (b.classList.contains('ck')) {
      e.preventDefault();
      b.classList.toggle('sub', !e.shiftKey);
      save();
      return true;
    }
    if (b.tagName !== 'LI') return false;
    var list = b.closest('ul,ol');
    if (!list) return false;
    e.preventDefault();

    if (!e.shiftKey) {
      var prev = b.previousElementSibling;
      if (!prev || prev.tagName !== 'LI') return true;
      var sub = prev.querySelector(':scope > ul, :scope > ol');
      if (!sub) { sub = makeList(list.tagName); prev.appendChild(sub); }
      sub.appendChild(b);
    } else {
      var parentLi = list.parentNode;
      if (!parentLi || parentLi.tagName !== 'LI') return true;
      var outer = parentLi.parentNode;
      /* العنصر واللي بعده يطلعوا بره، بعد الأب */
      var moving = [b];
      var n = b.nextElementSibling;
      while (n) { moving.push(n); n = n.nextElementSibling; }
      var anchor = parentLi;
      moving.forEach(function (li) {
        outer.insertBefore(li, anchor.nextSibling);
        anchor = li;
      });
      if (!list.querySelector('li')) list.parentNode.removeChild(list);
    }
    placeCaret(b, false);
    save();
    return true;
  }

  /* Enter على آخر عنصر فاضي في ليستة بيطلّع سطر عادي، بس المتصفح بيعمله div.
     بنرجّعه p عشان المسافات تفضل زي باقي الورقة. */
  function blockChildOfPaper() {
    var s = sel();
    if (!s || !s.rangeCount) return null;
    var n = elOf(s.getRangeAt(0).startContainer);
    while (n && n.parentNode && n.parentNode !== paper) n = n.parentNode;
    return n && n.parentNode === paper ? n : null;
  }
  function divToParagraph() {
    var b = blockChildOfPaper();
    if (!b || b.tagName !== 'DIV' || b.className) return;
    var p = document.createElement('p');
    p.innerHTML = b.innerHTML || '<br>';
    paper.replaceChild(p, b);
    placeCaret(p, true);
  }
  paper.addEventListener('keyup', function (e) {
    if (e.key === 'Enter') divToParagraph();
  });

  paper.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') { nest(e); return; }
    if (e.key !== 'Enter' || e.shiftKey) return;
    var b = blockOf(sel() && sel().anchorNode);
    if (!b || !b.classList.contains('ck')) return;
    e.preventDefault();
    enterInCheck(b);
  }, true);

  /* Backspace في أول عنصر تشيك فاضي بيرجّعه سطر عادي */
  paper.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace') return;
    var b = blockOf(sel() && sel().anchorNode);
    if (!b || !b.classList.contains('ck')) return;
    var r = caretRange();
    if (!r || !r.collapsed) return;
    if (r.startOffset === 0 && blankNode(checkText(b))) { e.preventDefault(); uncheck(b); save(); }
  });

  /* ---------- الحالة على الزراير ---------- */
  function setOn(selector, on) {
    [].forEach.call(document.querySelectorAll('.tools ' + selector), function (b) {
      b.classList.toggle('on', !!on);
    });
  }
  function refresh() {
    var b = blockOf(sel() && sel().anchorNode);
    var inUl = false, inOl = false, inCk = false;
    if (b) {
      if (b.classList.contains('ck')) inCk = true;
      else {
        var l = b.closest('ul,ol');
        if (l) { inUl = l.tagName === 'UL'; inOl = l.tagName === 'OL'; }
      }
    }
    setOn(SEL_BULLET, inUl);
    setOn(SEL_NUMBER, inOl);
    setOn(SEL_CHECK, inCk);
  }
  document.addEventListener('selectionchange', refresh);
  paper.addEventListener('keyup', refresh);
  paper.addEventListener('mouseup', refresh);
  paper.addEventListener('click', refresh);

  /* ---------- الزراير: بنمسكها قبل الهاندلر القديم ---------- */
  function wire(selector, fn) {
    [].forEach.call(document.querySelectorAll('.tools ' + selector), function (b) {
      b.addEventListener('mousedown', function (e) {
        e.preventDefault(); e.stopPropagation(); fn();
      }, true);
      b.addEventListener('touchstart', function (e) {
        e.preventDefault(); e.stopPropagation(); fn();
      }, { capture: true, passive: false });
    });
  }
  wire(SEL_BULLET, function () { toggleList('ul'); });
  wire(SEL_NUMBER, function () { toggleList('ol'); });
  wire(SEL_CHECK, toggleCheck);

  refresh();
})();
