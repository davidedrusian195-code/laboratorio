// Guscio dell'app: home, navigazione, salvataggio, aiuto condiviso.
// Ogni corso è un modulo ES in js/<corso>.js che esporta mount(root, api).
const $ = id => document.getElementById(id);
const COURSES = {
  cyber:   { title: 'Cybersecurity', accent: '#e8251a', accentInk: '#fff' },
  spanish: { title: 'Spagnolo',      accent: '#f1bf00', accentInk: '#111' },
  chess:   { title: 'Scacchi',       accent: '#3a6fd8', accentInk: '#fff' },
};

import { sync } from './sync.js';
import { createStats, renderStats, summarize, fmtDur } from './stats.js';

// --- salvataggio locale (sul telefono), sincronizzato tra dispositivi se collegato ---
const store = {
  get(key, def) { try { const v = localStorage.getItem('lab:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(key, val) {
    try {
      const k = 'lab:' + key, s = JSON.stringify(val);
      if (localStorage.getItem(k) === s) return;
      localStorage.setItem(k, s); sync.touch(k);
    } catch (e) {}
  },
  del(key) { try { const k = 'lab:' + key; if (localStorage.getItem(k) == null) return; localStorage.removeItem(k); sync.touch(k); } catch (e) {} },
};

const stats = createStats(store);

// --- connessione ---
const online = () => navigator.onLine !== false;
function paintNet() { const n = $('net'); n.className = 'net' + (online() ? ' on' : ''); n.textContent = online() ? 'online' : 'offline'; }
addEventListener('online', paintNet); addEventListener('offline', paintNet); paintNet();

// --- "Chiedi a Claude" ---
function claudeUrl(text) { return 'https://claude.ai/new?q=' + encodeURIComponent(text.slice(0, 1800)); }
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
let sheetBack = null;
function closeSheet() { document.querySelector('.sheet')?.remove(); document.querySelector('.sheet-bg')?.remove(); sheetBack = null; }
// help({ title, steps:[...], solution:'testo/comandi', explain:'perché', context:'testo per Claude' })
function help(o) {
  closeSheet();
  let n = 0;
  const ol = el('ol', { class: 'help-steps' });
  const solBox = el('div', { hidden: '' });
  if (o.solution) solBox.append(el('p', {}, el('b', {}, 'Soluzione')), el('pre', { class: 'card', style: 'white-space:pre-wrap;font-family:var(--mono);font-size:14px;margin:0 0 10px' }, o.solution));
  if (o.explain) solBox.append(el('p', { class: 'small' }, o.explain));
  const stepBtn = el('button', { class: 'ghost', type: 'button' }, 'Passo successivo');
  const solBtn = el('button', { class: 'ghost', type: 'button' }, 'Mostra la soluzione');
  const steps = o.steps || [];
  const next = () => { if (n < steps.length) ol.append(el('li', {}, steps[n++])); if (n >= steps.length) stepBtn.hidden = true; };
  stepBtn.onclick = next;
  solBtn.onclick = () => { while (n < steps.length) next(); solBox.hidden = false; solBtn.hidden = true; if (o.onSolution) o.onSolution(); };
  if (!steps.length) stepBtn.hidden = true;
  if (!o.solution && !o.explain) solBtn.hidden = true;
  const ask = online()
    ? el('a', { class: 'btn accent', href: claudeUrl(o.context || o.title || ''), target: '_blank', rel: 'noopener' }, 'Chiedi a Claude')
    : el('p', { class: 'small muted' }, 'Sei offline: qui hai i passi e la soluzione. Quando torni online puoi chiedere a Claude.');
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Aiuto' },
    el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:8px' }, el('h3', {}, o.title || 'Aiuto'), el('button', { class: 'ghost sm', type: 'button', onclick: closeSheet }, 'Chiudi')),
    ol, el('div', { class: 'row', style: 'margin:6px 0 12px' }, stepBtn, solBtn), solBox, ask);
  document.body.append(el('div', { class: 'sheet-bg', onclick: closeSheet }), sheet);
  sheetBack = closeSheet;
  if (steps.length) next();
}

// --- navigazione ---
let backHandler = null, current = null, updateReady = false;
function setTitle(t) { $('brandText').textContent = t || 'Laboratorio'; }
function goHome() {
  if (updateReady) { location.reload(); return; }
  stats.leave();
  closeSheet(); backHandler = null; current = null;
  const c = $('course'); c.hidden = true; c.replaceChildren();
  $('home').hidden = false; $('back').hidden = true; setTitle(); setAccent('#e8251a', '#fff');
  paintProgress(); paintStatRow(); scrollTo(0, 0);
}
function setAccent(a, ink) { document.documentElement.style.setProperty('--accent', a); document.documentElement.style.setProperty('--accent-ink', ink); }
const api = {
  store, online, help, closeSheet, el, claudeUrl,
  setTitle,
  section(s) { stats.section(s); },          // il corso dice in quale sezione si trova (per le statistiche)
  onBack(fn) { backHandler = fn; },          // fn() -> true se ha gestito il "indietro" internamente
  home: goHome,
  scrollTop() { scrollTo(0, 0); },
};
async function openCourse(id) {
  const info = COURSES[id]; current = id; closeSheet(); stats.enter(id);
  $('home').hidden = true; $('back').hidden = false; setTitle(info.title); setAccent(info.accent, info.accentInk);
  const root = $('course'); root.hidden = false; root.replaceChildren(el('p', { class: 'muted' }, 'Carico…'));
  // Prima di aprire un corso aspetta (al massimo 4 s) la sincronizzazione in corso, per partire dai dati più recenti.
  if (pendingSync) await Promise.race([pendingSync, new Promise(r => setTimeout(r, 4000))]);
  try {
    const mod = await import('./' + id + '.js');
    root.replaceChildren(); backHandler = null;
    await mod.mount(root, api);
  } catch (e) {
    root.replaceChildren(el('p', { class: 'msg no' }, 'Non sono riuscito ad aprire il corso: ' + (e && e.message || e)));
    console.error(e);
  }
  scrollTo(0, 0);
}
$('back').addEventListener('click', () => {
  if (sheetBack) return sheetBack();
  if (backHandler && backHandler()) return;
  goHome();
});
for (const b of document.querySelectorAll('[data-course]')) b.addEventListener('click', () => openCourse(b.dataset.course));

async function paintProgress() {
  for (const b of document.querySelectorAll('[data-prog]')) {
    const p = store.get('progress:' + b.dataset.prog, null);
    b.textContent = p && p.total ? p.done + '/' + p.total : '';
  }
}
paintProgress();

// --- statistiche di utilizzo ---
function paintStatRow() {
  const all = stats.all(), d = summarize(all, 'day'), w = summarize(all, 'week');
  $('statText').textContent = 'Oggi ' + fmtDur(d.total) + ' · Settimana ' + fmtDur(w.total);
}
function openStats() {
  closeSheet(); current = null; backHandler = null;
  $('home').hidden = true; $('back').hidden = false; setTitle('Statistiche'); setAccent('#5b6670', '#fff');
  const root = $('course'); root.hidden = false; root.replaceChildren();
  renderStats(root, api, stats); scrollTo(0, 0);
}
$('statBtn').addEventListener('click', openStats);
paintStatRow();
setInterval(() => { if (!$('home').hidden) paintStatRow(); }, 30000);

// --- sincronizzazione tra dispositivi ---
let pendingSync = null;
function doSync() {
  if (!sync.configured()) return null;
  pendingSync = sync.run().finally(() => { pendingSync = null; });
  return pendingSync;
}
function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = el('div', { class: 'toast', role: 'status' }, text); document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}
sync.onRemote = () => {
  toast('Progressi aggiornati dagli altri dispositivi');
  if (current) openCourse(current); else { paintProgress(); paintStatRow(); }
};
function fmtTime(ms) { const d = new Date(ms); return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + (d.toDateString() === new Date().toDateString() ? '' : ' del ' + d.toLocaleDateString('it-IT')); }
function paintSync(s = sync.state()) {
  const t = $('syncText'), b = $('syncBtn');
  if (!sync.configured()) { t.textContent = 'Progressi solo su questo dispositivo.'; b.textContent = 'Sincronizza iPhone e iPad'; return; }
  b.textContent = 'Impostazioni';
  const last = s.at || sync.lastAt();
  t.textContent = s.status === 'syncing' ? 'Sincronizzo…'
    : s.status === 'error' ? 'Non sincronizzato: ' + s.error
    : s.status === 'offline' || !online() ? 'Offline: sincronizzo quando torni online.'
    : last ? 'Sincronizzato alle ' + fmtTime(last) + '.' : 'Collegato.';
}
sync.onChange(paintSync);
function syncSheet() {
  closeSheet();
  const msg = el('p', { class: 'msg' });
  let body;
  if (sync.configured()) {
    body = [
      el('p', {}, 'Questo dispositivo è collegato. I progressi si allineano da soli ogni volta che apri l\'app online e qualche secondo dopo ogni modifica.'),
      el('div', { class: 'row' },
        el('button', { class: 'btn accent', type: 'button', onclick: async () => { msg.className = 'msg'; msg.textContent = 'Sincronizzo…'; await doSync(); const s = sync.state(); msg.className = 'msg ' + (s.status === 'error' ? 'no' : 'ok'); msg.textContent = s.status === 'error' ? s.error : 'Fatto.'; } }, 'Sincronizza ora'),
        el('button', { class: 'ghost', type: 'button', onclick: () => { sync.disconnect(); closeSheet(); paintSync(); } }, 'Scollega questo dispositivo')),
      msg,
    ];
  } else {
    const input = el('input', { class: 'field', type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'github_pat_…', 'aria-label': 'Chiave GitHub' });
    const go = el('button', { class: 'btn accent block', type: 'button' }, 'Collega');
    go.onclick = async () => {
      if (!online()) { msg.className = 'msg no'; msg.textContent = 'Serve internet per collegare.'; return; }
      go.disabled = true; msg.className = 'msg'; msg.textContent = 'Collego…';
      try {
        const r = await sync.connect(input.value);
        input.value = '';
        msg.className = 'msg ok';
        msg.textContent = r.existing ? 'Collegato: ho scaricato i progressi degli altri dispositivi.' : 'Collegato: i progressi di questo dispositivo sono salvati online.';
        paintProgress(); paintSync();
        setTimeout(closeSheet, 1800);
      } catch (e) { msg.className = 'msg no'; msg.textContent = e.message || String(e); go.disabled = false; }
    };
    body = [
      el('p', {}, 'Per avere gli stessi progressi su iPhone e iPad, l\'app li salva in un file privato sul tuo account GitHub. Serve una chiave, da creare una volta sola e incollare su ogni dispositivo.'),
      el('ol', { class: 'help-steps small' },
        el('li', {}, 'Apri ', el('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'questa pagina di GitHub'), ' (fine-grained token).'),
        el('li', {}, 'Nome: Laboratorio. Scadenza: la più lunga possibile.'),
        el('li', {}, 'In "Permissions" → Account permissions → Gists → Read and write. Nient\'altro.'),
        el('li', {}, 'Generate token, copia la chiave e salvala nel tuo gestore di password.'),
        el('li', {}, 'Incollala qui sotto. Sull\'altro dispositivo rifai solo quest\'ultimo passo.')),
      input, el('div', { style: 'height:10px' }), go, msg,
      el('p', { class: 'small muted', style: 'margin-top:10px' }, 'La chiave resta solo su questo dispositivo e può toccare soltanto i tuoi Gist. Al primo collegamento di un dispositivo, se online ci sono già progressi, vincono quelli.'),
    ];
  }
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Sincronizzazione' },
    el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:8px' }, el('h3', {}, 'Sincronizzazione'), el('button', { class: 'ghost sm', type: 'button', onclick: closeSheet }, 'Chiudi')),
    ...body);
  document.body.append(el('div', { class: 'sheet-bg', onclick: closeSheet }), sheet);
  sheetBack = closeSheet;
}
$('syncBtn').addEventListener('click', syncSheet);
paintSync();
doSync();
addEventListener('online', () => { doSync(); paintSync(); });
addEventListener('offline', () => paintSync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') doSync(); });

// Nascondi il suggerimento se già installata come app
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('installNote').hidden = true;

// Offline: service worker (solo dove permesso, es. GitHub Pages)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // Quando arriva una versione nuova dell'app, ricarica una volta da sola (se non sei a metà di un esercizio)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    if (!current) location.reload(); else { updateReady = true; toast('Nuova versione pronta: si attiva tornando alla home'); }
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
