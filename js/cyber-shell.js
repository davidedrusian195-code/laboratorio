// Motore del terminale simulato (senza DOM): filesystem con permessi, utenti, lexer, pipe, redirezioni,
// variabili, $(...), glob, for, script, cron, servizi di rete finti. Usato dalla UI e dai test.
import { B, U, rng, rs, pick, junk, b64e, rot13, gzPack, bzPack, tarPack, xxdDump, md5 } from './cyber-util.js';
import { CMDS } from './cyber-cmds.js';

const kids = () => Object.create(null);
export const mkd = (own = 'root', grp = 'root', mode = 0o755) => ({ t: 'd', k: kids(), own, grp, mode });
export const mkf = (data, own = 'root', grp = 'root', mode = 0o644) => ({ t: 'f', data, own, grp, mode });
const ELF = '\x7fELF\x02\x01\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x03\x00>\x00\x01\x00\x00\x00';
const HOST = 'lab';

export class Shell {
  constructor(mission, idx, PASS) {
    this.m = mission; this.idx = idx; this.PASS = PASS;
    this.me = 'livello' + idx; this.target = 'livello' + (idx + 1); this.flag = PASS[idx + 1];
    this.users = Object.create(null); this.services = {}; this.procs = []; this.sudoers = []; this.env = {};
    this.clock = 10 * 3600 + 12 * 60 + 41; this.hist = []; this.stack = []; this.pending = null; this.solved = false; this.quiet = 0; this.buf = [];
    this.root = mkd();
    this.build();
    this.s = this.login(this.me);
  }

