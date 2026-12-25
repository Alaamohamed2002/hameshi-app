/* هامشي — كارت PDF جوه النوتة، منقول من البناء القديم:
   الملف بيتخزن على الجهاز (localStorage) والكارت بيتحفظ مع النوتة، والضغط عليه بيفتحه. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  var input = document.getElementById('pdfIn');
  if (!paper || !input) return;

  function save() { if (window.__edSave) window.__edSave(); }
  function toast(msg) { if (window.__edToast) window.__edToast(msg); else console.log(msg); }
  function isPhone() { return window.matchMedia('(max-width:860px)').matches; }
  function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

  function topBlock() {
    var s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    var n = s.anchorNode;
    if (!n || !paper.contains(n)) return null;
    var el = n.nodeType === 1 ? n : n.parentElement;
    while (el && el.parentElement !== paper) el = el.parentElement;
    return el && el.parentElement === paper ? el : null;
  }
  function emptyLine() { var p = document.createElement('p'); p.innerHTML = '<br>'; return p; }

  function card(id, name, size) {
    var c = document.createElement('div');
    c.className = 'pdfcard';
    c.setAttribute('contenteditable', 'false');
    c.dataset.pdf = id;
    c.innerHTML = '<span class="pdfic">PDF</span>' +
      '<span class="pdfmeta"><b></b><small></small></span>' +
      '<span class="pdfopen">' + T('Open') + '</span>' +
      '<button type="button" class="pdfrm" aria-label="حذف الملف" title="حذف">' +
      '<svg viewBox="0 0 24 24" fill="none"><path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>';
    c.querySelector('b').textContent = name;
    c.querySelector('small').textContent = fmtSize(size);
    return c;
  }

  function insertCard(c) {
    var b = topBlock();
    if (!b) paper.appendChild(c);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.textContent.trim() && !b.querySelector('img,pre,.icallout,.tblwrap,.pdfcard')) b.replaceWith(c);
    else b.after(c);
    var nx = c.nextElementSibling;
    if (!nx || !/^(P|DIV)$/.test(nx.tagName)) { nx = emptyLine(); c.after(nx); }
    if (!isPhone()) {
      paper.focus({ preventScroll: true });
      var r = document.createRange(); r.selectNodeContents(nx); r.collapse(true);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    }
    save();
  }

  input.addEventListener('change', function () {
    var f = input.files[0];
    input.value = '';
    if (!f) return;
    if (f.size > 3 * 1048576) { toast('الملف أكبر من ٣ ميجا.'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var id = 'p' + Date.now().toString(36);
      try { localStorage.setItem('hameshi.pdf.' + id, fr.result); }
      catch (e) { toast('مفيش مساحة كفاية للملف ده.'); return; }
      insertCard(card(id, f.name, f.size));
    };
    fr.onerror = function () { toast(T('The file would not open.')); };
    fr.readAsDataURL(f);
  });

  function openPdf(id) {
    var url = localStorage.getItem('hameshi.pdf.' + id);
    if (!url) { toast('الملف ده مش موجود على الجهاز ده.'); return; }
    try {
      var bin = atob(url.split(',')[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      window.open(URL.createObjectURL(new Blob([arr], { type: 'application/pdf' })), '_blank');
    } catch (e) { toast(T('The file would not open.')); }
  }

  paper.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest && t.closest('.pdfrm')) {
      var c = t.closest('.pdfcard');
      if (c) { c.remove(); save(); }
      return;
    }
    var cardEl = t.closest && t.closest('.pdfcard');
    if (cardEl && cardEl.dataset.pdf) openPdf(cardEl.dataset.pdf);
  });

  window.__insertPdf = function () {
    if (window.__closePops) window.__closePops();
    input.click();
  };
  var menuBtn = document.getElementById('tbPdf');
  if (menuBtn) menuBtn.addEventListener('click', function (e) { e.preventDefault(); window.__insertPdf(); });
  var imgBtn = document.getElementById('tbImage');
  if (imgBtn) imgBtn.addEventListener('click', function (e) {
    e.preventDefault();
    if (window.__closePops) window.__closePops();
    var f = document.getElementById('imgIn');
    if (f) f.click();
  });
})();
