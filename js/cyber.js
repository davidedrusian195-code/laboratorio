// Corso CYBERSECURITY. Quattro percorsi: Terminale Linux, Python, Web hacking, Macchina virtuale.
// Motore del terminale in cyber-shell.js; esecuzione Python in cyber-pyrun.js (Pyodide locale).
import { createShell } from './cyber-shell.js';
import { HELP } from './cyber-cmds.js';
import TERM, { PASS } from '../data/cyber/term.js';
import PY from '../data/cyber/python.js';
import WEB from '../data/cyber/web.js';
import VM, { WARNING } from '../data/cyber/vm.js';
import { initPy, runExercise } from './cyber-pyrun.js';

// carica il foglio di stile del corso una volta sola
if (!document.querySelector('link[data-c="cyber"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/cyber.css', import.meta.url).href; l.dataset.c = 'cyber'; document.head.append(l); }

const PYLIST = PY.levels.flatMap(l => l.ex.map((e, i) => ({ ...e, lvl: l.id, lvlTitle: l.title, _i: i })));
const PATHS = [
  { id: 'term', n: 1, title: 'Terminale Linux', icon: '>_', desc: 'Missioni in stile wargame: trova la password e sali di livello', total: TERM.length },
  { id: 'py', n: 2, title: 'Python', icon: 'Py', desc: 'Da zero: basi, poi tecniche di sicurezza. Codice che gira davvero', total: PYLIST.length },
  { id: 'web', n: 3, title: 'Web hacking', icon: '{ }', desc: 'Laboratori sullo stile PortSwigger, dentro l\'app', total: WEB.length },
  { id: 'vm', n: 4, title: 'Macchina virtuale', icon: 'VM', desc: 'Quaderno per i lab veri: Bandit, HTB, la tua Kali', total: VM.length },
];
const TOTAL = PATHS.reduce((s, p) => s + p.total, 0);

