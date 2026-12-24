/* ---------------- the slider: her notes beside the note, dashboard style ----------------
   She asked for the notes page to become a slider beside the note: widen or narrow it
   while working, remembers the width, collapsing gives the writing the whole screen,
   and on the phone it stays out of the way until she opens it. */
(function () {
  const bar = document.querySelector('.wbar');
  if (!bar || !window.HameshiBoot) return;

  const KEY_W = 'hameshi.sidew';
  const KEY_OPEN = 'hameshi.sideopen';
  const MINW = 200, MAXFRAC = 0.46;
  const wide = () => window.innerWidth >= 900;
  const root = document.documentElement;

  let savedW = 0;
  try { savedW = parseInt(localStorage.getItem(KEY_W) || '', 10) || 0; } catch (e) {}
  if (!savedW || savedW < MINW) savedW = 292;

  function setW(px, save) {
    const max = Math.round(window.innerWidth * MAXFRAC);
    const w = Math.max(MINW, Math.min(max, Math.round(px)));
    root.style.setProperty('--sidew', w + 'px');
    if (save) { try { localStorage.setItem(KEY_W, String(w)); } catch (e) {} }
    return w;
  }
  setW(savedW, false);

  /* the button that opens and closes it, first thing in the writing bar */
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sidebtn';
  btn.id = 'sideBtn';
  btn.setAttribute('aria-label', 'ملاحظاتي');
  btn.setAttribute('title', 'ملاحظاتي');
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.6" y="4.4" width="16.8" height="15.2" rx="2.4" stroke="currentColor" stroke-width="1.7"/><path d="M9.6 4.6v14.8" stroke="currentColor" stroke-width="1.7"/></svg>';
  bar.insertBefore(btn, bar.firstChild);

  const panel = document.createElement('aside');
  panel.className = 'sidepanel';
  panel.id = 'sidePanel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'ملاحظاتي');
  panel.innerHTML =
    '<div class="sidepanel__top">' +
      '<b>ملاحظاتي</b>' +
      '<span class="sidepanel__acts">' +
        '<button type="button" class="sidepanel__add" id="sideAdd" aria-label="نوتة جديدة" title="نوتة جديدة">+</button>' +
        '<button type="button" class="sidepanel__fold" id="sideFold" aria-label="اقفل الشريط" title="اقفل الشريط">' +
          '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.5 6.5 9 12l5.5 5.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</span>' +
    '</div>' +
    '<div class="sidepanel__list" id="sideList"></div>' +
    '<span class="sidepanel__grip" id="sideGrip" aria-hidden="true"></span>';
  document.body.appendChild(panel);

  const veil = document.createElement('div');
  veil.className = 'sideveil';
  veil.hidden = true;
  document.body.appendChild(veil);

  let lastSig = '';
  function sigOf(list) { return list.map(n => (n.id || '') + '|' + (n.title || '')).join('~'); }
  function render() {
    const list = panel.querySelector('#sideList');
    const notes = (window.HameshiBoot.notes ? window.HameshiBoot.notes() : []) || [];
    lastSig = sigOf(notes);
    const curTitle = ((document.querySelector('#noteTitle') || {}).value || '').trim();
    list.textContent = '';
    notes.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).forEach(n => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sidepanel__item';
      b.dataset.id = n.id;
      const title = (n.title || '').trim() || 'نوتة من غير عنوان';
      const prev = (n.preview || n.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const t = document.createElement('span'); t.className = 'sidepanel__t'; t.textContent = title;
      const p = document.createElement('span'); p.className = 'sidepanel__p'; p.textContent = prev.slice(0, 70) || 'فاضية';
      b.appendChild(t); b.appendChild(p);
      if (curTitle && title === curTitle) b.classList.add('is-on');
      list.appendChild(b);
    });
    if (!notes.length) {
      const p = document.createElement('p');
      p.className = 'sidepanel__empty';
      p.textContent = 'لسه مفيش نوتات. دوس + وابدأ.';
      list.appendChild(p);
    }
  }

  function open(save) {
    render();
    panel.hidden = false;
    if (wide()) {
      document.body.classList.add('is-side');
      veil.hidden = true;
      setW(parseInt(getComputedStyle(root).getPropertyValue('--sidew'), 10) || savedW, false);
    } else {
      veil.hidden = false;
      document.body.classList.add('is-side-mobile');
    }
    if (save !== false) { try { localStorage.setItem(KEY_OPEN, '1'); } catch (e) {} }
    if (typeof mark === 'function') mark();
  }
  function close(save) {
    panel.hidden = true;
    veil.hidden = true;
    document.body.classList.remove('is-side', 'is-side-mobile');
    if (save !== false) { try { localStorage.setItem(KEY_OPEN, '0'); } catch (e) {} }
    if (typeof mark === 'function') mark();
  }
  const isOpen = () => !panel.hidden;

  btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (isOpen()) close(); else open(); });
  veil.addEventListener('click', () => close());
  panel.querySelector('#sideFold').addEventListener('click', () => close());
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen() && wide()) { e.stopPropagation(); close(); }
  }, true);

  /* dragging the edge: wider to read more of a title, narrower to write */
  const grip = panel.querySelector('#sideGrip');
  let drag = null;
  grip.addEventListener('pointerdown', e => {
    if (!wide()) return;
    e.preventDefault();
    const rtl = getComputedStyle(panel).direction === 'rtl';
    drag = { x: e.clientX, w: panel.getBoundingClientRect().width, rtl };
    grip.setPointerCapture(e.pointerId);
    document.body.classList.add('is-sideresize');
  });
  grip.addEventListener('pointermove', e => {
    if (!drag) return;
    const d = drag.rtl ? (drag.x - e.clientX) : (e.clientX - drag.x);
    setW(drag.w + d, false);
  });
  function endDrag() {
    if (!drag) return;
    drag = null;
    document.body.classList.remove('is-sideresize');
    setW(parseInt(getComputedStyle(root).getPropertyValue('--sidew'), 10) || savedW, true);
  }
  grip.addEventListener('pointerup', endDrag);
  grip.addEventListener('pointercancel', endDrag);
  /* a double click on the edge puts it back to the width she started with */
  grip.addEventListener('dblclick', () => setW(292, true));

  /* phone: a swipe in from the side opens it, a swipe back closes it */
  let tx = 0, ty = 0, tracking = false;
  document.addEventListener('touchstart', e => {
    if (wide() || e.touches.length !== 1) { tracking = false; return; }
    const t = e.touches[0];
    const rtl = getComputedStyle(document.body).direction === 'rtl';
    const fromEdge = rtl ? (window.innerWidth - t.clientX < 26) : (t.clientX < 26);
    tracking = (fromEdge && !isOpen()) || (isOpen() && panel.contains(e.target));
    tx = t.clientX; ty = t.clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - tx, dy = t.clientY - ty;
    if (Math.abs(dx) < 45 || Math.abs(dy) > Math.abs(dx)) return;
    const rtl = getComputedStyle(document.body).direction === 'rtl';
    const outward = rtl ? dx : -dx;
    if (!isOpen() && outward > 0) open();
    else if (isOpen() && outward < 0) close();
  }, { passive: true });

  panel.addEventListener('click', e => {
    if (e.target.closest('#sideAdd')) {
      const wasMobile = !wide();
      if (wasMobile) close();
      if (window.HameshiBoot.fresh) window.HameshiBoot.fresh();
      else { const nb = document.querySelector('.card[data-action="new-note"]'); if (nb) nb.click(); }
      return;
    }
    const item = e.target.closest('.sidepanel__item');
    if (!item) return;
    const id = item.dataset.id;
    if (!wide()) close();
    if (window.HameshiBoot.open) { window.HameshiBoot.open(id); return; }
    const card = document.querySelector('.ncard[data-id="' + id + '"]');
    if (card) card.click();
  });

  /* on the laptop the notes card opens the slider instead of the old full page,
     so the notes live in one place: beside the writing */
  document.addEventListener('click', e => {
    if (!wide()) return;
    const card = e.target.closest && e.target.closest('.card[data-action="notes"]');
    if (!card) return;
    e.preventDefault();
    e.stopPropagation();
    if (isOpen()) { render(); } else { open(); }
  }, true);
  window.HameshiSide = { open: () => open(), close: () => close(), toggle: () => (isOpen() ? close() : open()) };

  window.addEventListener('resize', () => {
    if (!wide()) { document.body.classList.remove('is-side'); if (isOpen()) veil.hidden = false; }
    else { document.body.classList.remove('is-side-mobile'); if (isOpen()) { veil.hidden = true; document.body.classList.add('is-side'); } setW(parseInt(getComputedStyle(root).getPropertyValue('--sidew'), 10) || savedW, false); }
  });

  /* a small tab brings it back when it is folded away on the laptop */
  const fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'sidefab';
  fab.id = 'sideFab';
  fab.setAttribute('aria-label', 'ملاحظاتي');
  fab.setAttribute('title', 'ملاحظاتي');
  fab.innerHTML = btn.innerHTML;
  fab.hidden = true;
  document.body.appendChild(fab);
  fab.addEventListener('click', () => open());

  function mark() {
    if (btn) btn.setAttribute('aria-expanded', isOpen() ? 'true' : 'false');
    fab.hidden = isOpen() || !wide();
  }

  const writePage = document.querySelector('#writePage');
  let remembered = '1';
  try { remembered = localStorage.getItem(KEY_OPEN) || '1'; } catch (e) {}

  /* on the laptop it is part of the layout and stays where she left it;
     on the phone it belongs to the note and gets out of the way when she leaves it */
  if (wide() && remembered !== '0') open(false);
  if (writePage && window.MutationObserver) {
    new MutationObserver(() => {
      if (writePage.hidden && !wide() && isOpen()) close(false);
      else if (!writePage.hidden && isOpen()) render();
    }).observe(writePage, { attributes: true, attributeFilter: ['hidden'] });
  }
  mark();

  /* the notes arrive from the account after the page loads: keep the list honest */
  setInterval(() => {
    if (!isOpen()) return;
    const notes = (window.HameshiBoot.notes ? window.HameshiBoot.notes() : []) || [];
    if (sigOf(notes) !== lastSig) render();
  }, 2500);
})();
