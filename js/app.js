// Guscio dell'app: home, navigazione, salvataggio, aiuto condiviso.
// Ogni corso è un modulo ES in js/<corso>.js che esporta mount(root, api).
const $ = id => document.getElementById(id);
const COURSES = {
  cyber:   { title: 'Cybersecurity', accent: '#e8251a', accentInk: '#fff' },
  spanish: { title: 'Spagnolo',      accent: '#f1bf00', accentInk: '#111' },
  chess:   { title: 'Scacchi',       accent: '#3a6fd8', accentInk: '#fff' },
};

// --- salvataggio locale (sul telefono) ---
const store = {
  get(key, def) { try { const v = localStorage.getItem('lab:' + key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(key, val) { try { localStorage.setItem('lab:' + key, JSON.stringify(val)); } catch (e) {} },
  del(key) { try { localStorage.removeItem('lab:' + key); } catch (e) {} },
};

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
let backHandler = null, current = null;
function setTitle(t) { $('brandText').textContent = t || 'Laboratorio'; }
function goHome() {
  closeSheet(); backHandler = null; current = null;
  const c = $('course'); c.hidden = true; c.replaceChildren();
  $('home').hidden = false; $('back').hidden = true; setTitle(); setAccent('#e8251a', '#fff');
  paintProgress(); scrollTo(0, 0);
}
function setAccent(a, ink) { document.documentElement.style.setProperty('--accent', a); document.documentElement.style.setProperty('--accent-ink', ink); }
const api = {
  store, online, help, closeSheet, el, claudeUrl,
  setTitle,
  onBack(fn) { backHandler = fn; },          // fn() -> true se ha gestito il "indietro" internamente
  home: goHome,
  scrollTop() { scrollTo(0, 0); },
};
async function openCourse(id) {
  const info = COURSES[id]; current = id;
  $('home').hidden = true; $('back').hidden = false; setTitle(info.title); setAccent(info.accent, info.accentInk);
  const root = $('course'); root.hidden = false; root.replaceChildren(el('p', { class: 'muted' }, 'Carico…'));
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

// Nascondi il suggerimento se già installata come app
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) $('installNote').hidden = true;

// Offline: service worker (solo dove permesso, es. GitHub Pages)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
