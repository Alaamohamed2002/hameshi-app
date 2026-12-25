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

  if (grid) {
    grid.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.nact') : null;
      if (!btn) return;
      e.preventDefault();
      var card = btn.closest('.ncard');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var act = btn.getAttribute('data-act');

      if (act === 'purge' && !window.confirm(T('Delete this note for ever? This cannot be undone.'))) return;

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
    });
  }

  var empty = document.getElementById('btnEmpty');
  if (empty) {
    empty.addEventListener('click', function () {
      if (!window.confirm(T('Empty the trash? Every note in it is deleted for ever.'))) return;
      empty.disabled = true;
      post('/new/api/trash/empty/').then(function () {
        toast(T('Trash emptied'));
        location.reload();
      }).catch(function () {
        empty.disabled = false;
        toast(T('That did not work, try again'));
      });
    });
  }
})();
