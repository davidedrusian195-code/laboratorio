// Sincronizzazione dei progressi tra dispositivi tramite un Gist privato su GitHub.
// Ogni chiave "lab:*" ha un orario di modifica; vince la modifica più recente.
// La chiave GitHub resta solo su questo dispositivo (non viene sincronizzata).
const API = 'https://api.github.com';
const FILE = 'laboratorio-progressi.json';
const DESC = 'Laboratorio – progressi (sincronizzazione automatica, non modificare)';
const K_TOKEN = 'labsync:token', K_GIST = 'labsync:gist', K_META = 'labsync:meta', K_LAST = 'labsync:last';

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const meta = () => { try { return JSON.parse(ls.get(K_META) || '{}'); } catch (e) { return {}; } };
const saveMeta = m => ls.set(K_META, JSON.stringify(m));

let timer = null, busy = null, listeners = new Set(), state = { status: 'off', at: null, error: '' };
function emit(patch) { Object.assign(state, patch); for (const f of listeners) try { f({ ...state }); } catch (e) {} }

export const sync = {
  configured: () => !!ls.get(K_TOKEN),
  state: () => ({ ...state }),
  onChange(f) { listeners.add(f); return () => listeners.delete(f); },
  onRemote: null, // chiamata quando arrivano dati da un altro dispositivo

  // Chiamata dallo store a ogni modifica di una chiave lab:*
  touch(key) {
    const m = meta(); m[key] = Date.now(); saveMeta(m);
    if (this.configured()) { clearTimeout(timer); timer = setTimeout(() => this.run(), 4000); }
  },

  async connect(token) {
    token = String(token || '').trim();
    if (!token) throw new Error('Incolla la chiave.');
    const r = await fetch(API + '/gists?per_page=100', { headers: hdr(token) });
    if (r.status === 401) throw new Error('Chiave non valida o scaduta.');
    if (r.status === 403) throw new Error('La chiave non ha il permesso "Gists: Read and write".');
    if (!r.ok) throw new Error('GitHub ha risposto con errore ' + r.status + '.');
    const list = await r.json();
    const found = list.find(g => g.files && g.files[FILE]);
    ls.set(K_TOKEN, token);
    if (found) {
      ls.set(K_GIST, found.id);
      // Dispositivo appena collegato: i progressi online prevalgono su quelli locali.
      const remote = await readGist(token, found.id);
      const applied = applyRemote(remote, true);
      await this.run();
      return { existing: true, applied };
    }
    ls.del(K_GIST);
    await this.run();
    return { existing: false, applied: 0 };
  },

  disconnect() { ls.del(K_TOKEN); ls.del(K_GIST); ls.del(K_LAST); emit({ status: 'off', at: null, error: '' }); },

  // Scarica, unisce, ricarica. Restituisce quante chiavi sono arrivate dagli altri dispositivi.
  run() {
    if (busy) return busy;
    busy = (async () => {
      const token = ls.get(K_TOKEN);
      if (!token) { emit({ status: 'off' }); return 0; }
      if (navigator.onLine === false) { emit({ status: 'offline' }); return 0; }
      emit({ status: 'syncing', error: '' });
      try {
        let id = ls.get(K_GIST), remote = { v: 1, data: {} };
        if (id) {
          try { remote = await readGist(token, id); }
          catch (e) { if (e.code === 404) { ls.del(K_GIST); id = null; } else throw e; }
        }
        const applied = applyRemote(remote, false);
        const merged = localSnapshot();
        const same = JSON.stringify(sortObj(merged.data)) === JSON.stringify(sortObj(remote.data || {}));
        if (!id) {
          const r = await fetch(API + '/gists', { method: 'POST', headers: hdr(token, true),
            body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: JSON.stringify(merged) } } }) });
          if (!r.ok) throw httpErr(r.status);
          ls.set(K_GIST, (await r.json()).id);
        } else if (!same) {
          const r = await fetch(API + '/gists/' + id, { method: 'PATCH', headers: hdr(token, true),
            body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(merged) } } }) });
          if (!r.ok) throw httpErr(r.status);
        }
        const at = Date.now(); ls.set(K_LAST, String(at));
        emit({ status: 'ok', at });
        if (applied && typeof this.onRemote === 'function') this.onRemote(applied);
        return applied;
      } catch (e) {
        emit({ status: 'error', error: e.message || String(e) });
        return 0;
      } finally { busy = null; }
    })();
    return busy;
  },
  lastAt() { const v = +ls.get(K_LAST); return v || null; },
};

function hdr(token, json) {
  const h = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token };
  if (json) h['Content-Type'] = 'application/json';
  return h;
}
function httpErr(s) {
  const e = new Error(s === 401 ? 'Chiave non valida o scaduta: ricollegala.' : s === 403 ? 'Permesso negato da GitHub (controlla "Gists: Read and write").' : 'Errore di rete GitHub ' + s + '.');
  e.code = s; return e;
}
async function readGist(token, id) {
  const r = await fetch(API + '/gists/' + id, { headers: hdr(token), cache: 'no-store' });
  if (!r.ok) throw httpErr(r.status);
  const g = await r.json(), f = g.files && g.files[FILE];
  if (!f) return { v: 1, data: {} };
  let text = f.content;
  if (f.truncated && f.raw_url) { const rr = await fetch(f.raw_url, { cache: 'no-store' }); text = await rr.text(); }
  try { const j = JSON.parse(text || '{}'); return j && j.data ? j : { v: 1, data: {} }; } catch (e) { return { v: 1, data: {} }; }
}
// Tutte le chiavi lab:* con il loro orario (le chiavi mai toccate valgono 1: perdono contro ogni modifica vera).
function localSnapshot() {
  const m = meta(), data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith('lab:')) continue;
    data[k] = { v: localStorage.getItem(k), t: m[k] || 1 };
  }
  for (const [k, t] of Object.entries(m)) if (!(k in data)) data[k] = { v: null, t }; // cancellazioni
  return { v: 1, data };
}
// Applica le chiavi remote più recenti. force: al primo collegamento vince sempre l'online.
function applyRemote(remote, force) {
  const m = meta(); let n = 0;
  for (const [k, rec] of Object.entries((remote && remote.data) || {})) {
    if (!k.startsWith('lab:') || !rec) continue;
    const lt = m[k] || (localStorage.getItem(k) != null ? 1 : 0);
    if (force ? rec.t >= 1 : rec.t > lt) {
      const cur = localStorage.getItem(k);
      if (rec.v == null) { if (cur != null) { localStorage.removeItem(k); n++; } }
      else if (cur !== rec.v) { localStorage.setItem(k, rec.v); n++; }
      m[k] = rec.t;
    }
  }
  saveMeta(m);
  return n;
}
function sortObj(o) { const r = {}; for (const k of Object.keys(o).sort()) r[k] = o[k]; return r; }
