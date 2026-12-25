/* هامشي — الصورة في المحرر، بنفس سلوك النسخة القديمة:
   بتتصغّر وبتتضغط على الدخول، وليها مقبض تحجيم وزرار شيل. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  var input = document.getElementById('imgIn');
  if (!paper || !input) return;

  /* أقصى ضلع، ودرجة الضغط، ومحاولات أخف لو الصورة طلعت تقيلة على النوتة */
  var TRIES = [
    { max: 1000, q: 0.78 },
    { max: 860,  q: 0.68 },
    { max: 720,  q: 0.58 }
  ];
  var SOFT_LIMIT = 220 * 1024;   /* حجم البيانات بعد الضغط، قبل الـbase64 */

  function readFile(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
  }
  function loadImage(url) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = no;
      im.src = url;
    });
  }
  function encode(im, max, q) {
    var k = Math.min(1, max / Math.max(im.width, im.height));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(im.width * k));
    cv.height = Math.max(1, Math.round(im.height * k));
    var ctx = cv.getContext('2d');
    ctx.drawImage(im, 0, 0, cv.width, cv.height);
    var out = '';
    try { out = cv.toDataURL('image/webp', q); } catch (e) { out = ''; }
    if (!out || out.indexOf('data:image/webp') !== 0) {
      try { out = cv.toDataURL('image/jpeg', q); } catch (e) { out = ''; }
    }
    return out;
  }
  function bytesOf(dataUrl) {
    var i = dataUrl.indexOf(',');
    var b64 = dataUrl.slice(i + 1);
    return Math.round(b64.length * 0.75);
  }

  function makeImgBlock(src, width) {
    var blk = document.createElement('div');
    blk.className = 'imgblock';
    blk.contentEditable = 'false';
    blk.innerHTML = '<span class="imgwrap"><img alt="">' +
      '<span class="rz" title="' + T('Resize') + '"></span><span class="rm" title="' + T('Remove') + '">\u00d7</span></span>';
    var img = blk.querySelector('img');
    img.src = src;
    if (width) img.style.width = width + 'px';
    return blk;
  }

  function topBlockOf(node) {
    var n = node;
    while (n && n.parentNode !== paper) n = n.parentNode;
    return n;
  }
  function insertTop(el, anchor) {
    var ref = anchor && anchor.parentNode === paper ? anchor : null;
    if (!ref) {
      var sel = window.getSelection();
      if (sel && sel.rangeCount) {
        var r = sel.getRangeAt(0);
        if (paper.contains(r.startContainer)) {
          var node = r.startContainer;
          if (node === paper) node = paper.childNodes[Math.min(r.startOffset, paper.childNodes.length - 1)] || null;
          ref = node ? topBlockOf(node) : null;
        }
      }
    }
    if (ref && ref.parentNode === paper) {
      if (/^(P|DIV)$/.test(ref.tagName) && !ref.textContent.trim() && !ref.querySelector('img,table,.code')) {
        ref.parentNode.replaceChild(el, ref);
      } else {
        ref.parentNode.insertBefore(el, ref.nextSibling);
      }
    } else {
      paper.appendChild(el);
    }
    var nx = el.nextElementSibling;
    if (!nx || !/^(P|DIV)$/.test(nx.tagName)) {
      var p = document.createElement('p');
      p.innerHTML = '<br>';
      el.parentNode.insertBefore(p, el.nextSibling);
      nx = p;
    }
    return nx;
  }

  /* البلوك اللي كانت المؤشرة فيه وقت ما فتحت منتقي الملفات (المنتقي بياخد التركيز) */
  var anchor = null;
  document.addEventListener('mousedown', function (e) {
    var t = e.target;
    if (!t || !t.closest || !t.closest('[data-act="image"]')) return;
    var sel = window.getSelection();
    if (sel && sel.rangeCount && paper.contains(sel.anchorNode)) anchor = topBlockOf(sel.anchorNode);
  });

  input.addEventListener('change', function () {
    var f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    var at = anchor; anchor = null;
    readFile(f).then(function (url) {
      return loadImage(url).then(function (im) { return { im: im }; });
    }).then(function (o) {
      var data = '';
      for (var i = 0; i < TRIES.length; i++) {
        data = encode(o.im, TRIES[i].max, TRIES[i].q);
        if (!data) break;
        if (bytesOf(data) <= SOFT_LIMIT) break;
      }
      if (!data) { toast(T('That image would not open.')); return; }
      var first = Math.min(paper.clientWidth || 320, 260);
      var blk = makeImgBlock(data, first);
      var nx = insertTop(blk, at);
      if (nx && nx.parentNode) {
        var r = document.createRange();
        r.setStart(nx, 0); r.collapse(true);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        paper.focus({ preventScroll: true });
      }
      if (window.__edSave) window.__edSave();
    }).catch(function () { toast(T('That image would not open.')); });
  });

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  /* تحجيم بالسحب + شيل */
  paper.addEventListener('pointerdown', function (e) {
    var rz = e.target.closest && e.target.closest('.imgwrap .rz');
    if (!rz) return;
    e.preventDefault();
    var blk = rz.closest('.imgblock');
    var img = blk && blk.querySelector('img');
    if (!img) return;
    var max = paper.clientWidth || 600;
    var rtl = getComputedStyle(paper).direction === 'rtl';
    try { rz.setPointerCapture(e.pointerId); } catch (err) {}
    function move(ev) {
      var r = img.getBoundingClientRect();
      var w = rtl ? r.right - ev.clientX : ev.clientX - r.left;
      w = Math.max(90, Math.min(max, w));
      img.style.width = Math.round(w) + 'px';
    }
    function up() {
      rz.removeEventListener('pointermove', move);
      rz.removeEventListener('pointerup', up);
      rz.removeEventListener('pointercancel', up);
      if (window.__edSave) window.__edSave();
    }
    rz.addEventListener('pointermove', move);
    rz.addEventListener('pointerup', up);
    rz.addEventListener('pointercancel', up);
  });
  paper.addEventListener('mousedown', function (e) {
    if (e.target.closest && e.target.closest('.imgwrap .rz, .imgwrap .rm')) e.preventDefault();
  });
  paper.addEventListener('click', function (e) {
    var rm = e.target.closest && e.target.closest('.imgwrap .rm');
    if (!rm) return;
    var blk = rm.closest('.imgblock');
    if (!blk) return;
    e.preventDefault();
    var nx = blk.nextElementSibling;
    blk.remove();
    if (nx && nx.parentNode) {
      var r = document.createRange();
      r.setStart(nx, 0); r.collapse(true);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
      paper.focus({ preventScroll: true });
    }
    if (window.__edSave) window.__edSave();
  });
})();