  // ---------- mondo ----------
  addUser(name, o = {}) {
    const uid = o.uid ?? 1000 + Object.keys(this.users).length;
    this.users[name] = { name, uid, gid: o.gid ?? uid, group: o.group || name, groups: o.groups || [o.group || name], home: o.home ?? '/home/' + name, shell: o.shell || '/bin/bash', pass: o.pass ?? null, gecos: o.gecos ?? '', key: o.key || null, sys: !!o.sys };
    return this.users[name];
  }
  build() {
    const P = this.PASS;
    const sysu = [['daemon', 1, '/usr/sbin', '/usr/sbin/nologin'], ['bin', 2, '/bin', '/usr/sbin/nologin'], ['sys', 3, '/dev', '/usr/sbin/nologin'], ['sync', 4, '/bin', '/bin/sync'], ['games', 5, '/usr/games', '/usr/sbin/nologin'], ['man', 6, '/var/cache/man', '/usr/sbin/nologin'], ['lp', 7, '/var/spool/lpd', '/usr/sbin/nologin'], ['mail', 8, '/var/mail', '/usr/sbin/nologin'], ['news', 9, '/var/spool/news', '/usr/sbin/nologin'], ['www-data', 33, '/var/www', '/usr/sbin/nologin'], ['backup', 34, '/var/backups', '/usr/sbin/nologin'], ['nobody', 65534, '/nonexistent', '/usr/sbin/nologin'], ['systemd-network', 998, '/', '/usr/sbin/nologin'], ['messagebus', 100, '/nonexistent', '/usr/sbin/nologin'], ['sshd', 105, '/run/sshd', '/usr/sbin/nologin']];
    this.addUser('root', { uid: 0, home: '/root', gecos: 'root' });
    for (const [n, u, h, sh] of sysu) this.addUser(n, { uid: u, home: h, shell: sh, gecos: n, sys: true });
    for (let i = 0; i <= 39; i++) this.addUser('livello' + i, { uid: 11000 + i, pass: P[i] || null, gecos: 'Livello ' + i });
    const r = this.root;
    for (const d of ['bin', 'boot', 'dev', 'etc', 'home', 'lib', 'mnt', 'opt', 'proc', 'run', 'srv', 'usr', 'var']) r.k[d] = mkd();
    r.k.root = mkd('root', 'root', 0o700); r.k.tmp = mkd('root', 'root', 0o1773);
    r.k.root.k['.bashrc'] = mkf('# root\n', 'root', 'root', 0o600);
    const e = r.k.etc.k;
    e.hostname = mkf(HOST + '\n'); e.motd = mkf(B('Laboratorio di sicurezza — server di addestramento.\nTutto quello che succede qui è simulato: sperimenta senza paura.\n'));
    e['os-release'] = mkf('PRETTY_NAME="Ubuntu 24.04.1 LTS"\nNAME="Ubuntu"\nVERSION_ID="24.04"\n');
    e.shadow = mkf('root:*:20000:0:99999:7:::\n', 'root', 'shadow', 0o640);
    e.lab_pass = mkd(); e['cron.d'] = mkd(); e.ssl = mkd(); e.ssl.k.private = mkd('root', 'root', 0o700);
    e['cron.d'].k['e2scrub_all'] = mkf('30 3 * * 0 root test -e /run/systemd/system || SERVICE_MODE=1 /usr/lib/x86_64-linux-gnu/e2fsprogs/e2scrub_all_cron\n');
    e['cron.d'].k['.placeholder'] = mkf('# DO NOT EDIT OR REMOVE\n');
    for (let i = 0; i <= 39; i++) if (P[i]) e.lab_pass.k['livello' + i] = mkf(P[i] + '\n', 'livello' + i, 'livello' + i, 0o400);
    const h = r.k.home.k;
    for (const n of [this.me, this.target]) h[n] = mkd(n, n, n === this.me ? 0o755 : 0o700);
    h[this.me].k['.bashrc'] = mkf('# ~/.bashrc\nalias ll="ls -l"\nexport LANG=it_IT.UTF-8\n', 'root', 'root', 0o644);
    h[this.me].k['.profile'] = mkf('# ~/.profile\nif [ -f ~/.bashrc ]; then . ~/.bashrc; fi\n', 'root', 'root', 0o644);
    const v = r.k.var.k; for (const d of ['log', 'lib', 'cache', 'spool', 'backups', 'www', 'mail']) v[d] = mkd();
    v.log.k.syslog = mkf('dic  4 10:01:02 lab systemd[1]: Started cron.service\n', 'root', 'adm', 0o640);
    v.log.k['auth.log'] = mkf('dic  4 10:02:11 lab sshd[811]: Server listening on 0.0.0.0 port 22.\n', 'root', 'adm', 0o640);
    v.spool.k.cron = mkd('root', 'root', 0o700);
    const u = r.k.usr.k; u.bin = mkd(); u.local = mkd(); u.local.k.bin = mkd(); u.share = mkd(); u.lib = mkd();
    for (const c of Object.keys(CMDS)) if (!CMDS[c].shellOnly) u.bin.k[c] = { ...mkf(ELF + c), mode: 0o755, builtin: c };
    for (const c of ['bash', 'sh', 'ls', 'cat']) r.k.bin.k[c] = { ...mkf(ELF + c), mode: 0o755, builtin: CMDS[c] ? c : 'bash' };
    this.procs = [['root', 1, '/sbin/init'], ['root', 403, '/usr/sbin/cron -f'], ['root', 811, 'sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups'], ['messagebus', 512, '@dbus-daemon --system --address=systemd: --nofork'], ['root', 598, '/usr/lib/systemd/systemd-journald']];
    this.services = {};
    // la missione costruisce il suo pezzo di mondo
    if (this.m.setup) this.m.setup(this.world());
    // file generati dagli utenti
    const pw = [], gr = [];
    const users = Object.values(this.users).sort((a, b) => a.uid - b.uid);
    for (const x of users) pw.push([x.name, 'x', x.uid, x.gid, x.gecos, x.home, x.shell].join(':'));
    const gmap = new Map(); for (const x of users) { if (!gmap.has(x.group)) gmap.set(x.group, { gid: x.gid, mem: [] }); }
    for (const x of users) for (const g of x.groups) if (g !== x.group && gmap.has(g)) gmap.get(g).mem.push(x.name);
    gmap.set('shadow', { gid: 42, mem: [] }); gmap.set('adm', { gid: 4, mem: [] });
    for (const [g, o] of gmap) gr.push(g + ':x:' + o.gid + ':' + o.mem.join(','));
    if (!e.passwd) e.passwd = mkf(B(pw.join('\n') + '\n'));
    e.group = mkf(B(gr.join('\n') + '\n'));
    for (const x of users) if (!x.sys && x.name !== 'root' && !this.node(this.abs(x.home))) { /* home non creata: va bene */ }
  }
  world() {
    const sh = this, R = rng(1000 + this.idx * 7919);
    const res = p => p.startsWith('/') ? p : p.startsWith('~/') ? this.users[this.me].home + p.slice(1) : this.users[this.me].home + '/' + p;
    const put = (p, node) => {
      const parts = res(p).split('/').filter(Boolean); let n = this.root;
      for (let i = 0; i < parts.length - 1; i++) { if (!n.k[parts[i]]) n.k[parts[i]] = mkd(i >= 1 && parts[0] === 'home' ? (parts[1] in this.users ? parts[1] : 'root') : 'root', i >= 1 && parts[0] === 'home' ? (parts[1] in this.users ? parts[1] : 'root') : 'root'); n = n.k[parts[i]]; }
      n.k[parts[parts.length - 1]] = node; return node;
    };
    const def = o => ({ own: o.own || this.me, grp: o.grp || o.own || this.me, mode: o.mode ?? 0o640 });
    const w = {
      N: this.idx, me: this.me, next: this.flag, pass: this.PASS[this.idx], PASS: this.PASS, home: '/home/' + this.me, R, rng, rs: n => rs(n, R), pick: a => pick(a, R), junk: n => junk(R, n),
      B, b64: s => b64e(B(s)), rot13, gz: gzPack, bz: bzPack, tar: tarPack, xxd: xxdDump, md5,
      file(p, text, o = {}) { const d = def(o); return put(p, { ...mkf(o.raw ? text : B(text), d.own, d.grp, d.mode), date: o.date }); },
      raw(p, bytes, o = {}) { const d = def(o); return put(p, mkf(bytes, d.own, d.grp, d.mode)); },
      dir(p, o = {}) { const d = def(o); const ex = sh.node(res(p).split('/').filter(Boolean)); if (ex && ex.t === 'd') { Object.assign(ex, { own: d.own, grp: d.grp, mode: o.mode ?? 0o755 }); return ex; } return put(p, mkd(d.own, d.grp, o.mode ?? 0o755)); },
      prog(p, fn, o = {}) { const d = def(o); return put(p, { ...mkf(ELF + junk(R, 200), d.own, d.grp, o.mode ?? 0o755), prog: fn }); },
      script(p, text, fn, o = {}) { const d = def(o); const n = put(p, mkf(B(text), d.own, d.grp, o.mode ?? 0o755)); if (fn) n.prog = fn; return n; },
      user(n, o) { return sh.addUser(n, o); },
      service(port, spec) { sh.services[port] = spec; },
      proc(user, cmd, pid) { sh.procs.push([user, pid || 1000 + Math.floor(R() * 30000), cmd]); },
      sudo(user, runas, cmd) { sh.sudoers.push({ user, runas, cmd }); },
      env(k, v) { sh.env[k] = v; },
      cron(name, text) { put('/etc/cron.d/' + name, mkf(B(text), 'root', 'root', 0o644)); },
      repo(spec) { sh.repos = sh.repos || {}; sh.repos[spec.path] = spec; },
      sh,
    };
    return w;
  }
  login(user) {
    const u = this.users[user];
    const vars = { HOME: u.home, USER: user, LOGNAME: user, SHELL: u.shell, PATH: '/usr/local/bin:/usr/bin:/bin:/usr/games', LANG: 'it_IT.UTF-8', TERM: 'xterm-256color', HOSTNAME: HOST, ...(user === this.me ? this.env : {}) };
    const home = this.abs(u.home);
    return { user, cwd: this.node(home) ? home : [], vars, last: 0 };
  }

