/* هامشي — أزرار صفحات النوتات: نجمة، سلة، رجوع من السلة، حذف نهائي، وتفريغ السلة. */
(function () {
  'use strict';
  var grid = document.getElementById('grid');
  var mode = (window.NEW_NOTES && window.NEW_NOTES.mode) || 'all';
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
  function post(url) {
    return fetch(url, {
      method: 'POST',
      headers: { 'X-CSRFToken': csrf(), 'X-Requested-With': 'fetch' },
      credentials: 'same-origin'
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }
  function count() {
    var n = grid ? grid.querySelectorAll('.ncard').length : 0;
    var el = document.querySelector('.ncount');
    if (el) el.textContent = n + (n === 1 ? ' note' : ' notes');
    if (!n) location.reload();          /* آخر كارت مشي: نعرض الحالة الفاضية */
  }
  function drop(card) {
    card.classList.add('gone');
    setTimeout(function () { card.remove(); count(); }, 170);
  }

  /* تأكيد بشكل التطبيق نفسه بدل نافذة المتصفح (الإنجليزي) */
  function ask(msg, okText) {
    return new Promise(function (resolve) {
      var scrim = document.createElement('div');
      scrim.className = 'cscrim';
      scrim.innerHTML = '<div class="cbox" role="dialog" aria-modal="true">' +
        '<p class="cmsg"></p><div class="crow">' +
        '<button type="button" class="cno"></button>' +
        '<button type="button" class="cyes"></button></div></div>';
      scrim.querySelector('.cmsg').textContent = msg;
      var yes = scrim.querySelector('.cyes'), no = scrim.querySelector('.cno');
      yes.textContent = okText || T('Delete');
      no.textContent = T('Cancel');
      document.body.appendChild(scrim);
      function done(v) { scrim.parentNode && scrim.parentNode.removeChild(scrim); resolve(v); }
      yes.addEventListener('click', function () { done(true); });
      no.addEventListener('click', function () { done(false); });
      scrim.addEventListener('click', function (e) { if (e.target === scrim) done(false); });
      document.addEventListener('keydown', function esc(e) {
        if (e.key === 'Escape') { document.removeEventListener('keydown', esc); done(false); }
      });
      try { no.focus(); } catch (e) {}
    });
  }
  window.__ask = ask;

  if (grid) {
    grid.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.nact') : null;
      if (!btn) return;
      e.preventDefault();
      var card = btn.closest('.ncard');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var act = btn.getAttribute('data-act');

      if (act === 'purge' || act === 'trash') {
        var q = act === 'trash'
          ? ask(T('Move this note to the trash? You can bring it back whenever you want.'), T('Move it to the trash'))
          : ask(T('Delete this note for ever? This cannot be undone.'), T('Delete for ever'));
        q.then(function (ok) { if (ok) send(act); });
        return;
      }
      send(act);

      function send(act) {
      btn.disabled = true;
      post('/new/api/note/' + encodeURIComponent(id) + '/' + act + '/').then(function (d) {
        btn.disabled = false;
        if (act === 'fav') {
          var on = !!d.fav;
          btn.classList.toggle('on', on);
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
          if (mode === 'fav' && !on) { drop(card); toast(T('Removed from favourites')); }
          else toast(on ? T('Added to favourites') : T('Removed from favourites'));
          return;
        }
        if (act === 'trash') { drop(card); toast(T('Moved to trash')); return; }
        if (act === 'restore') { drop(card); toast(T('Note restored')); return; }
        if (act === 'purge') { drop(card); toast(T('Deleted for ever')); return; }
      }).catch(function () {
        btn.disabled = false;
        toast(T('That did not work, try again'));
      });
      }
    });
  }

  var empty = document.getElementById('btnEmpty');
  if (empty) {
    empty.addEventListener('click', function () {
      ask(T('Empty the trash? Every note in it is deleted for ever.'), T('Empty the trash')).then(function (ok) {
      if (!ok) return;
      empty.disabled = true;
      post('/new/api/trash/empty/').then(function () {
        toast(T('Trash emptied'));
        location.reload();
      }).catch(function () {
        empty.disabled = false;
        toast(T('That did not work, try again'));
      });
      });
    });
  }
})();
