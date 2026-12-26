/* هامشي — بلوك «ملحوظة مهمة»: بيتحط مكان المؤشر، بيتكتب جواه، وEnter على سطر فاضي بيطلع منه.
   البناء القديم: بلوك لونه برتقالي هادي، شرطة على الجنب، و× بتشيله. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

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
  function make() {
    var d = document.createElement('div');
    d.className = 'icallout';
    d.setAttribute('contenteditable', 'false');
    d.innerHTML = '<span class="imk" aria-hidden="true"></span>' +
      '<div class="ibody is-empty" contenteditable="true" data-ph="اكتب الملحوظة…"><br></div>' +
      '<button type="button" class="irm" aria-label="حذف الملحوظة" title="حذف">' +
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>';
    return d;
  }
  function insert() {
    if (window.__closePops) window.__closePops();
    var wasFocused = (document.activeElement === paper);
    var blk = make(), b = topBlock();
    /* على الموبايل: نشيل التحديد قبل ما نغيّر الـDOM، عشان الورقة ما تاخدش تركيز والكيبورد يطلع */
    if (isPhone() && !wasFocused) { try { window.getSelection().removeAllRanges(); } catch (e) {} }
    if (!b) paper.appendChild(blk);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.textContent.trim() && !b.querySelector('img,pre,.icallout,.tblwrap')) b.replaceWith(blk);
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
      /* على الموبايل: ما نفتحش الكيبورد من زرار التولبار */
      try { blk.scrollIntoView({ block: 'center' }); } catch (e) {}
      /* الكيبورد ميطلعش من زرار التولبار: لو الورقة خدت تركيز بعد الإدخال نرجّعه */
      [0, 60, 200].forEach(function (ms) {
        setTimeout(function () {
          if (document.activeElement === paper) { try { paper.blur(); } catch (e) {} }
        }, ms);
      });
    }
    save();
  }
  window.__insertCallout = insert;

  var lastIrm = 0;
  function killCallout(b) {
    lastIrm = Date.now();
    var c = b.closest('.icallout');
    if (c) { c.remove(); save(); }
  }
  /* نفس درس بلوك الكود: الضغطة بتتمسك من pointerdown عشان اللمس ما يبلعها المحرر */
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest ? e.target.closest('.icallout .irm') : null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    killCallout(b);
  }, true);
  paper.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.irm') : null;
    if (!b) return;
    e.preventDefault();
    if (Date.now() - lastIrm < 600) return;
    killCallout(b);
  });

  paper.addEventListener('input', function (e) {
    var body = e.target.closest ? e.target.closest('.ibody') : null;
    if (!body) return;
    var txt = (body.textContent || '').replace(/\u200b/g, '').trim();
    body.classList.toggle('is-empty', !txt);
  });

  /* Enter جوه الملحوظة: سطر جديد جواها، وعلى سطر فاضي بيطلع منها ويحط سطر تحتها */
  paper.addEventListener('keydown', function (e) {
    var body = e.target.closest ? e.target.closest('.ibody') : null;
    if (!body || e.key !== 'Enter' || e.shiftKey) return;
    var txt = (body.innerText || '').replace(/\u200b/g, '');
    var sel = window.getSelection();
    var atEnd = false;
    if (sel && sel.rangeCount) {
      var r0 = sel.getRangeAt(0);
      var rg = document.createRange();
      rg.selectNodeContents(body);
      try { rg.setStart(r0.endContainer, r0.endOffset); } catch (err) {}
      atEnd = !rg.toString().trim();
    }
    if (!txt.trim() || (atEnd && /\n\s*$/.test(txt))) {
      e.preventDefault();
      var n;
      while ((n = body.lastChild)) {
        if (n.nodeType === 3 && !n.nodeValue.replace(/\u200b/g, '').trim()) { body.removeChild(n); continue; }
        if (n.nodeName === 'BR') { body.removeChild(n); continue; }
        if (n.nodeType === 1 && /^(DIV|P)$/.test(n.nodeName) && !n.textContent.replace(/\u200b/g, '').trim()) { body.removeChild(n); continue; }
        break;
      }
      if (!body.firstChild) body.innerHTML = '<br>';
      body.classList.remove('is-empty');
      var co = body.closest('.icallout');
      var p = emptyLine();
      co.after(p);
      paper.focus({ preventScroll: true });
      var rr = document.createRange();
      rr.selectNodeContents(p); rr.collapse(true);
      var ss = window.getSelection();
      ss.removeAllRanges(); ss.addRange(rr);
      save();
    }
  }, true);
})();
