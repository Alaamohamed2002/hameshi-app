/* =========================================================
   هامشي — prototype interactions
   ========================================================= */
(function () {
  'use strict';

  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const root = document.documentElement;
  const body = document.body;

  const LANG_KEY = 'hameshi.lang';
  const THEME_KEY = 'hameshi.theme';

  let lang = 'ar';
  let picked = null;
  let notesReady = false;

  const t = (ar, en) => (lang === 'en' ? en : ar);

  /* ---------------- theme ---------------- */
  function setTheme(name, save) {
    root.setAttribute('data-theme', name);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', name === 'light' ? '#F6EEDF' : '#131110');
    if (window.HameshiScene) window.HameshiScene.setTheme(name);
    const sw = $('#swTheme');
    if (sw) sw.setAttribute('aria-checked', String(name === 'dark'));
    if (save) { try { localStorage.setItem(THEME_KEY, name); } catch (e) {} }
  }

  let storedTheme = null;
  try { storedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
  if (storedTheme === 'light' || storedTheme === 'dark') {
    setTheme(storedTheme, false);
  } else {
    setTheme('dark', false);
  }

  $('#themeBtn').addEventListener('click', () => {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
  });
  $('#swTheme').addEventListener('click', () => {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
  });

  /* ---------------- language ---------------- */
  function syncSegs() {
    $$('.seg').forEach(seg => {
      const on = $('.seg__opt.is-on', seg);
      const pill = $('.seg__pill', seg);
      if (!on || !pill) return;
      pill.style.left = on.offsetLeft + 'px';
      pill.style.width = on.offsetWidth + 'px';
    });
  }

  function setLang(next, save) {
    lang = next === 'en' ? 'en' : 'ar';
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');

    $$('[data-ar][data-en]').forEach(el => {
      el.textContent = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-ar');
    });

    $$('[data-ph-ar]').forEach(el => {
      const ph = lang === 'en' ? el.getAttribute('data-ph-en') : el.getAttribute('data-ph-ar');
      el.setAttribute('placeholder', ph);
      // contenteditable blocks draw their hint with CSS (content:attr(data-ph)), not a placeholder attribute
      if (el.hasAttribute('data-ph')) el.setAttribute('data-ph', ph);
    });

    $$('.seg').forEach(seg => {
      $$('.seg__opt', seg).forEach(o => o.classList.toggle('is-on', o.dataset.lang === lang));
    });

    if (save) {
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
      try { document.cookie = 'hameshi_lang=' + lang + ';path=/;max-age=31536000;samesite=lax'; } catch (e) {}
    }

    if (typeof renderPBlock === 'function') $$('.pblock').forEach(renderPBlock);

    requestAnimationFrame(syncSegs);
    setTimeout(syncSegs, 60);
    refreshHint();
    if (notesReady) renderNotes();
  }

  $$('.seg__opt').forEach(o => o.addEventListener('click', () => setLang(o.dataset.lang, true)));

  let storedLang = null;
  try { storedLang = localStorage.getItem(LANG_KEY); } catch (e) {}
  setLang(storedLang === 'en' ? 'en' : 'ar', false);

  /* ---------------- settings popover ---------------- */
  const settingsBtn = $('#settingsBtn');
  const panel = $('#settingsPanel');

  function closePanel() {
    panel.hidden = true;
    settingsBtn.setAttribute('aria-expanded', 'false');
  }
  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open;
    settingsBtn.setAttribute('aria-expanded', String(open));
    if (open) syncSegs();
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !settingsBtn.contains(e.target)) closePanel();
  });

  /* ---------------- reduced motion switch ---------------- */
  const swMotion = $('#swMotion');
  const prefReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionOff = prefReduce;
  function applyMotion() {
    root.setAttribute('data-motion', motionOff ? 'off' : 'on');
    swMotion.setAttribute('aria-checked', String(motionOff));
    if (window.HameshiScene) window.HameshiScene.setFrozen(motionOff);
  }
  swMotion.addEventListener('click', () => { motionOff = !motionOff; applyMotion(); });
  applyMotion();

  /* ---------------- toast ---------------- */
  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(msg) {
    $('span', toastEl).textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }

  /* ---------------- card tilt ---------------- */
  const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;

  $$('.card').forEach(card => {
    const inner = $('.card__inner', card);

    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      inner.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      inner.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (!fine || motionOff) return;
      const rx = (0.5 - py) * 7;
      const ry = (px - 0.5) * 7;
      inner.style.transform =
        'perspective(900px) translateY(-5px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
    });

    card.addEventListener('pointerleave', () => {
      inner.style.transform = '';
    });

    card.addEventListener('click', () => onCard(card.dataset.action));
  });

  function onCard(action) {
    /* a note started from the home shortcut belongs to the notes list: that is where
       the editor's back button (and the phone's) takes her afterwards */
    if (action === 'new-note') { returnView = 'notes'; openSheet(styleSheet); return; }
    if (action === 'sketch') { returnView = 'notes'; openWrite('cream', null, { sketch: true }); return; }
    if (action === 'templates') { showView('templates'); return; }
    if (action === 'notes')     { showView('notes'); return; }
    toast(t('لسه مش جاهز — بس الفكرة متسجّلة.', 'Not ready yet — the idea is logged.'));
  }

  /* ---------------- sheets ---------------- */
  const styleSheet = $('#styleSheet');
  const loginSheet = $('#loginSheet');
  let lastFocus = null;

  function openSheet(sheet, opts) {
    if (!sheet) return;
    if (sheetStack.indexOf(sheet) === -1) sheetStack.push(sheet);
    lastFocus = document.activeElement;
    sheet.hidden = false;
    void sheet.offsetWidth;
    sheet.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    const focusable = $('.xbtn, button:not(:disabled), input', sheet);
    if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 80);
    /* the open sheet is one history entry of its own, so the phone's back closes it */
    if (!(opts && opts.quiet)) pushScreen(screenState());
  }

  /* opts.quiet: closed by the history itself, so no entry to walk back
     opts.then :  what to do once the entry has been popped (navigating away) */
  function closeSheet(sheet, opts) {
    if (!sheet) return;
    const i = sheetStack.indexOf(sheet);
    if (i > -1) sheetStack.splice(i, 1);
    sheet.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(() => { sheet.hidden = true; }, 420);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    if (opts && opts.quiet) return;
    if (opts && typeof opts.then === 'function') afterSheet = opts.then;
    if (appDepth > 0) history.back();
  }

  $$('[data-close]').forEach(el => {
    el.addEventListener('click', () => {
      const sheet = el.closest('.sheet');
      if (sheet) closeSheet(sheet);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (body.classList.contains('is-writing')) { closeWrite(); return; }
    if (!panel.hidden) { closePanel(); return; }
    if (sheetStack.length) { closeSheet(sheetStack[sheetStack.length - 1]); return; }
    $$('.sheet').forEach(s => { if (!s.hidden) closeSheet(s, { quiet: true }); });
  });

  $$('.navlink[href="#"], .brand').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      if (currentScreen() === 'home') return;
      backTo({ screen: 'home' });
    });
  });

  $('#loginBtn').addEventListener('click', () => {
    if (window.HameshiSync && window.HameshiSync.enabled) { location.href = '/accounts/logout/'; return; }
    location.href = '/accounts/login/';
  });
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    toast(t('ده بروتو للتصميم، مافيهوش حسابات لسه.', 'Design prototype — no accounts yet.'));
  });

  /* ---------------- views: home / papers page ---------------- */
  const homeView = $('#homeView');
  const papersPage = $('#papersPage');
  const notesPage = $('#notesPage');

  /* ---------------- phone back button: history that stays inside the app ----------------
     Android's back button used to leave the site and lose her place. Every screen change
     now adds one history entry, and back walks the app's own screens before the browser
     is ever allowed to leave: editor → notes list → home. Forward still works, because
     each entry carries everything needed to draw that screen again. */
  let appDepth = 0;      /* entries we pushed above the one she arrived on */
  let navEcho = null;    /* a screen an in-app back already drew: its popstate is a no-op */
  let writeFrom = 'notes';   /* the screen the editor was opened from */
  const sheetStack = []; /* sheets open right now, oldest first: each owns a history entry */
  let afterSheet = null; /* the step to run once a closed sheet's entry has been popped */

  function currentScreen() {
    if (!writePage.hidden) return 'write';
    if (!notesPage.hidden) return 'notes';
    if (!papersPage.hidden) return 'papers';
    const tp = document.getElementById('templatesPage');
    if (tp && !tp.hidden) return 'templates';
    return 'home';
  }

  function screenState() {
    if (currentScreen() === 'write') {
      return { screen: 'write', id: currentId || null, from: writeFrom, style: notePaper.dataset.style || 'cream' };
    }
    return { screen: currentScreen() };
  }

  function stateKey(s) { return s ? (s.screen + (s.id ? ':' + s.id : '')) : ''; }

  function pushScreen(state) {
    appDepth += 1;
    try {
      history.pushState({ hameshi: state, d: appDepth, sheets: sheetStack.map(s => s.id) },
        '', location.pathname + location.search);
    } catch (e) {}
  }

  /* the sheets a history entry carries: back closes what it did not have open,
     forward reopens what it did */
  function syncSheets(want) {
    const ids = want || [];
    while (sheetStack.length && ids.indexOf(sheetStack[sheetStack.length - 1].id) === -1) {
      closeSheet(sheetStack[sheetStack.length - 1], { quiet: true });
    }
    ids.forEach(id => {
      if (sheetStack.some(s => s.id === id)) return;
      const el = document.getElementById(id);
      if (el) openSheet(el, { quiet: true });
    });
  }

  /* draw a screen without touching history: used by popstate and by the in-app back links */
  function renderScreen(state) {
    const st = state || { screen: 'home' };
    if (st.screen === 'write') { resumeWrite(st); return; }
    const wasWriting = !writePage.hidden;
    if (wasWriting) commitWrite();   /* leaving the editor through back still saves it */
    if (!wasWriting && currentScreen() === st.screen) return;   /* already there */
    showView(st.screen, { quiet: true });
  }

  /* an in-app back link: draw where she is going, then let history catch up */
  function backTo(target) {
    const to = target || { screen: 'home' };
    renderScreen(to);
    if (appDepth > 0) {
      navEcho = stateKey(to);
      history.back();
      /* if the popstate never lands, do not let the echo swallow a later one */
      setTimeout(() => { navEcho = null; }, 900);
    }
  }

  window.addEventListener('popstate', e => {
    const s = e.state;
    appDepth = (s && typeof s.d === 'number') ? s.d : 0;
    const st = (s && s.hameshi) || { screen: 'home' };
    syncSheets(s && s.sheets);
    const next = afterSheet;
    afterSheet = null;
    if (navEcho && navEcho === stateKey(st)) { navEcho = null; }
    else { navEcho = null; renderScreen(st); }
    if (next) next();
  });

  (function initHistory() {
    /* a reload always starts on the home screen, so the entry she lands on says exactly that */
    try { history.replaceState({ hameshi: { screen: 'home' }, d: 0, sheets: [] }, '', location.pathname + location.search); } catch (e) {}
  })();

  function showView(name, opts) {
    const view = (name === 'papers' || name === 'notes' || name === 'templates') ? name : 'home';
    homeView.hidden = view !== 'home';
    papersPage.hidden = view !== 'papers';
    notesPage.hidden = view !== 'notes';
    const tp = document.getElementById('templatesPage');
    if (tp) tp.hidden = view !== 'templates';
    window.scrollTo(0, 0);
    if (view === 'notes') renderNotes();
    if (view === 'templates' && typeof renderTemplates === 'function') renderTemplates();
    const page = view === 'papers' ? papersPage : view === 'notes' ? notesPage : view === 'templates' ? tp : null;
    if (page) {
      const animate = !sessionStorage.getItem('hameshi.list.landed') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      page.classList.toggle('is-static', !animate);
      page.classList.remove('is-in');
      void page.offsetWidth;
      page.classList.add('is-in');
      if (animate) { try { sessionStorage.setItem('hameshi.list.landed', '1'); } catch (e) {} }
    }
    if (!(opts && opts.quiet)) pushScreen({ screen: view });
  }

  $('#allPapers').addEventListener('click', () => {
    closeSheet(styleSheet, { then: () => showView('papers') });
  });

  $('#papersBack').addEventListener('click', () => {
    backTo({ screen: returnView });
    setTimeout(() => openSheet(styleSheet), 120);
  });

  $('#notesBack').addEventListener('click', () => backTo({ screen: 'home' }));
  ['#notesNew', '#emptyNew'].forEach(sel => {
    const btn = $(sel);
    if (btn) btn.addEventListener('click', () => { returnView = 'notes'; openSheet(styleSheet); });
  });

  /* ---------------- note style step ---------------- */
  const papers = $$('.paper');
  const startBtns = [$('#startBtn'), $('#startBtnPage')].filter(Boolean);

  function refreshHint() {
    ['#styleHint', '#styleHintPage'].forEach(sel => {
      const hint = $(sel);
      if (!hint) return;
      if (!picked) {
        hint.textContent = t('لسه مختارتش ورق.', 'No paper picked yet.');
        hint.classList.remove('is-set');
        return;
      }
      const name = $('.paper__name', picked);
      hint.textContent = t('اخترت: ' + name.getAttribute('data-ar'), 'Picked: ' + name.getAttribute('data-en'));
      hint.classList.add('is-set');
    });
  }

  papers.forEach(p => {
    p.addEventListener('click', () => {
      const style = p.dataset.style;
      papers.forEach(o => o.classList.toggle('is-picked', o.dataset.style === style));
      picked = p;
      startBtns.forEach(b => { b.disabled = false; });
      refreshHint();
    });
  });

  function startWriting() {
    if (!picked) return;
    const style = picked.dataset.style || 'cream';
    /* the sheet's history entry is popped first, then the editor opens on top of it */
    if (!styleSheet.hidden) closeSheet(styleSheet, { then: () => openWrite(style) });
    else openWrite(style);
  }

  startBtns.forEach(b => b.addEventListener('click', startWriting));


  const NOTES_KEY = 'hameshi.notes';
  const NOTES_OWNER_KEY = 'hameshi.notes.owner';
  const LEGACY_KEY = 'hameshi.note';

  const PAPER_NAMES = {
    cream: ['ورق كريمي', 'Cream paper'],
    warm:  ['ورق دافئ', 'Warm paper'],
    wide:  ['هامش واسع', 'Wide margin'],
    broad: ['مسطر عريض', 'Broad ruled'],
    dot:   ['ورق منقّط', 'Dot grid'],
    grid:  ['مربّعات', 'Squares'],
    blank: ['ورق سادة', 'Blank paper']
  };
  function paperName(key) {
    const n = PAPER_NAMES[key] || PAPER_NAMES.cream;
    return lang === 'en' ? n[1] : n[0];
  }

  function readNotes() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    if (!list.length) {
      let old = null;
      try { old = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null'); } catch (e) {}
      if (old && (((old.body || '') + (old.title || '')).trim())) {
        list = [{
          id: 'n' + Date.now().toString(36),
          style: old.style || 'cream',
          title: old.title || '',
          body: old.body || '',
          margin: old.margin || '',
          at: Date.now() - 12 * 60000
        }];
        writeNotes(list);
        try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}
      }
    }
    return list;
  }
  function writeNotes(list) {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(list)); } catch (e) {}
  }
  /* the cache belongs to one account: notes never cross between accounts in one browser */
  function readNotesOwner() { try { return localStorage.getItem(NOTES_OWNER_KEY) || ''; } catch (e) { return ''; } }
  function writeNotesOwner(key) { try { localStorage.setItem(NOTES_OWNER_KEY, key || ''); } catch (e) {} }

  let notes = readNotes();
  window.HameshiBoot = {
    notes: () => notes,
    /* the side slider opens a note and starts a new one through the app's own paths */
    open: (id) => openWrite(null, id),
    fresh: () => onCard('new-note'),
    owner: () => readNotesOwner(),
    stamp(key) { writeNotesOwner(key); },
    reset(key) {
      notes = [];
      writeNotes(notes);
      writeNotesOwner(key || '');
      if (typeof renderNotes === 'function') renderNotes();
    },
    replace(note) { const i = notes.findIndex(x => x.id === note.id); if (i > -1) notes[i] = note; },
    /* a note the server says is deleted goes, and does not come back from this browser */
    drop(id) {
      const i = notes.findIndex(x => x.id === id);
      if (i < 0) return false;
      notes.splice(i, 1);
      writeNotes(notes);
      if (typeof renderNotes === 'function') renderNotes();
      return true;
    },
    add(note) { if (note && !notes.some(x => x.id === note.id)) notes.unshift(note); writeNotes(notes); if (typeof renderNotes === 'function') renderNotes(); },
    apply(list) {
      if (!Array.isArray(list)) return;
      notes = list;
      writeNotes(notes);
      if (typeof renderNotes === 'function') renderNotes();
    }
  };
  let currentId = null;
  let returnView = 'home';
  let catFilter = '';
  let searchQ = '';
  const UNCAT = 'من غير تصنيف';

  /* ---------------- writing screen ---------------- */
  const writePage = $('#writePage');
  const notePaper = $('#notePaper');
  const noteTitle = $('#noteTitle');
  const noteText = $('#noteText');
  const marginNote = $('#marginNote');
  const saveState = $('#saveState');
  const saveLabel = $('span', saveState);

  let saveTimer = null;
  let dirty = false;

  /* مفيش نت ≠ حاجة بايظة: النوتة محفوظة على الجهاز، واللي ناقص هو المزامنة بس.
     الشريط بيقولها بالكلام ده بالظبط، ومابيقولش «محفوظ» إلا لما توصل للسيرفر. */
  let netOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);
  const labelOffline = () => t('مفيش نت · نوتتك على الجهاز', 'Offline · on this device');
  const labelLocal = () => t('محفوظ على الجهاز', 'Saved on this device');
  window.HameshiSyncUI = {
    fail(custom) {
      saveState.classList.remove('is-saved');
      saveState.classList.add('is-saving');
      saveLabel.textContent = custom || (netOffline ? labelOffline() : t('مش متزامن · على الجهاز', 'Not synced · on this device'));
    },
    ok() {
      saveState.classList.remove('is-saving');
      saveState.classList.add('is-saved');
      saveLabel.textContent = t('محفوظ', 'Saved');
    },
    offline() {
      netOffline = true;
      saveState.classList.remove('is-saved');
      saveState.classList.add('is-saving');
      saveLabel.textContent = labelOffline();
    },
    online() {
      netOffline = false;
      if (window.HameshiSync && window.HameshiSync.flush) window.HameshiSync.flush();
      saveState.classList.add('is-saved');
      saveState.classList.remove('is-saving');
      saveLabel.textContent = t('محفوظ', 'Saved');
    }
  };
  window.addEventListener('offline', () => window.HameshiSyncUI.offline());
  window.addEventListener('online', () => window.HameshiSyncUI.online());
  if (netOffline) setTimeout(() => window.HameshiSyncUI.offline(), 400);

  function markSaving() {
    dirty = true;
    saveState.classList.remove('is-saved');
    saveState.classList.add('is-saving');
    saveLabel.textContent = t('بيتحفظ…', 'Saving…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      dirty = false;
      saveState.classList.remove('is-saving');
      saveState.classList.add('is-saved');
      saveLabel.textContent = netOffline ? labelLocal() : t('محفوظ', 'Saved');
      commitNote();
    }, 650);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }

  function commitNote() {
    const clean = doc.cloneNode(true);
    clean.querySelectorAll('.tblbar,.shapebar,.rm,.rz').forEach(el => el.remove());
    const data = {
      title: noteTitle.value.trim(),
      body: clean.textContent || '',
      html: clean.innerHTML || '',
      margin: marginNote.value,
      style: notePaper.dataset.style || 'cream',
      ink: inkStrokes.map(s => ({ w: s.w, c: s.c || '', pts: s.pts }))
    };
    if (!data.title && !data.body.trim() && !data.margin.trim() && !data.ink.length) return;
    if (currentId) {
      const n = notes.find(x => x.id === currentId);
      if (n) Object.assign(n, data, { at: Date.now() });
    } else {
      currentId = 'n' + Date.now().toString(36);
      notes.unshift(Object.assign({ id: currentId, at: Date.now() }, data));
    }
    writeNotes(notes);
    /* a brand new note has just been given an id: keep the history entry able to reopen it */
    const hs = history.state;
    if (hs && hs.hameshi && hs.hameshi.screen === 'write') {
      try {
        history.replaceState({ hameshi: Object.assign({}, hs.hameshi, { id: currentId }), d: hs.d },
          '', location.pathname + location.search);
      } catch (e) {}
    }
    const rec = notes.find(x => x.id === currentId);
    if (rec && window.HameshiSync && window.HameshiSync.enabled) window.HameshiSync.save(rec);
  }

  function openWrite(style, id, opts) {
    const note = id ? notes.find(n => n.id === id) : null;
    /* where she came from decides what the editor's back button lands on */
    if (!(opts && opts.keepFrom)) writeFrom = currentScreen();
    currentId = note ? note.id : null;
    const key = (note && note.style) || style || 'cream';
    notePaper.className = 'paper__page wnote pp-' + key;
    notePaper.dataset.style = key;
    noteTitle.value = note ? (note.title || '') : '';
    doc.innerHTML = note ? (note.html || (note.body ? escapeHtml(note.body) : '')) : '';
    if (typeof codeLangAll === 'function') codeLangAll();
    inkLoad(note);
    if (typeof attachTableBar === 'function') doc.querySelectorAll('.tableblock').forEach(w => attachTableBar(w));
    if (typeof renderPBlock === 'function') doc.querySelectorAll('.pblock').forEach(renderPBlock);
    try { fixLineBoxes(); } catch (e) {}
    undoStack.length = 0; redoStack.length = 0;
    undoStack.push(snapNow());
    lastSnap = snapKey(undoStack[0]);
    if (typeof fitAll === 'function') { fitAll(); setTimeout(() => { fitAll(); snapAll(); if (typeof tblFades === 'function') tblFades(); }, 400); }
    if (typeof updateHist === 'function') updateHist();
    if (typeof paintCatBtn === 'function') paintCatBtn();
    marginNote.value = note ? (note.margin || '') : '';
    homeView.hidden = true;
    papersPage.hidden = true;
    notesPage.hidden = true;
    const tpEl = document.getElementById('templatesPage');
    if (tpEl) tpEl.hidden = true;
    writePage.hidden = false;
    body.classList.add('is-writing');
    saveState.classList.remove('is-saving');
    saveState.classList.add('is-saved');
    saveLabel.textContent = t('محفوظ', 'Saved');
    window.scrollTo(0, 0);
    /* a sketch note opens ready to draw, pen panel up (after this click's outside-tap close runs) */
    if (opts && opts.sketch) { inkToggle('pen'); setTimeout(openInkPop, 0); }
    else setTimeout(() => { noteText.focus({ preventScroll: true }); }, 260);
    if (!(opts && opts.quiet)) {
      /* the editor always backs onto a list screen, never straight out to home */
      const back = editorBackTarget(writeFrom);
      if (back !== writeFrom) pushScreen({ screen: back });
      pushScreen(screenState());
    }
  }

  /* the screen the editor's back button (and the phone's) returns to */
  function editorBackTarget(from) {
    if (from === 'papers' || from === 'templates') return from;
    if (returnView === 'papers' || returnView === 'templates') return returnView;
    return 'notes';
  }

  /* forward navigation into the editor: rebuild the screen from its history entry */
  function resumeWrite(state) {
    if (!writePage.hidden) return;
    writeFrom = state.from || 'notes';
    returnView = writeFrom;
    openWrite(state.style || 'cream', state.id || null, { quiet: true, keepFrom: true });
  }

  /* leave the editor: save, hide it, and keep the write history entry's note id current */
  function commitWrite() {
    if (dirty) { clearTimeout(saveTimer); dirty = false; commitNote(); }
    body.classList.remove('is-writing');
    writePage.hidden = true;
    returnView = 'home';
  }

  function closeWrite() {
    const target = editorBackTarget(writeFrom);
    commitWrite();
    backTo({ screen: target });
  }


  /* ---------------- rich editor: core ---------------- */
  const doc = noteText;
  const wtools = $('#wtools');

  /* A toolbar tap must not move focus. On a phone, anything that focuses the editor again
     reopens the keyboard over the line she is writing, so a control only restores focus
     when the editor already had it: tapping with the keyboard closed leaves it closed. */
  let editorHadFocusAtTap = true;
  function focusEditorIfWanted() {
    if (toolWindowOpen || quietEdit || !editorHadFocusAtTap) return false;
    if (!doc.contains(document.activeElement)) doc.focus({ preventScroll: true });
    return true;
  }
  const undoStack = [], redoStack = [];
  let lastSnap = '', restoring = false, snapTimer = null;

  function snapNow() {
    const ink = (typeof inkStrokes !== 'undefined' && inkStrokes) ? inkStrokes : [];
    return { html: doc.innerHTML, ink: JSON.stringify(ink.map(s => ({ w: s.w, c: s.c || '', pts: s.pts }))) };
  }
  function snapKey(s) {
    /* focus rings, fade state and selection are transient: they must not create history steps */
    const html = s.html
      .replace(/ data-fade="[^"]*"/g, '')
      .replace(/\s+is-active\b/g, '')
      .replace(/\s+is-focus\b/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+>/g, '>');
    return html + '\u0000' + s.ink;
  }

  function pushSnap() {
    if (restoring) return;
    if (typeof snapAll === 'function') { try { snapAll(); } catch (e) {} }
    try {
      if (typeof fitTable === 'function') doc.querySelectorAll('.tableblock').forEach(el => fitTable(el));
      if (typeof fitCallout === 'function') doc.querySelectorAll('.callout').forEach(el => fitCallout(el));
      if (typeof fitPre === 'function') doc.querySelectorAll('pre').forEach(el => fitPre(el));
    } catch (e) {}
    const s = snapNow(), k = snapKey(s);
    if (k === lastSnap) return;
    s.id = currentId;              /* the note this step belongs to */
    lastSnap = k;
    undoStack.push(s);
    if (undoStack.length > 80) undoStack.shift();
    redoStack.length = 0;
    updateHist();
  }
  doc.addEventListener('input', () => { clearTimeout(snapTimer); snapTimer = setTimeout(pushSnap, 240); schedulePaginate(); });
  /* selecting text is not editing: the keyboard stays down while a selection is live.
     Kept deliberately minimal: this only touches the input mode, and it is undone the
     moment the selection collapses. (A heavier version of this, which also forced the
     input mode during typing, made the phone's IME replace the visible line.) */
  /* a new line, a paste and leaving the note are steps of their own: one undo each */
  doc.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === 'Tab') setTimeout(() => { clearTimeout(snapTimer); pushSnap(); }, 0);
  });
  doc.addEventListener('paste', () => setTimeout(() => { clearTimeout(snapTimer); pushSnap(); }, 60));
  doc.addEventListener('blur', () => { clearTimeout(snapTimer); pushSnap(); });

  /* While a toolbar command runs with the editor idle, the note is changed without placing
     a live caret. On a phone a selection inside the editable is what brings the keyboard
     back, so an idle editor only gets a saved range: the next command still lands on it. */
  let quietEdit = false;
  let pendingInsertQuiet = false;   /* an insert started from a closed editor stays quiet until it lands */
  function setLiveSel(r) {
    if (!r) return false;
    if (quietEdit) { savedRange = r.cloneRange ? r.cloneRange() : r; return false; }
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return true;
  }
  /* ---- is the phone's keyboard actually up? ----
     Android Chrome keeps the note as the active element after the keyboard is dismissed
     with the back arrow, so activeElement says "focused" while the keyboard is gone.
     The visual viewport is the honest signal: the IME shrinks it. */
  let vvTall = 0;   /* the tallest viewport seen with no keyboard: the baseline to compare against */
  function noteViewport() {
    const vv = window.visualViewport;
    if (vv && vv.height > vvTall) vvTall = vv.height;
    if (window.innerHeight > vvTall) vvTall = window.innerHeight;
  }
  function keyboardIsUp() {
    const vv = window.visualViewport;
    if (!vv) return doc.contains(document.activeElement);
    return (vvTall - vv.height) > 120;
  }
  noteViewport();
  window.addEventListener('resize', noteViewport);
  window.addEventListener('orientationchange', noteViewport);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', noteViewport);
    window.visualViewport.addEventListener('scroll', noteViewport);
  }

  /* ---- the toolbar window: while a control works, the note cannot take focus ----
     Nothing in this app calls focus() on the note during a command, and the keyboard
     still came back on a real phone. So the note is taken out of the focus order for
     the moment the command needs, and any focus that lands on it is thrown away. */
  let toolWindowOpen = false;
  let toolWindowTimer = null;

  function onEditorFocusIn(e) {
    try { e.preventDefault(); } catch (err) {}
    const a = document.activeElement;
    if (a && a !== body && doc.contains(a) && a.blur) a.blur();
    else if (doc.blur) doc.blur();
  }

  function openToolWindow(ms) {
    toolWindowOpen = true;
    clearTimeout(toolWindowTimer);
    /* let go of the IME before anything else: a still-active editable is what brings
       the keyboard back on the next tap, even though it was dismissed */
    if (doc.contains(document.activeElement)) doc.blur();
    doc.setAttribute('contenteditable', 'false');
    doc.setAttribute('inputmode', 'none');
    doc.addEventListener('focusin', onEditorFocusIn, true);
    toolWindowTimer = setTimeout(closeToolWindow, ms || 400);
  }

  function closeToolWindow() {
    if (!toolWindowOpen) return;
    toolWindowOpen = false;
    clearTimeout(toolWindowTimer);
    doc.removeEventListener('focusin', onEditorFocusIn, true);
    /* sketch mode keeps the note non-editable on purpose */
    doc.setAttribute('contenteditable', inkTool ? 'false' : 'true');
    doc.removeAttribute('inputmode');
    try {
      const s = getSelection();
      if (s && s.rangeCount && s.anchorNode && doc.contains(s.anchorNode)) s.removeAllRanges();
    } catch (e) {}
    if (doc.contains(document.activeElement)) doc.blur();
  }

  /* an idle editor gets no selection at all: a caret inside the editable is what
     brings the phone's keyboard back, even when nothing called focus() */
  function dropLiveCaret() {
    if (!quietEdit) return;
    const s = getSelection();
    if (s && s.rangeCount && s.anchorNode && doc.contains(s.anchorNode)) s.removeAllRanges();
  }

  function caretEnd() {
    const r = document.createRange(); r.selectNodeContents(doc); r.collapse(false);
    setLiveSel(r);
  }
  function applySnap(s) {
    restoring = true;
    clearTimeout(snapTimer); clearTimeout(snapT);
    doc.innerHTML = s.html;
    try {
      const ink = JSON.parse(s.ink || '[]');
      if (typeof inkStrokes !== 'undefined') {
        inkStrokes = ink.map(x => ({ w: x.w || 4, c: x.c || '', pts: (x.pts || []).map(q => [q[0], q[1]]) }));
        if (typeof inkRender === 'function') inkRender();
      }
    } catch (e) {}
    restoring = false;
    if (typeof fitAll === 'function') fitAll();
    if (typeof snapAll === 'function') snapAll();
    caretEnd();
    if (typeof tblFades === 'function') tblFades();
    if (typeof markSaving === 'function') markSaving();
    lastSnap = snapKey(snapNow());
    updateHist();
  }
  function undo() {
    clearTimeout(snapTimer); pushSnap();
    if (undoStack.length < 2) { toast(t('مفيش حاجة أترجع عنها.', 'Nothing to undo.')); updateHist(); return; }
    redoStack.push(undoStack.pop());
    const target = undoStack[undoStack.length - 1];
    /* undo never leaves this note: a step from another note, or a blank one, is not hers to undo */
    if (target && target.id !== undefined && target.id !== currentId) {
      undoStack.length = 0; redoStack.length = 0;
      toast(t('مفيش حاجة أترجع عنها.', 'Nothing to undo.')); updateHist(); return;
    }
    applySnap(target);
  }
  function redo() {
    if (!redoStack.length) { toast(t('مفيش حاجة أتقدّم ليها.', 'Nothing to redo.')); updateHist(); return; }
    const s = redoStack.pop();
    undoStack.push(s);
    applySnap(s);
  }
  function updateHist() {
    const u = document.querySelector('[data-hist="undo"]'), r = document.querySelector('[data-hist="redo"]');
    if (u) u.disabled = undoStack.length < 2;
    if (r) r.disabled = redoStack.length < 1;
  }
  document.addEventListener('keydown', e => {
    if (!body.classList.contains('is-writing')) return;
    if (!(e.metaKey || e.ctrlKey)) return;
    const k = (e.key || '').toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
  });

  function currentRange() {
    const s = window.getSelection();
    if (!s || !s.rangeCount) return null;
    const r = s.getRangeAt(0);
    return doc.contains(r.commonAncestorContainer) ? r : null;
  }
  /* the range a toolbar tap should act on: the live selection, or the one kept
     when the popover opened, in case tapping the control dropped it (phones do) */
  function activeRange() {
    const r = currentRange();
    if (r && !r.collapsed) return r;
    if (savedRange && !savedRange.collapsed && doc.contains(savedRange.commonAncestorContainer)) return savedRange;
    /* line-level work (lists, alignment, size) only needs a caret, and the tap that opens
       a panel takes the live selection with it on a phone: fall back to the saved caret
       instead of doing nothing */
    if (r) return r;
    return (savedRange && doc.contains(savedRange.commonAncestorContainer)) ? savedRange : null;
  }
  function anchorEl() {
    const r = activeRange();
    if (!r) return null;
    const n = r.startContainer;
    /* a selection that starts at the very beginning of a line can sit on the editor
       itself: the block is the child at that offset, not the editor */
    if (n === doc) return doc.childNodes[Math.min(r.startOffset, doc.childNodes.length - 1)] || null;
    return n.nodeType === 1 ? n : n.parentElement;
  }
  function wrapSel(styles) {
    const r = activeRange();
    if (!r || r.collapsed) {
      toast(t('حدّد كلام في النوتة الأول.', 'Select some text in the note first.'));
      return false;
    }
    pushSnap();
    const span = document.createElement('span');
    Object.assign(span.style, styles);
    span.appendChild(r.extractContents());
    r.insertNode(span);
    const nr = document.createRange(); nr.selectNodeContents(span);
    setLiveSel(nr);
    pushSnap();
    doc.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  function styleBlock(styles) {
    const el = anchorEl();
    if (!el) return false;
    let b = el;
    while (b && b !== doc && !/^(DIV|P|H1|H2|LI|BLOCKQUOTE|PRE)$/.test(b.tagName)) b = b.parentElement;
    if (!b || b === doc) {
      // Browsers begin a contenteditable with unwrapped text nodes.
      pushSnap();
      const line = document.createElement('div');
      line.className = 'line';
      let child = el;
      while (child !== doc && child.parentNode !== doc) child = child.parentNode;
      const inline = node => node && (node.nodeType !== 1 || !/^(DIV|P|H1|H2|UL|OL|BLOCKQUOTE|PRE|HR)$/.test(node.tagName));
      let first = child === doc ? doc.firstChild : child;
      while (first && inline(first.previousSibling)) first = first.previousSibling;
      doc.insertBefore(line, first);
      while (inline(line.nextSibling)) line.appendChild(line.nextSibling);
      if (!line.firstChild) line.appendChild(document.createElement('br'));
      b = line;
    }
    pushSnap();
    Object.assign(b.style, styles);
    pushSnap();
    doc.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  /* ---------------- rich editor: commands ---------------- */
  function computedOf(prop) {
    const el = anchorEl();
    return el ? getComputedStyle(el)[prop] : '';
  }
  function runCmd(name, arg) {
    const cur = anchorEl();
    if (cur && cur.closest && cur.closest('pre.code') && /^(bold|italic|underline|strike|highlight|size-up|size-down|align-)/.test(name)) return false;
    switch (name) {
      case 'bold':
        return wrapSel({ fontWeight: parseInt(computedOf('fontWeight'), 10) >= 600 ? '400' : '700' });
      case 'italic':
        return wrapSel({ fontStyle: computedOf('fontStyle') === 'italic' ? 'normal' : 'italic' });
      case 'underline':
        return wrapSel({ textDecoration: /underline/.test(computedOf('textDecorationLine')) ? 'none' : 'underline' });
      case 'strike':
        return wrapSel({ textDecoration: /line-through/.test(computedOf('textDecorationLine')) ? 'none' : 'line-through' });
      case 'highlight': {
        const on = /rgba?\(196/.test(computedOf('backgroundColor'));
        return wrapSel({ backgroundColor: on ? 'transparent' : 'rgba(196,113,42,.22)' });
      }
      case 'size-up':
      case 'size-down': {
        const base = parseFloat(computedOf('fontSize')) || 16;
        const step = base >= 24 ? 4 : 2;
        const next = Math.min(100, Math.max(10, Math.round(base + (name === 'size-up' ? step : -step))));
        return wrapSel({ fontSize: next + 'px' });
      }
      case 'ul': case 'ol': case 'chk': return toggleList(name);
      case 'image':
      case 'pdf': {
        rememberRange();
        /* where she was when she tapped: the picker can swallow the caret, and the
           picture still has to land at that line, not at the top of the note */
        pendingAnchor = lastCaretBlock || topBlock();
        pendingInsertQuiet = !keyboardIsUp();
        /* the picker can take a while: the lock stays until the file is in */
        if (pendingInsertQuiet) openToolWindow(60000);
        (name === 'image' ? imgInput : pdfInput).click();
        return true;
      }
      case 'code': insertCode(); return true;
      case 'rect': case 'circle': case 'arrow': case 'line': return insertShape(name);
      case 'pen': case 'eraser': return inkToggle(name);
      case 'sketch': return inkToggle('pen');
      case 'note': return insertCallout();
      case 'table': return openTableSheet();
      case 'progress': return openProgressSheet(null);
      case 'align-start': return styleBlock({ textAlign: 'start' });
      case 'align-center': return styleBlock({ textAlign: 'center' });
      case 'align-end': return styleBlock({ textAlign: 'end' });
    }
    if (arg && arg.font) return wrapSel({ fontFamily: arg.font });
    if (arg && arg.color) return wrapSel({ color: arg.color });
    return false;
  }

  /* ---------------- lists: bullets, numbers, checklist ---------------- */
  const LIST_RE = /^(UL|OL)$/;
  const BLOCK_RE = /^(DIV|P|H1|H2|UL|OL|BLOCKQUOTE|PRE|HR)$/;
  const isInline = n => n && (n.nodeType !== 1 || !BLOCK_RE.test(n.tagName));
  function topBlock() {
    const r = activeRange();
    if (!r) return null;
    let n = r.startContainer;
    if (n === doc) n = doc.childNodes[Math.min(r.startOffset, doc.childNodes.length - 1)] || null;
    if (!n) return null;
    while (n && n.parentNode !== doc) n = n.parentNode;
    if (!n) return null;
    if (n.nodeType === 1 && BLOCK_RE.test(n.tagName)) return n;
    const line = document.createElement('div');
    line.className = 'line';
    let first = n;
    while (isInline(first.previousSibling)) first = first.previousSibling;
    doc.insertBefore(line, first);
    while (isInline(line.nextSibling)) line.appendChild(line.nextSibling);
    if (!line.firstChild) line.appendChild(document.createElement('br'));
    return line;
  }
  function makeLi(type, html, on) {
    const li = document.createElement('li');
    if (type === 'chk') {
      li.dataset.on = on ? '1' : '0';
      li.dataset.tint = '1';
      const box = document.createElement('span');
      box.className = 'box';
      box.contentEditable = 'false';
      li.appendChild(box);
    }
    const txt = document.createElement('span');
    txt.className = 'li-t';
    txt.innerHTML = html || '<br>';
    li.appendChild(txt);
    return li;
  }
  function liHtml(li) {
    const t = li.querySelector(':scope > .li-t');
    return t ? t.innerHTML : li.innerHTML;
  }
  function listType(l) { return l.tagName === 'OL' ? 'ol' : (l.classList.contains('chk') ? 'chk' : 'ul'); }
  function newList(type) {
    const l = document.createElement(type === 'ol' ? 'ol' : 'ul');
    if (type === 'chk') l.className = 'chk';
    return l;
  }
  function placeCaret(node, atEnd) {
    const r = document.createRange();
    r.selectNodeContents(node);
    r.collapse(!atEnd);
    setLiveSel(r);
  }
  function toggleList(type) {
    focusEditorIfWanted();
    const b = topBlock();
    if (!b) return false;
    pushSnap();
    let focusEl = null;
    if (LIST_RE.test(b.tagName)) {
      const cur = listType(b);
      if (cur === type) {
        const frag = document.createDocumentFragment();
        [...b.children].forEach(li => { const d = document.createElement('div'); d.className = 'line'; d.innerHTML = liHtml(li) || '<br>'; frag.appendChild(d); focusEl = d; });
        b.replaceWith(frag);
      } else {
        const nl = newList(type);
        [...b.children].forEach(li => nl.appendChild(makeLi(type, liHtml(li), li.dataset.on === '1')));
        b.replaceWith(nl); focusEl = nl.lastElementChild;
      }
    } else if (/^(DIV|P)$/.test(b.tagName)) {
      const html = (b.textContent.trim() || b.querySelector('img')) ? b.innerHTML : '';
      const li = makeLi(type, html, false);
      const prev = b.previousElementSibling;
      if (prev && LIST_RE.test(prev.tagName) && listType(prev) === type) { prev.appendChild(li); b.remove(); }
      else { const nl = newList(type); nl.appendChild(li); b.replaceWith(nl); }
      focusEl = li;
    } else return false;
    if (focusEl) placeCaret(focusEl.querySelector('.li-t') || focusEl, true);
    pushSnap();
    doc.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  function liOfCaret() {
    const r = currentRange(); if (!r) return null;
    let n = r.startContainer; n = n.nodeType === 1 ? n : n.parentElement;
    return n && n.closest ? n.closest('li') : null;
  }
  doc.addEventListener('keydown', e => {
    const li = liOfCaret();
    if (!li || !doc.contains(li)) return;
    const list = li.parentElement, type = listType(list);
    const t = li.querySelector(':scope > .li-t') || li;
    const empty = !t.textContent.trim() && !t.querySelector('img');
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      pushSnap();
      if (empty) {
        const d = document.createElement('div'); d.className = 'line'; d.innerHTML = '<br>';
        const after = li.nextElementSibling;
        if (after) {
          const rest = newList(type);
          while (li.nextElementSibling) rest.appendChild(li.nextElementSibling);
          list.after(d); d.after(rest);
        } else list.after(d);
        li.remove();
        if (!list.children.length) list.remove();
        placeCaret(d, false);
      } else {
        const r = currentRange();
        const rg = document.createRange();
        rg.setStart(r.endContainer, r.endOffset); rg.setEnd(t, t.childNodes.length);
        const frag = rg.extractContents();
        const tmp = document.createElement('div'); tmp.appendChild(frag);
        const blank = !tmp.textContent.trim() && !tmp.querySelector('img');
        const nli = makeLi(type, blank ? '' : tmp.innerHTML, false);
        li.after(nli);
        if (!t.firstChild) t.innerHTML = '<br>';
        placeCaret(nli.querySelector('.li-t') || nli, false);
      }
      pushSnap();
      doc.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (e.key === 'Backspace' && empty) {
      e.preventDefault();
      pushSnap();
      const d = document.createElement('div'); d.className = 'line'; d.innerHTML = '<br>';
      const after = li.nextElementSibling;
      if (after) { const rest = newList(type); while (li.nextElementSibling) rest.appendChild(li.nextElementSibling); list.after(d); d.after(rest); }
      else list.after(d);
      li.remove(); if (!list.children.length) list.remove();
      placeCaret(d, false);
      pushSnap();
      doc.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  doc.addEventListener('click', e => {
    const box = e.target.closest && e.target.closest('.box');
    if (!box || !doc.contains(box)) return;
    const li = box.closest('li');
    pushSnap();
    li.dataset.on = li.dataset.on === '1' ? '0' : '1';
    pushSnap();
    doc.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ---------------- blocks: image, PDF card, code ---------------- */
  let savedRange = null;
  /* the line a file picker was opened from: the OS picker takes the caret with it */
  let pendingAnchor = null;
  /* the block her caret was last in: a toolbar tap can take the selection with it */
  let lastCaretBlock = null;
  function blockOfRange(r) {
    if (!r) return null;
    let n = r.startContainer;
    if (n === doc) n = doc.childNodes[Math.min(r.startOffset, doc.childNodes.length - 1)] || null;
    while (n && n.parentNode !== doc) n = n.parentNode;
    return (n && n.nodeType === 1) ? n : null;
  }
  const noteCaretBlock = () => { const b = blockOfRange(currentRange()); if (b && doc.contains(b)) lastCaretBlock = b; };
  doc.addEventListener('pointerup', noteCaretBlock);
  doc.addEventListener('keyup', noteCaretBlock);
  document.addEventListener('selectionchange', noteCaretBlock);
  /* keep the range the command should act on: a tap that dropped the live selection
     must not also throw away the one we already saved */
  const rememberRange = () => { const r = currentRange(); if (r) savedRange = r.cloneRange(); };
  const restoreRange = () => { focusEditorIfWanted(); if (savedRange) setLiveSel(savedRange); };
  const LH = () => parseFloat(getComputedStyle(doc).getPropertyValue('--lh')) || 30;
  function fit(blk) {
    const img = blk.querySelector('img');
    if (!img || !img.naturalWidth) return;
    const maxW = blk.clientWidth || doc.clientWidth;
    let w = parseFloat(img.style.width) || img.naturalWidth;
    if (maxW > 0) w = Math.min(w, maxW);
    const h = w * img.naturalHeight / img.naturalWidth;
    const lh = LH();
    blk.style.height = Math.max(lh * 2, Math.ceil((h + 8) / lh) * lh) + 'px';
  }
  function fitPre(pre) {
    pre.style.minHeight = '';
    const lh = LH();
    pre.style.minHeight = Math.ceil(pre.offsetHeight / lh) * lh + 'px';
  }
  function fitAll() {
    doc.querySelectorAll('pre.code').forEach(fitPre);
    doc.querySelectorAll('.shapeblock').forEach(fitShape);
    doc.querySelectorAll('.callout').forEach(fitCallout);
    doc.querySelectorAll('.imgblock').forEach(blk => {
      const img = blk.querySelector('img');
      if (!img) return;
      if (img.naturalWidth) fit(blk); else img.addEventListener('load', () => fit(blk), { once: true });
    });
    schedulePaginate();
  }

  /* ---------------- pages: a new sheet when the writing fills one ----------------
     The note stays a single editable flow (splitting it into several editables would
     be the easy way to lose her words). A block that would cross the bottom of the
     sheet is pushed onto the next one, and the desk shows the gap between sheets. */
  let pgTimer = null;
  function pageHeight() {
    const stage = document.querySelector('.write__stage');
    if (!stage) return 0;
    return Math.max(320, stage.clientHeight - 20);
  }
  function paginate() {
    if (!doc || writePage.hidden) return;
    /* one continuous page: no breaks, no fixed height. The sheet is exactly as tall as
       the writing, and the desk scrolls. */
    doc.querySelectorAll('.pg-start').forEach(el => el.classList.remove('pg-start'));
    const tall = Math.ceil(doc.getBoundingClientRect().height) + 36;
    if (tall > 0) notePaper.style.minHeight = tall + 'px';
  }
  const schedulePaginate = () => { clearTimeout(pgTimer); pgTimer = setTimeout(paginate, 140); };
  window.addEventListener('resize', () => { if (!$('#writePage').hidden) fitAll(); });
  function emptyLine() { const d = document.createElement('div'); d.className = 'line'; d.innerHTML = '<br>'; return d; }
  let pushT = null;
  function schedulePush() { clearTimeout(pushT); pushT = setTimeout(() => { pushT = null; pushSnap(); }, 240); }
  function changed() { schedulePush(); doc.dispatchEvent(new Event('input', { bubbles: true })); }
  function insertBlock(el, focusCode, anchor) {
    /* a block inserted from a closed editor must not put a caret (or a keyboard) back */
    const wasQuiet = quietEdit;
    if (pendingInsertQuiet) quietEdit = true;
    restoreRange();
    const held = (anchor && doc.contains(anchor)) ? anchor : null;
    const b = held || (currentRange() ? topBlock() : null);
    pushSnap();
    if (!b) doc.appendChild(el);
    else if (/^(DIV|P)$/.test(b.tagName) && !b.textContent.trim() && !b.querySelector('img,pre')) b.replaceWith(el);
    else b.after(el);
    let nx = el.nextElementSibling;
    if (!nx || !(nx.tagName === 'DIV' && nx.classList.contains('line'))) { nx = emptyLine(); el.after(nx); }
    if (focusCode) placeCaret(el.querySelector('code'), true); else placeCaret(nx, false);
    fitAll();
    changed();
    if (pendingInsertQuiet) { pendingInsertQuiet = false; dropLiveCaret(); closeToolWindow(); }
    quietEdit = wasQuiet;
  }
  const imgInput = $('#imgInput'), pdfInput = $('#pdfInput');
  function readFile(file, asUrl) {
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
  }
  function makeImgBlock(src) {
    const blk = document.createElement('div');
    blk.className = 'imgblock';
    blk.contentEditable = 'false';
    blk.innerHTML = '<span class="imgwrap"><img alt=""><span class="rz" title="resize"></span><span class="rm" title="remove">×</span></span>';
    blk.querySelector('img').src = src;
    return blk;
  }
  if (imgInput) imgInput.addEventListener('change', async () => {
    const f = imgInput.files[0]; imgInput.value = '';
    if (!f) return;
    try {
      const url = await readFile(f);
      const im = new Image();
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; });
      const max = 1100, k = Math.min(1, max / Math.max(im.width, im.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      let out = cv.toDataURL('image/webp', .85);
      if (!out.startsWith('data:image/webp')) out = cv.toDataURL('image/jpeg', .85);
      const blk = makeImgBlock(out);
      const first = Math.min(doc.clientWidth, 260);
      blk.querySelector('img').style.width = first + 'px';
      const at = pendingAnchor; pendingAnchor = null;
      insertBlock(blk, false, at);
    } catch (err) { toast(t('الصورة دي مش راضية تتفتح.', 'That image would not open.')); }
  });
  doc.addEventListener('pointerdown', e => {
    const rz = e.target.closest && e.target.closest('.rz');
    if (!rz) return;
    e.preventDefault();
    const blk = rz.closest('.imgblock');
    if (!blk) return;
    const img = blk.querySelector('img');
    const rtl = getComputedStyle(doc).direction === 'rtl';
    const max = blk.clientWidth;
    pushSnap();
    rz.setPointerCapture(e.pointerId);
    const move = ev => {
      const r = img.getBoundingClientRect();
      let w = rtl ? r.right - ev.clientX : ev.clientX - r.left;
      w = Math.max(90, Math.min(max, w));
      img.style.width = Math.round(w) + 'px';
      fit(blk);
    };
    const up = () => { rz.removeEventListener('pointermove', move); rz.removeEventListener('pointerup', up); rz.removeEventListener('pointercancel', up); changed(); };
    rz.addEventListener('pointermove', move); rz.addEventListener('pointerup', up); rz.addEventListener('pointercancel', up);
  });
  const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  function makePdfCard(id, name, size) {
    const c = document.createElement('div');
    c.className = 'pdfcard'; c.contentEditable = 'false'; c.dataset.pdf = id;
    c.innerHTML = '<span class="pdfcard__ic">PDF</span><span class="pdfcard__meta"><b></b><small></small></span><span class="pdfcard__open"></span><span class="rm" title="remove">×</span>';
    c.querySelector('b').textContent = name;
    c.querySelector('small').textContent = fmtSize(size);
    c.querySelector('.pdfcard__open').textContent = t('فتح', 'Open');
    return c;
  }
  if (pdfInput) pdfInput.addEventListener('change', async () => {
    const f = pdfInput.files[0]; pdfInput.value = '';
    if (!f) return;
    if (f.size > 3 * 1048576) { toast(t('الملف أكبر من ٣ ميجا في النسخة التجريبية.', 'Over 3 MB is too big for this prototype.')); return; }
    try {
      const url = await readFile(f);
      const id = 'p' + Date.now().toString(36);
      try { localStorage.setItem('hameshi.pdf.' + id, url); }
      catch (e) { toast(t('مفيش مساحة كفاية للملف ده.', 'Not enough storage for this file.')); return; }
      const at = pendingAnchor; pendingAnchor = null;
      insertBlock(makePdfCard(id, f.name, f.size), false, at);
    } catch (err) { toast(t('الملف مش راضي يتفتح.', 'That file would not open.')); }
  });
  function openPdf(id) {
    const url = localStorage.getItem('hameshi.pdf.' + id);
    if (!url) { toast(t('الملف ده مش موجود على الجهاز ده.', 'This file is not on this device.')); return; }
    const bin = atob(url.split(',')[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    window.open(URL.createObjectURL(new Blob([arr], { type: 'application/pdf' })), '_blank');
  }
  doc.addEventListener('click', e => {
    const rm = e.target.closest && e.target.closest('.rm');
    if (rm) {
      const blk = rm.closest('.imgblock,.pdfcard,.shapeblock,.callout');
      if (blk) { pushSnap(); blk.remove(); changed(); }
      return;
    }
    const card = e.target.closest && e.target.closest('.pdfcard');
    if (card) openPdf(card.dataset.pdf);
  });
  /* code block */
  /* language-aware highlighting — all rules live here, no CDN, works offline */
  const HL_STR = '"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`';
  const HL_NUM = '\\b\\d+(?:\\.\\d+)?\\b';
  const HL_FN  = '\\b[A-Za-z_$][\\w$]*(?=\\()';
  const HL_BR  = '[()\\[\\]{}]';
  const HL_C   = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
  const HL_KW = {
    Python:     { com:'#[^\\n]*', kw:'def|class|lambda|None|True|False|self|print|len|range|int|str|float|list|dict|set|tuple|import|from|as|global|nonlocal|open', ctl:'if|elif|else|for|while|try|except|finally|with|return|break|continue|pass|raise|yield|assert|async|await|and|or|not|is|in' },
    JavaScript: { com:HL_C, kw:'const|let|var|function|class|new|this|typeof|instanceof|true|false|null|undefined|super|extends|delete|void|of', ctl:'if|else|for|while|do|switch|case|default|break|continue|return|try|catch|finally|throw|import|export|from|async|await|yield' },
    TypeScript: { com:HL_C, kw:'const|let|var|function|class|interface|type|enum|new|this|typeof|as|public|private|protected|readonly|implements|extends|true|false|null|undefined|number|string|boolean|any|void', ctl:'if|else|for|while|switch|case|default|break|continue|return|try|catch|finally|throw|import|export|from|async|await' },
    Java:       { com:HL_C, kw:'public|private|protected|static|final|class|interface|extends|implements|new|this|void|int|String|boolean|double|float|long|char|null|true|false|package|throws', ctl:'if|else|for|while|switch|case|default|break|continue|return|try|catch|finally|throw|import|synchronized|instanceof' },
    C:          { com:HL_C, kw:'int|char|float|double|void|long|short|unsigned|signed|struct|union|enum|const|static|extern|sizeof|NULL|typedef', ctl:'if|else|for|while|switch|case|default|break|continue|return|goto|do' },
    'C#':       { com:HL_C, kw:'public|private|protected|internal|static|readonly|class|interface|struct|new|this|void|int|string|bool|double|var|null|true|false|namespace|using|override|async|await|get|set', ctl:'if|else|for|foreach|while|switch|case|default|break|continue|return|try|catch|finally|throw' },
    Go:         { com:HL_C, kw:'package|func|var|const|type|struct|interface|map|chan|go|defer|nil|true|false|int|string|bool|float64|byte|error|range', ctl:'if|else|for|switch|case|default|break|continue|return|select|fallthrough' },
    Rust:       { com:HL_C, kw:'fn|let|mut|struct|enum|impl|trait|pub|use|mod|match|const|static|Self|self|None|Some|Ok|Err|true|false|i32|u32|f64|String|Vec', ctl:'if|else|for|while|loop|return|break|continue|in|where|async|await|move' },
    PHP:        { com:'\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', kw:'function|class|new|public|private|protected|static|echo|print|true|false|null|array|int|string|bool|namespace|use|extends|implements', ctl:'if|else|elseif|for|foreach|while|switch|case|break|continue|return|try|catch|finally|throw|require|include' },
    Ruby:       { com:'#[^\\n]*', kw:'def|class|module|new|self|nil|true|false|puts|require|attr_accessor|do', ctl:'if|elsif|else|unless|while|until|for|case|when|break|next|return|begin|rescue|ensure|end' },
    Swift:      { com:HL_C, kw:'func|let|var|class|struct|enum|protocol|extension|import|guard|self|nil|true|false|Int|String|Bool|Double|Array|Optional', ctl:'if|else|for|while|switch|case|default|break|continue|return|do|try|catch|throw|in|where' },
    Kotlin:     { com:HL_C, kw:'fun|val|var|class|object|interface|data|sealed|import|package|this|super|null|true|false|Int|String|Boolean|Double|List|Map', ctl:'if|else|when|for|while|do|break|continue|return|try|catch|finally|throw|in|is|as|object' },
    Dart:       { com:HL_C, kw:'void|var|final|const|class|extends|implements|new|this|null|true|false|int|double|String|bool|List|Map|Widget|State|Future|async|await', ctl:'if|else|for|while|do|switch|case|default|break|continue|return|try|catch|finally|throw|in' },
    Bash:       { com:'#[^\\n]*', kw:'sudo|cd|echo|export|source|apt-get|npm|pip|pip3|git|chmod|mkdir|rm|cp|mv|cat|grep|curl|python|python3|node|npm|ls|set', ctl:'if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|return|exit' },
    SQL:        { com:'--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', kw:'SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|ON|GROUP\\s+BY|ORDER\\s+BY|HAVING|LIMIT|OFFSET|INSERT\\s+INTO|VALUES|UPDATE|SET|DELETE\\s+FROM|CREATE\\s+TABLE|ALTER\\s+TABLE|DROP\\s+TABLE|INDEX|AS|AND|OR|NOT|NULL|IS|IN|LIKE|BETWEEN|DISTINCT|COUNT|SUM|AVG|MIN|MAX|ASC|DESC|PRIMARY\\s+KEY|FOREIGN\\s+KEY', ctl:'UNION|ALL|EXISTS|CASE|WHEN|THEN|ELSE|END|BEGIN|COMMIT|ROLLBACK' },
    _default:   { com:'\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/', kw:'const|let|var|function|class|new|def|in|of|async|None|True|False|true|false|null|undefined|self|print|lambda|int|str', ctl:'if|else|elif|for|while|return|import|from|export|await|try|catch|except|with|as|break|continue' }
  };
  const HL_CACHE = {};
  function hlRules(lang) {
    if (HL_CACHE[lang]) return HL_CACHE[lang];
    let rules, flags = 'g';
    if (lang === 'HTML') rules = [['com','<!--[\\s\\S]*?-->'],['tag','<\\/?[A-Za-z][\\w:-]*'],['attr','\\b[A-Za-z_:][\\w:.-]*(?=\\s*=)'],['str',HL_STR],['br','[<>]']];
    else if (lang === 'CSS') rules = [['com','\\/\\*[\\s\\S]*?\\*\\/'],['str',HL_STR],['num','\\b\\d+(?:\\.\\d+)?(?:px|rem|em|%|vh|vw|s|ms|fr)?\\b'],['sel','[.#][\\w-]+'],['attr','\\b[a-z-]+(?=\\s*:)'],['key','@media|@import|@keyframes|@font-face|!important'],['br','[{}()]']];
    else if (lang === 'JSON') rules = [['attr','"[^"\\n]*"(?=\\s*:)'],['str','"[^"\\n]*"'],['num','\\b-?\\d+(?:\\.\\d+)?\\b'],['key','\\btrue\\b|\\bfalse\\b|\\bnull\\b'],['br','[\\[\\]{}]']];
    else {
      const K = HL_KW[lang] || HL_KW._default;
      rules = [['com',K.com],['str',HL_STR],['num',HL_NUM],['ctl',K.ctl],['key',K.kw],['fn',HL_FN],['br',HL_BR]];
      if (lang === 'SQL') flags = 'gi';
    }
    const re = new RegExp(rules.map(r => '(' + r[1] + ')').join('|'), flags);
    return (HL_CACHE[lang] = { re: re, rules: rules });
  }
  function hl(text, lang) {
    const R = hlRules(lang || '');
    let out = '', last = 0, m, depth = 0;
    R.re.lastIndex = 0;
    while ((m = R.re.exec(text))) {
      if (!m[0]) { R.re.lastIndex++; continue; }
      out += escapeHtml(text.slice(last, m.index));
      let cls = 'plain';
      for (let i = 0; i < R.rules.length; i++) { if (m[i + 1] !== undefined) { cls = R.rules[i][0]; break; } }
      if (cls === 'br') {
        const open = /[(\[{]/.test(m[0]);
        if (!open) depth = Math.max(0, depth - 1);
        out += '<span class="tok-br' + (depth % 3) + '">' + escapeHtml(m[0]) + '</span>';
        if (open) depth++;
      } else out += '<span class="tok-' + cls + '">' + escapeHtml(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    return out + escapeHtml(text.slice(last));
  }
  function caretOffset(el) {
    const r = currentRange();
    if (!r || !el.contains(r.startContainer)) return null;
    const pre = document.createRange();
    pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
    return pre.toString().length;
  }
  function setCaretOffset(el, off) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n, pos = 0;
    while ((n = w.nextNode())) {
      if (off <= pos + n.nodeValue.length) { const r = document.createRange(); r.setStart(n, off - pos); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; }
      pos += n.nodeValue.length;
    }
    placeCaret(el, true);
  }

  /* ---------------- code block: guess the language from what is typed ---------------- */
  const LANG_RULES = [
    ['JSON', [/^\s*[\[{][\s\S]*[\]}]\s*$/, /"\s*:\s*("|\d|true|false|null|\[|\{)/]],
    ['HTML', [/<!DOCTYPE|<html[\s>]/i, /<\/(div|span|p|body|head|ul|li|table|section|h[1-6]|a|button|form)>/i, /<\w+[^>]*\s(class|id|href|src|type)=/i]],
    ['CSS', [/(^|\n)\s*[.#][\w-]+[^{}\n]*\{[^}]*\}/, /\b(color|margin|padding|display|font-size|background|border-radius|flex|grid-template)\s*:\s*[^;{}\n]+;/, /@media[^{]*\{|@import\s+url|--[\w-]+\s*:/]],
    ['SQL', [/\b(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE)\b/i, /\b(FROM|WHERE|JOIN|GROUP\s+BY|ORDER\s+BY|VALUES|LIMIT)\b/i]],
    ['TypeScript', [/\b(interface|type)\s+\w+\s*[={]/, /:\s*(string|number|boolean|any|void)\b/, /\b(public|private|readonly)\s+\w+/]],
    ['Python', [/(^|\n)\s*(def|class|import|from|elif|except|finally|with|async\s+def)\s/, /(^|\n)\s*(if|for|while|try)\b[^\n]*:\s*($|\n)/, /print\(|self\.|__init__|f"|f'|range\(|len\(/]],
    ['JavaScript', [/\b(const|let|var)\s+\w+\s*=/, /=>|function\s*\w*\s*\(|console\.log|document\.|window\.|require\(|module\.exports|export\s+(default|const|function)/]],
    ['PHP', [/<\?php/, /\$\w+\s*=|->\w+\(/]],
    ['Bash', [/(^|\n)\s*#!\/(usr\/bin\/env\s+)?(ba)?sh/, /(^|\n)\s*(sudo|apt-get|npm|pip|yarn|git|chmod|export|source|mkdir)\s/, /\$\{?\w+\}?/]],
    ['Java', [/\b(public|private)\s+(static\s+)?(void|class|int|String|boolean)\b/, /System\.out\.println|public\s+static\s+void\s+main/]],
    ['Kotlin', [/\bfun\s+\w+\s*\(/, /\bval\s+\w+\s*[:=]/, /\bimport\s+kotlin/]],
    ['Swift', [/\bfunc\s+\w+\s*\(/, /\bimport\s+(UIKit|SwiftUI|Foundation)\b/, /\b(let|var)\s+\w+\s*:\s*[A-Z]\w+/]],
    ['Dart', [/\bvoid\s+main\s*\(\s*\)/, /\b(Widget|StatelessWidget|StatefulWidget)\b/, /setState\s*\(/]],
    ['Go', [/\bpackage\s+main\b/, /\bfunc\s+\w+\s*\([^)]*\)\s*\w*\s*\{/, /fmt\.(Print|Printf|Println)/]],
    ['C', [/#include\s*<[\w.]+>/, /\bprintf\s*\(|\bint\s+main\s*\(/]],
    ['Ruby', [/(^|\n)\s*def\s+\w+[\s\S]*?(^|\n)\s*end\b/, /\bputs\s|require\s+['"]/]],
    ['C#', [/\busing\s+System\b/, /\bConsole\.(Write|WriteLine)\b/, /\bnamespace\s+\w+/]],
    ['Rust', [/\bfn\s+\w+\s*\(/, /\blet\s+mut\s+\w+/, /println!\s*\(|use\s+std::/]],
    ['Lua', [/\blocal\s+\w+\s*=/, /\bfunction\s+\w+\s*\([^)]*\)[\s\S]*?\bend\b/]]
  ];
  function detectLang(src) {
    const t = String(src || '').replace(/\u200b/g, '').trim();
    if (!t) return '';
    let best = '', bestScore = 0;
    LANG_RULES.forEach(([name, pats]) => {
      let score = 0;
      pats.forEach(re => { if (re.test(t)) score++; });
      if (score > bestScore) { bestScore = score; best = name; }
    });
    return bestScore >= 1 ? best : '';
  }
  function codeLang(block) {
    const code = block && block.tagName === 'CODE' ? block : (block && block.querySelector ? block.querySelector('code') : null);
    if (!code) return;
    const pre = code.closest('pre.code');
    if (!pre) return;
    const name = pre.querySelector('.code__name');
    if (!name) return;
    const label = detectLang(code.textContent) || 'code';
    if (name.textContent !== label) name.textContent = label;
  }
  function codeLangAll(root) {
    (root || doc).querySelectorAll('pre.code').forEach(pre => {
      const code = pre.querySelector('code');
      if (!code) return;
      const text = code.textContent.replace(/\u200b/g, '');
      if (text && !code.querySelector('span')) code.innerHTML = hl(text, detectLang(text));
      codeLang(code);
    });
  }

  function rehighlight(code) {
    const text = code.textContent.replace(/\u200b/g, '');
    const off = caretOffset(code);
    code.innerHTML = hl(text, detectLang(text)) + (text.endsWith('\n') ? '\u200b' : '');
    if (off !== null) setCaretOffset(code, off);
  }
  function insertCode() {
    const pre = document.createElement('pre');
    pre.className = 'code'; pre.contentEditable = 'false';
    pre.innerHTML = '<div class="code__bar"><i></i><i></i><i></i><span class="code__name">code</span></div><code contenteditable="true" spellcheck="false" dir="ltr" data-ph="// write code here"></code>';
    insertBlock(pre, true);
  }
  doc.addEventListener('input', e => {
    const code = e.target.closest && e.target.closest('pre.code code');
    if (code && !e.isComposing) { rehighlight(code); codeLang(code); fitPre(code.closest('pre')); }
  });
  function typeIntoCode(code, text) {
    const r = currentRange();
    if (!r || !code.contains(r.startContainer)) return;
    r.deleteContents();
    const node = document.createTextNode(text);
    r.insertNode(node);
    r.setStartAfter(node); r.collapse(true);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    code.dispatchEvent(new Event('input', { bubbles: true }));
  }
  doc.addEventListener('keydown', e => {
    const code = e.target.closest && e.target.closest('pre.code code');
    if (!code) return;
    if (e.key === 'Enter') { e.preventDefault(); typeIntoCode(code, '\n'); }
    else if (e.key === 'Tab') { e.preventDefault(); typeIntoCode(code, '  '); }
  }, true);
  doc.addEventListener('paste', e => {
    const code = e.target.closest && e.target.closest('pre.code code');
    if (!code) return;
    e.preventDefault();
    typeIntoCode(code, (e.clipboardData || window.clipboardData).getData('text/plain'));
  });

  /* page growth: keep the line being typed clear of the toolbar */
  const stageEl = $('#writePage .write__stage');
  function keepCaretInView() {
    const a = anchorEl();
    if (!a || !stageEl || !doc.contains(a)) return;
    const blk = a.closest('li,div,p,pre,h1,h2,blockquote') || a;
    const r = blk.getBoundingClientRect(), st = stageEl.getBoundingClientRect();
    const pad = LH() * 1.5;
    if (r.bottom > st.bottom - pad) stageEl.scrollTop += r.bottom - (st.bottom - pad);
    else if (r.top < st.top + 8) stageEl.scrollTop -= (st.top + 8) - r.top;
  }
  doc.addEventListener('input', () => requestAnimationFrame(keepCaretInView));
  doc.addEventListener('keyup', e => { if (/^(Arrow|Page|Home|End)/.test(e.key)) keepCaretInView(); });

  /* ---------------- rule-as-unit: tall lines take as many rules as they need ---------------- */
  const SNAP_SEL = ':scope > div:not(.imgblock):not(.pdfcard):not(.callout):not(.shapeblock):not(.tableblock):not(.pblock), :scope > p';
  function wrapLoose() {
    const loose = [...doc.childNodes].some(n => (n.nodeType === 3 && n.nodeValue.trim()) || (n.nodeType === 1 && !BLOCK_RE.test(n.tagName)));
    if (!loose) return;
    const sel = getSelection();
    const keep = sel.rangeCount && doc.contains(sel.anchorNode) ? { an: sel.anchorNode, ao: sel.anchorOffset, fn: sel.focusNode, fo: sel.focusOffset } : null;
    const ref = keep && keep.an === doc ? doc.childNodes[keep.ao] || null : null;
    let n = doc.firstChild;
    while (n) {
      if (isInline(n) && !(n.nodeType === 3 && !n.nodeValue.trim() && !n.nextSibling && !n.previousSibling)) {
        const line = document.createElement('div');
        line.className = 'line';
        doc.insertBefore(line, n);
        while (isInline(line.nextSibling)) line.appendChild(line.nextSibling);
        n = line.nextSibling;
      } else n = n.nextSibling;
    }
    if (keep) {
      if (ref && ref.parentNode) { const r = document.createRange(); r.setStart(ref, 0); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); }
      else if (doc.contains(keep.an) && doc.contains(keep.fn)) sel.setBaseAndExtent(keep.an, keep.ao, keep.fn, keep.fo);
    }
  }
  function snapBlock(el) {
    const lh = LH();
    if (el.style.lineHeight || el.style.paddingTop || el.style.paddingBottom) {
      el.style.lineHeight = ''; el.style.paddingTop = ''; el.style.paddingBottom = '';
    }
    let H = 0;
    el.querySelectorAll('span,b,i,u,s,font,strong,em').forEach(sp => {
      if (sp.classList.contains('box') || sp.closest('pre.code,.rm,.rz')) return;
      if (!sp.textContent.trim()) return;
      H = Math.max(H, parseFloat(getComputedStyle(sp).fontSize) * 1.45);
    });
    const n = Math.max(1, Math.ceil(H / lh));
    if (n === 1) return;
    el.style.lineHeight = (n * lh) + 'px';
    const probe = document.createElement('i');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    const host = el.matches('li') ? (el.querySelector(':scope > .li-t') || el) : el;
    host.insertBefore(probe, host.firstChild);
    const b = probe.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
    probe.remove();
    const base = parseFloat(getComputedStyle(doc).getPropertyValue('--base')) || 20;
    const sh = (((base - b) % lh) + lh) % lh;
    el.style.paddingTop = sh.toFixed(2) + 'px';
    el.style.paddingBottom = ((lh - sh) % lh).toFixed(2) + 'px';
  }
  function snapAll() {
    if (!doc.isConnected || restoring) return;
    wrapLoose();
    doc.querySelectorAll(SNAP_SEL).forEach(snapBlock);
    doc.querySelectorAll('li').forEach(snapBlock);
  }
  let snapT = null;
  const queueSnap = () => { clearTimeout(snapT); snapT = setTimeout(snapAll, 60); };
  doc.addEventListener('input', queueSnap);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { snapAll(); });

  /* ---------------- shapes: rectangle, circle, arrow, line ---------------- */
  const SHAPES = {
    rect: { w: 200, h: 120, both: true },
    circle: { w: 130, h: 130, both: true },
    arrow: { w: 200, h: 30, both: false },
    line: { w: 200, h: 30, both: false }
  };
  /* the y that sits exactly on a ruled line inside a block: rules run every --lh, offset --base */
  function ruleY(h) {
    const base = parseFloat(getComputedStyle(doc).getPropertyValue('--base')) || LH() * 0.66;
    return Math.round(Math.min(Math.max(base, 11), h - 11));
  }
  function shapeMarkup(kind, w, h) {
    const p = 3, y = ruleY(h), arm = 10;
    if (kind === 'rect') return '<rect class="sh" x="' + p + '" y="' + p + '" width="' + (w - 2 * p) + '" height="' + (h - 2 * p) + '" rx="8"/>';
    if (kind === 'circle') return '<ellipse class="sh" cx="' + w / 2 + '" cy="' + h / 2 + '" rx="' + (w / 2 - p) + '" ry="' + (h / 2 - p) + '"/>';
    if (kind === 'line') return '<line class="sh sh-open" x1="' + p + '" y1="' + y + '" x2="' + (w - p) + '" y2="' + y + '"/>';
    return '<path class="sh sh-open" d="M' + (w - p) + ' ' + y + 'H' + p + 'M' + (p + 15) + ' ' + (y - arm) + 'L' + p + ' ' + y + 'L' + (p + 15) + ' ' + (y + arm) + '"/>';
  }
  function drawShape(blk) {
    const wrap = blk.querySelector('.shapewrap'), svg = blk.querySelector('svg');
    const w = Math.round(parseFloat(wrap.style.width)), h = Math.round(parseFloat(wrap.style.height));
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('width', w); svg.setAttribute('height', h);
    svg.innerHTML = shapeMarkup(blk.dataset.kind, w, h);
  }
  function fitShape(blk) {
    const wrap = blk.querySelector('.shapewrap');
    if (!wrap) return;
    const lh = LH();
    blk.style.height = Math.max(lh, Math.ceil(parseFloat(wrap.style.height) / lh) * lh) + 'px';
  }
  function makeShape(kind) {
    const d = SHAPES[kind];
    const blk = document.createElement('div');
    blk.className = 'shapeblock'; blk.contentEditable = 'false'; blk.dataset.kind = kind;
    const maxW = doc.clientWidth || 260;
    const w = Math.min(d.w, maxW);
    blk.innerHTML = '<span class="shapewrap" style="width:' + w + 'px;height:' + d.h + 'px"><svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>' +
      '<span class="shapebar"><span class="rz" title="resize"></span><span class="rm" title="remove">×</span></span></span>';
    drawShape(blk);
    fitShape(blk);
    return blk;
  }
  function insertShape(kind) { rememberRange(); insertBlock(makeShape(kind)); return true; }
  doc.addEventListener('pointerdown', e => {
    const rz = e.target.closest && e.target.closest('.rz');
    const blk = e.target.closest && e.target.closest('.shapeblock');
    if (!blk) return;
    const wrap = blk.querySelector('.shapewrap');
    const rtl = getComputedStyle(doc).direction === 'rtl';
    const kind = blk.dataset.kind;
    if (e.target.closest('.rm')) return;
    if (e.target.closest('.shapebar') && !rz) return;
    e.preventDefault();
    pushSnap();
    if (rz) {
      rz.setPointerCapture(e.pointerId);
      const w0 = parseFloat(wrap.style.width), h0 = parseFloat(wrap.style.height);
      const sx = e.clientX, sy = e.clientY;
      const move = ev => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        const off = parseFloat(wrap.style.marginInlineStart) || 0;
        let w = w0 + (rtl ? -dx : dx);
        w = Math.max(40, Math.min(blk.clientWidth - off, w));
        wrap.style.width = Math.round(w) + 'px';
        if (SHAPES[kind].both) wrap.style.height = Math.round(Math.max(24, Math.min(420, h0 + dy))) + 'px';
        drawShape(blk); fitShape(blk);
      };
      const up = () => { rz.removeEventListener('pointermove', move); rz.removeEventListener('pointerup', up); rz.removeEventListener('pointercancel', up); changed(); };
      rz.addEventListener('pointermove', move); rz.addEventListener('pointerup', up); rz.addEventListener('pointercancel', up);
      return;
    }
    /* move: drag sideways to shift, up or down to reorder between blocks */
    const sx = e.clientX, sy = e.clientY, off0 = parseFloat(wrap.style.marginInlineStart) || 0;
    let moved = false;
    wrap.setPointerCapture(e.pointerId);
    const move = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      blk.style.transform = 'translateY(' + dy + 'px)';
      const dEnd = rtl ? -dx : dx;
      const free = Math.max(0, Math.min(blk.clientWidth - wrap.offsetWidth, blk.clientWidth - 62));
      wrap.style.marginInlineStart = Math.round(Math.max(0, Math.min(free, off0 + dEnd))) + 'px';
    };
    const up = ev => {
      wrap.removeEventListener('pointermove', move); wrap.removeEventListener('pointerup', up); wrap.removeEventListener('pointercancel', up);
      blk.style.transform = '';
      if (!moved) return;
      const y = ev.clientY;
      const sibs = [...doc.children].filter(c => c !== blk);
      let before = null;
      for (const c of sibs) { const r = c.getBoundingClientRect(); if (y < r.top + r.height / 2) { before = c; break; } }
      if (before) doc.insertBefore(blk, before); else doc.appendChild(blk);
      if (!doc.lastElementChild || !doc.lastElementChild.matches('div.line')) doc.appendChild(emptyLine());
      changed();
    };
    wrap.addEventListener('pointermove', move); wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  });

  /* ---------------- text size: preset sizes ---------------- */
  const sizeSet = $('#sizeSet');
  let sizePicked = null;
  function sizeNow() {
    if (sizePicked) return sizePicked;
    const v = parseFloat(computedOf('fontSize'));
    return isFinite(v) ? Math.round(v) : null;
  }
  function syncSizeField() {
    if (!sizeSet) return;
    const cur = sizeNow();
    const all = [...sizeSet.querySelectorAll('.sizeset__b')];
    if (cur === null) { all.forEach(b => b.classList.remove('is-on')); return; }
    let best = null, bd = 1e9;
    all.forEach(b => { const d = Math.abs(parseInt(b.dataset.size, 10) - cur); if (d < bd) { bd = d; best = b; } });
    all.forEach(b => b.classList.toggle('is-on', b === best));
  }
  /* the line that holds a node, as a direct child of the writing column */
  function lineOf(node) {
    let n = node;
    if (n === doc) return null;
    while (n && n.parentNode !== doc) n = n.parentNode;
    return n && n.nodeType === 1 ? n : null;
  }
  /* set the size on one line's own inline content; the line keeps its own height */
  function sizeOneLine(line, size) {
    const hosts = /^(UL|OL)$/.test(line.tagName)
      ? [...line.querySelectorAll(':scope > li')].map(li => li.querySelector(':scope > .li-t') || li)
      : (/^(PRE)$/.test(line.tagName) || line.classList.contains('imgblock') || line.classList.contains('pdfcard') || line.classList.contains('shapeblock') ? [] : [line]);
    hosts.forEach(h => {
      [...h.children].forEach(c => { if (c.tagName === 'SPAN' && c.style.fontSize) c.replaceWith(...c.childNodes); });
      /* keep trailing line breaks outside the sized span, or the line grows a rule */
      const tail = [];
      while (h.lastChild && h.lastChild.nodeName === 'BR') { tail.push(h.removeChild(h.lastChild)); }
      const sp = document.createElement('span');
      sp.style.fontSize = size + 'px';
      sp.style.lineHeight = '1.35';
      while (h.firstChild) sp.appendChild(h.firstChild);
      h.appendChild(sp);
      const hasText = (sp.textContent || '').trim().length > 0;
      if (!hasText) tail.reverse().forEach(b => h.appendChild(b));
    });
    return hosts.length > 0;
  }
  function sizeSel(px) {
    const r = activeRange();
    if (!r || r.collapsed) { toast(t('حدّد كلام في النوتة الأول.', 'Select some text in the note first.')); return false; }
    const size = Math.min(72, Math.max(8, Math.round(px)));
    const first = lineOf(r.startContainer === doc ? doc.childNodes[Math.min(r.startOffset, doc.childNodes.length - 1)] : r.startContainer);
    const last = lineOf(r.endContainer === doc ? doc.childNodes[Math.max(0, Math.min(r.endOffset - 1, doc.childNodes.length - 1))] : r.endContainer);
    if (!first || !last) return false;
    const kids = [...doc.children];
    let i0 = kids.indexOf(first), i1 = kids.indexOf(last);
    if (i0 < 0 || i1 < 0) return false;
    if (i0 > i1) { const t = i0; i0 = i1; i1 = t; }
    const touched = kids.slice(i0, i1 + 1);
    pushSnap();
    let any = false;
    touched.forEach(l => { if (sizeOneLine(l, size)) any = true; });
    if (!any) return false;
    const nr = document.createRange();
    nr.setStartBefore(touched[0]); nr.setEndAfter(touched[touched.length - 1]);
    setLiveSel(nr);
    sizePicked = size;
    snapAll();
    pushSnap();
    doc.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  function applySize(raw) {
    const n = Math.round(parseFloat(raw));
    if (!isFinite(n)) { syncSizeField(); return false; }
    const ok = sizeSel(n);
    syncSizeField();
    return ok;
  }

  /* ---------------- any colour ---------------- */
  const colorInput = $('#colorInput'), anyColor = $('#anyColor');
  if (colorInput) {
    colorInput.addEventListener('pointerdown', () => rememberRange());
    colorInput.addEventListener('input', () => {
      restoreRange();
      wrapSel({ color: colorInput.value });
      if (anyColor) anyColor.style.setProperty('--sw', colorInput.value);
    });
    colorInput.addEventListener('change', () => {
      if (anyColor) anyColor.style.setProperty('--sw', colorInput.value);
    });
  }

  /* ---------------- callout block: ملحوظة مهمة ---------------- */
  function fitCallout(el) {
    /* rows are whole rules and the strip is 0 or one rule, so the block lands on the rhythm by itself */
    el.style.minHeight = '';
  }
  function makeCallout() {
    const d = document.createElement('div');
    d.className = 'callout';
    d.contentEditable = 'false';
    d.innerHTML = '<span class="callout__mark" aria-hidden="true"></span>' +
      '<div class="callout__body" contenteditable="true" data-ph="' + t('اكتب الملحوظة…', 'Write the note…') + '"><br></div>' +
      '<span class="rm" title="remove"></span>';
    return d;
  }
  function insertCallout() {
    rememberRange();
    const blk = makeCallout();
    insertBlock(blk);
    placeCaret(blk.querySelector('.callout__body'), true);
    fitCallout(blk);
    return true;
  }
  doc.addEventListener('input', e => {
    const c = e.target.closest && e.target.closest('.callout');
    if (c) fitCallout(c);
  });
  /* Enter inside the card adds a line; Enter on an empty last line leaves the card */
  doc.addEventListener('keydown', e => {
    const body = e.target.closest && e.target.closest('.callout__body');
    if (!body || e.key !== 'Enter' || e.shiftKey) return;
    const txt = (body.innerText || '').replace(/\u200b/g, '');
    const r = currentRange();
    let atEnd = false;
    if (r && body.contains(r.endContainer)) {
      const rg = document.createRange();
      rg.selectNodeContents(body);
      try { rg.setStart(r.endContainer, r.endOffset); } catch (err) {}
      atEnd = !rg.toString().trim();
    }
    if (!txt.trim() || (atEnd && /\n\s*$/.test(txt))) {
      e.preventDefault();
      /* drop the empty lines left inside the card so it hugs its text */
      let n;
      while ((n = body.lastChild)) {
        if (n.nodeType === 3 && !n.nodeValue.replace(/\u200b/g, '').trim()) { body.removeChild(n); continue; }
        if (n.nodeName === 'BR') { body.removeChild(n); continue; }
        if (n.nodeType === 1 && /^(DIV|P)$/.test(n.nodeName) && !n.textContent.replace(/\u200b/g, '').trim() && !n.querySelector('img')) { body.removeChild(n); continue; }
        break;
      }
      if (!body.firstChild) body.innerHTML = '<br>';
      const callout = body.closest('.callout');
      const d = document.createElement('div');
      d.className = 'line'; d.innerHTML = '<br>';
      callout.after(d);
      fitCallout(callout);
      placeCaret(d, false);
      changed();
      return;
    }
    setTimeout(() => { const c = body.closest('.callout'); if (c) fitCallout(c); }, 0);
  }, true);

  /* ---------------- freehand ink: pen and eraser ---------------- */
  const inkLayer = $('#inkLayer');
  const inkDoneBtn = $('#inkDone');
  var inkStrokes = [];
  var inkTool = null;
  var inkWidth = 4;        /* 2 thin · 4 medium · 8 thick */
  var inkTone = 'ink';     /* ink · orange, from the app's own palette */
  var liveStroke = null, livePath = null;

  const cssVar = (el, name, fallback) => {
    const v = el ? (getComputedStyle(el).getPropertyValue(name) || '').trim() : '';
    return v || fallback;
  };
  /* pen inks: the paper's own ink and the app accent, plus three muted inks that sit quietly on cream */
  const INK_TONES = {
    /* the deeper of the app's two oranges: the UI accent is too light to read as ink on cream */
    orange: () => '#D0531B',
    green:  () => '#4F6B4A',
    brick:  () => '#9C4436',
    slate:  () => '#3D4F63'
  };
  /* resolved when the stroke starts, so the colour is a real value that survives the export */
  const inkColour = () => {
    const pick = INK_TONES[inkTone];
    return pick ? pick() : cssVar(notePaper, '--pp-ink', '#2A241C');
  };

  function paintInkTools() {
    $$('.skw', wtools).forEach(b => b.classList.toggle('is-on', +b.dataset.w === inkWidth));
    $$('.skc', wtools).forEach(b => b.classList.toggle('is-on', b.dataset.ink === inkTone));
    /* the eraser needs no width or colour: the panel says what it does instead */
    const erasing = inkTool === 'eraser';
    const pen = $('#inkPenTools'), er = $('#inkEraserTools'), title = $('#inkPopTitle');
    if (pen) pen.hidden = erasing;
    if (er) er.hidden = !erasing;
    if (title) title.textContent = erasing ? t('الممحاة', 'Eraser') : t('القلم', 'Pen');
  }

  /* the pen's own panel: opens when she picks the pen, closes by the same button or a tap elsewhere */
  function showInkPop(on) {
    const pop = pops.ink;
    if (!pop) return;
    pop.hidden = !on;
    body.classList.toggle('is-inkpanel', !!on);
  }
  function openInkPop() {
    if (!pops.ink) return;
    closePops('ink');
    showInkPop(true);
    paintInkTools();
  }
  function toggleInkPop() {
    if (!pops.ink) return;
    showInkPop(pops.ink.hidden);
  }

  const inkRTL = () => getComputedStyle(doc).direction === 'rtl';
  function inkBox() { return { r: inkLayer.getBoundingClientRect(), W: inkLayer.clientWidth, H: inkLayer.clientHeight }; }
  function inkPt(ev) {
    const b = inkBox(), px = ev.clientX - b.r.left, py = ev.clientY - b.r.top;
    return [inkRTL() ? b.W - px : px, py];
  }
  /* points are stored as [distance from the page start edge, distance from the top] */
  function inkD(st) {
    const b = inkBox(), W = b.W || 1, rtl = inkRTL();
    const p = st.pts.map(q => [rtl ? W - q[0] : q[0], q[1]]);
    if (!p.length) return '';
    if (p.length === 1) return 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1) + 'l.1 0';
    let d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
      d += 'Q' + p[i][0].toFixed(1) + ' ' + p[i][1].toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1);
    }
    const e = p[p.length - 1];
    return d + 'L' + e[0].toFixed(1) + ' ' + e[1].toFixed(1);
  }
  function inkRender() {
    if (!inkLayer) return;
    inkLayer.innerHTML = inkStrokes.map(s =>
      '<path d="' + inkD(s) + '" style="stroke:' + (s.c || '#2A241C') + ';stroke-width:' + (s.w || 4) + '"/>'
    ).join('');
  }
  function inkLoad(note) {
    inkStrokes = (((note && note.ink) || []).map(s => ({ w: s.w || 4, c: s.c || '', pts: (s.pts || []).map(p => [p[0], p[1]]) })));
    liveStroke = null; livePath = null;
    inkOff();
    inkRender();
    setTimeout(inkRender, 80);
    setTimeout(inkRender, 420);
    setTimeout(inkRender, 900);
  }
  function inkCommit() { markSaving(); }
  function inkErase(ev) {
    const p = inkPt(ev), R = 13, n = inkStrokes.length;
    inkStrokes = inkStrokes.filter(s => !s.pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < R));
    if (inkStrokes.length !== n) { inkRender(); pushSnap(); }
  }
  function inkApply() {
    const on = !!inkTool;
    writePage.classList.toggle('is-drawing', on);
    doc.contentEditable = (on || toolWindowOpen) ? 'false' : 'true';
    if (inkLayer) { inkLayer.style.pointerEvents = on ? 'auto' : 'none'; inkLayer.style.cursor = inkTool === 'eraser' ? 'cell' : 'crosshair'; }
    if (inkDoneBtn) inkDoneBtn.hidden = !on;
    if (wtools) wtools.querySelectorAll('.chip[data-cmd="pen"],.chip[data-cmd="eraser"]').forEach(c => {
      const act = c.dataset.cmd === inkTool;
      c.classList.toggle('is-on', act);
      c.setAttribute('aria-pressed', String(act));
    });
    /* the bar's own sketch button shows whether drawing is on */
    if (wtools) wtools.querySelectorAll('.wtool--sketch').forEach(b => {
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    paintInkTools();
    if (on) { try { getSelection().removeAllRanges(); } catch (e) {} doc.blur(); }
  }
  function inkToggle(name) { inkTool = inkTool === name ? null : name; inkApply(); return true; }
  function inkOff() { inkTool = null; inkApply(); if (typeof showInkPop === 'function') showInkPop(false); }
  if (inkDoneBtn) inkDoneBtn.addEventListener('click', inkOff);
  if (inkLayer) {
    inkLayer.addEventListener('pointerdown', ev => {
      if (!inkTool) return;
      ev.preventDefault();
      try { inkLayer.setPointerCapture(ev.pointerId); } catch (e) {}
      if (inkTool === 'eraser') { inkErase(ev); return; }
      liveStroke = { w: inkWidth, c: inkColour(), pts: [inkPt(ev)] };
      livePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      livePath.setAttribute('style', 'stroke:' + liveStroke.c + ';stroke-width:' + liveStroke.w);
      livePath.setAttribute('d', inkD(liveStroke));
      inkLayer.appendChild(livePath);
    });
    inkLayer.addEventListener('pointermove', ev => {
      if (!inkTool) return;
      if (inkTool === 'eraser') { if (ev.buttons) inkErase(ev); return; }
      if (!liveStroke) return;
      const p = inkPt(ev), q = liveStroke.pts[liveStroke.pts.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.2) return;
      liveStroke.pts.push(p);
      livePath.setAttribute('d', inkD(liveStroke));
    });
    const inkFinish = () => {
      if (inkTool === 'eraser') { inkCommit(); return; }
      if (!liveStroke) return;
      inkStrokes.push(liveStroke);
      liveStroke = null; livePath = null;
      inkRender(); pushSnap(); inkCommit();
    };
    inkLayer.addEventListener('pointerup', inkFinish);
    inkLayer.addEventListener('pointercancel', inkFinish);
    window.addEventListener('resize', inkRender);
  }

  /* toolbar wiring */
  const pops = { font: $('#fontPop'), more: $('#morePop'), ink: $('#inkPop') };
  function closePops(except) {
    Object.keys(pops).forEach(k => {
      if (k !== except && pops[k]) {
        pops[k].hidden = true;
        if (k === 'ink') body.classList.remove('is-inkpanel');
        const b = $('[data-pop="' + k + '"]', wtools);
        if (b) b.setAttribute('aria-expanded', 'false');
      }
    });
  }
  if (wtools) {
    /* every control that acts on the note, in the bar and inside its popovers */
    const TOOL_HIT = '.wtool,.chip,.fontrow,.sizerow,.swatch,.sizeset__b,[data-pop],[data-hist]';

    /* read the tap before anything can move it: was the editor focused, and what was selected */
    const noteToolTap = () => {
      editorHadFocusAtTap = doc.contains(document.activeElement) || document.activeElement === doc;
      const r = currentRange();
      if (r) savedRange = r.cloneRange();
    };
    /* touchstart runs before the browser moves focus on Android; it only observes, so the
       button's own click still fires */
    wtools.addEventListener('touchstart', noteToolTap, { passive: true });
    /* a mouse is not a phone: it never opens a keyboard, and it must keep the
       note's own caret exactly where she clicked */
    let lastPointerType = '';
    wtools.addEventListener('pointerdown', e => {
      lastPointerType = e.pointerType || '';
      if (!e.target.closest(TOOL_HIT)) return;
      noteToolTap();
      if (lastPointerType === 'mouse') return;
      /* the keyboard is down (whatever activeElement says): lock the note out of focus
         until this tap's work is done, and let go of the IME */
      editorHadFocusAtTap = keyboardIsUp();
      if (!editorHadFocusAtTap) openToolWindow(400);
      e.preventDefault();   /* no focus steal, no dropped selection, no keyboard */
    });
    /* once the tap's work is done, unrelated flows get the normal focus behaviour back */
    wtools.addEventListener('click', () => { setTimeout(() => {
      dropLiveCaret();
      quietEdit = false;
    }, 0); });
    /* a command tapped while the editor was idle changes the note without a live caret */
    wtools.addEventListener('click', () => {
      if (lastPointerType === 'mouse') { quietEdit = false; return; }
      editorHadFocusAtTap = keyboardIsUp();
      quietEdit = !editorHadFocusAtTap;
      if (!editorHadFocusAtTap) openToolWindow(400);
    });
    wtools.addEventListener('click', e => {
      /* the pen carries its own panel: width and colour come up with it */
      const inkBtn = e.target.closest('.chip[data-cmd="pen"], .chip[data-cmd="eraser"], .wtool--sketch');
      if (inkBtn) {
        const want = inkBtn.dataset.cmd === 'eraser' ? 'eraser' : 'pen';
        if (inkTool !== want) { inkTool = want; inkApply(); openInkPop(); }
        else if (want === 'pen') toggleInkPop();
        else openInkPop();
        return;
      }
      if (e.target.closest('[data-ink-close]')) { showInkPop(false); return; }
      if (e.target.closest('[data-ink-done]')) { inkOff(); return; }
      const hb = e.target.closest('[data-hist]');
      if (hb) { if (hb.dataset.hist === 'undo') undo(); else redo(); return; }
      const popBtn = e.target.closest('[data-pop]');
      if (popBtn) {
        const key = popBtn.dataset.pop;
        const pop = pops[key];
        if (pop) {
          const open = pop.hidden;
          closePops(key);
          pop.hidden = !open;
          popBtn.setAttribute('aria-expanded', String(open));
          if (key === 'font' && open) { sizePicked = null; rememberRange(); syncSizeField(); }
        }
        return;
      }
      const sw = e.target.closest('.swatch');
      if (sw) { if (!sw.dataset.color) return; runCmd('color', { color: sw.dataset.color }); return; }
      /* width and colour keep the panel open, so both can be set in one go */
      const wBtn = e.target.closest('.skw');
      if (wBtn) { inkWidth = parseInt(wBtn.dataset.w, 10) || 4; paintInkTools(); return; }
      const cBtn = e.target.closest('.skc');
      if (cBtn) { inkTone = cBtn.dataset.ink || 'ink'; paintInkTools(); return; }
      const sc = e.target.closest('.sizeset__b');
      if (sc) { applySize(sc.dataset.size); closePops(); return; }
      const fr = e.target.closest('.fontrow');
      if (fr) {
        runCmd('font', { font: fr.dataset.font });
        closePops();
        return;
      }
      const chip = e.target.closest('.chip');
      if (chip) {
        if (chip.dataset.soon) { toast(t('ده في الخطوة الجاية.', 'That lands in the next step.')); return; }
        if (chip.dataset.cmd) { runCmd(chip.dataset.cmd); closePops(); }
        return;
      }
      const btn = e.target.closest('.wtool');
      if (btn) {
        if (btn.dataset.soon) { toast(t('ده في الخطوة الجاية.', 'That lands in the next step.')); return; }
        if (btn.dataset.cmd) { runCmd(btn.dataset.cmd); }
      }
    });
  }
  document.addEventListener('click', e => {
    /* while the pen is out the page is the drawing surface: a stroke must not close the pen panel */
    if (body.classList.contains('is-inkpanel')) return;
    if (wtools && !wtools.contains(e.target)) closePops();
  });

  /* ---------------- notes page: a stack of papers ---------------- */
  const noteStack = $('#noteStack');
  const notesEmpty = $('#notesEmpty');
  const notesFoot = $('.notes-foot');

  function arNum(v) {
    return String(v).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  }

  function relTime(at) {
    const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
    const plural = (n, one, two, few, many) => {
      if (n === 1) return one;
      if (n === 2) return two;
      return (n >= 3 && n <= 10) ? few : many;
    };
    if (mins < 1) return t('دلوقتي', 'just now');
    if (mins < 60) {
      if (lang === 'en') return mins === 1 ? 'a minute ago' : mins + ' min ago';
      return plural(mins, 'من دقيقة', 'من دقيقتين', 'من ' + arNum(mins) + ' دقايق', 'من ' + arNum(mins) + ' دقيقة');
    }
    const hours = Math.round(mins / 60);
    if (hours < 24) {
      if (lang === 'en') return hours === 1 ? 'an hour ago' : hours + ' hours ago';
      return plural(hours, 'من ساعة', 'من ساعتين', 'من ' + arNum(hours) + ' ساعات', 'من ' + arNum(hours) + ' ساعة');
    }
    const days = Math.round(hours / 24);
    if (days < 30) {
      if (lang === 'en') return days === 1 ? 'yesterday' : days + ' days ago';
      if (days === 1) return t('امبارح', 'yesterday');
      return plural(days, '', 'من يومين', 'من ' + arNum(days) + ' أيام', 'من ' + arNum(days) + ' يوم');
    }
    const months = Math.round(days / 30);
    if (lang === 'en') return months === 1 ? 'a month ago' : months + ' months ago';
    return plural(months, 'من شهر', 'من شهرين', 'من ' + arNum(months) + ' شهور', 'من ' + arNum(months) + ' شهر');
  }

  function headingOf(n) {
    const title = (n.title || '').trim();
    if (title) return title;
    const first = (n.body || n.preview || '').split('\n').map(l => l.trim()).filter(Boolean)[0] || '';
    return first || t('نوتة من غير عنوان', 'Untitled note');
  }

  function excerptOf(n) {
    const norm = s => String(s || '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim();
    const title = norm(n.title);
    const heading = norm(headingOf(n));
    let text = '';
    if (!n.body && n.preview) {
      text = norm(n.preview);
    } else {
      const lines = (n.body || '').split('\n').map(norm).filter(Boolean);
      /* the first line is the card's heading: the preview starts after it */
      if (lines.length && (lines[0] === heading || (title && lines[0] === title))) lines.shift();
      text = lines.join(' ');
    }
    if (heading && text.startsWith(heading)) text = text.slice(heading.length).trim();
    if (text) return text;
    const margin = (n.margin || '').trim();
    if (margin) return margin;
    return title ? t('لسه فاضية…', 'Still blank…') : '';
  }

  function noteCard(n, i) {
    const el = document.createElement('button');
    el.className = 'ncard pp-' + (n.style || 'cream');
    el.dataset.id = n.id;
    el.style.setProperty('--i', i);
    el.innerHTML =
      '<span class="ncard__sheets">' +
        '<span class="ncard__layer" aria-hidden="true"></span>' +
        '<span class="ncard__layer" aria-hidden="true"></span>' +
        '<span class="paper__page ncard__paper">' +
          '<span class="pg__margin"></span>' +
          '<span class="pg__body">' +
            '<span class="pg__title"></span>' +
            '<span class="pg__text"></span>' +
          '</span>' +
        '</span>' +
      '</span>' +
      '<span class="ncard__meta">' +
        '<span class="ncard__papername"></span><i></i><span class="ncard__time"></span>' +
      '</span>' +
      '<span class="ncard__del" role="button" tabindex="0" aria-label="' + t('شيل الملاحظة', 'Delete note') + '">\u00d7</span>';
    $('.pg__title', el).textContent = headingOf(n);
    $('.pg__text', el).textContent = excerptOf(n);
    $('.ncard__papername', el).textContent = paperName(n.style);
    $('.ncard__time', el).textContent = relTime(n.at);
    const del = $('.ncard__del', el);
    if (del) del.addEventListener('click', ev => {
      ev.stopPropagation();
      if (!del.dataset.armed) {
        del.dataset.armed = '1';
        del.textContent = t('متأكدة؟', 'Sure?');
        setTimeout(() => { if (del.dataset.armed) { delete del.dataset.armed; del.textContent = '\u00d7'; } }, 3200);
        return;
      }
      removeNote(n.id);
    });
    el.addEventListener('click', () => {
      returnView = 'notes';
      const go = () => openWrite(null, n.id);
      if (window.HameshiSync && window.HameshiSync.ensure) window.HameshiSync.ensure(n).then(go); else go();
    });
    return el;
  }

  function removeNote(id) {
    notes = notes.filter(x => x.id !== id);
    writeNotes(notes);
    if (currentId === id) currentId = null;
    renderNotes();
    toast(t('الملاحظة اتشالت.', 'Note deleted.'));
    if (window.HameshiSync && window.HameshiSync.enabled) window.HameshiSync.remove(id);
  }

  function catOf(n) { return (n.category || '').trim() || UNCAT; }

  function renderChips() {
    const chips = $('#catChips');
    if (!chips) return;
    const names = [];
    notes.forEach(n => { const c = catOf(n); if (!names.includes(c)) names.push(c); });
    names.sort((a, b) => (a === UNCAT) - (b === UNCAT) || a.localeCompare(b, 'ar'));
    chips.textContent = '';
    const mk = (label, value) => {
      const b = document.createElement('button');
      b.className = 'catchip' + (catFilter === value ? ' is-on' : '');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', catFilter === value ? 'true' : 'false');
      b.addEventListener('click', () => { catFilter = value; renderNotes(); });
      chips.appendChild(b);
    };
    mk(t('الكل', 'All'), '');
    names.forEach(n => mk(n === UNCAT ? t('من غير تصنيف', 'No category') : n, n));
  }

  /* the hero line is the account's own newest note, never a sample */
  const heroMeta = $('#heroMeta'), heroLast = $('#heroLast');
  function heroAgo(at) {
    const secs = Math.max(0, Math.round((Date.now() - at) / 1000));
    if (secs < 60) return t('دلوقتي', 'just now');
    const mins = Math.round(secs / 60);
    if (mins < 60) return mins === 1 ? t('من دقيقة', 'a minute ago') : t('من ' + num(mins) + ' دقايق', mins + ' min ago');
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs === 1 ? t('من ساعة', 'an hour ago') : t('من ' + num(hrs) + ' ساعات', hrs + ' h ago');
    const days = Math.round(hrs / 24);
    if (days === 1) return t('امبارح', 'yesterday');
    if (days < 7) return t('من ' + num(days) + ' أيام', days + ' days ago');
    return new Date(at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long' });
  }
  function renderHeroLast() {
    if (!heroLast) return;
    const latest = notes.slice().sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    const has = !!(latest && (latest.title || latest.preview || latest.body));
    let ar, en;
    if (has) {
      const title = latest.title || t('نوتة من غير عنوان', 'Untitled note');
      ar = 'آخر ملاحظة: ' + title + ' · ' + heroAgo(latest.at || Date.now());
      en = 'Last note: ' + title + ' · ' + heroAgo(latest.at || Date.now());
    } else {
      ar = 'لسه مفيش ملاحظات. أول سطر مستنيك.';
      en = 'No notes yet. Your first line is waiting.';
    }
    heroLast.setAttribute('data-ar', ar);
    heroLast.setAttribute('data-en', en);
    heroLast.textContent = lang === 'en' ? en : ar;
    if (heroMeta) heroMeta.classList.toggle('is-empty', !has);
  }

  function renderNotes() {
    if (!noteStack) return;
    renderHeroLast();
    const all = notes.slice().sort((a, b) => b.at - a.at);
    const q = searchQ.trim().toLowerCase();
    const list = all.filter(n => {
      if (catFilter && catOf(n) !== catFilter) return false;
      if (!q) return true;
      return ((n.title || '') + ' ' + (n.preview || '') + ' ' + (n.body || '')).toLowerCase().includes(q);
    });
    noteStack.textContent = '';
    const has = list.length > 0;
    notesEmpty.hidden = has;
    if (notesFoot) notesFoot.hidden = !has;
    if (notesPage) notesPage.classList.toggle('has-notes', has);
    renderChips();
    if (!has) return;

    /* grouped by category, uncategorised last; the entrance runs once per session */
    const groups = new Map();
    list.forEach(n => { const c = catOf(n); if (!groups.has(c)) groups.set(c, []); groups.get(c).push(n); });
    const order = [...groups.keys()].sort((a, b) => (a === UNCAT) - (b === UNCAT) || a.localeCompare(b, 'ar'));
    let i = 0;
    order.forEach(name => {
      const head = document.createElement('h2');
      head.className = 'notegroup';
      head.textContent = name === UNCAT ? t('من غير تصنيف', 'No category') : name;
      noteStack.appendChild(head);
      groups.get(name).forEach(n => noteStack.appendChild(noteCard(n, i++)));
    });
  }

  /* ---------------- templates page ---------------- */
  const templatesPage = $('#templatesPage');
  const tplGrid = $('#tplGrid');
  const tplOwn = $('#tplOwn');
  const tplPickSheet = $('#tplPickSheet');
  const tplPickList = $('#tplPickList');
  const TPL_KEY = 'hameshi.templates';
  const MONTHS = [
    ['يناير', 'January'], ['فبراير', 'February'], ['مارس', 'March'], ['أبريل', 'April'],
    ['مايو', 'May'], ['يونيو', 'June'], ['يوليو', 'July'], ['أغسطس', 'August'],
    ['سبتمبر', 'September'], ['أكتوبر', 'October'], ['نوفمبر', 'November'], ['ديسمبر', 'December']
  ];
  const num = v => lang === 'en' ? String(v) : arNum(v);
  /* Arabic counted noun: 1 واحد، 2 مثنى، 3–10 جمع، 11 وأكثر مفرد */
  const arCount = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? few : many);

  function monthLabel(d) { const m = MONTHS[d.getMonth()]; return (lang === 'en' ? m[1] : m[0]) + ' ' + num(d.getFullYear()); }

  /* the same table block the editor makes, built as markup so the note carries no editor chrome */
  function tableMarkup(rows, opts) {
    opts = opts || {};
    let out = '<div class="tableblock" contenteditable="false"><div class="tbl__scroll"><table class="tbl' + (opts.cls ? ' ' + opts.cls : '') + '"><tbody>';
    rows.forEach((cells, r) => {
      out += '<tr>';
      cells.forEach(c => {
        const head = opts.headerRow === r;
        const style = head ? ' style="background:rgba(196,124,56,.16);font-weight:700;text-align:center"' : '';
        const today = c && c.today ? ' style="background:#C4712A;color:#fff;font-weight:700;text-align:center"' : (head ? '' : (c && c.dim ? ' style="opacity:.45;text-align:center"' : (opts.center ? ' style="text-align:center"' : '')));
        const text = c && typeof c === 'object' ? (c.text || '') : (c == null ? '' : String(c));
        out += '<td contenteditable="true"' + (style || today) + '>' + text + '</td>';
      });
      out += '</tr>';
    });
    return out + '</tbody></table></div></div>';
  }

  /* Saturday on the right, the month she opens it in, today marked */
  function calendarRows() {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 1) % 7;      /* Sat=0 … Fri=6 */
    const days = new Date(y, m + 1, 0).getDate();
    const prev = new Date(y, m, 0).getDate();
    const rows = [[['س', 'S'], ['ح', 'S'], ['ن', 'M'], ['ث', 'T'], ['ر', 'W'], ['خ', 'T'], ['ج', 'F']].map(x => lang === 'en' ? x[1] : x[0])];
    let cell = 0;
    for (let r = 0; r < 6; r++) {
      const row = [];
      for (let c = 0; c < 7; c++, cell++) {
        const d = cell - lead + 1;
        if (d < 1) row.push({ text: num(prev + d), dim: true });
        else if (d > days) row.push({ text: num(d - days), dim: true });
        else row.push({ text: num(d), today: d === now.getDate() });
      }
      rows.push(row);
    }
    return rows;
  }


  /* ---------------- progress block: bar says done, sentence says left ---------------- */
  const pSheet = $('#pSheet'), pShapeRow = $('#pShape'), pNameIn = $('#pName'), pGoBtn = $('#pGo'),
        pTotalIn = $('#pTotal'), pDoneIn = $('#pDone'), pWeekIn = $('#pWeek'),
        pRowWeek = $('#pRowWeek'), pLblTotal = $('#pLblTotal'), pLblDone = $('#pLblDone');
  let pShape = 'progress', pEditing = null;

  const P_LABELS = {
    progress: { total: ['الإجمالي', 'Total'], done: ['خلصت', 'Done'] },
    course:   { total: ['عدد الدروس', 'Lessons'], done: ['خلصت', 'Done'] },
    budget:   { total: ['الإجمالي', 'Total'], done: ['صرفت', 'Spent'] }
  };

  function paintShape() {
    if (!pShapeRow) return;
    pShapeRow.querySelectorAll('.shapeb').forEach(b => b.classList.toggle('is-on', b.dataset.shape === pShape));
    const set = P_LABELS[pShape] || P_LABELS.progress;
    if (pLblTotal) { pLblTotal.textContent = t(set.total[0], set.total[1]); pLblTotal.setAttribute('data-ar', set.total[0]); pLblTotal.setAttribute('data-en', set.total[1]); }
    if (pLblDone) { pLblDone.textContent = t(set.done[0], set.done[1]); pLblDone.setAttribute('data-ar', set.done[0]); pLblDone.setAttribute('data-en', set.done[1]); }
    if (pRowWeek) pRowWeek.hidden = pShape !== 'course';
  }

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
    const total = Math.max(0, d.total);
    const done = Math.min(Math.max(0, d.done), total);
    return { total: total, done: done, left: Math.max(0, total - done), pct: total > 0 ? Math.round(done / total * 100) : 0 };
  }

  function pText(d, m) {
    if (d.shape === 'course') {
      const lessonWord = arCount(m.left, 'درس واحد', 'درسان', num(m.left) + ' دروس', num(m.left) + ' درس');
      const left = t('فاضلك ' + lessonWord + ' من ' + num(m.total), m.left + ' lessons left of ' + m.total);
      let hint = '';
      if (d.week > 0 && m.left > 0) {
        const weeks = Math.ceil(m.left / d.week);
        const span = arCount(weeks, 'أسبوع واحد', 'أسبوعين', num(weeks) + ' أسابيع', num(weeks) + ' أسبوع');
        hint = t('بمعدل ' + num(d.week) + ' في الأسبوع، تخلصي في ' + span,
                 d.week + ' a week, done in ' + weeks + ' weeks');
      }
      return { left: left, hint: hint };
    }
    if (d.shape === 'budget') {
      return {
        left: t('فاضلك ' + num(m.left) + ' من ' + num(m.total), m.left + ' left of ' + m.total),
        hint: t('صرفت ' + num(m.done) + ' لحد دلوقتي', 'spent ' + m.done + ' so far')
      };
    }
    return { left: t('فاضلك ' + num(m.left) + ' من ' + num(m.total), m.left + ' left of ' + m.total), hint: '' };
  }

  function pChipLabel(shape) {
    if (shape === 'course') return t('كورس', 'Course');
    if (shape === 'budget') return t('ميزانية', 'Budget');
    return t('تقدّم', 'Progress');
  }

  /* the course reads as one ring cut into a slice per lesson */
  function renderCourseRing(box, m) {
    if (!box) return;
    box.textContent = '';
    const n = m.total;
    if (n < 1) { box.hidden = true; return; }
    box.hidden = false;
    const done = Math.min(m.done, n);
    const cx = 60, cy = 60, R = 48;
    const slot = 360 / n;
    /* the dash keeps most of its slot, with a gap wide enough to read as a slice */
    const dash = Math.max(slot * 0.62, Math.min(slot * 0.62 + 0.6, slot - 1.4));
    const pt = (deg, r) => {
      const rad = (deg - 90) * Math.PI / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    };
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('aria-hidden', 'true');
    const ink = 'var(--pp-ink,var(--ink))';
    const pale = 'color-mix(in srgb, var(--pp-ink,var(--ink)) 17%, transparent)';
    const step = Math.min(26, 640 / n);
    for (let i = 0; i < n; i++) {
      const a0 = i * slot + (slot - dash) / 2;
      const a1 = a0 + dash;
      const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R);
      const big = dash > 180 ? 1 : 0;
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) +
        'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2));
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke-width', '11');
      path.setAttribute('stroke', i < done ? ink : (i === done ? 'var(--orange)' : pale));
      path.setAttribute('class', 'sring-slice');
      path.style.animationDelay = (i * step).toFixed(0) + 'ms';
      svg.appendChild(path);
    }
    const wrap = document.createElement('span');
    wrap.className = 'pblock__sring';
    wrap.appendChild(svg);
    const mid = document.createElement('span');
    mid.className = 'pblock__sring-c';
    const numEl = document.createElement('b');
    numEl.className = 'pblock__sring-n';
    numEl.textContent = num(done);
    const ofEl = document.createElement('span');
    ofEl.className = 'pblock__sring-of';
    ofEl.textContent = t('من ' + num(m.total), 'of ' + m.total);
    mid.appendChild(numEl); mid.appendChild(ofEl);
    wrap.appendChild(mid);
    box.appendChild(wrap);
  }

  function renderPBlock(el) {
    if (!el || !el.classList || !el.classList.contains('pblock')) return;
    const d = pRead(el), m = pMath(d), txt = pText(d, m);
    const head =
      '<div class="pblock__top">' +
        '<span class="pblock__name"></span>' +
        '<button class="pblock__chip" type="button">' +
          '<span class="pblock__chip-t"></span>' +
          '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9.5l6 5.5 6-5.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</div>';
    let body;
    if (d.shape === 'progress') {
      /* progress reads as a ring: the percentage sits in the middle, the sentence beside it */
      const R = 45.5, C = 2 * Math.PI * R, dash = (m.pct / 100) * C;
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
      /* the course reads as a path: one dot per lesson on a shallow arc */
      body =
        '<div class="pblock__sringwrap"></div>' +
        '<p class="pblock__left"></p>' +
        (txt.hint ? '<p class="pblock__hint"></p>' : '');
    } else {
      /* budget reads as a bar: the spent part solid, the rest a bare hairline, no number beside it */
      body =
        '<div class="pblock__bar"><span class="pblock__barfill"></span></div>' +
        '<p class="pblock__left"></p>' +
        (txt.hint ? '<p class="pblock__hint"></p>' : '');
    }
    el.innerHTML = head + body;
    el.querySelector('.pblock__name').textContent = d.name || pChipLabel(d.shape);
    el.querySelector('.pblock__chip-t').textContent = pChipLabel(d.shape);
    el.querySelector('.pblock__chip').setAttribute('aria-label', t('افتحي الأرقام', 'Open the numbers'));
    if (d.shape === 'progress') {
      el.querySelector('.pblock__ring-pct').textContent = num(m.pct) + (lang === 'en' ? '%' : '٪');
      el.querySelector('.pblock__ring-cap').textContent = t('خلصت', 'Done');
      el.querySelector('.pblock__ringtxt p').textContent = txt.left;
    } else if (d.shape === 'course') {
      renderCourseRing(el.querySelector('.pblock__sringwrap'), m);
      el.querySelector('.pblock__left').textContent = txt.left;
    } else {
      const fill = el.querySelector('.pblock__barfill');
      fill.style.width = '0%';
      el.querySelector('.pblock__left').textContent = txt.left;
      requestAnimationFrame(() => { fill.style.width = m.pct + '%'; });
    }
    if (txt.hint) el.querySelector('.pblock__hint').textContent = txt.hint;
  }

  function makePBlock(d) {
    const el = document.createElement('div');
    el.className = 'pblock';
    el.contentEditable = 'false';
    el.dataset.shape = d.shape;
    el.dataset.name = d.name;
    el.dataset.done = d.done;
    el.dataset.total = d.total;
    el.dataset.week = d.week;
    renderPBlock(el);
    return el;
  }

  function openProgressSheet(block) {
    if (!pSheet) return false;
    rememberRange();
    pEditing = block || null;
    const d = block ? pRead(block) : { shape: 'progress', name: '', done: 0, total: 0, week: 0 };
    pShape = d.shape;
    if (pNameIn) pNameIn.value = d.name;
    if (pTotalIn) pTotalIn.value = d.total ? String(d.total) : '';
    if (pDoneIn) pDoneIn.value = d.done ? String(d.done) : '';
    if (pWeekIn) pWeekIn.value = d.week ? String(d.week) : '';
    paintShape();
    openSheet(pSheet);
    return true;
  }

  if (pShapeRow) pShapeRow.addEventListener('click', e => {
    const b = e.target.closest('.shapeb');
    if (!b) return;
    pShape = b.dataset.shape;
    paintShape();
  });
  [pTotalIn, pDoneIn, pWeekIn].forEach(inp => {
    if (!inp) return;
    inp.addEventListener('input', () => { const v = inp.value.replace(/[^\d]/g, '').slice(0, 9); if (v !== inp.value) inp.value = v; });
  });
  if (pGoBtn) pGoBtn.addEventListener('click', () => {
    const d = {
      shape: pShape,
      name: (pNameIn && pNameIn.value ? pNameIn.value : '').trim(),
      total: parseInt(pTotalIn && pTotalIn.value, 10) || 0,
      done: parseInt(pDoneIn && pDoneIn.value, 10) || 0,
      week: pShape === 'course' ? (parseInt(pWeekIn && pWeekIn.value, 10) || 0) : 0
    };
    if (d.total <= 0) { toast(t('محتاجة الإجمالي يكون أكبر من صفر.', 'The total needs to be more than zero.')); return; }
    if (d.done > d.total) { toast(t('خلصت أكتر من الإجمالي. راجعي الرقمين.', 'Done is more than the total. Check the two numbers.')); return; }
    closeSheet(pSheet);
    if (pEditing && pEditing.isConnected) {
      pEditing.dataset.shape = d.shape;
      pEditing.dataset.name = d.name;
      pEditing.dataset.done = d.done;
      pEditing.dataset.total = d.total;
      pEditing.dataset.week = d.week;
      renderPBlock(pEditing);
      changed();
    } else {
      insertBlock(makePBlock(d));
    }
    pEditing = null;
  });
  doc.addEventListener('click', e => {
    const chip = e.target.closest && e.target.closest('.pblock__chip');
    if (!chip) return;
    const blk = chip.closest('.pblock');
    if (blk) openProgressSheet(blk);
  });

  const TEMPLATES = [
    {
      id: 'checklist', style: 'cream',
      name: ['تشيك ليست', 'Checklist'],
      desc: ['دوسي على المربع يتشطّب لوحده.', 'Tap the box and it ticks itself.'],
      pv: '<p class="tpl-t">' + 'تشيك ليست' + '</p>' +
          '<div class="tpl-ck on"><i><svg viewBox="0 0 24 24" fill="none"><path d="M5 12.5 9.5 17 19 7.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></i><span>الفكرة الأولى</span></div>' +
          '<div class="tpl-ck"><i></i><span>حاجة تانية</span></div>' +
          '<div class="tpl-ck"><i></i><span>وحاجة كمان</span></div>',
      build: () => ({
        title: t('تشيك ليست', 'Checklist'),
        html: '<div><br></div><ul class="chk">' +
          [t('الفكرة الأولى', 'First thing'), t('حاجة تانية', 'Second thing'), t('وحاجة كمان', 'One more')]
            .map((x, i) => '<li data-on="' + (i === 0 ? '1' : '0') + '" data-tint="1"><span class="box" contenteditable="false"></span><span class="li-t">' + x + '</span></li>').join('') +
          '</ul><div><br></div>'
      })
    },
    {
      id: 'table', style: 'cream',
      name: ['جدول', 'Table'],
      desc: ['نفس جدول المحرّر، ٣×٣ جاهز.', 'The editor’s own table, 3×3 to start.'],
      pv: '<table class="tpl-tbl"><tr><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td></tr></table>',
      build: () => ({
        title: t('جدول', 'Table'),
        html: '<div><br></div>' + tableMarkup([['', '', ''], ['', '', ''], ['', '', '']], { headerRow: 0 }) + '<div><br></div>'
      })
    },
    {
      id: 'calendar', style: 'cream',
      name: ['تقويم', 'Calendar'],
      desc: ['الشهر الحالي، الأسبوع يبدأ السبت.', 'This month, the week starting Saturday.'],
      pv: '<p class="tpl-calhead">' + monthLabel(new Date()) + '</p>' + calendarPreview(),
      build: () => ({
        title: t('تقويم', 'Calendar'),
        html: '<div><b>' + monthLabel(new Date()) + '</b></div>' + tableMarkup(calendarRows(), { headerRow: 0, center: true, cls: 'tbl--cal' }) + '<div><br></div>'
      })
    },
    {
      id: 'plain', style: 'cream',
      name: ['نوتة عادية', 'Plain note'],
      desc: ['ورق مسطّر وعنوان، من غير أي زيادة.', 'Ruled paper and a title, nothing extra.'],
      pv: '<p class="tpl-t">' + 'نوتة عادية' + '</p><p class="tpl-t" style="opacity:.35;font-weight:400">سطر أول…</p>',
      build: () => ({ title: t('نوتة عادية', 'Plain note'), html: '<div><br></div>' })
    },
    {
      id: 'code', style: 'blank',
      name: ['نوتة كود', 'Code note'],
      desc: ['بلوك كود جاهز، وشرح تحته.', 'A code block, ready for the explanation under it.'],
      pv: '<div class="tpl-code"><b>function</b> sum(a, b) {<br>&nbsp;&nbsp;<b>return</b> a + b;<br>}</div>',
      build: () => ({
        title: t('نوتة كود', 'Code note'),
        html: '<div><br></div><pre class="code" contenteditable="false"><div class="code__bar"><i></i><i></i><i></i><span class="code__name">code</span></div><code contenteditable="true" spellcheck="false" dir="ltr" data-ph="// write code here"></code></pre><div><br></div>'
      })
    },
    {
      id: 'lesson', style: 'cream',
      name: ['ملخص درس', 'Lesson summary'],
      desc: ['عنوان، وعنوان فرعي، ونقط.', 'A title, a subtitle, and points.'],
      pv: '<div class="tpl-les"><h4>ملخص درس</h4><p>المحاضرة الرابعة — النحو</p><ul><li>الفكرة الأساسية</li><li>مثال عليها</li></ul></div>',
      build: () => ({
        title: t('ملخص درس', 'Lesson summary'),
        html: '<div><b>' + t('ملخص درس', 'Lesson summary') + '</b></div>' +
              '<div>' + t('المحاضرة — ', 'Lecture — ') + '</div>' +
              '<ul>' + [t('الفكرة الأساسية', 'The main idea'), t('مثال عليها', 'An example')]
                .map(x => '<li><span class="li-t">' + x + '</span></li>').join('') + '</ul>'
      })
    },
    {
      id: 'important', style: 'cream', wide: true,
      name: ['ملاحظة مهمة', 'Important note'],
      desc: ['إطار بلون الهامشي، يبان وسط أي نوتة.', 'A Hameshi-coloured frame that stands out in any note.'],
      pv: '<div class="tpl-callout"><i></i><p><b>ملاحظة مهمة</b>حاجة متتنسيش، في إطار واضح وسط الكلام.</p></div>',
      build: () => ({
        title: t('ملاحظة مهمة', 'Important note'),
        html: '<div><br></div><div class="callout" contenteditable="false"><span class="callout__mark" aria-hidden="true"></span><div class="callout__body" contenteditable="true" data-ph="' + t('اكتب الملحوظة…', 'Write the note…') + '"><b>' + t('ملاحظة مهمة', 'Important note') + '</b><br>' + t('اكتب هنا اللي متتنسيش.', 'Write the thing not to forget here.') + '</div><span class="rm" title="remove"></span></div><div><br></div>'
      })
    }
  ];

  function calendarPreview() {
    const rows = calendarRows().slice(1);
    let out = '<div class="tpl-cal">' + ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].map(x => '<b>' + (lang === 'en' ? ['S', 'S', 'M', 'T', 'W', 'T', 'F'][['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].indexOf(x)] : x) + '</b>').join('');
    rows.forEach(r => r.forEach(c => { out += '<span class="' + (c.today ? 'today' : c.dim ? 'dim' : '') + '">' + c.text + '</span>'; }));
    return out + '</div>';
  }

  function readTpls() { try { const v = JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function writeTpls(list) { try { localStorage.setItem(TPL_KEY, JSON.stringify(list)); } catch (e) {} }

  function allTemplates() {
    return TEMPLATES.concat(readTpls().map(x => ({
      id: x.id, custom: true, style: x.style || 'cream',
      name: [x.name, x.name], desc: [t('قالب من ملاحظاتك', 'From your notes'), t('قالب من ملاحظاتك', 'From your notes')],
      pv: '<p class="tpl-t">' + escapeHtml(x.name || '') + '</p><p class="tpl-t" style="opacity:.4;font-weight:400">' + escapeHtml((x.preview || '').slice(0, 60)) + '</p>',
      build: () => ({ title: x.name || t('قالب', 'Template'), html: x.html || '<div><br></div>' })
    })));
  }

  function renderTemplates() {
    if (!tplGrid) return;
    tplGrid.textContent = '';
    allTemplates().forEach((tpl, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tpl-card' + (tpl.wide ? ' tpl-card--wide' : '');
      b.style.setProperty('--i', i);
      b.dataset.tpl = tpl.id;
      b.innerHTML = '<span class="tpl-pv pp-' + (tpl.style || 'cream') + (tpl.id === 'table' || tpl.id === 'calendar' || tpl.id === 'code' ? ' tpl-pv--plain' : '') + (tpl.wide ? ' tpl-pv--auto' : '') + '">' + tpl.pv + '</span>' +
        '<span class="tpl-name">' + escapeHtml(lang === 'en' ? tpl.name[1] : tpl.name[0]) + '</span>' +
        '<span class="tpl-desc">' + escapeHtml(lang === 'en' ? tpl.desc[1] : tpl.desc[0]) + '</span>';
      b.addEventListener('click', () => openTemplate(tpl.id));
      tplGrid.appendChild(b);
    });
  }

  function openTemplate(id) {
    const tpl = allTemplates().find(x => x.id === id);
    if (!tpl) return;
    const made = tpl.build();
    const note = { id: 'n' + Date.now().toString(36), at: Date.now(), style: tpl.style || 'cream', title: made.title, html: made.html, margin: '', category: '' };
    notes.unshift(note);
    writeNotes(notes);
    renderNotes();
    returnView = 'templates';
    const go = () => openWrite(null, note.id);
    if (window.HameshiSync && window.HameshiSync.ensure) window.HameshiSync.ensure(note).then(go); else go();
  }

  function openTplPick() {
    if (!tplPickSheet) return;
    tplPickList.textContent = '';
    const list = notes.slice().sort((a, b) => b.at - a.at);
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'tpl-pick__empty';
      p.textContent = t('لسه مفيش نوتات. اكتبي نوتة الأول وبعدين حوّليها لقالب.', 'No notes yet. Write one first, then turn it into a template.');
      tplPickList.appendChild(p);
    }
    list.forEach(n => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tpl-pick__row';
      b.innerHTML = '<span><span class="tpl-pick__t">' + escapeHtml(headingOf(n)) + '</span><br><span class="tpl-pick__d">' + escapeHtml(paperName(n.style)) + '</span></span>';
      b.addEventListener('click', () => saveAsTemplate(n));
      tplPickList.appendChild(b);
    });
    openSheet(tplPickSheet);
  }

  function saveAsTemplate(n) {
    const list = readTpls();
    const name = headingOf(n);
    list.push({
      id: 't' + Date.now().toString(36),
      name: name,
      html: n.html || (n.body ? escapeHtml(n.body).replace(/\n/g, '<br>') : ''),
      preview: (n.preview || n.body || '').replace(/\s+/g, ' ').trim(),
      style: n.style || 'cream',
      at: Date.now()
    });
    writeTpls(list);
    closeSheet(tplPickSheet);
    renderTemplates();
    toast(t('اتحفظت في القوالب.', 'Saved to your templates.'));
  }

  if (tplOwn) tplOwn.addEventListener('click', openTplPick);

  notesReady = true;


  const noteSearchEl = $('#noteSearch');
  if (noteSearchEl) {
    noteSearchEl.addEventListener('input', () => { searchQ = noteSearchEl.value || ''; renderNotes(); });
  }

  /* ---- categories ---- */
  const catBtn = $('#catBtn'), catSheet = $('#catSheet'), catSheetChips = $('#catSheetChips'), catNewName = $('#catNewName');
  function currentNote() { return notes.find(n => n.id === currentId) || null; }
  function paintCatBtn() {
    const n = currentNote();
    const name = (n && n.category) ? n.category : '';
    if (catBtn) catBtn.classList.toggle('is-set', !!name);
    const lbl = $('#catBtnName');
    if (lbl) lbl.textContent = name ? name.slice(0, 8) : '';
  }
  function openCatSheet() {
    if (!catSheet) return;
    const n = currentNote();
    catSheetChips.textContent = '';
    const mk = (label, value) => {
      const b = document.createElement('button');
      b.className = 'catchip' + ((n && (n.category || '') === value) ? ' is-on' : '');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => { assignCategory(value); closeSheet(catSheet); });
      catSheetChips.appendChild(b);
    };
    mk(t('من غير تصنيف', 'No category'), '');
    const names = [...new Set(notes.map(x => (x.category || '').trim()).filter(Boolean))];
    names.sort((a, b) => a.localeCompare(b, 'ar')).forEach(nm => mk(nm, nm));
    openSheet(catSheet);
  }
  function assignCategory(name) {
    const n = currentNote();
    if (!n) return;
    n.category = name || '';
    writeNotes(notes);
    paintCatBtn();
    renderNotes();
    if (window.HameshiSync && window.HameshiSync.enabled) window.HameshiSync.save(n);
  }
  if (catBtn) catBtn.addEventListener('click', openCatSheet);
  if (catNewName) catNewName.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#catNewAdd').click(); } });
  const catAdd = $('#catNewAdd');
  if (catAdd) catAdd.addEventListener('click', () => {
    const name = (catNewName.value || '').trim();
    if (!name) return;
    catNewName.value = '';
    assignCategory(name);
    closeSheet(catSheet);
  });
  if (catSheet) catSheet.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => closeSheet(catSheet)));

  $('#writeBack').addEventListener('click', closeWrite);
  [noteTitle, noteText, marginNote].forEach(el => el.addEventListener('input', markSaving));

  /* ---------------- ready ---------------- */
  let started = false;
  function start() {
    if (started) return;
    started = true;
    body.classList.add('is-ready');
    syncSegs();
  }

  function ready() {
    if (window.__HOLD_START__) { window.HameshiStart = start; return; }
    requestAnimationFrame(() => requestAnimationFrame(start));
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(ready);
    setTimeout(() => { if (!body.classList.contains('is-ready')) ready(); }, 900);
  } else {
    window.addEventListener('load', ready);
  }

  window.addEventListener('resize', () => { syncSegs(); });

  /* nav border on scroll */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- table block ---------------- */
  const tableSheet = $('#tableSheet'), rowPick = $('#rowPick'), colPick = $('#colPick'), tableGo = $('#tableGo');
  let tRows = 2, tCols = 2;
  const hexA = (hex, a) => {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  function pickNum(rowEl, val) {
    if (!rowEl) return;
    [...rowEl.querySelectorAll('.numb')].forEach(b => b.classList.toggle('is-on', +b.dataset.n === val));
  }
  function openTableSheet() {
    if (!tableSheet) return false;
    rememberRange();
    pickNum(rowPick, tRows); pickNum(colPick, tCols);
    if (typeof tableGoLabel === 'function') tableGoLabel();
    openSheet(tableSheet);
    return true;
  }
  function makeTable(rows, cols) {
    const wrap = document.createElement('div');
    wrap.className = 'tableblock';
    wrap.contentEditable = 'false';
    const sc = document.createElement('div'); sc.className = 'tbl__scroll';
    const tb = document.createElement('table'); tb.className = 'tbl';
    /* the first row is a real header row: it says what each column holds */
    const head = document.createElement('thead');
    const hr = document.createElement('tr');
    for (let c = 0; c < cols; c++) {
      const th = document.createElement('th');
      th.contentEditable = 'true';
      th.setAttribute('scope', 'col');
      hr.appendChild(th);
    }
    head.appendChild(hr);
    tb.appendChild(head);
    const body = document.createElement('tbody');
    for (let r = 1; r < Math.max(rows, 2); r++) {
      const tr = document.createElement('tr');
      for (let c = 0; c < cols; c++) {
        const td = document.createElement('td');
        td.contentEditable = 'true';
        tr.appendChild(td);
      }
      body.appendChild(tr);
    }
    tb.appendChild(body); sc.appendChild(tb);
    wrap.appendChild(sc);
    attachTableBar(wrap);
    return wrap;
  }
  function attachTableBar(wrap) {
    if (!wrap || wrap.querySelector(':scope > .tblbar')) return;
    const bar = document.createElement('div'); bar.className = 'tblbar';
    bar.innerHTML = '<span class="tblbar__acts">' +
      '<span class="tblbar__pair">' +
      '<button class="tblb" data-t="rowadd" type="button" title="' + t('صف جديد', 'New row') + '">\u200f+ ' + t('صف', 'row') + '</button>' +
      '<button class="tblb" data-t="rowdel" type="button" title="' + t('شيل صف', 'Remove row') + '">\u200f\u2212 ' + t('صف', 'row') + '</button>' +
      '</span>' +
      '<span class="tblbar__pair">' +
      '<button class="tblb" data-t="coladd" type="button" title="' + t('عمود جديد', 'New column') + '">\u200f+ ' + t('عمود', 'col') + '</button>' +
      '<button class="tblb" data-t="coldel" type="button" title="' + t('شيل عمود', 'Remove column') + '">\u200f\u2212 ' + t('عمود', 'col') + '</button>' +
      '</span>' +
      '<span class="tblbar__pair">' +
      '<button class="tblb" data-t="colour" type="button">' + t('لون', 'Colour') + '</button>' +
      '<button class="tblb tblb--del" data-t="del" type="button" aria-label="' + t('شيل الجدول', 'Remove table') + '">\u00d7</button>' +
      '</span></span>' +
      '<span class="tblbar__sw" hidden>' +
      '<button class="tblsw" data-c="#C4712A" style="--sw:#C4712A" type="button" aria-label="orange"></button>' +
      '<button class="tblsw" data-c="#8A3B2E" style="--sw:#8A3B2E" type="button" aria-label="deep red"></button>' +
      '<button class="tblsw" data-c="#7C746A" style="--sw:#7C746A" type="button" aria-label="grey"></button>' +
      '<button class="tblsw" data-c="#2A241C" style="--sw:#2A241C" type="button" aria-label="charcoal"></button>' +
      '<button class="tblsw tblsw--none" data-c="" type="button">' + t('بلا', 'Clear') + '</button>' +
      '<span class="tblbar__sep" aria-hidden="true"></span>' +
      '<button class="tblb" data-t="back" type="button">' + t('رجوع', 'Back') + '</button></span>';
    wrap.appendChild(bar);
  }
  function fitTable(el) {
    if (!el) return;
    /* rows are whole rules and the strip is 0 or one rule, so the block lands on the rhythm by itself */
    el.style.minHeight = '';
  }
  function tblOp(wrap, op) {
    const body = wrap.querySelector('tbody');
    if (!body) return;
    let cell = wrap._cell;
    if (!cell || !wrap.contains(cell)) cell = body.querySelector('td');
    const tr = cell.closest('tr');
    const idx = [...tr.children].indexOf(cell);
    if (op === 'rowadd') {
      const nr = tr.cloneNode(true);
      [...nr.children].forEach(td => { td.innerHTML = ''; td.style.background = ''; });
      tr.after(nr);
    } else if (op === 'rowdel') {
      if (body.children.length > 1) tr.remove();
      else toast(t('الجدول لازم يفضل فيه صف.', 'A table needs at least one row.'));
    } else if (op === 'coladd') {
      [...wrap.querySelectorAll('tr')].forEach(r => {
        const c = document.createElement(r.closest('thead') ? 'th' : 'td');
        c.contentEditable = 'true';
        if (r.closest('thead')) c.setAttribute('scope', 'col');
        if (r.children[idx]) r.children[idx].after(c); else r.appendChild(c);
      });
    } else if (op === 'coldel') {
      if (tr.children.length > 1) [...wrap.querySelectorAll('tr')].forEach(r => { if (r.children[idx]) r.children[idx].remove(); });
      else toast(t('الجدول لازم يفضل فيه عمود.', 'A table needs at least one column.'));
    }
    wrap._cell = null;
    fitTable(wrap);
    changed();
    setTimeout(tblFades, 60);
  }
  if (rowPick) rowPick.addEventListener('click', e => { const b = e.target.closest('.numb'); if (b) { tRows = +b.dataset.n; pickNum(rowPick, tRows); } });
  if (colPick) colPick.addEventListener('click', e => { const b = e.target.closest('.numb'); if (b) { tCols = +b.dataset.n; pickNum(colPick, tCols); } });
  function tableGoLabel() {
    if (!tableGo) return;
    const sp = tableGo.querySelector('span') || tableGo;
    sp.textContent = t('حطي جدول ' + tRows + ' × ' + tCols, 'Place a ' + tRows + ' × ' + tCols + ' table');
  }
  if (rowPick) rowPick.addEventListener('click', () => setTimeout(tableGoLabel, 0));
  if (colPick) colPick.addEventListener('click', () => setTimeout(tableGoLabel, 0));
  if (tableGo) tableGo.addEventListener('click', () => {
    closeSheet(tableSheet);
    const wrap = makeTable(tRows, tCols);
    insertBlock(wrap);
    fitTable(wrap);
    setTimeout(tblFades, 60);
    wrap.classList.add('is-active');
    const first = wrap.querySelector('td');
    if (first) placeCaret(first, true);
    changed();
  });
  function tblFades() {
    doc.querySelectorAll('.tbl__scroll').forEach(sc => {
      const max = sc.scrollWidth - sc.clientWidth;
      if (max <= 2) { sc.dataset.fade = 'none'; return; }
      const x = Math.abs(sc.scrollLeft);
      sc.dataset.fade = x <= 2 ? 'l' : x >= max - 2 ? 'r' : 'both';
    });
  }
  doc.addEventListener('scroll', e => { if (e.target.classList && e.target.classList.contains('tbl__scroll')) tblFades(); }, true);
  window.addEventListener('resize', tblFades);
  doc.addEventListener('focusin', e => {
    const w = e.target.closest && e.target.closest('.tableblock');
    doc.querySelectorAll('.tableblock.is-active').forEach(x => { if (x !== w) x.classList.remove('is-active'); });
    if (w) { w.classList.add('is-active'); w._cell = e.target.closest('td') || w._cell; }
    tblFades();
  });
  doc.addEventListener('click', e => {
    const tb = e.target.closest && e.target.closest('.tblb');
    if (tb) {
      const w = tb.closest('.tableblock');
      const op = tb.dataset.t;
      if (op === 'del') { pushSnap(); w.remove(); changed(); return; }
      if (op === 'colour') { const sw = w.querySelector('.tblbar__sw'), ac = w.querySelector('.tblbar__acts'); sw.hidden = false; ac.hidden = true; return; }
      if (op === 'back') { const sw = w.querySelector('.tblbar__sw'), ac = w.querySelector('.tblbar__acts'); sw.hidden = true; ac.hidden = false; return; }
      pushSnap(); tblOp(w, op); return;
    }
    const sw = e.target.closest && e.target.closest('.tblsw');
    if (sw) {
      const w = sw.closest('.tableblock');
      const cell = w._cell || w.querySelector('td');
      if (cell) { pushSnap(); cell.style.background = sw.dataset.c ? hexA(sw.dataset.c, 0.3) : ''; changed(); }
      return;
    }
    if (!(e.target.closest && e.target.closest('.tableblock'))) {
      doc.querySelectorAll('.tableblock.is-active').forEach(x => x.classList.remove('is-active'));
    }
  });

  /* ---------------- click anywhere on the page, not only on the text ---------------- */
  /* a click under the last line, or in the empty part of the page, used to do nothing at all:
     the caret stayed where it was until she typed. It now lands on the nearest line. */
  if (notePaper) {
    notePaper.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const t = e.target;
      if (!t || t.nodeType !== 1) return;
      if (doc.contains(t)) return;                       /* a click on the text itself */
      if (t.closest('textarea,input,button,a,select,.pdfcard,.shapewrap,.tbl__scroll,.rm,.rz,.shapebar,.tblbar,.inklayer')) return;
      if (t.closest('.pg__margin')) return;              /* the margin note keeps its own caret */
      const body = doc.parentElement;
      if (!body || !body.contains(t)) return;
      const last = doc.lastElementChild;
      e.preventDefault();
      if (last) {
        const r = document.createRange();
        r.selectNodeContents(last);
        r.collapse(false);
        const s = window.getSelection();
        s.removeAllRanges(); s.addRange(r);
      }
      doc.focus({ preventScroll: true });
    });
  }

  /* ---------------- save / save as ---------------- */
  const saveAsBtn = $('#saveAs'), saveSheet = $('#saveSheet'), saveName = $('#saveName'),
        fmtList = $('#fmtList'), saveGo = $('#saveGo');
  let saveFmt = 'note';

  function noteBaseName() {
    const ttl = noteTitle.value.trim();
    if (ttl) return ttl;
    const d = new Date();
    const md = d.getDate() + '-' + (d.getMonth() + 1);
    return t('نوتة ' + md, 'Note ' + md);
  }
  function pickFmt(f) {
    saveFmt = f;
    if (!fmtList) return;
    [...fmtList.querySelectorAll('.fmt')].forEach(b => {
      const on = b.dataset.fmt === f;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    });
  }
  function openSaveAs() {
    if (!saveSheet) return;
    saveName.value = noteBaseName();
    pickFmt('note');
    openSheet(saveSheet);
    setTimeout(() => { try { saveName.focus({ preventScroll: true }); saveName.select(); } catch (e) {} }, 140);
  }
  if (saveAsBtn) saveAsBtn.addEventListener('click', openSaveAs);
  if (fmtList) fmtList.addEventListener('click', e => { const b = e.target.closest('.fmt'); if (b) pickFmt(b.dataset.fmt); });
  if (saveState) saveState.addEventListener('click', () => {
    clearTimeout(saveTimer);
    dirty = false;
    saveState.classList.remove('is-saving');
    saveState.classList.add('is-saved');
    saveLabel.textContent = t('محفوظ', 'Saved');
    commitNote();
    toast(t('اتحفظت.', 'Saved.'));
  });

  const safeFile = n => (n || 'note').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'note';
  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function b64ToBytes(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function abToB64(buf) {
    const bytes = new Uint8Array(buf);
    let out = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) out += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(out);
  }

  /* fonts: only the families the note actually uses, embedded so the picture keeps its letterforms */
  const FONT_CSS_FILES = ['assets/fonts/gf.css', 'assets/fonts/extra.css'];
  const AR_FAMILIES = /^(amiri|ibm plex sans arabic|cairo|reem kufi|aref ruqaa)$/i;
  let fontCssCache = null;
  async function embeddedFontCss() {
    if (fontCssCache) return fontCssCache;
    const used = new Set();
    [notePaper, ...notePaper.querySelectorAll('*')].forEach(el => {
      (getComputedStyle(el).fontFamily || '').split(',').forEach(f => {
        const n = f.trim().replace(/^["']|["']$/g, '');
        if (n) used.add(n);
      });
    });
    const want = [...used].filter(f => AR_FAMILIES.test(f));
    let out = '';
    for (const href of FONT_CSS_FILES) {
      let css = '';
      try { css = await (await fetch(href, { cache: 'force-cache' })).text(); } catch (e) { continue; }
      const blocks = css.match(/@font-face\s*\{[^}]*\}/g) || [];
      for (const blk of blocks) {
        const fam = ((blk.match(/font-family:\s*['"]?([^;'"]+)/) || [])[1] || '').trim();
        if (!fam || !want.some(w => w.toLowerCase() === fam.toLowerCase())) continue;
        const ur = (blk.match(/unicode-range:\s*([^;}]+)/) || [])[1] || '';
        if (ur && !/U\+0600-06FF|U\+0000-00FF/i.test(ur)) continue;
        const m = blk.match(/url\(([^)]+)\)/);
        if (!m) continue;
        const file = m[1].replace(/["']/g, '').trim().replace(/^.*\//, '');
        try {
          const buf = await (await fetch('assets/fonts/' + file, { cache: 'force-cache' })).arrayBuffer();
          out += blk.replace(/url\([^)]+\)/, 'url(data:font/woff2;base64,' + abToB64(buf) + ')');
        } catch (e) {}
      }
    }
    fontCssCache = out;
    return out;
  }

  /* render the paper to a canvas: clone, freeze every computed style, draw through an svg image */
  async function renderPageCanvas(scale) {
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
    const src = notePaper;
    const W = Math.round(src.getBoundingClientRect().width);
    /* the page clips what is written past its bottom edge: the file gets the whole note */
    const H = Math.round(Math.max(src.offsetHeight, src.scrollHeight));
    if (!W || !H) throw new Error('empty page');
    const clone = src.cloneNode(true);
    const osrc = [src, ...src.querySelectorAll('*')];
    const odst = [clone, ...clone.querySelectorAll('*')];
    const n = Math.min(osrc.length, odst.length);
    for (let i = 0; i < n; i++) {
      const cs = getComputedStyle(osrc[i]);
      let txt = '';
      for (let k = 0; k < cs.length; k++) {
        const prop = cs[k];
        if (prop === 'cursor' || prop === 'pointer-events' || prop === 'user-select' || prop === '-webkit-user-select') continue;
        txt += prop + ':' + cs.getPropertyValue(prop) + ';';
      }
      try { odst[i].style.cssText = txt; } catch (e) {}
    }
    clone.querySelectorAll('.rm,.rz,.shapebar,.tblbar').forEach(el => el.remove());
    /* wide tables: shrink to the page instead of cutting them off */
    const srcScroll = [...src.querySelectorAll('.tbl__scroll')];
    const dstScroll = [...clone.querySelectorAll('.tbl__scroll')];
    srcScroll.forEach((el, i) => {
      const d = dstScroll[i];
      if (!d) return;
      d.style.overflow = 'visible';
      d.style.maskImage = 'none';
      d.style.webkitMaskImage = 'none';
      const tb = d.querySelector('table');
      const avail = el.clientWidth, full = el.scrollWidth;
      if (!tb || !avail || full <= avail + 1) return;
      const k = avail / full;
      tb.style.transform = 'scale(' + k + ')';
      tb.style.transformOrigin = 'top right';
      tb.style.width = full + 'px';
      d.style.height = Math.round(tb.offsetHeight * k) + 'px';
    });
    clone.querySelectorAll('textarea').forEach(ta => {
      const d = document.createElement('div');
      d.className = ta.className + ' mnote-out';
      d.style.cssText = ta.style.cssText;
      d.textContent = ta.value;
      ta.replaceWith(d);
    });
    const root = document.createElement('div');
    root.setAttribute('dir', 'rtl');
    root.style.cssText = 'width:' + W + 'px;height:' + H + 'px;margin:0;padding:0;overflow:hidden;';
    clone.style.width = W + 'px';
    clone.style.height = H + 'px';
    clone.style.margin = '0';
    const styleEl = document.createElement('style');
    styleEl.textContent = await embeddedFontCss();
    root.appendChild(styleEl);
    root.appendChild(clone);

    const xml = new XMLSerializer().serializeToString(root);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + xml + '</foreignObject></svg>';
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('svg render failed'));
      im.src = url;
    });
    let sc = scale || 3;
    const maxPx = 36e6;
    if (W * sc * H * sc > maxPx) sc = Math.max(1, Math.sqrt(maxPx / (W * H)));
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * sc);
    cv.height = Math.round(H * sc);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#F7F1E4';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    cv.dataset.cssW = W;
    cv.dataset.cssH = H;
    cv.dataset.svgLen = svg.length;
    return cv;
  }
  function canvasBlob(cv, type, q) {
    return new Promise(res => cv.toBlob(b => res(b), type, q));
  }
  /* the note as a pdf: as many A4 pages as it needs, not one endless sheet */
  function pdfFromCanvas(cv) {
    const wCss = +cv.dataset.cssW || cv.width, hCss = +cv.dataset.cssH || cv.height;
    const wPt = (wCss * 72 / 96), hPt = (hCss * 72 / 96);
    const pageH = wPt * 297 / 210;                    /* A4 shape, as wide as her sheet */
    const pxPerPt = cv.height / hPt;
    const bandPx = Math.max(1, Math.round(pageH * pxPerPt));
    /* where her lines start and end, in the picture's pixels: a page may only be
       cut in a gap between two lines, never through one */
    const gaps = (() => {
      const paper = document.getElementById('notePaper');
      const doc = document.getElementById('noteText');
      if (!paper || !doc) return [];
      const pr = paper.getBoundingClientRect();
      if (!pr.height) return [];
      const k = cv.height / pr.height;
      /* the real line boxes: every text node hands back one box per line it occupies,
         so it does not matter whether a line is its own block or inside one big span */
      const rects = [];
      const walk = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT, null);
      let tn;
      while ((tn = walk.nextNode())) {
        if (!tn.nodeValue || !tn.nodeValue.trim()) continue;
        if (tn.parentElement && tn.parentElement.closest('.inklayer,.rm,.rz,.shapebar,.tblbar,.code__bar')) continue;
        const rg = document.createRange();
        rg.selectNodeContents(tn);
        for (const r of rg.getClientRects()) {
          if (r.height > 0 && r.width > 0) rects.push([(r.top - pr.top) * k, (r.bottom - pr.top) * k]);
        }
      }
      rects.sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const r of rects) {
        const last = merged[merged.length - 1];
        if (last && r[0] <= last[1] + 0.5) last[1] = Math.max(last[1], r[1]);
        else merged.push([r[0], r[1]]);
      }
      const out = [];
      for (let i = 1; i < merged.length; i++) {
        if (merged[i][0] - merged[i - 1][1] > 1) out.push((merged[i][0] + merged[i - 1][1]) / 2);
      }
      return out;
    })();
    const cuts = [0];
    while (cuts[cuts.length - 1] < cv.height - 1) {
      const start = cuts[cuts.length - 1];
      const ideal = Math.min(cv.height, start + bandPx);
      let cut = ideal;
      if (ideal < cv.height) {
        /* the closest gap to the ideal cut, as long as the page keeps most of its height */
        let best = -1, bestD = Infinity;
        for (const g of gaps) {
          if (g <= start + bandPx * 0.55 || g > ideal) continue;
          const d = ideal - g;
          if (d < bestD) { bestD = d; best = g; }
        }
        if (best > 0) cut = Math.round(best);
      }
      if (cut <= start) cut = ideal;
      cuts.push(cut);
    }
    const pageCount = cuts.length - 1;
    const enc = str => new TextEncoder().encode(str);
    const parts = [];
    let len = 0;
    const push = u => { parts.push(u); len += u.length; };
    const offsets = [];
    push(enc('%PDF-1.4\n'));
    const obj = (num, head, stream) => {
      offsets[num] = len;
      push(enc(num + ' 0 obj\n' + head + '\n'));
      if (stream) { push(enc('stream\n')); push(stream); push(enc('\nendstream\n')); }
      push(enc('endobj\n'));
    };
    const kids = [];
    for (let i = 0; i < pageCount; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pageCount + ' >>');
    for (let i = 0; i < pageCount; i++) {
      const pageNum = 3 + i * 3, contentNum = 4 + i * 3, imgNum = 5 + i * 3;
      /* the slice of the sheet that belongs on this page */
      const top = cuts[i];
      const bandH = Math.max(1, cuts[i + 1] - top);
      const bc = document.createElement('canvas');
      bc.width = cv.width; bc.height = bandH;
      const bx = bc.getContext('2d');
      bx.fillStyle = '#F7F1E4';
      bx.fillRect(0, 0, bc.width, bc.height);
      bx.drawImage(cv, 0, top, cv.width, bandH, 0, 0, cv.width, bandH);
      const b64 = bc.toDataURL('image/jpeg', 0.92).split(',')[1];
      const img = b64ToBytes(b64);
      const bandPt = bandH / pxPerPt;
      const y = pageH - bandPt;
      obj(pageNum, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wPt.toFixed(2) + ' ' + pageH.toFixed(2) + '] ' +
          '/Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> >> /Contents ' + contentNum + ' 0 R >>');
      /* the page is her paper colour all the way down, not white below the last lines */
      const bg = 'q\n0.969 0.945 0.894 rg\n0 0 ' + wPt.toFixed(2) + ' ' + pageH.toFixed(2) + ' re\nf\nQ\n';
      const content = bg + 'q\n' + wPt.toFixed(2) + ' 0 0 ' + bandPt.toFixed(2) + ' 0 ' + y.toFixed(2) + ' cm\n/Im0 Do\nQ\n';
      obj(contentNum, '<< /Length ' + content.length + ' >>', enc(content));
      obj(imgNum, '<< /Type /XObject /Subtype /Image /Width ' + bc.width + ' /Height ' + bc.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.length + ' >>', img);
    }
    const total = 2 + pageCount * 3;
    const xref = len;
    let x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
    for (let i = 1; i <= total; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    push(enc(x));
    push(enc('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'));
    const out = new Uint8Array(len);
    let o = 0;
    parts.forEach(p => { out.set(p, o); o += p.length; });
    return out;
  }
  window.HameshiPdf = pdfFromCanvas;
  /* the note as plain text, the way she wrote it: one line per line, a tab between cells */
  function noteAsText() {
    const clone = notePaper.cloneNode(true);
    clone.querySelectorAll('.rm,.rz,.shapebar,.tblbar,.code__bar,.inklayer').forEach(el => el.remove());
    clone.querySelectorAll('textarea').forEach(ta => { ta.replaceWith(document.createTextNode(ta.value)); });
    clone.querySelectorAll('img').forEach(im => im.replaceWith(document.createTextNode('[صورة]')));
    let html = clone.innerHTML;
    html = html.replace(/<br\s*\/?>/gi, '\n')
               .replace(/<\/t[dh]>/gi, '\t')
               .replace(/<\/(div|p|li|h[1-6]|pre|tr|blockquote)>/gi, '\n');
    const box = document.createElement('div');
    box.innerHTML = html;
    let txt = (box.textContent || '').replace(/\u200b/g, '')
      .replace(/[ \t]+\n/g, '\n').replace(/\t+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return txt + '\n';
  }

  let usePicker = false;
  const savePick = $('#savePick');
  if (savePick) savePick.addEventListener('click', () => { usePicker = true; saveGo.click(); });

  if (saveGo) saveGo.addEventListener('click', async () => {
    const name = (saveName.value || '').trim() || noteBaseName();
    /* the name belongs to the file, never to the note: exporting must not rename her note */
    commitNote();
    if (saveFmt === 'note') {
      usePicker = false;
      closeSheet(saveSheet);
      toast(t('اتحفظت باسم «' + name + '».', 'Saved as “' + name + '”.'));
      return;
    }
    const pick = usePicker;
    usePicker = false;
    const label = saveGo.querySelector('span');
    const was = label.textContent;
    saveGo.disabled = true;
    label.textContent = t('بيتحضّر…', 'Preparing…');
    const files = window.HameshiExportFiles;
    const fname = safeFile(name);
    const ext = { png: '.png', pdf: '.pdf', word: '.docx', txt: '.txt' }[saveFmt] || '.txt';
    try {
      let res = null;
      if (saveFmt === 'txt') {
        const bytes = new TextEncoder().encode(noteAsText());
        res = files ? await files.saveAs(bytes, fname + '.txt', 'txt', { picker: pick }) : null;
        if (!res) { downloadBlob(new Blob([bytes], { type: 'text/plain;charset=utf-8' }), fname + '.txt'); res = { where: 'downloads', name: fname + '.txt' }; }
      } else if (saveFmt === 'word') {
        const bytes = await files.docxFromNote(doc, name, { inkLayer: document.getElementById('inkLayer') });
        res = await files.saveAs(bytes, fname + '.docx', 'word', { picker: pick });
      } else if (saveFmt === 'png') {
        const cv = await renderPageCanvas(3);
        const blob = await canvasBlob(cv, 'image/png');
        res = await files.saveAs(blob, fname + '.png', 'png', { picker: pick });
      } else {
        const cv = await renderPageCanvas(3);
        const pdf = pdfFromCanvas(cv);
        res = await files.saveAs(new Blob([pdf], { type: 'application/pdf' }), fname + '.pdf', 'pdf', { picker: pick });
      }
      closeSheet(saveSheet);
      const file = (res && res.name) || (fname + ext);
      if (res && res.where === 'chosen') {
        toast(t('الملف اتحفظ في المكان اللي اخترتيه — ' + file, 'Saved where you chose — ' + file));
      } else if (res && res.cancelled) {
        toast(t('لغيتي اختيار المكان، فالملف نزل في التنزيلات — ' + file, 'No folder picked, so it went to Downloads — ' + file));
      } else if (res && res.failed) {
        toast(t('مقدرتش أكتب في المكان ده، فالملف نزل في التنزيلات — ' + file, 'Could not write there, so it went to Downloads — ' + file));
      } else {
        toast(t('الملف نزل في التنزيلات — ' + file, 'Saved to Downloads — ' + file));
      }
    } catch (err) {
      console.error(err);
      toast(t('مش قادر أطلع الملف ده. جرّب تاني.', 'Could not make that file. Try again.'));
    } finally {
      saveGo.disabled = false;
      label.textContent = was;
    }
  });
  window.HameshiExport = { renderPageCanvas, pdfFromCanvas, embeddedFontCss, canvasBlob };

  /* ---------------- demo helpers (screen recording) ---------------- */
  let cursorEl = null;
  window.HameshiDemo = {
    start, 
    cursor(on) {
      if (!cursorEl) {
        cursorEl = document.createElement('div');
        cursorEl.className = 'demo-cursor';
        document.body.appendChild(cursorEl);
      }
      cursorEl.classList.toggle('is-on', !!on);
    },
    move(x, y) {
      if (!cursorEl) return;
      cursorEl.style.left = x + 'px';
      cursorEl.style.top = y + 'px';
    },
    down(v) { if (cursorEl) cursorEl.classList.toggle('is-down', !!v); },
    box(sel, i) {
      const els = $$(sel);
      const el = els[i || 0];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, top: r.top, left: r.left };
    }
  };
})();
