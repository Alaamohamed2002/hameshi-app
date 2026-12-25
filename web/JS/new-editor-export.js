/* هامشي — «حفظ باسم»: النوتة كملف PDF أو صورة PNG أو نص على الجهاز.
   المحرك منقول من البناء القديم:
     web/JS/app.js    → renderPageCanvas / pdfFromCanvas / noteAsText
     web/JS/export.js → saveAs / download
   والتغيير الوحيد اللي فرضه المحرر الجديد: الورقة اسمها #paper بدل #notePaper،
   وأسماء بلوكاتها اتغيرت (.icallout بدل .callout، .code بدل PRE، .tblwrap، .shpbar).
   مفيش مكتبات: الـPDF بيتكتب بالكود هنا، والورقة بتترسم بـSVG foreignObject. */
(function () {
  'use strict';
  var paper = document.getElementById('paper');
  if (!paper) return;

  var MIME = { png: 'image/png', pdf: 'application/pdf', txt: 'text/plain;charset=utf-8' };
  var EXT = { png: '.png', pdf: '.pdf', txt: '.txt' };

  function $(id) { return document.getElementById(id); }
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._asT);
    t._asT = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  function save() { if (window.__edSave) window.__edSave(); }

  /* ---------- الخطوط: بتتحقن في الصورة كـdata URI، وإلا الصورة تطلع بخط غريب ---------- */
  var FONT_CSS = ['/assets/fonts/gf.css', '/assets/fonts/extra.css', '/assets/fonts/fonts-extra.css'];
  var fontCssCache = null;
  var fontFileCache = {};

  function abToB64(buf) {
    var bytes = new Uint8Array(buf), out = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(out);
  }
  async function fileB64(url) {
    if (fontFileCache[url]) return fontFileCache[url];
    var buf = await (await fetch(url, { cache: 'force-cache' })).arrayBuffer();
    var b64 = abToB64(buf);
    fontFileCache[url] = b64;
    return b64;
  }
  async function embeddedFontCss() {
    if (fontCssCache) return fontCssCache;
    var used = {};
    [paper].concat([].slice.call(paper.querySelectorAll('*'))).forEach(function (el) {
      var ff = '';
      try { ff = getComputedStyle(el).fontFamily || ''; } catch (e) { return; }
      ff.split(',').forEach(function (f) {
        var n = f.trim().replace(/^["']|["']$/g, '').toLowerCase();
        if (n) used[n] = 1;
      });
    });
    var sources = [];
    /* @font-face اللي في راس الصفحة نفسه (Inter / Lora / Baloo 2 / Cairo / Hand) */
    [].forEach.call(document.querySelectorAll('style'), function (st) {
      if (/@font-face/.test(st.textContent || '')) sources.push({ base: '', css: st.textContent });
    });
    for (var i = 0; i < FONT_CSS.length; i++) {
      try {
        var css = await (await fetch(FONT_CSS[i], { cache: 'force-cache' })).text();
        sources.push({ base: FONT_CSS[i], css: css });
      } catch (e) {}
    }
    var out = '';
    for (var s = 0; s < sources.length; s++) {
      var src = sources[s];
      var blocks = src.css.match(/@font-face\s*\{[^}]*\}/g) || [];
      for (var b = 0; b < blocks.length; b++) {
        var blk = blocks[b];
        var fam = ((blk.match(/font-family:\s*['"]?([^;'"]+)/) || [])[1] || '').trim().toLowerCase();
        if (!fam || !used[fam]) continue;
        var ur = (blk.match(/unicode-range:\s*([^;}]+)/) || [])[1] || '';
        /* لو النطاق مش عربي ولا لاتيني، مالوش لازمة في النوتة */
        if (ur && !/U\+0600-06FF|U\+0000-00FF/i.test(ur)) continue;
        var m = blk.match(/url\(([^)]+)\)/);
        if (!m) continue;
        var file = m[1].replace(/["']/g, '').trim();
        var url;
        if (/^https?:|^\//.test(file)) url = file;
        else if (src.base) url = src.base.replace(/[^/]+$/, '') + file;
        else url = '/assets/fonts/' + file;
        try {
          var b64 = await fileB64(url);
          out += blk.replace(/url\([^)]+\)/, 'url(data:font/woff2;base64,' + b64 + ')');
        } catch (e) {}
      }
    }
    fontCssCache = out;
    return out;
  }

  /* ستايل الصفحة كله: الحواف والعلامات اللي بتتولد بـ::before/::after (زي علامة
     التشيك ليست) مش بتتحفظ في الستايل المحسوب، فلازم الورقة تاخد الـCSS معاها. */
  var pageCssCache = null;
  async function pageCss() {
    if (pageCssCache) return pageCssCache;
    var out = '';
    [].forEach.call(document.querySelectorAll('style'), function (st) {
      out += (st.textContent || '') + '\n';
    });
    var links = [].slice.call(document.querySelectorAll('link[rel=stylesheet]'));
    for (var i = 0; i < links.length; i++) {
      try { out += await (await fetch(links[i].href, { cache: 'force-cache' })).text() + '\n'; } catch (e) {}
    }
    /* الخطوط بتتحقن لوحدها بـdata URI تحت، فبنشيل تعريفاتها من هنا */
    out = out.replace(/@font-face\s*\{[^}]*\}/g, '');
    pageCssCache = out;
    return out;
  }

  /* ---------- الورقة زي ما هي في الشاشة → صورة ---------- */
  var SKIP = {
    cursor: 1, 'pointer-events': 1, 'user-select': 1, '-webkit-user-select': 1, 'caret-color': 1,
    transition: 1, 'transition-property': 1, 'transition-duration': 1, 'transition-timing-function': 1,
    'transition-delay': 1, animation: 1, 'animation-name': 1, 'animation-duration': 1,
    'animation-timing-function': 1, 'animation-delay': 1, 'animation-iteration-count': 1,
    'animation-direction': 1, 'animation-fill-mode': 1, 'animation-play-state': 1, 'will-change': 1,
    'touch-action': 1, '-webkit-tap-highlight-color': 1, 'scroll-behavior': 1, 'outline-color': 1,
    'outline-style': 1, 'outline-width': 1, 'outline-offset': 1, 'scrollbar-width': 1
  };
  function inlineStyles(src, dst) {
    var a = [src].concat([].slice.call(src.querySelectorAll('*')));
    var b = [dst].concat([].slice.call(dst.querySelectorAll('*')));
    var n = Math.min(a.length, b.length);
    for (var i = 0; i < n; i++) {
      var cs;
      try { cs = getComputedStyle(a[i]); } catch (e) { continue; }
      if (!cs) continue;
      var txt = '';
      for (var k = 0; k < cs.length; k++) {
        var prop = cs[k];
        if (SKIP[prop]) continue;
        txt += prop + ':' + cs.getPropertyValue(prop) + ';';
      }
      try { b[i].style.cssText = txt; } catch (e) {}
    }
  }
  function rgbOf(c) {
    var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(c || '');
    if (!m) return null;
    return [+m[1], +m[2], +m[3]];
  }
  function paperBg() {
    var cs = getComputedStyle(paper);
    var rgb = rgbOf(cs.backgroundColor);
    if (!rgb) return '#fdf7ea';
    var h = function (v) { return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); };
    return '#' + h(rgb[0]) + h(rgb[1]) + h(rgb[2]);
  }

  async function renderPageCanvas(scale) {
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
    var W = Math.round(paper.getBoundingClientRect().width);
    /* ٢٦ بكسل زيادة تحت: آخر سطر ما يبقاش ملزوق في حافة الورقة */
    var H = Math.round(Math.max(paper.offsetHeight, paper.scrollHeight)) + 26;
    if (!W || !H) throw new Error('empty page');
    var clone = paper.cloneNode(true);
    inlineStyles(paper, clone);
    /* أدوات التحرير مش جزء من النوتة */
    [].forEach.call(clone.querySelectorAll('.rm,.rz,.shpbar,.shprz,.shprm,.irm,.copy,.tblpick,.pop,.drawpop'),
      function (el) { el.remove(); });
    /* طبقة الحبر على الشاشة بارتفاع اللي باين؛ الملف بياخد النوتة كلها */
    [].forEach.call(clone.querySelectorAll('svg.inklayer'), function (sv) {
      sv.style.width = W + 'px';
      sv.style.height = H + 'px';
      sv.style.right = 'auto';
      sv.style.bottom = 'auto';
    });
    /* بلوك الكود: من غير سكرول ولا أرقام سطور (الأرقام مش هتفضل مظبوطة مع اللف) */
    [].forEach.call(clone.querySelectorAll('.code'), function (el) {
      el.style.overflow = 'hidden';
      el.style.contain = 'none';
      el.style.maxWidth = '100%';
      el.style.height = 'auto';
    });
    [].forEach.call(clone.querySelectorAll('.codebody'), function (el) {
      el.style.overflow = 'hidden';
      el.style.overflowX = 'hidden';
      el.style.maxWidth = '100%';
      el.style.height = 'auto';
      el.style.display = 'block';
    });
    /* كل سطر كود يلتف جوه البلوك بدل ما يطلع بره حدوده */
    [].forEach.call(clone.querySelectorAll('.ln'), function (el) {
      el.style.whiteSpace = 'pre-wrap';
      el.style.wordBreak = 'break-word';
      el.style.overflowWrap = 'anywhere';
      el.style.width = 'auto';
      el.style.minWidth = '0';
      el.style.maxWidth = '100%';
      el.style.height = 'auto';
    });
    [].forEach.call(clone.querySelectorAll('.ln code'), function (el) {
      el.style.whiteSpace = 'pre-wrap';
      el.style.wordBreak = 'break-word';
      el.style.overflowWrap = 'anywhere';
      el.style.width = 'auto';
      el.style.maxWidth = '100%';
      el.style.minWidth = '0';
      el.style.height = 'auto';
      el.style.display = 'block';
    });
    [].forEach.call(clone.querySelectorAll('.ln .n'), function (el) { el.remove(); });
    /* الهيدر: اسم اللغة على سطر واحد */
    [].forEach.call(clone.querySelectorAll('.codeh'), function (el) {
      el.style.flexWrap = 'nowrap';
      el.style.overflow = 'hidden';
    });
    [].forEach.call(clone.querySelectorAll('.codeh > *'), function (el) {
      el.style.whiteSpace = 'nowrap';
      el.style.flex = 'none';
    });
    [].forEach.call(clone.querySelectorAll('.codegutter'), function (el) { el.remove(); });
    [].forEach.call(clone.querySelectorAll('.codearea'), function (el) {
      el.style.whiteSpace = 'pre-wrap';
      el.style.wordBreak = 'break-word';
      el.style.flex = '1 1 auto';
      el.style.minWidth = '0';
    });

    /* الجداول العريضة: تتصغر للصفحة بدل ما تتقطع */
    var srcWrap = [].slice.call(paper.querySelectorAll('.tblwrap'));
    var dstWrap = [].slice.call(clone.querySelectorAll('.tblwrap'));
    var rtl = (getComputedStyle(paper).direction || 'ltr') === 'rtl';
    srcWrap.forEach(function (el, i) {
      var d = dstWrap[i];
      if (!d) return;
      d.style.overflow = 'visible';
      d.style.maskImage = 'none';
      d.style.webkitMaskImage = 'none';
      var stb = el.querySelector('table'), tb = d.querySelector('table');
      var avail = el.clientWidth, full = el.scrollWidth;
      if (!tb || !avail || full <= avail + 1) return;
      var k = avail / full;
      tb.style.transform = 'scale(' + k + ')';
      tb.style.transformOrigin = rtl ? 'top right' : 'top left';
      tb.style.width = full + 'px';
      if (stb) d.style.height = Math.round(stb.offsetHeight * k) + 'px';
    });

    /* مسافات أقل: البلوكات مش بتاخد فراغ زيادة، وآخر سطر فاضي بيتشال */
    [].forEach.call(clone.querySelectorAll('p,div'), function (el) {
      if (!el.textContent.trim() && !el.querySelector('img,svg,table,pre,.code,.icallout,.shpblock,.tblwrap')) el.remove();
    });
    clone.style.paddingBottom = '14px';
    clone.style.setProperty('--rule', '10px');

    var root = document.createElement('div');
    root.setAttribute('dir', rtl ? 'rtl' : 'ltr');
    root.style.cssText = 'width:' + W + 'px;height:' + H + 'px;margin:0;padding:0;overflow:hidden;';
    clone.style.width = W + 'px';
    clone.style.height = H + 'px';
    clone.style.margin = '0';
    clone.style.overflow = 'hidden';
    var styleEl = document.createElement('style');
    styleEl.textContent = (await pageCss()) + '\n' + (await embeddedFontCss());
    root.appendChild(styleEl);
    root.appendChild(clone);

    var xml = new XMLSerializer().serializeToString(root);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
      '" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + xml + '</foreignObject></svg>';
    var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    var img = await new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error('svg render failed')); };
      im.src = url;
    });
    var sc = scale || 3, maxPx = 36e6;
    if (W * sc * H * sc > maxPx) sc = Math.max(1, Math.sqrt(maxPx / (W * H)));
    var cv = document.createElement('canvas');
    cv.width = Math.round(W * sc);
    cv.height = Math.round(H * sc);
    var ctx = cv.getContext('2d');
    ctx.fillStyle = paperBg();
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    cv.dataset.cssW = W;
    cv.dataset.cssH = H;
    return cv;
  }
  function canvasBlob(cv, type, q) {
    return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, type, q); });
  }

  /* ---------- الورقة كـPDF: صفحات A4 بالعدد اللي النوتة محتاجاه ---------- */
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function pdfFromCanvas(cv) {
    var wCss = +cv.dataset.cssW || cv.width, hCss = +cv.dataset.cssH || cv.height;
    var wPt = (wCss * 72 / 96), hPt = (hCss * 72 / 96);
    var pageH = wPt * 297 / 210;                 /* نسبة A4، بعرض ورقتها */
    var pxPerPt = cv.height / hPt;
    var bandPx = Math.max(1, Math.round(pageH * pxPerPt));
    /* القطع بيحصل في فراغ بين سطرين، أو على حافة بلوك كامل (ملحوظة، جدول، صورة،
       شكل، كود) — عشان ما يتقطعش كارت ولا جدول من نصّه */
    var gaps = (function () {
      var pr = paper.getBoundingClientRect();
      if (!pr.height) return [];
      var k = cv.height / pr.height;
      var rects = [];
      var walk = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT, null);
      var tn;
      while ((tn = walk.nextNode())) {
        if (!tn.nodeValue || !tn.nodeValue.trim()) continue;
        if (tn.parentElement && tn.parentElement.closest('.inklayer,.rm,.rz,.shpbar,.irm,.copy,.tblbar,.shpblock,.imgblock,.pblock,.code')) continue;
        var rg = document.createRange();
        try { rg.selectNodeContents(tn); } catch (e) { continue; }
        var list = rg.getClientRects();
        for (var i = 0; i < list.length; i++) {
          var r = list[i];
          if (r.height > 0 && r.width > 0) rects.push([(r.top - pr.top) * k, (r.bottom - pr.top) * k]);
        }
      }
      rects.sort(function (a, b) { return a[0] - b[0]; });
      var merged = [];
      for (var j = 0; j < rects.length; j++) {
        var last = merged[merged.length - 1];
        if (last && rects[j][0] <= last[1] + 0.5) last[1] = Math.max(last[1], rects[j][1]);
        else merged.push([rects[j][0], rects[j][1]]);
      }
      var out = [];
      for (var q = 1; q < merged.length; q++) {
        if (merged[q][0] - merged[q - 1][1] > 1) out.push((merged[q][0] + merged[q - 1][1]) / 2);
      }
      /* حواف البلوكات الكاملة: مكان آمن للقطع حتى لو مش فيه فراغ سطر */
      var atoms = paper.querySelectorAll('.icallout,.tblwrap,.imgblock,.shpblock,.code,.pblock,.hrow');
      for (var a = 0; a < atoms.length; a++) {
        var ar = atoms[a].getBoundingClientRect();
        if (!ar.height) continue;
        out.push((ar.top - pr.top) * k);
        out.push((ar.bottom - pr.top) * k);
      }
      out.sort(function (x, y) { return x - y; });
      return out;
    })();
    /* القطع بيتحدد من بكسلات الصفحة نفسها: بننزل من آخر السطر لعند أول مكان
       فاضي فعلاً (٤ صفوف ورا بعض من غير حبر) — كده مايتقطعش سطر ولا حرف نصّه
       في صفحة ونصّه في التانية */
    var bgrgb = rgbOf(paperBg()) || [253, 247, 234];
    var darkLim = (bgrgb[0] * 0.299 + bgrgb[1] * 0.587 + bgrgb[2] * 0.114) - 45;
    var cutCtx = cv.getContext('2d', { willReadFrequently: true });
    var rowClean = function (y) {
      if (y < 0 || y >= cv.height) return true;
      var d = cutCtx.getImageData(0, y, cv.width, 1).data;
      for (var x = 0; x < cv.width; x++) {
        var i = x * 4;
        if (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114 < darkLim) return false;
      }
      return true;
    };
    var cuts = [0];
    while (cuts[cuts.length - 1] < cv.height - 1) {
      var start = cuts[cuts.length - 1];
      var ideal = Math.min(cv.height, start + bandPx);
      var cut = ideal;
      if (ideal < cv.height) {
        var floorY = Math.max(start + 1, ideal - 130);
        var found = -1;
        for (var y = ideal; y >= floorY; y--) {
          if (rowClean(y) && rowClean(y + 1) && rowClean(y + 2) && rowClean(y + 3)) { found = y; break; }
        }
        if (found > start) cut = found;
      }
      if (cut <= start) cut = ideal;
      cuts.push(cut);
    }
    var pageCount = cuts.length - 1;
    var enc = function (str) { return new TextEncoder().encode(str); };
    var bg = (function () {
      try {
        var px = cv.getContext('2d').getImageData(1, 1, 1, 1).data;
        if (px[3] > 0) return [px[0], px[1], px[2]];
      } catch (e) {}
      return rgbOf(paperBg()) || [253, 247, 234];
    })();
    var bgCmd = (bg[0] / 255).toFixed(3) + ' ' + (bg[1] / 255).toFixed(3) + ' ' + (bg[2] / 255).toFixed(3);
    var parts = [], len = 0;
    var push = function (u) { parts.push(u); len += u.length; };
    var offsets = [];
    push(enc('%PDF-1.4\n'));
    var obj = function (num, head, stream) {
      offsets[num] = len;
      push(enc(num + ' 0 obj\n' + head + '\n'));
      if (stream) { push(enc('stream\n')); push(stream); push(enc('\nendstream\n')); }
      push(enc('endobj\n'));
    };
    /* لينكات النوتة: بندّيها في الـPDF annotation، عشان تفضل دوسة شغالة
       مش مجرد كلام متلوّن. المواضع بتتحسب من الورقة نفسها. */
    var linkRects = (function () {
      var pr = paper.getBoundingClientRect();
      if (!pr.height || !pr.width) return [];
      var ky = cv.height / pr.height;
      var out = [];
      [].forEach.call(paper.querySelectorAll('a[href]'), function (a) {
        var h = a.getAttribute('href') || '';
        if (!/^(https?:|mailto:)/i.test(h)) return;
        var r = a.getBoundingClientRect();
        if (!r.width || !r.height) return;
        out.push({ y0: (r.top - pr.top) * ky, y1: (r.bottom - pr.top) * ky,
                   x0: Math.max(0, r.left - pr.left), x1: Math.min(pr.width, r.right - pr.left), url: h });
      });
      return out;
    })();
    var pageLinks = [];
    for (var lp2 = 0; lp2 < pageCount; lp2++) {
      var bandTop = cuts[lp2], bandBot = cuts[lp2 + 1];
      pageLinks.push(linkRects.filter(function (L) {
        return L.y1 > bandTop + 0.5 && L.y0 < bandBot - 0.5;
      }));
    }
    var annotStart = 3 + pageCount * 3;      /* أرقام الأوبجكتس بتاعة اللينكات */
    var annotNums = [];
    var nAnnot = 0;
    for (var pl = 0; pl < pageCount; pl++) {
      var arr = [];
      for (var q2 = 0; q2 < pageLinks[pl].length; q2++) arr.push(annotStart + (nAnnot++));
      annotNums.push(arr);
    }

    var kids = [];
    for (var i = 0; i < pageCount; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pageCount + ' >>');
    for (var p = 0; p < pageCount; p++) {
      var pageNum = 3 + p * 3, contentNum = 4 + p * 3, imgNum = 5 + p * 3;
      var top = cuts[p];
      var bandH = Math.max(1, cuts[p + 1] - top);
      var bc = document.createElement('canvas');
      bc.width = cv.width;
      bc.height = bandH;
      var bx = bc.getContext('2d');
      bx.fillStyle = paperBg();
      bx.fillRect(0, 0, bc.width, bc.height);
      bx.drawImage(cv, 0, top, cv.width, bandH, 0, 0, cv.width, bandH);
      var b64 = bc.toDataURL('image/jpeg', 0.92).split(',')[1];
      var imgBytes = b64ToBytes(b64);
      var bandPt = bandH / pxPerPt;
      var y = pageH - bandPt;
      var annots = (annotNums[p] && annotNums[p].length)
        ? ' /Annots [' + annotNums[p].map(function (n2) { return n2 + ' 0 R'; }).join(' ') + ']' : '';
      obj(pageNum, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wPt.toFixed(2) + ' ' + pageH.toFixed(2) + '] ' +
        '/Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> >> /Contents ' + contentNum + ' 0 R' + annots + ' >>');
      var content = 'q\n' + bgCmd + ' rg\n0 0 ' + wPt.toFixed(2) + ' ' + pageH.toFixed(2) + ' re\nf\nQ\n' +
        'q\n' + wPt.toFixed(2) + ' 0 0 ' + bandPt.toFixed(2) + ' 0 ' + y.toFixed(2) + ' cm\n/Im0 Do\nQ\n';
      obj(contentNum, '<< /Length ' + content.length + ' >>', enc(content));
      obj(imgNum, '<< /Type /XObject /Subtype /Image /Width ' + bc.width + ' /Height ' + bc.height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + imgBytes.length + ' >>', imgBytes);
    }
    /* أوبجكتس اللينكات: مستطيل شفاف فوق الكلام بيفتح اللينك */
    var escPdf = function (t) { return String(t).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)'); };
    var an = annotStart;
    for (var pp = 0; pp < pageCount; pp++) {
      var top2 = cuts[pp], bandPt2 = (cuts[pp + 1] - top2) / pxPerPt, yBase = pageH - bandPt2;
      for (var li = 0; li < pageLinks[pp].length; li++) {
        var L = pageLinks[pp][li];
        var d0 = Math.max(0, L.y0 - top2), d1 = Math.min(cuts[pp + 1] - top2, L.y1 - top2);
        var llx = (L.x0 * 72 / 96), urx = (L.x1 * 72 / 96);
        var ury = yBase + bandPt2 - (d0 / pxPerPt), lly = yBase + bandPt2 - (d1 / pxPerPt);
        obj(an, '<< /Type /Annot /Subtype /Link /Rect [' + llx.toFixed(2) + ' ' + lly.toFixed(2) + ' ' +
          urx.toFixed(2) + ' ' + ury.toFixed(2) + '] /Border [0 0 0] ' +
          '/A << /S /URI /URI (' + escPdf(L.url) + ') >> >>');
        an++;
      }
    }
    var total = 2 + pageCount * 3 + nAnnot;
    var xref = len;
    var x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (var o = 1; o <= total; o++) x += String(offsets[o]).padStart(10, '0') + ' 00000 n \n';
    push(enc(x));
    push(enc('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'));
    var outBytes = new Uint8Array(len);
    var at = 0;
    parts.forEach(function (pp) { outBytes.set(pp, at); at += pp.length; });
    return outBytes;
  }

  /* ---------- النوتة كنص، زي ما هي مكتوبة ---------- */
  function noteAsText() {
    var clone = paper.cloneNode(true);
    [].forEach.call(clone.querySelectorAll('.rm,.rz,.shpbar,.irm,.copy,.tblbar,.inklayer,.shpblock,.pblock'),
      function (el) { el.remove(); });
    [].forEach.call(clone.querySelectorAll('img'), function (im) {
      im.replaceWith(document.createTextNode('[صورة]'));
    });
    [].forEach.call(clone.querySelectorAll('.codeh'), function (el) { el.remove(); });
    var html = clone.innerHTML;
    html = html.replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/t[dh]>/gi, '\t')
      .replace(/<\/(div|p|li|h[1-6]|pre|tr|blockquote)>/gi, '\n');
    var box = document.createElement('div');
    box.innerHTML = html;
    var txt = (box.textContent || '').replace(/\u200b/g, '')
      .replace(/[ \t]+\n/g, '\n').replace(/\t+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return txt + '\n';
  }

  /* ---------- تنزيل الملف على الجهاز ---------- */
  function download(blob, name, type) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    /* الأنكور بيفضل لحظة: شيله فورًا ممكن يلغي التنزيل نفسه */
    setTimeout(function () { try { a.remove(); } catch (e) {} }, 1500);
    setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
    return { where: 'downloads', name: name };
  }
  function saveAs(bytes, name, kind) {
    var type = MIME[kind] || 'application/octet-stream';
    var blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: type });
    return download(blob, name, type);
  }

  /* ---------- اسم الملف ---------- */
  function safeFile(n) {
    return (n || 'note').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'note';
  }
  function noteBaseName() {
    var t = (($('ttl') && $('ttl').textContent) || '').trim();
    if (t) return t;
    var d = new Date();
    return T('Note') + ' ' + d.getDate() + '-' + (d.getMonth() + 1);
  }

  /* ---------- الشيت ---------- */
  var FMTS = [
    { k: 'pdf', t: 'PDF', h: 'The note as a clean page you can print or send.',
      ic: '<svg viewBox="0 0 24 24" fill="none"><path d="M7 3.6h6.6L18 8v12.4H7z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.4 3.8V8H18" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>' },
    { k: 'png', t: 'PNG image', h: 'A picture of the page, ready for WhatsApp.',
      ic: '<svg viewBox="0 0 24 24" fill="none"><rect x="3.6" y="5.2" width="16.8" height="13.6" rx="2.4" stroke="currentColor" stroke-width="1.6"/><circle cx="8.6" cy="10" r="1.5" stroke="currentColor" stroke-width="1.4"/><path d="m5 17 4.8-4.4 3.4 3 2.9-2.4 3.4 3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
    { k: 'txt', t: 'Text file (.txt)', h: 'Just the words, no shapes or drawings.',
      ic: '<svg viewBox="0 0 24 24" fill="none"><path d="M6.2 3.8h8L18 7.6v12.6H6.2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 11h6M9 14.2h6M9 17.4h3.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' }
  ];
  var fmt = 'pdf';
  var sheet, nameIn, goBtn, goLbl, fmtBox;

  function buildSheet() {
    sheet = document.createElement('div');
    sheet.className = 'asheet';
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="asheet__scrim" data-as-close></div>' +
      '<div class="asheet__card" role="dialog" aria-modal="true" aria-labelledby="asTitle">' +
        '<div class="asheet__head">' +
          '<div><h2 id="asTitle">' + T('Save as') + '</h2>' +
          '<p>' + T('The note stays saved in Hameshi, and the file lands on your device.') + '</p></div>' +
          '<button type="button" class="asheet__x" data-as-close aria-label="' + T('Close') + '">' +
          '<svg viewBox="0 0 24 24" fill="none" width="15" height="15"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button>' +
        '</div>' +
        '<label class="asheet__lab" for="asName">' + T('File name') + '</label>' +
        '<input class="asheet__name" id="asName" type="text" spellcheck="false" autocomplete="off" placeholder="' + T('Note title') + '">' +
        '<div class="asheet__fmts" id="asFmts" role="radiogroup" aria-label="' + T('File type') + '">' +
          FMTS.map(function (f) {
            return '<button class="asfmt" type="button" data-fmt="' + f.k + '" role="radio" aria-checked="false">' +
              '<span class="asfmt__ic">' + f.ic + '</span>' +
              '<span class="asfmt__txt"><b>' + T(f.t) + '</b><small>' + T(f.h) + '</small></span>' +
              '<span class="asfmt__tick"><svg viewBox="0 0 24 24" fill="none"><path d="m5.6 12.4 4.2 4.2 8.6-9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
              '</button>';
          }).join('') +
        '</div>' +
        '<button class="asheet__go" id="asGo" type="button"><span>' + T('Save file') + '</span></button>' +
      '</div>';
    document.body.appendChild(sheet);
    nameIn = sheet.querySelector('#asName');
    goBtn = sheet.querySelector('#asGo');
    goLbl = goBtn.querySelector('span');
    fmtBox = sheet.querySelector('#asFmts');
    sheet.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-as-close]')) closeSheet();
    });
    fmtBox.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.asfmt');
      if (b) pickFmt(b.dataset.fmt);
    });
    goBtn.addEventListener('click', run);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) closeSheet();
    });
  }
  function pickFmt(k) {
    fmt = k;
    [].forEach.call(fmtBox.children, function (b) {
      var on = b.dataset.fmt === k;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
  }
  function openSheet() {
    if (!sheet) buildSheet();
    save();
    nameIn.value = noteBaseName();
    pickFmt(fmt || 'pdf');
    sheet.hidden = false;
    document.body.classList.add('as-open');
    setTimeout(function () { try { nameIn.focus(); nameIn.select(); } catch (e) {} }, 140);
  }
  function closeSheet() {
    if (!sheet) return;
    sheet.hidden = true;
    document.body.classList.remove('as-open');
  }

  async function run() {
    var name = safeFile((nameIn.value || '').trim() || noteBaseName());
    var was = goLbl.textContent;
    goBtn.disabled = true;
    goLbl.textContent = T('Preparing…');
    try {
      /* لو هي في وضع «قائمة» أو «كود» الورقة مخفية: نرجع لوضع النوتة قبل التحضير */
      if (paper.getBoundingClientRect().width < 40) {
        var docBtn = document.querySelector('#viewMode [data-view="doc"]');
        if (docBtn) { docBtn.click(); await new Promise(function (r) { setTimeout(r, 160); }); }
      }
      var res;
      if (fmt === 'txt') {
        res = saveAs(new TextEncoder().encode(noteAsText()), name + '.txt', 'txt');
      } else if (fmt === 'png') {
        var cv = await renderPageCanvas(3);
        var blob = await canvasBlob(cv, 'image/png');
        if (!blob) throw new Error('png failed');
        res = saveAs(blob, name + '.png', 'png');
      } else {
        var cv2 = await renderPageCanvas(3);
        var pdf = pdfFromCanvas(cv2);
        res = saveAs(new Blob([pdf], { type: 'application/pdf' }), name + '.pdf', 'pdf');
      }
      closeSheet();
      toast(T('The file is on your device') + ' — ' + ((res && res.name) || name));
    } catch (err) {
      if (window.console && console.error) console.error(err);
      toast(T('I could not make that file. Try again.'));
    } finally {
      goBtn.disabled = false;
      goLbl.textContent = was;
    }
  }

  /* ---------- الزرار في الشريط العلوي ---------- */
  var topr = document.querySelector('.top .topr');
  if (topr && !$('btnAs')) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gear asbtn';
    btn.id = 'btnAs';
    btn.title = T('Save as');
    btn.setAttribute('aria-label', T('Save as'));
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><path d="M12 4.6v9.4M8.4 10.6 12 14.2l3.6-3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.2 16.4v1.9a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2v-1.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    btn.addEventListener('click', openSheet);
    var gear = $('btnGear');
    topr.insertBefore(btn, gear || null);
  }

  /* للاختبار من برّه */
  window.HameshiSaveAs = { renderPageCanvas: renderPageCanvas, pdfFromCanvas: pdfFromCanvas, noteAsText: noteAsText, open: openSheet };
})();
