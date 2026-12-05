// Stockfish 17.1 lite (single thread) come Web Worker UCI.
// Coda di comandi: un lavoro per volta, ogni lavoro attende "bestmove".
// Punteggi restituiti dal punto di vista del BIANCO (cp o mate).

let factory = () => new Worker(new URL('../vendor/stockfish/stockfish-17.1-lite-single-03e3232.js', import.meta.url));
export function setEngineFactory(f) { factory = f; if (shared) { shared.quit(); shared = null; } }

let shared = null;
export function getEngine() { if (!shared) shared = new Engine(); return shared; }

// Livelli: 1200 usa Skill Level (UCI_Elo parte da 1320), il resto UCI_LimitStrength + UCI_Elo.
export function levelOptions(elo) {
  if (elo < 1320) return { 'UCI_LimitStrength': 'false', 'Skill Level': String(Math.max(0, Math.round((elo - 800) / 100))) };
  return { 'Skill Level': '20', 'UCI_LimitStrength': 'true', 'UCI_Elo': String(Math.round(elo)) };
}
export const FULL = { 'UCI_LimitStrength': 'false', 'Skill Level': '20' };

export class Engine {
  constructor() {
    this.ready = false;
    this.failed = null;
    this.queue = [];
    this.cur = null;
    this.opts = {};
    this.listeners = new Set();
    this._init = null;
  }
  init() {
    if (this._init) return this._init;
    this._init = new Promise((resolve, reject) => {
      let w;
      try { w = factory(); } catch (e) { this.failed = e; reject(e); return; }
      this.w = w;
      const t = setTimeout(() => { this.failed = new Error('Il motore non risponde'); reject(this.failed); }, 20000);
      let stage = 0;
      w.onmessage = ev => {
        const line = typeof ev.data === 'string' ? ev.data : String(ev.data);
        for (const l of line.split('\n')) this._line(l.trim());
        if (stage === 0 && /uciok/.test(line)) { stage = 1; this._send('setoption name Hash value 16'); this._send('isready'); }
        else if (stage === 1 && /readyok/.test(line)) { stage = 2; clearTimeout(t); this.ready = true; resolve(this); this._pump(); }
      };
      w.onerror = e => { clearTimeout(t); this.failed = e; reject(new Error('Motore non disponibile')); };
      this._send('uci');
    });
    return this._init;
  }
  _send(s) { this.w.postMessage(s); }
  _line(l) {
    if (!l) return;
    const j = this.cur;
    if (!j) return;
    if (l === 'readyok' && j.stage === 'sync') { j.stage = 'go'; this._go(j); return; }
    if (l.startsWith('info') && l.includes(' pv ')) {
      const mp = +(l.match(/ multipv (\d+)/) || [0, 1])[1];
      const sc = l.match(/ score (cp|mate) (-?\d+)/);
      const d = +(l.match(/ depth (\d+)/) || [0, 0])[1];
      if (sc) {
        let v = +sc[2]; if (j.black) v = -v;
        j.lines[mp - 1] = { score: { [sc[1]]: v }, pv: l.split(' pv ')[1].split(' '), depth: d };
        j.depth = d;
        if (j.onInfo) j.onInfo(j);
      }
    } else if (l.startsWith('bestmove')) {
      const bm = l.split(' ')[1];
      this.cur = null;
      const res = { fen: j.fen, bestmove: bm && bm !== '(none)' ? bm : null, lines: j.lines.filter(Boolean), depth: j.depth };
      if (j.cancelled) j.reject(Object.assign(new Error('annullato'), { cancelled: true }));
      else j.resolve(res);
      this._pump();
    }
  }
  _pump() {
    if (!this.ready || this.cur || !this.queue.length) return;
    const j = this.cur = this.queue.shift();
    j.stage = 'sync';
    const want = Object.assign({ MultiPV: String(j.multipv || 1) }, j.options || FULL);
    for (const k in want) if (this.opts[k] !== want[k]) { this._send(`setoption name ${k} value ${want[k]}`); this.opts[k] = want[k]; }
    if (j.newGame) this._send('ucinewgame');
    this._send('position fen ' + j.fen + (j.moves && j.moves.length ? ' moves ' + j.moves.join(' ') : ''));
    this._send('isready');
  }
  _go(j) {
    if (j.cancelled) { this._send('go depth 1'); return; }
    let cmd = 'go';
    if (j.depth0) cmd += ' depth ' + j.depth0;
    if (j.movetime) cmd += ' movetime ' + j.movetime;
    if (!j.depth0 && !j.movetime) cmd += ' movetime 500';
    this._send(cmd);
  }
  // analyse(fen, {depth, movetime, multipv, options, onInfo}) -> Promise<{bestmove, lines:[{score,pv}]}>
  analyse(fen, o = {}) {
    let job;
    const p = new Promise((resolve, reject) => {
      job = { fen, moves: o.moves, depth0: o.depth, movetime: o.movetime, multipv: o.multipv, options: o.options, onInfo: o.onInfo, newGame: o.newGame,
        black: (o.moves && o.moves.length % 2 ? fen.split(' ')[1] === 'w' : fen.split(' ')[1] === 'b'), lines: [], resolve, reject };
    });
    job.promise = p;
    p.catch(() => {}); // un lavoro annullato e non atteso non deve dare errori non gestiti
    p.cancel = () => this.cancel(job);
    this.queue.push(job);
    this.init().then(() => this._pump(), e => { const i = this.queue.indexOf(job); if (i >= 0) this.queue.splice(i, 1); job.reject(e); });
    return p;
  }
  // mossa da giocare a un certo livello (elo) con tempo limitato
  async play(fen, { elo, movetime = 600 } = {}) {
    const r = await this.analyse(fen, { movetime, options: elo ? levelOptions(elo) : FULL });
    return r.bestmove;
  }
  cancel(job) {
    const i = this.queue.indexOf(job);
    if (i >= 0) { this.queue.splice(i, 1); job.reject(Object.assign(new Error('annullato'), { cancelled: true })); return; }
    if (this.cur === job) { job.cancelled = true; if (job.stage === 'go') this._send('stop'); }
  }
  cancelAll() {
    for (const j of this.queue.splice(0)) j.reject(Object.assign(new Error('annullato'), { cancelled: true }));
    if (this.cur) { this.cur.cancelled = true; if (this.cur.stage === 'go') this._send('stop'); }
  }
  quit() { try { this.cancelAll(); this.w && this.w.terminate(); } catch (e) {} }
}

// Utility sui punteggi (punto di vista del bianco)
export function cpOf(score, cap = 1500) {
  if (!score) return 0;
  if (score.mate != null) return score.mate > 0 ? cap : score.mate < 0 ? -cap : 0;
  return Math.max(-cap, Math.min(cap, score.cp));
}
export function fmtScore(score) {
  if (!score) return '';
  if (score.mate != null) return (score.mate > 0 ? '+' : '-') + 'M' + Math.abs(score.mate);
  const v = score.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}
