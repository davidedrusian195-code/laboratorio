// Corso di spagnolo (Spagna, castigliano). Modulo per il guscio: export mount(root, api).
// Teoria a pillole, frasi intere (chunks), tanta pratica, ripasso dilazionato, voce es-ES.
import UA from '../data/spanish/units-1.js';
import UB from '../data/spanish/units-2.js';
import UC from '../data/spanish/units-3.js';
import UD from '../data/spanish/units-4.js';
import PHRASEBOOK from '../data/spanish/phrasebook.js';
import VERBS from '../data/spanish/verbs.js';

// ---------------------------------------------------------------- dati
export const UNITS = [...UA, ...UB, ...UC, ...UD].map((u, i) => ({
  ...u,
  n: i + 1,
  chunks: u.c.map((c, j) => ({ id: u.id + '.c' + (j + 1), es: c[0], it: c[1], note: c[2] || '', alt: c[3] || [], u: u.id })),
  ex: u.e.map((e, j) => ({ ...e, id: u.id + '.e' + (j + 1) })),
}));
export const PHRASES = PHRASEBOOK.flatMap(cat => cat.items.map((p, j) => ({
  id: 'f.' + cat.id + '.' + (j + 1), es: p[0], it: p[1], note: p[2] || '', alt: p[3] || [], cat: cat.id, u: cat.u,
})));
export const CATS = PHRASEBOOK.map(c => ({ id: c.id, name: c.name, u: c.u }));
export { VERBS };

export const LABEL = {
  ch: 'Scegli la traduzione', ti: 'Componi la frase', wr: 'Scrivi in spagnolo', cj: 'Coniuga il verbo',
  li: 'Ascolta e scrivi', er: "Trova l'errore (itañol)", ff: 'Falso amico',
};

