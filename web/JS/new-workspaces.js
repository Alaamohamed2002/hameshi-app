/* هامشي — مساحات العمل: تغيير الاسم في مكانه، والحذف بتأكيد. */
(function () {
  'use strict';
  var grid = document.getElementById('wsGrid');
  var toastEl = document.getElementById('toast');

  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }
  function post(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf(), 'X-Requested-With': 'fetch' },
      credentials: 'same-origin',
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); });
  }
  function recount() {
    var n = grid ? grid.querySelectorAll('.wcard').length : 0;
    var el = document.querySelector('.ncount');
    if (el) el.textContent = n + (n === 1 ? ' workspace' : ' workspaces');
    if (!n) location.reload();
  }

  /* ---------- الشريط الجانبي يواكب الصفحة من غير إعادة تحميل ---------- */
  function sidebarRow(name) {
    var rows = document.querySelectorAll('.sb .tree .row');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].textContent.trim() === name) return rows[i];
    }
    return null;
  }
  function sidebarRename(from, to) {
    var row = sidebarRow(from);
    if (!row) return;
    var label = row.querySelector('span b') || row.querySelector('span');
    if (label) label.textContent = to;
    row.setAttribute('title', to);
    row.setAttribute('href', '/new/workspace/' + encodeURIComponent(to) + '/');
  }
  function sidebarRemove(name) {
    var row = sidebarRow(name);
    if (row) row.remove();
  }

  /* ---------- تغيير الاسم في مكانه ---------- */
  function startRename(card) {
    if (card.querySelector('.wedit')) return;
    var open = card.querySelector('.wopen');
    var name = card.querySelector('.wname').textContent.trim();
    var acts = card.querySelector('.wacts');
    open.style.display = 'none';
    acts.style.display = 'none';

    var wrap = document.createElement('div');
    wrap.className = 'wedit';
    var input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 60;
    input.value = name;
    input.setAttribute('aria-label', 'Workspace name');
    var save = document.createElement('button');
    save.type = 'button'; save.className = 'save'; save.textContent = T('Save');
    var cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'cancel'; cancel.textContent = T('Cancel');
    wrap.appendChild(input); wrap.appendChild(save); wrap.appendChild(cancel);
    card.appendChild(wrap);
    input.focus(); input.select();

    function finish() { wrap.remove(); open.style.display = ''; acts.style.display = ''; }
    function commit() {
      var val = (input.value || '').trim();
      if (!val || val === name) { finish(); return; }
      save.disabled = true;
      post('/new/api/workspace/' + card.getAttribute('data-id') + '/rename/', { name: val }).then(function (r) {
        save.disabled = false;
        if (r.ok) {
          card.querySelector('.wname').textContent = r.d.name;
          open.setAttribute('href', '/new/workspace/' + encodeURIComponent(r.d.name) + '/');
          sidebarRename(name, r.d.name);
          finish();
          toast(T('Workspace renamed'));
        } else if (r.d && r.d.error === 'exists') {
          toast(T('You already have a workspace with that name'));
        } else {
          toast(T('Could not rename it, try again'));
        }
      }).catch(function () { save.disabled = false; toast(T('Could not rename it, try again')); });
    }
    save.addEventListener('click', commit);
    cancel.addEventListener('click', finish);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
    });
  }

  if (grid) {
    grid.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.nact') : null;
      if (!btn) return;
      e.preventDefault();
      var card = btn.closest('.wcard');
      if (!card) return;
      var act = btn.getAttribute('data-act');

      if (act === 'rename') { startRename(card); return; }

      if (act === 'delete') {
        var name = card.querySelector('.wname').textContent.trim();
        if (!window.confirm(T('Delete the workspace') + ' "' + name + '"? ' + T('The notes inside it stay, they just lose their workspace.'))) return;
        btn.disabled = true;
        post('/new/api/workspace/' + card.getAttribute('data-id') + '/delete/').then(function (r) {
          if (!r.ok) throw new Error('http');
          card.classList.add('gone');
          sidebarRemove(name);
          setTimeout(function () { card.remove(); recount(); }, 170);
          toast(T('Workspace deleted, its notes are still there'));
        }).catch(function () { btn.disabled = false; toast(T('Could not delete it, try again')); });
      }
    });
  }

  /* فتح الصفحة ومعاها #new: المؤشر يروح على اسم المساحة الجديدة */
  var input = document.getElementById('wsName');
  if (input) {
    if (location.hash === '#new') input.focus();
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); input.form.submit(); }
    });
  }
})();
