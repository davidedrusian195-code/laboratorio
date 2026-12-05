// Utilità condivise del corso Cybersecurity: byte, codifiche, compressione simulata, md5, diff.
// Tutti i dati "di file" sono stringhe di byte (ogni carattere 0..255).
const TE = new TextEncoder(), TD = new TextDecoder('utf-8');

// testo unicode -> stringa di byte UTF-8
export function B(s) {
  s = String(s);
  if (/^[\x00-\x7f]*$/.test(s)) return s;
  const u = TE.encode(s); let r = '';
  for (let i = 0; i < u.length; i += 8192) r += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
  return r;
}
// stringa di byte -> testo (sequenze non valide diventano �)
export function U(b) {
  if (/^[\x00-\x7f]*$/.test(b)) return b;
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i) & 255;
  return TD.decode(u);
}
export const isUtf8 = b => { try { const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i) & 255; new TextDecoder('utf-8', { fatal: true }).decode(u); return true; } catch (e) { return false; } };

// generatore pseudo-casuale con seme (mulberry32)
export function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const rs = (n, R) => Array.from({ length: n }, () => AL[Math.floor(R() * AL.length)]).join('');
export const pick = (a, R) => a[Math.floor(R() * a.length)];
export function junk(R, n) { let r = ''; for (let i = 0; i < n; i++) { let c = Math.floor(R() * 256); r += String.fromCharCode(c); } return r; }

// base64 su byte
export const b64e = b => btoa(b);
export function b64d(s) { const c = s.replace(/[\s]/g, ''); if (!/^[A-Za-z0-9+/]*={0,2}$/.test(c) || c.length % 4 === 1) throw new Error('input non valido'); return atob(c.padEnd(Math.ceil(c.length / 4) * 4, '=')); }
export const b64url = b => btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function b64urld(s) { return b64d(s.replace(/-/g, '+').replace(/_/g, '/')); }
export const wrap = (s, n) => s.replace(new RegExp('(.{' + n + '})', 'g'), '$1\n').replace(/\n$/, '');
export const rot13 = s => s.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b); });

// --- compressione simulata (formati con le "firme" vere, contenuto offuscato) ---
function scr(b, key) { let r = ''; for (let i = 0; i < b.length; i++) r += String.fromCharCode(b.charCodeAt(i) ^ (0x80 | ((i * 29 + key * 13 + 7) & 0x7f))); return r; }
export function gzPack(data, name = '') {
  const key = (data.length * 7 + name.length) & 0xff;
  return '\x1f\x8b\x08' + (name ? '\x08' : '\x00') + '\x6c\x1d\x37\x69\x00\x03' + (name ? name + '\x00' : '') + String.fromCharCode(key) + scr(data, key);
}
export function gzUnpack(b) {
  if (b.slice(0, 2) !== '\x1f\x8b') return null;
  let i = 10, name = '';
  if (b.charCodeAt(3) & 8) { const z = b.indexOf('\x00', i); name = b.slice(i, z); i = z + 1; }
  const key = b.charCodeAt(i); return { name, data: scr(b.slice(i + 1), key) };
}
export function bzPack(data) { const key = (data.length * 11) & 0xff; return 'BZh91AY&SY' + String.fromCharCode(key) + scr(data, key); }
export function bzUnpack(b) { if (b.slice(0, 10) !== 'BZh91AY&SY') return null; return scr(b.slice(11), b.charCodeAt(10)); }
const pad0 = (s, n) => (s + '\x00'.repeat(n)).slice(0, n);
const oct = (v, n) => v.toString(8).padStart(n, '0');
export function tarPack(entries) {
  let out = '';
  for (const e of entries) {
    const size = e.dir ? 0 : e.data.length;
    let h = pad0(e.name + (e.dir ? '/' : ''), 100) + pad0(oct(e.mode || (e.dir ? 0o755 : 0o644), 7), 8) + pad0(oct(1000, 7), 8) + pad0(oct(1000, 7), 8) + pad0(oct(size, 11), 12) + pad0(oct(1764841800, 11), 12) + '        ' + (e.dir ? '5' : '0') + pad0('', 100) + 'ustar  \x00' + pad0(e.own || 'davide', 32) + pad0(e.grp || 'davide', 32);
    h = pad0(h, 512);
    let sum = 0; for (let i = 0; i < 512; i++) sum += h.charCodeAt(i);
    h = h.slice(0, 148) + oct(sum, 6) + '\x00 ' + h.slice(156);
    out += h + (e.dir ? '' : e.data + '\x00'.repeat((512 - size % 512) % 512));
  }
  return out + '\x00'.repeat(1024);
}
export function tarUnpack(b) {
  if (b.length < 512 || b.slice(257, 262) !== 'ustar') return null;
  const out = []; let o = 0;
  while (o + 512 <= b.length) {
    const h = b.slice(o, o + 512); if (/^\x00*$/.test(h)) break;
    const name = h.slice(0, 100).replace(/\x00.*$/s, ''), size = parseInt(h.slice(124, 136).replace(/\x00.*$/s, '').trim() || '0', 8), type = h[156];
    const mode = parseInt(h.slice(100, 108).replace(/\x00.*$/s, '') || '644', 8);
    out.push({ name: name.replace(/\/$/, ''), dir: type === '5', mode, data: b.slice(o + 512, o + 512 + size) });
    o += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
export const hex2 = n => n.toString(16).padStart(2, '0');
export function xxdDump(b) {
  const L = [];
  for (let o = 0; o < b.length; o += 16) {
    const c = b.slice(o, o + 16); const g = [];
    for (let i = 0; i < c.length; i += 2) g.push(hex2(c.charCodeAt(i)) + (i + 1 < c.length ? hex2(c.charCodeAt(i + 1)) : ''));
    const asc = [...c].map(ch => { const x = ch.charCodeAt(0); return x >= 32 && x < 127 ? ch : '.'; }).join('');
    L.push(o.toString(16).padStart(8, '0') + ': ' + g.join(' ').padEnd(39) + '  ' + asc);
  }
  return L.join('\n') + (L.length ? '\n' : '');
}
export function xxdRev(t, plain) {
  if (plain) { const h = t.replace(/[^0-9a-fA-F]/g, ''); let r = ''; for (let i = 0; i + 1 < h.length; i += 2) r += String.fromCharCode(parseInt(h.slice(i, i + 2), 16)); return r; }
  const arr = [];
  for (const line of t.split('\n')) {
    const m = line.match(/^\s*([0-9a-fA-F]+):\s?(.*)$/); if (!m) continue;
    let off = parseInt(m[1], 16); const hx = m[2].slice(0, 40).split('  ')[0].replace(/\s/g, '');
    for (let i = 0; i + 1 < hx.length; i += 2) { const v = parseInt(hx.slice(i, i + 2), 16); if (isNaN(v)) break; arr[off++] = v; }
  }
  let r = ''; for (let i = 0; i < arr.length; i++) r += String.fromCharCode(arr[i] || 0); return r;
}

// --- MD5 su stringa di byte ---
export function md5(s) {
  const K = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  const n = s.length, words = new Array(((n + 8) >> 6) + 1 << 4).fill(0);
  for (let i = 0; i < n; i++) words[i >> 2] |= (s.charCodeAt(i) & 255) << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8); words[words.length - 2] = n * 8;
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
  for (let j = 0; j < words.length; j += 16) {
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f, g; const r = i >> 4;
      if (r === 0) { f = (b & c) | (~b & d); g = i; } else if (r === 1) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; } else if (r === 2) { f = b ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const t = d; d = c; c = b; const x = (a + f + K[i] + words[j + g]) | 0, sh = S[r * 4 + i % 4];
      b = (b + ((x << sh) | (x >>> (32 - sh)))) | 0; a = t;
    }
    a0 = (a0 + a) | 0; b0 = (b0 + b) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
  }
  return [a0, b0, c0, d0].map(v => { let h = ''; for (let i = 0; i < 4; i++) h += hex2((v >>> (i * 8)) & 255); return h; }).join('');
}

