/* Hameshi sync: server notes when signed in, local copy as fallback. */
(function () {
  const csrf = () => (document.cookie.match(/csrftoken=([^;]+)/) || [])[1] || '';
  const api = {
    enabled: false,
    authed: false,
    pending: new Set(),
    retryTimer: null,
    async init() {
      try {
        const r = await fetch('/api/notes/', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
        if (!r.ok) return;
        const data = await r.json();
        this.enabled = true;
        this.authed = true;
        try {
          const m = await fetch('/api/me/', { credentials: 'same-origin' });
          if (m.ok) {
            const who = await m.json();
            this.user = who;
            const btn = document.getElementById('loginBtn');
            if (btn) {
              /* the chip shows her name, never a raw handle */
              const full = (who.full || '').trim();
              if (full) {
                btn.textContent = full;
                btn.setAttribute('data-ar', full);
                btn.setAttribute('data-en', full);
              } else {
                btn.textContent = document.documentElement.lang === 'en' ? 'Account' : 'حسابي';
                btn.setAttribute('data-ar', 'حسابي');
                btn.setAttribute('data-en', 'Account');
              }
              btn.title = 'تسجيل الخروج';
              btn.setAttribute('aria-label', 'تسجيل الخروج');
              btn.classList.add('btn--who');
            }
          }
        } catch (e) {}
        const list = (data.notes || []).map(n => ({
          id: n.id, title: n.title || '', style: n.style || 'cream', at: n.at || Date.now(),
          preview: n.preview || '', rev: n.rev || 1, html: null, ink: null, margin: '',
          category: n.category || ''
        }));
        if (window.HameshiBoot) {
          const local = (window.HameshiBoot.notes() || []).slice();
          const byId = new Map(list.map(n => [n.id, n]));
          local.forEach(l => {
            if (!l || !l.id) return;
            const srv = byId.get(l.id);
            if (!srv) { byId.set(l.id, l); api.save(l, true); return; }
            const newer = (l.at || 0) > (srv.at || 0);
            if (newer && l.html !== null && l.html !== undefined) {
              l.rev = srv.rev;            /* her copy wins, and it is pushed up */
              byId.set(l.id, l);
              api.save(l, true);
            }
          });
          window.HameshiBoot.apply(Array.from(byId.values()));
        }
      } catch (e) { /* offline: the app keeps using the local copy */ }
    },
    scheduleRetry() {
      if (this.retryTimer) return;
      this.retryTimer = setTimeout(() => { this.retryTimer = null; this.flush(); }, 15000);
    },
    async flush() {
      if (!this.enabled || !this.pending.size) return;
      const all = (window.HameshiBoot && window.HameshiBoot.notes()) || [];
      for (const id of Array.from(this.pending)) {
        const n = all.find(x => x.id === id);
        if (n) await this.save(n, true);
      }
      if (!this.pending.size && window.HameshiSyncUI) window.HameshiSyncUI.ok();
    },
    async remove(id) {
      if (!this.enabled) return;
      try { await fetch('/api/notes/' + encodeURIComponent(id) + '/', { method: 'DELETE', credentials: 'same-origin', headers: { 'X-CSRFToken': csrf() } }); } catch (e) {}
    },
    conflict(note) {
      this.fork(note);
    },
    async fork(note) {
      /* two copies disagree: the server keeps the newer one, and her copy is kept as its own note */
      const copy = {
        id: 'n' + Date.now().toString(36) + 'c',
        title: ((note.title || '').trim() + ' — نسخة').trim(),
        style: note.style || 'cream',
        html: note.html || '', margin: note.margin || '', ink: note.ink || [],
        body: note.body || '', at: Date.now(), rev: null
      };
      if (window.HameshiBoot && window.HameshiBoot.add) window.HameshiBoot.add(copy);
      const ok = await this.save(copy, true);
      if (window.HameshiSyncUI) window.HameshiSyncUI.fail(ok
        ? 'نسخة أحدث · تعديلاتك في ملاحظة'
        : 'نسخة أحدث · تعديلاتك على الجهاز');
    },
    async ensure(note) {
      if (!this.enabled || !note || note.html !== null) return note;
      try {
        const r = await fetch('/api/notes/' + encodeURIComponent(note.id) + '/', { credentials: 'same-origin' });
        if (!r.ok) return note;
        const j = await r.json(), d = j.doc || {};
        note.html = d.html || '';
        note.ink = d.ink || [];
        note.margin = d.margin || '';
        note.title = j.title || note.title;
        note.category = j.category || note.category || '';
        note.rev = j.rev || note.rev;
        if (window.HameshiBoot) window.HameshiBoot.replace(note);
      } catch (e) {}
      return note;
    },
    async save(note, quiet) {
      if (!this.enabled || !note) return false;
      try {
        const body = JSON.stringify({
          client_id: note.id, title: note.title || '', style: note.style || 'cream', category: note.category || '',
          base_rev: note.rev || null,
          doc: { v: 1, html: note.html || '', margin: note.margin || '', ink: note.ink || [] }
        });
        const r = await fetch('/api/notes/', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrf() }, body
        });
        if (r.status === 409) { this.conflict(note); return false; }
        if (!r.ok) throw new Error('http ' + r.status);
        const j = await r.json();
        if (j && j.rev) note.rev = j.rev;
        this.pending.delete(note.id);
        if (!quiet && window.HameshiSyncUI) window.HameshiSyncUI.ok();
        return true;
      } catch (e) {
        this.pending.add(note.id);
        this.scheduleRetry();
        if (window.HameshiSyncUI) window.HameshiSyncUI.fail();
        return false;
      }
    }
  };
  window.HameshiSync = api;
  window.addEventListener('online', () => { api.flush(); });
  document.addEventListener('DOMContentLoaded', () => api.init());
})();