  // ---------- percorsi e permessi ----------
  get eu() { return this.s.eu || this.s.user; }
  abs(p, base) {
    let b = base ? base.slice() : this.s ? this.s.cwd.slice() : [];
    if (p.startsWith('/')) b = [];
    for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') b.pop(); else b.push(x); }
    return b;
  }
  pstr(parts) { return '/' + parts.join('/'); }
  node(parts) { let n = this.root; for (const x of parts) { if (!n || n.t !== 'd' || !(x in n.k)) return null; n = n.k[x]; } return n; }
  inGroup(user, g) { const u = this.users[user]; return !!u && (u.group === g || u.groups.includes(g)); }
  can(n, bit, user = this.eu) {
    if (user === 'root') return bit !== 1 || n.t === 'd' || !!(n.mode & 0o111);
    const m = n.mode; if (n.own === user) return !!((m >> 6) & bit); if (this.inGroup(user, n.grp)) return !!((m >> 3) & bit); return !!(m & bit);
  }
  // risolve con controllo di attraversamento (x sulle cartelle)
  look(p, opt = {}) {
    if (p === '') return { err: 'File o directory non esistente' };
    const parts = this.abs(p); let n = this.root;
    for (let i = 0; i < parts.length; i++) {
      if (n.t !== 'd') return { err: 'Non è una directory', parts };
      if (!this.can(n, 1)) return { err: 'Permesso negato', parts };
      const c = n.k[parts[i]]; if (!c) return { err: 'File o directory non esistente', parts, parent: i === parts.length - 1 ? n : null };
      n = c;
    }
    if (opt.dirSlash && p.endsWith('/') && n.t !== 'd') return { err: 'Non è una directory', parts };
    return { n, parts };
  }
  parentOf(p) {
    const parts = this.abs(p); if (!parts.length) return { err: 'Operazione non permessa' };
    const name = parts[parts.length - 1], pp = parts.slice(0, -1);
    const r = this.look(this.pstr(pp)); if (r.err) return { err: r.err };
    if (r.n.t !== 'd') return { err: 'Non è una directory' };
    return { dir: r.n, name, parts, n: r.n.k[name] || null };
  }
  readFile(p) {
    const r = this.look(p); if (r.err) return { err: r.err };
    if (r.n.t === 'd') return { err: 'È una directory' };
    if (!this.can(r.n, 4)) return { err: 'Permesso negato' };
    return { data: r.n.data, n: r.n };
  }
  writeFile(p, data, append) {
    if (p === '/dev/null') return null;
    const r = this.parentOf(p); if (r.err) return r.err;
    if (r.n) { if (r.n.t === 'd') return 'È una directory'; if (!this.can(r.n, 2)) return 'Permesso negato'; r.n.data = append ? r.n.data + data : data; return null; }
    if (!this.can(r.dir, 2) || !this.can(r.dir, 1)) return 'Permesso negato';
    const u = this.users[this.eu]; r.dir.k[r.name] = mkf(data, this.eu, u ? u.group : this.eu, 0o664); return null;
  }

