// Comandi del terminale simulato. Ogni comando riceve c = {sh, a, in, tty, interactive, name}
// e ritorna {o: byte stdout, e: testo stderr, code, pending, exit, clear}.
import { B, U, isUtf8, b64e, b64d, gzPack, gzUnpack, bzPack, bzUnpack, tarPack, tarUnpack, xxdDump, xxdRev, md5, diffNormal, diffUnified } from './cyber-util.js';
import { git } from './cyber-git.js';

const ok = (o = '') => ({ o });
const er = (e, code = 1) => ({ e, code });
const lines = d => d === '' ? [] : d.replace(/\n$/, '').split('\n');
const joinL = a => a.length ? a.join('\n') + '\n' : '';
// opzioni brevi combinabili; vals = lettere che prendono un valore
function opts(a, vals = '', longs = {}) {
  const f = new Set(), v = {}, r = []; let end = false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (end || x === '-' || !x.startsWith('-') || /^-\d/.test(x) && !vals.includes('#')) { r.push(x); continue; }
    if (x === '--') { end = true; continue; }
    if (x.startsWith('--')) { const [k, val] = x.slice(2).split('='); const m = longs[k]; if (m === undefined) { f.add('--' + k); if (val !== undefined) v['--' + k] = val; continue; } if (m.endsWith('=')) { v[m.slice(0, -1)] = val !== undefined ? val : a[++i]; } else f.add(m); continue; }
    for (let j = 1; j < x.length; j++) {
      const ch = x[j];
      if (vals.includes(ch)) { const rest = x.slice(j + 1); v[ch] = rest !== '' ? rest : a[++i]; break; }
      f.add(ch);
    }
  }
  return { f, v, r };
}
// legge file o stdin; ritorna {data, errs}
function input(c, files, cmd, each) {
  const sh = c.sh; let data = '', errs = [];
  if (!files.length) files = ['-'];
  for (const p of files) {
    if (p === '-') { if (c.in == null) return { need: true }; data += c.in; if (each) each('-', c.in); continue; }
    const r = sh.readFile(p); if (r.err) { errs.push(cmd + ': ' + p + ': ' + r.err); continue; }
    data += r.data; if (each) each(p, r.data);
  }
  return { data, errs };
}
const noStdin = cmd => er(cmd + ': manca il nome del file (oppure dagli un input con |)');
const res = (o, errs) => ({ o, e: errs.join('\n'), code: errs.length ? 1 : 0 });

// --- tipi di file (come il comando file) ---
export function magic(sh, n, data) {
  if (n && n.t === 'd') return 'directory';
  const d = data ?? n.data;
  if (d.length === 0) return 'empty';
  const sx = n && (n.mode & 0o4000) ? 'setuid ' : '';
  if (d.startsWith('\x7fELF')) return sx + 'ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, for GNU/Linux 3.2.0, stripped';
  if (d.startsWith('\x1f\x8b')) { const g = gzUnpack(d); return 'gzip compressed data' + (g && g.name ? ', was "' + g.name + '"' : '') + ', last modified: Thu Dec  4 09:30:00 2025, from Unix'; }
  if (d.startsWith('BZh')) return 'bzip2 compressed data, block size = 900k';
  if (d.length >= 512 && d.slice(257, 262) === 'ustar') return 'POSIX tar archive (GNU)';
  if (d.startsWith('-----BEGIN OPENSSH PRIVATE KEY-----')) return 'OpenSSH private key';
  if (d.startsWith('-----BEGIN')) return 'PEM certificate';
  if (d.includes('\x00') || !isUtf8(d)) return 'data';
  const ctl = (d.match(/[\x01-\x08\x0e-\x1f\x7f]/g) || []).length;
  if (ctl > d.length / 30) return 'data';
  const asc = /^[\x00-\x7f]*$/.test(d) ? 'ASCII text' : 'Unicode text, UTF-8 text';
  if (d.startsWith('#!')) { const l = d.split('\n')[0]; const kind = /python/.test(l) ? 'Python script' : /bash/.test(l) ? 'Bourne-Again shell script' : 'POSIX shell script'; return kind + ', ' + asc + ' executable'; }
  const long = d.split('\n').some(l => l.length > 300) ? ', with very long lines (' + Math.max(...d.split('\n').map(l => l.length)) + ')' : '';
  return asc + long;
}