export async function mount(root, api) {
  const { el, store } = api;
  let A, cur = null; // A = helper area
  const K = p => 'cyber:done:' + p;                 // {indice: 1}
  const done = p => store.get(K(p), {});
  const nDone = p => Object.values(done(p)).filter(Boolean).length;
  const markDone = (p, i) => { const d = done(p); if (!d[i]) { d[i] = 1; store.set(K(p), d); updateTotal(); } };
  const updateTotal = () => store.set('progress:cyber', { done: PATHS.reduce((s, p) => s + nDone(p.id), 0), total: TOTAL });
  updateTotal();

  const title = t => api.setTitle(t || 'Cybersecurity');
  const back = fn => api.onBack(fn);

  // ---------------- schermata percorsi ----------------
  function viewPaths() {
    cur = null; title(); back(() => false);
    const nextPath = PATHS.find(p => nDone(p.id) < p.total) || PATHS[0];
    const wrap = el('div', { class: 'stack' });
    wrap.append(el('p', { class: 'lead' }, 'Scegli il percorso del giorno. L\'ordine consigliato alterna i temi: prima il terminale, poi Python, poi il web, infine i lab sulla tua macchina — ma vai pure dove ti porta la curiosità.'));
    wrap.append(el('div', { class: 'reco small' }, el('b', {}, 'Consigliato oggi: '), nextPath.title + ' (' + (PATHS.indexOf(nextPath) === 0 || nDone(nextPath.id) === 0 ? 'inizia qui' : 'continua da dove eri') + ')'));
    const grid = el('div', { class: 'stack' });
    for (const p of PATHS) {
      const d = nDone(p.id), pct = Math.round(d / p.total * 100);
      const card = el('button', { class: 'cy-path', onclick: () => viewList(p.id) },
        el('span', { class: 'cy-ic' }, p.icon),
        el('span', { class: 'grow' },
          el('span', { class: 'cy-pt' }, p.n + '. ' + p.title),
          el('small', {}, p.desc),
          el('span', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + pct + '%' })),
          el('small', { class: 'muted' }, d === p.total ? 'completato · ' + p.total + '/' + p.total : d ? 'avanzamento ' + d + '/' + p.total : p.total + ' da fare')),
        el('span', { class: 'cy-go small' }, d && d < p.total ? 'Continua ›' : d === p.total ? 'Rivedi ›' : 'Inizia ›'));
      grid.append(card);
    }
    wrap.append(grid);
    show(wrap);
  }

  // ---------------- lista di un percorso ----------------
  function viewList(pid) {
    cur = { pid }; const info = PATHS.find(p => p.id === pid);
    title(info.title); back(() => { viewPaths(); return true; });
    const d = done(pid);
    const wrap = el('div', { class: 'stack' });
    const firstTodo = () => {
      if (pid === 'py') return PYLIST.findIndex((e, i) => !d[i]);
      const arr = pid === 'term' ? TERM : pid === 'web' ? WEB : VM; return arr.findIndex((e, i) => !d[i]);
    };
    const ft = firstTodo();
    const cont = el('button', { class: 'btn accent block', onclick: () => openItem(pid, ft < 0 ? 0 : ft) }, ft < 0 ? 'Rivedi dall\'inizio' : nDone(pid) ? 'Continua da dove eri' : 'Inizia dal primo');
    wrap.append(cont);
    if (pid === 'vm') wrap.append(el('p', { class: 'cy-warn small' }, WARNING));
    const list = el('ul', { class: 'list' });
    const addItem = (i, n, t, dd, lock) => {
      const li = el('li');
      const b = el('button', { class: 'item' + (d[i] ? ' done' : '') + (lock ? ' locked' : ''), onclick: lock ? null : () => openItem(pid, i), disabled: lock ? '' : null },
        el('span', { class: 'n' }, n), el('span', {}, el('span', { class: 't' }, t), dd ? el('span', { class: 'd' }, dd) : null),
        el('span', { class: 's' }, d[i] ? '✓' : ''));
      li.append(b); list.append(li);
    };
    if (pid === 'term') TERM.forEach((m, i) => { const lock = i > 0 && !d[i - 1] && !d[i]; addItem(i, String(i + 1).padStart(2, '0'), m.title, (m.cmds || []).slice(0, 3).join(' · '), lock); });
    else if (pid === 'py') { let gi = 0; for (const lvl of PY.levels) { list.append(el('li', { class: 'cy-group' }, lvl.title + ' — ' + lvl.desc)); for (const ex of lvl.ex) { const i = gi++; addItem(i, String(i + 1).padStart(2, '0'), ex.title, '', false); } } }
    else if (pid === 'web') WEB.forEach((m, i) => addItem(i, String(i + 1).padStart(2, '0'), m.title, m.vuln, false));
    else VM.forEach((m, i) => addItem(i, String(i + 1).padStart(2, '0'), m.title, m.where, false));
    wrap.append(list);
    show(wrap);
  }

  function openItem(pid, i) {
    cur = { pid, i };
    title(PATHS.find(p => p.id === pid).title);
    back(() => { viewList(pid); return true; });
    if (pid === 'term') return viewTerm(i);
    if (pid === 'py') return viewPy(i);
    if (pid === 'web') return viewWeb(i);
    return viewVm(i);
  }

  // riga comune: intestazione missione + barra avanti/aiuto
  function headItem(pid, i, titolo, kicker) {
    const arr = pid === 'term' ? TERM : pid === 'web' ? WEB : pid === 'vm' ? VM : PYLIST;
    const frag = el('div', {});
    frag.append(el('p', { class: 'kicker' }, kicker));
    frag.append(el('h2', { class: 'cy-title' }, titolo));
    const navRow = el('div', { class: 'row', style: 'justify-content:space-between;margin:4px 0 12px' },
      i > 0 ? el('button', { class: 'ghost sm', onclick: () => openItem(pid, i - 1) }, '‹ Prec.') : el('span'),
      el('span', { class: 'small muted' }, (i + 1) + ' / ' + arr.length),
      i < arr.length - 1 ? el('button', { class: 'ghost sm', onclick: () => openItem(pid, i + 1) }, 'Succ. ›') : el('span'));
    frag.append(navRow);
    return frag;
  }
  const pill = html => { const d = el('details', { class: 'pill', open: '' }); d.append(el('summary', {}, 'Teoria')); const b = el('div'); b.innerHTML = html; d.append(b); return d; };
  const goalRow = t => el('p', { class: 'goal' }, el('b', {}, 'Obiettivo'), t);
  const nextBtn = (pid, i, arrLen) => i >= arrLen - 1 ? el('span', { hidden: '' }) : el('button', { class: 'btn accent block', style: 'margin-top:16px', hidden: '', onclick: () => openItem(pid, i + 1) }, 'Prossima ›');

  // ---------------- TERMINALE ----------------
  function viewTerm(i) {
    const m = TERM[i]; const sh = createShell(m, i, PASS);
    const lastCmds = [];
    const wrap = el('div', {});
    wrap.append(headItem('term', i, m.title, 'Terminale · livello ' + i));
    wrap.append(pill(m.theory));
    wrap.append(goalRow(m.goal));

    const out = el('pre', { class: 'cy-out', 'aria-live': 'polite' });
    const label = el('label', { class: 'cy-prompt' }, sh.prompt());
    const input = el('input', { class: 'cy-cmd', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', 'aria-label': 'Riga di comando' });
    const form = el('form', { class: 'cy-line' }, label, input);
    const keysBar = el('div', { class: 'cy-keys' });
    const term = el('div', { class: 'cy-term' }, out, form, keysBar);
    wrap.append(term);

    const addLine = (t, cls) => { const d = el('div', cls ? { class: cls } : {}); d.textContent = t; out.append(d); out.scrollTop = out.scrollHeight; };
    addLine('Missione ' + (i + 1) + ': ' + m.title + '. Scrivi help se ti perdi, oppure usa Aiuto qui sotto.', 'c');
    const refreshPrompt = () => { label.textContent = sh.prompt(); input.type = sh.secret ? 'password' : 'text'; };
    refreshPrompt();

    const flagMsg = el('p', { class: 'msg', 'aria-live': 'polite' });
    const flagInput = el('input', { class: 'field', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Password trovata' });
    const nb = nextBtn('term', i, TERM.length);
    const win = () => { markDone('term', i); flagMsg.textContent = i === TERM.length - 1 ? 'Giusta! Hai chiuso il percorso Terminale.' : 'Giusta! Missione completata.'; flagMsg.className = 'msg ok'; if (i < TERM.length - 1) nb.hidden = false; };
    const flagForm = el('form', { class: 'cy-flag' }, el('label', { class: 'small' }, 'Password di livello ' + (i + 1)), el('div', { class: 'row nowrap' }, flagInput, el('button', { class: 'btn accent' }, 'Verifica')), flagMsg);
    flagForm.addEventListener('submit', e => { e.preventDefault(); if (flagInput.value.trim() === sh.flag) win(); else { flagMsg.textContent = 'Non è questa. Attento a maiuscole e minuscole.'; flagMsg.className = 'msg no'; } });
    wrap.append(flagForm);

    let hist = [], hp = 0;
    const runCmd = v => {
      const p = sh.prompt(), secret = sh.secret;
      addLine(p + (secret ? '' : v), 'hi');
      if (v.trim() && !secret) { hist.push(v); if (hist.length > 100) hist.shift(); lastCmds.push(v); if (lastCmds.length > 12) lastCmds.shift(); }
      hp = hist.length;
      const r = sh.input(v);
      if (r.clear) out.replaceChildren();
      for (const ln of r.out) addLine(ln.t, ln.cls);
      refreshPrompt();
      if (sh.solved && !done('term')[i]) { win(); addLine('(sei entrato come livello ' + (i + 1) + ': missione completata)', 'c'); }
    };
    form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; runCmd(v); });
    input.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); const r = sh.complete(input.value); input.value = r.value; if (r.list) addLine(r.list.join('  '), 'c'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (hp > 0) input.value = hist[--hp]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (hp < hist.length - 1) input.value = hist[++hp]; else { hp = hist.length; input.value = ''; } }
    });
    const KEYS = ['Tab', '↑', '^C', '|', '>', './', '..', '/', '~', '"', ';', '*'];
    for (const k of KEYS) { const b = el('button', { type: 'button', 'aria-label': k === '↑' ? 'Comando precedente' : k === '^C' ? 'Annulla' : k === 'Tab' ? 'Completa' : 'Inserisci ' + k }, k); b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('click', () => {
      if (k === 'Tab') { const r = sh.complete(input.value); input.value = r.value; if (r.list) addLine(r.list.join('  '), 'c'); }
      else if (k === '↑') { if (hp > 0) input.value = hist[--hp]; }
      else if (k === '^C') { addLine((sh.secret ? '' : sh.prompt() + input.value) + '^C', 'hi'); input.value = ''; if (sh.cancel()) refreshPrompt(); }
      else { const s = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? s; input.value = input.value.slice(0, s) + k + input.value.slice(en); input.setSelectionRange(s + k.length, s + k.length); }
      input.focus();
    }); keysBar.append(b); }
    out.addEventListener('click', e => { if (e.target === out && !getSelection().toString()) input.focus(); });

    wrap.append(nb);
    wrap.append(helpBar(() => api.help({
      title: 'Aiuto — ' + m.title,
      steps: m.steps,
      solution: m.sol.join('\n'),
      explain: m.explain,
      context: ctx('Terminale Linux', m.title, m.goal, 'Ultimi comandi che ho scritto:\n' + (lastCmds.join('\n') || '(nessuno)')),
    })));
    show(wrap);
  }

  // ---------------- PYTHON ----------------
  let pyWarned = false;
  function viewPy(i) {
    const ex = PYLIST[i];
    const wrap = el('div', {});
    wrap.append(headItem('py', i, ex.title, 'Python · ' + ex.lvlTitle));
    wrap.append(pill('<p>' + ex.pill + '</p>'));
    wrap.append(goalRow(ex.goal));
    const codeKey = 'cyber:pycode:' + i;
    const code = el('textarea', { class: 'cy-code', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', 'aria-label': 'Editor Python' });
    code.value = store.get(codeKey, null) ?? ex.start;
    code.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = code.selectionStart; code.value = code.value.slice(0, s) + '    ' + code.value.slice(code.selectionEnd); code.selectionStart = code.selectionEnd = s + 4; } });
    code.addEventListener('input', () => store.set(codeKey, code.value));
    const runBtn = el('button', { class: 'btn accent' }, 'Esegui ▸');
    const resetBtn = el('button', { class: 'ghost sm', onclick: () => { code.value = ex.start; store.set(codeKey, code.value); } }, 'Ripristina');
    const outPre = el('pre', { class: 'cy-pyout' }, 'Premi Esegui per lanciare il codice e controllare la soluzione.');
    const msg = el('p', { class: 'msg', 'aria-live': 'polite' });
    const nb = nextBtn('py', i, PYLIST.length);
    wrap.append(el('div', { class: 'cy-py' }, code, el('div', { class: 'row' }, runBtn, resetBtn), outPre, msg));

    runBtn.addEventListener('click', async () => {
      runBtn.disabled = true; msg.textContent = ''; msg.className = 'msg';
      outPre.textContent = pyReady ? 'Eseguo…' : 'Carico Python (circa 10 MB, solo la prima volta)…';
      try {
        const py = await getPy();
        const r = await runExercise(py, ex, code.value);
        let t = r.out || '';
        if (r.err) t += (t && !t.endsWith('\n') ? '\n' : '') + r.err;
        outPre.textContent = t || '(nessun output)';
        if (r.ok) { msg.textContent = '✓ ' + r.msg; msg.className = 'msg ok'; markDone('py', i); if (i < PYLIST.length - 1) nb.hidden = false; }
        else { msg.textContent = '✗ ' + r.msg; msg.className = 'msg no'; }
      } catch (e) {
        outPre.textContent = api.online() ? 'Python non si è caricato: ' + (e && e.message || e) : 'Sei offline e Python non è ancora stato scaricato su questo dispositivo. Collegati una volta per scaricarlo, poi funzionerà anche offline.';
      } finally { runBtn.disabled = false; }
    });

    wrap.append(nb);
    wrap.append(helpBar(() => api.help({
      title: 'Aiuto — ' + ex.title,
      steps: pySteps(ex),
      solution: ex.sol,
      explain: 'Confronta la tua versione con questa: spesso cambia una riga sola.',
      context: ctx('Python (' + ex.lvlTitle + ')', ex.title, ex.goal, 'Il mio codice finora:\n' + code.value),
    })));
    show(wrap);
  }
  function pySteps(ex) {
    const s = ['Rileggi la pillola: il metodo o la funzione da usare è lì.', 'Fai stampare valori intermedi con print() per capire cosa succede.'];
    if (/funzione|def /i.test(ex.goal) || /def /.test(ex.sol)) s.push('Ricorda: dopo def ...: il corpo va rientrato, e serve return per restituire un valore.');
    s.push('Esegui spesso: i messaggi di errore ti dicono la riga e il tipo di problema.');
    return s;
  }

  // ---------------- WEB ----------------
  function viewWeb(i) {
    const m = WEB[i]; const wrap = el('div', {});
    let lastAct = '';
    wrap.append(headItem('web', i, m.title, 'Web · ' + m.vuln));
    wrap.append(pill(m.theory));
    wrap.append(el('div', { class: 'cy-site small' }, el('b', {}, m.company || 'Velieri Impianti S.r.l.'), ' — portale di prova (finto)'));
    wrap.append(goalRow(m.brief));
    const outPre = el('pre', { class: 'cy-pyout' }, 'Prova un attacco qui sotto.');
    const msg = el('p', { class: 'msg', 'aria-live': 'polite' });
    const nb = nextBtn('web', i, WEB.length);
    const run = (a, label) => { lastAct = label; const r = m.attempt(a); outPre.textContent = r.out; if (r.ok) { msg.textContent = '✓ Flag trovata: ' + r.flag; msg.className = 'msg ok'; markDone('web', i); if (i < WEB.length - 1) nb.hidden = false; } else { msg.textContent = ''; msg.className = 'msg'; } };

    const panel = el('div', { class: 'cy-lab stack' });
    if (m.kind === 'login') {
      const u = el('input', { class: 'field', placeholder: 'utente', 'aria-label': 'utente', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
      const pw = el('input', { class: 'field', placeholder: 'password', type: 'password', 'aria-label': 'password', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
      const f = el('form', { class: 'stack' }, u, pw, el('button', { class: 'btn accent block' }, 'Entra'));
      f.addEventListener('submit', e => { e.preventDefault(); run({ user: u.value, pass: pw.value }, 'login user=' + u.value); });
      panel.append(f);
    } else if (m.kind === 'url') {
      const bar = el('input', { class: 'field cy-url', value: m.base || '/', 'aria-label': 'indirizzo', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
      const f = el('form', { class: 'row nowrap' }, el('span', { class: 'cy-host small' }, 'velieri.example'), bar, el('button', { class: 'btn accent' }, 'Vai'));
      f.addEventListener('submit', e => { e.preventDefault(); run({ url: bar.value }, 'GET ' + bar.value); });
      panel.append(f);
    } else if (m.kind === 'source') {
      const srcPre = el('pre', { class: 'cy-src', hidden: '' }); srcPre.textContent = m.source;
      const toggle = el('button', { class: 'ghost sm' }, 'Vedi sorgente');
      toggle.addEventListener('click', () => { srcPre.hidden = !srcPre.hidden; toggle.textContent = srcPre.hidden ? 'Vedi sorgente' : 'Nascondi sorgente'; });
      const field = el('input', { class: 'field', placeholder: 'codice sconto', 'aria-label': 'codice sconto', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
      const f = el('form', { class: 'row nowrap' }, field, el('button', { class: 'btn accent' }, 'Applica'));
      f.addEventListener('submit', e => { e.preventDefault(); run({ code: field.value }, 'codice=' + field.value); });
      panel.append(toggle, srcPre, f);
    } else if (m.kind === 'cookie') {
      const rows = {}; const box = el('div', { class: 'cy-dev stack' }, el('div', { class: 'small muted' }, 'Strumenti sviluppatore · Cookie'));
      for (const [k, v] of Object.entries(m.cookies)) { const inp = el('input', { class: 'field', value: v, 'aria-label': 'cookie ' + k, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }); rows[k] = inp; box.append(el('label', { class: 'cy-ck' }, el('span', { class: 'mono small' }, k + ' ='), inp)); }
      const b = el('button', { class: 'btn accent block', style: 'margin-top:8px' }, 'Ricarica con questi cookie');
      b.addEventListener('click', () => { const c = {}; for (const k in rows) c[k] = rows[k].value; run({ cookies: c }, 'cookie role=' + c.role); });
      box.append(b); panel.append(box);
    } else if (m.kind === 'jwt') {
      const info = el('pre', { class: 'cy-pyout' }); info.textContent = 'Il tuo token attuale:\n' + m.token + '\n\nSuggerimento: le prime due parti sono base64 (padding con = se serve).';
      const ta = el('textarea', { class: 'cy-code', style: 'min-height:120px', 'aria-label': 'token JWT', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }); ta.value = m.token;
      const dec = el('button', { class: 'ghost sm' }, 'Decodifica le parti');
      const decOut = el('pre', { class: 'cy-src', hidden: '' });
      dec.addEventListener('click', () => { const ps = ta.value.split('.'); const d = s => { try { return JSON.stringify(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))), null, 1); } catch (e) { return '(non decodificabile)'; } }; decOut.hidden = false; decOut.textContent = 'header: ' + d(ps[0]) + '\npayload: ' + d(ps[1] || '') + '\nfirma: ' + (ps[2] || '(vuota)'); });
      const b = el('button', { class: 'btn accent block' }, 'Invia token');
      b.addEventListener('click', () => run({ token: ta.value.trim() }, 'JWT'));
      // aiuto pratico: encoder base64url
      const enc = el('details', { class: 'pill' }); enc.append(el('summary', {}, 'Strumento: codifica un JSON in base64url')); const encIn = el('textarea', { class: 'cy-code', style: 'min-height:70px', spellcheck: 'false', 'aria-label': 'JSON da codificare' }); encIn.value = '{"alg":"none","typ":"JWT"}'; const encOut = el('input', { class: 'field mono', readonly: '', 'aria-label': 'risultato base64url' }); const encBtn = el('button', { class: 'ghost sm' }, 'Codifica'); encBtn.addEventListener('click', () => { try { encOut.value = btoa(JSON.stringify(JSON.parse(encIn.value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { encOut.value = 'JSON non valido'; } }); const ed = el('div', { class: 'stack' }, encIn, el('div', { class: 'row' }, encBtn), encOut); enc.append(ed);
      panel.append(info, ta, el('div', { class: 'row' }, dec, b), decOut, enc);
    } else { // field
      const field = el('input', { class: 'field', placeholder: m.label || 'valore', 'aria-label': m.label || 'valore', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
      const f = el('form', { class: 'stack' }, el('label', { class: 'small' }, m.label || ''), el('div', { class: 'row nowrap' }, field, el('button', { class: 'btn accent' }, 'Invia')));
      f.addEventListener('submit', e => { e.preventDefault(); run({ value: field.value }, m.label + '=' + field.value); });
      panel.append(f);
    }
    wrap.append(panel, outPre, msg, nb);
    wrap.append(helpBar(() => api.help({
      title: 'Aiuto — ' + m.title,
      steps: m.hints,
      solution: m.solText,
      explain: 'Vulnerabilità: ' + m.vuln + '. In un sito vero la correzione è non fidarsi mai dell\'input e controllare sempre lato server.',
      context: ctx('Web hacking', m.title + ' (' + m.vuln + ')', m.brief, 'Ultimo tentativo: ' + (lastAct || '(nessuno)')),
    })));
    show(wrap);
  }

  // ---------------- VM ----------------
  function viewVm(i) {
    const m = VM[i]; const wrap = el('div', {});
    wrap.append(headItem('vm', i, m.title, 'Lab reale · ' + m.where));
    wrap.append(el('p', { class: 'cy-warn small' }, WARNING));
    wrap.append(goalRow(m.goal));
    if (m.cmds && m.cmds.length) { const d = el('details', { class: 'pill', open: '' }); d.append(el('summary', {}, 'Comandi utili')); const pre = el('pre', { class: 'cy-src' }); pre.textContent = m.cmds.join('\n'); d.append(pre); wrap.append(d); }
    const ckKey = 'cyber:vmck:' + i, ck = store.get(ckKey, {});
    const list = el('ul', { class: 'cy-check' });
    m.steps.forEach((s, k) => { const id = 'ck' + i + '_' + k; const inp = el('input', { type: 'checkbox', id, checked: ck[k] ? '' : null }); inp.addEventListener('change', () => { ck[k] = inp.checked; store.set(ckKey, ck); }); list.append(el('li', {}, inp, el('label', { for: id }, s))); });
    wrap.append(el('div', { class: 'card' }, el('b', { class: 'small' }, 'Passi'), list));
    const notesKey = 'cyber:vmnote:' + i;
    const notes = el('textarea', { class: 'cy-code', style: 'min-height:90px', 'aria-label': 'Note', placeholder: 'Le tue note: comandi che hanno funzionato, flag, cose da ricordare…' }); notes.value = store.get(notesKey, '');
    notes.addEventListener('input', () => store.set(notesKey, notes.value));
    wrap.append(el('label', { class: 'small', style: 'display:block;margin-top:12px' }, 'Note'), notes);
    if (api.online()) wrap.append(el('a', { class: 'btn block', style: 'margin-top:10px', href: m.ext, target: '_blank', rel: 'noopener' }, 'Apri la piattaforma ↗'));
    const flagInput = el('input', { class: 'field', placeholder: 'flag o esito', 'aria-label': 'flag o esito', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
    flagInput.value = store.get('cyber:vmflag:' + i, '');
    const msg = el('p', { class: 'msg' }); const nb = nextBtn('vm', i, VM.length);
    if (done('vm')[i]) { msg.textContent = '✓ Segnato come fatto.'; msg.className = 'msg ok'; }
    const f = el('form', { class: 'cy-flag', style: 'margin-top:14px' }, el('label', { class: 'small' }, 'Quando l\'hai completato sulla piattaforma, segnalo qui'), el('div', { class: 'row nowrap' }, flagInput, el('button', { class: 'btn accent' }, 'Fatto')));
    f.addEventListener('submit', e => { e.preventDefault(); store.set('cyber:vmflag:' + i, flagInput.value); markDone('vm', i); msg.textContent = '✓ Segnato come fatto. Bel lavoro.'; msg.className = 'msg ok'; if (i < VM.length - 1) nb.hidden = false; });
    wrap.append(f, msg, nb);
    wrap.append(helpBar(() => api.help({
      title: 'Aiuto — ' + m.title,
      steps: m.steps,
      solution: 'Comandi utili:\n' + (m.cmds || []).join('\n') + '\n\nPiattaforma: ' + m.ext,
      explain: 'Questi lab si fanno fuori dall\'app, su macchine tue o piattaforme autorizzate. L\'app tiene solo traccia dei passi.',
      context: ctx('Lab su macchina virtuale', m.title, m.goal, 'Dove: ' + m.where + '\nMie note:\n' + notes.value),
    })));
    show(wrap);
  }

  // ---------------- utilità viste ----------------
  function helpBar(onClick) {
    return el('div', { class: 'row', style: 'margin-top:14px' }, el('button', { class: 'ghost block', onclick: onClick }, 'Aiuto'));
  }
  function ctx(percorso, titolo, obiettivo, extra) {
    return 'Sto studiando cybersecurity con un\'app offline. Percorso: ' + percorso + '. Esercizio: "' + titolo + '".\nObiettivo: ' + obiettivo + '\n\n' + extra + '\n\nSpiegami come ragionare e dammi un indizio per volta, senza darmi subito la soluzione completa.';
  }
  function show(node) { root.replaceChildren(node); api.scrollTop(); }

  // ---------------- Pyodide (caricamento pigro) ----------------
  let pyReady = false, pyPromise = null;
  function getPy() {
    if (!pyPromise) pyPromise = initPy(async () => {
      const { loadPyodide } = await import(new URL('../vendor/pyodide/pyodide.mjs', import.meta.url));
      const py = await loadPyodide({ indexURL: new URL('../vendor/pyodide/', import.meta.url).href });
      pyReady = true; return py;
    });
    return pyPromise;
  }

  viewPaths();
}
