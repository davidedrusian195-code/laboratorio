// Percorso TERMINALE LINUX: 38 livelli in stile "wargame". Testi e password originali.
// Nel livello N sei l'utente livelloN e cerchi la password di livello(N+1).
const L = ['xhAYFP2MGj6m', 'PZMmsX9BZrEo', 'ZMvaoAfimbNA', 'nUT3LhCnwNFB', '7SnoNaNpk2QJ', 'Av2EDeRQgsTq', 'hL2AyQ5YMiX6', 'MRu6HCuoGYtr', 'quJrDgV7y6os', 'moiRBT5Q9PcT', 'mnRcTRL4MDcH', 'iaXVUf4sz2qE', 'urGmcaxYdSce', 'uydxYEhqW5cq', 'r6AWEKs2V3t9', 'QsrLeuBjzPhm', 'YP69Ec5X8zAa', 'fNq8LmH4CQdW', 'xhoBvjFjDvHQ', 'V2CySaexgxrg', 'VyB3EoSuGDF7', 'S6vQ4XYKrMTn', 'nuBtdnanjgSC', 'kgNvCoTECD4F', '3xVEAy8KYkTf', 'vwfb4xc8wti5', 'YtC28WEXz23F', 'bb7Dk2zYnzgv', 'okB4Z6Z4TCNR', 'z5pP489iwprP', '6JJXrYFJUCSZ', 'Dfpay8H3HESt', 'DZR8eDy3ULsS', 'wfavVWqYBFCU', 'nPztXZVCFMzq', 'uLFQb9xnh6JS', 'KMiEqiqNBFLM', 'HqgopebXrmDU'];
export const PASS = ['livello0', ...L];
const MANUT = 'vCdk2eu3kvMc';
const HASH29 = '__md5__'; // calcolato in setup
const AUTH = 'Giulia Conti <g.conti@velieri-impianti.example>', AUTH2 = 'Marco Ferri <m.ferri@velieri-impianti.example>';
const WORDS = ['valvola', 'motore', 'sensore', 'quadro', 'relè', 'inverter', 'encoder', 'fusibile', 'cavo', 'nastro', 'pallet', 'robot', 'pompa', 'fotocellula', 'contattore', 'PLC', 'HMI', 'morsetto', 'sezionatore', 'riduttore'];
const nojunk = w => n => w.junk(n).replace(/[=]/g, '\x00');
const gitUser = (w, n) => { w.user('livello' + n + '-git', { uid: 12000 + n, pass: w.pass, home: '/home/livello' + n + '-git', shell: '/usr/bin/git-shell', gecos: 'Repository livello ' + n }); w.dir('/home/livello' + n + '-git', { own: 'livello' + n + '-git', mode: 0o700 }); return 'ssh://livello' + n + '-git@localhost/home/livello' + n + '-git/repo'; };
const cloneSol = n => ['mkdir /tmp/git' + n, 'cd /tmp/git' + n, 'git clone ssh://livello' + n + '-git@localhost/home/livello' + n + '-git/repo', PASS[n], 'cd repo'];