// ---------------------------------------------------------------- correttore
const PRON_START = /^(yo|tú|nosotros|nosotras|vosotros|vosotras) /;
export function norm(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFC')
    .replace(/[’`´]/g, "'")
    .replace(/[¿?¡!.,;:"«»“”()…–—]/g, ' ')
    .replace(/(^|\s)-+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
export function fold(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC'); }
const strip = s => s.replace(PRON_START, '');
// risultato: ok | almost (solo accenti / ñ diversi) | no
export function check(input, answers) {
  const list = (Array.isArray(answers) ? answers : [answers]).filter(Boolean);
  const n = norm(input);
  if (!n) return { res: 'no', best: list[0] };
  for (const a of list) { const m = norm(a); if (m === n || strip(m) === strip(n)) return { res: 'ok', best: a }; }
  const f = fold(strip(n));
  for (const a of list) if (fold(strip(norm(a))) === f) return { res: 'almost', best: a, words: accentWords(n, a) };
  return { res: 'no', best: list[0] };
}
function accentWords(n, a) {
  const mine = new Set(n.split(' '));
  return norm(a).split(' ').filter(w => !mine.has(w) && w !== fold(w));
}
export function answersOf(e) {
  if (e.t === 'cj') return [e.a, ...(e.alt || [])];
  if (e.t === 'ch' || e.t === 'ff') return [e.o[0]];
  if (e.t === 'er') return [e.fix];
  return [e.es, ...(e.alt || [])];
}
const PROPER = /^(Murcia|Alicante|Madrid|Milán|Italia|España|Davide|Kentucky|Louisville|Valencia|Barcelona|Claude|Siemens|Rockwell|EtherNet\/IP|Studio|Bolonia|Cartagena|Elche|Benidorm|Navidad)$/;
export function tileTokens(es) {
  return es.split(/\s+/).map(w => w.replace(/^[¿¡"«“(]+|[?!.,;:"»”)…]+$/g, '')).filter(Boolean);
}
export function tilesOf(e) {
  const toks = tileTokens(e.es);
  if (toks.length && !PROPER.test(toks[0]) && /^.[a-záéíóúñü]/.test(toks[0])) toks[0] = toks[0][0].toLowerCase() + toks[0].slice(1);
  return [...toks, ...(e.d || [])];
}
export function solutionOf(e) {
  if (e.t === 'cj') return e.s.replace('___', e.a);
  if (e.t === 'ch' || e.t === 'ff') return e.o[0];
  if (e.t === 'er') return e.fix;
  return e.es;
}
// indici delle parole sbagliate in un esercizio "trova l'errore"
export function badRange(e) {
  const toks = e.s.split(/\s+/).map(w => fold(norm(w)));
  const bad = fold(norm(e.bad)).split(' ');
  for (let i = 0; i + bad.length <= toks.length; i++) {
    if (bad.every((b, k) => toks[i + k] === b)) return [i, i + bad.length - 1];
  }
  return null;
}

// ---------------------------------------------------------------- ripetizione dilazionata (SM-2 semplificato)
export function today(d = new Date()) { const z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
export function addDays(day, n) { const [y, m, d] = day.split('-').map(Number); return today(new Date(y, m - 1, d + n)); }
// q: 0 Di nuovo, 1 Difficile, 2 Bene, 3 Facile
export function schedule(s, q, day = today()) {
  s = { e: 2.5, i: 0, r: 0, l: 0, ...(s || {}) };
  if (q === 0) { s.r = 0; s.l++; s.e = Math.max(1.3, s.e - 0.2); s.i = 0; }
  else if (q === 1) { s.e = Math.max(1.3, s.e - 0.15); s.i = s.r === 0 ? 1 : Math.max(s.i + 1, Math.round(s.i * 1.2)); s.r++; }
  else if (q === 2) { s.i = s.r === 0 ? 1 : s.r === 1 ? 3 : Math.max(s.i + 1, Math.round(s.i * s.e)); s.r++; }
  else { s.e = s.e + 0.15; s.i = s.r === 0 ? 3 : s.r === 1 ? 6 : Math.max(s.i + 2, Math.round(s.i * s.e * 1.3)); s.r++; }
  s.d = addDays(day, s.i);
  return s;
}
const NEW_P = 14, NEW_R = 8, BUDGET = 600, COST = { p: 22, r: 10 };

// ---------------------------------------------------------------- voce
const hasTTS = () => typeof globalThis.speechSynthesis !== 'undefined' && typeof globalThis.SpeechSynthesisUtterance !== 'undefined';
let VOICE = null;
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices() || [];
    VOICE = vs.find(v => /^es[-_]ES/i.test(v.lang)) || vs.find(v => /^es([-_]|$)/i.test(v.lang)) || null;
  } catch (e) { VOICE = null; }
}
export function speak(text, slow) {
  if (!hasTTS()) return;
  try {
    if (!VOICE) pickVoice();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES'; if (VOICE) u.voice = VOICE; u.rate = slow ? 0.7 : 0.9;
    speechSynthesis.speak(u);
  } catch (e) {}
}
function stopVoice() { if (hasTTS()) try { speechSynthesis.cancel(); } catch (e) {} }
const SR = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;

// ---------------------------------------------------------------- testi
function speakingPrompt(u) {
  return 'Facciamo una conversazione A VOCE in spagnolo di Spagna (castigliano: vosotros, pretérito perfecto per oggi, lessico peninsulare). ' +
    'Argomento: ' + u.talk + '. Il mio livello è A2 e voglio arrivare a B1: parla semplice ma naturale, come un collega spagnolo, una domanda alla volta, e spingimi a usare ' + u.focus + '. ' +
    'Correggimi subito ogni errore, soprattutto l\'itañol (calchi dall\'italiano, falsi amici, parole italiane spagnolizzate): ripeti la mia frase corretta in breve e poi vai avanti. ' +
    'Ogni tanto insegnami un\'espressione frequente che si usa davvero in Spagna. Alla fine dammi le 5 correzioni più importanti. Inizia tu con una domanda.';
}

// ================================================================= mount
export async function mount(root, api) {
  if (!document.querySelector('link[data-c="spanish"]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = new URL('../css/spanish.css', import.meta.url).href; l.dataset.c = 'spanish'; document.head.append(l);
  }
  const el = api.el;
  const app = el('div', { class: 'es' });
  root.append(app);
  if (hasTTS()) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) {} }

  // ---------- stato
  const S = {
    units: () => api.store.get('spanish:units', {}),
    unitDone: id => !!(S.units()[id] || {}).done,
    srs: () => api.store.get('spanish:srs', {}),
    added: () => new Set(api.store.get('spanish:added', [])),
    day: () => { const d = api.store.get('spanish:day', null); return d && d.d === today() ? d : { d: today(), p: 0, r: 0 }; },
  };
  function syncProgress() {
    const u = S.units();
    api.store.set('progress:spanish', { done: UNITS.filter(x => u[x.id] && u[x.id].done).length, total: UNITS.length });
  }
  syncProgress();
  const ITEMS = [...UNITS.flatMap(u => u.chunks), ...PHRASES];
  const ITEM = new Map(ITEMS.map(i => [i.id, i]));
  // le frasi del frasario identiche a un chunk non creano carte doppie
  function eligible() {
    const units = S.units(), added = S.added(), seen = new Set(), out = [];
    for (const i of ITEMS) {
      if (!((units[i.u] && units[i.u].done) || added.has(i.id))) continue;
      const k = norm(i.es); if (seen.has(k)) continue;
      seen.add(k); out.push(i);
    }
    return out;
  }
  function buildQueue() {
    const t = today(), st = S.srs(), dy = S.day();
    const due = [], freshP = [], freshR = [];
    for (const it of eligible()) {
      for (const dir of ['p', 'r']) {
        const k = it.id + '|' + dir, s = st[k];
        if (s) { if (s.d <= t) due.push({ it, dir, k, d: s.d }); }
        else if (dir === 'p') freshP.push({ it, dir, k, fresh: true });
        else if (st[it.id + '|p']) freshR.push({ it, dir, k, fresh: true });
      }
    }
    due.sort((a, b) => (a.dir === b.dir ? 0 : a.dir === 'p' ? -1 : 1) || a.d.localeCompare(b.d));
    return [...due, ...freshP.slice(0, Math.max(0, NEW_P - dy.p)), ...freshR.slice(0, Math.max(0, NEW_R - dy.r))];
  }
  const minutes = q => Math.max(1, Math.round(q.reduce((s, c) => s + COST[c.dir], 0) / 60));

  // ---------- navigazione
  const stack = [];
  function show() {
    const [fn, args] = stack[stack.length - 1];
    stopVoice(); if (api.closeSheet) api.closeSheet();
    app.replaceChildren();
    fn(...args);
    api.onBack(() => { if (stack.length > 1) { stack.pop(); show(); return true; } return false; });
    api.scrollTop();
  }
  const go = (fn, ...args) => { stack.push([fn, args]); show(); };
  const swap = (fn, ...args) => { stack[stack.length - 1] = [fn, args]; show(); };
  const back = () => { if (stack.length > 1) stack.pop(); show(); };

  // ---------- pezzi d'interfaccia
  const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function audio(text, opts = {}) {
    if (!hasTTS()) return null;
    const play = el('button', { class: 'es-play', type: 'button', 'aria-label': 'Ascolta: ' + text, onclick: ev => { ev.stopPropagation(); speak(text, false); } });
    play.innerHTML = ICON;
    if (opts.noSlow) return play;
    const slow = el('button', { class: 'es-slow', type: 'button', 'aria-label': 'Ascolta lenta', onclick: ev => { ev.stopPropagation(); speak(text, true); } }, 'lenta');
    return el('span', { class: 'es-audio' }, play, slow);
  }
  function phraseRow(p, extra) {
    return el('li', { class: 'es-ph' },
      el('div', { class: 'es-ph-main' },
        el('div', { class: 'grow' }, el('div', { class: 'es-es', lang: 'es' }, p.es), el('div', { class: 'es-it' }, p.it),
          p.note ? el('div', { class: 'es-note' }, p.note) : null),
        audio(p.es)),
      extra || null);
  }
  function h(tag, cls, text) { return el(tag, cls ? { class: cls } : {}, text); }
  const ACC = ['á', 'é', 'í', 'ó', 'ú', 'ñ'];
  function input(ph) {
    const f = el('input', { class: 'field es-in', type: 'text', lang: 'es', placeholder: ph || 'Scrivi in spagnolo', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done' });
    const keys = el('div', { class: 'es-keys', role: 'group', 'aria-label': 'Lettere spagnole' },
      ACC.map(ch => el('button', { type: 'button', tabindex: '-1', onmousedown: ev => ev.preventDefault(), onclick: () => {
        const a = f.selectionStart ?? f.value.length, b = f.selectionEnd ?? f.value.length;
        f.value = f.value.slice(0, a) + ch + f.value.slice(b); f.focus();
        try { f.setSelectionRange(a + 1, a + 1); } catch (e) {}
        f.dispatchEvent(new Event('input'));
      } }, ch)));
    return { f, keys, box: el('div', { class: 'stack es-inbox' }, f, keys) };
  }
  function resultMsg(r, extra) {
    const box = el('div', { class: 'es-fb ' + (r.res === 'no' ? 'no' : r.res === 'almost' ? 'almost' : 'ok'), role: 'status' });
    box.append(h('p', 'es-fb-h', r.res === 'ok' ? '¡Muy bien! Giusto.' : r.res === 'almost' ? 'Quasi giusto: occhio agli accenti.' : 'Non ancora.'));
    if (r.res !== 'ok' || extra?.always) box.append(el('p', { class: 'es-fb-sol', lang: 'es' }, r.best));
    if (r.res === 'almost' && r.words && r.words.length) box.append(h('p', 'small', 'Si scrive: ' + r.words.map(w => '«' + w + '»').join(', ')));
    if (extra?.x) box.append(h('p', 'small es-fb-x', extra.x));
    return box;
  }

  // ================================================================ HOME
  function home() {
    api.setTitle('Spagnolo'); api.section && api.section('home');
    const units = S.units();
    const q = buildQueue();
    const next = UNITS.find(u => !(units[u.id] && units[u.id].done));
    const doneN = UNITS.filter(u => units[u.id] && units[u.id].done).length;

    const today = el('section', { class: 'card es-today' },
      h('p', 'kicker', 'Oggi'),
      el('div', { class: 'es-today-row' },
        el('div', { class: 'grow' },
          h('h2', '', 'Ripasso'),
          h('p', 'muted small es-due', q.length ? q.length + ' carte da ripassare · ~' + minutes(q) + ' min' : (doneN ? 'Tutto ripassato per oggi. ¡Genial!' : 'Fai la prima unità: le sue frasi entrano nel ripasso.'))),
        el('button', { class: 'btn accent', type: 'button', 'data-act': 'review', onclick: () => go(review), ...(q.length ? {} : { disabled: '' }) }, 'Ripassa')),
      next ? el('div', { class: 'es-today-row es-next' },
        el('div', { class: 'grow' },
          h('h2', '', 'Prossima unità'),
          h('p', 'muted small', next.n + ' · ' + next.title + ' · ~' + unitMinutes(next) + ' min')),
        el('button', { class: 'btn', type: 'button', 'data-act': 'next', onclick: () => go(unit, next.id) }, 'Apri'))
        : h('p', 'small', 'Hai fatto tutte le unità. Continua col ripasso e con lo speaking.'),
      el('div', { class: 'bar', 'aria-label': 'Unità fatte' }, el('i', { style: 'width:' + Math.round(100 * doneN / UNITS.length) + '%' })),
      h('p', 'small muted es-mt', doneN + ' unità su ' + UNITS.length));

    const tools = el('div', { class: 'es-tools' },
      el('button', { class: 'ghost', type: 'button', 'data-act': 'phrasebook', onclick: () => go(phrasebook, 'all') }, 'Il mio frasario'),
      el('button', { class: 'ghost', type: 'button', 'data-act': 'verbs', onclick: () => go(verbs, VERBS[0].inf) }, 'Tabelle verbi'));

    const list = el('ul', { class: 'list es-units' });
    for (const u of UNITS) {
      const st = units[u.id];
      list.append(el('li', {}, el('button', { class: 'item' + (st && st.done ? ' done' : ''), type: 'button', 'data-unit': u.id, onclick: () => go(unit, u.id) },
        el('span', { class: 'n' }, String(u.n).padStart(2, '0')),
        el('span', {}, el('span', { class: 't' }, u.title), el('span', { class: 'd' }, u.sub)),
        el('span', { class: 's' }, st && st.done ? 'fatta · ' + Math.round(st.score * 100) + '%' : u === next ? 'tocca a te' : '~' + unitMinutes(u) + ' min'))));
    }
    app.append(
      today, tools, h('h2', 'es-sec', 'Unità'), list);
  }
  const unitMinutes = u => Math.round(u.chunks.length * 0.35 + u.ex.length * 0.6);

  // ================================================================ UNITÀ
  function unit(id) {
    const u = UNITS.find(x => x.id === id);
    const st = S.units()[u.id];
    api.setTitle('Unità ' + u.n); api.section && api.section('unita');
    const theory = el('details', { class: 'pill es-theory', ...(st && st.done ? {} : { open: '' }) },
      el('summary', {}, 'Pillola: ' + u.pill), el('div', {}));
    theory.lastChild.innerHTML = u.theory; // teoria statica scritta da noi
    const chunks = el('ul', { class: 'es-phs' }, u.chunks.map(c => phraseRow(c)));
    const speakBtn = api.online()
      ? el('a', { class: 'ghost block es-speak', href: api.claudeUrl(speakingPrompt(u)), target: '_blank', rel: 'noopener', 'data-act': 'speaking' }, 'Speaking con Claude')
      : el('p', { class: 'small muted' }, 'Speaking con Claude: disponibile quando sei online.');
    app.append(
      h('p', 'kicker', 'Unità ' + u.n + (st && st.done ? ' · fatta ' + Math.round(st.score * 100) + '%' : '')),
      h('h2', 'es-title', u.title), h('p', 'muted', u.sub),
      theory,
      el('div', { class: 'es-sechead' }, h('h3', '', 'Frasi intere (' + u.chunks.length + ')'),
        hasTTS() ? el('button', { class: 'ghost sm', type: 'button', 'data-act': 'repeat', onclick: () => go(repeat, u.chunks, 'Ascolta e ripeti · Unità ' + u.n) }, 'Ascolta e ripeti') : null),
      chunks,
      el('div', { class: 'es-cta stack' },
        el('button', { class: 'btn accent block', type: 'button', 'data-act': 'exercises', onclick: () => go(exercises, u.id) }, (st && st.done ? 'Rifai gli esercizi' : 'Esercizi') + ' (' + u.ex.length + ')'),
        speakBtn));
  }

  // ================================================================ ESERCIZI
  function exercises(id) {
    const u = UNITS.find(x => x.id === id);
    api.setTitle('Unità ' + u.n + ' · esercizi'); api.section && api.section('unita');
    const queue = u.ex.map(e => ({ e, retry: false }));
    const total = u.ex.length;
    let pos = 0, first = 0, firstOk = 0;
    const head = el('div', { class: 'es-exhead' }, el('span', { class: 'small muted es-pos' }), el('div', { class: 'bar grow' }, el('i', {})));
    const stage = el('div', { class: 'es-stage' });
    app.append(head, stage);
    function paintHead() {
      head.firstChild.textContent = Math.min(first + 1, total) + '/' + total + (queue[pos] && queue[pos].retry ? ' · ripasso' : '');
      head.lastChild.firstChild.style.width = Math.round(100 * first / total) + '%';
    }
    function nextEx() {
      if (pos >= queue.length) return done();
      paintHead();
      renderEx(queue[pos]);
      api.scrollTop();
    }
    function done() {
      const score = firstOk / total;
      const prev = S.units()[u.id];
      const all = S.units();
      all[u.id] = { done: true, score: Math.max(score, prev && prev.score || 0), at: today() };
      api.store.set('spanish:units', all); syncProgress();
      head.remove();
      const q = buildQueue();
      stage.replaceChildren(el('div', { class: 'card stack es-end' },
        h('p', 'kicker', 'Unità ' + u.n + ' fatta'),
        h('h2', '', Math.round(score * 100) + '% al primo colpo'),
        h('p', '', score >= 0.85 ? '¡Qué crack! Le frasi dell\'unità entrano nel ripasso.' : score >= 0.6 ? 'Bene. Le frasi entrano nel ripasso: lì si fissano.' : 'Va bene così: le frasi entrano nel ripasso e torneranno finché non le sai.'),
        el('button', { class: 'btn accent block', type: 'button', 'data-act': 'review', onclick: () => swap(review), ...(q.length ? {} : { disabled: '' }) }, 'Ripassa ora (' + q.length + ')'),
        el('button', { class: 'ghost block', type: 'button', 'data-act': 'again', onclick: () => swap(exercises, u.id) }, 'Rifai gli esercizi'),
        el('button', { class: 'ghost block', type: 'button', 'data-act': 'units', onclick: () => { stack.length = 1; show(); } }, 'Torna alle unità')));
    }
    function renderEx(item) {
      const e = item.e;
      let answered = false, peeked = false, last = '';
      const card = el('div', { class: 'card stack es-ex', 'data-type': e.t, 'data-id': e.id });
      const fb = el('div', { class: 'es-fbwrap' });
      const ctl = el('div', { class: 'row nowrap es-ctl' });
      const helpBtn = el('button', { class: 'ghost', type: 'button', 'data-act': 'help', onclick: () => exHelp(u, e, last, () => { peeked = true; }) }, 'Aiuto');
      const checkBtn = el('button', { class: 'btn accent grow', type: 'button', 'data-act': 'check' }, 'Controlla');
      ctl.append(helpBtn, checkBtn);
      card.append(h('p', 'kicker', LABEL[e.t] + (item.retry ? ' · di nuovo' : '')));
      function finish(r, xtra) {
        if (answered) return; answered = true;
        const ok = r.res !== 'no';
        if (!item.retry) { first++; if (ok && !peeked) firstOk++; }
        if (!ok && !item.retry) queue.push({ e, retry: true });
        fb.replaceChildren(resultMsg(r, { x: e.x, ...(xtra || {}) }));
        card.classList.add(ok ? 'is-ok' : 'is-no');
        checkBtn.textContent = pos + 1 >= queue.length ? 'Fine' : 'Avanti';
        checkBtn.disabled = false; checkBtn.hidden = false;
        checkBtn.dataset.act = 'next';
        checkBtn.onclick = () => { pos++; nextEx(); };
        for (const b of card.querySelectorAll('.es-opts button, .es-tiles button, .es-slot button, .es-toks button, .es-keys button')) b.disabled = true;
        card.querySelectorAll('input').forEach(i => { i.readOnly = true; });
        if (hasTTS() && e.t !== 'ch' && e.t !== 'ff') { const s = solutionOf(e); fb.firstChild.append(el('div', { class: 'row' }, audio(s))); }
        paintHead();
        checkBtn.focus?.();
      }
      // --- scelta multipla
      if (e.t === 'ch' || e.t === 'ff') {
        card.append(h('p', 'es-prompt', e.q || ('Come si dice: «' + e.it + '»?')));
        const opts = el('div', { class: 'es-opts stack' });
        for (const o of shuffle(e.o.slice())) {
          opts.append(el('button', { class: 'es-opt', type: 'button', lang: e.t === 'ff' ? 'it' : 'es', onclick: ev => {
            if (answered) return; last = o;
            const ok = o === e.o[0];
            ev.currentTarget.classList.add(ok ? 'right' : 'wrong');
            if (!ok) [...opts.children].find(b => b.textContent === e.o[0])?.classList.add('right');
            finish({ res: ok ? 'ok' : 'no', best: e.o[0] });
          } }, o));
        }
        card.append(opts); checkBtn.hidden = true;
      }
      // --- tessere
      else if (e.t === 'ti') {
        card.append(h('p', 'es-prompt', '«' + e.it + '»'));
        const slot = el('div', { class: 'es-slot', 'aria-label': 'La tua frase' });
        const bank = el('div', { class: 'es-tiles' });
        const tiles = shuffle(tilesOf(e).map((w, i) => ({ w, i })));
        const place = (t, btn) => { if (answered) return; btn.hidden = true; slot.append(el('button', { class: 'es-tile', type: 'button', 'data-i': t.i, onclick: ev => { if (answered) return; ev.currentTarget.remove(); btn.hidden = false; upd(); } }, t.w)); upd(); };
        for (const t of tiles) { const b = el('button', { class: 'es-tile', type: 'button', 'data-i': t.i }, t.w); b.onclick = () => place(t, b); bank.append(b); }
        const upd = () => { checkBtn.disabled = !slot.children.length; };
        card.append(slot, bank);
        checkBtn.disabled = true;
        checkBtn.onclick = () => { last = [...slot.children].map(b => b.textContent).join(' '); finish(check(last, answersOf(e))); };
      }
      // --- scrivi / ascolta / coniuga
      else if (e.t === 'wr' || e.t === 'li' || e.t === 'cj') {
        const inp = input(e.t === 'cj' ? 'Forma del verbo' : 'Scrivi in spagnolo');
        if (e.t === 'wr') card.append(h('p', 'es-prompt', '«' + e.it + '»'));
        if (e.t === 'li') {
          if (hasTTS()) {
            card.append(h('p', 'es-prompt', 'Ascolta e scrivi quello che senti.'),
              el('div', { class: 'row' },
                el('button', { class: 'btn es-big', type: 'button', 'data-act': 'play', onclick: () => speak(e.es, false) }, 'Ascolta'),
                el('button', { class: 'ghost', type: 'button', onclick: () => speak(e.es, true) }, 'Lenta')));
            setTimeout(() => { if (!answered && card.isConnected) speak(e.es, false); }, 250);
          } else card.append(h('p', 'small muted', 'Audio non disponibile su questo dispositivo: traduci.'), h('p', 'es-prompt', '«' + e.it + '»'));
        }
        if (e.t === 'cj') {
          const [a, b] = e.s.split('___');
          card.append(el('p', { class: 'es-prompt es-cloze', lang: 'es' }, a, el('span', { class: 'es-blank' }, '___'), b),
            h('p', 'small muted', e.v + ' · ' + e.h), e.it ? h('p', 'small es-it', '«' + e.it + '»') : null);
        }
        card.append(inp.box);
        checkBtn.disabled = true;
        inp.f.addEventListener('input', () => { checkBtn.disabled = !inp.f.value.trim(); });
        const go2 = () => {
          if (answered || !inp.f.value.trim()) return;
          last = inp.f.value;
          const r = check(last, answersOf(e));
          if (e.t === 'cj') { r.best = solutionOf(e); finish(r, { always: true }); }
          else finish(r);
        };
        inp.f.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); if (!answered) go2(); else checkBtn.click(); } });
        checkBtn.onclick = go2;
      }
      // --- trova l'errore
      else if (e.t === 'er') {
        card.append(h('p', 'es-prompt', 'Tocca la parola (o le parole) che non sono spagnolo vero.'));
        const [b0, b1] = badRange(e);
        const toks = el('div', { class: 'es-toks', lang: 'es' });
        e.s.split(/\s+/).forEach((w, i) => toks.append(el('button', { class: 'es-tok', type: 'button', 'data-i': i, onclick: ev => {
          if (answered) return; last = w;
          const ok = i >= b0 && i <= b1;
          for (const b of toks.children) if (+b.dataset.i >= b0 && +b.dataset.i <= b1) b.classList.add(ok ? 'right' : 'bad');
          if (!ok) ev.currentTarget.classList.add('wrong');
          finish({ res: ok ? 'ok' : 'no', best: e.fix }, { always: true });
        } }, w)));
        card.append(toks); checkBtn.hidden = true;
      }
      card.append(fb, ctl);
      stage.replaceChildren(card);
    }
    nextEx();
  }
  function exHelp(u, e, last, onPeek) {
    const sol = solutionOf(e), steps = [];
    if (e.t === 'wr' || e.t === 'ti' || e.t === 'li') {
      if (e.t === 'li') steps.push('Significa: «' + e.it + '».');
      steps.push(e.h || 'Non tradurre parola per parola: è una frase intera, la trovi (o quasi) tra le frasi dell\'unità.');
      steps.push('Inizia con: «' + tileTokens(sol)[0] + '…»');
      steps.push('Iniziali: ' + tileTokens(sol).map(w => w[0] + '…').join(' '));
    } else if (e.t === 'cj') {
      steps.push('Tempo e persona: ' + e.h + '.'); steps.push('Infinito: ' + e.v + '.');
      steps.push('Inizia con «' + e.a.slice(0, Math.ceil(e.a.length / 2)) + '…»');
    } else if (e.t === 'ch' || e.t === 'ff') {
      steps.push(e.t === 'ff' ? 'Attento: la parola somiglia all\'italiano ma spesso significa altro.' : 'Diffida della forma che "suona" più italiana: spesso è la trappola.');
      if (e.o.length > 2) steps.push('Non è: «' + e.o[e.o.length - 1] + '».');
    } else if (e.t === 'er') {
      steps.push('Leggi la frase: quale parola suona italiana o è un calco?');
      steps.push('La parola sbagliata inizia con «' + e.bad[0] + '…».');
    }
    const prompt = e.t === 'cj' ? e.s + ' (' + e.v + ', ' + e.h + ')' : e.t === 'er' ? e.s : e.t === 'li' ? 'dettato: ' + e.es : e.q || e.it;
    api.help({
      title: 'Aiuto · ' + LABEL[e.t], steps, solution: sol, explain: e.x, onSolution: onPeek,
      context: 'Sto studiando spagnolo di Spagna (castigliano), livello A2, con un\'app. Unità ' + u.n + ': ' + u.title + '. ' +
        'Esercizio "' + LABEL[e.t] + '": ' + prompt + '. La mia risposta: «' + (last || 'nessuna') + '». ' +
        'Spiegami senza darmi subito la soluzione: cosa devo guardare, qual è la regola, e se è un errore di itañol (calco dall\'italiano) dimmelo.',
    });
  }

  // ================================================================ RIPASSO
  function review() {
    api.setTitle('Ripasso'); api.section && api.section('ripasso');
    const queue = buildQueue();
    // sessione da ~10 minuti
    let t = 0; const sess = [];
    for (const c of queue) { if (t + COST[c.dir] > BUDGET && sess.length) break; sess.push(c); t += COST[c.dir]; }
    const total = sess.length;
    let pos = 0, doneN = 0;
    const tally = [0, 0, 0, 0];
    const head = el('div', { class: 'es-exhead' }, el('span', { class: 'small muted es-left' }), el('div', { class: 'bar grow' }, el('i', {})));
    const stage = el('div', { class: 'es-stage' });
    app.append(head, stage);
    if (!total) { stage.append(el('div', { class: 'card' }, h('p', '', 'Niente da ripassare adesso. Fai un\'unità o aggiungi frasi dal frasario.'))); return; }
    function paint() {
      head.firstChild.textContent = 'Da ripassare: ' + (sess.length - pos);
      head.lastChild.firstChild.style.width = Math.round(100 * doneN / Math.max(total, doneN)) + '%';
    }
    function next() {
      paint();
      if (pos >= sess.length) return end();
      card(sess[pos]);
    }
    function end() {
      head.remove();
      const left = buildQueue().length;
      stage.replaceChildren(el('div', { class: 'card stack es-end' },
        h('p', 'kicker', 'Ripasso fatto'),
        h('h2', '', doneN + ' carte ripassate'),
        h('p', 'small muted', 'Di nuovo ' + tally[0] + ' · Difficile ' + tally[1] + ' · Bene ' + tally[2] + ' · Facile ' + tally[3]),
        left ? el('button', { class: 'btn accent block', type: 'button', 'data-act': 'more', onclick: () => swap(review) }, 'Altri 10 minuti (' + left + ')') : h('p', '', '¡Hasta mañana! Per oggi hai finito.'),
        el('button', { class: 'ghost block', type: 'button', 'data-act': 'units', onclick: () => { stack.length = 1; show(); } }, 'Torna al corso')));
    }
    function rate(c, q) {
      const all = S.srs();
      const prev = all[c.k];
      all[c.k] = schedule(prev, q);
      api.store.set('spanish:srs', all);
      if (!prev) { const dy = S.day(); dy[c.dir]++; api.store.set('spanish:day', dy); }
      tally[q]++; doneN++;
      if (q === 0) sess.splice(Math.min(sess.length, pos + 5), 0, { ...c, fresh: false, again: true });
      pos++; next();
    }
    function card(c) {
      const it = c.it, prod = c.dir === 'p';
      const st = S.srs()[c.k];
      const box = el('div', { class: 'card stack es-card', 'data-dir': c.dir, 'data-k': c.k });
      box.append(h('p', 'kicker', (prod ? 'Italiano → spagnolo' : 'Spagnolo → italiano') + (c.fresh ? ' · nuova' : c.again ? ' · di nuovo' : '')));
      const reveal = el('div', { class: 'stack es-reveal', hidden: '' });
      const actions = el('div', { class: 'stack' });
      let shown = false;
      const showAns = (r) => {
        if (shown) return; shown = true;
        if (r) reveal.append(resultMsg(r));
        if (prod) {
          reveal.append(el('div', { class: 'es-ph-main' }, el('div', { class: 'es-es es-big-es grow', lang: 'es' }, it.es), audio(it.es)));
          if (it.alt.length) reveal.append(h('p', 'small muted', 'Va bene anche: ' + it.alt.join(' · ')));
          if (hasTTS()) speak(it.es, false);
        } else reveal.append(h('p', 'es-big-it', it.it));
        if (it.note) reveal.append(h('p', 'es-note', it.note));
        reveal.hidden = false;
        actions.replaceChildren(rateRow(c, st));
      };
      if (prod) {
        box.append(h('p', 'es-big-it', it.it));
        const inp = input('Scrivi, o dillo a voce');
        const doCheck = () => { if (!inp.f.value.trim()) return showAns(null); inp.f.readOnly = true; showAns(check(inp.f.value, [it.es, ...it.alt])); };
        inp.f.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); doCheck(); } });
        box.append(inp.box);
        const row = el('div', { class: 'row nowrap' });
        const Rec = SR();
        if (Rec && api.online()) row.append(el('button', { class: 'ghost', type: 'button', 'data-act': 'voice', onclick: ev => {
          const b = ev.currentTarget; b.textContent = 'Ti ascolto…'; b.disabled = true;
          try {
            const r = new Rec(); r.lang = 'es-ES'; r.interimResults = false; r.maxAlternatives = 3;
            r.onresult = e2 => { const alts = [...e2.results[0]].map(a => a.transcript); const best = alts.find(a => check(a, [it.es, ...it.alt]).res !== 'no') || alts[0]; inp.f.value = best || ''; doCheck(); };
            r.onerror = r.onend = () => { b.textContent = 'A voce'; b.disabled = false; };
            r.start();
          } catch (err) { b.textContent = 'A voce'; b.disabled = false; }
        } }, 'A voce'));
        row.append(el('button', { class: 'btn accent grow', type: 'button', 'data-act': 'show', onclick: doCheck }, 'Mostra'));
        actions.append(row);
      } else {
        box.append(el('div', { class: 'es-ph-main' }, el('div', { class: 'es-es es-big-es grow', lang: 'es' }, it.es), audio(it.es)));
        if (hasTTS()) setTimeout(() => { if (!shown && box.isConnected) speak(it.es, false); }, 200);
        actions.append(el('button', { class: 'btn accent block', type: 'button', 'data-act': 'show', onclick: () => showAns(null) }, 'Mostra il significato'));
      }
      box.append(reveal, actions);
      stage.replaceChildren(box);
      api.scrollTop();
    }
    function rateRow(c, st) {
      const names = ['Di nuovo', 'Difficile', 'Bene', 'Facile'];
      return el('div', { class: 'es-rate' }, names.map((n, q) => {
        const nx = schedule(st, q);
        return el('button', { class: 'es-r es-r' + q, type: 'button', 'data-q': q, onclick: () => rate(c, q) }, n, el('small', {}, q === 0 ? 'adesso' : fmtDays(nx.i)));
      }));
    }
    next();
  }
  const fmtDays = i => i < 60 ? i + ' g' : Math.round(i / 30) + ' mesi';

  // ================================================================ ASCOLTA E RIPETI
  function repeat(items, title) {
    api.setTitle('Ascolta e ripeti'); api.section && api.section('ascolta');
    let i = 0; const redo = [];
    const stage = el('div', { class: 'es-stage' });
    app.append(h('p', 'kicker', title), h('p', 'small muted', 'Ascolta, ripeti ad alta voce imitando ritmo e intonazione, poi giudica tu.'), stage);
    function card() {
      if (i >= items.length) {
        stage.replaceChildren(el('div', { class: 'card stack es-end' },
          h('h2', '', 'Fatto: ' + items.length + ' frasi'),
          h('p', '', redo.length ? redo.length + ' da rifare.' : 'Tutte dette bene. ¡Olé!'),
          redo.length ? el('button', { class: 'btn accent block', type: 'button', 'data-act': 'redo', onclick: () => swap(repeat, redo.slice(), title + ' · da rifare') }, 'Rifai quelle difficili') : null,
          el('button', { class: 'ghost block', type: 'button', onclick: back }, 'Indietro')));
        return;
      }
      const it = items[i];
      stage.replaceChildren(el('div', { class: 'card stack es-card' },
        h('p', 'small muted', (i + 1) + '/' + items.length),
        el('div', { class: 'es-es es-big-es', lang: 'es' }, it.es), h('p', 'es-it', it.it),
        el('div', { class: 'row' },
          el('button', { class: 'btn', type: 'button', onclick: () => speak(it.es, false) }, 'Ascolta'),
          el('button', { class: 'ghost', type: 'button', onclick: () => speak(it.es, true) }, 'Lenta')),
        el('div', { class: 'row nowrap' },
          el('button', { class: 'ghost grow', type: 'button', 'data-act': 'redo1', onclick: () => { redo.push(it); i++; card(); } }, 'Da rifare'),
          el('button', { class: 'btn accent grow', type: 'button', 'data-act': 'good', onclick: () => { i++; card(); } }, 'Detta bene'))));
      speak(it.es, false);
    }
    card();
  }

  // ================================================================ FRASARIO
  function phrasebook(cat) {
    api.setTitle('Il mio frasario'); api.section && api.section('frasario');
    const units = S.units();
    let added = S.added();
    const inReview = p => (units[p.u] && units[p.u].done) || added.has(p.id);
    const tabs = el('div', { class: 'tabs', role: 'tablist' },
      [{ id: 'all', name: 'Tutte' }, ...CATS].map(c => el('button', { type: 'button', role: 'tab', 'aria-selected': String(c.id === cat), 'data-cat': c.id, onclick: () => swap(phrasebook, c.id) }, c.name)));
    const q = el('input', { class: 'field', type: 'search', placeholder: 'Cerca (italiano o spagnolo)', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Cerca nel frasario' });
    const list = el('ul', { class: 'es-phs' });
    const count = h('p', 'small muted', '');
    const items = PHRASES.filter(p => cat === 'all' || p.cat === cat);
    function paint() {
      const s = fold(norm(q.value));
      const shown = items.filter(p => !s || fold(norm(p.es + ' ' + p.it + ' ' + p.note)).includes(s));
      count.textContent = shown.length + ' frasi';
      list.replaceChildren(...shown.map(p => {
        const on = inReview(p), auto = units[p.u] && units[p.u].done;
        const b = el('button', { class: 'ghost sm es-add' + (on ? ' on' : ''), type: 'button', 'data-add': p.id, 'aria-pressed': String(on), ...(auto ? { disabled: '' } : {}) }, on ? 'In ripasso' : '+ Ripasso');
        b.onclick = () => {
          added = S.added();
          if (added.has(p.id)) added.delete(p.id); else added.add(p.id);
          api.store.set('spanish:added', [...added]); paint();
        };
        return phraseRow(p, el('div', { class: 'es-ph-foot' }, el('span', { class: 'small muted' }, CATS.find(c => c.id === p.cat).name), b));
      }));
    }
    q.addEventListener('input', paint);
    const addAll = cat !== 'all' ? el('button', { class: 'ghost sm', type: 'button', 'data-act': 'addcat', onclick: () => {
      added = S.added(); items.forEach(p => added.add(p.id)); api.store.set('spanish:added', [...added]); paint();
    } }, 'Tutta la categoria nel ripasso') : null;
    const rep = hasTTS() ? el('button', { class: 'ghost sm', type: 'button', 'data-act': 'repeat', onclick: () => go(repeat, items, 'Ascolta e ripeti · frasario') }, 'Ascolta e ripeti') : null;
    app.append(h('h2', 'es-title', 'Il mio frasario'),
      h('p', 'small muted', 'Frasi costruite su come parli tu. Entrano nel ripasso quando fai l\'unità collegata, o subito con «+ Ripasso».'),
      tabs, q, el('div', { class: 'row es-mt' }, addAll, rep), count, list);
    paint();
  }

  // ================================================================ TABELLE VERBI
  function verbs(inf) {
    api.setTitle('Tabelle verbi'); api.section && api.section('verbi');
    const v = VERBS.find(x => x.inf === inf) || VERBS[0];
    const chips = el('div', { class: 'es-chips' }, VERBS.map(x => el('button', { type: 'button', class: 'es-chip', 'aria-pressed': String(x === v), 'data-verb': x.inf, onclick: () => swap(verbs, x.inf) }, x.inf)));
    const P = ['yo', 'tú', 'él / ella / usted', 'nosotros', 'vosotros', 'ellos / ustedes'];
    const tense = (name, forms, labels = P, note) => el('section', { class: 'card es-tense' },
      h('h3', '', name), note ? h('p', 'small muted', note) : null,
      el('table', {}, el('tbody', {}, forms.map((f, i) => el('tr', {}, el('th', { scope: 'row' }, labels[i]),
        el('td', { lang: 'es' }, hasTTS() && f !== '—' ? el('button', { class: 'es-form', type: 'button', onclick: () => speak(f, false) }, f) : f))))));
    app.append(h('h2', 'es-title', 'Tabelle verbi'),
      h('p', 'small muted', 'I ' + VERBS.length + ' verbi più usati, nei tempi del corso.' + (hasTTS() ? ' Tocca una forma per sentirla.' : '')),
      chips,
      el('div', { class: 'card es-vhead' }, el('h2', { lang: 'es' }, v.inf), h('p', '', v.it),
        h('p', 'small muted', 'gerundio: ' + v.ger + ' · participio: ' + v.part), v.note ? h('p', 'small es-note', v.note) : null),
      el('div', { class: 'es-tenses' },
        tense('Presente', v.pres),
        tense('Pretérito perfecto', v.perf, P, 'oggi, questa settimana, mai/già'),
        tense('Pretérito indefinido', v.indef, P, 'ieri, il fine settimana scorso, nel 2020'),
        tense('Imperfecto', v.imperf, P, 'da bambino, prima, abitudini e descrizioni'),
        tense('Futuro', v.fut),
        tense('Condicional', v.cond),
        tense('Presente de subjuntivo', v.subj, P, 'ojalá, quiero que, cuando + futuro'),
        v.imp ? tense('Imperativo', v.imp, ['tú', 'usted', 'vosotros', 'ustedes'], 'negativo: no + subjuntivo (no hables, no habléis)') : null));
  }

  go(home);
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
