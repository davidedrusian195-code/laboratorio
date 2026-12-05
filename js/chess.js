// Corso di SCACCHI: finali alla maniera del maestro, tattica per temi, partite col motore con analisi, principi.
// Modulo per il guscio: export mount(root, api). Tutto offline (chess.js + Stockfish in un Web Worker).
import { Chess } from '../vendor/chess/chess.js';
import { Board, NAMES } from './chess-board.js';
import PIECES from './chess-pieces.js';
import { getEngine, levelOptions, FULL, cpOf, fmtScore } from './chess-engine.js';
import ENDINGS from '../data/chess/endings.js';
import TACTICS from '../data/chess/tactics.js';
import PRINCIPLES from '../data/chess/principles.js';

// ---------------------------------------------------------------- utilità
export const T = { delay: 450 };          // ritardo della risposta dell'avversario (i test lo azzerano)
const wait = ms => new Promise(r => setTimeout(r, ms));
const IT = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };
export const itSan = san => san.replace(/[KQRBN]/g, c => IT[c]);
export function uciMove(game, uci) { return game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined }); }
export function sanOf(fen, uci) { try { return uciMove(new Chess(fen), uci).san; } catch (e) { return uci; } }
// "1. Cc7+ Rf8 2. Cxa6" partendo da una FEN
export function lineText(fen, ucis, max = 99) {
  const g = new Chess(fen); let out = []; let n = +fen.split(' ')[5] || 1;
  for (let i = 0; i < ucis.length && i < max; i++) {
    let m; try { m = uciMove(g, ucis[i]); } catch (e) { break; }
    if (m.color === 'w') out.push(n + '. ' + itSan(m.san));
    else { out.push((i === 0 ? n + '... ' : '') + itSan(m.san)); n++; }
  }
  return out.join(' ');
}
const sideName = c => (c === 'w' ? 'il Bianco' : 'il Nero');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const uciOf = m => m.from + m.to + (m.promotion || '');
// punteggio (bianco) → per il giocatore
const pov = (score, color, cap = 3000) => (color === 'w' ? 1 : -1) * cpOf(score, cap);
function verdict(v) { return v >= 250 ? 'vinto' : v <= -250 ? 'perso' : Math.abs(v) < 80 ? 'patta' : v > 0 ? 'meglio per te' : 'peggio per te'; }

const ALL_POS = ENDINGS.flatMap(L => L.positions.map((p, i) => ({ ...p, id: L.id + '-' + (i + 1), lesson: L, index: i })));
const POS_BY_ID = Object.fromEntries(ALL_POS.map(p => [p.id, p]));
const PROB_BY_ID = Object.fromEntries(TACTICS.problems.map(p => [p.id, p]));
const THEME_BY_ID = Object.fromEntries(TACTICS.themes.map(t => [t.id, t]));
const ALL_QUIZ = PRINCIPLES.flatMap(P => P.quiz.map((q, i) => ({ ...q, id: P.id + '-' + (i + 1), pr: P })));
export function quizFen(q) { if (q.fen) return q.fen; const c = new Chess(); for (const m of q.moves.split(' ')) c.move(m); return c.fen(); }

