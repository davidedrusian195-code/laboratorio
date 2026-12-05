// git simulato: clone (via ssh con password), log, show, diff, branch, checkout/switch, tag, status.
import { B, U, md5, diffUnified } from './cyber-util.js';

const ok = (o = '') => ({ o: B(o) });
const er = (e, code = 128) => ({ e, code });
const NOREPO = 'fatal: non è un repository git (né lo è alcuna delle directory genitrici): .git';
const hashOf = (spec, c) => { const h = md5(spec.path + '|' + c.id + '|' + c.msg); return h + md5(h).slice(0, 8); };

function findRepo(sh) {
  for (let i = sh.s.cwd.length; i >= 0; i--) {
    const parts = sh.s.cwd.slice(0, i); const n = sh.node(parts);
    if (n && n.t === 'd' && n.k['.git'] && n.k['.git'].repo) return { repo: n.k['.git'].repo, dir: n, parts };
  }
  return null;
}
function commits(spec) { if (!spec._h) { spec._h = {}; spec._byId = {}; for (const c of spec.commits) { c.hash = hashOf(spec, c); spec._h[c.hash] = c; spec._byId[c.id] = c; } } return spec; }
function resolve(r, ref) {
  const spec = commits(r.spec);
  const m = ref.match(/^(.*?)((?:[~^]\d*)*)$/); let base = m[1] || 'HEAD'; const suf = m[2];
  let c = null;
  if (base === 'HEAD') c = spec._byId[r.head.branch ? r.branches[r.head.branch] : r.head.detached];
  else if (r.branches[base]) c = spec._byId[r.branches[base]];
  else if (/^(remotes\/)?origin\//.test(base) && spec.branches[base.replace(/^(remotes\/)?origin\//, '')]) c = spec._byId[spec.branches[base.replace(/^(remotes\/)?origin\//, '')]];
  else if (spec.tags && spec.tags[base]) c = spec._byId[spec.tags[base].commit];
  else if (/^[0-9a-f]{4,40}$/.test(base)) { const hs = Object.keys(spec._h).filter(h => h.startsWith(base)); if (hs.length === 1) c = spec._h[hs[0]]; }
  if (!c) return null;
  for (const s of suf.match(/[~^]\d*/g) || []) { const n = s.length > 1 ? +s.slice(1) : 1; for (let i = 0; i < n; i++) { c = c.parent ? spec._byId[c.parent] : null; if (!c) return null; } }
  return c;
}
function decor(r, c) {
  const d = []; const spec = r.spec;
  if (r.head.branch && r.branches[r.head.branch] === c.id) d.push('HEAD -> ' + r.head.branch); else if (r.head.detached === c.id) d.push('HEAD');
  for (const [b, id] of Object.entries(r.branches)) if (id === c.id && b !== r.head.branch) d.push(b);
  if (spec.tags) for (const [t, o] of Object.entries(spec.tags)) if (o.commit === c.id) d.push('tag: ' + t);
  for (const [b, id] of Object.entries(spec.branches)) if (id === c.id) d.push('origin/' + b);
  if (spec.branches[spec.head] === c.id) d.push('origin/HEAD');
  return d.length ? ' (' + d.join(', ') + ')' : '';
}
function header(r, c, dec = true) { return 'commit ' + c.hash + (dec ? decor(r, c) : '') + '\nAuthor: ' + c.author + '\nDate:   ' + c.date + '\n\n' + c.msg.split('\n').map(l => '    ' + l).join('\n') + '\n'; }
function patch(r, a, b) {
  const A = a ? a.files : {}, Bf = b.files; const out = [];
  for (const f of [...new Set([...Object.keys(A), ...Object.keys(Bf)])].sort()) {
    if (A[f] === Bf[f]) continue;
    const la = A[f] != null ? A[f].replace(/\n$/, '').split('\n') : [], lb = Bf[f] != null ? Bf[f].replace(/\n$/, '').split('\n') : [];
    out.push('diff --git a/' + f + ' b/' + f);
    if (A[f] == null) out.push('new file mode 100644');
    if (Bf[f] == null) out.push('deleted file mode 100644');
    out.push('index ' + md5(A[f] || '').slice(0, 7) + '..' + md5(Bf[f] || '').slice(0, 7) + (A[f] != null && Bf[f] != null ? ' 100644' : ''));
    out.push('--- ' + (A[f] != null ? 'a/' + f : '/dev/null'), '+++ ' + (Bf[f] != null ? 'b/' + f : '/dev/null'));
    out.push(...diffUnified(la, lb));
  }
  return out.join('\n') + (out.length ? '\n' : '');
}
function writeTree(sh, dirNode, c) {
  for (const k of Object.keys(dirNode.k)) if (k !== '.git') delete dirNode.k[k];
  const u = sh.users[sh.eu];
  for (const [f, data] of Object.entries(c.files)) {
    const parts = f.split('/'); let n = dirNode;
    for (const p of parts.slice(0, -1)) { if (!n.k[p]) n.k[p] = { t: 'd', k: Object.create(null), own: sh.eu, grp: u.group, mode: 0o775 }; n = n.k[p]; }
    n.k[parts[parts.length - 1]] = { t: 'f', data: B(data), own: sh.eu, grp: u.group, mode: 0o664 };
  }
}

export function git(c) {
  const sh = c.sh, a = c.a; const sub = a[0];
  if (!sub || sub === 'help' || sub === '--help') return ok("uso: git <comando> [<argomenti>]\n\nComandi utili qui:\n   clone     clona un repository\n   log       mostra la storia dei commit (--oneline, --all, -p)\n   show      mostra un commit, un tag o un file (rif:percorso)\n   diff      differenze tra due commit\n   branch    elenca i rami (-a anche quelli remoti)\n   checkout  passa a un altro ramo o commit\n   tag       elenca i tag\n   status    stato della copia di lavoro\n");
  if (sub === '--version' || sub === 'version') return ok('git version 2.43.0\n');
  if (sub === 'clone') {
    const args = a.slice(1).filter(x => !x.startsWith('-'));
    const url = args[0]; if (!url) return er('fatal: devi specificare un repository da clonare.');
    let m = url.match(/^ssh:\/\/(?:([^@/]+)@)?([^:/]+)(?::(\d+))?(\/.*)$/) || url.match(/^(?:([^@/]+)@)?([^:/]+):(?!\/\/)()(.+)$/);
    if (!m) return er("fatal: repository '" + url + "' non trovato");
    let [, user, host, , path] = m; user = user || sh.s.user; if (!path.startsWith('/')) path = '/home/' + user + '/' + path;
    if (!['localhost', '127.0.0.1', 'lab'].includes(host)) return er('ssh: impossibile risolvere il nome host ' + host + ': Nome o servizio sconosciuto\nfatal: Impossibile leggere dal repository remoto.');
    const spec = sh.repos && (sh.repos[path] || sh.repos[path.replace(/\.git$/, '')] || sh.repos[path.replace(/\/$/, '')]);
    const name = args[1] || path.replace(/\/$/, '').split('/').pop().replace(/\.git$/, '');
    const tgt = sh.parentOf(name); if (tgt.err) return er("fatal: impossibile creare la directory principale '" + name + "': " + tgt.err);
    if (tgt.n) return er("fatal: il percorso di destinazione '" + name + "' esiste già e non è una directory vuota.");
    const u = sh.users[user];
    sh.print("Clonazione in '" + name + "' in corso...");
    if (!c.interactive) return er('fatal: serve un terminale per chiedere la password');
    let tries = 0;
    const p = { prompt: user + '@localhost\'s password: ', secret: true, on(line) {
      if (!u || u.pass == null || line !== u.pass) { if (++tries >= 3) { sh.print(user + '@localhost: Permission denied (publickey,password).\nfatal: Impossibile leggere dal repository remoto.\n\nAssicurati di avere i diritti di accesso corretti\ne che il repository esista.', 'er'); return; } sh.print('Permission denied, please try again.', 'er'); sh.pending = p; return; }
      if (!spec) { sh.print("fatal: '" + path + "' non sembra essere un repository git\nfatal: Impossibile leggere dal repository remoto.", 'er'); return; }
      const t2 = sh.parentOf(name); if (!sh.can(t2.dir, 2)) { sh.print("fatal: impossibile creare la directory principale '" + name + "': Permesso negato", 'er'); return; }
      commits(spec);
      const usr = sh.users[sh.eu];
      const d = { t: 'd', k: Object.create(null), own: sh.eu, grp: usr.group, mode: 0o775 };
      const repo = { spec, branches: { [spec.head]: spec.branches[spec.head] }, head: { branch: spec.head } };
      d.k['.git'] = { t: 'd', k: Object.create(null), own: sh.eu, grp: usr.group, mode: 0o775, repo };
      d.k['.git'].k.HEAD = { t: 'f', data: 'ref: refs/heads/' + spec.head + '\n', own: sh.eu, grp: usr.group, mode: 0o664 };
      d.k['.git'].k.config = { t: 'f', data: '[remote "origin"]\n\turl = ' + url + '\n', own: sh.eu, grp: usr.group, mode: 0o664 };
      t2.dir.k[name] = d;
      writeTree(sh, d, spec._byId[spec.branches[spec.head]]);
      const n = spec.commits.length * 3;
      sh.print('remote: Enumerazione degli oggetti: ' + n + ', fatto.\nremote: Conteggio degli oggetti: 100% (' + n + '/' + n + '), fatto.\nRicezione degli oggetti: 100% (' + n + '/' + n + '), fatto.\nRisoluzione dei delta: 100% (' + spec.commits.length + '/' + spec.commits.length + '), fatto.');
    }, cancel() { sh.print('^C', 'c'); } };
    return { pending: p };
  }
  const R = findRepo(sh); if (!R) return er(NOREPO);
  const r = R.repo, spec = commits(r.spec);
  const cur = () => resolve(r, 'HEAD');
  if (sub === 'status') return ok((r.head.branch ? 'Sul branch ' + r.head.branch + "\nIl tuo branch è aggiornato rispetto a 'origin/" + r.head.branch + "'.\n" : 'HEAD scollegato su ' + cur().hash.slice(0, 7) + '\n') + "\nniente di cui eseguire il commit, l'albero di lavoro è pulito\n");
  if (sub === 'remote') return ok(a.includes('-v') ? 'origin\t' + spec.url + ' (fetch)\norigin\t' + spec.url + ' (push)\n' : 'origin\n');
  if (sub === 'pull' || sub === 'fetch') return ok(sub === 'pull' ? 'Già aggiornato.\n' : '');
  if (['add', 'commit', 'push', 'config', 'init', 'reset', 'merge', 'rebase', 'stash'].includes(sub)) return er('Nel simulatore git serve solo a leggere la storia: usa log, show, branch, checkout, tag.', 1);
  if (sub === 'log') {
    const x = a.slice(1); const one = x.includes('--oneline'), all = x.includes('--all'), p = x.includes('-p') || x.includes('--patch');
    let max = Infinity; for (let i = 0; i < x.length; i++) { if (x[i] === '-n') max = +x[++i]; else if (/^-\d+$/.test(x[i])) max = +x[i].slice(1); }
    const ref = x.find(y => !y.startsWith('-') && !/^\d+$/.test(y));
    let starts = [];
    if (all) { starts = [...Object.values(spec.branches), ...Object.values(r.branches), ...Object.values(spec.tags || {}).map(t => t.commit)].map(id => spec._byId[id]); }
    else { const c0 = resolve(r, ref || 'HEAD'); if (!c0) return er("fatal: argomento ambiguo '" + ref + "': revisione sconosciuta o percorso non nell'albero di lavoro."); starts = [c0]; }
    const seen = new Set(), list = [];
    for (let c0 of starts) while (c0 && !seen.has(c0.id)) { seen.add(c0.id); list.push(c0); c0 = c0.parent ? spec._byId[c0.parent] : null; }
    list.sort((A, Bc) => spec.commits.indexOf(Bc) - spec.commits.indexOf(A));
    const out = list.slice(0, max).map(c0 => one ? c0.hash.slice(0, 7) + decor(r, c0) + ' ' + c0.msg.split('\n')[0] + '\n' : header(r, c0) + (p ? '\n' + patch(r, c0.parent ? spec._byId[c0.parent] : null, c0) : ''));
    return ok(out.join(one ? '' : '\n'));
  }
  if (sub === 'show') {
    const ref = a.slice(1).find(y => !y.startsWith('-')) || 'HEAD';
    if (ref.includes(':')) { const [rf, path] = ref.split(/:(.*)/s); const c0 = resolve(r, rf || 'HEAD'); if (!c0) return er("fatal: argomento ambiguo '" + rf + "': revisione sconosciuta"); if (c0.files[path] == null) return er("fatal: il percorso '" + path + "' non esiste in '" + rf + "'"); return ok(c0.files[path]); }
    let pre = '';
    if (spec.tags && spec.tags[ref] && spec.tags[ref].msg) { const t = spec.tags[ref]; pre = 'tag ' + ref + '\nTagger: ' + t.tagger + '\nDate:   ' + t.date + '\n\n' + t.msg + '\n\n'; }
    const c0 = resolve(r, ref); if (!c0) return er("fatal: argomento ambiguo '" + ref + "': revisione sconosciuta o percorso non nell'albero di lavoro.");
    return ok(pre + header(r, c0) + '\n' + patch(r, c0.parent ? spec._byId[c0.parent] : null, c0));
  }
  if (sub === 'diff') {
    const refs = a.slice(1).filter(y => !y.startsWith('-')); if (refs.length < 2) return ok('');
    const [x, y] = refs.map(z => resolve(r, z)); if (!x || !y) return er('fatal: revisione sconosciuta');
    return ok(patch(r, x, y));
  }
  if (sub === 'branch') {
    const x = a.slice(1); const out = [];
    if (!x.includes('-r')) { if (!r.head.branch) out.push('* (HEAD scollegato su ' + cur().hash.slice(0, 7) + ')'); for (const b of Object.keys(r.branches).sort()) out.push((r.head.branch === b ? '* ' : '  ') + b); }
    if (x.includes('-a') || x.includes('--all') || x.includes('-r')) { const pre = x.includes('-r') ? '  origin/' : '  remotes/origin/'; out.push(pre + 'HEAD -> origin/' + spec.head); for (const b of Object.keys(spec.branches).sort()) out.push(pre + b); }
    return ok(out.join('\n') + '\n');
  }
  if (sub === 'tag') { const t = Object.keys(spec.tags || {}).sort(); if (a.includes('-n')) return ok(t.map(k => k.padEnd(16) + ' ' + (spec.tags[k].msg || resolve(r, k).msg).split('\n')[0]).join('\n') + (t.length ? '\n' : '')); return ok(t.join('\n') + (t.length ? '\n' : '')); }
  if (sub === 'checkout' || sub === 'switch') {
    const x = a.slice(1).filter(y => y !== '--'); const tgt = x.find(y => !y.startsWith('-')); if (!tgt) return er('fatal: devi indicare un ramo o un commit', 128);
    if (r.branches[tgt]) { if (r.head.branch === tgt) return ok("Già su '" + tgt + "'\n"); r.head = { branch: tgt }; writeTree(sh, R.dir, spec._byId[r.branches[tgt]]); return ok("Si è passati al branch '" + tgt + "'\n"); }
    if (spec.branches[tgt]) { r.branches[tgt] = spec.branches[tgt]; r.head = { branch: tgt }; writeTree(sh, R.dir, spec._byId[spec.branches[tgt]]); return ok("branch '" + tgt + "' impostato per tracciare 'origin/" + tgt + "'.\nSi è passati a un nuovo branch '" + tgt + "'\n"); }
    if (sub === 'switch' && !x.includes('--detach')) return er("fatal: riferimento non valido: " + tgt);
    const c0 = resolve(r, tgt); if (!c0) return er("error: il pathspec '" + tgt + "' non corrisponde ad alcun file noto a git", 1);
    r.head = { detached: c0.id }; writeTree(sh, R.dir, c0);
    return ok("Nota: passaggio a '" + tgt + "'.\n\nSei in uno stato 'HEAD scollegato' (detached HEAD): puoi guardarti intorno e fare esperimenti.\n\nHEAD ora si trova a " + c0.hash.slice(0, 7) + ' ' + c0.msg.split('\n')[0] + '\n');
  }
  return er("git: '" + sub + "' non è un comando git disponibile nel simulatore. Vedi 'git help'.", 1);
}
