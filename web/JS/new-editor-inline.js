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
  var lastRange = null;
  document.addEventListener('selectionchange', function () {
    var s = window.getSelection();
    if (s && s.rangeCount && paper.contains(s.anchorNode)) lastRange = s.getRangeAt(0).cloneRange();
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
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
    pop.style.top = top + 'px';
  }
  window.__openLink = function () {
    if (window.__closePops) window.__closePops();
    var s = sel();
    savedRange = s && s.rangeCount ? s.getRangeAt(0).cloneRange() : null;
    var a = anchorInSelection();
    lkInput.value = a ? a.getAttribute('href') || '' : '';
    lkGo.textContent = a ? T('Update') : T('Add link');
    lkRm.style.display = a ? '' : 'none';
    lp.hidden = false;
    placePop(lp, document.querySelector('[data-act="link"]'));
    if (!a) { try { lkInput.focus(); } catch (e) {} }
  };
  function closeLink() { lp.hidden = true; }
  /* زرار الرابط: بيرد على اللمس كمان، مش على mousedown بس */
  (function bindLinkBtn(){
    var btn = document.querySelector('[data-act="link"]');
    if (!btn) return;
    var last = 0;
    var hit = function (e) {
      if (Date.now() - last < 600) return;
      last = Date.now();
      if (e && e.cancelable) e.preventDefault();
      window.__openLink();
    };
    btn.addEventListener('click', hit);
    btn.addEventListener('touchend', hit);
  })();
  function applyLink() {
    var url = (lkInput.value || '').trim();
    if (!url) { closeLink(); return; }
    if (!/^https?:\/\//i.test(url) && !/^mailto:/i.test(url)) url = 'https://' + url;
    var a = anchorInSelection();
    if (a) {
      a.setAttribute('href', url);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    } else if (savedRange && !savedRange.collapsed) {
      paper.focus({ preventScroll: true });
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(savedRange);
      try { document.execCommand('createLink', false, url); } catch (e) {}
      [].forEach.call(paper.querySelectorAll('a[href="' + url + '"]'), function (el) {
        el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener');
      });
    } else {
      /* مفيش تحديد: اللينك بيتحط عند المؤشر، ولو مفيش مؤشر في آخر النوتة */
      paper.focus({ preventScroll: true });
      var sel2 = window.getSelection();
      if (savedRange) { sel2.removeAllRanges(); sel2.addRange(savedRange); }
      var a2 = document.createElement('a');
      a2.setAttribute('href', url);
      a2.setAttribute('target', '_blank');
      a2.setAttribute('rel', 'noopener');
      a2.textContent = url;
      var r2 = sel2.rangeCount ? sel2.getRangeAt(0) : null;
      if (r2 && paper.contains(r2.commonAncestorContainer)){
        r2.deleteContents();
        r2.insertNode(a2);
        var after = document.createTextNode(' ');
        a2.parentNode.insertBefore(after, a2.nextSibling);
        var nr = document.createRange();
        nr.setStart(after, 1); nr.collapse(true);
        sel2.removeAllRanges(); sel2.addRange(nr);
      } else {
        paper.appendChild(a2);
      }
    }
    closeLink(); save();
  }
  lkGo.addEventListener('mousedown', function (e) { e.preventDefault(); });
  lkGo.addEventListener('click', function (e) { e.preventDefault(); applyLink(); });
  lkRm.addEventListener('mousedown', function (e) { e.preventDefault(); });
  lkRm.addEventListener('click', function (e) {
    e.preventDefault();
    var a = anchorInSelection();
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
