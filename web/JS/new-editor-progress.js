/* هامشي — بلوك التقدّم: تقدّم / كورس / ميزانية.
   منقول من البناء القديم (web/JS/app.js: P_LABELS / pRead / pMath / pText / pChipLabel /
   renderCourseRing / renderPBlock / makePBlock / openProgressSheet) بنفس اختياراتها:
   التقدّم = حلقة، الكورس = حلقة مقسومة على عدد الدروس، الميزانية = شريط، وأرقام عربية.
   التغيير الوحيد: الورقة هنا #paper وفيه ورق غامق، فالألوان بقت currentColor. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var SHAPE_LABEL = { progress: 'Progress', course: 'Course', budget: 'Budget' };
  var FIELD_LABEL = {
    progress: { total: 'Total', done: 'Done' },
    course:   { total: 'Lessons', done: 'Done' },
    budget:   { total: 'Total', done: 'Spent' }
  };

  function save() { if (window.__edSave) window.__edSave(); }
  function isPhone() { return window.matchMedia('(max-width:860px)').matches; }
  function arNum(v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function num(v) { return arNum(v); }
  function arCount(n, one, two, few, many) {
    return n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? few : many);
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._pt);
    t._pt = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }

  /* ---------- قراءة الأرقام وحسابها ---------- */
  function pRead(el) {
    return {
      shape: el.dataset.shape || 'progress',
      name: el.dataset.name || '',
      done: parseInt(el.dataset.done, 10) || 0,
      total: parseInt(el.dataset.total, 10) || 0,
      week: parseInt(el.dataset.week, 10) || 0
    };
  }
  function pMath(d) {
    var total = Math.max(0, d.total);
    var done = Math.min(Math.max(0, d.done), total);
    return { total: total, done: done, left: Math.max(0, total - done), pct: total > 0 ? Math.round(done / total * 100) : 0 };
  }
  function pText(d, m) {
    if (d.shape === 'course') {
      var lessonWord = arCount(m.left, 'درس واحد', 'درسان', num(m.left) + ' دروس', num(m.left) + ' درس');
      var left = 'فاضلك ' + lessonWord + ' من ' + num(m.total);
      var hint = '';
      if (d.week > 0 && m.left > 0) {
        var weeks = Math.ceil(m.left / d.week);
        var span = arCount(weeks, 'أسبوع واحد', 'أسبوعين', num(weeks) + ' أسابيع', num(weeks) + ' أسبوع');
        hint = 'بمعدل ' + num(d.week) + ' في الأسبوع، تخلصي في ' + span;
      }
      return { left: left, hint: hint };
    }
    if (d.shape === 'budget') {
      return {
        left: 'فاضلك ' + num(m.left) + ' من ' + num(m.total),
        hint: 'صرفت ' + num(m.done) + ' لحد دلوقتي'
      };
    }
    return { left: 'فاضلك ' + num(m.left) + ' من ' + num(m.total), hint: '' };
  }
  function chipLabel(shape) { return SHAPE_LABEL[shape] || SHAPE_LABEL.progress; }

  /* ---------- الكورس: حلقة متقطّعة، شريحة لكل درس ---------- */
  function renderCourseRing(box, m) {
    if (!box) return;
    box.textContent = '';
    var n = m.total;
    if (n < 1) { box.hidden = true; return; }
    box.hidden = false;
    var done = Math.min(m.done, n);
    var cx = 60, cy = 60, R = 48;
    var slot = 360 / n;
    var dash = Math.max(slot * 0.62, Math.min(slot * 0.62 + 0.6, slot - 1.4));
    function pt(deg, r) {
      var rad = (deg - 90) * Math.PI / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('aria-hidden', 'true');
    var pale = 'color-mix(in srgb, currentColor 17%, transparent)';
    var step = Math.min(26, 640 / n);
    for (var i = 0; i < n; i++) {
      var a0 = i * slot + (slot - dash) / 2;
      var a1 = a0 + dash;
      var p0 = pt(a0, R), p1 = pt(a1, R);
      var big = dash > 180 ? 1 : 0;
      var path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) +
        'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2));
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke-width', '11');
      path.setAttribute('stroke', i < done ? 'currentColor' : (i === done ? 'var(--orange)' : pale));
      path.setAttribute('class', 'sring-slice');
      path.style.animationDelay = (i * step).toFixed(0) + 'ms';
      svg.appendChild(path);
    }
    var wrap = document.createElement('span');
    wrap.className = 'pblock__sring';
    wrap.appendChild(svg);
    var mid = document.createElement('span');
    mid.className = 'pblock__sring-c';
    var numEl = document.createElement('b');
    numEl.className = 'pblock__sring-n';
    numEl.textContent = num(done);
    var ofEl = document.createElement('span');
    ofEl.className = 'pblock__sring-of';
    ofEl.textContent = 'من ' + num(m.total);
    mid.appendChild(numEl);
    mid.appendChild(ofEl);
    wrap.appendChild(mid);
    box.appendChild(wrap);
  }

  function renderPBlock(el) {
    if (!el || !el.classList || !el.classList.contains('pblock')) return;
    var d = pRead(el), m = pMath(d), txt = pText(d, m);
    var head =
      '<div class="pblock__top">' +
        '<span class="pblock__name"></span>' +
        '<button class="pblock__chip" type="button">' +
          '<span class="pblock__chip-t"></span>' +
          '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9.5l6 5.5 6-5.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</div>';
    var body;
    if (d.shape === 'progress') {
      var R = 45.5, C = 2 * Math.PI * R, dash = (m.pct / 100) * C;
      body =
        '<div class="pblock__ringrow">' +
          '<span class="pblock__ring">' +
            '<svg viewBox="0 0 104 104" aria-hidden="true">' +
              '<circle class="rg-track" cx="52" cy="52" r="' + R + '"></circle>' +
              '<circle class="rg-fill" cx="52" cy="52" r="' + R + '" stroke-dasharray="' + dash.toFixed(1) + ' ' + C.toFixed(1) + '"></circle>' +
            '</svg>' +
            '<span class="pblock__ring-c"><b class="pblock__ring-pct"></b><span class="pblock__ring-cap"></span></span>' +
          '</span>' +
          '<div class="pblock__ringtxt"><p></p></div>' +
        '</div>' +
        (txt.hint ? '<p class="pblock__hint"></p>' : '');
    } else if (d.shape === 'course') {
      body =
        '<div class="pblock__sringwrap"></div>' +
        '<p class="pblock__left"></p>' +
        (txt.hint ? '<p class="pblock__hint"></p>' : '');
    } else {
      body =
        '<div class="pblock__bar"><span class="pblock__barfill"></span></div>' +
        '<p class="pblock__left"></p>' +
        (txt.hint ? '<p class="pblock__hint"></p>' : '');
    }
    el.innerHTML = head + body;
    el.querySelector('.pblock__name').textContent = d.name || chipLabel(d.shape);
    el.querySelector('.pblock__chip-t').textContent = chipLabel(d.shape);
    el.querySelector('.pblock__chip').setAttribute('aria-label', T('Numbers'));
    if (d.shape === 'progress') {
      el.querySelector('.pblock__ring-pct').textContent = num(m.pct) + '٪';
      el.querySelector('.pblock__ring-cap').textContent = T('Done');
      el.querySelector('.pblock__ringtxt p').textContent = txt.left;
    } else if (d.shape === 'course') {
      renderCourseRing(el.querySelector('.pblock__sringwrap'), m);
      el.querySelector('.pblock__left').textContent = txt.left;
    } else {
      var fill = el.querySelector('.pblock__barfill');
      fill.style.width = '0%';
      el.querySelector('.pblock__left').textContent = txt.left;
      requestAnimationFrame(function () { fill.style.width = m.pct + '%'; });
    }
    if (txt.hint) el.querySelector('.pblock__hint').textContent = txt.hint;
  }

  function makePBlock(d) {
    var el = document.createElement('div');
    el.className = 'pblock';
    el.setAttribute('contenteditable', 'false');
    el.dataset.shape = d.shape;
    el.dataset.name = d.name;
    el.dataset.done = d.done;
    el.dataset.total = d.total;
    el.dataset.week = d.week;
    renderPBlock(el);
    return el;
  }

  /* ---------- الشيت الصغير: الأرقام ---------- */
  var sheet = document.createElement('div');
  sheet.className = 'psheet';
  sheet.hidden = true;
  sheet.innerHTML =
    '<div class="pshead"><b>' + T('Numbers') + '</b><span class="pssub">' + T('Type the numbers, and I will do the rest.') + '</span>' +
      '<button type="button" class="psx" aria-label="' + T('Close') + '">' +
      '<svg viewBox="0 0 24 24" fill="none"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>' +
      '</button></div>' +
    '<div class="psshapes">' +
      '<button type="button" data-pshape="progress">شريط تقدّم</button>' +
      '<button type="button" data-pshape="course">' + T('Course') + '</button>' +
      '<button type="button" data-pshape="budget">' + T('Budget') + '</button>' +
    '</div>' +
    '<input type="text" class="psname" placeholder="' + T('Name (course fees)') + '" autocomplete="off">' +
    '<div class="psfields">' +
      '<label><span class="pslbl psltotal">' + T('Total') + '</span>' +
        '<input type="text" inputmode="numeric" class="psnum" data-f="total" autocomplete="off"></label>' +
      '<label><span class="pslbl psldone">' + T('Done') + '</span>' +
        '<input type="text" inputmode="numeric" class="psnum" data-f="done" autocomplete="off"></label>' +
    '</div>' +
    '<div class="psweek" hidden><label><span class="pslbl">في الأسبوع</span>' +
      '<input type="text" inputmode="numeric" class="psnum" data-f="week" autocomplete="off"></label>' +
      '<em>' + T('So I can work out when you finish') + '</em></div>' +
    '<button type="button" class="psgo">' + T('Add block') + '</button>';
  document.body.appendChild(sheet);

  var shape = 'progress', editing = null, openedAt = 0;
  var nameIn = sheet.querySelector('.psname');
  var totalIn = sheet.querySelector('[data-f="total"]');
  var doneIn = sheet.querySelector('[data-f="done"]');
  var weekIn = sheet.querySelector('[data-f="week"]');
  var weekRow = sheet.querySelector('.psweek');
  var goBtn = sheet.querySelector('.psgo');
  var lTotal = sheet.querySelector('.psltotal');
  var lDone = sheet.querySelector('.psldone');

  function paintShape() {
    [].forEach.call(sheet.querySelectorAll('[data-pshape]'), function (b) {
      b.classList.toggle('is-on', b.dataset.pshape === shape);
    });
    var set = FIELD_LABEL[shape] || FIELD_LABEL.progress;
    lTotal.textContent = set.total;
    lDone.textContent = set.done;
    weekRow.hidden = shape !== 'course';
  }
  function placeSheet() {
    sheet.style.top = '';
    sheet.style.bottom = '';
    if (isPhone()) sheet.style.bottom = '14px';
    else sheet.style.top = '66px';
  }
  function openSheet(block) {
    if (window.__closePops) window.__closePops();
    editing = block || null;
    var d = block ? pRead(block) : { shape: 'progress', name: '', done: 0, total: 0, week: 0 };
    shape = d.shape;
    nameIn.value = d.name;
    totalIn.value = d.total ? String(d.total) : '';
    doneIn.value = d.done ? String(d.done) : '';
    weekIn.value = d.week ? String(d.week) : '';
    goBtn.textContent = block ? T('Update block') : T('Add block');
    paintShape();
    placeSheet();
    openedAt = Date.now();
    sheet.hidden = false;
  }
  function closeSheet() {
    /* نفس حماية قايمة الجداول: الضغطة اللي بتفتح الشيت ما تقفلوش */
    if (Date.now() - openedAt < 350) return;
    sheet.hidden = true;
    editing = null;
  }
  window.__openProgress = function (block) { openSheet(block); };

  [].forEach.call(sheet.querySelectorAll('[data-pshape]'), function (b) {
    b.addEventListener('click', function () { shape = b.dataset.pshape; paintShape(); });
  });
  [totalIn, doneIn, weekIn].forEach(function (inp) {
    inp.addEventListener('input', function () {
      var v = inp.value.replace(/[^\d]/g, '').slice(0, 9);
      if (v !== inp.value) inp.value = v;
    });
  });
  sheet.querySelector('.psx').addEventListener('click', closeSheet);
  /* ما بنقفلش الشيت على hameshi:close-menus: المحرر بيبعت الحدث ده مع أي ضغطة،
     والشيت بتاعنا بيتقفل لوحده لما الضغطة تكون برّاه. */
  document.addEventListener('click', function (e) {
    if (sheet.hidden || Date.now() - openedAt < 350) return;
    var t = e.target;
    if (t.closest && (t.closest('.psheet') || t.closest('#tbProgress') || t.closest('.pblock__chip'))) return;
    closeSheet();
  });

  /* ---------- الإدراج مكان المؤشر ---------- */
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

  goBtn.addEventListener('click', function () {
    var d = {
      shape: shape,
      name: (nameIn.value || '').trim(),
      total: parseInt(totalIn.value, 10) || 0,
      done: parseInt(doneIn.value, 10) || 0,
      week: shape === 'course' ? (parseInt(weekIn.value, 10) || 0) : 0
    };
    if (d.total <= 0) { toast(T('The total has to be more than zero.')); return; }
    if (d.done > d.total) { toast(T('Done is more than the total. Check the two numbers.')); return; }
    var target = editing;
    closeSheet();
    if (target && target.isConnected) {
      target.dataset.shape = d.shape;
      target.dataset.name = d.name;
      target.dataset.done = d.done;
      target.dataset.total = d.total;
      target.dataset.week = d.week;
      renderPBlock(target);
      save();
      return;
    }
    var blk = makePBlock(d);
    var b = topBlock();
    if (!b) paper.appendChild(blk);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.textContent.trim() &&
             !b.querySelector('img,pre,.icallout,.tblwrap,.shpblock,.pblock,.code')) b.replaceWith(blk);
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
      try { blk.scrollIntoView({ block: 'center' }); } catch (e) {}
    }
    save();
  });

  var trigger = document.getElementById('tbProgress');
  if (trigger) {
    trigger.addEventListener('mousedown', function (e) {
      e.preventDefault();
      openSheet(null);
      /* نقفل القايمة بعد ما الضغطة تخلص، عشان الضغطة نفسها ما تضيعش */
      setTimeout(function () {
        var pop = document.getElementById('popMore');
        if (pop) pop.hidden = true;
      }, 220);
    });
  }

  /* الضغط على شريحة البلوك بتفتح الأرقام تاني */
  paper.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('.pblock__chip') : null;
    if (!chip) return;
    var blk = chip.closest('.pblock');
    if (blk) { e.preventDefault(); openSheet(blk); }
  });

  /* البلوكات المحفوظة بتتحسب تاني لما النوتة تفتح */
  [].forEach.call(paper.querySelectorAll('.pblock'), renderPBlock);
})();
