// Scacchiera per il tocco: tocca il pezzo e poi la casa (oppure trascina).
// Non conosce le regole: chiede le mosse legali a chess.js tramite il gioco passato in set().
import PIECES from './chess-pieces.js';

const FILES = 'abcdefgh';
const NS = 'http://www.w3.org/2000/svg';

export function sqXY(sq, flip) {
  const f = FILES.indexOf(sq[0]), r = +sq[1] - 1;
  return flip ? { x: 7 - f, y: r } : { x: f, y: 7 - r };
}

export class Board {
  // opts: { orientation:'w'|'b', coords:true, onMove({from,to,promotion}), onTap(sq) }
  constructor(parent, opts = {}) {
    this.opts = opts;
    this.flip = opts.orientation === 'b';
    this.game = null;           // istanza Chess (sola lettura)
    this.movable = null;        // 'w' | 'b' | 'both' | null
    this.sel = null;
    this.last = null;           // [from,to]
    this.arrows = [];
    this.marks = {};            // sq -> classe (es. 'bad', 'good')
    this.el = document.createElement('div');
    this.el.className = 'cb';
    this.el.setAttribute('role', 'grid');
    this.el.setAttribute('aria-label', 'Scacchiera');
    this.grid = document.createElement('div');
    this.grid.className = 'cb-grid';
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('class', 'cb-arrows');
    this.svg.setAttribute('viewBox', '0 0 8 8');
    this.svg.setAttribute('aria-hidden', 'true');
    this.el.append(this.grid, this.svg);
    this.squares = {};
    for (let i = 0; i < 64; i++) {
      const d = document.createElement('div');
      d.className = 'cb-sq';
      this.grid.append(d);
    }
    parent.append(this.el);
    this._bind();
    this._layout();
  }

  // --- stato ---
  set({ game, movable, last, check } = {}) {
    if (game !== undefined) this.game = game;
    if (movable !== undefined) this.movable = movable;
    if (last !== undefined) this.last = last;
    this.sel = null;
    this.render();
  }
  setFlip(b) { this.flip = !!b; this._layout(); this.render(); }
  toggleFlip() { this.setFlip(!this.flip); }
  setArrows(list) { this.arrows = list || []; this._drawArrows(); }
  setMarks(m) { this.marks = m || {}; this.render(); }

  _layout() {
    const kids = this.grid.children;
    this.squares = {};
    for (let i = 0; i < 64; i++) {
      const x = i % 8, y = Math.floor(i / 8);
      const f = this.flip ? 7 - x : x, r = this.flip ? y : 7 - y;
      const sq = FILES[f] + (r + 1);
      const d = kids[i];
      d.dataset.sq = sq;
      d.className = 'cb-sq ' + ((f + r) % 2 ? 'l' : 'd');
      d.setAttribute('role', 'gridcell');
      d.replaceChildren();
      const n = document.createElement('span'); n.className = 'cb-n'; n.textContent = sq; d.append(n); // nome della casa (visibile solo se attivato)
      if (this.opts.coords !== false) {
        if (y === 7) { const c = document.createElement('span'); c.className = 'cb-f'; c.textContent = FILES[f]; d.append(c); }
        if (x === 0) { const c = document.createElement('span'); c.className = 'cb-r'; c.textContent = r + 1; d.append(c); }
      }
      this.squares[sq] = d;
    }
  }