  // ---------- esecuzione ----------
  print(t, cls) { if (this.quiet) return; if (t === '' || t == null) return; this.buf.push({ t: String(t).replace(/\n$/, ''), cls }); }
  prompt() {
    if (this.pending) return this.pending.prompt;
    const u = this.users[this.eu] || {}, s = this.pstr(this.s.cwd), home = this.users[this.s.user].home;
    const d = s === home ? '~' : s.startsWith(home + '/') ? '~' + s.slice(home.length) : s;
    return this.eu + '@' + HOST + ':' + d + (this.eu === 'root' ? '# ' : '$ ');
  }
  get secret() { return !!(this.pending && this.pending.secret); }
  input(line) {
    this.buf = []; let clear = false;
    if (this.pending) { const p = this.pending; this.pending = null; p.on(line); }
    else {
      if (line.trim()) this.hist.push(line);
      this.cleared = false;
      this.runLine(line, { tty: true });
      clear = this.cleared;
      this.tick(5);
    }
    return { out: this.buf, clear };
  }
  cancel() { if (this.pending) { const p = this.pending; this.pending = null; if (p.cancel) p.cancel(); return true; } return false; }
  tick(sec) { const a = Math.floor(this.clock / 60); this.clock += sec; if (Math.floor(this.clock / 60) > a) this.cron(); }
  cron() {
    const d = this.node(['etc', 'cron.d']); if (!d) return;
    for (const f of Object.keys(d.k)) {
      for (const line of U(d.k[f].data).split('\n')) {
        const m = line.match(/^\s*\*\s+\*\s+\*\s+\*\s+\*\s+(\S+)\s+(.+)$/); if (!m || !this.users[m[1]]) continue;
        const sess = { ...this.login(m[1]), script: true };
        this.quiet++; try { this.as(sess, () => this.runLine(m[2], {})); } catch (e) { } finally { this.quiet--; }
      }
    }
  }
  as(sess, fn) { const old = this.s; this.s = sess; try { return fn(); } finally { this.s = old; } }
  subst(inner) { const r = this.runLine(inner, { capture: true }); return U(r.out).replace(/\n+$/, ''); }

