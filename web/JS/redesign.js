/* Hameshi redesign: tools in the top bar, petal colour sheet, three palettes.
   Everything here works on the existing buttons, so the app's own handlers keep working. */
(function () {
  const nav = document.getElementById('nav');
  const wtools = document.getElementById('wtools');
  const writePage = document.getElementById('writePage');
  if (!nav || !wtools || !writePage) return;

  const row = wtools.querySelector('.wtools__row');
  const morePop = document.getElementById('morePop');

  /* ---------- 1. the tool strip moves into the middle of the top bar ---------- */
  nav.appendChild(wtools);
  wtools.classList.add('navtools');

  /* back, saved and the tag join the bar; the old strip under it goes away */
  const start = document.createElement('div');
  start.className = 'nav__start';
  ['writeBack', 'saveState', 'catBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) start.appendChild(el);
  });
  nav.insertBefore(start, nav.firstChild);

  const syncEditing = () => nav.classList.toggle('nav--editing', !writePage.hidden);
  new MutationObserver(syncEditing).observe(writePage, { attributes: true, attributeFilter: ['hidden'] });
  syncEditing();

  /* ---------- 2. every tool becomes an icon in that bar ---------- */
  const ALREADY = ['bold', 'italic', 'image', 'sketch'];
  const MOBILE = ['bold', 'italic', 'image', 'sketch', 'pen'];
  const flower = document.createElement('button');
  flower.type = 'button';
  flower.className = 'wtool';
  flower.id = 'petalBtn';
  flower.dataset.mob = '1';
  flower.dataset.tip = 'لون النص';
  flower.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="6.6" r="3.3" stroke-width="1.5"/><circle cx="17.1" cy="10.3" r="3.3" stroke-width="1.5"/><circle cx="15.2" cy="16.3" r="3.3" stroke-width="1.5"/><circle cx="8.8" cy="16.3" r="3.3" stroke-width="1.5"/><circle cx="6.9" cy="10.3" r="3.3" stroke-width="1.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/></svg>';

  const moreBtn = row.querySelector('.wtool--more');
  if (morePop) {
    morePop.querySelectorAll('.chip[data-cmd]').forEach(chip => {
      const cmd = chip.dataset.cmd;
      if (ALREADY.indexOf(cmd) >= 0) return;
      if (row.querySelector('.wtool[data-cmd="' + cmd + '"]')) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wtool';
      b.dataset.cmd = cmd;
      const ic = chip.querySelector('.chip__ic');
      b.innerHTML = ic ? ic.outerHTML : '';
      const label = chip.querySelector('span[data-ar]');
      b.dataset.tip = label ? label.textContent : (chip.getAttribute('aria-label') || cmd);
      if (MOBILE.indexOf(cmd) >= 0) b.dataset.mob = '1';
      row.insertBefore(b, moreBtn || null);
    });
  }
  if (moreBtn) row.insertBefore(flower, moreBtn); else row.appendChild(flower);
  row.querySelectorAll('.wtool[data-cmd="bold"],.wtool[data-cmd="italic"],.wtool[data-cmd="image"],.wtool--sketch').forEach(b => { b.dataset.mob = '1'; });

  /* ---------- 3. a tooltip naming each tool ---------- */
  const tip = document.createElement('div');
  tip.className = 'htip';
  document.body.appendChild(tip);
  row.querySelectorAll('.wtool').forEach(b => {
    const t = b.dataset.tip || b.getAttribute('title') || b.getAttribute('aria-label');
    if (t) { b.dataset.tip = t; b.removeAttribute('title'); }
  });
  row.addEventListener('mouseover', e => {
    const b = e.target.closest('.wtool[data-tip]');
    if (!b) return;
    tip.textContent = b.dataset.tip;
    const r = b.getBoundingClientRect();
    tip.classList.add('on');
    tip.style.left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    tip.style.top = (r.bottom + 7) + 'px';
  });
  row.addEventListener('mouseout', e => { if (e.target.closest('.wtool[data-tip]')) tip.classList.remove('on'); });
  row.addEventListener('click', () => tip.classList.remove('on'));

  /* ---------- 4. the petal colour sheet + three palettes ---------- */
  const PALETTES = [
    { id: 'rose', name: 'حبر الورد', colours: ['#1D1A16', '#A63E5A', '#7B2D44', '#A4502E', '#5F7142', '#33566B'] },
    { id: 'wood', name: 'أقلام خشب', colours: ['#23201C', '#BE3A2B', '#C1651F', '#A98518', '#37714A', '#2C6B85'] },
    { id: 'faded', name: 'حبر باهت', colours: ['#2A241C', '#6E6A64', '#8A6A4E', '#7E9470', '#6C8CA0', '#BE8A92'] }
  ];
  let palId = 'rose';
  try { palId = localStorage.getItem('hameshi.palette') || 'rose'; } catch (e) {}
  if (!PALETTES.some(p => p.id === palId)) palId = 'rose';

  const sheet = document.createElement('div');
  sheet.className = 'petalpop';
  sheet.id = 'petalPop';
  sheet.hidden = true;
  sheet.innerHTML = '<div class="petalpop__grip"></div><p class="petalpop__title">لون النص</p>' +
    '<div class="palrow" id="palRow"></div><div class="petal" id="petalWheel"></div><p class="petalpop__name" id="palName"></p>';
  const scrim = document.createElement('div');
  scrim.className = 'petalscrim';
  // the sheet and its scrim are fixed overlays: they belong to the page, not to the
  // tool bar (inside the bar they are clipped to its height and open off-screen)
  document.body.appendChild(scrim);
  document.body.appendChild(sheet);

  const palRow = sheet.querySelector('#palRow');
  const wheel = sheet.querySelector('#petalWheel');
  const palName = sheet.querySelector('#palName');

  function paint() {
    const pal = PALETTES.find(p => p.id === palId) || PALETTES[0];
    palRow.innerHTML = PALETTES.map(p =>
      '<button type="button" class="palbtn' + (p.id === pal.id ? ' is-on' : '') + '" data-pal="' + p.id + '">' + p.name + '</button>').join('');
    wheel.innerHTML = pal.colours.map((c, i) =>
      '<button type="button" class="swatch" data-color="' + c + '" style="--sw:' + c + ';--a:' + (i * 60) + 'deg" aria-label="' + c + '"></button>').join('');
    palName.textContent = pal.name;
  }
  paint();

  palRow.addEventListener('click', e => {
    const b = e.target.closest('[data-pal]');
    if (!b) return;
    palId = b.dataset.pal;
    try { localStorage.setItem('hameshi.palette', palId); } catch (err) {}
    paint();
  });

  function openSheet(on) {
    sheet.hidden = !on;
    scrim.classList.toggle('on', on);
  }
  flower.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openSheet(sheet.hidden); });
  scrim.addEventListener('click', () => { openSheet(false); if (typeof openSave === 'function') openSave(false); });
  document.addEventListener('click', e => {
    if (sheet.hidden) return;
    if (sheet.contains(e.target) || flower.contains(e.target)) return;
    openSheet(false);
  });

  /* the hidden colour input keeps its own colour in step with the chosen palette */
  const anyColor = document.getElementById('colorInput');
  if (anyColor) { try { anyColor.value = PALETTES[0].colours[0]; } catch (e) {} }

  if (new URLSearchParams(location.search).get('devopen')) {
    setTimeout(function () { document.body.classList.add('is-ready'); }, 300);
  }
  if (new URLSearchParams(location.search).get('devpetal')) {
    setTimeout(function () { var b = document.getElementById('petalBtn'); if (b) b.click(); }, 2200);
  }


  /* ---------- 5. save the note on the device ---------- */
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'wtool';
  saveBtn.id = 'saveFileBtn';
  saveBtn.dataset.tip = 'حفظ على الجهاز';
  saveBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4.6v9.4M8.4 10.6 12 14.2l3.6-3.6"/><path d="M5.2 16.4v1.9a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2v-1.9"/></svg>';
  row.insertBefore(saveBtn, flower);

  const saveSheet = document.createElement('div');
  saveSheet.className = 'petalpop savesheet';
  saveSheet.hidden = true;
  saveSheet.innerHTML = '<div class="petalpop__grip"></div><p class="petalpop__title">حفظ على الجهاز</p>' +
    '<button type="button" class="saveopt" data-fmt="txt"><b>ملف نصي (.txt)</b><span>ينزل في مجلد التنزيلات على اللاب، وبيفتح في أي برنامج</span></button>' +
    '<button type="button" class="saveopt" data-fmt="pdf"><b>PDF</b><span>من نافذة الطباعة — اختاري «Microsoft Print to PDF»</span></button>' +
    '<p class="savesheet__hint" id="saveHint"></p>';
  wtools.appendChild(saveSheet);

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'htoast';
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 4200);
  }
  function noteId() {
    try { const st = history.state; if (st && st.hameshi && st.hameshi.id) return st.hameshi.id; } catch (e) {}
    return null;
  }
  function openSave(on) {
    saveSheet.hidden = !on;
    scrim.classList.toggle('on', on);
  }
  saveBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openSave(saveSheet.hidden); });

  saveSheet.addEventListener('click', async e => {
    const b = e.target.closest('[data-fmt]');
    if (!b) return;
    const fmt = b.dataset.fmt;
    if (fmt === 'pdf') { openSave(false); document.body.classList.add('printing'); window.print(); setTimeout(() => document.body.classList.remove('printing'), 800); return; }
    const id = noteId();
    if (!id) { toast('افتحي نوتة الأول.'); return; }
    b.disabled = true;
    try {
      const r = await fetch('/api/notes/' + encodeURIComponent(id) + '/save/', { headers: { 'Accept': 'application/json, text/plain' } });
      const ct = (r.headers.get('content-type') || '');
      if (ct.indexOf('json') >= 0) {
        const j = await r.json();
        if (j.saved) { toast('اتحفظت في التنزيلات: ' + j.name); openSave(false); }
        else toast('مقدرتش أحفظ الملف: ' + (j.error || 'مشكلة في الجهاز'));
      } else {
        const text = await r.text();
        const cd = r.headers.get('content-disposition') || '';
        let name = 'نوتة.txt';
        const m = cd.match(/filename\*=UTF-8''([^;]+)/);
        if (m) { try { name = decodeURIComponent(m[1]); } catch (err) {} }
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast('نزلت: ' + name);
        openSave(false);
      }
    } catch (err) {
      toast('مقدرتش أحفظ الملف دلوقتي.');
    }
    b.disabled = false;
  });

  /* dev hook: ?devopen=1 opens the first note so screenshots can be taken headless */
  if (new URLSearchParams(location.search).get('devopen')) {
    setTimeout(function () {
      var want = new URLSearchParams(location.search).get('devopen');
      var cards = document.querySelectorAll('#noteStack .ncard');
      var c = null;
      for (var i = 0; i < cards.length; i++) { if (want !== '1' && cards[i].dataset.id === want) c = cards[i]; }
      if (!c) c = cards[0];
      if (c) c.click();
    }, 1200);
  }
})();