  render() {
    const g = this.game;
    const board = g ? g.board() : [];
    const pieces = {};
    for (const row of board) for (const p of row) if (p) pieces[p.square] = p;
    let checkSq = null;
    if (g && g.inCheck()) {
      const turn = g.turn();
      for (const s in pieces) if (pieces[s].type === 'k' && pieces[s].color === turn) checkSq = s;
    }
    const dests = this.sel ? this._dests(this.sel) : [];
    for (const sq in this.squares) {
      const d = this.squares[sq];
      const p = pieces[sq];
      let pc = d.querySelector('.cb-p');
      if (p) {
        const key = p.color + p.type.toUpperCase();
        if (!pc) { pc = document.createElement('i'); pc.className = 'cb-p'; d.prepend(pc); }
        if (pc.dataset.k !== key) { pc.dataset.k = key; pc.style.backgroundImage = 'url("' + PIECES[key] + '")'; }
      } else if (pc) pc.remove();
      d.classList.toggle('last', !!(this.last && this.last.includes(sq)));
      d.classList.toggle('sel', this.sel === sq);
      d.classList.toggle('check', checkSq === sq);
      const dm = dests.find(m => m.to === sq);
      d.classList.toggle('dest', !!dm && !p);
      d.classList.toggle('cap', !!dm && !!p);
      d.classList.remove('good', 'bad', 'hint');
      if (this.marks[sq]) d.classList.add(this.marks[sq]);
      d.setAttribute('aria-label', sq + (p ? ' ' + NAMES[p.type] + (p.color === 'w' ? ' bianco' : ' nero') : ''));
    }
    this._drawArrows();
  }

  _dests(sq) {
    if (!this.game) return [];
    try { return this.game.moves({ square: sq, verbose: true }); } catch (e) { return []; }
  }
  _canMove(sq) {
    if (!this.game || !this.movable) return false;
    const p = this.game.get(sq);
    if (!p) return false;
    if (p.color !== this.game.turn()) return false;
    return this.movable === 'both' || this.movable === p.color;
  }

