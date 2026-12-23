/* Hameshi exports: a real Word (.docx) built in the page, and one place that
   decides where a saved file lands (her folder picker when the browser has one,
   a normal download when it does not). No libraries: her connection is slow. */
(function () {
  'use strict';

  /* ---------- a tiny ZIP writer (stored, no compression) ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const enc = s => new TextEncoder().encode(s);

  function zipStore(entries) {
    /* entries: [{name, data(Uint8Array)}] -> Uint8Array of a valid .zip */
    const chunks = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

    entries.forEach(e => {
      const name = enc(e.name);
      const data = e.data;
      const crc = crc32(data);
      const head = new Uint8Array(30 + name.length);
      const dv = new DataView(head.buffer);
      dv.setUint32(0, 0x04034b50, true);      // local file header
      dv.setUint16(4, 20, true);              // version needed
      dv.setUint16(6, 0x0800, true);          // utf-8 flag
      dv.setUint16(8, 0, true);               // stored
      dv.setUint16(10, dosTime, true);
      dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true);
      dv.setUint16(28, 0, true);
      head.set(name, 30);
      chunks.push(head, data);

      const cen = new Uint8Array(46 + name.length);
      const cv = new DataView(cen.buffer);
      cv.setUint32(0, 0x02014b50, true);      // central directory
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cen.set(name, 46);
      central.push(cen);
      offset += head.length + data.length;
    });

    let cenSize = 0;
    central.forEach(c => { cenSize += c.length; });
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cenSize, true);
    ev.setUint32(16, offset, true);

    const total = offset + cenSize + end.length;
    const out = new Uint8Array(total);
    let p = 0;
    chunks.forEach(c => { out.set(c, p); p += c.length; });
    central.forEach(c => { out.set(c, p); p += c.length; });
    out.set(end, p);
    return out;
  }

  /* ---------- the note as WordprocessingML ---------- */
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

  function runProps(el) {
    /* walk up from the text node's element to collect the formatting it carries */
    let bold = false, italic = false, underline = false, strike = false;
    let color = null, size = null, font = null, highlight = null;
    let n = el;
    while (n && n.id !== 'noteText') {
      const tag = n.tagName;
      if (tag === 'B' || tag === 'STRONG') bold = true;
      if (tag === 'I' || tag === 'EM') italic = true;
      if (tag === 'U') underline = true;
      if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') strike = true;
      if (n.style) {
        const deco = (n.style.textDecoration || '') + (n.style.textDecorationLine || '');
        if (/underline/.test(deco)) underline = true;
        if (/line-through/.test(deco)) strike = true;
        if (/bold|700|800|900/.test(n.style.fontWeight || '')) bold = true;
        if (/italic/.test(n.style.fontStyle || '')) italic = true;
        const c = n.style.color;
        if (c && !color) color = rgbToHex(c);
        const fs = n.style.fontSize;
        if (fs && !size) {
          const px = parseFloat(fs);
          if (px) size = Math.round(px * 1.5);   // px -> half-points (96dpi -> 72pt)
        }
        const bg = n.style.backgroundColor;
        if (bg && !highlight && !/transparent|rgba\(0, 0, 0, 0\)/.test(bg)) highlight = rgbToHex(bg);
        const ff = n.style.fontFamily;
        if (ff && !font) font = ff.split(',')[0].replace(/["']/g, '').trim();
      }
      n = n.parentElement;
    }
    let x = '';
    if (bold) x += '<w:b/>';
    if (italic) x += '<w:i/>';
    if (underline) x += '<w:u w:val="single"/>';
    if (strike) x += '<w:strike/>';
    if (color) x += '<w:color w:val="' + color.replace('#', '') + '"/>';
    if (size) x += '<w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/>';
    if (highlight) x += '<w:shd w:val="clear" w:color="auto" w:fill="' + highlight.replace('#', '') + '"/>';
    if (font) x += '<w:rFonts w:ascii="' + esc(font) + '" w:hAnsi="' + esc(font) + '" w:cs="' + esc(font) + '"/>';
    return x ? '<w:rPr>' + x + '</w:rPr>' : '';
  }

  function rgbToHex(c) {
    const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(c || '');
    if (!m) return /^#/.test(c || '') ? c : '';
    const h = v => Math.max(0, Math.min(255, Math.round(+v))).toString(16).padStart(2, '0');
    return '#' + h(m[1]) + h(m[2]) + h(m[3]);
  }

  function runsOf(el) {
    let out = '';
    el.childNodes.forEach(node => {
      if (node.nodeType === 3) {
        const text = node.nodeValue.replace(/\u200b/g, '');
        if (!text) return;
        out += '<w:r>' + runProps(node.parentElement) +
               '<w:t xml:space="preserve">' + esc(text) + '</w:t></w:r>';
      } else if (node.nodeType === 1) {
        const tag = node.tagName;
        if (tag === 'BR') { out += '<w:r><w:br/></w:r>'; return; }
        if (/^(SCRIPT|STYLE|SVG|BUTTON)$/.test(tag)) return;
        if (node.classList && (node.classList.contains('rm') || node.classList.contains('rz') ||
                               node.classList.contains('shapebar') || node.classList.contains('tblbar') ||
                               node.classList.contains('code__bar'))) return;
        if (node.classList && node.classList.contains('imgblock')) {
          out += '<w:r><w:t xml:space="preserve">[صورة]</w:t></w:r>';
          return;
        }
        out += runsOf(node);
      }
    });
    return out;
  }

  const para = (runs, opt) => {
    const o = opt || {};
    let pPr = '';
    if (o.style) pPr += '<w:pStyle w:val="' + o.style + '"/>';
    if (o.align) pPr += '<w:jc w:val="' + o.align + '"/>';
    if (o.indent) pPr += '<w:ind w:start="' + o.indent + '" w:left="' + o.indent + '"/>';
    if (o.shade) pPr += '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>';
    if (o.mono) pPr += '<w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/></w:rPr>';
    return '<w:p>' + (pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '') + (runs || '') + '</w:p>';
  };

  function tableXml(tbl) {
    const rows = [...tbl.querySelectorAll('tr')];
    if (!rows.length) return '';
    const cols = Math.max(...rows.map(r => r.children.length));
    const w = Math.floor(9360 / Math.max(1, cols));
    let x = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' +
            '<w:tblBorders>' +
            ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s =>
              '<w:' + s + ' w:val="single" w:sz="6" w:space="0" w:color="B9AF9C"/>').join('') +
            '</w:tblBorders></w:tblPr>';
    rows.forEach(r => {
      x += '<w:tr>';
      [...r.children].forEach(c => {
        const shade = rgbToHex((c.style && c.style.backgroundColor) || '');
        x += '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' +
             (shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + shade.replace('#', '') + '"/>' : '') +
             '</w:tcPr>' + para(runsOf(c)) + '</w:tc>';
      });
      x += '</w:tr>';
    });
    return x + '</w:tbl>' + para('');
  }

  function bodyXml(root) {
    let out = '';
    const blocks = [...root.children];
    if (!blocks.length && root.textContent.trim()) return para(runsOf(root));
    blocks.forEach(el => {
      const cls = el.classList || {};
      if (/^(UL|OL)$/.test(el.tagName)) {
        [...el.children].forEach((li, i) => {
          const mark = el.tagName === 'OL' ? (i + 1) + '. ' : (cls.contains('chk') ? '☐ ' : '• ');
          out += para('<w:r><w:t xml:space="preserve">' + mark + '</w:t></w:r>' + runsOf(li),
                      { indent: 360 });
        });
        return;
      }
      if (el.tagName === 'PRE') {
        const code = el.querySelector('code') || el;
        String(code.innerText || code.textContent || '').split('\n').forEach(line => {
          out += para('<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/></w:rPr>' +
                      '<w:t xml:space="preserve">' + esc(line) + '</w:t></w:r>',
                      { shade: 'F3EFE6' });
        });
        return;
      }
      if (cls.contains('tableblock')) {
        const tbl = el.querySelector('table');
        if (tbl) { out += tableXml(tbl); return; }
      }
      if (cls.contains('callout')) {
        const body = el.querySelector('.callout__body') || el;
        out += para(runsOf(body), { shade: 'F7E4CC' });
        return;
      }
      if (cls.contains('pblock')) {
        out += para('<w:r><w:t xml:space="preserve">' + esc(el.innerText || el.textContent || '') + '</w:t></w:r>');
        return;
      }
      if (cls.contains('li') || cls.contains('li-t')) {
        out += para('<w:r><w:t xml:space="preserve">• </w:t></w:r>' + runsOf(el));
        return;
      }
      const align = (el.style && el.style.textAlign) || '';
      const jc = /center/.test(align) ? 'center' : /left/.test(align) ? 'left' : /right/.test(align) ? 'right' : '';
      out += para(runsOf(el), { align: jc });
    });
    return out || para('');
  }

  function docxFromNote(root, title) {
    const body = bodyXml(root);
    const document = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:body>' + body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>' +
      '<w:bidi/><w:rtlGutter/></w:sectPr>' +
      '</w:body></w:document>';

    const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>' +
      '<w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="ar-EG" w:bidi="ar-EG"/>' +
      '</w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:bidi/><w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
      '</w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      '</w:styles>';

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>';

    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>';

    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + esc(title || '') + '</dc:title><dc:creator>Hameshi</dc:creator>' +
      '<cp:lastModifiedBy>Hameshi</cp:lastModifiedBy>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
      '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified>' +
      '</cp:coreProperties>';

    const app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
      '<Application>Hameshi</Application></Properties>';

    return zipStore([
      { name: '[Content_Types].xml', data: enc(contentTypes) },
      { name: '_rels/.rels', data: enc(rels) },
      { name: 'word/document.xml', data: enc(document) },
      { name: 'word/styles.xml', data: enc(styles) },
      { name: 'word/_rels/document.xml.rels', data: enc(docRels) },
      { name: 'docProps/core.xml', data: enc(core) },
      { name: 'docProps/app.xml', data: enc(app) },
    ]);
  }

  /* ---------- where the file goes ---------- */
  const MIME = {
    png: 'image/png',
    pdf: 'application/pdf',
    word: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt: 'text/plain;charset=utf-8',
  };
  const EXT = { png: '.png', pdf: '.pdf', word: '.docx', txt: '.txt' };

  function download(bytes, name, type) {
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    /* the anchor stays a moment: removing it at once can cancel the download itself */
    setTimeout(() => { try { a.remove(); } catch (e) {} }, 1500);
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    return 'downloads';
  }

  /* Her folder picker when she asks for it; a plain download every other time.
     A picker that is cancelled, dismissed, broken or simply never answers still leaves her
     with the file: nothing here can leave the page waiting. */
  async function saveAs(bytes, name, kind, opts) {
    const type = MIME[kind] || 'application/octet-stream';
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: type });
    const wantPicker = !!(opts && opts.picker) && typeof window.showSaveFilePicker === 'function';
    if (wantPicker) {
      let settled = false;
      const fallback = () => {
        if (settled) return;
        settled = true;
        download(blob, name, type);
      };
      /* if the dialog does not answer, the file still comes down the normal way */
      const guard = setTimeout(fallback, 20000);
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: name,
          types: [{
            description: { png: 'صورة PNG', pdf: 'ملف PDF', word: 'مستند Word', txt: 'ملف نصي' }[kind] || 'ملف',
            accept: { [type.split(';')[0]]: [EXT[kind] || '.dat'] },
          }],
        });
        clearTimeout(guard);
        if (settled) return { where: 'downloads', name: name, late: true };
        settled = true;
        try {
          const w = await handle.createWritable();
          await w.write(blob);
          await w.close();
          return { where: 'chosen', name: handle.name || name };
        } catch (err) {
          download(blob, name, type);
          return { where: 'downloads', name: name, failed: true };
        }
      } catch (err) {
        clearTimeout(guard);
        fallback();
        const abort = err && (err.name === 'AbortError' || err.code === 20);
        return { where: 'downloads', name: name, cancelled: !!abort, failed: !abort };
      }
    }
    download(blob, name, type);
    return { where: 'downloads', name: name };
  }

  window.HameshiExportFiles = { docxFromNote, saveAs, download, zipStore, MIME, EXT };
})();