  // divide la riga in elementi separati da ; && || (rispettando virgolette e $( ))
  splitList(src) {
    const items = []; let cur = '', q = null, depth = 0, op = null;
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) { cur += c; if (c === '\\' && q === '"' && i + 1 < src.length) { cur += src[++i]; continue; } if (c === q) q = null; continue; }
      if (c === '\\' && i + 1 < src.length) { cur += c + src[++i]; continue; }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === '$' && src[i + 1] === '(') { depth++; cur += '$('; i++; continue; }
      if (c === '(' && depth) { depth++; cur += c; continue; }
      if (c === ')' && depth) { depth--; cur += c; continue; }
      if (depth) { cur += c; continue; }
      if (c === '#' && (cur === '' || /\s$/.test(cur))) break;
      if (c === ';' || c === '\n' || (c === '&' && src[i + 1] === '&') || (c === '|' && src[i + 1] === '|') || (c === '&' && src[i + 1] !== '>' && src[i - 1] !== '>')) {
        const two = (c === '&' && src[i + 1] === '&') || (c === '|' && src[i + 1] === '|');
        items.push({ text: cur, op }); op = two ? c + c : ';'; cur = ''; if (two) i++; continue;
      }
      cur += c;
    }
    if (q) return { err: 'manca la virgoletta di chiusura (' + q + ')' };
    if (depth) return { err: 'manca la parentesi di chiusura di $(' };
    items.push({ text: cur, op });
    return { items };
  }
  // esegue una riga: con tty stampa sul terminale, altrimenti accumula stdout
  runLine(src, o = {}) {
    let out = '', code = 0;
    const fm = src.match(/^\s*for\s+([A-Za-z_]\w*)\s+in\s+(.*?)\s*;\s*do\s+(.*?)\s*;?\s*done\b\s*(.*)$/s);
    if (fm) return this.runFor(fm, o);
    if (/^\s*(if|while|until|case|function)\b/.test(src)) { this.err('bash: il simulatore capisce comandi semplici, pipe, redirezioni e cicli for su una riga; "' + src.trim().split(/\s/)[0] + '" non è supportato.'); return { out: '', code: 2 }; }
    const sp = this.splitList(src); if (sp.err) { this.err('bash: ' + sp.err); return { out: '', code: 2 }; }
    let first = true;
    for (const it of sp.items) {
      if (it.op === '&&' && code !== 0) continue;
      if (it.op === '||' && code === 0) continue;
      if (!it.text.trim()) { if (it.op && it.op !== ';') { this.err('bash: errore di sintassi vicino al token inatteso "' + it.op + '"'); return { out, code: 2 }; } continue; }
      const r = this.runPipeText(it.text, { ...o, stdin: first ? o.stdin : undefined }); first = false;
      if (r.stop) return { out, code: r.code ?? 0, stop: true };
      code = r.code; this.s.last = code;
      if (o.tty) { if (r.out) this.print(U(r.out)); } else out += r.out;
      if (r.exit) return { out, code, exit: true };
    }
    return { out, code };
  }
  runFor(fm, o) {
    const [, v, list, body, rest] = fm;
    const lx = this.lex(list); if (lx.err) { this.err('bash: ' + lx.err); return { out: '', code: 2 }; }
    const words = []; for (const t of lx.toks) { if (t.op) { this.err('bash: errore di sintassi nel ciclo for'); return { out: '', code: 2 }; } words.push(...this.globTok(t)); }
    let acc = '';
    if (words.length > 20000) { this.err('bash: ciclo troppo lungo per il simulatore (max 20000 giri)'); return { out: '', code: 1 }; }
    for (const x of words) { this.s.vars[v] = x; const r = this.runLine(body, { capture: true }); acc += r.out; }
    const rt = rest.trim();
    if (!rt) { if (o.tty) { if (acc) this.print(U(acc)); return { out: '', code: 0 }; } return { out: acc, code: 0 }; }
    if (rt[0] === '|' && rt[1] !== '|') return this.runLine(rt.slice(1), { ...o, stdin: acc });
    const rm = rt.match(/^(>>?)\s*(\S+)\s*$/);
    if (rm) { const e = this.writeFile(rm[2], acc, rm[1] === '>>'); if (e) this.err('bash: ' + rm[2] + ': ' + e); return { out: '', code: e ? 1 : 0 }; }
    if (o.tty && acc) this.print(U(acc));
    const nx = rt.replace(/^(;|&&)\s*/, ''); return this.runLine(nx, o);
  }
  err(t) { if (this.quiet) return; this.print(t, 'er'); }

  dollar(src, i) {
    const n = src[i + 1];
    if (n === '(') {
      let d = 1, j = i + 2, q = null;
      for (; j < src.length; j++) { const c = src[j]; if (q) { if (c === q) q = null; else if (c === '\\' && q === '"') j++; continue; } if (c === '\\') { j++; continue; } if (c === "'" || c === '"') q = c; else if (c === '(') d++; else if (c === ')') { d--; if (!d) break; } }
      if (d) return { err: 'manca la parentesi di chiusura di $(' };
      return { val: this.subst(src.slice(i + 2, j)), end: j + 1 };
    }
    if (n === '{') { const j = src.indexOf('}', i); if (j < 0) return { err: 'sostituzione errata: manca }' }; return { val: this.var(src.slice(i + 2, j)), end: j + 1 }; }
    const m = src.slice(i + 1).match(/^([A-Za-z_]\w*|[0-9?$#@*])/);
    if (m) return { val: this.var(m[1]), end: i + 1 + m[1].length };
    return { val: '$', end: i + 1 };
  }
  var(k) {
    if (k === '?') return String(this.s.last || 0); if (k === '$') return '4242'; if (k === 'PWD') return this.pstr(this.s.cwd);
    if (k === 'UID') return String(this.users[this.s.user].uid);
    if (k === '@' || k === '*') { const a = []; for (let i = 1; this.s.vars[i] != null; i++) a.push(this.s.vars[i]); return a.join(' '); }
    if (k === '#') { let i = 1; while (this.s.vars[i] != null) i++; return String(i - 1); }
    return this.s.vars[k] ?? '';
  }
  lex(src) {
    const toks = []; let cur = null;
    const nw = () => cur || (cur = { v: '', g: '', glob: false, q: false });
    const push = () => { if (cur) toks.push(cur); cur = null; };
    const lit = (s, quoted) => { nw(); cur.v += s; cur.g += s.replace(/[*?[\]\\]/g, '\\$&'); if (quoted) cur.q = true; };
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === "'") { const j = src.indexOf("'", i + 1); if (j < 0) return { err: "manca la virgoletta di chiusura (')" }; lit(src.slice(i + 1, j), true); i = j; continue; }
      if (ch === '"') {
        nw(); cur.q = true; let j = i + 1;
        while (j < src.length && src[j] !== '"') {
          if (src[j] === '\\' && j + 1 < src.length && '$`"\\'.includes(src[j + 1])) { lit(src[j + 1], true); j += 2; continue; }
          if (src[j] === '$') { const r = this.dollar(src, j); if (r.err) return r; lit(r.val, true); j = r.end; continue; }
          lit(src[j], true); j++;
        }
        if (j >= src.length) return { err: 'manca la virgoletta di chiusura (")' };
        i = j; continue;
      }
      if (ch === '\\') { if (i + 1 < src.length) { lit(src[i + 1], true); i++; } continue; }
      if (ch === '$') {
        const r = this.dollar(src, i); if (r.err) return r;
        const parts = r.val.split(/[ \t\n]+/);
        parts.forEach((p, k) => { if (k > 0) push(); if (p !== '') lit(p, false); });
        i = r.end - 1; continue;
      }
      if (ch === '#' && !cur) break;
      if (/\s/.test(ch)) { push(); continue; }
      if (ch === '|') { push(); if (src[i + 1] === '|') { toks.push({ op: '||' }); i++; } else toks.push({ op: '|' }); continue; }
      if (ch === '&') { push(); if (src[i + 1] === '>') { if (src[i + 2] === '>') { toks.push({ op: '&>>' }); i += 2; } else { toks.push({ op: '&>' }); i++; } } else if (src[i + 1] === '&') { toks.push({ op: '&&' }); i++; } else toks.push({ op: '&' }); continue; }
      if (ch === ';') { push(); toks.push({ op: ';' }); continue; }
      if (ch === '>' || ch === '<') {
        let fd = '';
        if (cur && !cur.q && /^[0-9]$/.test(cur.v)) { fd = cur.v; cur = null; } else push();
        if (ch === '<') { toks.push({ op: '<' }); continue; }
        if (src[i + 1] === '>') { toks.push({ op: fd + '>>' }); i++; continue; }
        if (src[i + 1] === '&' && /[0-9]/.test(src[i + 2] || '')) { toks.push({ op: (fd || '1') + '>&' + src[i + 2] }); i += 2; continue; }
        toks.push({ op: fd + '>' }); continue;
      }
      if (ch === '(' || ch === ')') return { err: 'errore di sintassi vicino al token inatteso "' + ch + '"' };
      if (ch === '~' && !cur) {
        const m = src.slice(i + 1).match(/^[A-Za-z0-9_-]*/)[0]; const nx = src[i + 1 + m.length];
        if (nx === undefined || nx === '/' || /\s/.test(nx)) {
          const h = m === '' ? (this.s.vars.HOME || '/') : this.users[m] ? this.users[m].home : null;
          if (h != null) { lit(h, false); i += m.length; continue; }
        }
      }
      if (ch === '*' || ch === '?' || (ch === '[' && src.indexOf(']', i + 2) > 0)) { nw(); cur.v += ch; cur.g += ch; cur.glob = true; continue; }
      lit(ch, false); cur.q = cur.q || false;
    }
    push(); return { toks };
  }
  globRe(p) {
    let r = '';
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      if (c === '\\') { r += (p[i + 1] || '').replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); i++; }
      else if (c === '*') r += '.*'; else if (c === '?') r += '.';
      else if (c === '[') { const j = p.indexOf(']', i + 2); if (j < 0) { r += '\\['; continue; } let cls = p.slice(i + 1, j); if (cls[0] === '!') cls = '^' + cls.slice(1); r += '[' + cls.replace(/\\/g, '\\\\') + ']'; i = j; }
      else r += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    }
    return new RegExp('^' + r + '$');
  }
  globTok(t) {
    if (!t.glob) return [t.v];
    const absP = t.g.startsWith('/'); const comps = t.g.split('/'); if (absP) comps.shift();
    let cands = [{ parts: absP ? [] : this.s.cwd.slice(), shown: absP ? '/' : '' }];
    for (let ci = 0; ci < comps.length; ci++) {
      const c = comps[ci]; const next = []; if (c === '') continue;
      const hasG = /(^|[^\\])[*?[]/.test(c);
      for (const cd of cands) {
        const sep = cd.shown && !cd.shown.endsWith('/') ? '/' : '';
        if (!hasG) { const name = c.replace(/\\(.)/g, '$1'); next.push({ parts: this.abs(name, cd.parts), shown: cd.shown + sep + name }); continue; }
        const n = this.node(cd.parts); if (!n || n.t !== 'd' || !this.can(n, 4)) continue;
        const re = this.globRe(c); const dot = c.startsWith('.') || c.startsWith('\\.');
        for (const k of Object.keys(n.k).sort()) if ((dot || !k.startsWith('.')) && re.test(k)) next.push({ parts: [...cd.parts, k], shown: cd.shown + sep + k });
      }
      cands = next;
    }
    const res = cands.filter(c => this.node(c.parts)).map(c => c.shown);
    return res.length ? res : [t.v];
  }
  parse(toks) {
    const pipe = []; let cmd = { argv: [], redir: [], assign: [] };
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.op === '|') { if (!cmd.argv.length && !cmd.assign.length) return { err: 'errore di sintassi vicino al token inatteso "|"' }; pipe.push(cmd); cmd = { argv: [], redir: [], assign: [] }; continue; }
      if (t.op === '&' || t.op === ';' || t.op === '&&' || t.op === '||') continue;
      if (t.op) {
        if (/>&\d$/.test(t.op)) { cmd.redir.push({ op: t.op }); continue; }
        const n = toks[i + 1]; if (!n || n.op) return { err: 'errore di sintassi vicino al token inatteso "' + (n ? n.op : 'a capo') + '"' };
        const g = this.globTok(n); cmd.redir.push({ op: t.op, file: g[0] }); i++; continue;
      }
      if (!cmd.argv.length && !t.glob && /^[A-Za-z_]\w*=/.test(t.v)) { const k = t.v.indexOf('='); cmd.assign.push([t.v.slice(0, k), t.v.slice(k + 1)]); continue; }
      cmd.argv.push(...this.globTok(t));
    }
    if (!cmd.argv.length && !cmd.assign.length && pipe.length) return { err: 'errore di sintassi: manca un comando dopo "|"' };
    pipe.push(cmd); return { pipe };
  }
  runPipeText(text, o) {
    const lx = this.lex(text); if (lx.err) { this.err('bash: ' + lx.err); return { out: '', code: 2 }; }
    const ps = this.parse(lx.toks); if (ps.err) { this.err('bash: ' + ps.err); return { out: '', code: 2 }; }
    let inp = o.stdin ?? null, code = 0;
    for (let i = 0; i < ps.pipe.length; i++) {
      const c = ps.pipe[i], last = i === ps.pipe.length - 1;
      const outR = c.redir.find(r => /^(1?>>?|&>>?)$/.test(r.op));
      for (const r of c.redir) if (r.op === '<') { const f = this.readFile(r.file); if (f.err) { this.err('bash: ' + r.file + ': ' + f.err); return { out: '', code: 1 }; } inp = f.data; }
      const r = this.runCmd(c, inp, { tty: !!o.tty && last && !outR, interactive: !!o.tty && last && inp == null });
      if (r.pending) { if (o.tty) { this.pending = r.pending; return { out: '', stop: true }; } }
      let out = r.o || '', er = r.e || ''; code = r.code ?? (r.e ? 1 : 0);
      if (er && !er.endsWith('\n')) er += '\n';
      for (const rd of c.redir) {
        if (rd.op === '2>&1' || rd.op === '&>' || rd.op === '&>>') { out += B(er); er = ''; }
        else if (rd.op === '2>' || rd.op === '2>>') { const e = this.writeFile(rd.file, B(er), rd.op === '2>>'); er = e ? 'bash: ' + rd.file + ': ' + e + '\n' : ''; }
      }
      if (er) this.err(er.replace(/\n$/, ''));
      if (outR) { const e = this.writeFile(outR.file, out, outR.op.endsWith('>>')); if (e) { this.err('bash: ' + outR.file + ': ' + e); code = 1; } out = ''; }
      if (r.exit) return { out, code, exit: true };
      if (r.clear) this.cleared = true;
      inp = out;
    }
    return { out: inp || '', code };
  }
  runCmd(c, inp, o) {
    for (const [k, v] of c.assign) if (!c.argv.length) this.s.vars[k] = v;
    if (!c.argv.length) return { code: 0 };
    const name = c.argv[0];
    if (name.includes('/')) return this.execFile(name, c.argv, inp, o);
    const f = CMDS[name];
    if (f) return this.call(f, name, c.argv.slice(1), inp, o);
    for (const d of (this.s.vars.PATH || '').split(':')) {
      const n = this.node(this.abs(d + '/' + name));
      if (n && n.t === 'f' && !n.builtin) return this.execFile(d + '/' + name, c.argv, inp, o);
    }
    return { e: name + ': comando non trovato. Scrivi help per la lista dei comandi.', code: 127 };
  }
  call(f, name, a, inp, o) {
    try { const r = f({ sh: this, a, in: inp, tty: o.tty, interactive: o.interactive, name }) || {}; return r; }
    catch (e) { return { e: name + ': errore interno del simulatore (' + (e && e.message) + ')', code: 1 }; }
  }
  execFile(path, argv, inp, o) {
    const r = this.look(path); if (r.err) return { e: 'bash: ' + path + ': ' + r.err, code: 127 };
    const n = r.n;
    if (n.t === 'd') return { e: 'bash: ' + path + ': È una directory', code: 126 };
    if (!this.can(n, 1)) return { e: 'bash: ' + path + ': Permesso negato', code: 126 };
    const full = this.pstr(r.parts);
    if (n.builtin) return this.call(CMDS[n.builtin], n.builtin, argv.slice(1), inp, o);
    if (n.prog) {
      const sess = (n.mode & 0o4000) ? { ...this.s, eu: n.own, vars: { ...this.s.vars } } : this.s;
      return this.as(sess, () => { try { return n.prog({ sh: this, a: argv.slice(1), in: inp, tty: o.tty, path: full, interactive: o.interactive }) || {}; } catch (e) { return { e: path + ': errore (' + e.message + ')', code: 1 }; } });
    }
    if (!this.can(n, 4)) return { e: 'bash: ' + path + ': Permesso negato', code: 126 };
    if (n.data.startsWith('\x7fELF')) return { e: 'bash: ' + path + ': impossibile eseguire il file binario: formato di eseguibile errato', code: 126 };
    return this.runScript(U(n.data), argv, inp);
  }
  runScript(text, argv, inp) {
    const vars = { ...this.s.vars }; argv.forEach((a, i) => { vars[i] = a; });
    const sess = { ...this.s, cwd: this.s.cwd.slice(), vars, script: true };
    return this.as(sess, () => {
      let out = '', code = 0;
      for (const line of text.split('\n')) {
        if (!line.trim() || line.trim().startsWith('#')) continue;
        const r = this.runLine(line, { capture: true, stdin: inp }); out += r.out; code = r.code;
        if (r.exit) break;
      }
      return { o: out, code };
    });
  }
  // usato dai programmi finti per eseguire un comando come un altro utente
  runArgv(argv, inp) { return this.runCmd({ argv, redir: [], assign: [] }, inp, {}); }

  // ---------- completamento ----------
  complete(v) {
    const m = v.match(/(^|[\s|;&><])([^\s"'|;&><]*)$/); if (!m) return { value: v };
    const w = m[2], base = v.slice(0, v.length - w.length);
    const firstWord = !base.trim() || /[|;&]\s*$/.test(base);
    if (firstWord && !w.includes('/')) {
      const c = Object.keys(CMDS).filter(k => k.startsWith(w)).sort();
      if (c.length === 1) return { value: base + c[0] + ' ' };
      if (c.length > 1) { let cm = c[0]; for (const k of c) while (!k.startsWith(cm)) cm = cm.slice(0, -1); return cm.length > w.length ? { value: base + cm } : { value: v, list: c }; }
      if (!w) return { value: v };
    }
    let ww = w; if (ww.startsWith('~')) ww = (this.s.vars.HOME || '') + ww.slice(1);
    const i = ww.lastIndexOf('/'); const dir = ww.slice(0, i + 1), pre = ww.slice(i + 1);
    const n = this.node(this.abs(dir || '.')); if (!n || n.t !== 'd' || !this.can(n, 4)) return { value: v };
    const c = Object.keys(n.k).filter(k => k.startsWith(pre) && (pre.startsWith('.') || !k.startsWith('.'))).sort();
    if (!c.length) return { value: v };
    const shownDir = w.slice(0, w.lastIndexOf('/') + 1);
    const esc = k => k.replace(/([\s'"\\|;&<>()$*?])/g, '\\$1');
    if (c.length === 1) { const k = c[0]; return { value: base + shownDir + esc(k) + (n.k[k].t === 'd' ? '/' : ' ') }; }
    let cm = c[0]; for (const k of c) while (!k.startsWith(cm)) cm = cm.slice(0, -1);
    if (cm.length > pre.length) return { value: base + shownDir + esc(cm) };
    return { value: v, list: c.map(k => n.k[k].t === 'd' ? k + '/' : k) };
  }
}

export function createShell(mission, idx, PASS) { return new Shell(mission, idx, PASS); }