// ---------------------------------------------------------------- mount
export async function mount(root, api) {
  if (!document.querySelector('link[data-c="chess"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/chess.css', import.meta.url).href; l.dataset.c = 'chess'; document.head.append(l); }
  const { el, store } = api;
  root.classList.add('chess');

  // ---------------- salvataggi
  const S = {
    get done() { return store.get('chess:done', { e: {}, t: {}, q: {} }); },
    mark(kind, id, val = true) { const d = this.done; d[kind][id] = val; store.set('chess:done', d); progress(); markToday(kind, id); },
    failed() { return store.get('chess:failed', {}); },
    fail(id) { const f = this.failed(); f[id] = (f[id] || 0) + 1; store.set('chess:failed', f); },
    clearFail(id) { const f = this.failed(); delete f[id]; store.set('chess:failed', f); },
  };
  function lessonDone(L) { const d = S.done.e; return L.positions.every((p, i) => d[L.id + '-' + (i + 1)]); }
  function progress() {
    const d = S.done;
    const done = ENDINGS.filter(lessonDone).length + Object.keys(d.t).filter(k => PROB_BY_ID[k]).length + Object.keys(d.q).filter(k => ALL_QUIZ.some(q => q.id === k)).length;
    const total = ENDINGS.length + TACTICS.problems.length + ALL_QUIZ.length;
    store.set('progress:chess', { done, total });
    return { done, total };
  }
  progress();

  // ---------------- allenamento di oggi
  function todayPlan() {
    const d = today();
    let t = store.get('chess:today', null);
    if (t && t.date === d) return t;
    const done = S.done, failed = S.failed();
    const ending = (ALL_POS.find(p => !done.e[p.id]) || ALL_POS[Math.floor(Math.random() * ALL_POS.length)]).id;
    const probs = [];
    for (const id of Object.keys(failed)) if (PROB_BY_ID[id] && !done.t[id] && probs.length < 2) probs.push(id);
    // poi i problemi non risolti, un tema per volta (dal più facile)
    const byTheme = TACTICS.themes.map(th => TACTICS.problems.filter(p => p.theme === th.id && !done.t[p.id] && !probs.includes(p.id)));
    const start = Math.floor(Math.random() * byTheme.length);
    for (let round = 0; probs.length < 5 && round < 20; round++) {
      let added = false;
      for (let k = 0; k < byTheme.length && probs.length < 5; k++) { const l = byTheme[(start + k) % byTheme.length]; if (l[round]) { probs.push(l[round].id); added = true; } }
      if (!added) break;
    }
    while (probs.length < 5) { const p = TACTICS.problems[Math.floor(Math.random() * TACTICS.problems.length)].id; if (!probs.includes(p)) probs.push(p); }
    t = { date: d, items: [{ k: 'e', id: ending }, ...probs.map(id => ({ k: 't', id })), { k: 'g', id: 'game' }], done: {} };
    store.set('chess:today', t);
    return t;
  }
  function markToday(kind, id) {
    const t = store.get('chess:today', null); if (!t || t.date !== today()) return;
    if (t.items.some(i => i.k === kind && i.id === id)) { t.done[kind + ':' + id] = true; store.set('chess:today', t); }
  }
  function nextToday() { const t = todayPlan(); return t.items.find(i => !t.done[i.k + ':' + i.id]); }
  function openItem(it, ctx) {
    if (!it) return go(homeView);
    if (it.k === 'e') { const p = POS_BY_ID[it.id]; return go(lessonView, p.lesson, p.index, ctx); }
    if (it.k === 't') return go(problemView, PROB_BY_ID[it.id], ctx);
    if (it.k === 'g') return go(playView, ctx);
  }

  // ---------------- navigazione a pila
  const stack = [];
  let cleanup = [];
  function leave() { for (const f of cleanup.splice(0)) { try { f(); } catch (e) {} } api.closeSheet && api.closeSheet(); }
  function show() {
    leave();
    root.replaceChildren();
    const [fn, args] = stack[stack.length - 1];
    fn(...args);
    api.onBack(() => { if (stack.length > 1) { stack.pop(); show(); return true; } leave(); return false; });
    api.scrollTop();
  }
  function go(fn, ...args) { stack.push([fn, args]); show(); }
  function replace(fn, ...args) { stack.pop(); go(fn, ...args); }
  const onLeave = f => cleanup.push(f);

  // ---------------- pezzi d'interfaccia
  const h = (tag, attrs, ...kids) => el(tag, attrs || {}, ...kids);
  const html = (tag, cls, markup) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = markup; return e; }; // solo teoria statica
  const btn = (text, onclick, cls = 'ghost') => h('button', { class: cls, type: 'button', onclick }, text);
  function pill(title, markup, open) { const d = h('details', { class: 'pill' }, h('summary', {}, title)); d.append(html('div', 'theory', markup)); if (open) d.open = true; return d; }
  function statusLine() {
    const dot = h('span', { class: 'turn' }); const txt = h('span', {});
    const box = h('div', { class: 'status', 'aria-live': 'polite' }, dot, txt);
    return { box, set(game, text) { dot.className = 'turn ' + game.turn(); txt.textContent = text; } };
  }
  function feedback() { const f = h('div', { class: 'feedback', hidden: '' }); return f; }
  function say(f, kind, title, ...rest) {
    f.hidden = false; f.className = 'feedback ' + (kind || '');
    f.replaceChildren(h('b', { class: kind || '' }, title), ...rest.filter(Boolean).map(r => typeof r === 'string' ? h('p', { class: 'small', style: 'margin:6px 0 0' }, r) : r));
  }
  function engineOk() { const e = getEngine(); return !e.failed; }
  async function engineTry(fen, o) { try { return await getEngine().analyse(fen, o); } catch (e) { return null; } }
  function withTimeout(p, ms) { return Promise.race([p, wait(ms).then(() => null)]); }

  // ================================================================ HOME
  function homeView() {
    api.setTitle('Scacchi');
    const pr = progress();
    const d = S.done;
    const t = todayPlan();
    const todayList = h('ol', {});
    for (const it of t.items) {
      const ok = t.done[it.k + ':' + it.id];
      let label;
      if (it.k === 'e') { const p = POS_BY_ID[it.id]; label = 'Finale: ' + p.lesson.title + ' (' + (p.index + 1) + ')'; }
      else if (it.k === 't') { const p = PROB_BY_ID[it.id]; label = 'Tattica: ' + THEME_BY_ID[p.theme].title; }
      else label = 'Una partita contro il computer';
      const b = h('button', { type: 'button', class: 'ghost sm', style: 'border:0;padding:0 4px;min-height:36px;text-align:left', onclick: () => openItem(it, { today: true }) }, (ok ? '✓ ' : '') + label);
      todayList.append(h('li', { class: ok ? 'ok' : '' }, b));
    }
    const nDone = t.items.filter(i => t.done[i.k + ':' + i.id]).length;
    const nx = nextToday();
    const todayCard = h('div', { class: 'card today stack' },
      h('p', { class: 'kicker', style: 'margin:0' }, 'ALLENAMENTO DI OGGI · ' + nDone + '/' + t.items.length),
      h('p', { class: 'small muted', style: 'margin:0' }, 'Un finale, cinque problemi, una partita. Circa 30 minuti.'),
      todayList,
      nx ? btn(nDone ? 'Continua' : 'Inizia', () => openItem(nx, { today: true }), 'btn accent block') : h('p', { class: 'msg ok' }, 'Fatto per oggi. Bravo.'));

    const nE = ENDINGS.filter(lessonDone).length, nT = Object.keys(d.t).filter(k => PROB_BY_ID[k]).length, nQ = Object.keys(d.q).length;
    const game = store.get('chess:game', null);
    const sec = (glyph, title, sub, stat, fn) => h('button', { class: 'sec', type: 'button', onclick: fn },
      glyphBox(glyph), h('span', {}, h('span', { class: 't' }, title), h('span', { class: 'd' }, sub)), h('span', { class: 's' }, stat));
    root.append(
      h('p', { class: 'kicker' }, 'SCACCHI · ' + pr.done + '/' + pr.total),
      h('h1', {}, 'Teoria giocando'),
      h('p', { class: 'lead' }, 'Come col maestro: niente aperture a memoria. Posizioni concrete da giocare, pillole brevi, i tuoi errori analizzati.'),
      todayCard,
      h('div', { class: 'stack', style: 'margin-top:14px' },
        sec('wK', 'Finali', 'Re e pedone, Lucena, Philidor… giocati contro il motore', nE + '/' + ENDINGS.length, () => go(endingsView)),
        sec('wN', 'Tattica per temi', TACTICS.themes.length + ' temi, ' + TACTICS.problems.length + ' problemi', nT + '/' + TACTICS.problems.length, () => go(themesView)),
        sec('wQ', 'Gioca contro il computer', game && !game.result ? 'Partita in corso: riprendila' : 'Livello 1200–2000, poi analisi degli errori', '', () => go(playView, {})),
        sec('wP', 'Principi', 'Centro, sviluppo, arrocco, piani: poche idee', nQ + '/' + ALL_QUIZ.length, () => go(principlesView))),
      h('div', { class: 'row', style: 'margin-top:14px' },
        btn('I miei errori (' + store.get('chess:errors', []).length + ')', () => go(errorsView)),
        btn('Info', () => go(infoView))));
  }
  function glyphBox(key) {
    const s = h('span', { class: 'g' });
    s.style.backgroundImage = 'url("' + PIECES[key] + '")';
    return s;
  }

  // ================================================================ FINALI
  function endingsView() {
    api.setTitle('Finali');
    const d = S.done.e;
    const list = h('ul', { class: 'list' });
    ENDINGS.forEach((L, i) => {
      const n = L.positions.filter((p, k) => d[L.id + '-' + (k + 1)]).length;
      list.append(h('li', {}, h('button', { class: 'item' + (n === L.positions.length ? ' done' : ''), type: 'button', onclick: () => go(lessonView, L, null, {}) },
        h('span', { class: 'n' }, String(i + 1).padStart(2, '0')), h('span', {}, h('span', { class: 't' }, L.title), h('span', { class: 'd' }, L.sub)),
        h('span', { class: 's' }, n + '/' + L.positions.length))));
    });
    root.append(h('p', { class: 'kicker' }, 'FINALI'), h('h2', {}, 'Alla maniera del maestro'),
      h('p', { class: 'lead' }, 'Una pillola, poi giochi la posizione contro Stockfish con un obiettivo. Se sbagli ti mostro cosa è successo e riprovi.'), list);
  }

  function lessonView(L, idx, ctx = {}) {
    api.setTitle(L.title);
    const d = S.done.e;
    if (idx == null) { idx = L.positions.findIndex((p, k) => !d[L.id + '-' + (k + 1)]); if (idx < 0) idx = 0; }
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    L.positions.forEach((p, k) => tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === idx), onclick: () => replace(lessonView, L, k, ctx) }, (d[L.id + '-' + (k + 1)] ? '✓ ' : '') + 'Posizione ' + (k + 1))));
    const host = h('div', {});
    root.append(h('p', { class: 'kicker' }, 'FINALE · ' + L.sub.toUpperCase()), h('h2', {}, L.title), pill('La pillola', L.pill, !Object.keys(d).some(k => k.startsWith(L.id + '-'))), tabs, host);
    endingTrainer(host, L, idx, ctx);
  }

  function endingTrainer(host, L, idx, ctx) {
    const pos = L.positions[idx];
    const id = L.id + '-' + (idx + 1);
    const goal = pos.goal;
    let game = new Chess(pos.fen);
    const me = game.turn();
    const cut = pos.cut || (pos.expect === 'win' ? 150 : 250);
    let userMoves = 0, busy = false, over = false, pre = null, last = null, pendingPromo = null, lastPost = null;
    const fens = [];          // pila per "annulla"
    const stat = statusLine();
    const fb = feedback();
    const board = new Board(h('div', {}), { orientation: me, onMove: m => userMove(m) });
    const goalLine = h('p', { class: 'goal' }, h('b', {}, 'Obiettivo'), pos.task);
    const counter = h('span', { class: 'tag' });
    const tools = h('div', { class: 'tools' },
      btn('Aiuto', () => helpEnding()), btn('Indietro', () => undo()), btn('Ricomincia', () => restart()), btn('Gira', () => board.toggleFlip()));
    host.append(goalLine, stat.box, board.el, tools, fb);
    const startMsg = () => 'Giochi col ' + (me === 'w' ? 'Bianco.' : 'Nero.');
    function paint(text) {
      board.set({ game, movable: busy || over ? null : me, last });
      let c = '';
      if (goal.moves) c = ' · mossa ' + userMoves + '/' + goal.moves;
      stat.set(game, (text || (game.turn() === me ? 'Tocca a te.' : 'Il motore pensa…')) + c);
    }
    function analysePre() {
      const fen = game.fen();
      pre = { fen, p: engineTry(fen, { movetime: 450, depth: 24, options: FULL }) };
    }
    paint('Tocca a te. ' + startMsg());
    analysePre();
    onLeave(() => { over = true; getEngine().cancelAll && engineOk() && getEngine().cancelAll(); });

    function counts(g, color) { return g.board().flat().filter(p => p && p.color === color); }
    function terminal(afterUser) {
      // ritorna {win:true/false, text} oppure null
      const opp = me === 'w' ? 'b' : 'w';
      if (game.isCheckmate()) return game.turn() === opp ? { win: true, text: 'Scacco matto!' } : { win: false, text: 'Hai subito scacco matto.' };
      if (game.isStalemate()) return pos.expect === 'draw' ? { win: true, text: 'Stallo: patta. Missione compiuta.' } : { win: false, text: 'Stallo! Il re avversario non ha mosse e non è sotto scacco: è patta.' };
      if (game.isDraw()) return pos.expect === 'draw' ? { win: true, text: 'Patta raggiunta.' } : { win: false, text: game.isInsufficientMaterial() ? 'Materiale insufficiente: è patta.' : 'Patta per ripetizione o regola delle 50 mosse.' };
      const mine = counts(game, me), theirs = counts(game, opp);
      if (goal.type === 'capture' && theirs.length === 1) return { win: true, text: 'Il re avversario è rimasto solo.' };
      if (goal.type !== 'draw' && theirs.some(p => p.type === 'q') && !counts(new Chess(pos.fen), opp).some(p => p.type === 'q') && !afterUser) return { win: false, text: 'L\'avversario ha fatto donna.' };
      if (pos.expect === 'win' && mine.length === 1) return { win: false, text: 'Ti è rimasto solo il re.' };
      return null;
    }
    async function userMove(m) {
      if (busy || over) return;
      const before = game.fen();
      let mv; try { mv = game.move(m); } catch (e) { paint(); return; }
      fens.push({ fen: before, last, userMoves });
      userMoves++; last = [mv.from, mv.to]; fb.hidden = true; board.setArrows([]);
      busy = true; paint();
      // promozione: la nuova donna è al sicuro?
      if (goal.type === 'promote' && mv.promotion) {
        const caps = game.moves({ verbose: true }).filter(x => x.to === mv.to);
        if (!caps.length) return finish(true, 'Promozione! La nuova ' + NAMES[mv.promotion] + ' è al sicuro.');
        pendingPromo = mv.to;
      }
      const t = terminal(true); if (t) return finish(t.win, t.text);
      // il motore valuta e risponde
      const preRes = pre && pre.fen === before ? await pre.p : null;
      const post = await engineTry(game.fen(), { movetime: 650, depth: 26, options: FULL });
      if (over) return;
      if (!post || !post.bestmove) { busy = false; paint(); return say(fb, 'no', 'Il motore non è disponibile.', 'Senza motore non posso rispondere alle tue mosse. Riprova più tardi.'); }
      const v = pov(post.lines[0].score, me); lastPost = post;
      const vBefore = preRes && preRes.lines[0] ? pov(preRes.lines[0].score, me) : null;
      const lost = pos.expect === 'win' ? (v < cut && (vBefore == null || vBefore >= cut)) : (v < -cut && (vBefore == null || vBefore > -cut));
      if (lost && pos.strict !== false) return mistake(mv, before, preRes, post, v, vBefore);
      if (goal.type === 'keep' && v < goal.min) return mistake(mv, before, preRes, post, v, vBefore);
      await reply(post.bestmove);
    }
    async function reply(uci) {
      await wait(T.delay);
      if (over) return;
      let r; try { r = uciMove(game, uci); } catch (e) { busy = false; paint(); return; }
      last = [r.from, r.to];
      if (pendingPromo) { const sq = pendingPromo; pendingPromo = null; if (r.to === sq) return finish(false, 'La nuova donna è stata catturata: promuovi solo quando la casa è sicura.'); return finish(true, 'Promozione riuscita: la nuova donna resta in gioco.'); }
      const t = terminal(false); if (t) return finish(t.win, t.text);
      if (goal.type === 'mate' && userMoves >= goal.moves) return finish(false, 'Hai usato tutte le ' + goal.moves + ' mosse senza dare matto.');
      if (goal.type === 'capture' && userMoves >= goal.moves) return finish(false, 'Mosse finite: l\'avversario ha ancora materiale.');
      if ((goal.type === 'draw' || goal.type === 'keep') && userMoves >= goal.moves) return finish(true, goal.type === 'draw' ? 'Hai tenuto per ' + goal.moves + ' mosse: patta.' : 'Vantaggio mantenuto per ' + goal.moves + ' mosse.');
      busy = false; paint(); analysePre();
    }
    function finish(win, text) {
      over = true; busy = false; paint(win ? 'Obiettivo raggiunto.' : 'Obiettivo mancato.');
      if (win) {
        S.mark('e', id);
        const nextIdx = idx + 1 < L.positions.length ? idx + 1 : null;
        const nextL = ENDINGS[ENDINGS.indexOf(L) + 1];
        const nx = ctx.today ? nextToday() : null;
        say(fb, 'ok', text, pos.explain,
          h('div', { class: 'row', style: 'margin-top:8px' },
            ctx.today ? (nx ? btn('Avanti (allenamento di oggi)', () => openItem(nx, ctx), 'btn accent') : btn('Allenamento finito', () => { stack.length = 1; show(); }, 'btn accent'))
              : nextIdx != null ? btn('Posizione successiva', () => replace(lessonView, L, nextIdx, ctx), 'btn accent')
                : nextL ? btn('Lezione successiva: ' + nextL.title, () => replace(lessonView, nextL, 0, ctx), 'btn accent') : null,
            btn('Rigioca', () => restart())));
      } else {
        say(fb, 'no', text, 'Riprova: puoi tornare indietro di una mossa o ricominciare. L\'aiuto ti dà i passi.',
          h('div', { class: 'row', style: 'margin-top:8px' }, btn('Indietro di una mossa', () => undo(), 'btn'), btn('Ricomincia', () => restart())));
      }
    }
    function mistake(mv, before, preRes, post, v, vBefore) {
      busy = false; over = true;
      const pv = post.lines[0].pv.slice(0, 5);
      const bestTxt = preRes && preRes.bestmove ? itSan(sanOf(before, preRes.bestmove)) : null;
      const what = pos.expect === 'win' ? (v < -cut ? 'adesso è perso' : 'adesso è patta') : 'adesso è perso';
      if (preRes && preRes.bestmove) board.setArrows([{ from: preRes.bestmove.slice(0, 2), to: preRes.bestmove.slice(2, 4), cls: 'alt' }]);
      board.setMarks({ [mv.from]: 'bad', [mv.to]: 'bad' });
      paint('Attenzione.');
      say(fb, 'no', 'Dopo ' + itSan(mv.san) + ' ' + what + '.',
        'Valutazione: ' + (vBefore != null ? verdict(vBefore) + ' prima, ' : '') + verdict(v) + ' dopo (' + fmtScore(post.lines[0].score) + ').',
        bestTxt ? 'La mossa giusta era ' + bestTxt + ' (freccia verde).' : null,
        pv.length ? h('p', { class: 'small pv' }, 'Il seguito del motore: ' + lineText(game.fen(), pv)) : null,
        h('div', { class: 'row', style: 'margin-top:8px' },
          btn('Annulla la mossa', () => { board.setMarks({}); undo(); }, 'btn'),
          btn('Ricomincia', () => { board.setMarks({}); restart(); }),
          btn('Continua lo stesso', () => { board.setMarks({}); board.setArrows([]); fb.hidden = true; over = false; busy = true; paint(); reply(post.bestmove); })));
    }
    function undo() {
      if (busy && !over) return;
      const s = fens.pop(); if (!s) return;
      game = new Chess(s.fen); last = s.last; userMoves = s.userMoves; over = false; busy = false; pendingPromo = null;
      fb.hidden = true; board.setArrows([]); board.setMarks({}); paint(); analysePre();
    }
    function restart() { fens.length = 0; game = new Chess(pos.fen); last = null; userMoves = 0; over = false; busy = false; pendingPromo = null; fb.hidden = true; board.setArrows([]); board.setMarks({}); paint('Tocca a te.'); analysePre(); }
    async function helpEnding() {
      let best = null;
      if (!over && game.turn() === me && pre) { const r = await withTimeout(pre.p, 2500); if (r && r.bestmove) best = r; }
      const bestTxt = best ? itSan(sanOf(game.fen(), best.bestmove)) : null;
      api.help({
        title: L.title + ' · posizione ' + (idx + 1),
        steps: pos.steps,
        solution: (bestTxt ? 'Mossa migliore adesso: ' + bestTxt + ' (' + fmtScore(best.lines[0].score) + ')\n' : '') + 'Idea: ' + pos.explain,
        explain: 'Obiettivo: ' + pos.task,
        context: 'Corso di scacchi (finali, alla maniera del mio maestro). Lezione: ' + L.title + '. Posizione di partenza FEN: ' + pos.fen + '. Posizione attuale FEN: ' + game.fen() + '. Gioco con ' + (me === 'w' ? 'il Bianco' : 'il Nero') + '. Obiettivo: ' + pos.task + ' Mosse giocate finora: ' + (game.history().map(itSan).join(' ') || 'nessuna') + '. Spiegami senza darmi subito la soluzione: qual è il concetto chiave e cosa devo guardare?',
        onSolution: () => { if (best) board.setArrows([{ from: best.bestmove.slice(0, 2), to: best.bestmove.slice(2, 4), cls: 'alt' }]); },
      });
    }
  }

  // ================================================================ TATTICA
  function themesView() {
    api.setTitle('Tattica');
    const d = S.done.t;
    const list = h('ul', { class: 'list' });
    TACTICS.themes.forEach((th, i) => {
      const ps = TACTICS.problems.filter(p => p.theme === th.id);
      const n = ps.filter(p => d[p.id]).length;
      list.append(h('li', {}, h('button', { class: 'item' + (n === ps.length ? ' done' : ''), type: 'button', onclick: () => go(themeView, th) },
        h('span', { class: 'n' }, String(i + 1).padStart(2, '0')), h('span', {}, h('span', { class: 't' }, th.title), h('span', { class: 'd' }, th.sub)), h('span', { class: 's' }, n + '/' + ps.length))));
    });
    const mixed = btn('Misto: 5 problemi non ancora risolti', () => { const p = TACTICS.problems.filter(x => !d[x.id]); const q = p.length ? p[Math.floor(Math.random() * p.length)] : TACTICS.problems[0]; go(problemView, q, { mixed: true }); }, 'btn accent block');
    root.append(h('p', { class: 'kicker' }, 'TATTICA PER TEMI'), h('h2', {}, 'Riconoscere gli schemi'), h('p', { class: 'lead' }, 'Ogni tema: una pillola e problemi dal più facile al più difficile. Giochi tu le tue mosse, l\'app risponde con quelle dell\'avversario.'), mixed, h('div', { style: 'height:12px' }), list);
  }
  function themeView(th) {
    api.setTitle(th.title);
    const d = S.done.t, f = S.failed();
    const ps = TACTICS.problems.filter(p => p.theme === th.id);
    const list = h('ul', { class: 'list' });
    ps.forEach((p, i) => list.append(h('li', {}, h('button', { class: 'item' + (d[p.id] ? ' done' : ''), type: 'button', onclick: () => go(problemView, p, {}) },
      h('span', { class: 'n' }, String(i + 1).padStart(2, '0')),
      h('span', {}, h('span', { class: 't' }, 'Problema ' + (i + 1)), h('span', { class: 'd' }, 'Muove ' + sideName(p.fen.split(' ')[1]).slice(3) + ' · ' + '★'.repeat(p.lvl) + (p.n > 1 ? ' · ' + p.n + ' mosse' : ''))),
      h('span', { class: 's' }, d[p.id] ? (d[p.id].first ? 'al primo colpo' : 'risolto') : f[p.id] ? 'da rifare' : '')))));
    const first = ps.find(p => !d[p.id]) || ps[0];
    root.append(h('p', { class: 'kicker' }, 'TEMA'), h('h2', {}, th.title), pill('La pillola', th.pill, !ps.some(p => d[p.id])), btn(ps.some(p => d[p.id]) ? 'Continua' : 'Inizia', () => go(problemView, first, {}), 'btn accent block'), h('div', { style: 'height:12px' }), list);
  }

  function problemView(p, ctx = {}) {
    const th = THEME_BY_ID[p.theme];
    api.setTitle(th.title);
    const ps = TACTICS.problems.filter(x => x.theme === p.theme);
    const num = ps.indexOf(p) + 1;
    const me = p.fen.split(' ')[1];
    let game = new Chess(p.pre ? p.pre.fen : p.fen);
    let step = 0, busy = !!p.pre, over = false, wrong = false, sawSolution = false, last = null;
    const tried = [];
    const stat = statusLine(); const fb = feedback();
    const board = new Board(h('div', {}), { orientation: me, onMove: m => onMove(m) });
    const tools = h('div', { class: 'tools tools3' }, btn('Aiuto', () => helpProblem()), btn('Riprova', () => restart()), btn('Gira', () => board.toggleFlip()));
    root.append(h('p', { class: 'kicker' }, (ctx.today ? 'ALLENAMENTO DI OGGI · ' : '') + th.title.toUpperCase() + ' · ' + num + '/' + ps.length + ' · ' + '★'.repeat(p.lvl)),
      h('p', { class: 'goal' }, h('b', {}, 'Obiettivo'), (p.pre ? 'L\'avversario ha appena giocato. ' : '') + 'Muove ' + sideName(me).slice(3) + ': trova la combinazione vincente' + (p.n > 1 ? ' (' + p.n + ' mosse tue).' : '.')),
      stat.box, board.el, tools, fb);
    function paint(text) { board.set({ game, movable: busy || over || wrong ? null : me, last }); stat.set(game, text || (game.turn() === me ? 'Tocca a te.' : '…')); }
    paint(p.pre ? 'Guarda la mossa dell\'avversario…' : 'Tocca a te.');
    if (p.pre) (async () => { await wait(T.delay + 300); const m = uciMove(game, p.pre.move); last = [m.from, m.to]; busy = false; paint('L\'avversario ha giocato ' + itSan(m.san) + '. Tocca a te.'); })();
    onLeave(() => { over = true; });
    async function onMove(m) {
      if (busy || over || wrong) return;
      const before = game.fen();
      let mv; try { mv = game.move(m); } catch (e) { return paint(); }
      last = [mv.from, mv.to];
      const uci = uciOf(mv);
      const expected = p.line[step], alts = p.alts[step] || [];
      let ok = uci === expected || alts.includes(uci) || game.isCheckmate();
      let viaEngine = false;
      if (!ok && step > 0 && engineOk()) {
        busy = true; paint('Controllo la tua mossa…');
        const r = await withTimeout(engineTry(game.fen(), { movetime: 600, options: FULL }), 4000);
        busy = false;
        if (over) return;
        if (r && r.lines[0] && pov(r.lines[0].score, me) >= 300) { ok = true; viaEngine = true; }
      }
      if (!ok) return miss(mv, before);
      step++;
      if (uci !== expected || step >= p.line.length || game.isGameOver()) return solved(uci !== expected ? (viaEngine ? 'Anche questa vince (verificato col motore).' : 'Anche questa funziona.') : null);
      busy = true; paint();
      await wait(T.delay);
      if (over) return;
      const r = uciMove(game, p.line[step]); step++; last = [r.from, r.to]; busy = false;
      paint('L\'avversario risponde ' + itSan(r.san) + '. Continua.');
    }
    async function miss(mv, before) {
      wrong = true; tried.push(itSan(mv.san));
      if (!sawSolution) S.fail(p.id);
      board.setMarks({ [mv.from]: 'bad', [mv.to]: 'bad' });
      paint('Non è questa.');
      say(fb, 'no', itSan(mv.san) + ' non funziona.', 'Torna alla posizione e cerca ancora: usa l\'Aiuto se ti blocchi.', h('div', { class: 'row', style: 'margin-top:8px' }, btn('Riprova da qui', () => retry(before), 'btn')));
      if (engineOk() && !game.isGameOver()) {
        const r = await withTimeout(engineTry(game.fen(), { movetime: 500, options: FULL }), 3000);
        if (r && r.bestmove && wrong && !over) {
          board.setArrows([{ from: r.bestmove.slice(0, 2), to: r.bestmove.slice(2, 4), cls: 'bad' }]);
          say(fb, 'no', itSan(mv.san) + ' non funziona.', 'Risposta dell\'avversario: ' + itSan(sanOf(game.fen(), r.bestmove)) + ' (freccia rossa). Valutazione per te: ' + verdict(pov(r.lines[0].score, me)) + '.', h('div', { class: 'row', style: 'margin-top:8px' }, btn('Riprova da qui', () => retry(before), 'btn')));
        }
      }
    }
    function retry(fen) { game = new Chess(fen); wrong = false; board.setMarks({}); board.setArrows([]); fb.hidden = true; last = null; paint('Tocca a te.'); }
    function restart() { game = new Chess(p.fen); step = 0; wrong = false; over = false; busy = false; last = null; board.setMarks({}); board.setArrows([]); fb.hidden = true; paint('Tocca a te.'); }
    function solved(note) {
      over = true; paint('Risolto!');
      const first = !sawSolution && !tried.length;
      const prev = S.done.t[p.id];
      if (!sawSolution || prev) { S.mark('t', p.id, { first: (prev && prev.first) || first, date: today() }); S.clearFail(p.id); }
      markToday('t', p.id);
      const nextP = ps[ps.indexOf(p) + 1];
      const nx = ctx.today ? nextToday() : null;
      const unsolved = TACTICS.problems.filter(x => !S.done.t[x.id] && x.id !== p.id);
      say(fb, 'ok', sawSolution ? 'Fatto, con la soluzione: lo ritroverai nel ripasso.' : first ? 'Risolto al primo colpo!' : 'Risolto.', note, 'Soluzione: ' + lineText(p.fen, p.line), p.explain,
        h('div', { class: 'row', style: 'margin-top:8px' },
          ctx.today ? (nx ? btn('Avanti (allenamento di oggi)', () => openItem(nx, ctx), 'btn accent') : btn('Allenamento finito', () => { stack.length = 1; show(); }, 'btn accent'))
            : ctx.mixed ? (unsolved.length ? btn('Prossimo problema', () => replace(problemView, unsolved[Math.floor(Math.random() * unsolved.length)], ctx), 'btn accent') : null)
              : nextP ? btn('Prossimo problema', () => replace(problemView, nextP, ctx), 'btn accent') : btn('Tema finito', () => { stack.pop(); show(); }, 'btn accent'),
          btn('Rigioca', () => restart())));
    }
    function helpProblem() {
      const steps = [...th.steps, p.hint].filter(Boolean);
      api.help({
        title: th.title + ' · problema ' + num,
        steps,
        solution: lineText(p.fen, p.line),
        explain: p.explain,
        context: 'Corso di scacchi, tattica. Tema: ' + th.title + '. Posizione FEN: ' + p.fen + ' (muove ' + sideName(me).slice(3) + '). Obiettivo: trovare la combinazione vincente' + (p.n > 1 ? ' di ' + p.n + ' mosse' : '') + '. Mosse che ho provato: ' + (tried.join(', ') || 'nessuna') + '. Spiegami senza darmi subito la soluzione: cosa devo notare nella posizione?',
        onSolution: () => { sawSolution = true; const u = p.line[step] || p.line[0]; if (!over) board.setArrows([{ from: u.slice(0, 2), to: u.slice(2, 4), cls: 'alt' }]); },
      });
    }
  }

  // ================================================================ GIOCA
  function playView(ctx = {}) {
    api.setTitle('Gioca');
    const saved = store.get('chess:game', null);
    if (saved && !saved.result) return gameView(saved, ctx);
    const opts = store.get('chess:playopts', { color: 'w', elo: 1600, clock: 0 });
    const seg = (name, values, cur, onpick) => {
      const box = h('div', { class: 'seg', role: 'group', 'aria-label': name });
      for (const [v, label] of values) box.append(h('button', { type: 'button', 'aria-pressed': String(cur() === v), onclick: e => { onpick(v); for (const b of box.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, label));
      return box;
    };
    const eloOut = h('b', {}, String(opts.elo));
    const range = h('input', { type: 'range', min: '1200', max: '2000', step: '100', value: String(opts.elo), 'aria-label': 'Livello del computer', oninput: e => { opts.elo = +e.target.value; eloOut.textContent = opts.elo; } });
    root.append(h('p', { class: 'kicker' }, 'GIOCA CONTRO IL COMPUTER'), h('h2', {}, 'Nuova partita'),
      h('div', { class: 'card stack', style: 'margin-top:12px' },
        h('label', { class: 'small' }, 'Colore'), seg('Colore', [['w', 'Bianco'], ['b', 'Nero'], ['r', 'Casuale']], () => opts.color, v => { opts.color = v; }),
        h('label', { class: 'small' }, 'Livello del computer: ', eloOut, ' Elo circa'), range,
        h('label', { class: 'small' }, 'Orologio (facoltativo)'), seg('Orologio', [[0, 'Senza'], [15, '15+10'], [10, '10+5']], () => opts.clock, v => { opts.clock = v; }),
        btn('Inizia la partita', () => {
          store.set('chess:playopts', opts);
          const color = opts.color === 'r' ? (Math.random() < .5 ? 'w' : 'b') : opts.color;
          const g = { id: Date.now().toString(36), start: new Chess().fen(), moves: [], color, elo: opts.elo, clock: opts.clock ? { base: opts.clock * 60000, inc: (opts.clock === 15 ? 10 : 5) * 1000, w: opts.clock * 60000, b: opts.clock * 60000 } : null, result: null, date: today() };
          store.set('chess:game', g); replace(playView, ctx);
        }, 'btn accent block')),
      h('p', { class: 'small muted', style: 'margin-top:10px' }, 'Il motore gioca con tempo limitato per restare veloce sul telefono. A fine partita: "Analizza" e salva i tuoi errori come problemi.'));
    const hist = store.get('chess:games', []);
    if (hist.length) {
      const ul = h('ul', { class: 'list', style: 'margin-top:12px' });
      for (const g of hist.slice(0, 8)) ul.append(h('li', {}, h('button', { class: 'item', type: 'button', onclick: () => go(analysisView, g, {}) },
        h('span', { class: 'n' }, g.result), h('span', {}, h('span', { class: 't' }, (g.color === 'w' ? 'Bianco' : 'Nero') + ' contro ' + g.elo), h('span', { class: 'd' }, g.date + ' · ' + Math.ceil(g.moves.length / 2) + ' mosse')), h('span', { class: 's' }, 'Analizza'))));
      root.append(h('h3', { style: 'margin-top:18px' }, 'Partite recenti'), ul);
    }
  }

  function gameView(g, ctx) {
    const me = g.color, eng = g.color === 'w' ? 'b' : 'w';
    let game = new Chess(g.start);
    for (const u of g.moves) uciMove(game, u);
    let last = null, thinking = false, job = null, tick = null, turnStart = Date.now();
    if (g.moves.length) { const t = new Chess(g.start); let m; for (const u of g.moves) m = uciMove(t, u); last = [m.from, m.to]; }
    const stat = statusLine(); const fb = feedback();
    const board = new Board(h('div', {}), { orientation: me, onMove: m => userMove(m) });
    const movesBox = h('div', { class: 'moves', 'aria-label': 'Mosse' });
    const clockBox = g.clock ? h('div', { class: 'clock' }, h('span', {}), h('span', {})) : null;
    const tools = h('div', { class: 'tools' }, btn('Annulla', () => undo()), btn('Suggerisci', () => hint()), btn('Gira', () => board.toggleFlip()), btn('Abbandona', () => resignAsk()));
    const dlg = h('div', {});
    root.append(h('p', { class: 'kicker' }, (ctx.today ? 'ALLENAMENTO DI OGGI · ' : '') + 'PARTITA · TU ' + (me === 'w' ? 'BIANCO' : 'NERO') + ' · COMPUTER ' + g.elo), clockBox, stat.box, board.el, tools, dlg, movesBox, fb,
      h('div', { class: 'row' }, btn('Nuova partita', () => { if (!g.result && g.moves.length > 1) return newAsk(); store.del('chess:game'); replace(playView, ctx); })));
    onLeave(() => { if (job && job.cancel) job.cancel(); clearInterval(tick); save(); });
    function save() { if (!g.result) store.set('chess:game', g); }
    function paintMoves() {
      movesBox.replaceChildren();
      const t = new Chess(g.start); let n = 1;
      g.moves.forEach((u, i) => { const m = uciMove(t, u); if (m.color === 'w') movesBox.append(h('span', { class: 'no1' }, n + '.')); movesBox.append(h('span', {}, itSan(m.san))); if (m.color === 'b') n++; });
      movesBox.scrollTop = movesBox.scrollHeight;
    }
    function paint(text) {
      board.set({ game, movable: g.result || thinking || game.turn() !== me ? null : me, last });
      stat.set(game, text || (g.result ? 'Partita finita: ' + g.result : game.turn() === me ? (game.inCheck() ? 'Scacco! Tocca a te.' : 'Tocca a te.') : 'Il computer pensa…'));
      paintMoves(); paintClock();
    }
    function fmtT(ms) { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    function paintClock() {
      if (!clockBox) return;
      const run = g.result ? 0 : Date.now() - turnStart; const tw = g.clock.w - (game.turn() === 'w' ? run : 0), tb = g.clock.b - (game.turn() === 'b' ? run : 0);
      const [top, bot] = clockBox.children;
      const meT = me === 'w' ? tw : tb, enT = me === 'w' ? tb : tw;
      top.textContent = 'Computer ' + fmtT(enT); bot.textContent = 'Tu ' + fmtT(meT);
      top.className = !g.result && game.turn() === eng ? 'on' : ''; bot.className = !g.result && game.turn() === me ? 'on' : '';
      if (!g.result && (meT <= 0 || enT <= 0)) end(meT <= 0 ? (me === 'w' ? '0-1' : '1-0') : (me === 'w' ? '1-0' : '0-1'), meT <= 0 ? 'Tempo scaduto.' : 'Il computer ha finito il tempo.');
    }
    function spend(c) { if (!g.clock) return; g.clock[c] -= Date.now() - turnStart; g.clock[c] += g.clock.inc; turnStart = Date.now(); }
    if (g.clock) { tick = setInterval(paintClock, 250); }
    function checkEnd() {
      if (game.isCheckmate()) return end(game.turn() === 'w' ? '0-1' : '1-0', game.turn() === me ? 'Scacco matto: hai perso.' : 'Scacco matto: hai vinto!');
      if (game.isStalemate()) return end('½-½', 'Stallo: patta.');
      if (game.isInsufficientMaterial()) return end('½-½', 'Materiale insufficiente: patta.');
      if (game.isThreefoldRepetition()) return end('½-½', 'Triplice ripetizione: patta.');
      if (game.isDraw()) return end('½-½', 'Regola delle 50 mosse: patta.');
      return false;
    }
    function end(result, text) {
      g.result = result; g.reason = text; clearInterval(tick);
      store.del('chess:game');
      const hist = store.get('chess:games', []); hist.unshift({ id: g.id, start: g.start, moves: g.moves, color: g.color, elo: g.elo, result, reason: text, date: g.date }); store.set('chess:games', hist.slice(0, 20));
      markToday('g', 'game');
      paint();
      const nx = ctx.today ? nextToday() : null;
      say(fb, result === '½-½' ? '' : ((result === '1-0') === (me === 'w') ? 'ok' : 'no'), text, 'Risultato ' + result + '. Ora la parte utile: guarda dove hai perso valore.',
        h('div', { class: 'row', style: 'margin-top:8px' }, btn('Analizza la partita', () => replace(analysisView, hist[0], ctx), 'btn accent'), nx ? btn('Avanti (allenamento di oggi)', () => openItem(nx, ctx)) : null));
      return true;
    }
    async function userMove(m) {
      if (thinking || g.result || game.turn() !== me) return;
      let mv; try { mv = game.move(m); } catch (e) { return paint(); }
      spend(me); g.moves.push(uciOf(mv)); last = [mv.from, mv.to]; board.setArrows([]); fb.hidden = true; save();
      if (checkEnd()) return;
      engineMove();
    }
    async function engineMove() {
      thinking = true; paint();
      const mt = Math.round(250 + (g.elo - 1200) * 0.6);
      try {
        job = getEngine().analyse(game.fen(), { movetime: mt, options: levelOptions(g.elo) });
        const r = await job; job = null;
        await wait(Math.max(0, T.delay - mt));
        if (g.result || !r.bestmove) { thinking = false; return paint(); }
        const m = uciMove(game, r.bestmove); spend(eng); g.moves.push(uciOf(m)); last = [m.from, m.to]; thinking = false; save();
        if (!checkEnd()) paint();
      } catch (e) {
        thinking = false; job = null;
        if (e && e.cancelled) return;
        paint('Il motore non è disponibile.');
        say(fb, 'no', 'Motore non disponibile', 'Non riesco ad avviare Stockfish su questo dispositivo.');
      }
    }
    function undo() {
      if (g.result) return;
      if (thinking && job) { job.cancel(); thinking = false; }
      // togli la risposta del computer e la tua mossa
      const n = game.turn() === me ? 2 : 1;
      for (let i = 0; i < n && g.moves.length; i++) g.moves.pop();
      game = new Chess(g.start); last = null; for (const u of g.moves) { const m = uciMove(game, u); last = [m.from, m.to]; }
      board.setArrows([]); save(); paint();
      if (game.turn() !== me) engineMove();
    }
    async function hint() {
      if (g.result || game.turn() !== me) return;
      stat.set(game, 'Cerco un suggerimento…');
      const r = await engineTry(game.fen(), { movetime: 900, options: FULL });
      if (!r || !r.bestmove) return paint();
      board.setArrows([{ from: r.bestmove.slice(0, 2), to: r.bestmove.slice(2, 4), cls: 'alt' }]);
      paint('Suggerimento: ' + itSan(sanOf(game.fen(), r.bestmove)) + ' (' + fmtScore(r.lines[0].score) + ').');
    }
    function confirmBox(text, yes, yesLabel) {
      dlg.replaceChildren(h('div', { class: 'dlg', role: 'alertdialog' }, h('p', {}, text), h('div', { class: 'row' }, btn(yesLabel, () => { dlg.replaceChildren(); yes(); }, 'btn accent'), btn('No', () => dlg.replaceChildren()))));
    }
    function resignAsk() { if (!g.result) confirmBox('Abbandoni la partita?', () => end(me === 'w' ? '0-1' : '1-0', 'Hai abbandonato.'), 'Sì, abbandono'); }
    function newAsk() { confirmBox('La partita in corso andrà persa (conta come abbandono). Nuova partita?', () => { end(me === 'w' ? '0-1' : '1-0', 'Hai abbandonato.'); store.del('chess:game'); replace(playView, ctx); }, 'Sì, nuova'); }
    paint();
    if (!g.result && game.turn() !== me && !checkEnd()) engineMove();
  }

  // ---------------------------------------------------------------- analisi
  const TH = [[300, 3, 'errore grave', '??'], [120, 2, 'errore', '?'], [50, 1, 'imprecisione', '?!']];
  function classify(loss) { for (const [t, q, name, sym] of TH) if (loss >= t) return { q, name, sym }; return null; }
  function analysisView(g, ctx = {}) {
    api.setTitle('Analisi');
    const fens = [g.start]; const sans = []; const ucis = g.moves.slice();
    { const t = new Chess(g.start); for (const u of ucis) { const m = uciMove(t, u); sans.push(m.san); fens.push(t.fen()); } }
    const N = ucis.length;
    const cache = store.get('chess:analysis', null);
    const A = cache && cache.id === g.id && cache.n === N ? cache : { id: g.id, n: N, ev: [], best: [], pv: [] };
    let cur = N, stopped = false;
    const board = new Board(h('div', {}), { orientation: g.color });
    const bar = h('div', { class: 'bar progress' }, h('i', { style: 'width:0%' }));
    const prog = h('p', { class: 'small muted', 'aria-live': 'polite' });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'graph'); svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Grafico della valutazione');
    const movesBox = h('div', { class: 'moves' });
    const info = h('div', { class: 'feedback' });
    const summary = h('div', {});
    const nav = h('div', { class: 'tools' }, btn('⏮', () => goTo(0)), btn('◀', () => goTo(cur - 1)), btn('▶', () => goTo(cur + 1)), btn('⏭', () => goTo(N)));
    nav.children[0].setAttribute('aria-label', 'Inizio'); nav.children[1].setAttribute('aria-label', 'Mossa precedente'); nav.children[2].setAttribute('aria-label', 'Mossa successiva'); nav.children[3].setAttribute('aria-label', 'Fine');
    root.append(h('p', { class: 'kicker' }, 'ANALISI · ' + g.result + ' · TU ' + (g.color === 'w' ? 'BIANCO' : 'NERO')), h('h2', {}, 'Dove si è decisa la partita'), prog, bar, svg, board.el, nav, info, movesBox, summary);
    svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(); if (r.width) goTo(Math.round((e.clientX - r.left) / r.width * N)); });
    onLeave(() => { stopped = true; if (job && job.cancel) job.cancel(); });
    let job = null;
    const evAt = i => A.ev[i];
    function lossAt(i) { // mossa i (da posizione i a i+1)
      if (evAt(i) == null || evAt(i + 1) == null) return null;
      if (A.best[i] === ucis[i]) return 0;
      const s = moverOf(i) === 'w' ? 1 : -1;
      return Math.max(0, s * (evAt(i) - evAt(i + 1)));
    }
    const moverOf = i => { const first = g.start.split(' ')[1]; return (i % 2 === 0) === (first === 'w') ? 'w' : 'b'; };
    function drawGraph() {
      svg.replaceChildren();
      const NS = 'http://www.w3.org/2000/svg';
      const mid = document.createElementNS(NS, 'line'); mid.setAttribute('x1', 0); mid.setAttribute('x2', 100); mid.setAttribute('y1', 20); mid.setAttribute('y2', 20); mid.setAttribute('stroke', 'currentColor'); mid.setAttribute('stroke-opacity', '.25'); mid.setAttribute('stroke-width', '.4'); svg.append(mid);
      const pts = []; for (let i = 0; i <= N; i++) if (A.ev[i] != null) pts.push((N ? i / N * 100 : 0).toFixed(2) + ',' + (20 - Math.max(-1, Math.min(1, A.ev[i] / 600)) * 19).toFixed(2));
      if (pts.length) { const pl = document.createElementNS(NS, 'polyline'); pl.setAttribute('points', pts.join(' ')); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', '#3a6fd8'); pl.setAttribute('stroke-width', '1'); pl.setAttribute('vector-effect', 'non-scaling-stroke'); svg.append(pl); }
      for (let i = 0; i < N; i++) { const c = moverOf(i) === g.color ? classify(lossAt(i) || 0) : null; if (c && c.q >= 2) { const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('cx', ((i + 1) / N * 100).toFixed(2)); dot.setAttribute('cy', (20 - Math.max(-1, Math.min(1, A.ev[i + 1] / 600)) * 19).toFixed(2)); dot.setAttribute('r', '1.2'); dot.setAttribute('fill', c.q === 3 ? '#d33' : '#e07000'); svg.append(dot); } }
      const cx = document.createElementNS(NS, 'line'); const x = N ? cur / N * 100 : 0; cx.setAttribute('x1', x); cx.setAttribute('x2', x); cx.setAttribute('y1', 0); cx.setAttribute('y2', 40); cx.setAttribute('stroke', 'currentColor'); cx.setAttribute('stroke-opacity', '.5'); cx.setAttribute('stroke-width', '.5'); cx.setAttribute('vector-effect', 'non-scaling-stroke'); svg.append(cx);
    }
    function paintMoves() {
      movesBox.replaceChildren();
      let n = +g.start.split(' ')[5] || 1;
      sans.forEach((s, i) => {
        if (moverOf(i) === 'w') movesBox.append(h('span', { class: 'no1' }, n + '.'));
        const c = classify(lossAt(i) || 0);
        const b = h('button', { type: 'button', class: c ? 'q' + c.q : '', 'aria-current': String(cur === i + 1), onclick: () => goTo(i + 1) }, itSan(s) + (c ? c.sym : ''));
        movesBox.append(b); if (moverOf(i) === 'b') n++;
      });
    }
    function goTo(i) {
      cur = Math.max(0, Math.min(N, i));
      const game = new Chess(fens[cur]);
      board.set({ game, movable: null, last: cur ? [ucis[cur - 1].slice(0, 2), ucis[cur - 1].slice(2, 4)] : null });
      board.setArrows([]);
      paintInfo(); paintMoves(); drawGraph();
    }
    function paintInfo() {
      if (cur === 0) { info.className = 'feedback'; info.replaceChildren(h('b', {}, 'Posizione iniziale'), h('p', { class: 'small', style: 'margin:6px 0 0' }, 'Usa ◀ ▶ o tocca le mosse e il grafico.')); return; }
      const i = cur - 1; const mover = moverOf(i);
      const ev = A.ev[cur];
      const c = classify(lossAt(i) || 0);
      const parts = [h('b', { class: c && c.q >= 2 ? 'no' : '' }, (mover === g.color ? 'Tu: ' : 'Computer: ') + itSan(sans[i]) + (c ? ' — ' + c.name + ' (' + c.sym + ')' : ''))];
      if (ev != null) parts.push(h('p', { class: 'small', style: 'margin:6px 0 0' }, 'Valutazione dopo la mossa: ' + (ev >= 0 ? '+' : '') + (ev / 100).toFixed(1) + ' (per il Bianco)'));
      if (c && A.best[i]) {
        const bs = itSan(sanOf(fens[i], A.best[i]));
        parts.push(h('p', { class: 'small', style: 'margin:6px 0 0' }, 'Migliore era ' + bs + ' (freccia verde).'));
        if (A.pv[i] && A.pv[i].length) parts.push(h('p', { class: 'small pv', style: 'margin:6px 0 0' }, 'Linea: ' + lineText(fens[i], A.pv[i].slice(0, 6))));
        board.setArrows([{ from: A.best[i].slice(0, 2), to: A.best[i].slice(2, 4), cls: 'alt' }, { from: ucis[i].slice(0, 2), to: ucis[i].slice(2, 4), cls: 'bad' }]);
        if (mover === g.color && c.q >= 1) {
          const already = store.get('chess:errors', []).some(e => e.fen === fens[i]);
          parts.push(h('div', { class: 'row', style: 'margin-top:8px' }, already ? h('span', { class: 'small muted' }, 'Già in "I miei errori".') : btn('Salva in "I miei errori"', e => { saveError(i); e.currentTarget.replaceWith(h('span', { class: 'small muted' }, 'Salvato.')); }, 'btn sm')));
        }
      }
      info.className = 'feedback' + (c && c.q >= 2 ? ' no' : '');
      info.replaceChildren(...parts);
    }
    function saveError(i) {
      const errs = store.get('chess:errors', []);
      if (errs.some(e => e.fen === fens[i])) return;
      errs.unshift({ id: g.id + '-' + i, fen: fens[i], played: ucis[i], best: A.best[i], pv: (A.pv[i] || []).slice(0, 6), loss: lossAt(i), date: g.date, game: g.id, ply: i, solved: 0 });
      store.set('chess:errors', errs.slice(0, 200));
    }
    function paintSummary() {
      const mine = []; for (let i = 0; i < N; i++) if (moverOf(i) === g.color) { const c = classify(lossAt(i) || 0); if (c) mine.push([i, c]); }
      const cnt = q => mine.filter(([, c]) => c.q === q).length;
      const big = mine.filter(([, c]) => c.q >= 2);
      summary.replaceChildren(h('div', { class: 'card stack', style: 'margin-top:12px' },
        h('b', {}, 'Le tue mosse: ' + cnt(1) + ' imprecisioni, ' + cnt(2) + ' errori, ' + cnt(3) + ' errori gravi'),
        h('p', { class: 'small muted', style: 'margin:0' }, 'Soglie: imprecisione ≥ 0,5 pedoni, errore ≥ 1,2, errore grave ≥ 3 (perdita di valutazione).'),
        ...big.slice(0, 8).map(([i, c]) => btn((Math.floor(i / 2) + 1) + '. ' + itSan(sans[i]) + c.sym + ' → meglio ' + (A.best[i] ? itSan(sanOf(fens[i], A.best[i])) : '?'), () => goTo(i + 1))),
        big.length ? btn('Salva tutti gli errori in "I miei errori"', e => { big.forEach(([i]) => saveError(i)); e.currentTarget.replaceWith(h('span', { class: 'msg ok' }, 'Salvati: li ripassi come problemi.')); paintInfo(); }, 'btn accent') : h('p', { class: 'msg ok' }, 'Nessun errore serio. Ottimo.')));
    }
    async function run() {
      const total = N + 1;
      for (let i = 0; i <= N && !stopped; i++) {
        if (A.ev[i] != null) continue;
        const t = new Chess(fens[i]);
        if (t.isCheckmate()) { A.ev[i] = t.turn() === 'w' ? -1000 : 1000; continue; }
        if (t.isDraw() || t.isStalemate()) { A.ev[i] = 0; continue; }
        try {
          job = getEngine().analyse(fens[i], { depth: 14, movetime: 350, options: FULL });
          const r = await job; job = null;
          const sc = r.lines[0] ? r.lines[0].score : { cp: 0 };
          A.ev[i] = cpOf(sc, 1000); A.best[i] = r.bestmove; A.pv[i] = r.lines[0] ? r.lines[0].pv : [];
        } catch (e) { job = null; if (e && e.cancelled) return; prog.textContent = 'Motore non disponibile: analisi interrotta.'; return; }
        const done = A.ev.filter(v => v != null).length;
        bar.firstChild.style.width = (done / total * 100).toFixed(0) + '%';
        prog.textContent = 'Analisi in corso: ' + done + '/' + total + ' posizioni. Puoi già navigare.';
        if (i % 4 === 0 || i === N) { drawGraph(); paintMoves(); }
        store.set('chess:analysis', A);
      }
      if (stopped) return;
      bar.firstChild.style.width = '100%'; prog.textContent = 'Analisi completata (' + N + ' mosse).';
      store.set('chess:analysis', A);
      paintMoves(); drawGraph(); paintSummary(); paintInfo();
    }
    goTo(N);
    if (A.ev.filter(v => v != null).length === N + 1) { prog.textContent = 'Analisi completata (' + N + ' mosse).'; bar.firstChild.style.width = '100%'; paintSummary(); goTo(N); }
    else { prog.textContent = 'Analisi in corso…'; run(); }
  }

  // ================================================================ I MIEI ERRORI
  function errorsView() {
    api.setTitle('I miei errori');
    const errs = store.get('chess:errors', []);
    root.append(h('p', { class: 'kicker' }, 'I MIEI ERRORI'), h('h2', {}, 'Ripassa le tue posizioni'), h('p', { class: 'lead' }, 'Le posizioni in cui hai sbagliato nelle tue partite. Trova la mossa che non hai visto.'));
    if (!errs.length) { root.append(h('p', { class: 'muted' }, 'Ancora vuoto. Gioca una partita, poi "Analizza" e salva gli errori.'), btn('Gioca una partita', () => replace(playView, {}), 'btn accent')); return; }
    const ul = h('ul', { class: 'list' });
    errs.forEach((e, i) => ul.append(h('li', {}, h('button', { class: 'item' + (e.solved ? ' done' : ''), type: 'button', onclick: () => go(errorView, e) },
      h('span', { class: 'n' }, String(i + 1).padStart(2, '0')),
      h('span', {}, h('span', { class: 't' }, 'Hai giocato ' + itSan(sanOf(e.fen, e.played))), h('span', { class: 'd' }, e.date + ' · persi ' + ((e.loss || 0) / 100).toFixed(1) + ' pedoni')),
      h('span', { class: 's' }, e.solved ? 'risolto ×' + e.solved : '')))));
    root.append(ul);
  }
  function errorView(e) {
    api.setTitle('Errore da ripassare');
    let game = new Chess(e.fen); const me = game.turn();
    let busy = false, over = false, bestEv = null, last = null; const tried = [];
    const stat = statusLine(); const fb = feedback();
    const board = new Board(h('div', {}), { orientation: me, onMove: m => onMove(m) });
    root.append(h('p', { class: 'goal' }, h('b', {}, 'Obiettivo'), 'Nella partita hai giocato ' + itSan(sanOf(e.fen, e.played)) + '. Trova una mossa migliore.'), stat.box, board.el,
      h('div', { class: 'tools tools3' }, btn('Aiuto', () => helpErr()), btn('Riprova', () => restart()), btn('Togli', () => { store.set('chess:errors', store.get('chess:errors', []).filter(x => x.id !== e.id)); stack.pop(); show(); })), fb);
    function paint(t) { board.set({ game, movable: busy || over ? null : me, last }); stat.set(game, t || 'Tocca a te.'); }
    paint();
    const bestP = engineTry(e.fen, { movetime: 700, options: FULL }).then(r => { if (r && r.lines[0]) bestEv = pov(r.lines[0].score, me, 1000); return r; });
    async function onMove(m) {
      if (busy || over) return;
      let mv; try { mv = game.move(m); } catch (x) { return paint(); }
      last = [mv.from, mv.to];
      const uci = uciOf(mv);
      if (uci === e.best || game.isCheckmate()) return good('Esatto: è la mossa del motore.');
      if (uci === e.played) return bad(mv, 'È la stessa mossa della partita.');
      busy = true; paint('Controllo la tua mossa…');
      await withTimeout(bestP, 3000);
      const r = await withTimeout(engineTry(game.fen(), { movetime: 700, options: FULL }), 4000);
      busy = false;
      if (r && r.lines[0] && bestEv != null) {
        const v = pov(r.lines[0].score, me, 1000);
        if (v >= bestEv - 40) return good('Anche questa va bene (' + fmtScore(r.lines[0].score) + ').');
        return bad(mv, 'Perde ' + ((bestEv - v) / 100).toFixed(1) + ' pedoni rispetto alla migliore.', r.bestmove);
      }
      return bad(mv, 'Non è la mossa migliore.');
    }
    function good(text) {
      over = true; paint('Giusto!');
      const errs = store.get('chess:errors', []); const x = errs.find(y => y.id === e.id); if (x) { x.solved = (x.solved || 0) + 1; store.set('chess:errors', errs); }
      say(fb, 'ok', text, 'Migliore: ' + itSan(sanOf(e.fen, e.best)) + (e.pv && e.pv.length ? ' — linea: ' + lineText(e.fen, e.pv) : ''),
        h('div', { class: 'row', style: 'margin-top:8px' }, btn('Torna alla lista', () => { stack.pop(); show(); }, 'btn accent'), btn('Rigioca', () => restart())));
    }
    function bad(mv, text, reply) {
      tried.push(itSan(mv.san)); over = true; paint('Non ancora.');
      if (reply) board.setArrows([{ from: reply.slice(0, 2), to: reply.slice(2, 4), cls: 'bad' }]);
      say(fb, 'no', itSan(mv.san) + ': ' + text, reply ? 'Risposta dell\'avversario: ' + itSan(sanOf(game.fen(), reply)) + '.' : null, h('div', { class: 'row', style: 'margin-top:8px' }, btn('Riprova', () => restart(), 'btn')));
    }
    function restart() { game = new Chess(e.fen); over = false; busy = false; last = null; board.setArrows([]); fb.hidden = true; paint(); }
    function helpErr() {
      api.help({ title: 'Errore della tua partita', steps: ['Cosa minacciava l\'avversario prima della tua mossa?', 'Guarda pezzi non difesi e scacchi, tuoi e suoi.', 'Confronta due candidate: quale lascia meno all\'avversario?'],
        solution: itSan(sanOf(e.fen, e.best)) + (e.pv && e.pv.length ? '\n' + lineText(e.fen, e.pv) : ''), explain: 'Nella partita ' + itSan(sanOf(e.fen, e.played)) + ' perdeva circa ' + ((e.loss || 0) / 100).toFixed(1) + ' pedoni di valutazione.',
        context: 'Corso di scacchi: ripasso di un mio errore in partita. FEN: ' + e.fen + ' (muove ' + sideName(me).slice(3) + '). In partita ho giocato ' + itSan(sanOf(e.fen, e.played)) + ' e il motore la segna come errore. Mosse che ho provato ora: ' + (tried.join(', ') || 'nessuna') + '. Spiegami senza darmi subito la soluzione: cosa non ho visto?',
        onSolution: () => board.setArrows([{ from: e.best.slice(0, 2), to: e.best.slice(2, 4), cls: 'alt' }]) });
    }
  }

  // ================================================================ PRINCIPI
  function principlesView() {
    api.setTitle('Principi');
    const d = S.done.q;
    const ul = h('ul', { class: 'list' });
    PRINCIPLES.forEach((P, i) => { const n = P.quiz.filter((q, k) => d[P.id + '-' + (k + 1)]).length; ul.append(h('li', {}, h('button', { class: 'item' + (n === P.quiz.length ? ' done' : ''), type: 'button', onclick: () => go(principleView, P, 0) },
      h('span', { class: 'n' }, String(i + 1).padStart(2, '0')), h('span', {}, h('span', { class: 't' }, P.title), h('span', { class: 'd' }, P.sub)), h('span', { class: 's' }, n + '/' + P.quiz.length)))); });
    root.append(h('p', { class: 'kicker' }, 'PRINCIPI'), h('h2', {}, 'Poche idee, niente memoria'), h('p', { class: 'lead' }, 'Nessun repertorio di aperture: solo i principi, ciascuno con qualche posizione "qual è la mossa migliore?" verificata col motore.'), ul);
  }
  function principleView(P, k) {
    api.setTitle(P.title);
    const q = P.quiz[k]; const id = P.id + '-' + (k + 1);
    const fen = quizFen(q); const game = new Chess(fen);
    const board = new Board(h('div', {}), { orientation: game.turn() });
    board.set({ game, movable: null });
    const fb = feedback();
    const opts = Object.keys(q.options);
    const order = opts.slice().sort((a, b) => (a + id).length % 3 - (b + id).length % 3 || a.localeCompare(b));
    const box = h('div', { class: 'choice', role: 'group', 'aria-label': 'Scegli la mossa' });
    let answered = false;
    for (const o of order) box.append(h('button', { type: 'button', class: 'ghost', 'data-m': o, onclick: e => choose(o, e.currentTarget) }, itSan(o)));
    const stat = statusLine(); stat.set(game, 'Muove ' + sideName(game.turn()).slice(3) + '.');
    root.append(h('p', { class: 'kicker' }, 'PRINCIPI · ' + P.title.toUpperCase() + ' · ' + (k + 1) + '/' + P.quiz.length), pill('La pillola', P.pill, k === 0), stat.box, board.el, h('p', { class: 'goal', style: 'margin-top:10px' }, h('b', {}, 'Domanda'), q.q), box, fb);
    function arrow(san, cls) { try { const m = new Chess(fen).move(san); return { from: m.from, to: m.to, cls }; } catch (e) { return null; } }
    function choose(o, b) {
      const ok = o === q.a;
      for (const x of box.children) x.classList.remove('ok', 'no');
      b.classList.add(ok ? 'ok' : 'no');
      board.setArrows([arrow(o, ok ? 'alt' : 'bad'), ok ? null : null].filter(Boolean));
      if (ok) {
        if (!answered) S.mark('q', id);
        answered = true;
        const nx = P.quiz[k + 1] ? () => replace(principleView, P, k + 1) : (PRINCIPLES[PRINCIPLES.indexOf(P) + 1] ? () => replace(principleView, PRINCIPLES[PRINCIPLES.indexOf(P) + 1], 0) : null);
        say(fb, 'ok', 'Giusto: ' + itSan(o) + '.', q.options[o], h('div', { class: 'row', style: 'margin-top:8px' }, nx ? btn(P.quiz[k + 1] ? 'Domanda successiva' : 'Principio successivo', nx, 'btn accent') : btn('Fine dei principi', () => { stack.pop(); show(); }, 'btn accent')));
      } else say(fb, 'no', itSan(o) + ': non è la migliore.', q.options[o], 'Prova un\'altra mossa.');
    }
  }

  // ================================================================ INFO
  function infoView() {
    api.setTitle('Info');
    root.append(h('p', { class: 'kicker' }, 'INFO'), h('h2', {}, 'Come funziona'),
      html('div', 'theory card', `<p>Tutto gira sul telefono, anche offline: le regole con <b>chess.js</b>, il motore <b>Stockfish 17.1</b> (versione leggera, un solo thread) per rispondere alle tue mosse, verificare i finali e analizzare le partite.</p>
<p>I problemi di tattica e le posizioni dei finali sono stati composti a mano e verificati uno per uno con Stockfish (profondità 20): la mossa della soluzione è la migliore con un margine netto, le risposte dell'avversario sono le migliori.</p>
<p>Sul telefono il motore pensa poco (frazioni di secondo): basta per giocare e analizzare, ma nelle posizioni molto complicate può sbagliare la valutazione.</p>`),
      h('h3', { style: 'margin-top:16px' }, 'Crediti e licenze'),
      html('div', 'theory credits', `<ul>
<li>Pezzi "cburnett" di Colin M.L. Burnett, dal progetto lichess (chessground) — licenza GPLv2+ / CC BY-SA 3.0.</li>
<li>Stockfish 17.1 (stockfish.js di Chess.com / Nathan Rugg) — GPLv3.</li>
<li>chess.js di Jeff Hlywa — licenza BSD-2.</li>
<li>Partite storiche usate nei problemi: Réti–Tartakower, Vienna 1910; Morphy–Duca di Brunswick e Conte Isouard, Parigi 1858.</li>
</ul>`),
      h('div', { class: 'row', style: 'margin-top:12px' }, btn('Azzera i progressi del corso', () => resetAsk())), h('div', { id: 'chessReset' }));
    function resetAsk() {
      const box = root.querySelector('#chessReset');
      box.replaceChildren(h('div', { class: 'dlg' }, h('p', {}, 'Cancello i progressi di finali, tattica e principi? Partite ed errori restano.'), h('div', { class: 'row' },
        btn('Sì, azzera', () => { store.del('chess:done'); store.del('chess:failed'); store.del('chess:today'); progress(); box.replaceChildren(h('p', { class: 'msg ok' }, 'Fatto.')); }, 'btn accent'), btn('No', () => box.replaceChildren()))));
    }
  }

  go(homeView);
}
