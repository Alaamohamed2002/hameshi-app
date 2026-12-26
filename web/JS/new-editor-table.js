/* هامشي — الجداول في المحرر: إدراج جدول، وإضافة صف/عمود وحذفهم، والتنقل بـTab.
   الجدول بيتحط في بلوك لوحده (مش جوّه فقرة)، ولو عريض بيتحرك جوه صندوقه بالعرض. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  var bar = document.getElementById('tableBar');
  if (!paper || !bar) return;
  var cell = null;
  var CELL_MIN = 90;         /* أقل عرض للعمود على اللابتوب */
  var CELL_MIN_PHONE = 150;  /* على الموبايل: عمود يقدر يشيل جملة عادية من غير قطع */

  function caretInTable() {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === 3) node = node.parentNode;
    return node && node.closest ? node.closest('#paper table') : null;
  }
  function currentCell(table) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === 3) node = node.parentNode;
    var c = node && node.closest ? node.closest('td,th') : null;
    return c && table.contains(c) ? c : null;
  }
  function focusCell(c) {
    if (!c) return;
    var r = document.createRange();
    r.selectNodeContents(c); r.collapse(true);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    paper.focus({ preventScroll: true });
  }
  var lastTable = null, lastCell = null;
  function liveTable() { return caretInTable() || lastTable; }
  function liveCell(t) { return (cell && t && t.contains(cell)) ? cell : lastCell; }
  function sync() {
    var table = caretInTable();
    cell = table ? currentCell(table) : null;
    if (table && cell) { lastTable = table; lastCell = cell; }
    /* الشريط ما يختفيش والضغطة عليه لسه بتحصل: على اللمس التركيز بيسيب الخلية
       فالشريط كان بيختفي من تحت الصباع والزرار ما بيتضغطش */
    var onBar = bar.contains(document.activeElement) || bar._touching;
    bar.hidden = !(table || (onBar && lastTable));
  }
  document.addEventListener('selectionchange', sync);
  /* اللمس على شريط الجدول ما ياخدش التركيز من الخلية */
  bar.addEventListener('touchstart', function () { bar._touching = true; }, {passive: true});
  bar.addEventListener('pointerdown', function () { bar._touching = true; });
  ['touchend', 'touchcancel', 'pointerup', 'pointercancel'].forEach(function (ev) {
    bar.addEventListener(ev, function () { setTimeout(function () { bar._touching = false; sync(); }, 400); });
  });
  document.addEventListener('hameshi:close-menus', function () { bar.hidden = true; });
  paper.addEventListener('keyup', sync);
  paper.addEventListener('click', sync);

  /* ---------- الهيكل ---------- */
  function wrapOf(table) {
    var p = table.parentNode;
    return p && p.classList && p.classList.contains('tblwrap') ? p : null;
  }
  function wrapTable(table) {
    if (wrapOf(table)) { sizeTable(table); return wrapOf(table); }
    var w = document.createElement('div');
    w.className = 'tblwrap';
    table.parentNode.insertBefore(w, table);
    w.appendChild(table);
    sizeTable(table);
    return w;
  }
  function sizeTable(table) {
    var cols = table.rows.length ? table.rows[0].children.length : 0;
    /* على الموبايل الجدول بيكبر بالعرض وبيتحرك جوه صندوقه بدل ما يزغط الأعمدة */
    var narrow = window.matchMedia('(max-width:860px)').matches;
    var per = narrow ? CELL_MIN_PHONE : CELL_MIN;
    table.style.minWidth = Math.max(0, cols * per) + 'px';
  }
  function buildTable(rows, cols) {
    var t = document.createElement('table');
    var thead = document.createElement('thead');
    var hr = document.createElement('tr');
    for (var c = 0; c < cols; c++) { var th = document.createElement('th'); th.innerHTML = '<br>'; hr.appendChild(th); }
    thead.appendChild(hr); t.appendChild(thead);
    var tb = document.createElement('tbody');
    for (var r = 1; r < rows; r++) {
      var tr = document.createElement('tr');
      for (var c2 = 0; c2 < cols; c2++) { var td = document.createElement('td'); td.innerHTML = '<br>'; tr.appendChild(td); }
      tb.appendChild(tr);
    }
    t.appendChild(tb);
    sizeTable(t);
    return t;
  }

  function topBlockOf(node) {
    var n = node;
    while (n && n.parentNode !== paper) n = n.parentNode;
    return n;
  }
  function insertTop(el) {
    var sel = window.getSelection();
    var ref = null;
    if (sel && sel.rangeCount) {
      var r = sel.getRangeAt(0);
      if (paper.contains(r.startContainer)) {
        var node = r.startContainer;
        if (node === paper) node = paper.childNodes[Math.min(r.startOffset, paper.childNodes.length - 1)] || null;
        ref = node ? topBlockOf(node) : null;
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

  function paintTable(t, col){
    if (!t) return;
    if (!col){
      t.style.borderColor = '';
      t.style.backgroundColor = '';
      t.removeAttribute('data-tcol');
      return;
    }
    var hex = col.replace('#', '');
    var r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b2 = parseInt(hex.slice(4, 6), 16);
    t.style.borderColor = col;
    t.style.backgroundColor = 'rgba(' + r + ',' + g + ',' + b2 + ',0.10)';
    t.setAttribute('data-tcol', col);
    [].forEach.call(t.querySelectorAll('th,td'), function (cell) { cell.style.borderColor = col; });
  }
  function insertTable(rows, cols) {
    var t = buildTable(rows || 2, cols || 3);
    var w = document.createElement('div');
    w.className = 'tblwrap';
    paintTable(t, PICK_COL);
    w.appendChild(t);
    insertTop(w);
    focusCell(t.querySelector('th,td'));
    sync();
    if (window.__edSave) window.__edSave();
  }

  function addRow() {
    var table = liveTable(); cell = liveCell(table);
    if (!table || !cell) return;
    var tr = cell.parentNode;
    var cols = tr.children.length;
    var inHead = tr.parentNode.tagName === 'THEAD';
    var row = document.createElement('tr');
    for (var i = 0; i < cols; i++) {
      var c = document.createElement(inHead ? 'th' : 'td');
      c.innerHTML = '<br>'; row.appendChild(c);
    }
    if (inHead) {
      var tb = table.tBodies[0] || table.appendChild(document.createElement('tbody'));
      tb.insertBefore(row, tb.firstChild);
    } else {
      tr.parentNode.insertBefore(row, tr.nextSibling);
    }
    sizeTable(table);
    focusCell(row.children[Math.min(cell.cellIndex, cols - 1)]);
    sync();
    if (window.__edSave) window.__edSave();
  }

  function addCol() {
    var table = liveTable(); cell = liveCell(table);
    if (!table || !cell) return;
    var idx = cell.cellIndex;
    [].forEach.call(table.rows, function (tr) {
      var isHead = tr.parentNode.tagName === 'THEAD';
      var c = document.createElement(isHead ? 'th' : 'td');
      c.innerHTML = '<br>';
      tr.insertBefore(c, tr.children[idx + 1] || null);
    });
    sizeTable(table);
    focusCell(cell);
    sync();
    if (window.__edSave) window.__edSave();
  }

  function dropTable(table) {
    var w = wrapOf(table);
    var host = w || table;
    var p = document.createElement('p'); p.innerHTML = '<br>';
    host.parentNode.insertBefore(p, host);
    host.remove();
    bar.hidden = true;
    focusCell(p);
    if (window.__edSave) window.__edSave();
  }

  function delRow() {
    var table = liveTable(); cell = liveCell(table);
    if (!table || !cell) return;
    var tr = cell.parentNode;
    var body = tr.parentNode;
    tr.remove();
    if (body.tagName === 'TBODY' && !body.rows.length) { dropTable(table); return; }
    if (!table.rows.length) { dropTable(table); return; }
    var next = table.rows[Math.min(cell.cellIndex, table.rows.length - 1)] || table.rows[0];
    focusCell(next.children[Math.min(cell.cellIndex, next.children.length - 1)] || next.children[0]);
    sync();
    if (window.__edSave) window.__edSave();
  }

  function delCol() {
    var table = liveTable(); cell = liveCell(table);
    if (!table || !cell) return;
    var idx = cell.cellIndex;
    [].forEach.call(table.rows, function (tr) { if (tr.children[idx]) tr.children[idx].remove(); });
    var any = table.querySelector('th,td');
    if (!any) { dropTable(table); return; }
    sizeTable(table);
    focusCell(any);
    sync();
    if (window.__edSave) window.__edSave();
  }

  function delTable() {
    var table = liveTable(); if (!table) return;
    dropTable(table);
    lastTable = null; lastCell = null;
  }

  var lastTbBar = 0;
  function runBar(b) {
    lastTbBar = Date.now();
    var a = b.dataset.t;
    if (a === 'row') addRow();
    else if (a === 'col') addCol();
    else if (a === 'delrow') delRow();
    else if (a === 'delcol') delCol();
    else if (a === 'deltable') delTable();
  }
  [].forEach.call(bar.querySelectorAll('button'), function (b) {
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      runBar(b);
    });
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (Date.now() - lastTbBar < 400) return;
      runBar(b);
    });
    b.addEventListener('mousedown', function (e) {
      e.preventDefault();
      if (Date.now() - lastTbBar < 400) return;
      var a = b.dataset.t;
      if (a === 'row') addRow();
      else if (a === 'col') addCol();
      else if (a === 'delrow') delRow();
      else if (a === 'delcol') delCol();
      else if (a === 'deltable') delTable();
    });
  });

  /* ---------- شبكة اختيار الصفوف والأعمدة ---------- */
  var MAXR = 8, MAXC = 8;
  var pick = document.createElement('div');
  pick.className = 'tblpick';
  pick.hidden = true;
  var grid = document.createElement('div');
  grid.className = 'tpgrid';
  var label = document.createElement('div');
  label.className = 'tplab';
  label.textContent = '3 \u00d7 3';
  for (var r = 1; r <= MAXR; r++) {
    for (var c = 1; c <= MAXC; c++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.r = r; b.dataset.c = c;
      b.setAttribute('aria-label', r + ' rows, ' + c + ' columns');
      grid.appendChild(b);
    }
  }
  pick.appendChild(grid);
  pick.appendChild(label);
  document.body.appendChild(pick);
  var openedAt = 0;

  function paintGrid(r, c) {
    [].forEach.call(grid.children, function (b) {
      b.classList.toggle('on', +b.dataset.r <= r && +b.dataset.c <= c);
    });
    label.textContent = r + ' \u00d7 ' + c;
  }
  /* ---------- اختيار عدد الصفوف والأعمدة، ولون الجدول ---------- */
  var PICK_R = 3, PICK_C = 3, PICK_COL = '';
  var COLS = ['', '#e8851f', '#5f8a4e', '#2f7f76', '#8d5a3c', '#3d4f63'];
  var pickBar = document.createElement('div');
  pickBar.className = 'tpbar';
  pickBar.innerHTML =
    '<div class="tprow"><span>' + T('Rows') + '</span>' +
    '<button type="button" class="tpstep" data-k="r" data-d="-1" aria-label="Fewer rows">−</button>' +
    '<b class="tpnum" data-k="r">3</b>' +
    '<button type="button" class="tpstep" data-k="r" data-d="1" aria-label="More rows">+</button>' +
    '<span>' + T('Columns') + '</span>' +
    '<button type="button" class="tpstep" data-k="c" data-d="-1" aria-label="Fewer columns">−</button>' +
    '<b class="tpnum" data-k="c">3</b>' +
    '<button type="button" class="tpstep" data-k="c" data-d="1" aria-label="More columns">+</button></div>' +
    '<div class="tprow tpcols"><span>Colour</span><span class="tpsw">' +
    COLS.map(function (c, i) {
      return '<button type="button" class="tpswatch' + (i === 0 ? ' on' : '') + '" data-col="' + c + '" ' +
        'style="background:' + (c || '#fffdf9') + '" aria-label="' + (c ? T('Table colour') + ' ' + i : T('No colour')) + '"></button>';
    }).join('') + '</span></div>' +
    '<button type="button" class="tpgo">' + T('Insert table') + '</button>';
  pick.insertBefore(pickBar, pick.firstChild);
  function syncPick() {
    paintGrid(PICK_R, PICK_C);
    [].forEach.call(pickBar.querySelectorAll('.tpnum'), function (b) {
      b.textContent = b.dataset.k === 'r' ? PICK_R : PICK_C;
    });
  }
  pickBar.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();   /* عشان مستمع الشبكة ما يدرجش جدول تاني */
    if (b.dataset.k){
      var d = +b.dataset.d;
      if (b.dataset.k === 'r') PICK_R = Math.min(MAXR, Math.max(1, PICK_R + d));
      else PICK_C = Math.min(MAXC, Math.max(1, PICK_C + d));
      syncPick();
      return;
    }
    if (b.dataset.col !== undefined){
      PICK_COL = b.dataset.col;
      [].forEach.call(pickBar.querySelectorAll('.tpswatch'), function (x) { x.classList.toggle('on', x === b); });
      /* لو المؤشر جوه جدول موجود، اللون بيتطبق عليه على طول */
      var host = caretInTable();
      if (host) { paintTable(host, PICK_COL); if (window.__edSave) window.__edSave(); }
      return;
    }
    if (b.classList.contains('tpgo')) { insertTable(PICK_R, PICK_C); closePick(); }
  });

  function hidePick() { pick.hidden = true; }
  function closePick() {
    hidePick();
    var pop = document.getElementById('popMore');
    if (pop) pop.hidden = true;
  }
  function openPick() {
    hidePick();
    /* كل مرة بتفتح نبدأ نضيف: ٣ × ٣ ومن غير لون */
    PICK_R = 3; PICK_C = 3; PICK_COL = '';
    if (pickBar){
      [].forEach.call(pickBar.querySelectorAll('.tpswatch'), function (x, i) { x.classList.toggle('on', i === 0); });
      [].forEach.call(pickBar.querySelectorAll('.tpnum'), function (b) {
        b.textContent = b.dataset.k === 'r' ? PICK_R : PICK_C;
      });
    }
    paintGrid(PICK_R, PICK_C);
    pick.hidden = false;
    openedAt = Date.now();
    var narrow = window.innerWidth <= 860;
    var trg = document.getElementById('tbInsert').getBoundingClientRect();
    pick.style.top = '0px';
    if (narrow) {
      pick.style.left = '8px'; pick.style.right = '8px'; pick.style.width = 'auto';
    } else {
      pick.style.right = 'auto'; pick.style.width = 'auto';
      var w = pick.offsetWidth;
      /* جنب الزرار، وما ينزلش فوق لوحة إعدادات النوتة */
      var panelEl = document.getElementById('panel');
      var panelLeft = (panelEl && panelEl.offsetParent !== null) ? panelEl.getBoundingClientRect().left : window.innerWidth;
      var maxLeft = Math.min(window.innerWidth - w - 8, panelLeft - w - 12);
      pick.style.left = Math.max(8, Math.min(Math.round(trg.left), maxLeft)) + 'px';
    }
    var h = pick.offsetHeight, top = trg.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, trg.top - h - 8);
    pick.style.top = Math.round(top) + 'px';
  }
  grid.addEventListener('mouseover', function (e) {
    var b = e.target.closest('button');
    if (b) paintGrid(+b.dataset.r, +b.dataset.c);
  });
  grid.addEventListener('mouseleave', function () { paintGrid(3, 3); });
  pick.addEventListener('mousedown', function (e) { e.preventDefault(); });
  pick.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var rows = +b.dataset.r, cols = +b.dataset.c;
    closePick();
    insertTable(rows, cols);
  });
  document.addEventListener('click', function (e) {
    if (pick.hidden) return;
    if (Date.now() - openedAt < 400) return;
    var t = e.target;
    if (t.closest && (t.closest('.tblpick') || t.closest('#tbInsert'))) return;
    closePick();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePick(); });
  document.addEventListener('hameshi:close-menus', function () {
    if (Date.now() - openedAt < 400) return;
    closePick();
  });

  var insertBtn = document.getElementById('tbInsert');
  if (insertBtn) insertBtn.addEventListener('mousedown', function (e) {
    e.preventDefault();
    openPick();
    /* نقفل قائمة «···» بعد ما الضغطة تخلص، عشان الضغطة نفسها توصل للزرار */
    setTimeout(function () {
      var pop = document.getElementById('popMore');
      if (pop) pop.hidden = true;
    }, 200);
  });

  paper.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    var table = caretInTable(); if (!table) return;
    var cells = [].slice.call(table.querySelectorAll('th,td'));
    var i = cells.indexOf(currentCell(table));
    if (i < 0) return;
    e.preventDefault();
    var next = cells[i + (e.shiftKey ? -1 : 1)];
    if (!next) { if (e.shiftKey) focusCell(cells[0]); else addRow(); return; }
    focusCell(next);
  });

  /* جداول اتحفظت قبل كده من غير الصندوق */
  function wrapAll() {
    [].forEach.call(paper.querySelectorAll('table'), function (t) { wrapTable(t); });
  }
  wrapAll();
  window.__edWrapTables = wrapAll;
})();
