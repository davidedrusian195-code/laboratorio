// Tracciamento del tempo di studio per corso e sezione.
// Conta solo il tempo con l'app in primo piano e con un'interazione negli ultimi 2 minuti.
// Ogni dispositivo scrive nella sua chiave (stats:<id>), così la sincronizzazione non perde dati.
const TICK = 5, IDLE = 120, KEEP_DAYS = 400;

export const COURSE_INFO = {
  cyber:   { title: 'Cybersecurity', color: '#e8251a' },
  spanish: { title: 'Spagnolo',      color: '#e0ad00' },
  chess:   { title: 'Scacchi',       color: '#3a6fd8' },
};
export const SECTION_LABEL = {
  'cyber:percorsi': 'Scelta del percorso', 'cyber:term': 'Terminale Linux', 'cyber:py': 'Python', 'cyber:web': 'Web hacking', 'cyber:vm': 'Macchina virtuale',
  'spanish:home': 'Pagina del corso', 'spanish:unita': 'Unità ed esercizi', 'spanish:ripasso': 'Ripasso', 'spanish:ascolta': 'Ascolta e ripeti', 'spanish:frasario': 'Frasario', 'spanish:verbi': 'Tabelle verbi',
  'chess:home': 'Pagina del corso', 'chess:finali': 'Finali', 'chess:tattica': 'Tattica', 'chess:gioca': 'Partite e analisi', 'chess:errori': 'I miei errori', 'chess:principi': 'Principi', 'chess:info': 'Info', 'chess:aperture': 'Aperture', 'chess:caselle': 'Le caselle',
};

export const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export function fmtDur(sec) {
  const m = Math.round(sec / 60);
  if (sec > 0 && m < 1) return '<1 min';
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
}

export function createStats(store) {
  let dev = null;
  try { dev = localStorage.getItem('labsync:device'); if (!dev) { dev = Math.random().toString(36).slice(2, 10); localStorage.setItem('labsync:device', dev); } } catch (e) { dev = 'local'; }
  const KEY = 'stats:' + dev;
  let course = null, section = null, lastAct = Date.now(), pending = {}, pendingN = 0;
  const act = () => { lastAct = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'input']) addEventListener(ev, act, { passive: true, capture: true });
  addEventListener('scroll', act, { passive: true, capture: true });

  function flush() {
    if (!pendingN) return;
    const data = store.get(KEY, { days: {} });
    for (const [day, secs] of Object.entries(pending)) {
      const d = data.days[day] || (data.days[day] = {});
      for (const [k, v] of Object.entries(secs)) d[k] = (d[k] || 0) + v;
    }
    const cut = dayKey(new Date(Date.now() - KEEP_DAYS * 864e5));
    for (const day of Object.keys(data.days)) if (day < cut) delete data.days[day];
    store.set(KEY, data);
    pending = {}; pendingN = 0;
  }
  setInterval(() => {
    if (!course || document.visibilityState !== 'visible') return;
    if ((Date.now() - lastAct) / 1000 > IDLE) return;
    const day = dayKey(), k = course + ':' + (section || 'home');
    const d = pending[day] || (pending[day] = {});
    d[k] = (d[k] || 0) + TICK; pendingN++;
    if (pendingN >= 12) flush(); // circa ogni minuto
  }, TICK * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else act(); });
  addEventListener('pagehide', flush);

  return {
    enter(c) { flush(); course = c; section = c === 'cyber' ? 'percorsi' : 'home'; act(); },
    section(s) { if (s && s !== section) { section = s; act(); } },
    leave() { flush(); course = null; section = null; },
    flush,
    // Somma di tutti i dispositivi: { day: { 'corso:sezione': secondi } }
    all() {
      flush();
      const out = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || !k.startsWith('lab:stats:')) continue;
          let v; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
          for (const [day, secs] of Object.entries((v && v.days) || {})) {
            const d = out[day] || (out[day] = {});
            for (const [s, n] of Object.entries(secs)) d[s] = (d[s] || 0) + n;
          }
        }
      } catch (e) {}
      return out;
    },
  };
}

// Periodi di calendario: 'day' oggi, 'week' da lunedì, 'month' questo mese, 'year' quest'anno.
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
function periodDays(period) {
  const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let end = new Date(start);
  if (period === 'week') { start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); end = new Date(start); end.setDate(end.getDate() + 6); }
  if (period === 'month') { start.setDate(1); end = new Date(start.getFullYear(), start.getMonth() + 1, 0); }
  if (period === 'year') { start.setMonth(0, 1); end = new Date(start.getFullYear(), 11, 31); }
  const days = [], today = dayKey(now);
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(dayKey(d));
  return { days, elapsed: days.filter(d => d <= today).length };
}
export function summarize(all, period) {
  const { days, elapsed } = periodDays(period);
  const bySec = {}, byCourse = {};
  const buckets = period === 'year' ? MONTHS.map((m, i) => ({ label: m, key: String(i + 1).padStart(2, '0'), total: 0, byCourse: {} }))
    : days.map(day => ({ day, total: 0, byCourse: {} }));
  let total = 0;
  for (const day of days) {
    const b = period === 'year' ? buckets[+day.slice(5, 7) - 1] : buckets[days.indexOf(day)];
    for (const [k, v] of Object.entries(all[day] || {})) {
      const c = k.split(':')[0];
      bySec[k] = (bySec[k] || 0) + v; byCourse[c] = (byCourse[c] || 0) + v; total += v;
      b.total += v; b.byCourse[c] = (b.byCourse[c] || 0) + v;
    }
  }
  return { total, bySec, byCourse, buckets, elapsed };
}

