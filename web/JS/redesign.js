/* Hameshi editor chrome: a real header for the note (back, title, saved, category,
   save menu) and a tool strip where the everyday tools stand alone and the rest
   live in named categories. Everything acts on the app's own buttons, so the
   editor's existing handlers keep working. */
(function () {
  const write = document.getElementById('writePage');
  const wtools = document.getElementById('wtools');
  if (!write || !wtools) return;
  const $ = s => document.querySelector(s);
  const row = wtools.querySelector('.wtools__row');
  const isEn = () => document.documentElement.lang === 'en' || document.documentElement.dir === 'ltr';
  const L = (ar, en) => (isEn() ? en : ar);

  /* ---------------- 1. the bar: header row + tool row ---------------- */
  const head = document.createElement('div');
  head.className = 'edhead';
  const bar = document.createElement('div');
  bar.className = 'edbar';
  wtools.classList.add('edbar');
  write.insertBefore(wtools, write.firstChild);

  /* back / title / saved / category come out of the old writing bar */
  const back = document.getElementById('writeBack');
  const title = document.getElementById('noteTitle');
  const saved = document.getElementById('saveState');
  const cat = document.getElementById('catBtn');
  if (back) head.appendChild(back);
  if (title) head.appendChild(title);
  const tail = document.createElement('div');
  tail.className = 'edhead__tail';
  if (saved) tail.appendChild(saved);
  if (cat) tail.appendChild(cat);
  /* an untagged note shows a bare icon: give the button a word to say */
  const catName = cat && cat.querySelector('.wbar__catname');
  function labelCat() {
    if (!catName) return;
    if (!catName.textContent.trim()) catName.textContent = L('تصنيف', 'Category');
  }
  labelCat();
  if (catName) new MutationObserver(labelCat).observe(catName, { childList: true, characterData: true, subtree: true });

  /* ---------------- 2. the save menu ---------------- */
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'edsave';
  saveBtn.id = 'saveMenuBtn';
  saveBtn.setAttribute('aria-haspopup', 'true');
  saveBtn.setAttribute('aria-expanded', 'false');
  saveBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5.4 4.6h9.2L19 9v10.4H5.4z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 4.8v4.2h6V4.8M8.6 19v-5.2h6.8V19" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg><span>' + L('حفظ', 'Save') + '</span><svg class="edsave__caret" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const saveMenu = document.createElement('div');
  saveMenu.className = 'edsavemenu';
  saveMenu.id = 'edSaveMenu';
  saveMenu.hidden = true;
  saveMenu.innerHTML =
    '<button type="button" class="edsavemenu__item" data-save="keep">' +
      '<span class="edsavemenu__ic"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5.6 12.4 4.2 4.2 8.6-9" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      '<span class="edsavemenu__txt"><b>' + L('حفظ', 'Save') + '</b><small>' + L('بتتحفظ في هامشي على حسابك، وتفضل على الصفحة', 'Saved in Hameshi on your account, and stays on the page') + '</small></span>' +
    '</button>' +
    '<button type="button" class="edsavemenu__item" data-save="as">' +
      '<span class="edsavemenu__ic"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4.6v9.4M8.4 10.6 12 14.2l3.6-3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.2 16.4v1.9a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2v-1.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>' +
      '<span class="edsavemenu__txt"><b>' + L('حفظ على الجهاز…', 'Save to my device…') + '</b><small>' + L('صورة، PDF، وورد، أو الملف الأصلي — وتختاري مكان الحفظ', 'Image, PDF, Word or the original file — and pick where it goes') + '</small></span>' +
    '</button>' +
    '<a class="edsavemenu__foot" href="/api/export/">' + L('نسخة احتياطية من كل الملاحظات', 'A backup of all your notes') + '</a>';

  tail.appendChild(saveBtn);
  head.appendChild(tail);
  wtools.insertBefore(head, wtools.firstChild);
  wtools.appendChild(saveMenu);

  function openSaveMenu(on) {
    saveMenu.hidden = !on;
    saveBtn.setAttribute('aria-expanded', String(!!on));
    saveBtn.classList.toggle('is-on', !!on);
  }
  saveBtn.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    openSaveMenu(saveMenu.hidden);
  });
  saveMenu.addEventListener('click', e => {
    const item = e.target.closest('[data-save]');
    if (!item) return;
    openSaveMenu(false);
    if (item.dataset.save === 'keep') {
      const st = document.getElementById('saveState');
      if (st) st.click();
    } else {
      const as = document.getElementById('saveAs');
      if (as) as.click();
    }
  });

  /* ---------------- 3. the tool row ---------------- */
  const everyday = [];       /* the tools that never hide in a category */
  const hist = row.querySelectorAll('[data-hist]');
  hist.forEach(b => everyday.push(b));

  const sep = () => {
    const s = document.createElement('span');
    s.className = 'edsep';
    s.setAttribute('aria-hidden', 'true');
    return s;
  };

  const boldBtn = row.querySelector('.wtool[data-cmd="bold"]');
  const italicBtn = row.querySelector('.wtool[data-cmd="italic"]');
  const imageBtn = row.querySelector('.wtool[data-cmd="image"]');
  const penBtn = row.querySelector('.wtool--sketch');
  const moreBtn = row.querySelector('.wtool--more');

  /* underline and strike: an A with a line under it / through it */
  function letterBtn(cmd, label, svg) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wtool';
    b.dataset.cmd = cmd;
    b.dataset.tip = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = svg;
    return b;
  }
  const underSvg = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<text x="12" y="14.6" text-anchor="middle" font-size="12.4" font-weight="700" font-family="Georgia,serif" fill="currentColor">A</text>' +
    '<path d="M5.6 19.4h12.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const strikeSvg = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<text x="12" y="16.2" text-anchor="middle" font-size="12.4" font-weight="700" font-family="Georgia,serif" fill="currentColor">A</text>' +
    '<path d="M4.8 12h14.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const underBtn = letterBtn('underline', L('خط تحت', 'Underline'), underSvg);
  const strikeBtn = letterBtn('strike', L('يتوسطه خط', 'Strikethrough'), strikeSvg);

  /* colours: the petal button, always on the bar */
  const colourBtn = document.createElement('button');
  colourBtn.type = 'button';
  colourBtn.className = 'wtool wtool--colour';
  colourBtn.id = 'edColourBtn';
  colourBtn.dataset.tip = L('لون النص', 'Text colour');
  colourBtn.setAttribute('aria-label', L('لون النص', 'Text colour'));
  colourBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<text x="12" y="13.4" text-anchor="middle" font-size="11.6" font-weight="700" font-family="Georgia,serif" fill="currentColor">A</text>' +
    '<path d="M5.4 18.6h13.2" stroke="#A63E5A" stroke-width="3.2" stroke-linecap="round"/></svg>';

  /* table, cloned from the insert group so it behaves exactly the same */
  const tableChip = wtools.querySelector('.chip[data-cmd="table"]');
  let tableBtn = null;
  if (tableChip) {
    tableBtn = document.createElement('button');
    tableBtn.type = 'button';
    tableBtn.className = 'wtool';
    tableBtn.dataset.cmd = 'table';
    tableBtn.dataset.tip = L('جدول', 'Table');
    tableBtn.setAttribute('aria-label', L('جدول', 'Table'));
    tableBtn.innerHTML = tableChip.querySelector('.chip__ic').outerHTML;
  }

  /* ---------------- 4. categories ---------------- */
  const morePop = document.getElementById('morePop');
  const fontPop = document.getElementById('fontPop');
  const inkPop = document.getElementById('inkPop');
  /* the markup nests the pen panel inside the font panel (an unclosed div), so hiding the
     font panel hid the pen panel with it. Panels are fixed overlays: they belong to the bar. */
  if (inkPop && inkPop.parentElement !== wtools) wtools.appendChild(inkPop);
  if (fontPop && fontPop.parentElement !== wtools) wtools.appendChild(fontPop);
  const take = cmd => wtools.querySelector('.chip[data-cmd="' + cmd + '"]');
  const move = (parent, el) => { if (el) parent.appendChild(el); return el; };

  function makePanel(id, titleAr, titleEn) {
    const p = document.createElement('div');
    p.className = 'edpanel';
    p.id = id;
    p.hidden = true;
    p.innerHTML = '<p class="edpanel__title">' + L(titleAr, titleEn) + '</p><div class="edpanel__grid"></div>';
    wtools.appendChild(p);
    return p;
  }
  function catBtn(label, key) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wtool edcat';
    b.dataset.cat = key;
    b.dataset.tip = label;
    b.innerHTML = '<span>' + label + '</span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return b;
  }

  const styleCat = catBtn(L('تنسيق النص', 'Text style'), 'style');
  styleCat.dataset.pop = 'font';           /* the app's own font/size panel */
  const listsCat = catBtn(L('قوائم', 'Lists'), 'lists');
  const insertCat = catBtn(L('إدراج', 'Insert'), 'insert');

  /* text style: highlight and alignment join the font and size panel */
  if (fontPop) {
    fontPop.classList.add('edpanel');
    /* the list repeats some faces: one row per font, or she cannot tell them apart */
    const seenFont = new Set();
    fontPop.querySelectorAll('.fontrow').forEach(r => {
      const key = (r.dataset.font || '').toLowerCase().replace(/\s+/g, '');
      if (seenFont.has(key)) { r.remove(); return; }
      seenFont.add(key);
    });
    const grid = document.createElement('div');
    grid.className = 'edpanel__grid';
    ['highlight', 'align-start', 'align-center', 'align-end'].forEach(cmd => move(grid, take(cmd)));
    fontPop.appendChild(grid);
  }

  const listsPanel = makePanel('edPanelLists', 'قوائم', 'Lists');
  ['ul', 'ol', 'chk'].forEach(cmd => move(listsPanel.querySelector('.edpanel__grid'), take(cmd)));

  const insertPanel = makePanel('edPanelInsert', 'إدراج', 'Insert');
  {
    const g = insertPanel.querySelector('.edpanel__grid');
    ['image', 'pdf', 'table', 'code', 'note', 'progress'].forEach(cmd => move(g, take(cmd)));
    const sub = document.createElement('p');
    sub.className = 'edpanel__title edpanel__title--sub';
    sub.textContent = L('أشكال', 'Shapes');
    g.parentNode.insertBefore(sub, null);
    const g2 = document.createElement('div');
    g2.className = 'edpanel__grid';
    ['rect', 'circle', 'arrow', 'line'].forEach(cmd => move(g2, take(cmd)));
    insertPanel.appendChild(g2);
  }

  const drawPanel = null;
  {
    /* one way into drawing: the pen on the bar, with the eraser beside it */
  }

  /* the old "···" popup is empty now */
  const anyColour = document.getElementById('anyColor');
  if (morePop) { morePop.hidden = true; morePop.remove(); }
  if (moreBtn) moreBtn.remove();

  /* ---------------- 5. put the row together ---------------- */
  row.innerHTML = '';
  row.className = 'wtools__row edrow';
  everyday.forEach(b => row.appendChild(b));
  row.appendChild(sep());
  if (boldBtn) row.appendChild(boldBtn);
  if (italicBtn) row.appendChild(italicBtn);
  row.appendChild(underBtn);
  row.appendChild(strikeBtn);
  row.appendChild(colourBtn);
  row.appendChild(sep());
  if (imageBtn) row.appendChild(imageBtn);
  if (tableBtn) row.appendChild(tableBtn);
  if (penBtn) row.appendChild(penBtn);
  /* the eraser sits next to the pen: drawing has one way in, not two */
  const eraserChip = take('eraser');
  if (eraserChip) { eraserChip.classList.add('edrow__chip'); row.appendChild(eraserChip); }
  row.appendChild(sep());
  row.appendChild(styleCat);
  row.appendChild(listsCat);
  row.appendChild(insertCat);

  /* ---------------- 6. the colour sheet ---------------- */
  const PALETTES = [
    { id: 'rose', name: L('حبر الورد', 'Rose ink'), colours: ['#1D1A16', '#A63E5A', '#7B2D44', '#A4502E', '#5F7142', '#33566B'] },
    { id: 'wood', name: L('أقلام خشب', 'Pencil wood'), colours: ['#23201C', '#BE3A2B', '#C1651F', '#A98518', '#37714A', '#2C6B85'] },
    { id: 'faded', name: L('حبر باهت', 'Faded ink'), colours: ['#2A241C', '#6E6A64', '#8A6A4E', '#7E9470', '#6C8CA0', '#BE8A92'] },
  ];
  let palId = 'rose';
  try { palId = localStorage.getItem('hameshi.palette') || 'rose'; } catch (e) {}
  if (!PALETTES.some(p => p.id === palId)) palId = 'rose';

  const colourSheet = document.createElement('div');
  colourSheet.className = 'edpanel edcolour';
  colourSheet.id = 'edColourSheet';
  colourSheet.hidden = true;
  colourSheet.innerHTML =
    '<p class="edpanel__title">' + L('لون النص', 'Text colour') + '</p>' +
    '<div class="palrow" id="edPalRow"></div>' +
    '<div class="petal" id="edPetal"></div>' +
    '<div class="edcolour__any" id="edAnyColour"></div>';
  wtools.appendChild(colourSheet);

  const palRow = colourSheet.querySelector('#edPalRow');
  const petal = colourSheet.querySelector('#edPetal');
  const anySlot = colourSheet.querySelector('#edAnyColour');
  if (anyColour) anySlot.appendChild(anyColour);

  function paintPalettes() {
    palRow.innerHTML = PALETTES.map(p =>
      '<button type="button" class="palbtn' + (p.id === palId ? ' is-on' : '') + '" data-pal="' + p.id + '">' + p.name + '</button>').join('');
    const pal = PALETTES.find(p => p.id === palId) || PALETTES[0];
    petal.innerHTML = pal.colours.map((c, i) =>
      '<button type="button" class="swatch" data-color="' + c + '" style="--sw:' + c + ';--a:' + (i * 60) + 'deg" aria-label="' + c + '"></button>').join('');
  }
  paintPalettes();
  palRow.addEventListener('click', e => {
    const b = e.target.closest('[data-pal]');
    if (!b) return;
    palId = b.dataset.pal;
    try { localStorage.setItem('hameshi.palette', palId); } catch (err) {}
    paintPalettes();
  });
  petal.addEventListener('click', () => { /* the app's own .swatch handler paints the text */ });

  /* a colour is applied, then the sheet gets out of the way and the text stops looking
     selected, so she can see the colour she just picked */
  function donePicking() {
    setTimeout(function () {
      closePanels();
      try { const s = window.getSelection(); if (s && s.rangeCount) s.removeAllRanges(); } catch (err) {}
    }, 70);
  }
  colourSheet.addEventListener('click', e => { if (e.target.closest('.swatch')) donePicking(); });
  const anyInput = colourSheet.querySelector('#colorInput');
  if (anyInput) anyInput.addEventListener('change', donePicking);

  /* ---------------- 7. panels: open, place, close ---------------- */
  const panels = {
    lists: listsPanel,
    insert: insertPanel,
    colour: colourSheet,
  };
  const catOf = { lists: listsCat, insert: insertCat, colour: colourBtn };
  let openKey = null;

  function place(el, anchor) {
    if (!el || !anchor) return;
    const r = anchor.getBoundingClientRect();
    el.style.visibility = 'hidden';
    el.hidden = false;
    const w = el.offsetWidth, h = el.offsetHeight;
    const pad = 8;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(pad, Math.min(window.innerWidth - w - pad, left));
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - pad) top = Math.max(pad, r.top - h - 8);
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.visibility = '';
  }

  function closePanels() {
    Object.keys(panels).forEach(k => { panels[k].hidden = true; });
    if (fontPop) fontPop.hidden = true;
    if (inkPop) inkPop.hidden = true;
    Object.keys(catOf).forEach(k => catOf[k].classList.remove('is-on'));
    styleCat.classList.remove('is-on');
    openKey = null;
  }
  function openPanel(key) {
    if (openKey === key) { closePanels(); return; }
    closePanels();
    openKey = key;
    const el = panels[key];
    if (!el) return;
    place(el, catOf[key]);
    catOf[key].classList.add('is-on');
  }

  row.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    const key = b.dataset.cat;
    if (key === 'style') { /* the app opens #fontPop itself */ openKey = 'style'; }
    else openPanel(key);
  });
  colourBtn.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    openPanel('colour');
  });

  /* the app's own panels (font, ink) are placed the same way */
  function watchPop(el, anchorGetter) {
    if (!el) return;
    new MutationObserver(() => {
      if (!el.hidden) {
        el.classList.add('edpanel');
        place(el, anchorGetter());
        if (el.id === 'fontPop') styleCat.classList.add('is-on');
      } else {
        styleCat.classList.remove('is-on');
      }
    }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
  }
  watchPop(fontPop, () => styleCat);
  watchPop(inkPop, () => penBtn);

  document.addEventListener('click', e => {
    if (wtools.contains(e.target)) return;
    /* while the pen is out, the page is the drawing surface: a stroke must not close its panel */
    if (document.body.classList.contains('is-inkpanel')) return;
    closePanels();
    openSaveMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const sheet = document.getElementById('saveSheet');
    const mine = openKey || (fontPop && !fontPop.hidden) || (inkPop && !inkPop.hidden) || !saveMenu.hidden ||
                 (sheet && !sheet.hidden);
    if (!mine) return;
    /* Escape closes what is open here; it must not walk her out of the note */
    e.stopPropagation();
    e.preventDefault();
    closePanels();
    openSaveMenu(false);
    if (sheet && !sheet.hidden) {
      const x = sheet.querySelector('[data-close]');
      if (x) x.click();
    }
  }, true);
  window.addEventListener('resize', () => {
    if (openKey && panels[openKey] && !panels[openKey].hidden) place(panels[openKey], catOf[openKey]);
  });

  /* ---------------- 8. tooltips ---------------- */
  const tip = document.createElement('div');
  tip.className = 'htip';
  document.body.appendChild(tip);
  wtools.querySelectorAll('.wtool, .edcat, .chip').forEach(b => {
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

  /* ---------------- 9. small dev hooks (screenshots) ---------------- */
  const qs = new URLSearchParams(location.search);
  if (qs.get('devopen')) {
    setTimeout(function () {
      const want = qs.get('devopen');
      const cards = document.querySelectorAll('#noteStack .ncard');
      let c = null;
      for (let i = 0; i < cards.length; i++) { if (want !== '1' && cards[i].dataset.id === want) c = cards[i]; }
      if (!c) c = cards[0];
      if (c) c.click();
    }, 1200);
  }
  if (qs.get('devpanel')) {
    setTimeout(function () {
      const b = row.querySelector('[data-cat="' + qs.get('devpanel') + '"]');
      if (b) b.click();
    }, 2600);
  }
})();
