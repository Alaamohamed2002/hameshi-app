/* هامشي — الأشكال: مستطيل، دائرة، سهم، خط.
   منقولة من البناء القديم (web/JS/app.js: SHAPES / shapeMarkup / drawShape / fitShape /
   makeShape / insertShape / سحب وتكبير الشكل) والتغيير الوحيد اللي فرضه المحرر الجديد:
   --rule بدل --lh، والورقة اسمها #paper. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var SHAPES = {
    rect:   { w: 200, h: 120, both: true },
    circle: { w: 130, h: 130, both: true },
    arrow:  { w: 200, h: 30,  both: false },
    line:   { w: 200, h: 30,  both: false }
  };

  function save() { if (window.__edSave) window.__edSave(); }
  function isPhone() { return window.matchMedia('(max-width:860px)').matches; }

  function rulePx() {
    var v = parseFloat(getComputedStyle(paper).getPropertyValue('--rule'));
    return (isFinite(v) && v > 8) ? v : 34;
  }
  function contentWidth() {
    var cs = getComputedStyle(paper);
    var w = paper.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    return Math.max(80, w || 260);
  }
  /* نفس معادلة البناء القديم: الخط والسهم بيقعدوا على مسطرة جوه البلوك */
  function ruleY(h) {
    var base = rulePx() * 0.66;
    return Math.round(Math.min(Math.max(base, 11), Math.max(11, h - 11)));
  }
  function shapeMarkup(kind, w, h) {
    var p = 3, y = ruleY(h), arm = 10;
    if (kind === 'rect') {
      return '<rect class="shp" x="' + p + '" y="' + p + '" width="' + (w - 2 * p) + '" height="' + (h - 2 * p) + '" rx="8"/>';
    }
    if (kind === 'circle') {
      return '<ellipse class="shp" cx="' + (w / 2) + '" cy="' + (h / 2) + '" rx="' + (w / 2 - p) + '" ry="' + (h / 2 - p) + '"/>';
    }
    if (kind === 'line') {
      return '<line class="shp shp-open" x1="' + p + '" y1="' + y + '" x2="' + (w - p) + '" y2="' + y + '"/>';
    }
    return '<path class="shp shp-open" d="M' + (w - p) + ' ' + y + 'H' + p +
      'M' + (p + 15) + ' ' + (y - arm) + 'L' + p + ' ' + y + 'L' + (p + 15) + ' ' + (y + arm) + '"/>';
  }
  function draw(blk) {
    var wrap = blk.querySelector('.shpwrap'), svg = blk.querySelector('svg');
    if (!wrap || !svg) return;
    var w = Math.round(parseFloat(wrap.style.width)) || 200;
    var h = Math.round(parseFloat(wrap.style.height)) || 30;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.innerHTML = shapeMarkup(blk.dataset.kind, w, h);
  }
  /* البلوك بياخد ارتفاعه من مضاعفات المسطرة، فالسطور تحته تفضل مظبوطة */
  function fit(blk) {
    var wrap = blk.querySelector('.shpwrap');
    if (!wrap) return;
    var rule = rulePx();
    var h = parseFloat(wrap.style.height) || 30;
    blk.style.height = Math.max(rule, Math.ceil(h / rule) * rule) + 'px';
  }

  function make(kind) {
    var d = SHAPES[kind];
    var blk = document.createElement('div');
    blk.className = 'shpblock';
    blk.setAttribute('contenteditable', 'false');
    blk.dataset.kind = kind;
    var w = Math.min(d.w, contentWidth());
    blk.innerHTML =
      '<span class="shpwrap" style="width:' + w + 'px;height:' + d.h + 'px">' +
        '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>' +
        '<span class="shpbar">' +
          '<span class="shprz" title="' + T('Resize') + '" role="button" aria-label="' + T('Resize') + '"></span>' +
          '<span class="shprm" title="' + T('Remove') + '" role="button" aria-label="' + T('Remove') + '">×</span>' +
        '</span>' +
      '</span>';
    draw(blk);
    fit(blk);
    return blk;
  }

  /* ---------- الإدراج مكان المؤشر، زي «ملحوظة مهمة» ---------- */
  function topBlock() {
    var s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    var n = s.anchorNode;
    if (!n || !paper.contains(n)) return null;
    var el = n.nodeType === 1 ? n : n.parentElement;
    while (el && el.parentElement !== paper) el = el.parentElement;
    if (!el || el.parentElement !== paper || el.id === 'inkLayer') return null;
    return el;
  }
  function emptyLine() {
    var p = document.createElement('p');
    p.innerHTML = '<br>';
    return p;
  }
  function insert(kind) {
    if (!SHAPES[kind]) return;
    if (window.__closePops) window.__closePops();
    var blk = make(kind);
    var b = topBlock();
    if (!b) paper.appendChild(blk);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.textContent.trim() &&
             !b.querySelector('img,pre,.icallout,.tblwrap,.shpblock,.code')) b.replaceWith(blk);
    else b.after(blk);
    var nx = blk.nextElementSibling;
    if (!nx || !/^(P|DIV)$/.test(nx.tagName)) { nx = emptyLine(); blk.after(nx); }
    if (!isPhone()) {
      paper.focus({ preventScroll: true });
      var r = document.createRange();
      r.selectNodeContents(nx);
      r.collapse(true);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    } else {
      /* على الموبايل: ما نفتحش الكيبورد من زرار التولبار */
      try { blk.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
    save();
  }
  window.__insertShape = insert;

  [].forEach.call(document.querySelectorAll('[data-shape]'), function (btn) {
    btn.addEventListener('mousedown', function (e) {
      e.preventDefault();
      insert(btn.dataset.shape);
      var pop = document.getElementById('popMore');
      if (pop) pop.hidden = true;
    });
  });

  /* قوايم التولبار (··· والألوان) كانت بتتقص لأن التولبار overflow:hidden، فمحدش
     يقدر يشوفها ولا يدوس عليها. بنحطها fixed تحت زرارها، وده اللي بيخلي الأشكال
     والسطر «Insert table» و«Code block» يشتغلوا من التولبار أصلاً. */
  function placePop(btn, pop) {
    if (!btn || !pop) return;
    var r = btn.getBoundingClientRect();
    var w = pop.offsetWidth || 150;
    pop.style.position = 'fixed';
    pop.style.top = Math.round(r.bottom + 8) + 'px';
    pop.style.left = Math.round(Math.max(8, Math.min(r.left, window.innerWidth - w - 8))) + 'px';
    pop.style.right = 'auto';
  }
  [].forEach.call(document.querySelectorAll('#tools .morewrap'), function (w) {
    var btn = w.querySelector('button'), pop = w.querySelector('.pop');
    if (!btn || !pop) return;
    btn.addEventListener('mousedown', function () { placePop(btn, pop); }, true);
    btn.addEventListener('click', function () { placePop(btn, pop); }, true);
    window.addEventListener('resize', function () { if (!pop.hidden) placePop(btn, pop); });
  });

  /* ---------- السحب والتكبير والحذف (زي البناء القديم) ---------- */
  paper.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var rm = t.closest('.shprm');
    if (rm) {
      e.preventDefault();
      var dead = rm.closest('.shpblock');
      if (dead) { dead.remove(); save(); }
      return;
    }

    var rz = t.closest('.shprz');
    var blk = t.closest('.shpblock');
    if (!blk) return;
    var wrap = blk.querySelector('.shpwrap');
    if (!wrap) return;
    var rtl = getComputedStyle(paper).direction === 'rtl';
    var kind = blk.dataset.kind;
    e.preventDefault();

    if (rz) {
      try { rz.setPointerCapture(e.pointerId); } catch (err) {}
      var w0 = parseFloat(wrap.style.width) || 200;
      var h0 = parseFloat(wrap.style.height) || 30;
      var sx = e.clientX, sy = e.clientY;
      var resize = function (ev) {
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        var off = parseFloat(wrap.style.marginInlineStart) || 0;
        var w = w0 + (rtl ? -dx : dx);
        w = Math.max(40, Math.min(blk.clientWidth - off, w));
        wrap.style.width = Math.round(w) + 'px';
        if (SHAPES[kind].both) wrap.style.height = Math.round(Math.max(24, Math.min(420, h0 + dy))) + 'px';
        draw(blk);
        fit(blk);
      };
      var resizeEnd = function () {
        rz.removeEventListener('pointermove', resize);
        rz.removeEventListener('pointerup', resizeEnd);
        rz.removeEventListener('pointercancel', resizeEnd);
        save();
      };
      rz.addEventListener('pointermove', resize);
      rz.addEventListener('pointerup', resizeEnd);
      rz.addEventListener('pointercancel', resizeEnd);
      return;
    }

    /* تحريك: بالعرض بيزح الشكل، وبالطول بيرتبه بين البلوكات */
    var px = e.clientX, py = e.clientY;
    var off0 = parseFloat(wrap.style.marginInlineStart) || 0;
    var moved = false;
    try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
    var move = function (ev) {
      var dx = ev.clientX - px, dy = ev.clientY - py;
      if (!moved && Math.sqrt(dx * dx + dy * dy) < 5) return;
      moved = true;
      blk.style.transform = 'translateY(' + dy + 'px)';
      var dEnd = rtl ? -dx : dx;
      var free = Math.max(0, Math.min(blk.clientWidth - wrap.offsetWidth, blk.clientWidth - 62));
      wrap.style.marginInlineStart = Math.round(Math.max(0, Math.min(free, off0 + dEnd))) + 'px';
    };
    var up = function (ev) {
      wrap.removeEventListener('pointermove', move);
      wrap.removeEventListener('pointerup', up);
      wrap.removeEventListener('pointercancel', up);
      blk.style.transform = '';
      if (!moved) return;
      var y = ev.clientY;
      var sibs = [].filter.call(paper.children, function (c) {
        return c !== blk && c.id !== 'inkLayer';
      });
      var before = null;
      for (var i = 0; i < sibs.length; i++) {
        var r = sibs[i].getBoundingClientRect();
        if (y < r.top + r.height / 2) { before = sibs[i]; break; }
      }
      if (before) paper.insertBefore(blk, before);
      else paper.appendChild(blk);
      save();
    };
    wrap.addEventListener('pointermove', move);
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
  });
})();
