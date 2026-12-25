/* v2 extras - the v1 features her design does not show, wired into her markup.
   Nothing here restyles her page: every new element uses her palette and radii. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const ed = document.getElementById('editor');
  if (!ed) return;
  const paper = document.querySelector('.paper');
  const status = document.getElementById('eSaved');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function setStatus(t) { if (status) status.textContent = t; }
  function touch() { ed.dispatchEvent(new Event('input', { bubbles: true })); }

  /* ---------------- where the caret is, so an insert lands there ---------------- */
  let caret = null;
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ed.contains(sel.anchorNode)) caret = sel.getRangeAt(0).cloneRange();
  });

  function insertHtml(html) {
    ed.focus();
    const sel = window.getSelection();
    if (caret && ed.contains(caret.startContainer)) { sel.removeAllRanges(); sel.addRange(caret); }
    else { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
    let ok = false;
    try { ok = document.execCommand('insertHTML', false, html); } catch (e) { ok = false; }
    if (!ok) {
      const box = document.createElement('div'); box.innerHTML = html;
      const frag = document.createDocumentFragment();
      while (box.firstChild) frag.appendChild(box.firstChild);
      const r = sel.rangeCount ? sel.getRangeAt(0) : null;
      if (r) { r.insertNode(frag); r.collapse(false); }
      else ed.appendChild(frag);
    }
    touch();
  }

  /* ---------------- her palette, used for every new control ---------------- */
  const CSS = `
  .v2x-menu{position:fixed;z-index:99998;background:#fff6ea;border:1px solid #e9d2b8;border-radius:14px;
    box-shadow:0 14px 34px #140e0b66;padding:7px;min-width:196px;display:none;color:#241e1c;
    font:14px Inter,system-ui,-apple-system,sans-serif}
  .v2x-menu.on{display:block}
  .v2x-menu button{display:flex;align-items:center;gap:11px;width:100%;border:0;background:transparent;
    padding:10px 12px;border-radius:10px;font:inherit;font-size:14px;text-align:left;cursor:pointer;color:#241e1c}
  .v2x-menu button:hover{background:#fdeeda}
  .v2x-menu button i{font-style:normal;width:20px;text-align:center;color:#e98220}
  .v2x-modal{position:fixed;inset:0;z-index:99999;background:#140e0bcc;display:none;align-items:center;justify-content:center;padding:14px}
  .v2x-modal.on{display:flex}
  .v2x-card{background:#fff6ea;border:2px solid #b9875f;border-radius:20px;padding:14px;width:min(96vw,760px);
    box-shadow:0 26px 60px #0d0a08aa;color:#241e1c;font:14px Inter,system-ui,sans-serif}
  .v2x-bar{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-bottom:10px}
  .v2x-bar b{font-size:15px;margin-right:6px}
  .v2x-sw{width:26px;height:26px;border-radius:50%;border:1px solid #d9c4ac;cursor:pointer}
  .v2x-sw.on{outline:3px solid #f3b877}
  .v2x-btn{border:1.5px solid #d68b4e;background:transparent;color:#8a4a12;border-radius:22px;padding:8px 15px;
    font:inherit;font-weight:700;cursor:pointer}
  .v2x-btn.go{background:linear-gradient(110deg,#f39a32,#e96f0c);border:0;color:#fff}
  .v2x-btn:last-child{margin-left:auto}
  .v2x-cv{width:100%;height:min(58vh,430px);background:#fff;border-radius:12px;border:1px solid #e9d2b8;
    display:block;touch-action:none}
  .pdfchip{display:inline-flex;align-items:center;gap:9px;background:#ffe8cf;border:1px solid #eabf92;
    border-radius:12px;padding:9px 13px;margin:10px 0;color:#8a4a12;font-weight:700;text-decoration:none;cursor:pointer}
  .v2x-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#241e1c;color:#fff3e6;
    padding:12px 18px;border-radius:14px;font:14px Inter,system-ui,sans-serif;z-index:100000;opacity:0;
    transition:opacity .18s;pointer-events:none;max-width:90vw}
  .v2x-toast.on{opacity:1}
  /* on Home the editor's own buttons have nothing to act on */
  body[data-view="home"] .topbar .save,
  body[data-view="home"] .topbar #preview,
  body[data-view="home"] .topbar .saved,
  body[data-view="home"] .topbar .star{display:none!important}
  .v2x-new{cursor:pointer}
  .v2x-new .d{background:#ffe0bd!important;color:#d96f15!important;font-weight:800}
  .v2x-new .t{color:#c25f0c!important}
  /* her phone: the sidebar becomes a drawer she can open, and the save state stays visible */
  @media(max-width:560px){
    .right{grid-template-columns:1fr!important}
    .topbar .saved{display:inline-flex!important;align-items:center;gap:4px;font-size:12px;white-space:nowrap}
    .topbar{padding:0 10px;gap:8px}
    .topbar .save{padding:10px 14px;font-size:15px}
    .topbar .round{width:40px;height:40px;font-size:18px}
    .topbar .avatar{width:40px;height:40px;font-size:18px}
  }
  @media(max-width:760px){
    .v2x-burger{display:grid!important;place-items:center;border:0;background:#342c29;color:#ffcb91;
      width:40px;height:40px;border-radius:12px;font-size:20px;flex:none;cursor:pointer}
    body.v2x-drawer .sidebar{display:flex!important;position:fixed;top:0;bottom:0;left:0;width:min(84vw,310px);
      z-index:99991;border-radius:0 22px 22px 0;border-right:2px solid #b9875f;box-shadow:0 0 70px #000b;
      overflow:auto}
    body.v2x-drawer .v2x-backdrop{display:block}
  }
  .v2x-burger{display:none}
  .v2x-backdrop{display:none;position:fixed;inset:0;background:#0d0a08b3;z-index:99990}
  .v2x-who{position:fixed;z-index:99998;background:#fff6ea;border:1px solid #e9d2b8;border-radius:14px;
    box-shadow:0 14px 34px #140e0b66;padding:14px 16px;min-width:210px;display:none;color:#241e1c;
    font:14px Inter,system-ui,sans-serif}
  .v2x-who.on{display:block}
  .v2x-who b{display:block;font-size:14px;margin-bottom:2px;word-break:break-all}
  .v2x-who small{color:#8a6f57;font-size:12px}
  .v2x-who a{display:inline-block;margin-top:10px;color:#c25f0c;font-weight:700;text-decoration:none}
  @media print{body>*{display:none!important}}`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  function toast(msg) {
    let t = document.querySelector('.v2x-toast');
    if (!t) { t = document.createElement('div'); t.className = 'v2x-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
  }

  /* ---------------- offline: drafts on this device and an outbox that syncs ---------------- */
  const D = 'hameshi.v2.draft.', O = 'hameshi.v2.outbox';
  const readOut = () => { try { return JSON.parse(localStorage.getItem(O) || '{}'); } catch (e) { return {}; } };
  const writeOut = o => { try { localStorage.setItem(O, JSON.stringify(o)); } catch (e) {} };

  ed.addEventListener('input', () => {
    if (!cur) return;
    try { localStorage.setItem(D + cur.id, JSON.stringify({ html: ed.innerHTML, at: Date.now() })); } catch (e) {}
  });

  function noteBody() {
    const c = cur; if (!c) return null;
    const doc = Object.assign({}, c.doc || {}, { html: ed.innerHTML, prefs: prefsNow ? prefsNow() : (c.doc && c.doc.prefs) || {} });
    return { client_id: c.id, title: c.title || '', category: c.category || '', style: c.style || 'cream', doc: doc, fav: !!c.fav };
  }
  const csrf = () => (document.cookie.match(/csrftoken=([^;]+)/) || [])[1] || '';
  const send = b => fetch('/api/notes/', { method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() }, body: JSON.stringify(b) });

  async function flush() {
    const out = readOut(); const ids = Object.keys(out);
    if (!ids.length) return;
    for (const id of ids) {
      try {
        const r = await send(out[id]);
        if (r.ok) { delete out[id]; writeOut(out); try { localStorage.removeItem(D + id); } catch (e) {} }
      } catch (e) { return; }
    }
    if (!Object.keys(readOut()).length && cur) setStatus('Saved');
  }
  window.addEventListener('online', () => { setStatus('Back online - syncing…'); flush(); });
  setInterval(() => { if (navigator.onLine && Object.keys(readOut()).length) flush(); }, 15000);

  /* a save that never loses her words: it falls back to the outbox and keeps typing possible */
  const origSave = window.save;
  if (typeof origSave === 'function') {
    window.save = async function () {
      if (!cur) return;
      try {
        const r = await send(noteBody());
        if (r.ok) { setStatus('Saved'); try { localStorage.removeItem(D + cur.id); } catch (e) {} try { dirty = false; } catch (e) {} return; }
        setStatus('Not saved');
      } catch (e) {
        const out = readOut(); out[cur.id] = noteBody(); writeOut(out);
        setStatus('Saved on this device - will sync');
      }
    };
  }

  /* a note opened with an unsynced draft shows the draft, not the older server copy */
  /* her Save button captured the original function when it was wired: give it the safe one */
  const saveBtn = document.getElementById('save');
  if (saveBtn) {
    const fresh = saveBtn.cloneNode(true);
    saveBtn.replaceWith(fresh);
    fresh.addEventListener('click', () => { if (window.save) window.save(); });
  }

  const origOpen = window.openNote;
  if (typeof origOpen === 'function') {
    window.openNote = async function (id) {
      await origOpen(id);
      const out = readOut();
      let draft = null;
      try { draft = JSON.parse(localStorage.getItem(D + id) || 'null'); } catch (e) {}
      if (out[id] && draft && draft.html && draft.html !== ed.innerHTML) {
        ed.innerHTML = draft.html; touch(); setStatus('Unsynced changes on this device');
      }
    };
  }

  /* ---------------- insert an image (downscaled so the note stays light) ---------------- */
  const imgIn = document.createElement('input');
  imgIn.type = 'file'; imgIn.accept = 'image/*'; imgIn.multiple = true; imgIn.style.display = 'none';
  document.body.appendChild(imgIn);
  imgIn.addEventListener('change', async () => {
    for (const f of [...imgIn.files]) {
      try {
        const url = await shrink(f);
        insertHtml('<img src="' + url + '" alt="' + esc(f.name) + '" style="max-width:100%;height:auto;border-radius:12px;display:block;margin:12px 0">');
      } catch (e) { toast('That image could not be added.'); }
    }
    imgIn.value = '';
  });
  function shrink(file) {
    return new Promise((ok, no) => {
      const fr = new FileReader();
      fr.onload = () => {
        const im = new Image();
        im.onload = () => {
          const max = 1100, sc = Math.min(1, max / Math.max(im.width, im.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
          const cx = cv.getContext('2d');
          if (file.type === 'image/png' || file.type === 'image/gif') cx.drawImage(im, 0, 0, cv.width, cv.height);
          else { cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height); }
          /* a note is text first: keep the picture light enough that the note still saves fast */
          const png = file.type === 'image/png' || file.type === 'image/gif';
          let out = png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.84);
          if (out.length > 420000) {
            const flat = document.createElement('canvas');
            flat.width = cv.width; flat.height = cv.height;
            const fx = flat.getContext('2d');
            fx.fillStyle = '#fff'; fx.fillRect(0, 0, flat.width, flat.height);
            fx.drawImage(cv, 0, 0);
            out = flat.toDataURL('image/jpeg', 0.8);
          }
          ok(out);
        };
        im.onerror = no; im.src = fr.result;
      };
      fr.onerror = no; fr.readAsDataURL(file);
    });
  }

  /* ---------------- insert a PDF: kept inside the note, opens in a new tab ---------------- */
  const pdfIn = document.createElement('input');
  pdfIn.type = 'file'; pdfIn.accept = 'application/pdf'; pdfIn.style.display = 'none';
  document.body.appendChild(pdfIn);
  pdfIn.addEventListener('change', () => {
    const f = pdfIn.files[0]; pdfIn.value = '';
    if (!f) return;
    if (f.size > 1600000) { toast('That PDF is ' + Math.round(f.size / 1048576 * 10) / 10 + ' MB - too big to keep inside a note. 1.5 MB is the limit.'); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const b64 = String(fr.result).split(',')[1] || '';
      insertHtml('<a class="pdfchip" data-pdf="' + b64 + '" data-name="' + esc(f.name) + '" role="button">📄 ' + esc(f.name) + '</a>');
    };
    fr.readAsDataURL(f);
  });
  document.addEventListener('click', e => {
    const chip = e.target.closest('.pdfchip[data-pdf]');
    if (!chip) return;
    e.preventDefault();
    const bin = atob(chip.dataset.pdf); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([arr], { type: 'application/pdf' }));
    const w = window.open(url, '_blank'); if (!w) toast('Allow pop-ups to open the PDF.');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });

  /* ---------------- drawing, on a canvas in her palette ---------------- */
  const modal = document.createElement('div');
  modal.className = 'v2x-modal';
  modal.innerHTML =
    '<div class="v2x-card">' +
      '<div class="v2x-bar"><b>Draw</b>' +
        ['#302d2c', '#ed7d1c', '#78bf72', '#b47ad0', '#ef899b', '#53a6d5'].map((c, i) =>
          '<button class="v2x-sw' + (i === 0 ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>').join('') +
        '<input type="range" min="1" max="14" value="3" id="v2xW" style="width:96px;accent-color:#ed8120">' +
        '<button class="v2x-btn" id="v2xClear">Clear</button>' +
        '<button class="v2x-btn" id="v2xCancel">Cancel</button>' +
        '<button class="v2x-btn go" id="v2xAdd">Insert</button>' +
      '</div>' +
      '<canvas class="v2x-cv" id="v2xCv"></canvas>' +
    '</div>';
  document.body.appendChild(modal);
  const cv = modal.querySelector('#v2xCv');
  let colour = '#302d2c', width = 3, drawing = false, last = null, hasInk = false;

  function sizeCanvas() {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const keep = hasInk ? cv.toDataURL() : null;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const cx = cv.getContext('2d'); cx.scale(dpr, dpr);
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (keep) { const im = new Image(); im.onload = () => cx.drawImage(im, 0, 0, r.width, r.height); im.src = keep; }
  }
  function openDraw() {
    modal.classList.add('on');
    requestAnimationFrame(() => { sizeCanvas(); });
  }
  function closeDraw() { modal.classList.remove('on'); }

  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', e => {
    drawing = true; hasInk = true; last = pos(e); cv.setPointerCapture(e.pointerId);
    const cx = cv.getContext('2d');
    cx.beginPath(); cx.fillStyle = colour; cx.arc(last.x, last.y, width / 2, 0, 7); cx.fill();
  });
  cv.addEventListener('pointermove', e => {
    if (!drawing) return;
    const p = pos(e); const cx = cv.getContext('2d');
    cx.strokeStyle = colour; cx.lineWidth = width;
    cx.beginPath(); cx.moveTo(last.x, last.y); cx.lineTo(p.x, p.y); cx.stroke();
    last = p;
  });
  cv.addEventListener('pointerup', () => { drawing = false; });
  cv.addEventListener('pointercancel', () => { drawing = false; });
  modal.querySelectorAll('.v2x-sw').forEach(b => b.addEventListener('click', () => {
    colour = b.dataset.c; modal.querySelectorAll('.v2x-sw').forEach(x => x.classList.toggle('on', x === b));
  }));
  modal.querySelector('#v2xW').addEventListener('input', e => { width = +e.target.value; });
  modal.querySelector('#v2xClear').addEventListener('click', () => {
    const cx = cv.getContext('2d'); const r = cv.getBoundingClientRect();
    cx.clearRect(0, 0, r.width, r.height); hasInk = false;
  });
  modal.querySelector('#v2xCancel').addEventListener('click', closeDraw);
  modal.querySelector('#v2xAdd').addEventListener('click', () => {
    if (!hasInk) { closeDraw(); return; }
    const url = cv.toDataURL('image/png');
    closeDraw();
    insertHtml('<img src="' + url + '" alt="drawing" style="max-width:100%;height:auto;display:block;margin:12px 0;border-radius:10px">');
    toast('Drawing added to the note.');
  });
  modal.addEventListener('click', e => { if (e.target === modal) closeDraw(); });

  /* ---------------- export: one menu, every format, note saved first ---------------- */
  const menu = document.createElement('div');
  menu.className = 'v2x-menu';
  menu.innerHTML = [['pdf', '⇩', 'PDF'], ['word', '▤', 'Word (.docx)'], ['png', '🖼', 'PNG image'], ['txt', '⌨', 'Text (.txt)']]
    .map(([k, i, l]) => '<button data-x="' + k + '"><i>' + i + '</i>' + l + '</button>').join('');
  document.body.appendChild(menu);

  function openMenu(btn) {
    const r = btn.getBoundingClientRect();
    if (!r.width) {
      /* on the phone her Export button is hidden by her own CSS: centre the menu instead */
      menu.style.left = Math.max(8, Math.round((window.innerWidth - 196) / 2)) + 'px';
      menu.style.top = Math.round(window.innerHeight / 2 - 90) + 'px';
    } else {
      menu.style.top = Math.min(window.innerHeight - 190, r.bottom + 8) + 'px';
      menu.style.left = Math.max(8, Math.min(window.innerWidth - 210, r.right - 196)) + 'px';
    }
    menu.classList.add('on');
  }
  const hideMenu = () => menu.classList.remove('on');
  document.addEventListener('click', e => { if (!menu.contains(e.target) && !e.target.closest('#exportBtn')) hideMenu(); });

  /* her Export button, with its prompt replaced by this menu (same element, her look) */
  const btn = document.getElementById('exportBtn');
  if (btn) {
    const fresh = btn.cloneNode(true);
    btn.replaceWith(fresh);
    fresh.addEventListener('click', () => { if (menu.classList.contains('on')) hideMenu(); else openMenu(fresh); });
  }
  menu.addEventListener('click', async e => {
    const b = e.target.closest('button[data-x]'); if (!b) return;
    hideMenu(); await doExport(b.dataset.x);
  });

  const fname = () => (((cur && cur.title) || 'note').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'note');

  async function doExport(kind) {
    if (!cur) { toast('Open a note first.'); return; }
    setStatus('Saving…');
    try { if (window.save) await window.save(); } catch (e) {}
    try {
      if (kind === 'txt') {
        const blob = new Blob([(ed.innerText || '') + '\n'], { type: 'text/plain;charset=utf-8' });
        dl(blob, fname() + '.txt'); toast('Saved to Downloads — ' + fname() + '.txt');
      } else if (kind === 'word') {
        const F = window.HameshiExportFiles;
        if (!F) { toast('The Word exporter did not load.'); return; }
        const bytes = await F.docxFromNote(ed, (cur && cur.title) || 'note', {});
        const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        if (F.saveAs) await F.saveAs(blob, fname() + '.docx', 'word', {});
        else dl(blob, fname() + '.docx');
        toast('Saved to Downloads — ' + fname() + '.docx');
      } else if (kind === 'png') {
        setStatus('Rendering…');
        const c = await noteCanvas();
        const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
        dl(blob, fname() + '.png'); toast('Saved to Downloads — ' + fname() + '.png');
      } else if (kind === 'pdf') {
        printNote(); toast('Choose “Save as PDF” in the print sheet.');
      }
      setStatus('Saved');
    } catch (err) {
      console.error(err); setStatus('Export failed'); toast('That export failed: ' + (err && err.message ? err.message : 'unknown error'));
    }
  }
  function dl(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(() => { try { a.remove(); } catch (e) {} }, 1500);
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  /* the note as an image: her page's own CSS goes into the snapshot, so it looks like the note */
  async function noteCanvas(scale) {
    scale = scale || 2;
    const W = Math.max(760, Math.round(ed.clientWidth || 760));
    const bg = getComputedStyle(paper).backgroundColor || '#fff0df';
    const box = document.createElement('div');
    box.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    box.setAttribute('style', 'width:' + W + 'px;box-sizing:border-box;padding:44px 48px;background:' + bg +
      ';font-family:' + (ed.style.fontFamily || 'Inter,system-ui,sans-serif') +
      ';font-size:' + (ed.style.fontSize || '16px') + ';color:' + (ed.style.color || '#211e1d') +
      ';line-height:1.7;word-wrap:break-word');
    box.innerHTML = '<div style="font-family:Trebuchet MS,system-ui;font-size:34px;font-weight:700;line-height:1.25;margin:0 0 18px">' +
      esc((cur && cur.title) || 'Untitled note') + '</div>' + ed.innerHTML;
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden';
    host.appendChild(box); document.body.appendChild(host);
    await Promise.all([...box.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(ok => { im.onload = im.onerror = ok; })));
    const H = Math.ceil(box.getBoundingClientRect().height);
    const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
    /* the snapshot must be well-formed XML, so the browser serializes it: an <img> written by
       hand is not valid XHTML and the whole picture silently fails */
    const NS = 'http://www.w3.org/2000/svg', XH = 'http://www.w3.org/1999/xhtml';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const fo = document.createElementNS(NS, 'foreignObject');
    fo.setAttribute('width', '100%'); fo.setAttribute('height', '100%');
    const inner = document.createElementNS(XH, 'div');
    inner.setAttribute('xmlns', XH);
    const stEl = document.createElementNS(XH, 'style');
    stEl.textContent = css;
    inner.appendChild(stEl);
    inner.appendChild(box.cloneNode(true));
    fo.appendChild(inner); svg.appendChild(fo);
    const xml = '<?xml version="1.0" encoding="UTF-8"?>' + new XMLSerializer().serializeToString(svg);
    const im = new Image();
    const loaded = new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('the note could not be rendered as an image')); });
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await loaded;
    host.remove();
    const c = document.createElement('canvas');
    c.width = Math.round(W * scale); c.height = Math.round(H * scale);
    const cx = c.getContext('2d');
    cx.fillStyle = bg; cx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(im, 0, 0, c.width, c.height);
    return c;
  }

  /* the note alone, on paper: the print sheet's own PDF */
  function printNote() {
    const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
    const bg = getComputedStyle(paper).backgroundColor || '#fff0df';
    const html = '<!doctype html><html dir="auto"><head><meta charset="utf-8"><title>' +
      esc((cur && cur.title) || 'note') + '</title><style>' + css +
      '\n@page{margin:18mm}\nhtml,body{background:' + bg + ';color:#211e1d}\n' +
      'body{margin:0;padding:0;font-family:' + (ed.style.fontFamily || 'Inter,system-ui,sans-serif') +
      ';font-size:' + (ed.style.fontSize || '16px') + ';line-height:1.7}\n' +
      '.pw{padding:0}\nh1.note-title,.pt{font-family:"Trebuchet MS",system-ui;font-size:30px;margin:0 0 16px}\n' +
      'img{max-width:100%;height:auto}\n.v2x-toast,.v2x-menu,.v2x-modal{display:none!important}\n' +
      '</style></head><body><div class="pw"><div class="pt">' +
      esc((cur && cur.title) || 'Untitled note') + '</div>' + ed.innerHTML + '</div></body></html>';
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    f.srcdoc = html;
    f.onload = () => {
      setTimeout(() => {
        try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast('The print sheet could not open.'); }
        setTimeout(() => f.remove(), 60000);
      }, 350);
    };
  }

  /* ---------------- her toolbar and Quick Actions, acting for real ---------------- */
  const tools = [...document.querySelectorAll('.toolbar .tool')];
  const uniq = [...new Set(tools.map(t => t.textContent.trim()))];
  const byText = txt => tools.filter(t => t.textContent.trim() === txt);
  const bullets = byText('☷');
  if (bullets[0]) bullets[0].addEventListener('click', () => { ed.focus(); document.execCommand('insertUnorderedList'); touch(); });
  if (bullets[1]) bullets[1].addEventListener('click', () => { ed.focus(); document.execCommand('insertOrderedList'); touch(); });
  if (bullets[2]) bullets[2].addEventListener('click', () => {
    insertHtml('<ul class="checks"><li><input type="checkbox"><span>To do</span></li></ul>');
  });
  const linkBtn = byText('↗')[0];
  if (linkBtn) linkBtn.addEventListener('click', () => {
    const url = prompt('Link address (https://…)', 'https://');
    if (!url) return;
    const sel = window.getSelection();
    const text = sel && String(sel).trim();
    ed.focus();
    if (text) document.execCommand('createLink', false, url);
    else insertHtml('<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url) + '</a>');
    touch();
  });
  const imgBtn = byText('▧')[0];
  if (imgBtn) imgBtn.addEventListener('click', () => imgIn.click());
  const codeBtn = byText('</>')[0];
  if (codeBtn) codeBtn.addEventListener('click', () => { ed.focus(); document.execCommand('formatBlock', false, 'pre'); touch(); });

  /* her Quick Actions */
  [...document.querySelectorAll('.quick button')].forEach(b => {
    const label = b.textContent.trim();
    if (/Add Image/i.test(label)) b.addEventListener('click', () => imgIn.click());
    else if (/Add Link/i.test(label)) b.addEventListener('click', () => { if (linkBtn) linkBtn.click(); });
    else if (/Add Table/i.test(label)) b.addEventListener('click', () => {
      insertHtml('<table style="border-collapse:collapse;margin:14px 0;width:100%"><tbody>' +
        '<tr><td style="border:1px solid #d8b48c;padding:8px"> </td><td style="border:1px solid #d8b48c;padding:8px"> </td></tr>' +
        '<tr><td style="border:1px solid #d8b48c;padding:8px"> </td><td style="border:1px solid #d8b48c;padding:8px"> </td></tr>' +
        '</tbody></table>');
    });
    else if (/Add Quote/i.test(label)) b.addEventListener('click', () => {
      insertHtml('<blockquote style="border-left:4px solid #ef8b2c;margin:14px 0;padding:4px 0 4px 14px;color:#5c4a3d">Quote</blockquote>');
    });
    else if (/Export/i.test(label)) {
      /* this row still held the old prompt handler: give it a fresh element, then the real menu */
      const fresh = b.cloneNode(true);
      b.replaceWith(fresh);
      fresh.addEventListener('click', e => {
        e.stopPropagation();
        const b = document.getElementById('exportBtn');
        if (!b) return;
        if (menu.classList.contains('on')) hideMenu(); else openMenu(b);
      });
    }
  });

  /* a way in for drawing and PDFs: two rows in her Quick Actions, same look as her rows */
  const quick = document.querySelector('.quick');
  if (quick && !quick.querySelector('[data-v2x]')) {
    const draw = document.createElement('button'); draw.dataset.v2x = 'draw';
    draw.innerHTML = '<span>✏️</span>Draw';
    draw.addEventListener('click', openDraw);
    const pdfb = document.createElement('button'); pdfb.dataset.v2x = 'pdf';
    pdfb.innerHTML = '<span>📄</span>Add PDF';
    pdfb.addEventListener('click', () => pdfIn.click());
    quick.appendChild(draw); quick.appendChild(pdfb);
  }

  /* keyboard: the shortcuts she already expects */
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); if (window.save) window.save(); }
    else if (k === 'p') { e.preventDefault(); printNote(); }
  });

  /* the sun/moon in her sidebar: a real dark mode, remembered on the device */
  const DARK = `body.v2x-dark .content{background:#221d1b}
body.v2x-dark .paper{background:#2b2523!important;border-color:#4a3f39}
body.v2x-dark .editor{background:#2b2523!important;color:#f3e7da!important;background-image:none!important}
body.v2x-dark .toolbar{border-color:#4a3f39;color:#f0e3d5}
body.v2x-dark .panel{background:#332b28;border-color:#4a3f39;color:#f3e7da}
body.v2x-dark .panelhead,body.v2x-dark .field,body.v2x-dark .quick h3{border-color:#4a3f39;color:#f3e7da}
body.v2x-dark .select{background:#3d332f;color:#f3e7da;border-color:#5a4b43}
body.v2x-dark .mode{background:#3d332f;border-color:#5a4b43;color:#f3e7da}
body.v2x-dark .mode.active{background:#5a3d22;border-color:#f2b36d}
body.v2x-dark .quick button{color:#f3e7da}
body.v2x-dark .dropdown{color:#f3e7da}
body.v2x-dark .dropdown option{background:#3d332f;color:#f3e7da}
body.v2x-dark .tool:hover{color:#f5a13d}
body.v2x-dark .homeview{color:#f3e7da}
body.v2x-dark .hv-hello{color:#f7e9dc}
body.v2x-dark .hv-card,body.v2x-dark .hv-stat{background:#332b28;border-color:#4a3f39;color:#f3e7da}
body.v2x-dark .hv-row .t{color:#f3e7da}
body.v2x-dark .hv-row:hover{background:#3d332f}
body.v2x-dark .paper ::selection{background:#7a4a1c}`;
  const dst = document.createElement('style'); dst.textContent = DARK; document.head.appendChild(dst);
  const themeSw = document.getElementById('themeSwitch');
  function applyDark(on) {
    document.body.classList.toggle('v2x-dark', !!on);
    try { localStorage.setItem('hameshi.v2.dark', on ? '1' : '0'); } catch (e) {}
    if (themeSw) themeSw.style.justifyContent = on ? 'flex-start' : 'flex-end';
    const sw = themeSw && themeSw.querySelector('span');
    if (sw) sw.style.background = on ? '#ffe9c9' : '#fff';
  }
  let dark = false;
  try { dark = localStorage.getItem('hameshi.v2.dark') === '1'; } catch (e) {}
  applyDark(dark);
  if (themeSw) themeSw.addEventListener('click', () => applyDark(!document.body.classList.contains('v2x-dark')));

  /* her three View Mode buttons: normal, compact, and the note's own markup */
  const modes = [...document.querySelectorAll('.panel .mode')];
  let codeBox = null;
  function setMode(i) {
    modes.forEach((m, k) => m.classList.toggle('active', k === i));
    const paperEl = document.querySelector('.paper');
    if (codeBox) { codeBox.remove(); codeBox = null; }
    ed.style.display = '';
    paperEl.style.removeProperty('line-height');
    ed.style.lineHeight = '';
    if (i === 1) { ed.style.lineHeight = '1.35'; ed.style.backgroundImage = 'none'; }
    else if (i === 2) {
      ed.style.display = 'none';
      codeBox = document.createElement('pre');
      codeBox.className = 'v2x-code';
      codeBox.style.cssText = 'flex:1;margin:0;padding:18px 22px;overflow:auto;font:13px/1.6 ui-monospace,Consolas,monospace;white-space:pre-wrap;color:#2b2422;background:#fff6ea';
      codeBox.textContent = ed.innerHTML.replace(/></g, '>\n<');
      paperEl.appendChild(codeBox);
    } else { ed.style.backgroundImage = ''; }
  }
  modes.forEach((m, i) => m.addEventListener('click', () => setMode(i)));

  /* the phone has no way into the sidebar in her design: give it a drawer, her own sidebar inside it */
  const backdrop = document.createElement('div');
  backdrop.className = 'v2x-backdrop';
  document.body.appendChild(backdrop);
  const burger = document.createElement('button');
  burger.className = 'v2x-burger';
  burger.type = 'button';
  burger.setAttribute('aria-label', 'Menu');
  burger.textContent = '☰';
  const topbar = document.querySelector('.topbar');
  if (topbar) topbar.insertBefore(burger, topbar.firstChild);
  const closeDrawer = () => document.body.classList.remove('v2x-drawer');
  burger.addEventListener('click', e => { e.stopPropagation(); document.body.classList.toggle('v2x-drawer'); });
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('click', e => {
    if (!document.body.classList.contains('v2x-drawer')) return;
    if (e.target.closest('.sidebar button')) closeDrawer();
  }, true);

  /* who is signed in: her avatar opens the account, so the account on the screen is never a guess */
  const who = document.createElement('div');
  who.className = 'v2x-who';
  document.body.appendChild(who);
  let me = null;
  fetch('/api/me/', { credentials: 'same-origin' }).then(r => r.json()).then(m => {
    me = m;
    who.innerHTML = '<b>' + esc(m.email || m.username || '') + '</b><small>' +
      esc((m.full || '').trim() || 'Signed in') + '</small>' +
      '<a href="/accounts/logout/">Sign out</a>';
  }).catch(() => {});
  const avatar = document.querySelector('.topbar .avatar');
  if (avatar) {
    avatar.style.cursor = 'pointer';
    avatar.title = 'Account';
    avatar.addEventListener('click', e => {
      e.stopPropagation();
      const r = avatar.getBoundingClientRect();
      who.style.top = Math.round(r.bottom + 8) + 'px';
      who.style.left = Math.max(8, Math.round(Math.min(window.innerWidth - 230, r.right - 220))) + 'px';
      who.classList.toggle('on');
    });
    document.addEventListener('click', e => { if (!who.contains(e.target)) who.classList.remove('on'); });
  }

  /* the new-note row in her card: creates a real note in her account and opens it */
  async function createNote() {
    const id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const body = { client_id: id, title: '', category: catFilter || '', style: 'cream',
      doc: { html: '<p><br></p>', prefs: {} }, fav: false };
    try {
      const r = await send(body);
      if (!r.ok) { toast('Could not make a new note.'); return; }
      const made = await r.json();
      const newId = made.id || id;
      if (!(notes || []).some(n => n.id === newId)) notes.unshift({ id: newId, title: '', category: catFilter || '', at: Date.now(), fav: false });
      if (window.openNote) await window.openNote(newId);
      const t = document.getElementById('eTitle');
      if (t) t.textContent = 'Untitled note';
      const ed2 = document.getElementById('editor');
      if (ed2) { ed2.focus(); }
    } catch (e) { toast('Could not make a new note.'); }
  }
  document.addEventListener('click', e => {
    if (e.target.closest('.v2x-new')) { e.preventDefault(); e.stopPropagation(); createNote(); }
  }, true);

  /* the shell on the device, so the page opens even with no connection */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw-v2.js', { scope: '/' }).catch(() => {});
    });
  }

  /* "This Week" is no longer a dash: notes touched in the last seven days */
  const origRender = window.render;
  let catFilter = null;
  if (typeof origRender === 'function') {
    window.render = function () {
      const out = origRender.apply(this, arguments);
      const w = document.getElementById('stWeek');
      if (w) {
        const week = (notes || []).filter(n => n && n.at && (Date.now() - n.at) < 7 * 864e5).length;
        w.textContent = String(week);
      }
      /* a workspace shows its own notes */
      const list = document.getElementById('hvRows');
      if (catFilter && list) {
        const mine = (notes || []).filter(n => (n.category || '') === catFilter);
        const t = document.getElementById('hvListTitle');
        if (t) t.textContent = catFilter;
        list.innerHTML = mine.length ? mine.map(n =>
          '<div class="hv-row" data-id="' + esc(n.id) + '"><span class="d">▤</span><span class="t">' + esc(n.title || 'Untitled note') + '</span>' +
          '<span class="w">' + rel(n.at) + '</span></div>').join('')
          : '<p class="hv-empty">Nothing in this workspace yet.</p>';
      }
      /* the rail keeps every workspace, including one that has no notes yet */
      const rail = document.getElementById('wsList');
      if (rail) {
        const names = [...new Set([...((cats || []).map(c => (c && c.name) || c)), ...(notes || []).map(n => n.category)].filter(Boolean))];
        rail.innerHTML = names.length ? names.map((nm, i) =>
          '<button data-cat="' + esc(nm) + '"' + (nm === catFilter ? ' class="selected"' : '') +
          '><i class="dot ' + (i % 2 ? 'green' : 'purple') + '"></i>' + esc(nm) + '</button>').join('')
          : '<button data-cat=""><i class="dot gray"></i>General</button>';
      }
      /* coming back to Home must not leave the last note's title in the bar */
      if (view !== 'editor') {
        const et = document.getElementById('eTitle');
        if (et && et.textContent !== '…') et.textContent = '…';
        const eg = document.getElementById('eTag');
        if (eg) eg.textContent = '';
      }
      /* a note has to be creatable from Home: her design never had the button, so it lives in her own card */
      if (list && (view === 'home' || view === 'all' || view === 'fav')) {
        const add = document.createElement('div');
        add.className = 'hv-row v2x-new';
        add.innerHTML = '<span class="d">＋</span><span class="t">New note</span><span class="w"></span>';
        list.insertBefore(add, list.firstChild);
      }
      return out;
    };
  }
  document.addEventListener('click', e => {
    const ws = e.target.closest('#wsList button');
    if (!ws) return;
    catFilter = ws.dataset.cat || null;
    if (window.setView) window.setView('all'); else if (window.render) window.render();
  }, true);

  /* the + in the Workspaces rail: a real workspace in her account */
  const plus = document.querySelector('.section-head .add');
  if (plus) plus.addEventListener('click', async () => {
    const name = (prompt('Workspace name', '') || '').trim();
    if (!name) return;
    try {
      const r = await fetch('/api/categories/', { method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() }, body: JSON.stringify({ name: name }) });
      if (r.ok) {
        const c = await r.json();
        cats.push(c);
        toast('Workspace «' + c.name + '» added.');
        if (window.render) window.render();
      } else toast('That workspace was not added.');
    } catch (err) { toast('That workspace was not added.'); }
  });

  if (!navigator.onLine) setStatus('Offline - writing on this device');
})();