function modeStr(n) {
  const m = n.mode, t = n.t === 'd' ? 'd' : '-';
  const tr = (b, sp, ch) => (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (sp ? (b & 1 ? ch : ch.toUpperCase()) : (b & 1 ? 'x' : '-'));
  return t + tr(m >> 6 & 7, m & 0o4000, 's') + tr(m >> 3 & 7, m & 0o2000, 's') + tr(m & 7, m & 0o1000, 't');
}
const size = n => n.t === 'd' ? 4096 : n.data.length;
const qn = k => /[\s'"$*?|&;<>()\\]/.test(k) ? "'" + k.replace(/'/g, "'\\''") + "'" : k;
const human = s => s < 1024 ? String(s) : s < 1048576 ? (s / 1024).toFixed(1).replace('.', ',').replace(/,0$/, '') + 'K' : (s / 1048576).toFixed(1).replace('.', ',') + 'M';
const sortNames = a => a.sort((x, y) => { const X = x.replace(/^\.+/, '').toLowerCase(), Y = y.replace(/^\.+/, '').toLowerCase(); return X < Y ? -1 : X > Y ? 1 : x < y ? -1 : 1; });

function lsBlock(sh, entries, o) {
  if (!o.long) return o.one ? entries.map(([k]) => k) : [entries.map(([k, n]) => qn(k) + (n.t === 'd' && o.tty ? '/' : '')).join('  ')];
  const w = { o: 1, g: 1, s: 1 };
  for (const [, n] of entries) { w.o = Math.max(w.o, n.own.length); w.g = Math.max(w.g, n.grp.length); w.s = Math.max(w.s, String(o.h ? human(size(n)) : size(n)).length); }
  return entries.map(([k, n]) => modeStr(n) + ' ' + (n.t === 'd' ? 2 : 1) + ' ' + n.own.padEnd(w.o) + ' ' + n.grp.padEnd(w.g) + ' ' + String(o.h ? human(size(n)) : size(n)).padStart(w.s) + ' ' + (n.date || 'dic  4 09:30') + ' ' + qn(k));
}

// --- espressioni regolari stile grep/sed ---
function toRe(p, { ext, fixed, word, icase, g }) {
  let s;
  if (fixed) s = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  else if (ext) s = p;
  else { s = ''; for (let i = 0; i < p.length; i++) { const c = p[i]; if (c === '\\' && i + 1 < p.length) { const d = p[++i]; s += '|+?(){}'.includes(d) ? d : '\\' + d; } else if ('|+?(){}'.includes(c)) s += '\\' + c; else s += c; } }
  s = s.replace(/\[\[:(\w+):\]\]/g, (m, k) => ({ upper: '[A-Z]', lower: '[a-z]', digit: '[0-9]', alpha: '[A-Za-z]', alnum: '[A-Za-z0-9]', space: '\\s', punct: '[!-/:-@[-`{-~]' })[k] || m);
  if (word) s = '(?<![A-Za-z0-9_])(?:' + s + ')(?![A-Za-z0-9_])';
  return new RegExp(s, (icase ? 'i' : '') + (g ? 'g' : ''));
}

// --- tr: espansione degli insiemi ---
function trSet(s) {
  s = B(s).replace(/\[:(\w+):\]/g, (m, k) => ({ upper: 'A-Z', lower: 'a-z', digit: '0-9', alpha: 'A-Za-z', alnum: 'A-Za-z0-9', space: ' \t\n\r\f\v', punct: '!-/:-@[-`{-~' })[k] || m);
  const ch = [];
  for (let i = 0; i < s.length; i++) {
    let c = s[i];
    if (c === '\\' && i + 1 < s.length) { const d = s[++i]; c = { n: '\n', t: '\t', r: '\r', '\\': '\\' }[d] || d; }
    if (s[i + 1] === '-' && i + 2 < s.length) { let e = s[i + 2]; let j = i + 2; if (e === '\\' && j + 1 < s.length) { e = { n: '\n', t: '\t' }[s[j + 1]] || s[j + 1]; j++; } const a = c.charCodeAt(0), b = e.charCodeAt(0); if (b >= a) { for (let k = a; k <= b; k++) ch.push(String.fromCharCode(k)); i = j; continue; } }
    ch.push(c);
  }
  return ch;
}

// --- sed (s, p, d, q con indirizzi) ---
function parseSed(script, ext) {
  const cmds = []; let i = 0; const s = script;
  const readRe = d => { let r = ''; i++; while (i < s.length && s[i] !== d) { if (s[i] === '\\' && i + 1 < s.length) { if (s[i + 1] === d) { r += d; i += 2; continue; } r += s[i] + s[i + 1]; i += 2; continue; } r += s[i++]; } if (i >= s.length) throw new Error('comando "s" non terminato'); i++; return r; };
  const addr = () => { if (/\d/.test(s[i])) { let n = ''; while (/\d/.test(s[i])) n += s[i++]; return { n: +n }; } if (s[i] === '$') { i++; return { last: 1 }; } if (s[i] === '/') { const r = readRe('/'); i--; i++; return { re: toRe(r, { ext }) }; } return null; };
  while (i < s.length) {
    while (i < s.length && /[\s;]/.test(s[i])) i++; if (i >= s.length) break;
    const a1 = addr(); let a2 = null; if (a1 && s[i] === ',') { i++; a2 = addr(); }
    while (s[i] === ' ') i++;
    const c = s[i++];
    if (c === 's') { const d = s[i]; i--; i++; const pat = readRe(d); i--; const rep = readRe(d); let fl = ''; while (i < s.length && /[gpiI0-9]/.test(s[i])) fl += s[i++]; cmds.push({ a1, a2, c, re: toRe(pat, { ext, icase: /i/i.test(fl), g: fl.includes('g') }), rep, p: fl.includes('p') }); }
    else if ('pdq='.includes(c)) cmds.push({ a1, a2, c });
    else throw new Error('comando sconosciuto: "' + (c || '') + '"');
  }
  return cmds;
}
function sedRep(rep) { return (...m) => { const groups = m.slice(0, -2); let o = ''; for (let i = 0; i < rep.length; i++) { const c = rep[i]; if (c === '\\' && i + 1 < rep.length) { const d = rep[++i]; if (/\d/.test(d)) o += groups[+d] ?? ''; else o += d === 'n' ? '\n' : d === 't' ? '\t' : d; } else if (c === '&') o += groups[0]; else o += c; } return o; }; }

// --- servizi di rete finti ---
const LOCAL = ['localhost', '127.0.0.1', 'lab', '0.0.0.0', '::1'];
function talk(sh, svc, data, ssl) {
  if (svc.ssl && !ssl) return '';
  let out = svc.banner ? B(svc.banner + '\n') : '';
  const st = {};
  for (const l of lines(data)) { const r = svc.reply(U(l), st, sh); if (r != null) out += B(r.endsWith('\n') ? r : r + '\n'); if (st.closed) break; }
  return out;
}
function interactiveTalk(c, svc, head) {
  const sh = c.sh, st = {};
  if (head) sh.print(head, 'c');
  if (svc.banner) sh.print(svc.banner);
  sh.print('(connesso: scrivi il messaggio e premi invio · ^C per chiudere)', 'c');
  const p = { prompt: '', on(line) { const r = svc.reply(line, st, sh); if (r != null) sh.print(r); if (st.closed) { sh.print('(connessione chiusa dal server)', 'c'); return; } sh.pending = p; }, cancel() { sh.print('^C', 'c'); } };
  return { pending: p };
}
const SSL_HEAD = 'CONNECTED(00000003)\ndepth=0 CN = localhost\nverify error:num=18:self-signed certificate\nverify return:1\n---\nCertificate chain\n 0 s:CN = localhost\n   i:CN = localhost\n   a:PKEY: rsaEncryption, 2048 (bit); sigalg: RSA-SHA256\n---\nServer certificate\nsubject=CN = localhost\nissuer=CN = localhost\n---\nNo client certificate CA names sent\n---\nSSL handshake has read 1339 bytes and written 373 bytes\nVerification error: self-signed certificate\n---\nNew, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384\n---\nread R BLOCK';
const NMAP_TOP = (() => { const a = []; for (let i = 1; i <= 1024; i++) a.push(i); return a.concat([1433, 1521, 2049, 3306, 3389, 5432, 5900, 6379, 8000, 8080, 8443, 9000, 9090, 9200, 10000]); })();
const KNOWN = { 21: 'ftp', 22: 'ssh', 23: 'telnet', 25: 'smtp', 53: 'domain', 80: 'http', 110: 'pop3', 143: 'imap', 443: 'https', 502: 'mbap', 3306: 'mysql', 5432: 'postgresql', 8080: 'http-proxy', 44818: 'EtherNetIP-2' };
function services(sh) { const s = { 22: { name: 'ssh', version: 'OpenSSH 9.6p1 Ubuntu 3ubuntu13.5 (Ubuntu Linux; protocol 2.0)', banner: 'SSH-2.0-OpenSSH_9.6p1 Ubuntu-3ubuntu13.5', reply: () => 'Invalid SSH identification string.', ssh: true } }; return Object.assign(s, sh.services); }

function userSession(sh, user, cwdHome) { const s = sh.login(user); if (!cwdHome) s.cwd = sh.s.cwd.slice(); return s; }

// --- elenco comandi ---
export const CMDS = {
  help: c => {
    const G = [['File e cartelle', 'ls cd pwd cat file find tree mkdir touch cp mv rm chmod stat mktemp'], ['Testo', 'grep head tail wc sort uniq cut tr rev sed strings diff echo printf seq'], ['Codifiche', 'base64 xxd md5sum gzip gunzip zcat bzip2 bunzip2 bzcat tar'], ['Utenti e sistema', 'whoami id groups su ssh sudo exit env printenv export ps date sleep history crontab uname hostname which'], ['Rete', 'nc openssl nmap ss netstat'], ['Altro', 'git bash man help clear']];
    return ok(B(G.map(([t, l]) => t + ':\n  ' + l).join('\n') + '\n\nman COMANDO spiega un comando. Tab completa i nomi, ↑ richiama i comandi, ^C annulla una richiesta.\nSe ti blocchi, usa il tasto Aiuto sotto il terminale.\n'));
  },
  man: c => {
    if (!c.a.length) return er('Quale pagina di manuale vuoi? Esempio: man ls');
    const h = HELP[c.a[c.a.length - 1]]; if (!h) return er('Nessuna voce di manuale per ' + c.a[c.a.length - 1] + ' (prova help)');
    const k = c.a[c.a.length - 1];
    return ok(B('NOME\n    ' + k + ' — ' + h[1] + '\n\nUSO\n    ' + h[0] + (h[2] ? '\n\nESEMPI\n    ' + h[2].split(' | ').join('\n    ') : '') + '\n'));
  },
  clear: () => ({ clear: true }),
  pwd: c => ok(c.sh.pstr(c.sh.s.cwd) + '\n'),
  whoami: c => ok(c.sh.eu + '\n'),
  hostname: () => ok('lab\n'),
  uname: c => ok(c.a.includes('-a') ? 'Linux lab 6.8.0-49-generic #49-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux\n' : c.a.includes('-r') ? '6.8.0-49-generic\n' : 'Linux\n'),
  true: () => ({ code: 0 }), false: () => ({ code: 1 }),
  date: c => { const t = c.sh.clock, h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60, s = t % 60; const p = n => String(n).padStart(2, '0'); if (c.a[0] && c.a[0].startsWith('+')) return ok(c.a[0].slice(1).replace(/%Y/g, '2026').replace(/%m/g, '12').replace(/%d/g, '04').replace(/%H/g, p(h)).replace(/%M/g, p(m)).replace(/%S/g, p(s)) + '\n'); return ok(B('gio 4 dic 2026, ' + p(h) + ':' + p(m) + ':' + p(s) + ', CET\n')); },
  sleep: c => { const n = parseFloat(c.a[0]); if (!(n >= 0)) return er('sleep: operando mancante o non valido (es. sleep 60)'); let left = Math.min(n, 3600); while (left > 0) { const st = Math.min(left, 30); c.sh.tick(st); left -= st; } return ok(); },
  history: c => ok(B(c.sh.hist.map((h, i) => String(i + 1).padStart(5) + '  ' + h).join('\n') + '\n')),
  echo: c => { let a = c.a.slice(), nl = true, esc = false; while (a.length && /^-[neE]+$/.test(a[0])) { if (a[0].includes('n')) nl = false; if (a[0].includes('e')) esc = true; a.shift(); } let t = a.join(' '); if (esc) t = t.replace(/\\(n|t|\\)/g, (m, x) => x === 'n' ? '\n' : x === 't' ? '\t' : '\\'); return ok(B(t + (nl ? '\n' : ''))); },
  printf: c => { if (!c.a.length) return er('printf: uso: printf FORMATO [ARGOMENTI]'); const f = c.a[0].replace(/\\n/g, '\n').replace(/\\t/g, '\t'); const args = c.a.slice(1); let out = '', k = 0; do { out += f.replace(/%([sd%])/g, (m, x) => x === '%' ? '%' : (args[k++] ?? '')); } while (k < args.length && /%[sd]/.test(f)); return ok(B(out)); },
  env: c => ok(B(Object.entries(c.sh.s.vars).filter(([k]) => !/^\d+$/.test(k)).map(([k, v]) => k + '=' + v).join('\n') + '\nPWD=' + c.sh.pstr(c.sh.s.cwd) + '\n')),
  printenv: c => { if (!c.a.length) return CMDS.env(c); const v = c.a.map(k => k === 'PWD' ? c.sh.pstr(c.sh.s.cwd) : c.sh.s.vars[k]).filter(x => x != null); return v.length ? ok(B(v.join('\n') + '\n')) : { code: 1 }; },
  export: c => { for (const x of c.a) { const k = x.indexOf('='); if (k > 0) c.sh.s.vars[x.slice(0, k)] = x.slice(k + 1); } if (!c.a.length) return ok(B(Object.entries(c.sh.s.vars).map(([k, v]) => 'declare -x ' + k + '="' + v + '"').join('\n') + '\n')); return ok(); },
  unset: c => { for (const k of c.a) delete c.sh.s.vars[k]; return ok(); },
  alias: () => ok("alias ll='ls -l'\n"),
  ll: c => CMDS.ls({ ...c, a: ['-l', ...c.a] }),
  which: c => { const o = []; let code = 0; for (const k of c.a) { if (CMDS[k] && !CMDS[k].shellOnly) o.push('/usr/bin/' + k); else { const d = (c.sh.s.vars.PATH || '').split(':').find(d => c.sh.node(c.sh.abs(d + '/' + k))); if (d) o.push(d + '/' + k); else code = 1; } } return { o: joinL(o), code }; },
  type: c => { const o = []; for (const k of c.a) o.push(['cd', 'echo', 'export', 'exit', 'history', 'pwd', 'type', 'unset', 'alias'].includes(k) ? k + ' è un comando interno della shell' : CMDS[k] ? k + ' è /usr/bin/' + k : 'bash: type: ' + k + ': non trovato'); return ok(B(joinL(o))); },

  cd: c => {
    const sh = c.sh; if (c.a.length > 1) return er('bash: cd: troppi argomenti');
    let p = c.a[0] ?? sh.s.vars.HOME ?? '/'; if (p === '-') p = sh.s.vars.OLDPWD || sh.pstr(sh.s.cwd);
    const r = sh.look(p); if (r.err) return er('bash: cd: ' + p + ': ' + r.err);
    if (r.n.t !== 'd') return er('bash: cd: ' + p + ': Non è una directory');
    if (!sh.can(r.n, 1)) return er('bash: cd: ' + p + ': Permesso negato');
    sh.s.vars.OLDPWD = sh.pstr(sh.s.cwd); sh.s.cwd = r.parts; return ok(c.a[0] === '-' ? sh.pstr(r.parts) + '\n' : '');
  },
  ls: c => {
    const sh = c.sh, { f, r } = opts(c.a, '', { all: 'a', 'almost-all': 'A', 'human-readable': 'h' });
    const o = { long: f.has('l') || f.has('n'), one: f.has('1') || !c.tty, h: f.has('h'), tty: c.tty };
    const T = r.length ? r : ['.']; const files = [], dirs = [], errs = [];
    for (const t of T) { const x = sh.look(t, { dirSlash: true }); if (x.err) errs.push("ls: impossibile accedere a '" + t + "': " + x.err); else if (x.n.t === 'd' && !f.has('d')) dirs.push([t, x.n, x.parts]); else files.push([t, x.n]); }
    const out = [];
    if (files.length) out.push(...lsBlock(sh, files, o));
    const listDir = (t, n, parts, head) => {
      if (!sh.can(n, 4)) { errs.push("ls: impossibile aprire la directory '" + t + "': Permesso negato"); return; }
      let ks = sortNames(Object.keys(n.k));
      if (!(f.has('a') || f.has('A'))) ks = ks.filter(k => !k.startsWith('.'));
      const ents = ks.map(k => [k, n.k[k]]);
      if (f.has('a')) ents.unshift(['.', n], ['..', sh.node(parts.slice(0, -1)) || n]);
      if (head) { if (out.length) out.push(''); out.push(t + ':'); }
      if (o.long) out.push('totale ' + Math.ceil(ents.reduce((s, [, x]) => s + Math.ceil(size(x) / 4096) * 4, 0)));
      if (ents.length) out.push(...lsBlock(sh, ents, o));
      if (f.has('R')) for (const k of ks) if (n.k[k].t === 'd') listDir((t === '.' ? '.' : t.replace(/\/$/, '')) + '/' + k, n.k[k], [...parts, k], true);
    };
    for (const [t, n, parts] of dirs) listDir(t, n, parts, T.length > 1 || f.has('R') || files.length > 0);
    return res(B(joinL(out.filter((x, i) => x !== '' || i)).replace(/^\n/, '')), errs);
  },
  tree: c => {
    const sh = c.sh, t = c.a.find(x => !x.startsWith('-')) || '.', all = c.a.includes('-a');
    const r = sh.look(t); if (r.err) return er(t + ' [errore nell\'apertura della directory]');
    const out = [t]; let nd = 0, nf = 0;
    const walk = (n, pre) => { if (!sh.can(n, 4)) { out[out.length - 1] += '  [errore nell\'apertura della directory]'; return; } const ks = sortNames(Object.keys(n.k)).filter(k => all || !k.startsWith('.')); ks.forEach((k, i) => { const last = i === ks.length - 1; out.push(pre + (last ? '└── ' : '├── ') + k); if (n.k[k].t === 'd') { nd++; walk(n.k[k], pre + (last ? '    ' : '│   ')); } else nf++; }); };
    if (r.n.t === 'd') walk(r.n, '');
    out.push('', nd + ' directory, ' + nf + ' file'); return ok(B(joinL(out)));
  },
  cat: c => {
    const { f, r } = opts(c.a); const errs = []; let out = '';
    if (!r.length || r.includes('-')) if (c.in == null) return er('cat: senza nome di file (o con "-") cat legge dalla tastiera, cioè dallo standard input.\nSu un terminale vero resterebbe in attesa (Ctrl+C per uscire). Per un file chiamato "-" scrivi il percorso: cat ./-');
    const x = input(c, r, 'cat'); out = x.data; errs.push(...x.errs);
    if (f.has('n')) out = B(joinL(lines(U(out)).map((l, i) => String(i + 1).padStart(6) + '\t' + l)));
    if (f.has('A') || f.has('E')) out = out.replace(/\n/g, '$\n');
    return res(out, errs);
  },
  less: c => CMDS.cat({ ...c, a: c.a.filter(x => !x.startsWith('-')) }),
  more: c => CMDS.cat({ ...c, a: c.a.filter(x => !x.startsWith('-')) }),
  nano: () => er("Nel simulatore non c'è un editor. Per creare un file usa: echo 'testo' > nomefile (>> per aggiungere una riga)."),
  file: c => {
    const sh = c.sh, { r } = opts(c.a); if (!r.length) return er('Uso: file [-bciklLsvz] FILE...');
    const o = []; let code = 0;
    for (const p of r) {
      if (p === '-') { if (c.in == null) return er('file: manca l\'input'); o.push('/dev/stdin: ' + magic(sh, null, c.in)); continue; }
      const x = sh.look(p); if (x.err) { o.push(p + ': cannot open `' + p + "' (" + x.err + ')'); code = 1; continue; }
      if (x.n.t !== 'd' && !sh.can(x.n, 4)) { o.push(p + ': regular file, no read permission'); continue; }
      o.push(p + ': ' + magic(sh, x.n));
    }
    return { o: B(joinL(o)), code };
  },
  stat: c => {
    const sh = c.sh, { v, r } = opts(c.a, 'c', { format: 'c=' }); if (!r.length) return er('stat: operando mancante');
    const o = [], errs = [];
    for (const p of r) { const x = sh.look(p); if (x.err) { errs.push("stat: impossibile eseguire stat di '" + p + "': " + x.err); continue; } const n = x.n;
      if (v.c) { o.push(v.c.replace(/%([UGasnAFu])/g, (m, k) => ({ U: n.own, G: n.grp, a: (n.mode & 0o7777).toString(8), s: size(n), n: p, A: modeStr(n), F: n.t === 'd' ? 'directory' : 'file regolare', u: sh.users[n.own] ? sh.users[n.own].uid : 0 })[k])); continue; }
      o.push('  File: ' + p, ' Dimensione: ' + size(n) + '\tBlocchi: 8\t' + (n.t === 'd' ? 'directory' : 'file regolare'), 'Accesso: (' + (n.mode & 0o7777).toString(8).padStart(4, '0') + '/' + modeStr(n) + ')  Uid: (' + (sh.users[n.own] ? sh.users[n.own].uid : 0) + '/' + n.own + ')   Gid: (' + n.grp + ')'); }
    return res(B(joinL(o)), errs);
  },
  find: c => {
    const sh = c.sh, a = c.a; const starts = []; let i = 0;
    while (i < a.length && !/^[-!(]/.test(a[i]) || a[i] === '-' ) { starts.push(a[i]); i++; if (i >= a.length) break; }
    if (!starts.length) starts.push('.');
    let maxd = Infinity, mind = 0; const groups = [[]]; let neg = false, exec = null, err = null;
    const add = fn => { const g = neg ? (n, p, k) => !fn(n, p, k) : fn; neg = false; groups[groups.length - 1].push(g); };
    const need = o => { if (i + 1 >= a.length) { err = "find: manca l'argomento per `" + o + "'"; return null; } return a[++i]; };
    for (; i < a.length && !err; i++) {
      const x = a[i];
      if (x === '!' || x === '-not') { neg = !neg; continue; }
      if (x === '-o' || x === '-or') { groups.push([]); continue; }
      if (x === '-a' || x === '-and' || x === '-print' || x === '(' || x === ')') continue;
      if (x === '-maxdepth') { maxd = +need(x); continue; }
      if (x === '-mindepth') { mind = +need(x); continue; }
      if (x === '-name' || x === '-iname') { const p = need(x); if (p == null) break; const re = sh.globRe(p.replace(/\\/g, '\\\\')); const rei = new RegExp(re.source, 'i'); add((n, p, k) => (x === '-iname' ? rei : re).test(k)); continue; }
      if (x === '-type') { const t = need(x); add(n => t === 'd' ? n.t === 'd' : t === 'f' ? n.t === 'f' : false); continue; }
      if (x === '-size') { const s = need(x); if (s == null) break; const m = s.match(/^([+-]?)(\d+)([ckMGb]?)$/); if (!m) { err = "find: argomento non valido `" + s + "' per `-size'"; break; } const u = { c: 1, k: 1024, M: 1048576, G: 1073741824, b: 512, '': 512 }[m[3]]; const N = +m[2]; add(n => { const v = Math.ceil(size(n) / u); return m[1] === '+' ? v > N : m[1] === '-' ? v < N : v === N; }); continue; }
      if (x === '-user') { const u = need(x); if (u != null && !sh.users[u] && !/^\d+$/.test(u)) { err = "find: '" + u + "' non è il nome di un utente esistente"; break; } add(n => n.own === u || (sh.users[n.own] && String(sh.users[n.own].uid) === u)); continue; }
      if (x === '-group') { const g = need(x); add(n => n.grp === g); continue; }
      if (x === '-perm') { const s = need(x); if (s == null) break; const m = s.match(/^([-/]?)([0-7]{1,4})$/); if (!m) { err = "find: modalità non valida `" + s + "' (usa per esempio -perm -4000)"; break; } const v = parseInt(m[2], 8); add(n => { const p = n.mode & 0o7777; return m[1] === '-' ? (p & v) === v : m[1] === '/' ? (p & v) !== 0 || v === 0 : p === v; }); continue; }
      if (x === '-readable') { add(n => sh.can(n, 4)); continue; }
      if (x === '-writable') { add(n => sh.can(n, 2)); continue; }
      if (x === '-executable') { add(n => sh.can(n, 1)); continue; }
      if (x === '-empty') { add(n => n.t === 'd' ? !Object.keys(n.k).length : !n.data.length); continue; }
      if (x === '-exec') { const cmd = []; i++; while (i < a.length && a[i] !== ';' && a[i] !== '+') cmd.push(a[i++]); if (i >= a.length) { err = "find: manca l'argomento per `-exec' (chiudilo con \\;)"; break; } exec = cmd; continue; }
      err = "find: predicato sconosciuto `" + x + "'"; break;
    }
    if (err) return er(err);
    const match = (n, p, k) => groups.some(g => g.every(fn => fn(n, p, k)));
    const out = [], errs = []; let xo = '';
    const visit = (n, p, k, d) => {
      if (d >= mind && match(n, p, k)) { if (exec) { const r = sh.runArgv(exec.map(t => t.replace(/\{\}/g, p)), null); xo += r.o || ''; if (r.e) errs.push(r.e.replace(/\n$/, '')); } else out.push(p); }
      if (n.t === 'd' && d < maxd) {
        if (!sh.can(n, 4) || !sh.can(n, 1)) { errs.push("find: '" + p + "': Permesso negato"); return; }
        for (const kk of Object.keys(n.k).sort()) visit(n.k[kk], (p === '/' ? '' : p.replace(/\/$/, '')) + '/' + kk, kk, d + 1);
      }
    };
    for (const s of starts) { const r = sh.look(s); if (r.err) { errs.push("find: '" + s + "': " + r.err); continue; } visit(r.n, s, r.parts[r.parts.length - 1] || '/', 0); }
    return { o: xo + B(joinL(out)), e: errs.join('\n'), code: errs.length ? 1 : 0 };
  },
  grep: c => {
    const sh = c.sh, { f, v, r } = opts(c.a, 'eABCm', { color: 'Z', colour: 'Z', 'ignore-case': 'i', 'invert-match': 'v', recursive: 'r', 'line-number': 'n', count: 'c' });
    const files = r.slice(); const pat = v.e ?? files.shift();
    if (pat == null) return er("Uso: grep [OPZIONE]... MODELLI [FILE]...\nProva 'man grep' per maggiori informazioni.", 2);
    let re; try { re = toRe(B(pat), { ext: f.has('E'), fixed: f.has('F'), word: f.has('w'), icase: f.has('i') }); } catch (e) { return er('grep: espressione regolare non valida', 2); }
    const rec = f.has('r') || f.has('R'); if (rec && !files.length) files.push('.');
    const srcs = [], errs = [];
    const addPath = (p) => { const x = sh.look(p); if (x.err) { errs.push('grep: ' + p + ': ' + x.err); return; } if (x.n.t === 'd') { if (!rec) { errs.push('grep: ' + p + ': È una directory'); return; } if (!sh.can(x.n, 4)) { errs.push('grep: ' + p + ': Permesso negato'); return; } for (const k of Object.keys(x.n.k).sort()) addPath((p.endsWith('/') ? p : p + '/') + k); return; } if (!sh.can(x.n, 4)) { errs.push('grep: ' + p + ': Permesso negato'); return; } srcs.push([p, x.n.data]); };
    if (!files.length) { if (c.in == null) return noStdin('grep'); srcs.push(['(standard input)', c.in]); }
    else for (const p of files) { if (p === '-') { if (c.in == null) return noStdin('grep'); srcs.push(['(standard input)', c.in]); } else addPath(p); }
    const multi = srcs.length > 1 || rec, out = []; let any = false;
    for (const [name, data] of srcs) {
      const L = lines(data); let cnt = 0; const pre = multi && !f.has('h') ? name + ':' : '';
      const isBin = data.includes('\x00') && !f.has('a');
      const m = []; L.forEach((l, i) => { const t = re.test(l); if (t !== f.has('v')) { cnt++; m.push([i, l]); } });
      if (cnt) any = true;
      if (f.has('q')) continue;
      if (f.has('c')) { out.push(pre + cnt); continue; }
      if (f.has('l')) { if (cnt) out.push(name); continue; }
      if (isBin) { if (cnt) out.push('grep: ' + name + ': il file binario corrisponde'); continue; }
      const A = +(v.A ?? v.C ?? 0), Bb = +(v.B ?? v.C ?? 0);
      if (A || Bb) { const keep = new Set(); m.forEach(([i]) => { for (let k = Math.max(0, i - Bb); k <= Math.min(L.length - 1, i + A); k++) keep.add(k); }); let prev = -2; [...keep].sort((x, y) => x - y).forEach(k => { if (prev >= 0 && k !== prev + 1) out.push('--'); out.push(pre + (f.has('n') ? (k + 1) + ':' : '') + L[k]); prev = k; }); continue; }
      for (const [i, l] of m) {
        if (f.has('o') && !f.has('v')) { const g = new RegExp(re.source, re.flags + 'g'); for (const mm of l.matchAll(g)) if (mm[0]) out.push(pre + (f.has('n') ? (i + 1) + ':' : '') + mm[0]); }
        else out.push(pre + (f.has('n') ? (i + 1) + ':' : '') + l);
      }
    }
    return { o: joinL(out), e: errs.join('\n'), code: errs.length && !any ? 2 : any ? 0 : 1 };
  },
  head: c => headTail(c, 'head'),
  tail: c => headTail(c, 'tail'),
  wc: c => {
    const { f, r } = opts(c.a); const rows = []; const errs = [];
    const cnt = (name, d) => { const t = U(d); rows.push([(d.match(/\n/g) || []).length, t.split(/\s+/).filter(Boolean).length, d.length, name]); };
    if (!r.length) { if (c.in == null) return noStdin('wc'); cnt('', c.in); } else for (const p of r) { const x = c.sh.readFile(p); if (x.err) errs.push('wc: ' + p + ': ' + x.err); else cnt(p, x.data); }
    if (rows.length > 1) rows.push([rows.reduce((s, x) => s + x[0], 0), rows.reduce((s, x) => s + x[1], 0), rows.reduce((s, x) => s + x[2], 0), 'totale']);
    const sel = f.size ? [f.has('l'), f.has('w'), f.has('c') || f.has('m')] : [1, 1, 1];
    const w = sel.filter(Boolean).length === 1 && rows.length === 1 ? 0 : Math.max(...rows.flatMap(x => x.slice(0, 3).map(v => String(v).length)));
    return res(B(joinL(rows.map(x => [0, 1, 2].filter(i => sel[i]).map(i => String(x[i]).padStart(w)).join(' ') + (x[3] ? ' ' + x[3] : '')))), errs);
  },
  sort: c => {
    const { f, v, r } = opts(c.a, 'kto'); const x = input(c, r, 'sort'); if (x.need) return noStdin('sort');
    let L = lines(x.data); const key = l => { if (!v.k) return l; const k = parseInt(v.k, 10) - 1; const parts = v.t ? l.split(v.t) : l.trim().split(/\s+/); return v.t ? parts.slice(k).join(v.t) : parts.slice(k).join(' '); };
    const cmp = f.has('n') ? (a, b) => (parseFloat(key(a)) || 0) - (parseFloat(key(b)) || 0) || (a < b ? -1 : a > b ? 1 : 0) : (a, b) => { let A = key(a), Bk = key(b); if (f.has('f')) { A = A.toLowerCase(); Bk = Bk.toLowerCase(); } return A < Bk ? -1 : A > Bk ? 1 : 0; };
    L.sort(cmp); if (f.has('r')) L.reverse(); if (f.has('u')) L = L.filter((l, i) => i === 0 || cmp(l, L[i - 1]) !== 0);
    if (v.o) { const e = c.sh.writeFile(v.o, joinL(L)); return e ? er('sort: ' + e) : ok(); }
    return res(joinL(L), x.errs);
  },
  uniq: c => {
    const { f, r } = opts(c.a); const x = input(c, r.slice(0, 1), 'uniq'); if (x.need) return noStdin('uniq');
    const g = []; for (const l of lines(x.data)) { const p = g[g.length - 1]; if (p && (f.has('i') ? p[0].toLowerCase() === l.toLowerCase() : p[0] === l)) p[1]++; else g.push([l, 1]); }
    let k = g; if (f.has('u')) k = g.filter(z => z[1] === 1); if (f.has('d')) k = g.filter(z => z[1] > 1);
    return res(joinL(k.map(z => f.has('c') ? String(z[1]).padStart(7) + ' ' + z[0] : z[0])), x.errs);
  },
  cut: c => {
    const { f, v, r } = opts(c.a, 'dfcb', { delimiter: 'd=', fields: 'f=' }); const x = input(c, r, 'cut'); if (x.need) return noStdin('cut');
    const spec = v.f ?? v.c ?? v.b; if (spec == null) return er('cut: devi specificare una lista di byte, caratteri o campi (es. -f 1 oppure -c 1-5)');
    const rng = []; for (const part of String(spec).split(',')) { const m = part.match(/^(\d*)(-?)(\d*)$/); if (!m || (!m[1] && !m[3])) return er("cut: lista non valida: '" + spec + "'"); const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : Infinity) : a; rng.push([a, b]); }
    const inR = i => rng.some(([a, b]) => i >= a && i <= b);
    const d = v.d ?? '\t'; if (v.f != null && B(d).length !== 1) return er('cut: il delimitatore deve essere un solo carattere');
    const out = lines(x.data).map(l => { if (v.f == null) { const ch = [...U(l)]; return B(ch.filter((_, i) => inR(i + 1)).join('')); } if (!l.includes(B(d))) return f.has('s') ? null : l; return l.split(B(d)).filter((_, i) => inR(i + 1)).join(B(d)); }).filter(l => l != null);
    return res(joinL(out), x.errs);
  },
  tr: c => {
    const { f, r } = opts(c.a); if (!r.length) return er("tr: operando mancante\nProva 'man tr' per maggiori informazioni.");
    if (c.in == null) return er('tr: legge solo dallo standard input: usalo con una pipe, es. cat file | tr ...');
    if (r.length > 2) return er("tr: operando in eccesso '" + r[2] + "'\nSuggerimento: tr legge solo dallo standard input, non da file: usa cat file | tr ...");
    const s1 = trSet(r[0]); let out = '';
    if (f.has('d')) { const S = new Set(s1); for (const ch of c.in) if (!S.has(ch)) out += ch; }
    else { if (r.length < 2 && !f.has('s')) return er("tr: operando mancante dopo '" + r[0] + "'"); const s2 = r[1] != null ? trSet(r[1]) : s1; const M = new Map(); s1.forEach((ch, i) => M.set(ch, s2[Math.min(i, s2.length - 1)])); for (const ch of c.in) out += M.has(ch) ? M.get(ch) : ch; }
    if (f.has('s')) { const S = new Set(r[1] != null && !f.has('d') ? trSet(r[1]) : s1); let o2 = ''; for (const ch of out) if (!(S.has(ch) && o2.endsWith(ch))) o2 += ch; out = o2; }
    return ok(out);
  },
  rev: c => { const x = input(c, c.a, 'rev'); if (x.need) return noStdin('rev'); return res(B(joinL(lines(U(x.data)).map(l => [...l].reverse().join('')))), x.errs); },
  strings: c => {
    const { v, r } = opts(c.a, 'n'); const n = +(v.n || 4); const x = input(c, r, 'strings'); if (x.need) return noStdin('strings');
    const re = new RegExp('[\\x20-\\x7e\\t]{' + n + ',}', 'g'); return res(joinL(x.data.match(re) || []), x.errs);
  },
  base64: c => {
    const { f, v, r } = opts(c.a, 'w', { decode: 'd', wrap: 'w=', 'ignore-garbage': 'i' }); const x = input(c, r, 'base64'); if (x.need) return noStdin('base64');
    if (x.errs.length) return er(x.errs.join('\n'));
    if (f.has('d')) { try { return ok(b64d(f.has('i') ? x.data.replace(/[^A-Za-z0-9+/=]/g, '') : x.data)); } catch (e) { return er('base64: input non valido'); } }
    const w = v.w != null ? +v.w : 76; const e = b64e(x.data); return ok((w ? e.replace(new RegExp('(.{' + w + '})', 'g'), '$1\n').replace(/\n$/, '') : e) + '\n');
  },
  md5sum: c => { const { r } = opts(c.a); const o = [], errs = []; if (!r.length || r.includes('-')) { if (c.in == null) return noStdin('md5sum'); } (r.length ? r : ['-']).forEach(p => { if (p === '-') o.push(md5(c.in) + '  -'); else { const x = c.sh.readFile(p); if (x.err) errs.push('md5sum: ' + p + ': ' + x.err); else o.push(md5(x.data) + '  ' + p); } }); return res(B(joinL(o)), errs); },
  seq: c => {
    const { f, v, r } = opts(c.a, 's'); const n = r.map(Number); if (!r.length || n.some(isNaN)) return er("seq: operando mancante o non valido\nUso: seq [-w] [PRIMO [INCREMENTO]] ULTIMO");
    const [a, s, b] = n.length === 1 ? [1, 1, n[0]] : n.length === 2 ? [n[0], 1, n[1]] : n; if (!s) return er('seq: incremento zero non valido');
    if (Math.abs((b - a) / s) > 200000) return er('seq: troppi numeri per il simulatore (massimo 200000)');
    const o = []; const w = f.has('w') ? Math.max(String(a).length, String(b).length) : 0;
    for (let x = a; s > 0 ? x <= b : x >= b; x += s) o.push(w ? String(x).padStart(w, '0') : String(x));
    return ok(v.s != null ? o.join(v.s) + '\n' : joinL(o));
  },
  sed: c => {
    const { f, v, r } = opts(c.a, 'e'); const script = v.e ?? r.shift(); if (script == null) return er('Uso: sed [OPZIONE]... {script} [file]...');
    let cmds; try { cmds = parseSed(B(script), f.has('E') || f.has('r')); } catch (e) { return er('sed: -e espressione #1: ' + e.message); }
    const x = input(c, r, 'sed'); if (x.need) return noStdin('sed');
    const L = lines(x.data), out = []; const inr = new Map();
    const hit = (a, i, l) => a.n != null ? a.n === i + 1 : a.last ? i === L.length - 1 : a.re.test(l);
    outer: for (let i = 0; i < L.length; i++) {
      let ps = L[i], del = false;
      for (let k = 0; k < cmds.length; k++) {
        const cm = cmds[k]; let sel = true;
        if (cm.a1) { if (cm.a2) { if (inr.get(k)) { sel = true; if (hit(cm.a2, i, ps)) inr.set(k, false); } else if (hit(cm.a1, i, ps)) { sel = true; inr.set(k, !hit(cm.a2, i, ps) || cm.a2.n != null && cm.a2.n > i + 1); } else sel = false; } else sel = hit(cm.a1, i, ps); }
        if (!sel) continue;
        if (cm.c === 's') { cm.re.lastIndex = 0; if (cm.re.test(ps)) { cm.re.lastIndex = 0; ps = ps.replace(cm.re, sedRep(cm.rep)); if (cm.p) out.push(ps); } }
        else if (cm.c === 'p') out.push(ps);
        else if (cm.c === '=') out.push(String(i + 1));
        else if (cm.c === 'd') { del = true; break; }
        else if (cm.c === 'q') { if (!f.has('n')) out.push(ps); break outer; }
      }
      if (!del && !f.has('n')) out.push(ps);
    }
    return res(joinL(out), x.errs);
  },
  diff: c => {
    const { f, r } = opts(c.a); if (r.length < 2) return er("diff: manca un operando dopo '" + (r[0] || 'diff') + "'", 2);
    const rd = p => { if (p === '-') return c.in ?? ''; const x = c.sh.readFile(p); if (x.err) throw new Error('diff: ' + p + ': ' + x.err); return x.data; };
    let A, Bd; try { A = rd(r[0]); Bd = rd(r[1]); } catch (e) { return er(e.message, 2); }
    if (A === Bd) return { code: 0 };
    if (f.has('q')) return { o: B('I file ' + r[0] + ' e ' + r[1] + ' sono diversi\n'), code: 1 };
    const la = lines(U(A)), lb = lines(U(Bd));
    const out = f.has('u') ? ['--- ' + r[0], '+++ ' + r[1], ...diffUnified(la, lb)] : diffNormal(la, lb);
    return { o: B(joinL(out)), code: 1 };
  },
  xxd: c => {
    const { f, r } = opts(c.a, 'cgls'); const x = input(c, r.slice(0, 1), 'xxd'); if (x.need) return noStdin('xxd'); if (x.errs.length) return er(x.errs.join('\n').replace(/^xxd: (.*): (.*)$/, 'xxd: $1: $2'));
    let out;
    if (f.has('r')) out = xxdRev(x.data, f.has('p'));
    else if (f.has('p')) out = [...x.data].map(ch => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('').replace(/(.{60})/g, '$1\n').replace(/\n?$/, '\n');
    else out = xxdDump(x.data);
    if (r[1]) { const e = c.sh.writeFile(r[1], out); return e ? er('xxd: ' + r[1] + ': ' + e) : ok(); }
    return ok(out);
  },
  gzip: c => zipper(c, 'gzip', c.a.some(a => /^-[a-z]*d/.test(a) || a === '--decompress') ? 'd' : 'c'),
  gunzip: c => zipper(c, 'gzip', 'd'),
  zcat: c => zipper({ ...c, a: ['-c', ...c.a] }, 'gzip', 'd'),
  bzip2: c => zipper(c, 'bzip2', c.a.some(a => /^-[a-z]*d/.test(a) || a === '--decompress') ? 'd' : 'c'),
  bunzip2: c => zipper(c, 'bzip2', 'd'),
  bzcat: c => zipper({ ...c, a: ['-c', ...c.a] }, 'bzip2', 'd'),
  tar: c => {
    const sh = c.sh; const a = c.a.slice(); if (!a.length) return er("tar: Devi specificare una delle opzioni '-Acdtrux'\nProva 'man tar'.", 2);
    let fl = ''; const rest = []; let file = null, dirC = null;
    if (!a[0].startsWith('-')) fl += a.shift();
    for (let i = 0; i < a.length; i++) { const x = a[i]; if (x.startsWith('-') && x.length > 1) { const s = x.replace(/^-+/, ''); if (s === 'C' || s === 'directory') { dirC = a[++i]; continue; } fl += s; if (s.endsWith('f')) file = a[++i]; continue; } rest.push(x); }
    if (fl.includes('f') && file == null) file = rest.shift();
    const mode = ['c', 'x', 't'].find(m => fl.includes(m)); if (!mode) return er("tar: Devi specificare una delle opzioni '-Acdtrux'", 2);
    const verbose = fl.includes('v');
    if (mode === 'c') {
      if (!file) return er('tar: usa -f NOMEFILE per indicare l\'archivio da creare', 2);
      const ents = []; const errs = [];
      const add = (p, name) => { const x = sh.look(p); if (x.err) { errs.push('tar: ' + p + ': ' + x.err); return; } if (x.n.t === 'd') { ents.push({ name, dir: true }); for (const k of Object.keys(x.n.k).sort()) add(p + '/' + k, name + '/' + k); } else { if (!sh.can(x.n, 4)) { errs.push('tar: ' + p + ': Permesso negato'); return; } ents.push({ name, data: x.n.data, mode: x.n.mode & 0o777 }); } };
      for (const p of rest) add(p, p.replace(/^\/+/, ''));
      let data = tarPack(ents); if (fl.includes('z')) data = gzPack(data); if (fl.includes('j')) data = bzPack(data);
      const e = sh.writeFile(file, data); if (e) errs.push('tar: ' + file + ': ' + e);
      return res(verbose ? B(joinL(ents.map(e => e.name + (e.dir ? '/' : '')))) : '', errs);
    }
    let data;
    if (!file || file === '-') { if (c.in == null) return er('tar: Rifiuto di leggere un archivio dal terminale: usa -f NOMEFILE', 2); data = c.in; }
    else { const x = sh.readFile(file); if (x.err) return er('tar: ' + file + ': Impossibile aprire: ' + x.err + '\ntar: Errore non recuperabile: uscita immediata', 2); data = x.data; }
    if (data.startsWith('\x1f\x8b')) data = gzUnpack(data).data; else if (data.startsWith('BZh')) data = bzUnpack(data);
    const ents = tarUnpack(data); if (!ents) return er('tar: Questo non sembra un archivio tar\ntar: Uscita per errori nei passaggi precedenti', 2);
    if (mode === 't') return ok(B(joinL(ents.map(e => verbose ? (e.dir ? 'drwxr-xr-x' : '-rw-r--r--') + ' davide/davide ' + String(e.data.length).padStart(8) + ' 2025-12-04 09:30 ' + e.name : e.name + (e.dir ? '/' : '')))));
    const base = dirC || '.'; const errs = [];
    for (const e of ents) {
      const p = base.replace(/\/$/, '') + '/' + e.name;
      if (e.dir) { mkdirP(sh, p); continue; }
      const parent = p.slice(0, p.lastIndexOf('/')); if (parent && parent !== base) mkdirP(sh, parent);
      const err = sh.writeFile(p, e.data); if (err) { errs.push('tar: ' + e.name + ': Impossibile aprire: ' + err); continue; }
      const nn = sh.look(p).n; if (nn) nn.mode = e.mode & 0o777;
    }
    return res(verbose ? B(joinL(ents.map(e => e.name + (e.dir ? '/' : '')))) : '', errs);
  },
  mkdir: c => { const { f, r } = opts(c.a); if (!r.length) return er('mkdir: operando mancante'); const errs = []; for (const p of r) { if (f.has('p')) { const e = mkdirP(c.sh, p); if (e) errs.push("mkdir: impossibile creare la directory '" + p + "': " + e); continue; } const x = c.sh.parentOf(p); if (x.err) { errs.push("mkdir: impossibile creare la directory '" + p + "': " + x.err); continue; } if (x.n) { errs.push("mkdir: impossibile creare la directory '" + p + "': File già esistente"); continue; } if (!c.sh.can(x.dir, 2)) { errs.push("mkdir: impossibile creare la directory '" + p + "': Permesso negato"); continue; } x.dir.k[x.name] = newDir(c.sh); } return res('', errs); },
  rmdir: c => { const errs = []; for (const p of c.a) { const x = c.sh.parentOf(p); if (x.err || !x.n) { errs.push("rmdir: '" + p + "': " + (x.err || 'File o directory non esistente')); continue; } if (x.n.t !== 'd') { errs.push("rmdir: '" + p + "': Non è una directory"); continue; } if (Object.keys(x.n.k).length) { errs.push("rmdir: '" + p + "': Directory non vuota"); continue; } if (!c.sh.can(x.dir, 2)) { errs.push("rmdir: '" + p + "': Permesso negato"); continue; } delete x.dir.k[x.name]; } return res('', errs); },
  touch: c => { const errs = []; for (const p of c.a.filter(x => !x.startsWith('-'))) { const x = c.sh.look(p); if (x.n) continue; const e = c.sh.writeFile(p, ''); if (e) errs.push("touch: impossibile fare touch di '" + p + "': " + e); } return res('', errs); },
  mktemp: c => { const { f, r } = opts(c.a); const sh = c.sh; const name = (r[0] || 'tmp.XXXXXXXXXX').replace(/X+$/, m => Array.from({ length: m.length }, (_, i) => 'abcdefghkmnpqrstuvwxyz23456789'[(sh.clock * 7 + i * 13 + sh.hist.length * 31) % 30]).join('')); const p = name.startsWith('/') ? name : '/tmp/' + name; const x = sh.parentOf(p); if (x.err) return er('mktemp: ' + x.err); if (f.has('d')) { x.dir.k[x.name] = newDir(sh, 0o700); } else { const e = sh.writeFile(p, ''); if (e) return er('mktemp: ' + e); sh.look(p).n.mode = 0o600; } return ok(p + '\n'); },
  rm: c => {
    const sh = c.sh, { f, r } = opts(c.a, '', { recursive: 'r', force: 'f' }); if (!r.length) return f.has('f') ? ok() : er('rm: operando mancante');
    const errs = [];
    for (const p of r) { const x = sh.parentOf(p); if (x.err || !x.n) { if (!f.has('f')) errs.push("rm: impossibile rimuovere '" + p + "': " + (x.err || 'File o directory non esistente')); continue; }
      if (x.n.t === 'd' && !(f.has('r') || f.has('R'))) { errs.push("rm: impossibile rimuovere '" + p + "': È una directory"); continue; }
      if (!sh.can(x.dir, 2) || !sh.can(x.dir, 1)) { errs.push("rm: impossibile rimuovere '" + p + "': Permesso negato"); continue; }
      if ((x.dir.mode & 0o1000) && sh.eu !== 'root' && sh.eu !== x.n.own && sh.eu !== x.dir.own) { errs.push("rm: impossibile rimuovere '" + p + "': Operazione non permessa"); continue; }
      delete x.dir.k[x.name]; }
    return res('', errs);
  },
  cp: c => {
    const sh = c.sh, { f, r } = opts(c.a); if (r.length < 2) return er("cp: manca l'operando file di destinazione");
    const dst = r.pop(); const dx = sh.look(dst); const errs = [];
    if (r.length > 1 && !(dx.n && dx.n.t === 'd')) return er("cp: la destinazione '" + dst + "' non è una directory");
    for (const s of r) {
      const sx = sh.look(s); if (sx.err) { errs.push("cp: impossibile eseguire stat di '" + s + "': " + sx.err); continue; }
      if (sx.n.t === 'd' && !(f.has('r') || f.has('R') || f.has('a'))) { errs.push("cp: -r non specificato; la directory '" + s + "' viene omessa"); continue; }
      const target = dx.n && dx.n.t === 'd' ? dst.replace(/\/$/, '') + '/' + sx.parts[sx.parts.length - 1] : dst;
      const e = copyNode(sh, sx.n, target); if (e) errs.push("cp: impossibile creare il file normale '" + target + "': " + e);
    }
    return res('', errs);
  },
  mv: c => {
    const sh = c.sh, { r } = opts(c.a); if (r.length < 2) return er("mv: manca l'operando file di destinazione");
    const dst = r.pop(); const dx = sh.look(dst); const errs = [];
    for (const s of r) {
      const sx = sh.parentOf(s); if (sx.err || !sx.n) { errs.push("mv: impossibile eseguire stat di '" + s + "': " + (sx.err || 'File o directory non esistente')); continue; }
      if (!sh.can(sx.dir, 2)) { errs.push("mv: impossibile spostare '" + s + "': Permesso negato"); continue; }
      if ((sx.dir.mode & 0o1000) && sh.eu !== 'root' && sh.eu !== sx.n.own) { errs.push("mv: impossibile spostare '" + s + "': Operazione non permessa"); continue; }
      const target = dx.n && dx.n.t === 'd' ? dst.replace(/\/$/, '') + '/' + sx.name : dst;
      const tx = sh.parentOf(target); if (tx.err) { errs.push("mv: impossibile spostare '" + s + "' in '" + target + "': " + tx.err); continue; }
      if (!sh.can(tx.dir, 2)) { errs.push("mv: impossibile spostare '" + s + "' in '" + target + "': Permesso negato"); continue; }
      delete sx.dir.k[sx.name]; tx.dir.k[tx.name] = sx.n;
    }
    return res('', errs);
  },
  chmod: c => {
    const sh = c.sh, { f, r } = opts(c.a.map(x => /^-[rwxXst]+$/.test(x) ? '\x00' + x : x)); const R = f.has('R');
    const args = r.map(x => x.replace(/^\x00/, '')); if (args.length < 2) return er("chmod: operando mancante\nEsempi: chmod u+x file · chmod 644 file");
    const spec = args.shift(); const errs = [];
    const apply = (n, p) => {
      if (sh.eu !== 'root' && sh.eu !== n.own) { errs.push("chmod: modifica dei permessi di '" + p + "': Operazione non permessa"); return; }
      if (/^[0-7]{1,4}$/.test(spec)) { n.mode = parseInt(spec, 8); return; }
      for (const part of spec.split(',')) {
        const m = part.match(/^([ugoa]*)([-+=])([rwxXst]*)$/); if (!m) { errs.push("chmod: modalità non valida: '" + spec + "'"); return; }
        const who = m[1] || 'a'; let bits = 0;
        for (const w of who.replace('a', 'ugo')) { const sft = { u: 6, g: 3, o: 0 }[w]; for (const p2 of m[3]) { if (p2 === 'r') bits |= 4 << sft; if (p2 === 'w') bits |= 2 << sft; if (p2 === 'x' || (p2 === 'X' && (n.t === 'd' || n.mode & 0o111))) bits |= 1 << sft; if (p2 === 's') bits |= w === 'u' ? 0o4000 : w === 'g' ? 0o2000 : 0; if (p2 === 't') bits |= 0o1000; } }
        if (!m[1] && m[2] !== '=') bits &= ~0o002 | (m[3].includes('w') ? 0 : 0);
        if (m[2] === '+') n.mode |= bits; else if (m[2] === '-') n.mode &= ~bits; else { let mask = 0; for (const w of who.replace('a', 'ugo')) mask |= 7 << { u: 6, g: 3, o: 0 }[w]; n.mode = (n.mode & ~mask) | bits; }
      }
    };
    const walk = (n, p) => { apply(n, p); if (R && n.t === 'd') for (const k of Object.keys(n.k)) walk(n.k[k], p + '/' + k); };
    for (const p of args) { const x = sh.look(p); if (x.err) { errs.push("chmod: impossibile accedere a '" + p + "': " + x.err); continue; } walk(x.n, p); }
    return res('', errs);
  },
  chown: c => c.sh.eu === 'root' ? ok() : er("chown: modifica del proprietario di '" + (c.a[c.a.length - 1] || '') + "': Operazione non permessa"),
  chgrp: c => c.sh.eu === 'root' ? ok() : er("chgrp: modifica del gruppo di '" + (c.a[c.a.length - 1] || '') + "': Operazione non permessa"),
  ln: () => er('ln: i collegamenti non sono disponibili nel simulatore'),

  id: c => {
    const sh = c.sh, { f, r } = opts(c.a); const name = r[0] || sh.s.user; const u = sh.users[name]; if (!u) return er("id: '" + name + "': utente inesistente");
    const eu = !r[0] && sh.s.eu ? sh.users[sh.s.eu] : null;
    if (f.has('u')) return ok((f.has('n') ? (eu || u).name : (eu || u).uid) + '\n');
    if (f.has('g')) return ok((f.has('n') ? u.group : u.gid) + '\n');
    const gs = [...new Set([u.group, ...u.groups])].map(g => { const o = Object.values(sh.users).find(x => x.group === g); return (o ? o.gid : 1000) + '(' + g + ')'; });
    if (f.has('G')) return ok(gs.map(g => g.split('(')[0]).join(' ') + '\n');
    return ok('uid=' + u.uid + '(' + u.name + ') gid=' + u.gid + '(' + u.group + ')' + (eu ? ' euid=' + eu.uid + '(' + eu.name + ')' : '') + ' gruppi=' + gs.join(',') + '\n');
  },
  groups: c => { const u = c.sh.users[c.a[0] || c.sh.eu]; return u ? ok([...new Set([u.group, ...u.groups])].join(' ') + '\n') : er('groups: utente inesistente'); },
  who: c => ok(c.sh.s.user + '  pts/0        2026-12-04 10:12 (10.0.2.2)\n'),
  ps: c => {
    const sh = c.sh; const a = c.a.join(' ');
    const me = sh.s.user; const P = [...sh.procs, [me, 4242, '-bash'], [me, 4300 + sh.hist.length, 'ps ' + a]];
    if (/aux|-ef|-e|ax/.test(a)) {
      if (/-ef/.test(a)) return ok(B(joinL(['UID          PID    PPID  C STIME TTY          TIME CMD', ...P.map(([u, p, cmd]) => u.slice(0, 8).padEnd(8) + String(p).padStart(9) + '       1  0 10:01 ' + (u === me ? 'pts/0   ' : '?       ') + ' 00:00:00 ' + cmd)])));
      return ok(B(joinL(['USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND', ...P.map(([u, p, cmd]) => u.slice(0, 10).padEnd(10) + String(p).padStart(7) + '  0.0  0.1  12345  4321 ' + (u === me ? 'pts/0   ' : '?       ') + ' Ss   10:01   0:00 ' + cmd)])));
    }
    if (/-u/.test(a)) { const u = c.a[c.a.indexOf('-u') + 1]; return ok(B(joinL(['    PID TTY          TIME CMD', ...P.filter(x => x[0] === u).map(([, p, cmd]) => String(p).padStart(7) + ' ?        00:00:00 ' + cmd.split(' ')[0].split('/').pop())]))); }
    return ok('    PID TTY          TIME CMD\n   4242 pts/0    00:00:00 bash\n   ' + (4300 + sh.hist.length) + ' pts/0    00:00:00 ps\n');
  },
  crontab: c => c.a.includes('-l') ? er('nessun crontab per ' + c.sh.eu + '\n(i job di sistema sono in /etc/cron.d)') : er('crontab: modifica non disponibile nel simulatore: guarda i file in /etc/cron.d'),

  su: c => {
    const sh = c.sh; const a = c.a.filter(x => x !== '-' && x !== '-l' && x !== '--login'); const dash = c.a.length !== a.length;
    const target = a[0] || 'root'; const u = sh.users[target];
    if (!u) return er("su: l'utente " + target + ' non esiste o la voce passwd utente non contiene tutti i campi richiesti');
    if (!c.interactive) return er('su: deve essere eseguito da un terminale');
    const p = { prompt: 'Password: ', secret: true, on(line) {
      if (u.pass == null || line !== u.pass) { sh.print('su: Autenticazione non riuscita', 'er'); return; }
      sh.stack.push(sh.s); sh.s = userSession(sh, target, dash); sh.s.kind = 'su';
      if (target === sh.target) sh.solved = true;
    }, cancel() { sh.print('^C', 'c'); } };
    return { pending: p };
  },
  ssh: c => {
    const sh = c.sh; const { v, r } = opts(c.a, 'ipolF'); if (!r.length) return er('uso: ssh [-i file_identità] [-p porta] utente@host [comando]', 255);
    let dest = r.shift(), user = v.l || sh.s.user, host = dest; if (dest.includes('@')) [user, host] = dest.split('@');
    if (!LOCAL.includes(host)) return er('ssh: impossibile risolvere il nome host ' + host + ': Nome o servizio sconosciuto\n(nel simulatore esiste solo localhost)', 255);
    if (v.p && !['22', '2220'].includes(v.p)) return er('ssh: connessione all\'host ' + host + ' porta ' + v.p + ': Connessione rifiutata', 255);
    const u = sh.users[user];
    const enter = () => {
      if (r.length) { const s = sh.login(user); const x = sh.as(s, () => sh.runLine(r.join(' '), { capture: true })); return { o: x.out }; }
      sh.stack.push(sh.s); sh.s = sh.login(user); sh.s.kind = 'ssh';
      sh.print('Benvenuto in Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-49-generic x86_64)\n\n' + U(sh.node(['etc', 'motd']).data) + '\nAccesso come ' + user + '. Scrivi exit per tornare indietro.', 'c');
      return ok();
    };
    if (v.i) {
      const k = sh.readFile(v.i);
      if (k.err) sh.print('Warning: Identity file ' + v.i + ' not accessible: ' + k.err + '.', 'er');
      else if (k.n.own === sh.eu && (k.n.mode & 0o077)) sh.print("@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nI permessi 0" + (k.n.mode & 0o777).toString(8) + " di '" + v.i + "' sono troppo larghi: la chiave viene ignorata.\n(rendila leggibile solo da te: chmod 600 " + v.i + ')', 'er');
      else if (u && u.key && U(k.data).trim() === u.key.trim()) { const x = enter(); return x; }
      else if (!U(k.data).startsWith('-----BEGIN')) sh.print('Load key "' + v.i + '": invalid format', 'er');
    }
    if (!u) { /* chiede comunque la password, come un server vero */ }
    if (!c.interactive && !r.length) return er('Pseudo-terminal will not be allocated because stdin is not a terminal.', 255);
    let tries = 0;
    const p = { prompt: user + '@localhost\'s password: ', secret: true, on(line) {
      if (u && u.pass != null && line === u.pass) { if (user === sh.target && !r.length) sh.solved = true; const x = enter(); if (x.o) sh.print(U(x.o)); return; }
      if (++tries >= 3) { sh.print(user + '@localhost: Permission denied (publickey,password).', 'er'); return; }
      sh.print('Permission denied, please try again.', 'er'); sh.pending = p;
    }, cancel() { sh.print('^C', 'c'); } };
    return { pending: p };
  },
  exit: c => {
    const sh = c.sh; if (sh.s.script) return { exit: true, code: +(c.a[0] || 0) };
    if (!sh.stack.length) return er('Questa è la tua sessione di partenza: per uscire dalla missione usa ‹ Indietro in alto.');
    const k = sh.s.kind; sh.s = sh.stack.pop(); return ok(k === 'ssh' ? 'logout\nConnection to localhost closed.\n' : 'exit\n');
  },
  sudo: c => {
    const sh = c.sh; const a = c.a.slice(); let runas = 'root';
    if (a[0] === '-l') { const rules = sh.sudoers.filter(x => x.user === sh.eu); if (!rules.length) return er('Spiacente, l\'utente ' + sh.eu + ' non può eseguire sudo su lab.'); return ok(B("L'utente " + sh.eu + ' può eseguire i seguenti comandi su lab:\n' + rules.map(x => '    (' + x.runas + ') NOPASSWD: ' + x.cmd).join('\n') + '\n')); }
    while (a[0] && a[0].startsWith('-')) { const o = a.shift(); if (o === '-u') runas = a.shift(); else if (o.startsWith('-u')) runas = o.slice(2); }
    if (!a.length) return er('uso: sudo -l | sudo [-u utente] comando');
    let path = a[0]; if (!path.includes('/')) { const d = (sh.s.vars.PATH || '').split(':').find(d => sh.node(sh.abs(d + '/' + path))); path = d ? d + '/' + path : '/usr/bin/' + path; } else path = sh.pstr(sh.abs(path));
    const rule = sh.sudoers.find(x => x.user === sh.eu && x.runas === runas && (x.cmd === path || x.cmd === 'ALL'));
    if (!rule) { if (!sh.sudoers.some(x => x.user === sh.eu)) return er(sh.eu + ' non è nel file sudoers. L\'evento verrà segnalato.'); return er("Spiacente, all'utente " + sh.eu + " non è consentito eseguire '" + [path, ...a.slice(1)].join(' ') + "' come " + runas + ' su lab.'); }
    const s = { ...sh.login(runas), cwd: sh.s.cwd.slice() };
    return sh.as(s, () => sh.runCmd({ argv: [path, ...a.slice(1)], redir: [], assign: [] }, c.in, { tty: c.tty }));
  },

  nc: c => {
    const sh = c.sh; const { f, v, r } = opts(c.a, 'qwps'); if (f.has('l')) return er('nc: la modalità in ascolto (-l) non è disponibile nel simulatore.');
    if (r.length < 2) return er('uso: nc [-v] host porta   (es.: echo ciao | nc localhost 30000)');
    const [host, port] = r; if (!LOCAL.includes(host)) return er('nc: getaddrinfo per l\'host "' + host + '" porta ' + port + ': Nome o servizio sconosciuto');
    const S = services(sh);
    if (f.has('z')) { const [a, b] = port.split('-').map(Number); const o = []; for (const p of Object.keys(S).map(Number).sort((x, y) => x - y)) if (p >= a && p <= (b || a)) o.push('Connection to ' + host + ' (127.0.0.1) ' + p + ' port [tcp/*] succeeded!'); return { e: o.join('\n'), code: o.length ? 0 : 1 }; }
    const svc = S[+port]; if (!svc) return er('nc: connessione a ' + host + ' (127.0.0.1) porta ' + port + ' (tcp) fallita: Connessione rifiutata');
    if (c.in != null) return ok(talk(sh, svc, c.in, false));
    if (!c.interactive) return ok();
    if (svc.ssl) { sh.print('(connesso. Il server non risponde: aspetta qualcosa che nc non sa fare… ^C per chiudere)', 'c'); return { pending: { prompt: '', on() { sh.print('(nessuna risposta: il server ha chiuso la connessione)', 'c'); }, cancel() { sh.print('^C', 'c'); } } }; }
    return interactiveTalk(c, svc, f.has('v') ? 'Connection to ' + host + ' (127.0.0.1) ' + port + ' port [tcp/*] succeeded!' : '');
  },
  openssl: c => {
    const sh = c.sh; const sub = c.a[0];
    if (!sub) return er('uso: openssl s_client -connect host:porta [-quiet]');
    if (sub === 'version') return ok('OpenSSL 3.0.13 30 Jan 2024 (Library: OpenSSL 3.0.13 30 Jan 2024)\n');
    if (sub === 'base64') return CMDS.base64({ ...c, a: c.a.slice(1) });
    if (sub === 'md5') return CMDS.md5sum({ ...c, a: c.a.slice(1) });
    if (sub !== 's_client') return er("openssl: comando '" + sub + "' non disponibile nel simulatore (prova s_client)");
    const a = c.a.slice(1); let tgt = null, quiet = false;
    for (let i = 0; i < a.length; i++) { if (a[i] === '-connect') tgt = a[++i]; else if (a[i] === '-quiet') quiet = true; else if (a[i] === '-servername' || a[i] === '-port') i++; }
    if (!tgt) return er('s_client: manca -connect host:porta');
    const [host, port] = tgt.split(':'); if (!LOCAL.includes(host)) return er('BIO_lookup_ex: system lib: nome host sconosciuto: ' + host);
    const svc = services(sh)[+port]; if (!svc) return er('4007C5D0E77F0000:error:8000006F:system library:BIO_connect:Connection refused\nconnect:errno=111');
    if (!svc.ssl) return { o: quiet ? '' : 'CONNECTED(00000003)\n', e: '40F7C5D0E77F0000:error:0A00010B:SSL routines:ssl3_get_record:wrong version number\n(la porta ' + port + ' risponde, ma non parla SSL/TLS)', code: 1 };
    if (c.in != null) return ok((quiet ? '' : B(SSL_HEAD + '\n')) + talk(sh, svc, c.in, true) + (quiet ? '' : 'closed\n'));
    if (!c.interactive) return ok();
    return interactiveTalk(c, svc, quiet ? '' : SSL_HEAD);
  },
  nmap: c => {
    const sh = c.sh; const a = c.a; let spec = null, sv = false, open = false; const tg = [];
    for (let i = 0; i < a.length; i++) { const x = a[i]; if (x === '-p') spec = a[++i]; else if (x.startsWith('-p')) spec = x.slice(2); else if (x === '-sV' || x === '-A') sv = true; else if (x === '-sS' || x === '-O') { if (sh.eu !== 'root') return er('You requested a scan type which requires root privileges.\nQUITTING!\n(-sS e -O richiedono root: usa -sT oppure niente)'); } else if (x === '--open') open = true; else if (!x.startsWith('-')) tg.push(x); }
    if (!tg.length) return er('Nmap 7.94SVN: nessun bersaglio. Esempio: nmap -p 1-1000 localhost');
    if (!LOCAL.includes(tg[0])) return ok(B('Starting Nmap 7.94SVN ( https://nmap.org ) at 2026-12-04 10:12 CET\nFailed to resolve "' + tg[0] + '".\nWARNING: No targets were specified, so 0 hosts scanned.\n(nel simulatore esiste solo localhost)\n'));
    let ports;
    if (spec == null) ports = NMAP_TOP; else if (spec === '-') { ports = null; } else { ports = []; for (const part of spec.split(',')) { const [x, y] = part.split('-'); const A = +x || 1, Bp = y === '' ? 65535 : +(y ?? x); if (isNaN(A) || isNaN(Bp)) return er('Errore: specifica di porte non valida: ' + spec); for (let p = A; p <= Bp && ports.length < 70000; p++) ports.push(p); } }
    const S = services(sh); const inScope = p => ports ? ports.includes(p) : true;
    const openP = Object.keys(S).map(Number).filter(inScope).sort((x, y) => x - y);
    const total = ports ? ports.length : 65535;
    const rows = openP.map(p => { const s = S[p]; const name = s.ssl ? 'ssl/' + (s.name || 'unknown') : (s.name || KNOWN[p] || 'unknown'); return [p + '/tcp', 'open', name, sv ? (s.version || '') : '']; });
    const w = [Math.max(8, ...rows.map(r => r[0].length)), 5, Math.max(7, ...rows.map(r => r[2].length))];
    const out = ['Starting Nmap 7.94SVN ( https://nmap.org ) at 2026-12-04 10:12 CET', 'Nmap scan report for localhost (127.0.0.1)', 'Host is up (0.00011s latency).'];
    if (total - openP.length > 0) out.push('Not shown: ' + (total - openP.length) + ' closed tcp ports (conn-refused)');
    if (rows.length) { out.push('PORT'.padEnd(w[0]) + ' STATE SERVICE'.padEnd(w[2] + 7) + (sv ? ' VERSION' : '')); for (const r of rows) out.push(r[0].padEnd(w[0]) + ' ' + r[1].padEnd(w[1]) + ' ' + r[2].padEnd(w[2]) + (sv && r[3] ? ' ' + r[3] : '')); }
    if (sv) out.push('', 'Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .');
    out.push('Nmap done: 1 IP address (1 host up) scanned in ' + (0.1 + total / 60000 * (sv ? 40 : 2)).toFixed(2) + ' seconds');
    return ok(B(joinL(out)));
  },
  ss: c => { const S = services(c.sh); const rows = Object.keys(S).map(Number).sort((a, b) => a - b).map(p => 'LISTEN 0      4096   ' + ((p === 22 ? '0.0.0.0:' : '127.0.0.1:') + p).padEnd(20) + ' 0.0.0.0:*'); return ok(joinL(['State  Recv-Q Send-Q Local Address:Port    Peer Address:Port', ...rows])); },
  netstat: c => { const S = services(c.sh); return ok(joinL(['Connessioni Internet attive (solo server)', 'Proto Recv-Q Send-Q Indirizzo locale        Indirizzo remoto       Stato', ...Object.keys(S).map(Number).sort((a, b) => a - b).map(p => 'tcp        0      0 ' + ((p === 22 ? '0.0.0.0:' : '127.0.0.1:') + p).padEnd(23) + ' 0.0.0.0:*               LISTEN')])); },

  git: c => git(c),
  bash: c => {
    const sh = c.sh; if (c.a[0] === '-c') { const r = sh.runLine(c.a.slice(1).join(' '), { capture: true }); return { o: r.out, code: r.code }; }
    if (!c.a.length) return er('Sei già dentro bash. (Per uscire da un altro utente usa exit.)');
    const x = sh.readFile(c.a[0]); if (x.err) return er('bash: ' + c.a[0] + ': ' + x.err, 127);
    return sh.runScript(U(x.data), c.a, c.in);
  },
  python3: () => er('python3: in questo server non è installato. Python lo trovi nel percorso Python dell\'app.', 127),
};
CMDS.sh = CMDS.bash; CMDS.logout = CMDS.exit; CMDS.vi = CMDS.vim = CMDS.nano; CMDS.python = CMDS.python3; CMDS.ncat = CMDS.nc;
for (const k of ['cd', 'exit', 'logout', 'export', 'unset', 'history', 'alias', 'type', 'll']) CMDS[k].shellOnly = true;

function newDir(sh, mode = 0o775) { const u = sh.users[sh.eu]; return { t: 'd', k: Object.create(null), own: sh.eu, grp: u ? u.group : sh.eu, mode }; }
function mkdirP(sh, p) {
  const parts = sh.abs(p); let n = sh.root;
  for (const x of parts) { if (!(x in n.k)) { if (!sh.can(n, 2) || !sh.can(n, 1)) return 'Permesso negato'; n.k[x] = newDir(sh); } n = n.k[x]; if (n.t !== 'd') return 'Non è una directory'; if (!sh.can(n, 1)) return 'Permesso negato'; }
  return null;
}
function copyNode(sh, n, target) {
  if (n.t === 'd') { const e = mkdirP(sh, target); if (e) return e; for (const k of Object.keys(n.k)) { const e2 = copyNode(sh, n.k[k], target + '/' + k); if (e2) return e2; } return null; }
  if (!sh.can(n, 4)) return 'Permesso negato';
  const e = sh.writeFile(target, n.data); if (e) return e; const t = sh.look(target).n; t.mode = n.mode & 0o777; return null;
}
function headTail(c, cmd) {
  let n = 10, bytes = null, from = false; const files = [];
  for (let i = 0; i < c.a.length; i++) { const x = c.a[i]; if (x === '-n' || x === '--lines') { const v = c.a[++i] || ''; from = v.startsWith('+'); n = parseInt(v, 10); } else if (/^-n[+-]?\d+$/.test(x)) { from = x[2] === '+'; n = parseInt(x.slice(2), 10); } else if (x === '-c') bytes = parseInt(c.a[++i], 10); else if (/^-\d+$/.test(x)) n = parseInt(x.slice(1), 10); else files.push(x); }
  if (isNaN(n) || (bytes !== null && isNaN(bytes))) return er(cmd + ': numero di righe non valido');
  const errs = [], out = []; const one = (name, d) => {
    if (files.length > 1) out.push((out.length ? '\n' : '') + '==> ' + name + ' <==\n');
    if (bytes !== null) { out.push(cmd === 'head' ? d.slice(0, bytes) : d.slice(-bytes)); return; }
    const L = lines(d); n = Math.abs(n);
    out.push(joinL(cmd === 'head' ? L.slice(0, n) : from ? L.slice(Math.max(0, n - 1)) : L.slice(Math.max(0, L.length - n))));
  };
  if (!files.length) { if (c.in == null) return noStdin(cmd); one('', c.in); }
  else for (const p of files) { const x = c.sh.readFile(p); if (x.err) errs.push(cmd + ": impossibile aprire '" + p + "' per la lettura: " + x.err); else one(p, x.data); }
  return res(out.join(''), errs);
}
function zipper(c, kind, mode) {
  const sh = c.sh, { f, r } = opts(c.a, 'S'); const toOut = f.has('c'); const keep = f.has('k') || toOut;
  const ext = kind === 'gzip' ? '.gz' : '.bz2';
  const pack = (d, name) => kind === 'gzip' ? gzPack(d, name) : bzPack(d);
  const unpack = d => { if (kind === 'gzip') { const g = gzUnpack(d); return g ? g.data : null; } return bzUnpack(d); };
  const bad = kind === 'gzip' ? 'non in formato gzip' : 'il file non è un file compresso con bzip2';
  if (!r.length || r[0] === '-') {
    if (c.in == null) return er(kind + ': i dati compressi non verranno ' + (mode === 'd' ? 'letti dal' : 'scritti sul') + ' terminale. Indica un file oppure usa una pipe.');
    if (mode === 'c') return ok(pack(c.in, ''));
    const d = unpack(c.in); return d == null ? er(kind + ': stdin: ' + bad) : ok(d);
  }
  let out = ''; const errs = [];
  for (const p of r) {
    const x = sh.readFile(p); if (x.err) { errs.push(kind + ': ' + p + ': ' + x.err); continue; }
    if (mode === 'c') { const data = pack(x.data, p.split('/').pop()); if (toOut) { out += data; continue; } const e = sh.writeFile(p + ext, data); if (e) { errs.push(kind + ': ' + p + ext + ': ' + e); continue; } if (!keep) CMDS.rm({ sh, a: ['-f', p] }); continue; }
    const d = unpack(x.data);
    if (d == null) { errs.push(kind + ': ' + p + ': ' + bad); continue; }
    if (toOut) { out += d; continue; }
    let target;
    if (kind === 'gzip') { const m = p.match(/^(.*)(\.gz|\.z|-gz|\.tgz)$/i); if (!m) { errs.push(kind + ': ' + p + ': suffisso sconosciuto -- ignorato\n(rinomina il file in .gz, per esempio: mv ' + p + ' ' + p + '.gz)'); continue; } target = m[1] + (m[2] === '.tgz' ? '.tar' : ''); }
    else { const m = p.match(/^(.*)(\.bz2|\.bz)$/); if (m) target = m[1]; else { target = p + '.out'; errs.push('bunzip2: Non riesco a indovinare il nome originale di ' + p + ' -- uso ' + target); } }
    if (sh.look(target).n && !f.has('f')) { errs.push(kind + ': ' + target + ' esiste già: usa -f per sovrascriverlo'); continue; }
    const e = sh.writeFile(target, d); if (e) { errs.push(kind + ': ' + target + ': ' + e); continue; }
    if (!keep) CMDS.rm({ sh, a: ['-f', p] });
  }
  return { o: out, e: errs.join('\n'), code: errs.filter(e => !e.startsWith('bunzip2: Non riesco')).length ? 1 : 0 };
}

// --- manuale minimo: [uso, descrizione, esempi separati da " | "] ---
export const HELP = {
  ls: ['ls [-a] [-l] [-h] [-R] [percorso...]', 'elenca il contenuto di una cartella. -a mostra anche i file nascosti (che iniziano con il punto), -l il formato lungo con permessi, proprietario e dimensione, -R entra nelle sottocartelle', 'ls | ls -la | ls -l /etc'],
  cd: ['cd [cartella]', 'cambia la cartella corrente. Senza argomenti torna nella home, "cd .." sale di un livello, "cd -" torna alla precedente', 'cd cantiere | cd .. | cd /tmp'],
  pwd: ['pwd', 'stampa il percorso completo della cartella in cui ti trovi', 'pwd'],
  cat: ['cat [-n] [-A] [file...]', 'stampa il contenuto dei file, uno dopo l\'altro. "-" o nessun file vuol dire standard input', 'cat readme | cat ./- | cat -n file'],
  file: ['file file...', 'indovina il tipo di un file guardando il contenuto (testo, dati, compresso, eseguibile...)', 'file ./* | file archivio.bin'],
  find: ['find [percorso...] [test...]', 'cerca file e cartelle. Test: -name MODELLO, -iname, -type f|d, -size N[c|k|M] (c = byte, +N più di, -N meno di), -user U, -group G, -perm -4000, -readable, -executable, ! per negare, -exec cmd {} \\;', 'find . -name "*.bak" | find / -user livello8 -size 13c 2>/dev/null | find . -type f -size 1033c ! -executable'],
  tree: ['tree [-a] [cartella]', 'mostra l\'albero di cartelle e file', 'tree progetti'],
  grep: ['grep [-i] [-v] [-n] [-c] [-r] [-o] [-E] [-w] MODELLO [file...]', 'stampa le righe che contengono il modello (espressione regolare). -i ignora maiuscole, -v inverte, -n numeri di riga, -c conta, -r cerca nelle cartelle, -o solo la parte trovata, -E regex estese, -a tratta i binari come testo', 'grep collaudo data.txt | env | grep -i chiave | grep -rn password /etc'],
  head: ['head [-n N] [file]', 'mostra le prime N righe (10 di default)', 'head -n 3 file | head -n 1847 registro.log | tail -n 1'],
  tail: ['tail [-n N] [-n +N] [file]', 'mostra le ultime N righe; con +N parte dalla riga N', 'tail -n 5 file'],
  wc: ['wc [-l] [-w] [-c] [file]', 'conta righe, parole e byte', 'wc -l data.txt'],
  sort: ['sort [-r] [-n] [-u] [-k N] [-t SEP] [file]', 'ordina le righe. -r al contrario, -n numerico, -u toglie i doppioni', 'sort data.txt | sort -n numeri.txt'],
  uniq: ['uniq [-c] [-u] [-d] [file]', 'toglie le righe ripetute CONSECUTIVE (per questo si usa dopo sort). -u solo righe uniche, -d solo ripetute, -c conta', 'sort data.txt | uniq -u | sort data.txt | uniq -c'],
  cut: ['cut -d SEP -f CAMPI | cut -c CARATTERI', 'taglia colonne. -d sceglie il separatore, -f i campi (1, 1-3, 2,5)', "cut -d: -f1,7 /etc/passwd | echo a b | cut -d ' ' -f 2"],
  tr: ['tr [-d] [-s] INSIEME1 [INSIEME2]', 'sostituisce o cancella caratteri dallo standard input. Gli insiemi accettano intervalli come a-z', "cat file | tr 'A-Za-z' 'N-ZA-Mn-za-m' | echo ciao | tr a-z A-Z"],
  rev: ['rev [file]', 'inverte i caratteri di ogni riga', 'echo ciao | rev'],
  sed: ['sed [-n] [-E] SCRIPT [file]', 'modifica il testo riga per riga. s/vecchio/nuovo/g sostituisce, Np stampa la riga N (con -n), /re/d cancella', "sed -n 1847p registro.log | sed 's/^/prefisso /'"],
  strings: ['strings [-n N] file', 'estrae dai file binari le sequenze di caratteri leggibili (almeno 4)', 'strings data.bin | grep ==='],
  diff: ['diff [-u] file1 file2', 'mostra le righe diverse tra due file. "<" = solo nel primo, ">" = solo nel secondo', 'diff vecchio.txt nuovo.txt'],
  echo: ['echo [-n] [-e] testo...', 'stampa il testo. Utile per creare file (echo ciao > file) o mandare dati in una pipe', 'echo $HOME | echo ciao | nc localhost 30000'],
  printf: ['printf FORMATO [argomenti]', 'stampa con formato (%s, %d, \\n)', "printf '%s\\n' uno due"],
  seq: ['seq [-w] [PRIMO [PASSO]] ULTIMO', 'stampa una sequenza di numeri. -w li allinea con gli zeri davanti', 'seq 5 | seq -w 0 9999'],
  base64: ['base64 [-d] [file]', 'codifica in base64 o decodifica con -d. Base64 NON è cifratura', 'base64 -d data.txt | echo ciao | base64'],
  xxd: ['xxd [-r] [-p] [file]', 'mostra un file in esadecimale (hexdump); con -r fa il contrario: ricostruisce i byte da un hexdump', 'xxd file | xxd -r dump.txt > dati'],
  md5sum: ['md5sum [file]', 'calcola l\'impronta MD5 (32 cifre esadecimali)', 'echo ciao | md5sum'],
  gzip: ['gzip [-d] [-c] [-k] file', 'comprime (file.gz); con -d decomprime. Per decomprimere il nome deve finire con .gz', 'gzip -d dati.gz'],
  gunzip: ['gunzip file.gz', 'decomprime un file .gz (il nome deve finire con .gz)', 'mv dati dati.gz; gunzip dati.gz'],
  zcat: ['zcat [file]', 'decomprime gzip e stampa (anche da pipe)', 'xxd -r data.txt | zcat'],
  bzip2: ['bzip2 [-d] [-k] file', 'comprime con bzip2; -d decomprime', 'bzip2 -d dati.bz2'],
  bunzip2: ['bunzip2 file', 'decomprime bzip2. Se il nome non finisce con .bz2 crea NOME.out', 'bunzip2 archivio.bin'],
  bzcat: ['bzcat [file]', 'decomprime bzip2 e stampa', 'bzcat dati.bz2'],
  tar: ['tar xf ARCHIVIO | tar tf ARCHIVIO | tar cf ARCHIVIO file...', 'archivi tar: x estrae, t elenca, c crea, v mostra i nomi, f indica il file, z/j per gzip/bzip2', 'tar xf dati2 | tar tvf archivio.tar'],
  mkdir: ['mkdir [-p] cartella', 'crea una cartella (-p anche quelle intermedie)', 'mkdir /tmp/lavoro'],
  touch: ['touch file', 'crea un file vuoto', 'touch note.txt'],
  cp: ['cp [-r] origine destinazione', 'copia file (e cartelle con -r)', 'cp archivio.bin /tmp/lavoro/'],
  mv: ['mv origine destinazione', 'sposta o rinomina', 'mv dati dati.gz'],
  rm: ['rm [-r] [-f] file', 'cancella file (-r anche cartelle). Non c\'è cestino!', 'rm prova.txt'],
  rmdir: ['rmdir cartella', 'cancella una cartella vuota', 'rmdir vuota'],
  mktemp: ['mktemp [-d]', 'crea un file (o con -d una cartella) dal nome casuale in /tmp e ne stampa il percorso', 'mktemp -d'],
  chmod: ['chmod MODO file', 'cambia i permessi. Modo ottale (644, 700, 4755) o simbolico (u+x, g-w, o=r, a+r)', 'chmod u+r file | chmod 777 /tmp/mia | chmod +x script.sh'],
  chown: ['chown utente file', 'cambia il proprietario (solo root)', 'chown root file'],
  stat: ['stat [-c FORMATO] file', 'dettagli di un file: dimensione, permessi, proprietario. Formati: %U utente, %G gruppo, %a permessi, %s byte', 'stat -c %U file'],
  whoami: ['whoami', 'stampa con quale utente stai lavorando (effettivo)', 'whoami'],
  id: ['id [utente]', 'mostra uid, gid e gruppi; euid se stai usando un programma setuid', 'id | id livello5'],
  groups: ['groups [utente]', 'mostra i gruppi di un utente', 'groups'],
  su: ['su [-] [utente]', 'diventa un altro utente: chiede la SUA password sulla riga successiva. Con - entra anche nella sua home. exit per tornare', 'su livello1 | su - manutenzione'],
  ssh: ['ssh [-i chiave] [-p porta] utente@host [comando]', 'apre una sessione su un server (qui solo localhost). Con -i usa una chiave privata invece della password', 'ssh livello1@localhost | ssh -i chiave.privata livello19@localhost'],
  sudo: ['sudo -l | sudo [-u utente] comando', 'esegue un comando come un altro utente, se le regole di sudo lo permettono. sudo -l mostra cosa puoi fare', 'sudo -l | sudo -u livello32 /usr/local/bin/script.sh'],
  exit: ['exit', 'chiude la sessione di su o ssh e torna all\'utente di prima', 'exit'],
  env: ['env', 'mostra le variabili d\'ambiente', 'env | grep -i chiave'],
  printenv: ['printenv [VARIABILE]', 'mostra una variabile d\'ambiente', 'printenv HOME'],
  export: ['export NOME=valore', 'crea o cambia una variabile d\'ambiente', 'export EDITOR=nano'],
  ps: ['ps [aux | -ef]', 'elenca i processi. aux mostra quelli di tutti gli utenti con la riga di comando completa', 'ps aux | ps aux | grep backup'],
  date: ['date [+FORMATO]', 'data e ora', 'date +%H:%M'],
  sleep: ['sleep SECONDI', 'aspetta. Qui fa scorrere il tempo del server (utile con cron)', 'sleep 60'],
  history: ['history', 'elenca i comandi scritti in questa sessione', 'history'],
  crontab: ['crontab -l', 'mostra i job pianificati dell\'utente. Quelli di sistema stanno in /etc/cron.d', 'crontab -l'],
  uname: ['uname [-a]', 'informazioni sul sistema operativo', 'uname -a'],
  hostname: ['hostname', 'nome del server', 'hostname'],
  which: ['which comando', 'dove si trova il programma di un comando', 'which ls'],
  nc: ['nc [-v] host porta', 'netcat: apre una connessione TCP e manda quello che riceve dallo standard input (o quello che scrivi). -z scansiona porte', 'echo ciao | nc localhost 30000 | cat /etc/lab_pass/livello21 | nc localhost 30000'],
  openssl: ['openssl s_client -connect host:porta [-quiet]', 'come nc, ma la connessione è cifrata con SSL/TLS. -quiet nasconde i dettagli del certificato', 'cat pw | openssl s_client -connect localhost:30001 -quiet'],
  nmap: ['nmap [-p PORTE] [-sV] host', 'scansiona le porte TCP. Senza -p controlla solo le 1000 più comuni. -p 31000-32000 un intervallo, -p- tutte, -sV prova a riconoscere il servizio', 'nmap localhost | nmap -p 31000-32000 -sV localhost'],
  ss: ['ss -tlnp', 'elenca le porte TCP in ascolto su questa macchina', 'ss -tlnp'],
  netstat: ['netstat -tlnp', 'come ss: porte in ascolto', 'netstat -tlnp'],
  git: ['git clone URL | git log | git show [rif] | git branch -a | git checkout RAMO | git tag', 'controllo di versione: la storia completa dei file resta nel repository, anche le cose cancellate', 'git log --oneline | git show HEAD~1 | git checkout sviluppo'],
  bash: ['bash script.sh [argomenti] | bash -c "comando"', 'esegue uno script di shell', 'bash prova.sh'],
  man: ['man comando', 'mostra questo manuale breve', 'man find'],
  help: ['help', 'elenca i comandi disponibili', 'help'],
  clear: ['clear', 'pulisce lo schermo', 'clear'],
  less: ['less file', 'qui fa come cat', 'less file'],
};
