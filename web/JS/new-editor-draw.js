/* هامشي — الرسم بالقلم على النوتة: قلم وممحاة، ٣ سُمك، ٥ ألوان.
   الحبر محفوظ جوه النوتة نفسها (svg جوه الورقة) فبينزل مع الحفظ ويفضل بعد الريلود. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  var layer = document.getElementById('inkLayer');
  if (!paper || !layer) return;

  var WIDTHS = [2, 4, 8];
  var TONES = ['ink', 'orange', 'green', 'brick', 'slate'];
  var HEX = { orange: '#D0531B', green: '#4F6B4A', brick: '#9C4436', slate: '#3D4F63' };
  var NAMES = { ink: 'Ink', orange: 'Orange', green: 'Green', brick: 'Brick', slate: 'Slate' };
  function nm(k) { return T(NAMES[k] || k); }

  var strokes = [];
  var w = 4, tone = 'ink', tool = null;
  var live = null, livePath = null;

  function paperInk() {
    var c = (getComputedStyle(paper).color || '').trim();
    return c && c !== 'rgba(0, 0, 0, 0)' ? c : '#2A241C';
  }
  function colour() { return tone === 'ink' ? paperInk() : (HEX[tone] || paperInk()); }
  function save() { if (window.__edSave) window.__edSave(); }

  function layerRect() { return layer.getBoundingClientRect(); }
  function pt(ev) {
    var r = layerRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  }
  function pathD(s) {
    var p = s.pts;
    if (!p.length) return '';
    if (p.length === 1) return 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1) + 'l.1 0';
    var d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (var i = 1; i < p.length - 1; i++) {
      var mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
      d += 'Q' + p[i][0].toFixed(1) + ' ' + p[i][1].toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1);
    }
    var e = p[p.length - 1];
    return d + 'L' + e[0].toFixed(1) + ' ' + e[1].toFixed(1);
  }
  function encode(s) {
    return s.pts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(';');
  }
  function render() {
    layer.innerHTML = strokes.map(function (s) {
      return '<path data-w="' + s.w + '" data-c="' + s.c + '" data-pts="' + encode(s) + '" ' +
        'd="' + pathD(s) + '" style="stroke:' + s.c + ';stroke-width:' + s.w + '"/>';
    }).join('');
  }
  function loadFromDom() {
    strokes = [];
    /* نوتات قديمة كان الحبر متحفظ جواها كـsvg: نسحبه و نشيل النسخ الزيادة */
    var extras = paper.querySelectorAll('svg.inklayer');
    [].forEach.call(extras, function (sv) {
      if (sv === layer) return;
      [].forEach.call(sv.querySelectorAll('path'), function (p) {
        var pts = (p.getAttribute('data-pts') || '').split(';').filter(Boolean).map(function (pair) {
          var xy = pair.split(',');
          return [parseFloat(xy[0]) || 0, parseFloat(xy[1]) || 0];
        });
        if (pts.length) strokes.push({ w: parseFloat(p.getAttribute('data-w')) || 4, c: p.getAttribute('data-c') || paperInk(), pts: pts });
      });
      sv.remove();
    });
    [].forEach.call(layer.querySelectorAll('path'), function (p) {
      var pts = (p.getAttribute('data-pts') || '').split(';').filter(Boolean).map(function (pair) {
        var xy = pair.split(',');
        return [parseFloat(xy[0]) || 0, parseFloat(xy[1]) || 0];
      });
      if (pts.length) strokes.push({ w: parseFloat(p.getAttribute('data-w')) || 4, c: p.getAttribute('data-c') || paperInk(), pts: pts });
    });
    if (strokes.length) render();
  }
  loadFromDom();
  /* الحبر المحفوظ في إعدادات النوتة (الطريقة الحالية) */
  if (window.NOTE_SET && window.NOTE_SET.ink && window.NOTE_SET.ink.length) {
    strokes = window.NOTE_SET.ink.map(function (s) {
      return { w: +s.w || 4, c: s.c || paperInk(), pts: (s.pts || []).map(function (q) { return [+q[0], +q[1]]; }) };
    });
    render();
  }
  window.__edInkData = function () {
    return strokes.map(function (s) {
      return { w: s.w, c: s.c, pts: s.pts.map(function (q) { return [+q[0].toFixed(1), +q[1].toFixed(1)]; }) };
    });
  };
  window.__edInkLoad = function (list) {
    strokes = (list || []).map(function (s) {
      return { w: +s.w || 4, c: s.c || paperInk(), pts: (s.pts || []).map(function (q) { return [+q[0], +q[1]]; }) };
    });
    render();
  };
  /* الحبر بيترسم بعد ما الخطوط تحمّل، زي البناء القديم */
  setTimeout(render, 400);
  window.addEventListener('resize', function () { if (strokes.length) render(); });

  /* ---------- الشريط اللي بيطلع مع القلم ---------- */
  var pop = document.createElement('div');
  pop.className = 'drawpop';
  pop.hidden = true;
  document.body.appendChild(pop);

  function paint() {
    var erasing = tool === 'eraser';
    var html = '<div class="drawhead"><b>' + T(erasing ? 'Eraser' : 'Pen') + '</b>' +
      '<span class="drawacts"><button type="button" class="ddone">Done</button>' +
      '<button type="button" class="dclose" aria-label="' + T('Close') + '">' +
      '<svg viewBox="0 0 24 24" fill="none"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>' +
      '</button></span></div>';
    if (erasing) {
      html += '<p class="dhint">' + T('The eraser removes a whole stroke. Pick the pen to draw again.') + '</p>' +
        '<div class="drow"><button type="button" class="dpen">' + T('Pen') + '</button></div>';
    } else {
      html += '<div class="drow"><span class="dlab">' + T('Width') + '</span><div class="dw">' +
        WIDTHS.map(function (x) {
          return '<button type="button" data-w="' + x + '" class="' + (x === w ? 'on' : '') + '" aria-label="Width ' + x + '"><i style="--d:' + (x * 1.8 + 2) + 'px"></i></button>';
        }).join('') + '</div></div>' +
        '<div class="drow"><span class="dlab">' + T('Colour') + '</span><div class="dc">' +
        TONES.map(function (t) {
          return '<button type="button" data-t="' + t + '" class="' + (t === tone ? 'on' : '') + '" style="background:' +
            (t === 'ink' ? paperInk() : HEX[t]) + '" aria-label="' + nm(t) + '"></button>';
        }).join('') + '</div></div>' +
        '<div class="drow"><button type="button" class="ders">' + T('Eraser') + '</button></div>';
    }
    pop.innerHTML = html;
  }

  function place() {
    var trigger = document.getElementById('btnPen');
    if (!trigger) return;
    var r = trigger.getBoundingClientRect();
    var narrow = window.innerWidth <= 860;
    pop.style.top = '0px';
    if (narrow) { pop.style.left = '8px'; pop.style.right = '8px'; pop.style.width = 'auto'; }
    else {
      pop.style.right = 'auto'; pop.style.width = '300px';
      pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 308)) + 'px';
    }
    var h = pop.offsetHeight, top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
    pop.style.top = top + 'px';
  }

  function apply() {
    var on = !!tool;
    paper.classList.toggle('drawing', on);
    layer.style.pointerEvents = on ? 'auto' : 'none';
    layer.style.cursor = tool === 'eraser' ? 'cell' : 'crosshair';
    paper.setAttribute('contenteditable', on ? 'false' : 'true');
    var btn = document.getElementById('btnPen');
    if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }
    if (on) { try { getSelection().removeAllRanges(); } catch (e) {} }
    paint();
    if (!pop.hidden) place();
  }

  function open() {
    /* بوب-أب واحد بس مفتوح في المحرر، ولوحة الإعدادات بتتقفل */
    if (window.__closePops) window.__closePops();
    if (window.__closePanel) window.__closePanel();
    pop.hidden = false;
    paint();
    place();
  }
  window.__closeDrawPanel = function () {
    pop.hidden = true;
    if (tool) { tool = null; apply(); }
  };
  document.addEventListener('hameshi:close-menus', function () { pop.hidden = true; });
  function closePop() { pop.hidden = true; }

  var lastToggle = 0;
  function toggle() {
    lastToggle = Date.now();
    if (tool) { tool = null; apply(); closePop(); return; }
    tool = 'pen';
    apply();
    open();
  }
  window.__drawToggle = toggle;
  /* على الموبايل مش كل لمحة بتبعت mousedown: الزرار بيرد على اللمس برضه */
  (function bindPen(){
    var btn = document.getElementById('btnPen');
    if (!btn) return;
    var hit = function (e) {
      if (Date.now() - lastToggle < 600) return;
      if (e && e.cancelable) e.preventDefault();
      toggle();
    };
    btn.addEventListener('click', hit);
    btn.addEventListener('touchend', hit);
  })();

  pop.addEventListener('mousedown', function (e) { e.preventDefault(); });
  pop.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    if (b.classList.contains('ddone') || b.classList.contains('dclose')) { toggle(); return; }
    if (b.classList.contains('ders')) { tool = 'eraser'; apply(); return; }
    if (b.classList.contains('dpen')) { tool = 'pen'; apply(); return; }
    if (b.dataset.w) { w = parseInt(b.dataset.w, 10) || 4; paint(); place(); return; }
    if (b.dataset.t) { tone = b.dataset.t; paint(); place(); return; }
  });
  document.addEventListener('click', function (e) {
    if (pop.hidden) return;
    var t = e.target;
    if (t.closest && (t.closest('.drawpop') || t.closest('#btnPen') || t.closest('#paper'))) return;
    closePop();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !pop.hidden) { if (tool) toggle(); else closePop(); }
  });

  /* ---------- الرسم نفسه ---------- */
  layer.setAttribute('contenteditable', 'false');
  paper.addEventListener('pointerdown', function (ev) {
    if (!tool) return;
    ev.preventDefault();
    try { paper.setPointerCapture(ev.pointerId); } catch (e) {}
    if (tool === 'eraser') { erase(ev); return; }
    live = { w: w, c: colour(), pts: [pt(ev)] };
    livePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    livePath.setAttribute('style', 'stroke:' + live.c + ';stroke-width:' + live.w);
    livePath.setAttribute('d', pathD(live));
    layer.appendChild(livePath);
  });
  paper.addEventListener('pointermove', function (ev) {
    if (!tool) return;
    if (tool === 'eraser') { if (ev.buttons) erase(ev); return; }
    if (!live) return;
    ev.preventDefault();
    var p = pt(ev), q = live.pts[live.pts.length - 1];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.2) return;
    live.pts.push(p);
    livePath.setAttribute('d', pathD(live));
  });
  function finish() {
    if (tool === 'eraser') { save(); return; }
    if (!live) return;
    strokes.push(live);
    live = null; livePath = null;
    render();
    save();
  }
  paper.addEventListener('pointerup', finish);
  paper.addEventListener('pointercancel', finish);
  paper.addEventListener('pointerleave', function (ev) { if (live && !ev.buttons) finish(); });

  function erase(ev) {
    var p = pt(ev), R = 13, n = strokes.length;
    strokes = strokes.filter(function (s) {
      return !s.pts.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < R; });
    });
    if (strokes.length !== n) { render(); save(); }
  }

  window.__drawState = function () {
    return { on: !!tool, tool: tool, w: w, tone: tone, strokes: strokes.length };
  };
})();