// --- diff di righe (LCS) ---
export function diffOps(a, b) {
  let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0; while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const A = a.slice(p, a.length - s), Bm = b.slice(p, b.length - s), n = A.length, m = Bm.length;
  const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = A[i] === Bm[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const ops = []; for (let i = 0; i < p; i++) ops.push([' ', a[i]]);
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === Bm[j]) { ops.push([' ', A[i]]); i++; j++; }
    else if (j < m && (i >= n || T[i][j + 1] >= T[i + 1][j])) { ops.push(['+', Bm[j]]); j++; }
    else { ops.push(['-', A[i]]); i++; }
  }
  for (let k = a.length - s; k < a.length; k++) ops.push([' ', a[k]]);
  return ops;
}
// formato "normale" di diff (42c42 / < / --- / >)
export function diffNormal(a, b) {
  const ops = diffOps(a, b), out = []; let i = 0, j = 0, k = 0;
  while (k < ops.length) {
    if (ops[k][0] === ' ') { i++; j++; k++; continue; }
    const del = [], add = []; const si = i, sj = j;
    while (k < ops.length && ops[k][0] !== ' ') { if (ops[k][0] === '-') { del.push(ops[k][1]); i++; } else { add.push(ops[k][1]); j++; } k++; }
    const r = (s, n) => n <= 1 ? String(s + 1) : (s + 1) + ',' + (s + n);
    if (del.length && add.length) out.push(r(si, del.length) + 'c' + r(sj, add.length));
    else if (del.length) out.push(r(si, del.length) + 'd' + sj);
    else out.push(si + 'a' + r(sj, add.length));
    for (const l of del) out.push('< ' + l);
    if (del.length && add.length) out.push('---');
    for (const l of add) out.push('> ' + l);
  }
  return out;
}
export function diffUnified(a, b, ctx = 3) {
  const ops = diffOps(a, b); if (!ops.some(o => o[0] !== ' ')) return [];
  const out = []; let k = 0;
  const pos = []; { let i = 0, j = 0; for (const o of ops) { pos.push([i, j]); if (o[0] !== '+') i++; if (o[0] !== '-') j++; } }
  while (k < ops.length) {
    while (k < ops.length && ops[k][0] === ' ') k++;
    if (k >= ops.length) break;
    let st = Math.max(0, k - ctx), en = k;
    while (true) { while (en < ops.length && ops[en][0] !== ' ') en++; let q = en; while (q < ops.length && ops[q][0] === ' ' && q - en < ctx * 2) q++; if (q < ops.length && ops[q][0] !== ' ' && q - en < ctx * 2) { en = q; continue; } en = Math.min(ops.length, en + ctx); break; }
    const h = ops.slice(st, en); const [i0, j0] = pos[st];
    const na = h.filter(o => o[0] !== '+').length, nb = h.filter(o => o[0] !== '-').length;
    out.push('@@ -' + (na ? i0 + 1 : i0) + ',' + na + ' +' + (nb ? j0 + 1 : j0) + ',' + nb + ' @@');
    for (const o of h) out.push(o[0] + o[1]);
    k = en;
  }
  return out;
}