export function renderStats(root, api, stats) {
  const { el } = api;
  let period = 'day';
  const RANGES = [['day', 'Oggi'], ['week', 'Settimana'], ['month', 'Mese'], ['year', 'Anno']];
  const SUB = { day: 'di studio oggi', week: 'questa settimana', month: 'a ' + ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'][new Date().getMonth()], year: 'nel ' + new Date().getFullYear() };
  const tabs = el('div', { class: 'tabs', role: 'tablist' });
  const body = el('div', { class: 'stack' });
  function paint() {
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.r === period));
    const s = summarize(stats.all(), period);
    body.replaceChildren();
    body.append(el('div', { class: 'st-total' }, el('span', { class: 'st-big' }, fmtDur(s.total)),
      el('span', { class: 'muted small' }, SUB[period] + (period !== 'day' && s.total ? ' · media ' + fmtDur(s.total / s.elapsed) + ' al giorno' : ''))));
    if (!s.total) { body.append(el('p', { class: 'muted' }, 'Ancora niente in questo periodo.')); return; }
    const topSec = Object.entries(s.bySec).sort((a, b) => b[1] - a[1])[0];
    const tc = topSec[0].split(':')[0];
    body.append(el('p', { class: 'small' }, 'La sezione che usi di più: ', el('b', {}, COURSE_INFO[tc].title + ' · ' + (SECTION_LABEL[topSec[0]] || topSec[0].split(':')[1])), ' (' + fmtDur(topSec[1]) + ')'));
    if (period !== 'day') {
      const max = Math.max(...s.buckets.map(d => d.total), 1);
      const chart = el('div', { class: 'st-days', role: 'img', 'aria-label': period === 'year' ? 'Tempo di studio per mese' : 'Tempo di studio per giorno' });
      for (const d of s.buckets) {
        const col = el('div', { class: 'st-col', title: (d.day || d.label) + ': ' + fmtDur(d.total) });
        const stack = el('div', { class: 'st-stack', style: 'height:' + Math.round(100 * d.total / max) + '%' });
        for (const c of Object.keys(COURSE_INFO)) if (d.byCourse[c]) stack.append(el('i', { style: 'background:' + COURSE_INFO[c].color + ';flex-grow:' + d.byCourse[c] }));
        col.append(stack);
        let lbl = '';
        if (period === 'year') lbl = d.label.slice(0, 1).toUpperCase();
        else { const dt = new Date(d.day + 'T12:00:00'); lbl = period === 'week' ? 'dlmmgvs'[dt.getDay()].toUpperCase() : (dt.getDate() === 1 || dt.getDate() % 5 === 0 ? String(dt.getDate()) : ''); }
        col.append(el('span', { class: 'st-lbl' }, lbl));
        chart.append(col);
      }
      body.append(chart);
    }
    const courses = Object.entries(s.byCourse).sort((a, b) => b[1] - a[1]);
    for (const [c, sec] of courses) {
      const info = COURSE_INFO[c] || { title: c, color: '#888' };
      const card = el('div', { class: 'card st-course' },
        el('div', { class: 'row nowrap' }, el('span', { class: 'st-dot', style: 'background:' + info.color }), el('b', { class: 'grow' }, info.title), el('span', { class: 'st-num' }, fmtDur(sec) + ' · ' + Math.round(100 * sec / s.total) + '%')),
        el('div', { class: 'bar' }, el('i', { style: 'width:' + Math.round(100 * sec / s.total) + '%;background:' + info.color })));
      const subs = Object.entries(s.bySec).filter(([k]) => k.startsWith(c + ':')).sort((a, b) => b[1] - a[1]);
      const ul = el('ul', { class: 'st-subs' });
      for (const [k, v] of subs) ul.append(el('li', {}, el('span', { class: 'grow' }, SECTION_LABEL[k] || k.split(':')[1]), el('span', { class: 'st-num' }, fmtDur(v)),
        el('span', { class: 'st-mini' }, el('i', { style: 'width:' + Math.round(100 * v / sec) + '%;background:' + info.color }))));
      card.append(ul);
      body.append(card);
    }
  }
  for (const [r, label] of RANGES) {
    const b = el('button', { type: 'button', role: 'tab', 'data-r': r }, label);
    b.onclick = () => { period = r; paint(); };
    tabs.append(b);
  }
  root.append(tabs, body,
    el('p', { class: 'small muted', style: 'margin-top:12px' }, 'Conta il tempo con un corso aperto, escluse le pause oltre i 2 minuti. Somma tutti i dispositivi collegati.'));
  paint();
}