export default [
  {
    title: 'Primo contatto', cmds: ['ls', 'cat', 'pwd', 'cd'],
    theory: '<p>Su Linux quasi tutto è un file. <code>ls</code> elenca cosa c\'è nella cartella in cui sei, <code>cat nomefile</code> ne stampa il contenuto, <code>pwd</code> ti dice dove sei.</p><p>Come nei wargame: in ogni livello trovi la password dell\'utente del livello dopo. La scrivi nel campo sotto il terminale, oppure entri con <code>su livello1</code>.</p>',
    goal: 'La password di livello1 è in un file nella tua cartella home.',
    setup: w => { w.file('readme', 'Benvenuto nel laboratorio, Davide.\n\nOgni livello funziona così: trovi la password dell\'utente del livello successivo\ne la usi per andare avanti (campo sotto il terminale, oppure: su livello1).\n\nLa password di livello1 è: ' + w.next + '\n'); },
    sol: ['ls', 'cat readme'], steps: ['Scrivi ls e premi invio: vedi i file della cartella.', 'C\'è un file chiamato readme: leggilo con cat readme.'],
    explain: 'ls mostra i nomi, cat il contenuto. Sono i due comandi che userai di più in assoluto.'
  },
  {
    title: 'Il file che si chiama -', cmds: ['./'],
    theory: '<p>Molti comandi leggono il trattino <code>-</code> come "leggi dalla tastiera" (standard input), non come nome di file.</p><p>Per indicare un file con un nome strano dai il percorso: <code>./</code> vuol dire "nella cartella corrente".</p>',
    goal: 'La password è nel file chiamato - (un trattino).',
    setup: w => { w.file('-', w.next + '\n'); },
    sol: ['cat ./-'], steps: ['Prova cat - e leggi il messaggio.', 'Indica il percorso completo: ./ davanti al nome.'],
    explain: 'Con ./- il trattino diventa parte di un percorso e cat non lo scambia per lo standard input.'
  },
  {
    title: 'Spazi nel nome', cmds: ['"..."', '\\ ', 'Tab'],
    theory: '<p>La shell separa gli argomenti con gli spazi: <code>cat note del turno</code> cerca tre file diversi.</p><p>Per un nome con spazi usa le virgolette <code>"..."</code> o metti <code>\\</code> prima di ogni spazio. Il tasto <kbd>Tab</kbd> completa il nome al posto tuo.</p>',
    goal: 'La password è nel file con gli spazi nel nome.',
    setup: w => { w.file('note del turno di notte', 'Turno chiuso alle 6:00. Linea 3 ferma per cambio formato.\nPassword per livello3: ' + w.next + '\n'); },
    sol: ['cat "note del turno di notte"'], steps: ['ls ti mostra il nome completo, tra apici.', 'Scrivi cat "note e premi Tab, oppure scrivi tutto tra virgolette.'],
    explain: 'Le virgolette tengono insieme le parole in un solo argomento. Tab fa lo stesso lavoro aggiungendo le \\ dove servono.'
  },
  {
    title: 'File nascosti', cmds: ['ls -a', 'cd ..'],
    theory: '<p>I file il cui nome inizia con un punto sono nascosti: <code>ls</code> da solo non li mostra, <code>ls -a</code> sì.</p><p><code>cd cartella</code> entra in una cartella, <code>cd ..</code> torna su di un livello, <code>cd</code> da solo ti riporta a casa.</p>',
    goal: 'La password è nella cartella cantiere.',
    setup: w => { w.dir('cantiere'); w.file('cantiere/.backup_config', '# configurazione backup del quadro QE-04\nhost=192.168.10.4\nutente=livello4\npassword=' + w.next + '\n'); },
    sol: ['cd cantiere', 'ls -a', 'cat .backup_config'], steps: ['cd cantiere e poi ls: sembra vuota.', 'ls -a mostra anche i file che iniziano con il punto.'],
    explain: 'I file "punto" non sono protetti, sono solo fuori vista. Le configurazioni stanno spesso lì.'
  },
  {
    title: 'Uno su dieci', cmds: ['file', '*'],
    theory: '<p>Non tutti i file contengono testo: molti sono dati binari e a schermo sembrano spazzatura.</p><p><code>file nome</code> ti dice di che tipo è un file. L\'asterisco <code>*</code> vale "tutti i nomi": <code>file ./registri/*</code> li controlla tutti insieme.</p>',
    goal: 'Nella cartella registri ci sono dieci file: solo uno è testo leggibile.',
    setup: w => { w.dir('registri'); for (let i = 0; i < 10; i++) { const n = 'registri/-registro0' + i; if (i === 7) w.file(n, w.next + '\n'); else w.raw(n, '\xff' + w.junk(50 + Math.floor(w.R() * 80))); } },
    sol: ['file ./registri/*', 'cat ./registri/-registro07'], steps: ['I nomi iniziano con il trattino: ricordati di ./', 'file ./registri/* e cerca quello che risulta "ASCII text".'],
    explain: 'file guarda i primi byte del contenuto, non il nome. Per i nomi con il trattino il percorso ./ resta indispensabile anche con *.'
  },
  {
    title: 'Cercare per nome', cmds: ['find', '-name'],
    theory: '<p><code>find PERCORSO -name "MODELLO"</code> cerca file per nome in tutte le sottocartelle. Il modello va tra virgolette, così l\'asterisco lo legge find e non la shell.</p><p>Esempio: <code>find . -name "*.txt"</code> trova tutti i .txt da qui in giù.</p>',
    goal: 'Sotto progetti c\'è un file di backup che finisce con .bak: contiene la password.',
    setup: w => {
      const F = ['programma_v3.ACD', 'ricette.csv', 'schema_quadro.pdf', 'note.txt', 'backup.txt', 'bak_vecchi.txt', 'allarmi.csv', 'parametri.json'];
      for (const l of ['linea1', 'linea2', 'linea3']) for (const s of ['plc', 'hmi', 'inverter', 'documenti']) { w.dir('progetti/' + l + '/' + s); for (let i = 0; i < 3; i++) w.file('progetti/' + l + '/' + s + '/' + w.pick(F), 'contenuto di prova ' + w.rs(8) + '\n'); }
      w.dir('progetti/linea3/plc/vecchio'); w.file('progetti/linea3/plc/vecchio/config_plc.bak', '# copia di sicurezza della configurazione\nIP=192.168.3.10\nslot=0\npassword_livello6=' + w.next + '\n');
    },
    sol: ['find progetti -name "*.bak"', 'cat progetti/linea3/plc/vecchio/config_plc.bak'], steps: ['Aprire cartella per cartella è lento: chiedi a find.', 'find progetti -name "*.bak"'],
    explain: 'find visita tutto l\'albero e stampa i percorsi che rispettano il test. Le virgolette impediscono alla shell di espandere *.bak prima del tempo.'
  },
  {
    title: 'Cercare per dimensione', cmds: ['find -size', '-type', '! -executable'],
    theory: '<p>find ha tanti test da combinare: <code>-type f</code> (solo file), <code>-size 1033c</code> (esattamente 1033 byte: la c sta per byte), <code>-executable</code>.</p><p>Il punto esclamativo <code>!</code> nega il test che segue: <code>! -executable</code> = non eseguibile.</p>',
    goal: 'In magazzino c\'è un file leggibile, di 1033 byte, non eseguibile.',
    setup: w => {
      const names = ['voce-1', '.voce-2', 'voce 3', '-voce4', 'voce-5', '.voce-6'];
      for (let s = 0; s < 20; s++) { const d = 'magazzino/scaffale' + String(s).padStart(2, '0'); w.dir(d); for (const nm of names) { let sz = 100 + Math.floor(w.R() * 2900); if (sz === 1033) sz++; const exe = w.R() < 0.3; if (exe) w.raw(d + '/' + nm, '\xff' + w.junk(sz - 1), { mode: 0o750 }); else w.file(d + '/' + nm, w.rs(sz - 1) + '\n'); } }
      w.file('magazzino/scaffale13/.voce-2', w.next + '\n' + ' '.repeat(1033 - 14) + '\n');
      w.raw('magazzino/scaffale04/voce-5', '\xff' + w.junk(1032), { mode: 0o750 });
      w.file('magazzino/scaffale09/voce 3', w.rs(1032) + '\n', { mode: 0o750 });
    },
    sol: ['find magazzino -type f -size 1033c ! -executable', 'cat magazzino/scaffale13/.voce-2'], steps: ['Prova prima find magazzino -size 1033c: quanti file escono?', 'Aggiungi -type f e ! -executable per scartare quelli eseguibili.'],
    explain: 'Combinando i test find tiene solo i file che li rispettano tutti. -size senza c conterebbe blocchi da 512 byte.'
  },
  {
    title: 'Su tutto il server', cmds: ['find -user', '-group', '2>/dev/null'],
    theory: '<p>Ogni file ha un proprietario e un gruppo: <code>find / -user NOME -group GRUPPO</code> li cerca in tutto il disco.</p><p>Cercando da <code>/</code> escono tanti "Permesso negato": sono messaggi d\'errore (stderr). <code>2&gt;/dev/null</code> li butta via e lascia solo i risultati.</p>',
    goal: 'Da qualche parte sul server c\'è un file di proprietà dell\'utente livello8, del gruppo livello7, grande 13 byte.',
    setup: w => {
      w.dir('/var/cache/manutenzione'); w.file('/var/cache/manutenzione/turno.dat', w.next + '\n', { own: 'livello8', grp: 'livello7', mode: 0o640 });
      w.dir('/var/lib/plc'); w.file('/var/lib/plc/stato.dat', w.rs(12) + '\n', { own: 'livello8', grp: 'livello8', mode: 0o640 });
      w.dir('/opt/ricette'); w.file('/opt/ricette/r1.dat', w.rs(12) + '\n', { own: 'livello7', grp: 'livello7' });
      w.file('/var/backups/vecchio.dat', w.rs(39) + '\n', { own: 'livello8', grp: 'livello7' });
      w.dir('/var/lib/segreti', { own: 'root', mode: 0o700 }); w.dir('/opt/scada', { own: 'root', mode: 0o750 });
    },
    sol: ['find / -user livello8 -group livello7 -size 13c 2>/dev/null', 'cat /var/cache/manutenzione/turno.dat'], steps: ['Parti da find / -user livello8 e guarda quanti errori escono.', 'Aggiungi -group livello7 -size 13c e in fondo 2>/dev/null.'],
    explain: 'Il canale 2 è lo standard error. Redirigerlo su /dev/null (il "buco nero" di Linux) pulisce l\'output senza cambiare i risultati.'
  },
  {
    title: 'Ago nel pagliaio', cmds: ['grep', 'wc -l'],
    theory: '<p><code>grep parola file</code> stampa solo le righe che contengono quella parola. <code>wc -l file</code> conta le righe.</p><p>Con migliaia di righe leggere tutto con cat non serve: si filtra.</p>',
    goal: 'In data.txt la password è sulla riga con la parola "collaudo".',
    setup: w => { const l = []; for (let i = 0; i < 3000; i++) l.push(w.pick(WORDS) + '\t' + w.rs(12)); l[1847] = 'collaudo\t' + w.next; w.file('data.txt', l.join('\n') + '\n'); },
    sol: ['grep collaudo data.txt'], steps: ['wc -l data.txt: troppe righe per leggerle tutte.', 'grep collaudo data.txt'],
    explain: 'grep legge riga per riga e tiene quelle che corrispondono. Il modello è un\'espressione regolare, ma una parola semplice va benissimo.'
  },
  {
    title: 'Riga numero 1847', cmds: ['head', 'tail', '|'],
    theory: '<p><code>head -n N</code> tiene le prime N righe, <code>tail -n N</code> le ultime N. Il simbolo <code>|</code> (pipe) passa l\'uscita di un comando al successivo.</p><p>Quindi "prime 1847 righe, poi l\'ultima di queste" ti dà la riga 1847.</p>',
    goal: 'Il capoturno ha scritto: "la password è il codice alla riga 1847 di registro.log".',
    setup: w => { const ev = ['avvio ciclo', 'allarme termico', 'cambio formato', 'stop emergenza ripristinato', 'pallet scartato', 'lettura RFID ok', 'riarmo operatore']; const l = []; for (let i = 0; i < 2500; i++) { const t = 21600 + i * 13; const p = n => String(n).padStart(2, '0'); l.push('2026-11-2' + (1 + Math.floor(i / 900)) + ' ' + p(Math.floor(t / 3600) % 24) + ':' + p(Math.floor(t / 60) % 60) + ':' + p(t % 60) + ' PLC' + (1 + Math.floor(w.R() * 4)) + ' ' + w.pick(ev) + ' codice=' + w.rs(12)); } l[1846] = l[1846].replace(/codice=\w+/, 'codice=' + w.next); w.file('registro.log', l.join('\n') + '\n'); },
    sol: ['head -n 1847 registro.log | tail -n 1'], steps: ['grep non aiuta: tutte le righe hanno un codice.', 'head -n 1847 registro.log | tail -n 1'],
    explain: 'La pipe collega i comandi come i pezzi di una linea di produzione. In alternativa: sed -n 1847p registro.log.'
  },
  {
    title: 'L\'unico diverso', cmds: ['sort', 'uniq -u'],
    theory: '<p><code>sort</code> mette in ordine le righe, <code>uniq -u</code> tiene solo quelle che compaiono una volta.</p><p>uniq confronta solo righe vicine: per questo prima si ordina. Ricetta classica: <code>sort file | uniq -u</code>.</p>',
    goal: 'In data.txt ogni riga è ripetuta, tranne una: quella è la password.',
    setup: w => { const l = []; for (let i = 0; i < 140; i++) { const s = w.rs(12), k = 2 + Math.floor(w.R() * 3); for (let j = 0; j < k; j++) l.push(s); } l.push(w.next); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(w.R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } w.file('data.txt', l.join('\n') + '\n'); },
    sol: ['sort data.txt | uniq -u'], steps: ['Prova uniq -u data.txt: senza ordinare escono troppe righe.', 'sort data.txt | uniq -u'],
    explain: 'Dopo sort le copie sono una sotto l\'altra, e uniq -u può scartarle.'
  },
  {
    title: 'Stringhe nel binario', cmds: ['strings'],
    theory: '<p>Nei file binari ci sono spesso pezzi di testo leggibile: messaggi, percorsi, a volte credenziali.</p><p><code>strings file</code> estrae le sequenze di almeno 4 caratteri stampabili. Con una pipe verso grep trovi quello che ti serve.</p>',
    goal: 'La password è in data.bin, in una delle poche stringhe leggibili precedute da diversi "=".',
    setup: w => { const J = nojunk(w); w.raw('data.bin', J(900) + '=== firmware HMI v2.1 ===' + J(700) + '\x00=== password livello12' + J(800) + '\x00==== ' + w.next + '\x00' + J(1200)); },
    sol: ['strings data.bin | grep ==='], steps: ['cat data.bin mostra spazzatura, e grep da solo dice solo "il file binario corrisponde".', 'strings data.bin | grep ==='],
    explain: 'strings fa il lavoro di filtrare il rumore binario; grep poi isola le righe con ===.'
  },
  {
    title: 'Base64', cmds: ['base64 -d'],
    theory: '<p>Base64 non è cifratura: è un modo di scrivere dati qualsiasi con lettere, numeri, + e /. Spesso lo riconosci dall\'<code>=</code> in fondo.</p><p><code>base64 -d file</code> lo decodifica. Chiunque può farlo: non protegge niente.</p>',
    goal: 'Il contenuto di data.txt è scritto in base64.',
    setup: w => { w.file('data.txt', w.b64('La password di livello13 è ' + w.next + '\n') + '\n'); },
    sol: ['base64 -d data.txt'], steps: ['cat data.txt: finisce con =, indizio di base64.', 'base64 -d data.txt'],
    explain: 'In sicurezza base64 compare ovunque: cookie, token, allegati email, configurazioni. Va sempre provato.'
  },
  {
    title: 'Lettere ruotate', cmds: ['tr'],
    theory: '<p>ROT13 sposta ogni lettera di 13 posizioni: A diventa N, B diventa O. Applicato due volte torna il testo di partenza.</p><p><code>tr</code> sostituisce caratteri: <code>tr \'A-Za-z\' \'N-ZA-Mn-za-m\'</code> fa proprio ROT13. tr legge solo dalla pipe.</p>',
    goal: 'In data.txt tutte le lettere sono state ruotate di 13 posizioni.',
    setup: w => { w.file('data.txt', w.rot13('La password di livello14 è ' + w.next) + '\n'); },
    sol: ["cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'"], steps: ['Il testo sembra italiano storpiato: è ROT13.', "cat data.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m'"],
    explain: 'Il primo insieme dice quali caratteri cercare, il secondo con cosa sostituirli, posizione per posizione.'
  },
  {
    title: 'Dal dump ai byte', cmds: ['xxd -r', 'mkdir', 'mv', 'gunzip'],
    theory: '<p>Un hexdump mostra i byte in esadecimale. <code>xxd -r</code> fa il contrario: ricostruisce i byte veri. <code>&gt; file</code> salva l\'uscita in un file.</p><p>Lavora in una cartella tua sotto /tmp (<code>mkdir /tmp/qualcosa</code>). gunzip vuole un nome che finisce con .gz: rinomina con <code>mv</code>.</p>',
    goal: 'data.txt è l\'hexdump di un file compresso. Ricostruiscilo e aprilo.',
    setup: w => { w.file('data.txt', w.xxd(w.gz(w.B('La password di livello15 è ' + w.next + '\n'), 'dati.txt')), { raw: true }); },
    sol: ['mkdir /tmp/lavoro14', 'xxd -r data.txt > /tmp/lavoro14/dati', 'cd /tmp/lavoro14', 'file dati', 'mv dati dati.gz', 'gunzip dati.gz', 'cat dati'],
    steps: ['mkdir /tmp/lavoro14 e poi xxd -r data.txt > /tmp/lavoro14/dati', 'cd /tmp/lavoro14 e file dati: è compresso con gzip.', 'mv dati dati.gz, gunzip dati.gz, cat dati.'],
    explain: 'file riconosce il formato dalla "firma" iniziale (1f 8b per gzip). Scorciatoia: xxd -r data.txt | zcat.'
  },
  {
    title: 'Strati compressi', cmds: ['bunzip2', 'tar xf', 'cp'],
    theory: '<p>Un file può essere compresso più volte con formati diversi. Il metodo: <code>file</code> per capire il formato, decomprimi, ripeti.</p><p>gzip: <code>gunzip x.gz</code> · bzip2: <code>bunzip2 x</code> · tar: <code>tar xf x</code> (estrae i file contenuti).</p>',
    goal: 'archivio.bin è compresso a strati. Sbuccialo fino al testo.',
    setup: w => { const t8 = w.gz(w.B('La password di livello16 è ' + w.next + '\n'), 'dati8'); const b5 = w.bz(w.tar([{ name: 'dati8.bin', data: t8 }])); const g2 = w.gz(w.tar([{ name: 'dati5.bin', data: b5 }]), 'dati2'); w.raw('archivio.bin', w.bz(g2)); },
    sol: ['mkdir /tmp/strati15', 'cp archivio.bin /tmp/strati15/', 'cd /tmp/strati15', 'file archivio.bin', 'bunzip2 archivio.bin', 'file archivio.bin.out', 'mv archivio.bin.out dati2.gz', 'gunzip dati2.gz', 'file dati2', 'tar xf dati2', 'file dati5.bin', 'bunzip2 dati5.bin', 'file dati5.bin.out', 'tar xf dati5.bin.out', 'file dati8.bin', 'mv dati8.bin dati8.gz', 'gunzip dati8.gz', 'cat dati8'],
    steps: ['Copia il file in una cartella tua: mkdir /tmp/strati15 e cp archivio.bin /tmp/strati15/', 'Ciclo: file NOME → se bzip2: bunzip2 NOME · se gzip: mv NOME NOME.gz e gunzip · se tar: tar xf NOME.', 'Continua finché file dice ASCII o UTF-8 text.'],
    explain: 'È il lavoro tipico su un dump o un allegato sospetto: identificare il formato, mai fidarsi dell\'estensione.'
  },
  {
    title: 'Permessi', cmds: ['ls -l', 'chmod'],
    theory: '<p><code>ls -l</code> mostra i permessi: <code>-rw-r-----</code> = proprietario, gruppo, altri; r lettura, w scrittura, x esecuzione.</p><p>In ottale r=4, w=2, x=1: 640 = rw- r-- ---. Il proprietario può cambiarli con <code>chmod 600 file</code> o <code>chmod u+r file</code>.</p>',
    goal: 'La password è in protetto.txt, ma nessuno può leggerlo. Nemmeno tu… per ora.',
    setup: w => { w.file('protetto.txt', 'Password di livello17: ' + w.next + '\n', { mode: 0o000 }); },
    sol: ['ls -l', 'chmod u+r protetto.txt', 'cat protetto.txt'], steps: ['cat protetto.txt: Permesso negato. ls -l: ----------', 'Il file è tuo: chmod u+r protetto.txt'],
    explain: 'I permessi valgono anche per il proprietario, ma solo lui (o root) può cambiarli.'
  },
  {
    title: 'Cambio utente', cmds: ['su', 'whoami', 'exit'],
    theory: '<p><code>su NOME</code> ti fa diventare un altro utente: chiede la SUA password nella riga successiva (mentre scrivi non si vede niente, è normale). <code>whoami</code> ti dice chi sei.</p><p><code>exit</code> torna all\'utente di prima.</p>',
    goal: 'Le consegne con la password di livello18 sono nella home dell\'utente manutenzione.',
    setup: w => { w.user('manutenzione', { uid: 1500, pass: MANUT, gecos: 'Manutenzione impianti' }); w.dir('/home/manutenzione', { own: 'manutenzione', mode: 0o700 }); w.file('/home/manutenzione/consegne.txt', 'Consegne turno notte\n- controllare la pressione sulla linea 2\n- password per livello18: ' + w.next + '\n', { own: 'manutenzione', mode: 0o600 }); w.file('consegna.txt', 'Da: capocantiere\nPer il turno di notte l\'utente manutenzione ha la password ' + MANUT + '\nLe consegne sono nella sua home.\n'); },
    sol: ['cat consegna.txt', 'su manutenzione', MANUT, 'whoami', 'cat /home/manutenzione/consegne.txt'], steps: ['cat consegna.txt e prova ls /home/manutenzione: Permesso negato.', 'su manutenzione, poi scrivi la password quando la chiede.', 'Ora cat /home/manutenzione/consegne.txt'],
    explain: 'I permessi dipendono da chi sei. Cambiando utente cambi anche cosa puoi leggere.'
  },
  {
    title: 'Chiave al posto della password', cmds: ['ssh -i', '/etc/lab_pass'],
    theory: '<p>Con ssh puoi entrare in un server con una chiave privata invece della password: <code>ssh -i chiave utente@host</code>.</p><p>In questo server ogni utente può leggere solo la propria password, in <code>/etc/lab_pass/NOMEUTENTE</code>.</p>',
    goal: 'Hai la chiave privata di livello19. Entra come livello19 e leggi la sua password.',
    setup: w => { const key = '-----BEGIN OPENSSH PRIVATE KEY-----\n' + w.b64(w.junk(390)).replace(/(.{70})/g, '$1\n').replace(/\n$/, '') + '\n-----END OPENSSH PRIVATE KEY-----\n'; w.sh.users['livello19'].key = key; w.file('chiave.privata', key, { mode: 0o600, raw: true }); },
    sol: ['ssh -i chiave.privata livello19@localhost', 'cat /etc/lab_pass/livello19'], steps: ['ls -l: chiave.privata è leggibile solo da te.', 'ssh -i chiave.privata livello19@localhost', 'Una volta dentro: cat /etc/lab_pass/livello19'],
    explain: 'Chi ha la chiave privata è, per il server, quell\'utente. Per questo le chiavi si proteggono con permessi 600 e passphrase.'
  },
  {
    title: 'Cronologia', cmds: ['.bash_history', 'history'],
    theory: '<p>Bash salva i comandi che scrivi nel file nascosto <code>~/.bash_history</code>. Se qualcuno scrive una password nel posto sbagliato, resta lì.</p><p>Succede spesso: password digitate al prompt invece che alla richiesta di ssh o su.</p>',
    goal: 'Il precedente utente di questa sessione ha fatto un errore. Trovalo.',
    setup: w => { w.file('.bash_history', 'ls -la\ncd /opt/ricette\ncat ricetta_formato_B.csv\nssh livello20@localhost\n' + w.next + '\nls\nexit\n', { mode: 0o600 }); },
    sol: ['ls -a', 'cat .bash_history'], steps: ['ls -a: c\'è un file nascosto legato alla shell.', 'cat .bash_history e guarda la riga dopo ssh.'],
    explain: 'La riga dopo "ssh livello20@localhost" non è un comando: è la password digitata quando ssh non l\'aveva ancora chiesta.'
  },
  {
    title: 'Variabili d\'ambiente', cmds: ['env', '$VARIABILE', 'echo'],
    theory: '<p>Ogni programma riceve delle variabili d\'ambiente: <code>HOME</code>, <code>USER</code>, <code>PATH</code>… <code>env</code> le elenca tutte, <code>echo $NOME</code> ne stampa una.</p><p>Spesso ci finiscono token e password di servizi: comodo, ma visibile.</p>',
    goal: 'La password è in una variabile d\'ambiente il cui nome contiene CHIAVE.',
    setup: w => { for (const [k, v] of [['PLC_IP', '192.168.1.10'], ['IMPIANTO', 'linea3'], ['TOKEN_VECCHIO', 'scaduto-2024'], ['EDITOR', 'nano'], ['HMI_PORTA', '8080'], ['TZ', 'Europe/Rome'], ['CHIAVE_TURNO', w.next], ['BACKUP_DEST', '/mnt/nas'], ['LOG_LEVEL', 'info']]) w.env(k, v); },
    sol: ['env | grep CHIAVE'], steps: ['env elenca tutto: troppe righe?', 'env | grep CHIAVE, oppure echo $CHIAVE_TURNO'],
    explain: 'Le variabili si ereditano dai processi figli: un segreto in una variabile lo vede ogni programma lanciato da lì.'
  },
  {
    title: 'Parlare con una porta', cmds: ['nc', 'echo |'],
    theory: '<p>Su un server i servizi ascoltano su porte numerate. <code>nc localhost 30000</code> (netcat) apre una connessione e manda quello che riceve.</p><p>Con la pipe: <code>echo testo | nc localhost 30000</code> manda "testo" e stampa la risposta.</p>',
    goal: 'Un servizio sulla porta 30000 ti dà la password di livello22 se gli mandi quella del livello attuale.',
    setup: w => { w.service(30000, { reply: l => l.trim() === w.pass ? 'Corretto!\n' + w.next : 'Password errata. Manda la password del livello attuale.' }); },
    sol: ['cat /etc/lab_pass/livello21 | nc localhost 30000'], steps: ['La tua password attuale è in /etc/lab_pass/livello21', 'cat /etc/lab_pass/livello21 | nc localhost 30000'],
    explain: 'nc è un cavo dritto verso una porta TCP: utilissimo per provare servizi a mano (anche Modbus o protocolli testuali).'
  },
  {
    title: 'Connessione cifrata', cmds: ['openssl s_client'],
    theory: '<p>Molti servizi parlano solo cifrato (SSL/TLS): nc si connette ma non ottiene risposta.</p><p><code>openssl s_client -connect host:porta</code> fa la stessa cosa di nc dentro una connessione TLS. <code>-quiet</code> nasconde i dettagli del certificato.</p>',
    goal: 'La porta 30001 vuole la password attuale, ma solo su una connessione cifrata.',
    setup: w => { w.service(30001, { ssl: true, reply: l => l.trim() === w.pass ? 'Corretto!\n' + w.next : 'Password errata.' }); },
    sol: ['cat /etc/lab_pass/livello22 | openssl s_client -connect localhost:30001 -quiet'], steps: ['Prova con nc: silenzio.', 'cat /etc/lab_pass/livello22 | openssl s_client -connect localhost:30001 -quiet'],
    explain: 'Il server aspettava un handshake TLS. openssl lo fa e poi passa i tuoi dati cifrati.'
  },
  {
    title: 'Scansione delle porte', cmds: ['nmap -p', '-sV'],
    theory: '<p><code>nmap</code> scopre quali porte sono aperte. Di base controlla solo le 1000 più comuni: <code>-p 31000-32000</code> sceglie un intervallo, <code>-sV</code> prova a capire che servizio risponde.</p><p>Usalo solo su macchine tue o autorizzate: qui va benissimo.</p>',
    goal: 'Tra le porte 31000 e 32000 una sola parla SSL e non ripete quello che le mandi: dalle la password attuale.',
    setup: w => { const echo = { name: 'echo', reply: l => l }; w.service(31046, echo); w.service(31518, { ssl: true, name: 'echo', reply: l => l }); w.service(31691, echo); w.service(31790, { ssl: true, reply: l => l.trim() === w.pass ? 'Corretto! Password di livello24: ' + w.next : 'Password errata.' }); w.service(31960, echo); },
    sol: ['nmap -p 31000-32000 -sV localhost', 'cat /etc/lab_pass/livello23 | openssl s_client -connect localhost:31790 -quiet'], steps: ['nmap localhost non le vede: sono fuori dalle porte comuni.', 'nmap -p 31000-32000 -sV localhost', 'La porta ssl che non è echo: mandale la password con openssl s_client.'],
    explain: 'Ricognizione prima, attacco poi: nmap ti dice dove bussare, -sV come parlare.'
  },
  {
    title: 'Trova la differenza', cmds: ['diff'],
    theory: '<p><code>diff vecchio nuovo</code> mostra le righe che cambiano: <code>&lt;</code> sono nel primo file, <code>&gt;</code> nel secondo. "42c42" vuol dire riga 42 cambiata.</p><p>Utile per controllare configurazioni prima e dopo un intervento.</p>',
    goal: 'In passwords.new è cambiata una sola riga rispetto a passwords.old: la nuova riga è la password.',
    setup: w => { const a = []; for (let i = 0; i < 100; i++) a.push(w.rs(12)); const b = a.slice(); b[41] = w.next; w.file('passwords.old', a.join('\n') + '\n'); w.file('passwords.new', b.join('\n') + '\n'); },
    sol: ['diff passwords.old passwords.new'], steps: ['diff passwords.old passwords.new', 'La riga con > è quella nuova.'],
    explain: 'diff è alla base di git e delle patch. Con -u ottieni il formato "unificato", più leggibile.'
  },
  {
    title: 'Processi chiacchieroni', cmds: ['ps aux'],
    theory: '<p><code>ps aux</code> elenca i processi di tutti gli utenti con la riga di comando completa. Chiunque sul server la può vedere.</p><p>Passare una password come argomento (<code>--password ...</code>) la rende visibile a tutti.</p>',
    goal: 'Un backup in esecuzione si porta dietro la password di livello26.',
    setup: w => { w.proc('root', '/usr/sbin/rsyslogd -n -iNONE', 722); w.proc('www-data', '/usr/bin/python3 /opt/hmi/server.py --porta 8080', 1580); w.proc('root', '/usr/local/bin/backup-ricette --utente livello26 --password ' + w.next + ' --dest /mnt/nas/ricette', 2211); w.proc('livello25', 'sleep 3600', 2290); w.proc('root', '/usr/sbin/sshd -D', 811); },
    sol: ['ps aux | grep backup'], steps: ['ps aux', 'ps aux | grep backup'],
    explain: 'Le credenziali vanno passate con file protetti o variabili, mai sulla riga di comando: /proc/PID/cmdline è leggibile da tutti.'
  },
  {
    title: 'Chi c\'è nel sistema', cmds: ['/etc/passwd', 'cut -d:'],
    theory: '<p><code>/etc/passwd</code> elenca gli utenti, un campo per colonna separato da <code>:</code> — nome, x, UID, GID, commento (GECOS), home, shell.</p><p>Le password vere stanno in /etc/shadow, leggibile solo da root. <code>cut -d: -f1,5</code> estrae le colonne.</p>',
    goal: 'C\'è un account esterno con UID ≥ 2000 e shell /bin/bash: nel suo campo commento trovi la password.',
    setup: w => { w.user('scada', { uid: 1600, gecos: 'Servizio SCADA', home: '/opt/scada', shell: '/usr/sbin/nologin' }); w.user('hmi', { uid: 1601, gecos: 'Pannello HMI', home: '/opt/hmi', shell: '/usr/sbin/nologin' }); w.user('manutenzione', { uid: 1500, gecos: 'Manutenzione impianti' }); w.user('integratore', { uid: 2001, gecos: 'Integratore esterno,cantiere 3,,,pw temporanea ' + w.next, home: '/home/integratore' }); },
    sol: ['grep /bin/bash /etc/passwd | grep -v livello'], steps: ['cat /etc/passwd: molte righe sono utenti di servizio (nologin).', 'grep /bin/bash /etc/passwd | grep -v livello'],
    explain: 'Il campo GECOS è testo libero e chiunque lo legge: un posto pessimo per una password.'
  },
  {
    title: 'Lavori pianificati', cmds: ['/etc/cron.d', 'cron'],
    theory: '<p>cron esegue comandi a orari fissi. I job di sistema stanno in <code>/etc/cron.d</code>: <code>* * * * * utente comando</code> = ogni minuto, come quell\'utente.</p><p>Leggere cosa fa uno script pianificato spesso rivela dove finiscono i dati.</p>',
    goal: 'Un job di cron gira come livello28. Scopri cosa fa e approfittane.',
    setup: w => { w.cron('cronjob_livello27', '@reboot livello27 /usr/bin/pulizia_log.sh &> /dev/null\n'); w.cron('cronjob_livello28', '@reboot livello28 /usr/bin/cronjob_livello28.sh &> /dev/null\n* * * * * livello28 /usr/bin/cronjob_livello28.sh &> /dev/null\n'); w.script('/usr/bin/cronjob_livello28.sh', '#!/bin/bash\nchmod 644 /tmp/k2v8q5r1zt7m\ncat /etc/lab_pass/livello28 > /tmp/k2v8q5r1zt7m\n', null, { own: 'root', mode: 0o755 }); w.script('/usr/bin/pulizia_log.sh', '#!/bin/bash\nfind /var/log -name "*.gz" -mtime +30 -delete\n', null, { own: 'root', mode: 0o755 }); w.file('/tmp/k2v8q5r1zt7m', w.next + '\n', { own: 'livello28', mode: 0o644 }); },
    sol: ['ls /etc/cron.d', 'cat /etc/cron.d/cronjob_livello28', 'cat /usr/bin/cronjob_livello28.sh', 'cat /tmp/k2v8q5r1zt7m'], steps: ['ls /etc/cron.d e cat del file che riguarda livello28.', 'Leggi lo script che esegue: dove scrive?', 'cat del file in /tmp.'],
    explain: 'Lo script copia la password in un file e lo rende leggibile a tutti (644). Un classico errore di configurazione.'
  },
  {
    title: 'Cron con un nome calcolato', cmds: ['md5sum', 'cut', '$( )'],
    theory: '<p>Gli script usano spesso <code>$(comando)</code>: la shell esegue il comando e ci mette il risultato. <code>md5sum</code> calcola un\'impronta di 32 caratteri.</p><p>Per capire uno script, rifai a mano i suoi passi. Attento a chi lo esegue: whoami dentro il job non sei tu.</p>',
    goal: 'Il job di livello29 salva la password in un file dal nome calcolato. Calcolalo anche tu.',
    setup: w => { w.cron('cronjob_livello29', '@reboot livello29 /usr/bin/cronjob_livello29.sh &> /dev/null\n* * * * * livello29 /usr/bin/cronjob_livello29.sh &> /dev/null\n'); w.script('/usr/bin/cronjob_livello29.sh', "#!/bin/bash\n\nmionome=$(whoami)\nbersaglio=$(echo Sono l\\'utente $mionome | md5sum | cut -d ' ' -f 1)\n\necho \"Copio il file delle password di $mionome in /tmp/$bersaglio\"\n\ncat /etc/lab_pass/$mionome > /tmp/$bersaglio\n", null, { own: 'root', mode: 0o755 }); w.file('/tmp/' + w.md5("Sono l'utente livello29\n"), w.next + '\n', { own: 'livello29', mode: 0o644 }); },
    sol: ['cat /etc/cron.d/cronjob_livello29', 'cat /usr/bin/cronjob_livello29.sh', "echo Sono l\\'utente livello29 | md5sum | cut -d ' ' -f 1", "cat /tmp/$(echo Sono l\\'utente livello29 | md5sum | cut -d ' ' -f 1)"],
    steps: ['Leggi /usr/bin/cronjob_livello29.sh: il nome del file dipende da $mionome.', 'Il job gira come livello29, quindi mionome = livello29.', "echo Sono l\\'utente livello29 | md5sum | cut -d ' ' -f 1 e poi cat /tmp/QUEL_NOME"],
    explain: 'Un nome "difficile da indovinare" non è una protezione se l\'algoritmo per calcolarlo è leggibile.'
  },
  {
    title: 'Fatti eseguire da cron', cmds: ['echo >', 'chmod +x', 'sleep'],
    theory: '<p>Questo job esegue (e poi cancella) gli script che trova in una cartella, come livello30. Se puoi scriverci, puoi far eseguire a livello30 quello che vuoi.</p><p>Crea uno script con <code>echo \'comando\' &gt; file</code>, rendilo eseguibile con <code>chmod +x</code>, aspetta il giro di cron con <code>sleep 60</code>.</p>',
    goal: 'Fai copiare a livello30 la sua password in una cartella dove puoi leggerla.',
    setup: w => {
      w.cron('cronjob_livello30', '@reboot livello30 /usr/bin/cronjob_livello30.sh &> /dev/null\n* * * * * livello30 /usr/bin/cronjob_livello30.sh &> /dev/null\n');
      w.script('/usr/bin/cronjob_livello30.sh', '#!/bin/bash\nmionome=$(whoami)\n\ncd /var/spool/$mionome/da_eseguire\necho "Eseguo e cancello gli script in /var/spool/$mionome/da_eseguire:"\nfor i in * .*;\ndo\n    if [ "$i" != "." -a "$i" != ".." ];\n    then\n        echo "Gestisco $i"\n        proprietario="$(stat --format "%U" ./$i)"\n        if [ "${proprietario}" = "livello29" ]; then\n            timeout -s 9 60 ./$i\n        fi\n        rm -f ./$i\n    fi\ndone\n', c => {
        const sh = c.sh, parts = ['var', 'spool', sh.eu, 'da_eseguire'], d = sh.node(parts); if (!d) return {};
        for (const k of Object.keys(d.k).sort()) { const n = d.k[k]; if (n.own === 'livello29') sh.as({ ...sh.s, cwd: parts, vars: { ...sh.s.vars } }, () => sh.runCmd({ argv: ['./' + k], redir: [], assign: [] }, null, {})); delete d.k[k]; }
        return {};
      }, { own: 'root', mode: 0o755 });
      w.dir('/var/spool/livello30', { own: 'livello30', mode: 0o755 }); w.dir('/var/spool/livello30/da_eseguire', { own: 'livello30', grp: 'livello29', mode: 0o730 });
    },
    sol: ['mkdir /tmp/davide29', 'chmod 777 /tmp/davide29', "echo 'cat /etc/lab_pass/livello30 > /tmp/davide29/pw' > /var/spool/livello30/da_eseguire/prendi.sh", 'chmod +x /var/spool/livello30/da_eseguire/prendi.sh', 'sleep 60', 'cat /tmp/davide29/pw'],
    steps: ['Leggi /usr/bin/cronjob_livello30.sh: esegue i file di livello29 in /var/spool/livello30/da_eseguire.', 'Prepara una cartella dove livello30 può scrivere: mkdir /tmp/davide29 e chmod 777 /tmp/davide29', "Scrivi lo script: echo 'cat /etc/lab_pass/livello30 > /tmp/davide29/pw' > /var/spool/livello30/da_eseguire/prendi.sh", 'chmod +x sullo script, sleep 60, poi cat /tmp/davide29/pw'],
    explain: 'Una cartella scrivibile letta da un processo privilegiato è una scala per salire di privilegi. Senza chmod 777 livello30 non potrebbe scrivere nella tua cartella; senza +x non eseguirebbe lo script.'
  },
  {
    title: 'Il bit setuid', cmds: ['setuid', 'id', './programma'],
    theory: '<p>Se in <code>ls -l</code> al posto della x del proprietario c\'è una <code>s</code>, il programma gira con i permessi del suo proprietario, chiunque lo lanci.</p><p><code>id</code> mostra l\'utente reale e quello effettivo (euid). Trovi questi programmi con <code>find / -perm -4000</code>.</p>',
    goal: 'Nella tua home c\'è un programma setuid di livello31. Usalo per leggere la sua password.',
    setup: w => { w.prog('esegui-come-livello31', c => c.a.length ? c.sh.runArgv(c.a, c.in) : { o: 'Esegue un comando come un altro utente.\nEsempio: ./esegui-come-livello31 id\n' }, { own: 'livello31', grp: 'livello30', mode: 0o4750 }); },
    sol: ['ls -l', './esegui-come-livello31 id', './esegui-come-livello31 cat /etc/lab_pass/livello31'], steps: ['ls -l: -rwsr-x--- livello31', 'Lancialo senza argomenti, poi con id.', './esegui-come-livello31 cat /etc/lab_pass/livello31'],
    explain: 'Un binario setuid che esegue comandi arbitrari regala i privilegi del proprietario. È tra le prime cose che si cercano dopo un accesso.'
  },
  {
    title: 'sudo e uno script da capire', cmds: ['sudo -l', 'rev', 'bash script'],
    theory: '<p><code>sudo -l</code> elenca cosa puoi eseguire come un altro utente. <code>sudo -u UTENTE comando</code> lo esegue.</p><p>Prima di lanciare uno script leggilo: le variabili, i <code>$1</code> (primo argomento) e le condizioni ti dicono cosa vuole.</p>',
    goal: 'Puoi eseguire uno script come livello32. Capisci che codice vuole.',
    setup: w => { w.sudo('livello31', 'livello32', '/usr/local/bin/sblocca-registro.sh'); w.script('/usr/local/bin/sblocca-registro.sh', '#!/bin/bash\n# Sblocca il registro manutenzione della linea 3.\n# Uso: sblocca-registro.sh CODICE\n\nATTESO=$(echo "OTNEMIDNER-3AENIL" | rev)\n\nif [ "$1" != "$ATTESO" ]; then\n    echo "Codice errato. Registro bloccato."\n    exit 1\nfi\n\necho "Registro sbloccato. Password di $(whoami):"\ncat /etc/lab_pass/$(whoami)\n', c => { if (c.a[0] !== 'LINEA3-RENDIMENTO') return { o: 'Codice errato. Registro bloccato.\n', code: 1 }; const r = c.sh.readFile('/etc/lab_pass/' + c.sh.eu); return { o: 'Registro sbloccato. Password di ' + c.sh.eu + ':\n' + (r.data || ''), e: r.err ? 'cat: /etc/lab_pass/' + c.sh.eu + ': ' + r.err : '' }; }, { own: 'root', mode: 0o755 }); },
    sol: ['sudo -l', 'cat /usr/local/bin/sblocca-registro.sh', 'echo "OTNEMIDNER-3AENIL" | rev', 'sudo -u livello32 /usr/local/bin/sblocca-registro.sh LINEA3-RENDIMENTO'],
    steps: ['sudo -l', 'cat /usr/local/bin/sblocca-registro.sh: il codice atteso è una stringa al contrario.', 'echo "OTNEMIDNER-3AENIL" | rev, poi sudo -u livello32 lo script con quel codice.'],
    explain: 'Lo script stampa la password di chi lo esegue (whoami): lanciato da te mostrerebbe la tua, con sudo -u livello32 quella di livello32.'
  },
  {
    title: 'Un repository git', cmds: ['git clone'],
    theory: '<p>git conserva la storia di un progetto. <code>git clone URL</code> ne scarica una copia; via ssh chiede la password dell\'utente del repository.</p><p>Lavora in una cartella tua sotto /tmp: nella home non serve sporcare.</p>',
    goal: 'C\'è un repository su ssh://livello32-git@localhost/home/livello32-git/repo. La password di livello32-git è la stessa di livello32.',
    setup: w => { const url = gitUser(w, 32); w.repo({ path: '/home/livello32-git/repo', url, head: 'master', branches: { master: 'c1' }, commits: [{ id: 'c1', parent: null, author: AUTH, date: 'Thu Nov 13 09:12:44 2026 +0100', msg: 'Primo commit: README del progetto ricette', files: { 'README.md': '# Ricette linea 3\n\nRepository delle ricette per la pallettizzatrice.\n\nAccesso al livello successivo\n  utente:   livello33\n  password: ' + w.next + '\n' } }] }); },
    sol: cloneSol(32).concat(['cat README.md']), steps: ['mkdir /tmp/git32 e cd /tmp/git32', 'git clone ssh://livello32-git@localhost/home/livello32-git/repo e la tua password attuale quando la chiede.', 'cd repo e cat README.md'],
    explain: 'Un clone è una copia completa: file e storia. Chi può clonare può leggere tutto quello che c\'è dentro.'
  },
  {
    title: 'La storia non dimentica', cmds: ['git log', 'git show'],
    theory: '<p><code>git log</code> elenca i commit, dal più recente. <code>git show</code> mostra cosa è cambiato in un commit: le righe con <code>-</code> sono state tolte, quelle con <code>+</code> aggiunte.</p><p>Cancellare una password in un commit nuovo non la toglie dalla storia.</p>',
    goal: 'Nel README la password è stata tolta. Ma prima c\'era.',
    setup: w => { const url = gitUser(w, 33); const r = '# Ricette linea 3\n\nAccesso al livello successivo\n  utente:   livello34\n  password: '; w.repo({ path: '/home/livello33-git/repo', url, head: 'master', branches: { master: 'c3' }, commits: [
      { id: 'c1', parent: null, author: AUTH, date: 'Mon Nov 10 08:30:02 2026 +0100', msg: 'Primo commit', files: { 'README.md': '# Ricette linea 3\n' } },
      { id: 'c2', parent: 'c1', author: AUTH2, date: 'Wed Nov 12 17:41:19 2026 +0100', msg: 'Aggiunte le credenziali per il collaudo', files: { 'README.md': r + w.next + '\n', 'ricette.csv': 'formato;altezza;strati\nA;1200;5\nB;1450;6\n' } },
      { id: 'c3', parent: 'c2', author: AUTH, date: 'Thu Nov 13 09:02:55 2026 +0100', msg: 'Tolta la password dal README: le credenziali non si committano!', files: { 'README.md': r + '<chiedere al capocantiere>\n', 'ricette.csv': 'formato;altezza;strati\nA;1200;5\nB;1450;6\n' } }] }); },
    sol: cloneSol(33).concat(['git log', 'git show']), steps: ['Clona come nel livello prima e entra in repo.', 'git log: leggi i messaggi dei commit.', 'git show mostra il diff dell\'ultimo commit: guarda la riga con il -'],
    explain: 'Per togliere davvero un segreto da git bisogna riscrivere la storia, e comunque cambiarlo: chi ha già clonato ce l\'ha.'
  },
  {
    title: 'Un altro ramo', cmds: ['git branch -a', 'git checkout'],
    theory: '<p>Un repository può avere più rami (branch): versioni parallele dello stesso progetto. <code>git branch -a</code> li elenca tutti, anche quelli remoti.</p><p><code>git checkout NOME</code> passa a un altro ramo e cambia i file che vedi.</p>',
    goal: 'Su master non c\'è niente. Lo sviluppo va avanti altrove.',
    setup: w => { const url = gitUser(w, 34); w.repo({ path: '/home/livello34-git/repo', url, head: 'master', branches: { master: 'c1', sviluppo: 'c2' }, commits: [
      { id: 'c1', parent: null, author: AUTH, date: 'Mon Nov 17 10:00:00 2026 +0100', msg: 'README pubblico', files: { 'README.md': '# Ricette linea 3\n\nSu master niente credenziali. Lo sviluppo è su un altro ramo.\n' } },
      { id: 'c2', parent: 'c1', author: AUTH2, date: 'Tue Nov 18 15:22:07 2026 +0100', msg: 'Note per il collaudo', files: { 'README.md': '# Ricette linea 3 (sviluppo)\n\nCollaudo: utente livello35, password ' + w.next + '\n' } }] }); },
    sol: cloneSol(34).concat(['git branch -a', 'git checkout sviluppo', 'cat README.md']), steps: ['Clona ed entra in repo: il README di master non aiuta.', 'git branch -a', 'git checkout sviluppo e cat README.md'],
    explain: 'Un ramo "nascosto" è visibile a chiunque abbia il repository: non è un posto sicuro per i segreti.'
  },
  {
    title: 'Un tag con un messaggio', cmds: ['git tag', 'git show TAG'],
    theory: '<p>I tag sono etichette fisse su un commit, usate per le versioni (v1.0). Quelli "annotati" hanno anche un messaggio.</p><p><code>git tag</code> li elenca, <code>git show NOME</code> mostra messaggio e commit.</p>',
    goal: 'Il collaudo è stato segnato con un tag. Leggi cosa c\'è scritto.',
    setup: w => { const url = gitUser(w, 35); w.repo({ path: '/home/livello35-git/repo', url, head: 'master', branches: { master: 'c2' }, tags: { 'v1.0-collaudo': { commit: 'c2', tagger: AUTH2, date: 'Fri Nov 21 18:05:00 2026 +0100', msg: 'Collaudo in campo superato.\nPassword per livello36: ' + w.next } }, commits: [
      { id: 'c1', parent: null, author: AUTH, date: 'Wed Nov 19 09:00:00 2026 +0100', msg: 'Primo commit', files: { 'README.md': '# Ricette linea 3\n' } },
      { id: 'c2', parent: 'c1', author: AUTH, date: 'Fri Nov 21 17:55:31 2026 +0100', msg: 'Parametri definitivi', files: { 'README.md': '# Ricette linea 3\n\nVersione collaudata.\n', 'ricette.csv': 'formato;altezza;strati\nA;1200;5\n' } }] }); },
    sol: cloneSol(35).concat(['git tag', 'git show v1.0-collaudo']), steps: ['Clona ed entra in repo.', 'git tag', 'git show v1.0-collaudo'],
    explain: 'Messaggi di commit e di tag fanno parte del repository quanto i file.'
  },
  {
    title: 'Missione finale: la catena', cmds: ['base64 -d', 'rev', 'tr'],
    theory: '<p>Ultimo livello: metti insieme quello che sai. Se sai come un messaggio è stato codificato, lo decodifichi facendo i passi al contrario, in ordine inverso.</p><p>Una pipe alla volta, controllando l\'uscita a ogni passo.</p>',
    goal: 'messaggio.txt è stato codificato in più passaggi. codifica.sh ti dice come.',
    setup: w => { const t = 'Complimenti Davide, hai finito il percorso Terminale!\nPassword finale (livello37): ' + w.next + '\nAdesso prova i wargame veri: bandit.labs.overthewire.org\n'; const enc = w.rot13(t).split('\n').map(l => [...l].reverse().join('')).join('\n'); w.file('messaggio.txt', w.b64(enc).replace(/(.{76})/g, '$1\n') + '\n'); w.file('codifica.sh', "#!/bin/bash\n# Come è stato preparato messaggio.txt (segreto.txt poi è stato cancellato)\ncat segreto.txt | tr 'A-Za-z' 'N-ZA-Mn-za-m' | rev | base64 > messaggio.txt\n", { mode: 0o644 }); },
    sol: ['cat codifica.sh', "base64 -d messaggio.txt | rev | tr 'A-Za-z' 'N-ZA-Mn-za-m'"], steps: ['cat codifica.sh: tr, poi rev, poi base64.', 'Al contrario: prima base64 -d, poi rev, poi tr.', "base64 -d messaggio.txt | rev | tr 'A-Za-z' 'N-ZA-Mn-za-m'"],
    explain: 'Codifiche a strati non sono cifratura: senza una chiave segreta, chi conosce i passaggi torna al testo.'
  },
];
