// Percorso WEB HACKING: 10 laboratori simulati (azienda inventata "Velieri Impianti").
// Ogni lab ha: kind (per l'interfaccia), testo, e una funzione attempt(a) pura che valuta
// il tentativo e ritorna {out, ok, flag}. Niente codice utente eseguito davvero.
// sol = esempio di tentativo risolutivo (usato dai test). hints/solText per l'aiuto.

const FLAG = s => 'FLAG{' + s + '}';
const esc = s => String(s);

// --- mini-interprete della clausola WHERE per la SQL injection ---
// Valuta espressioni del tipo usato nei login: AND/OR, =, quote, commenti -- e #.
function evalWhere(expr) {
  let s = expr.replace(/\/\*.*?\*\//g, ' ');
  const cut = s.search(/--|\#/); if (cut >= 0) s = s.slice(0, cut);
  s = s.trim().replace(/;+\s*$/, '');
  if (!s) return { ok: true }; // niente condizione dopo il commento = sempre vero
  // tokenizza
  const toks = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'") { let j = i + 1, v = ''; while (j < s.length) { if (s[j] === "'" && s[j + 1] === "'") { v += "'"; j += 2; continue; } if (s[j] === "'") break; v += s[j++]; } if (j >= s.length) return { err: 'virgoletta non chiusa' }; toks.push({ t: 'str', v }); i = j + 1; continue; }
    if (/[0-9]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; toks.push({ t: 'num', v: s.slice(i, j) }); i = j; continue; }
    if (c === '=' ) { toks.push({ t: 'op', v: '=' }); i++; continue; }
    if (c === '(' || c === ')') { toks.push({ t: c }); i++; continue; }
    const m = s.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/); if (m) { toks.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
    if (s.slice(i, i + 2) === '!=' || s.slice(i, i + 2) === '<>') { toks.push({ t: 'op', v: '!=' }); i += 2; continue; }
    i++;
  }
  // parser: OR > AND > comparazione/atomo
  let p = 0;
  const peek = () => toks[p];
  const kw = w => peek() && peek().t === 'id' && peek().v.toUpperCase() === w;
  function atom() {
    const t = peek();
    if (!t) return { val: false };
    if (t.t === '(') { p++; const e = orE(); if (peek() && peek().t === ')') p++; return e; }
    if (kw('NOT')) { p++; const a = atom(); return { val: !truthy(a), cmp: false }; }
    p++; return t;
  }
  function cmpE() {
    let a = atom();
    if (peek() && peek().t === 'op') { const op = peek().v; p++; const b = atom(); const eq = cmpEq(a, b); return { val: op === '=' ? eq : !eq, cmp: true }; }
    return a;
  }
  function andE() { let a = cmpE(); while (kw('AND')) { p++; const b = cmpE(); a = { val: truthy(a) && truthy(b), cmp: true }; } return a; }
  function orE() { let a = andE(); while (kw('OR')) { p++; const b = andE(); a = { val: truthy(a) || truthy(b), cmp: true }; } return a; }
  const valStr = x => x && x.t === 'str' ? x.v : x && x.t === 'num' ? x.v : x && x.t === 'id' ? '\x00col:' + x.v : '';
  // confronto: col-utente = 'nome' è vero se l'utente esiste (nel login reale la riga c'è)
  const USERS = ['admin', 'davide', 'mario', 'root', 'fornitore'];
  const cmpEq = (a, b) => {
    const isCol = x => x && x.t === 'id';
    const colName = x => x.v.toLowerCase().replace(/^.*\./, '');
    if (isCol(a) !== isCol(b)) {
      const col = isCol(a) ? a : b, lit = isCol(a) ? b : a;
      const name = colName(col);
      if (/^(user|username|utente|nome|login)$/.test(name)) return lit.t === 'str' && USERS.includes(lit.v.toLowerCase());
      return false; // colonna pass o sconosciuta: l'attaccante non ne conosce il valore
    }
    if (isCol(a) && isCol(b)) return colName(a) === colName(b);
    return valStr(a) === valStr(b);
  };
  const truthy = x => { if (x && 'val' in x) return !!x.val; if (x && x.t === 'num') return x.v !== '0'; if (x && x.t === 'str') return x.v !== '' && x.v !== '0'; return false; };
  const e = orE();
  return { ok: truthy(e) };
}

export default [
  {
    id: 'sqli', title: 'SQL injection nel login', vuln: 'SQL injection', kind: 'login',
    flag: FLAG('login_senza_password'),
    brief: 'Il portale fornitori di Velieri Impianti ha un login scritto male. Entra come amministratore senza conoscere la password.',
    theory: '<p>Se un sito costruisce la query infilando dentro quello che scrivi, puoi cambiarne il senso. La query qui è:<br><code>SELECT * FROM utenti WHERE user=\'<i>NOME</i>\' AND pass=\'<i>PW</i>\'</code></p><p>Chiudendo tu la virgoletta e aggiungendo <code>OR \'1\'=\'1\'</code> rendi la condizione sempre vera; con <code>--</code> commenti il resto.</p>',
    // a = {user, pass}
    attempt(a) {
      const user = a.user ?? '', pass = a.pass ?? '';
      const query = "SELECT * FROM utenti WHERE user='" + user + "' AND pass='" + pass + "'";
      const where = query.slice(query.indexOf('WHERE') + 6);
      const r = evalWhere(where);
      let out = 'Query eseguita:\n' + query + '\n\n';
      if (r.err) return { out: out + 'Errore SQL: ' + r.err + ' (ma un errore è già un indizio...)', ok: false };
      // credenziali vere note? (nessuno le conosce). L'iniezione deve rendere vero il WHERE senza pass corretta.
      if (user === 'admin' && pass === 'Trec3nto!Velieri') return { out: out + 'Accesso riuscito (hai indovinato la password vera!).', ok: true, flag: this.flag };
      if (r.ok) return { out: out + '→ La condizione è sempre vera: il database restituisce la prima riga (admin).\nBenvenuto, admin.\n' + this.flag, ok: true, flag: this.flag };
      return { out: out + 'Login fallito: utente o password errati.', ok: false };
    },
    sol: { user: "admin' -- ", pass: 'qualsiasi' },
    solText: "Nel campo utente scrivi:  admin' -- \n(con uno spazio dopo i trattini). La password viene commentata via.\nIn alternativa:  ' OR '1'='1' -- ",
    hints: ['La query mette il tuo testo tra virgolette. Cosa succede se ne scrivi una tu?', "Chiudi la virgoletta e commenta il resto: admin' -- ", "Oppure rendi vera la condizione: ' OR '1'='1' -- "]
  },
  {
    id: 'idor', title: 'IDOR: fatture altrui', vuln: 'IDOR (riferimento diretto)', kind: 'url',
    flag: FLAG('fattura_non_mia'),
    brief: 'Dopo il login vedi la tua fattura all\'indirizzo /fattura?id=1004. Le fatture sono numerate. Quella dell\'amministratore nasconde la flag.',
    theory: '<p>IDOR = il sito mostra una risorsa in base a un id nell\'URL, senza controllare se è tua. Cambiando l\'id vedi i dati di altri.</p><p>Qui la tua è <code>id=1004</code>. Prova altri numeri.</p>',
    base: '/fattura?id=',
    attempt(a) {
      const m = String(a.url || '').match(/id=(\d+)/); if (!m) return { out: 'URL non valido. Usa /fattura?id=NUMERO', ok: false };
      const id = +m[1];
      const data = { 1004: 'Fattura 1004 — Davide D. — € 1.250,00 (la tua)', 1001: 'Fattura 1001 — Mario B. — € 980,00', 1000: 'Fattura 1000 — AMMINISTRATORE — nota interna: ' + this.flag };
      if (data[id]) return { out: data[id], ok: id === 1000, flag: id === 1000 ? this.flag : null };
      if (id >= 1000 && id <= 1004) return { out: 'Fattura ' + id + ' — cliente generico — importo vario', ok: false };
      return { out: '404 — nessuna fattura con questo id.', ok: false };
    },
    sol: { url: '/fattura?id=1000' },
    solText: 'Cambia l\'id nell\'URL: /fattura?id=1000 (l\'amministratore è spesso il primo utente).',
    hints: ['La tua è 1004. Gli id più bassi sono più vecchi.', 'L\'amministratore di solito è tra i primi account creati.', 'Prova /fattura?id=1000']
  },
  {
    id: 'hidden', title: 'Campi nascosti nel sorgente', vuln: 'Dati sensibili nel sorgente', kind: 'source',
    flag: FLAG('sconto_nascosto'),
    brief: 'La pagina dell\'ordine applica uno sconto solo con un codice "interno". Il codice è nel sorgente della pagina.',
    theory: '<p>Il browser scarica tutto il codice HTML della pagina, compresi i campi <code>hidden</code> e i commenti lasciati dagli sviluppatori. "Nascosto" a schermo non vuol dire segreto.</p>',
    source: '<form action="/ordine" method="post">\n  <input type="text" name="prodotto" value="Pallet EPAL">\n  <!-- TODO: togliere prima di andare in produzione -->\n  <input type="hidden" name="codice_sconto" value="' + FLAG('sconto_nascosto') + '">\n  <input type="hidden" name="sconto_max" value="90">\n  <button>Conferma</button>\n</form>',
    attempt(a) {
      const v = String(a.code || '').trim();
      if (v === this.flag) return { out: 'Codice accettato! Sconto interno applicato.', ok: true, flag: this.flag };
      return { out: v ? 'Codice non valido.' : 'Apri "Vedi sorgente" e cerca i campi hidden e i commenti.', ok: false };
    },
    sol: { code: FLAG('sconto_nascosto') },
    solText: 'Apri "Vedi sorgente": c\'è un input hidden name="codice_sconto". Il suo value è la flag.',
    hints: ['Usa il tasto "Vedi sorgente".', 'Cerca input type="hidden" e i commenti <!-- ... -->', 'Il value di codice_sconto è la flag.']
  },
  {
    id: 'cookie', title: 'Cookie manomesso', vuln: 'Fiducia nei cookie', kind: 'cookie',
    flag: FLAG('ruolo_admin_via_cookie'),
    brief: 'Il sito ricorda chi sei in un cookie. Si fida di quello che c\'è scritto. Diventa admin.',
    theory: '<p>I cookie sono dati salvati dal browser e rimandati al sito. Se il sito ci scrive il ruolo (<code>role=user</code>) e si fida, puoi cambiarlo tu dagli strumenti sviluppatore.</p>',
    cookies: { session: 'a1b2c3', role: 'user', utente: 'davide' },
    attempt(a) {
      const c = a.cookies || {};
      if ((c.role || '').toLowerCase() === 'admin') return { out: 'Pannello amministratore sbloccato.\n' + this.flag, ok: true, flag: this.flag };
      return { out: 'Area utente normale. Ruolo attuale: ' + (c.role || '(nessuno)') + '.', ok: false };
    },
    sol: { cookies: { session: 'a1b2c3', role: 'admin', utente: 'davide' } },
    solText: 'Negli "Strumenti sviluppatore" cambia il cookie role da "user" ad "admin" e ricarica.',
    hints: ['Apri il pannello Strumenti sviluppatore (cookie).', 'C\'è un cookie role=user.', 'Cambialo in role=admin.']
  },
  {
    id: 'robots', title: 'robots.txt e cartelle nascoste', vuln: 'Risorse non collegate', kind: 'url',
    flag: FLAG('area_riservata_trovata'),
    brief: 'Niente link alla pagina giusta. Ma robots.txt dice ai motori cosa NON indicizzare: un ottimo elenco di cose interessanti.',
    theory: '<p><code>/robots.txt</code> elenca i percorsi che il sito chiede ai motori di non indicizzare. Spesso include proprio le aree riservate. Non è una protezione: chiunque lo legge.</p>',
    base: '/',
    attempt(a) {
      const u = String(a.url || '').trim();
      if (/\/robots\.txt$/.test(u)) return { out: 'User-agent: *\nDisallow: /tmp/\nDisallow: /vecchio-backup/\nDisallow: /area-riservata-2026/\nDisallow: /cgi-bin/', ok: false };
      if (/\/area-riservata-2026\/?$/.test(u)) return { out: 'Area riservata 2026 — documenti di collaudo\nnota: ' + this.flag, ok: true, flag: this.flag };
      if (/\/vecchio-backup\/?$/.test(u)) return { out: 'Index of /vecchio-backup/ — (vuota)', ok: false };
      if (/\/(tmp|cgi-bin)\/?$/.test(u)) return { out: '403 Forbidden', ok: false };
      return { out: 'Home di Velieri Impianti. Nessun link utile qui. (Prova /robots.txt)', ok: false };
    },
    sol: { url: '/area-riservata-2026/' },
    solText: 'Apri /robots.txt, leggi i Disallow e visita /area-riservata-2026/',
    hints: ['Vai su /robots.txt', 'Guarda le righe Disallow: sono percorsi nascosti.', 'Visita /area-riservata-2026/']
  },
  {
    id: 'traversal', title: 'Path traversal', vuln: 'Attraversamento di directory', kind: 'url',
    flag: FLAG('radice_del_filesystem'),
    brief: 'La pagina mostra manuali con /download?file=manuale.pdf. E se chiedessi un file fuori dalla cartella?',
    theory: '<p>Se il server apre il file che gli chiedi senza controllare, con <code>../</code> risali di cartella e leggi file di sistema come <code>/etc/passwd</code>.</p>',
    base: '/download?file=',
    attempt(a) {
      const m = String(a.url || '').match(/file=([^&]*)/); if (!m) return { out: 'Usa /download?file=NOME', ok: false };
      const f = decodeURIComponent(m[1]);
      if (/(\.\.\/){2,}etc\/passwd/.test(f) || f.replace(/^\/+/, '') === 'etc/passwd' || /\.\.(\/|%2f)+.*passwd/i.test(f)) return { out: 'root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin\nvelieri:x:1000:1000:App Velieri:/home/velieri:/bin/bash\n# commento del sistemista: ' + this.flag, ok: true, flag: this.flag };
      if (/manuale.*\.pdf/.test(f)) return { out: '%PDF-1.4 ... (manuale regolare, nessuna flag)', ok: false };
      if (f.includes('..')) return { out: 'File non trovato lungo quel percorso. Quante cartelle devi risalire?', ok: false };
      return { out: 'File non trovato.', ok: false };
    },
    sol: { url: '/download?file=../../../etc/passwd' },
    solText: 'Chiedi un file di sistema risalendo le cartelle: /download?file=../../../etc/passwd',
    hints: ['I documenti stanno in una sottocartella: devi risalire con ../', 'Il bersaglio classico è /etc/passwd', 'Prova /download?file=../../../etc/passwd']
  },
  {
    id: 'cmdi', title: 'Command injection nel "ping"', vuln: 'Iniezione di comandi', kind: 'field',
    flag: FLAG('comando_iniettato'),
    brief: 'Lo strumento di rete esegue "ping INDIRIZZO". Se mette il tuo testo nel comando di sistema, puoi aggiungerne un altro.',
    theory: '<p>Il server fa qualcosa come <code>ping -c1 INDIRIZZO</code>. Con <code>;</code> o <code>&&</code> o <code>|</code> concateni un secondo comando: <code>8.8.8.8; cat flag.txt</code>.</p>',
    label: 'Indirizzo da pingare',
    attempt(a) {
      const v = String(a.value || '');
      const cmd = 'ping -c1 ' + v;
      let out = '$ ' + cmd + '\n';
      const host = v.split(/[;&|]/)[0].trim();
      out += 'PING ' + (host || '?') + ': 64 bytes, tempo=11.4 ms\n';
      const inj = v.match(/[;&|]+\s*(.+)$/);
      if (inj) { const extra = inj[1].trim();
        if (/\bcat\b.*flag/.test(extra) || /\bcat\b.*\/.*flag/.test(extra)) return { out: out + '\n(secondo comando: ' + extra + ')\n' + this.flag, ok: true, flag: this.flag };
        if (/\bls\b/.test(extra)) return { out: out + '\n(secondo comando: ' + extra + ')\nflag.txt  index.php  ping.php', ok: false };
        if (/\bwhoami\b/.test(extra)) return { out: out + '\n(secondo comando: ' + extra + ')\nwww-data', ok: false };
        return { out: out + '\n(secondo comando eseguito: ' + extra + ')', ok: false };
      }
      return { out, ok: false };
    },
    sol: { value: '8.8.8.8; cat flag.txt' },
    solText: 'Nel campo scrivi:  8.8.8.8; cat flag.txt\n(prima un ; ls per vedere i file, poi cat flag.txt)',
    hints: ['Il tuo testo finisce dentro un comando di shell.', 'Aggiungi un secondo comando con ;  — prova 8.8.8.8; ls', 'Poi 8.8.8.8; cat flag.txt']
  },
  {
    id: 'xss', title: 'XSS riflesso', vuln: 'Cross-site scripting', kind: 'field',
    flag: FLAG('script_riflesso'),
    brief: 'La ricerca rimanda a schermo quello che scrivi, senza ripulirlo: "Nessun risultato per: TUO TESTO". Fai eseguire uno script (simulato).',
    theory: '<p>Se la pagina reinserisce il tuo testo nell\'HTML senza filtrarlo, puoi iniettare <code>&lt;script&gt;</code> o un attributo come <code>onerror</code>. Qui l\'effetto è simulato: non viene eseguito codice vero.</p>',
    label: 'Cerca nel catalogo',
    attempt(a) {
      const v = String(a.value || '');
      const page = '<p>Nessun risultato per: ' + v + '</p>';
      let out = 'La pagina genera:\n' + page + '\n\n';
      const has = /<script[\s>]/i.test(v) || /on\w+\s*=/i.test(v) || /<img[^>]+onerror/i.test(v) || /javascript:/i.test(v) || /<svg[^>]+onload/i.test(v);
      if (has) return { out: out + '→ Il browser interpreterebbe il tuo codice come parte della pagina.\n[ALERT SIMULATO] ' + this.flag, ok: true, flag: this.flag };
      if (v.includes('<') || v.includes('>')) return { out: out + '→ I tag passano, ma non c\'è ancora codice eseguibile. Serve uno <script> o un gestore come onerror.', ok: false };
      return { out: out + '→ Testo normale, nessuno script.', ok: false };
    },
    sol: { value: '<script>alert(1)</script>' },
    solText: 'Scrivi nel campo:  <script>alert(1)</script>\noppure  <img src=x onerror=alert(1)>',
    hints: ['Il tuo testo finisce dentro l\'HTML senza filtri.', 'Prova a inserire un tag: <b>ciao</b> passa?', 'Inietta codice: <script>alert(1)</script> o <img src=x onerror=alert(1)>']
  },
  {
    id: 'jwt', title: 'JWT con alg none', vuln: 'Token JWT manomesso', kind: 'jwt',
    flag: FLAG('token_contraffatto'),
    brief: 'Il tuo token ti identifica come utente. È un JWT: tre parti in base64. Falsificane uno da amministratore.',
    theory: '<p>Un JWT è <code>header.payload.firma</code>, header e payload sono base64 di JSON. Alcuni server accettano <code>"alg":"none"</code> (nessuna firma): basta cambiare il payload (es. <code>"role":"admin"</code>) e lasciare la firma vuota.</p>',
    token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjoiZGF2aWRlIiwicm9sZSI6InVzZXIifQ.firma_valida_segreta',
    attempt(a) {
      const dec = s => { try { return JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return null; } };
      const parts = String(a.token || '').split('.');
      if (parts.length < 2) return { out: 'Token non valido: servono almeno header.payload', ok: false };
      const head = dec(parts[0]), body = dec(parts[1]);
      if (!head || !body) return { out: 'Header o payload non sono base64 di JSON valido.', ok: false };
      let out = 'Header:  ' + JSON.stringify(head) + '\nPayload: ' + JSON.stringify(body) + '\n\n';
      const alg = (head.alg || '').toLowerCase();
      if (body.role === 'admin') {
        if (alg === 'none') return { out: out + 'alg=none: il server non verifica la firma. Accesso come admin.\n' + this.flag, ok: true, flag: this.flag };
        if (parts[2] && parts[2] === 'firma_valida_segreta') return { out: out + 'Firma valida ma non puoi conoscerla.', ok: false };
        return { out: out + 'role=admin ma la firma (alg=' + (head.alg || '?') + ') non torna: il server rifiuta.', ok: false };
      }
      return { out: out + 'Token valido, ma sei "' + (body.role || '?') + '", non admin.', ok: false };
    },
    sol: { token: 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJ1c2VyIjoiZGF2aWRlIiwicm9sZSI6ImFkbWluIn0.' },
    solText: 'Decodifica il payload (base64), cambia "role":"user" in "admin", metti "alg":"none" nell\'header e lascia la firma vuota (header.payload.)',
    hints: ['Le prime due parti del token sono base64 di JSON: decodificale.', 'Cambia nel payload il ruolo in admin.', 'Metti "alg":"none" nell\'header e lascia la terza parte vuota: header.payload.']
  },
  {
    id: 'clientside', title: 'Validazione solo lato client', vuln: 'Controllo solo nel browser', kind: 'field',
    flag: FLAG('prezzo_deciso_dal_client'),
    brief: 'Il carrello blocca sconti sopra il 10% con un controllo JavaScript nel browser. Ma il prezzo lo decidi tu, prima di inviarlo.',
    theory: '<p>Se il controllo è solo nel browser (JavaScript), puoi aggirarlo: disabilitare lo script, o inviare direttamente la richiesta con i valori che vuoi. Il server deve ricontrollare sempre.</p>',
    label: 'Prezzo da inviare al server (€)',
    attempt(a) {
      const v = parseFloat(a.value);
      if (isNaN(v)) return { out: 'Inserisci un prezzo (numero).', ok: false };
      const listino = 1000;
      if (v >= listino * 0.9) return { out: 'Ordine accettato a € ' + v.toFixed(2) + ' (sconto entro il 10%).', ok: false };
      if (v <= 0) return { out: 'Il server rifiuta prezzi nulli o negativi (questo lo controlla davvero).', ok: false };
      return { out: 'Ordine accettato a € ' + v.toFixed(2) + ' — il server si è fidato del client!\n' + this.flag, ok: true, flag: this.flag };
    },
    sol: { value: '1' },
    solText: 'Il controllo è solo nel browser: invia un prezzo basso, es. 1. Il server non ricontrolla.',
    hints: ['Il limite del 10% è imposto solo dal JavaScript della pagina.', 'Tu invii il prezzo direttamente: mettine uno sotto il 90% del listino.', 'Prova a inviare 1']
  },
];