  // --- input ---
  _sqAt(x, y) {
    const r = this.grid.getBoundingClientRect();
    if (!r.width) return null;
    const cx = Math.floor((x - r.left) / (r.width / 8)), cy = Math.floor((y - r.top) / (r.height / 8));
    if (cx < 0 || cx > 7 || cy < 0 || cy > 7) return null;
    return this.grid.children[cy * 8 + cx].dataset.sq;
  }
  _bind() {
    // Tocco/clic: funziona anche senza geometria (jsdom) grazie a e.target.
    this.grid.addEventListener('click', e => {
      if (this._suppressClick) { this._suppressClick = false; return; }
      const d = e.target.closest('.cb-sq'); if (!d) return;
      this.tap(d.dataset.sq);
    });
    // Trascinamento con pointer events (solo se il dito si muove davvero).
    this.grid.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const d = e.target.closest('.cb-sq'); if (!d) return;
      const sq = d.dataset.sq;
      if (!this._canMove(sq)) return;
      const pc = d.querySelector('.cb-p'); if (!pc) return;
      this._drag = { sq, x0: e.clientX, y0: e.clientY, pc, moved: false, id: e.pointerId };
    });
    this.grid.addEventListener('pointermove', e => {
      const dr = this._drag; if (!dr || dr.id !== e.pointerId) return;
      const dx = e.clientX - dr.x0, dy = e.clientY - dr.y0;
      if (!dr.moved && Math.hypot(dx, dy) < 8) return;
      if (!dr.moved) {
        dr.moved = true;
        try { this.grid.setPointerCapture(e.pointerId); } catch (_) {}
        if (this.sel !== dr.sq) { this.sel = dr.sq; this.render(); }
        dr.pc = this.squares[dr.sq].querySelector('.cb-p');
        if (dr.pc) dr.pc.classList.add('drag');
      }
      if (dr.pc) dr.pc.style.transform = `translate(${dx}px,${dy}px) scale(1.15)`;
      e.preventDefault();
    });
    const end = e => {
      const dr = this._drag; if (!dr || dr.id !== e.pointerId) return;
      this._drag = null;
      if (!dr.moved) return; // era un tocco: ci pensa 'click'
      this._suppressClick = true;
      setTimeout(() => { this._suppressClick = false; }, 400);
      if (dr.pc) { dr.pc.classList.remove('drag'); dr.pc.style.transform = ''; }
      const to = e.type === 'pointerup' ? this._sqAt(e.clientX, e.clientY) : null;
      if (to && to !== dr.sq) this._try(dr.sq, to); else this.render();
    };
    this.grid.addEventListener('pointerup', end);
    this.grid.addEventListener('pointercancel', end);
    // niente scroll della pagina mentre trascini un pezzo
    this.grid.addEventListener('touchmove', e => { if (this._drag && this._drag.moved) e.preventDefault(); }, { passive: false });
  }

  tap(sq) {
    if (this.promo) return;
    if (this.opts.onTap) { this.opts.onTap(sq); return; }   // modalità "tocca una casa" (esercizi sulle coordinate)
    if (this.sel) {
      if (sq === this.sel) { this.sel = null; this.render(); return; }
      if (this._dests(this.sel).some(m => m.to === sq)) { this._try(this.sel, sq); return; }
    }
    if (this._canMove(sq)) { this.sel = sq; this.render(); return; }
    if (this.sel) { this.sel = null; this.render(); }
  }

  async _try(from, to) {
    const ms = this._dests(from).filter(m => m.to === to);
    if (!ms.length) { this.sel = null; this.render(); return; }
    let promotion;
    if (ms.some(m => m.promotion)) {
      promotion = await this.askPromotion(to, ms[0].color);
      if (!promotion) { this.sel = null; this.render(); return; }
    }
    this.sel = null;
    if (this.opts.onMove) this.opts.onMove({ from, to, promotion });
    this.render();
  }

  // Scelta della promozione: quattro pezzi sopra la casa d'arrivo.
  askPromotion(to, color) {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'cb-promo';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'Promozione');
      const done = v => { box.remove(); this.promo = null; resolve(v); };
      for (const t of ['q', 'r', 'b', 'n']) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.p = t;
        b.setAttribute('aria-label', NAMES[t]);
        b.style.backgroundImage = 'url("' + PIECES[color + t.toUpperCase()] + '")';
        b.addEventListener('click', ev => { ev.stopPropagation(); done(t); });
        box.append(b);
      }
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Annulla');
      x.addEventListener('click', ev => { ev.stopPropagation(); done(null); });
      box.append(x);
      const { x: cx, y: cy } = sqXY(to, this.flip);
      box.style.left = (cx * 12.5) + '%';
      if (cy === 0) box.style.top = '0'; else { box.style.bottom = '0'; box.classList.add('up'); }
      this.el.append(box);
      this.promo = done;
    });
  }

  _drawArrows() {
    this.svg.replaceChildren();
    if (!this.arrows.length) return;
    // una punta per ogni colore di freccia (blu, verde "alt", rossa "bad")
    const defs = document.createElementNS(NS, 'defs');
    for (const c of ['', 'alt', 'bad']) {
      const mk = document.createElementNS(NS, 'marker');
      mk.setAttribute('id', 'cbah' + c); mk.setAttribute('viewBox', '0 0 10 10'); mk.setAttribute('refX', '5'); mk.setAttribute('refY', '5');
      mk.setAttribute('markerWidth', '3.2'); mk.setAttribute('markerHeight', '3.2'); mk.setAttribute('orient', 'auto-start-reverse');
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M0,0 L10,5 L0,10 z'); p.setAttribute('class', 'cb-ah ' + c);
      mk.append(p); defs.append(mk);
    }
    this.svg.append(defs);
    for (const a of this.arrows) {
      const f = sqXY(a.from, this.flip), t = sqXY(a.to, this.flip);
      const x1 = f.x + .5, y1 = f.y + .5, x2 = t.x + .5, y2 = t.y + .5;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, k = (len - .35) / len;
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', x1); l.setAttribute('y1', y1);
      l.setAttribute('x2', x1 + (x2 - x1) * k); l.setAttribute('y2', y1 + (y2 - y1) * k);
      l.setAttribute('class', 'cb-arrow ' + (a.cls || ''));
      l.setAttribute('marker-end', 'url(#cbah' + (a.cls === 'alt' || a.cls === 'bad' ? a.cls : '') + ')');
      this.svg.append(l);
    }
  }
}

export const NAMES = { p: 'pedone', n: 'cavallo', b: 'alfiere', r: 'torre', q: 'donna', k: 're' };
