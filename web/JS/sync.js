/* Hameshi sync: server notes when signed in, local copy as fallback. */
(function () {
  const csrf = () => (document.cookie.match(/csrftoken=([^;]+)/) || [])[1] || '';
  /* per-note bookkeeping lives here, not on the note: one save in flight per note,
     one revision retry, and at most one copy ever made from a conflict */
  const inflight = new Map(), queued = new Map(), retried = new Set(), forked = new Set();
  /* notes the server says are deleted: nothing on this device may bring them back */
  const dead = new Set();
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
        /* a cache written under another account is never read, merged or pushed */
        const key = 'u:' + ((this.user && this.user.username) || '');
        const boot = window.HameshiBoot;
        const fresh = boot && !boot.owner();
        if (boot && key !== 'u:') {
          if (boot.owner() && boot.owner() !== key) boot.reset(key);
          else boot.stamp(key);
        }
        (data.deleted || []).forEach(id => dead.add(id));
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
            if (!srv) {
              /* she deleted it somewhere else: the delete wins over this device's copy */
              if (dead.has(l.id)) { api.dropLocal(l.id); return; }
              /* never write a note this account does not already have: it may belong to someone else */
              if (!fresh) { byId.set(l.id, l); api.save(l, true); }
              return;
            }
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
      dead.add(id);
      if (!this.enabled) return;
      try { await fetch('/api/notes/' + encodeURIComponent(id) + '/', { method: 'DELETE', credentials: 'same-origin', headers: { 'X-CSRFToken': csrf() } }); } catch (e) {}
    },
    dropLocal(id) {
      dead.add(id);
      if (window.HameshiBoot && window.HameshiBoot.drop) window.HameshiBoot.drop(id);
    },
    conflict(note) {
      /* a stale revision must never multiply rows: one copy per note, ever */
      if (forked.has(note.id)) return;
      forked.add(note.id);
      this.fork(note);
    },
    async fork(note) {
      /* two copies disagree: the server keeps the newer one, and her copy is kept as its own note */
      const base = (note.title || '').trim();
      const copy = {
        id: 'n' + Date.now().toString(36) + 'c',
        title: base ? base + ' — نسخة' : (document.documentElement.lang === 'en' ? 'Copy' : 'نسخة'),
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
        if (r.status === 404) { this.dropLocal(note.id); return note; }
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
    save(note, quiet) {
      if (!this.enabled || !note) return Promise.resolve(false);
      const id = note.id;
      /* never two writes of the same note at once: the second would carry a stale revision */
      if (inflight.has(id)) { queued.set(id, quiet); return inflight.get(id); }
      const p = this._save(note, quiet).finally(() => {
        inflight.delete(id);
        if (queued.has(id)) { const q = queued.get(id); queued.delete(id); this.save(note, q); }
      });
      inflight.set(id, p);
      return p;
    },
    async _save(note, quiet) {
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
        if (r.status === 409) {
          const j = await r.json().catch(() => null);
          if (j && j.deleted) {
            /* the server has it as deleted: drop this copy instead of resurrecting it */
            this.dropLocal(note.id);
            this.pending.delete(note.id);
            if (window.HameshiSyncUI) window.HameshiSyncUI.fail('الملاحظة دي اتمسحت من جهاز تاني');
            return false;
          }
          /* take the server's revision and send her copy once more before keeping a duplicate */
          const srv = j && j.server;
          if (srv && srv.rev) {
            note.rev = srv.rev;
            if (!retried.has(note.id)) { retried.add(note.id); return this._save(note, quiet); }
          }
          this.conflict(note);
          return false;
        }
        if (!r.ok) throw new Error('http ' + r.status);
        const j = await r.json();
        if (j && j.rev) note.rev = j.rev;
        retried.delete(note.id);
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
