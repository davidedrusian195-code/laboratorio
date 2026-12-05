// Percorso PYTHON: tre livelli. Ogni esercizio ha pillola, codice iniziale (start),
// soluzione di riferimento (sol), eventuali inputs simulati e un test nascosto (test, codice Python).
// Il test usa: expect_out(testo), has(testo), need(nome), call(nome,*args), eq(got,want,msg),
// fail(msg), rerun(listaInput) -> output. "allow_err" nel test permette errori nell'esecuzione.

const BEGINNER = [
  {
    title: 'print', pill: 'La funzione <code>print()</code> scrive a schermo quello che le metti tra parentesi. Il testo va tra virgolette.',
    goal: 'Stampa esattamente la riga: Ciao, mi chiamo Davide',
    start: '# Usa print per scrivere la riga richiesta\n',
    sol: 'print("Ciao, mi chiamo Davide")\n',
    test: 'expect_out("Ciao, mi chiamo Davide")'
  },
  {
    title: 'Variabili', pill: 'Una variabile è un nome a cui assegni un valore con <code>=</code>. Poi puoi riusarlo. Il testo si unisce con <code>+</code>.',
    goal: 'Crea una variabile nome con "Davide" e stampa: Ciao Davide',
    start: 'nome = \n# poi stampa "Ciao " + nome\n',
    sol: 'nome = "Davide"\nprint("Ciao " + nome)\n',
    test: 'eq(need("nome"), "Davide", "La variabile nome deve valere \\"Davide\\".")\nexpect_out("Ciao Davide")'
  },
  {
    title: 'Numeri e conti', pill: 'Python fa i conti: <code>+ - * /</code>. La divisione <code>/</code> dà un numero con la virgola, <code>//</code> solo la parte intera, <code>%</code> il resto.',
    goal: 'Un quadro ha 24 morsetti su 4 file. Calcola i morsetti per fila in una variabile per_fila e stampalo.',
    start: 'morsetti = 24\nfile = 4\nper_fila = \nprint(per_fila)\n',
    sol: 'morsetti = 24\nfile = 4\nper_fila = morsetti // file\nprint(per_fila)\n',
    test: 'eq(need("per_fila"), 6, "per_fila dovrebbe essere 6.")\nexpect_out("6")'
  },
  {
    title: 'Stringhe', pill: 'Le stringhe hanno metodi utili: <code>.upper()</code> maiuscolo, <code>.lower()</code> minuscolo, <code>len(s)</code> la lunghezza. Con le f-string <code>f"...{x}..."</code> inserisci valori nel testo.',
    goal: 'Dato codice = "qe-04", stampa il codice in maiuscolo e la sua lunghezza così:\nQE-04 ha 5 caratteri',
    start: 'codice = "qe-04"\n# stampa: QE-04 ha 5 caratteri\n',
    sol: 'codice = "qe-04"\nprint(f"{codice.upper()} ha {len(codice)} caratteri")\n',
    test: 'expect_out("QE-04 ha 5 caratteri")'
  },
  {
    title: 'input simulato', pill: 'Di solito <code>input()</code> chiede un dato all\'utente. Qui l\'input è simulato: il valore arriva già pronto. input() restituisce sempre testo; per i numeri usa <code>int(...)</code>.',
    goal: 'Leggi un nome con input() e stampa: Benvenuto, NOME! (il valore simulato è "Davide")',
    start: 'nome = input("Come ti chiami? ")\n# stampa: Benvenuto, Davide!\n',
    sol: 'nome = input("Come ti chiami? ")\nprint(f"Benvenuto, {nome}!")\n',
    inputs: ['Davide'],
    test: 'has("Benvenuto, Davide!")\nif "Benvenuto, Marco!" not in rerun(["Marco"]):\n    fail("Deve funzionare con qualsiasi nome: usa la variabile di input, non \\"Davide\\" scritto a mano.")'
  },
  {
    title: 'if', pill: 'Con <code>if</code> esegui del codice solo se una condizione è vera; <code>else</code> gestisce il resto. Dopo i due punti il blocco va rientrato di 4 spazi. Confronti: <code>== &lt; &gt; &gt;= !=</code>.',
    goal: 'Leggi una temperatura (numero) con input(). Se è oltre 80 stampa "ALLARME", altrimenti "ok". (valore simulato: 95)',
    start: 'temp = int(input("Temperatura: "))\n# se oltre 80 -> ALLARME, altrimenti ok\n',
    sol: 'temp = int(input("Temperatura: "))\nif temp > 80:\n    print("ALLARME")\nelse:\n    print("ok")\n',
    inputs: ['95'],
    test: 'has("ALLARME")\nif "ok" not in rerun(["40"]):\n    fail("Con 40 gradi deve stampare ok.")\nif "ALLARME" not in rerun(["81"]):\n    fail("81 è oltre 80: deve dare ALLARME.")\nif "ok" not in rerun(["80"]):\n    fail("80 non è OLTRE 80 (usa > non >=): deve dare ok.")'
  },
  {
    title: 'for', pill: 'Il ciclo <code>for</code> ripete un blocco. <code>range(1, 6)</code> dà i numeri da 1 a 5 (l\'ultimo è escluso).',
    goal: 'Stampa i numeri da 1 a 5, uno per riga.',
    start: 'for i in range(1, 6):\n    \n',
    sol: 'for i in range(1, 6):\n    print(i)\n',
    test: 'expect_out("1\\n2\\n3\\n4\\n5")'
  },
  {
    title: 'while', pill: 'Il ciclo <code>while</code> ripete finché la condizione resta vera. Serve qualcosa che la faccia diventare falsa, o non finisce più.',
    goal: 'Partendo da 10, stampa un conto alla rovescia fino a 1, poi la riga "Via!".',
    start: 'n = 10\nwhile n > 0:\n    \n# dopo il ciclo stampa Via!\n',
    sol: 'n = 10\nwhile n > 0:\n    print(n)\n    n = n - 1\nprint("Via!")\n',
    test: 'expect_out("10\\n9\\n8\\n7\\n6\\n5\\n4\\n3\\n2\\n1\\nVia!")'
  },
  {
    title: 'Liste', pill: 'Una lista raccoglie più valori: <code>[a, b, c]</code>. Prendi un elemento con <code>lista[0]</code> (parte da 0), aggiungi con <code>.append()</code>, conti con <code>len()</code>.',
    goal: 'Aggiungi "pompa" alla lista ricambi, poi stampa quanti sono e il primo della lista.',
    start: 'ricambi = ["valvola", "sensore", "relè"]\n# aggiungi "pompa"\n# stampa il numero di ricambi\n# stampa il primo ricambio\n',
    sol: 'ricambi = ["valvola", "sensore", "relè"]\nricambi.append("pompa")\nprint(len(ricambi))\nprint(ricambi[0])\n',
    test: 'r = need("ricambi")\nif "pompa" not in r: fail("Devi aggiungere \\"pompa\\" alla lista con .append().")\neq(len(r), 4, "La lista dovrebbe avere 4 elementi.")\nif lines() != ["4", "valvola"]:\n    fail("Attesi: 4 e poi valvola.\\nOttenuto: " + " / ".join(lines()))'
  },
  {
    title: 'Funzioni', pill: 'Una funzione è un blocco riutilizzabile: <code>def nome(parametri):</code>. <code>return</code> restituisce un valore a chi la chiama.',
    goal: 'Scrivi una funzione area(base, altezza) che restituisce base per altezza. Poi stampa area(3, 4).',
    start: 'def area(base, altezza):\n    \n\nprint(area(3, 4))\n',
    sol: 'def area(base, altezza):\n    return base * altezza\n\nprint(area(3, 4))\n',
    test: 'eq(call("area", 3, 4), 12, "area(3, 4) deve dare 12.")\neq(call("area", 5, 2), 10, "area(5, 2) deve dare 10.")\nhas("12")'
  },
  {
    title: 'Dizionari', pill: 'Un dizionario lega chiavi a valori: <code>{"ip": "192.168.1.1"}</code>. Leggi con <code>d["ip"]</code>, aggiungi con <code>d["porta"] = 502</code>.',
    goal: 'Al dizionario plc aggiungi la chiave "porta" con valore 502, poi stampa l\'ip e la porta.',
    start: 'plc = {"nome": "PLC1", "ip": "192.168.1.10"}\n# aggiungi porta = 502\n# stampa ip e porta\n',
    sol: 'plc = {"nome": "PLC1", "ip": "192.168.1.10"}\nplc["porta"] = 502\nprint(plc["ip"])\nprint(plc["porta"])\n',
    test: 'd = need("plc")\neq(d.get("porta"), 502, "Aggiungi la chiave porta con valore 502.")\nif lines() != ["192.168.1.10", "502"]:\n    fail("Attesi ip e porta su due righe.\\nOttenuto: " + " / ".join(lines()))'
  },
  {
    title: 'Errori comuni', pill: 'Un errore frequente: <code>"3" + 4</code> non si può fare, testo e numero sono tipi diversi. Converti con <code>int()</code> o <code>str()</code>. Questo esercizio parte con un codice rotto.',
    goal: 'Il codice deve stampare 7, ma dà errore. Correggilo (conta è testo: va convertito).',
    start: 'conta = "3"\ntotale = conta + 4\nprint(totale)\n',
    sol: 'conta = "3"\ntotale = int(conta) + 4\nprint(totale)\n',
    test: 'eq(need("totale"), 7, "totale deve essere il numero 7.")\nexpect_out("7")'
  },
];

const INTER = [
  {
    title: 'Slicing', pill: 'Con le "fette" prendi pezzi di una stringa o lista: <code>s[0:3]</code> i primi 3, <code>s[-4:]</code> gli ultimi 4, <code>s[::-1]</code> al contrario.',
    goal: 'Dato seriale = "CHEP-2026-7788", stampa l\'anno (2026) e le ultime 4 cifre (7788), su due righe.',
    start: 'seriale = "CHEP-2026-7788"\n# stampa 2026\n# stampa 7788\n',
    sol: 'seriale = "CHEP-2026-7788"\nprint(seriale[5:9])\nprint(seriale[-4:])\n',
    test: 'if lines() != ["2026", "7788"]:\n    fail("Attesi 2026 e 7788 su due righe.\\nOttenuto: " + " / ".join(lines()))'
  },
  {
    title: 'Comprehension', pill: 'Una list comprehension costruisce una lista in una riga: <code>[x*2 for x in lista]</code>, con filtro <code>[x for x in lista if x &gt; 0]</code>.',
    goal: 'Da numeri, costruisci la lista pari con i soli numeri pari (x % 2 == 0) e stampala.',
    start: 'numeri = [3, 8, 11, 4, 7, 20, 1, 6]\npari = \nprint(pari)\n',
    sol: 'numeri = [3, 8, 11, 4, 7, 20, 1, 6]\npari = [x for x in numeri if x % 2 == 0]\nprint(pari)\n',
    test: 'eq(need("pari"), [8, 4, 20, 6], "pari deve contenere solo i numeri pari, nello stesso ordine.")'
  },
  {
    title: 'Metodi delle stringhe', pill: '<code>.split(",")</code> spezza in lista, <code>.strip()</code> toglie gli spazi ai bordi, <code>.replace(a, b)</code> sostituisce, <code>",".join(lista)</code> riunisce.',
    goal: 'Da riga, togli gli spazi di troppo intorno a ogni voce e stampa le tre voci unite da ";" : valvola;motore;sensore',
    start: 'riga = "  valvola ,motore,  sensore "\n# -> valvola;motore;sensore\n',
    sol: 'riga = "  valvola ,motore,  sensore "\nvoci = [v.strip() for v in riga.split(",")]\nprint(";".join(voci))\n',
    test: 'expect_out("valvola;motore;sensore")'
  },
  {
    title: 'Byte ed esadecimale', pill: 'I byte sono numeri 0-255. <code>bytes([72, 105])</code> li crea, <code>.hex()</code> li scrive in esadecimale, <code>bytes.fromhex("4869")</code> fa il contrario, <code>.decode()</code> dà il testo.',
    goal: 'Dato esa = "48656c6c6f", ricostruisci i byte e stampa il testo (Hello).',
    start: 'esa = "48656c6c6f"\n# stampa il testo corrispondente\n',
    sol: 'esa = "48656c6c6f"\nprint(bytes.fromhex(esa).decode())\n',
    test: 'expect_out("Hello")'
  },
  {
    title: 'Modulo base64', pill: 'Il modulo <code>base64</code> decodifica: <code>import base64</code> poi <code>base64.b64decode("...")</code> dà dei byte, <code>.decode()</code> li trasforma in testo.',
    goal: 'Decodifica dato (base64) e stampa il testo nascosto.',
    start: 'import base64\ndato = "UGFsbGV0IHByb250bw=="\n# stampa il testo decodificato\n',
    sol: 'import base64\ndato = "UGFsbGV0IHByb250bw=="\nprint(base64.b64decode(dato).decode())\n',
    test: 'expect_out("Pallet pronto")'
  },
  {
    title: 'hashlib', pill: 'Il modulo <code>hashlib</code> calcola impronte: <code>hashlib.md5(b"testo").hexdigest()</code>. La b davanti alle virgolette indica dei byte; oppure usa <code>.encode()</code>.',
    goal: 'Calcola e stampa l\'MD5 (in esadecimale) della parola "pallet".',
    start: 'import hashlib\nparola = "pallet"\n# stampa l\'md5 esadecimale di parola\n',
    sol: 'import hashlib\nparola = "pallet"\nprint(hashlib.md5(parola.encode()).hexdigest())\n',
    test: 'import hashlib\nexpect_out(hashlib.md5(b"pallet").hexdigest())'
  },
  {
    title: 'Espressioni regolari', pill: 'Il modulo <code>re</code> cerca schemi nel testo. <code>re.findall(r"\\d+", s)</code> trova tutti i gruppi di cifre. La r davanti alle virgolette è una raw string.',
    goal: 'Trova tutti gli indirizzi IP nel log e stampali, uno per riga.',
    start: 'import re\nlog = "10.0.0.5 ok; 10.0.0.9 errore; 192.168.1.1 ok"\n# trova e stampa gli IP\n',
    sol: 'import re\nlog = "10.0.0.5 ok; 10.0.0.9 errore; 192.168.1.1 ok"\nfor ip in re.findall(r"\\d+\\.\\d+\\.\\d+\\.\\d+", log):\n    print(ip)\n',
    test: 'if lines() != ["10.0.0.5", "10.0.0.9", "192.168.1.1"]:\n    fail("Attesi i tre IP, uno per riga.\\nOttenuto: " + " / ".join(lines()))'
  },
  {
    title: 'JSON', pill: 'Il modulo <code>json</code> trasforma testo in strutture Python: <code>json.loads(testo)</code> dà dizionari e liste. Poi leggi come un dizionario normale.',
    goal: 'Dal JSON, stampa il nome dell\'impianto e il numero di linee (len della lista "linee").',
    start: 'import json\ntesto = \'{"impianto": "Louisville", "linee": [1, 2, 3, 4]}\'\n# stampa il nome e quante linee\n',
    sol: 'import json\ntesto = \'{"impianto": "Louisville", "linee": [1, 2, 3, 4]}\'\nd = json.loads(testo)\nprint(d["impianto"])\nprint(len(d["linee"]))\n',
    test: 'if lines() != ["Louisville", "4"]:\n    fail("Attesi Louisville e 4 su due righe.\\nOttenuto: " + " / ".join(lines()))'
  },
  {
    title: 'try / except', pill: 'Con <code>try/except</code> gestisci gli errori senza fermare il programma. Converti ogni voce; se non è un numero (<code>ValueError</code>) saltala.',
    goal: 'Somma solo i valori che sono numeri interi validi e stampa il totale (atteso 60).',
    start: 'valori = ["10", "x", "20", "", "30"]\ntotale = 0\n# somma solo i numeri validi\nprint(totale)\n',
    sol: 'valori = ["10", "x", "20", "", "30"]\ntotale = 0\nfor v in valori:\n    try:\n        totale += int(v)\n    except ValueError:\n        pass\nprint(totale)\n',
    test: 'eq(need("totale"), 60, "Il totale dei soli numeri validi è 60.")\nexpect_out("60")'
  },
  {
    title: 'File in memoria', pill: 'Puoi scrivere e rileggere un file. <code>io.StringIO()</code> è un file che vive in memoria: <code>.write(testo)</code>, poi <code>.seek(0)</code> per tornare all\'inizio e <code>.read()</code> o un ciclo for sulle righe.',
    goal: 'Scrivi tre righe in un StringIO, poi rileggile e stampa solo quelle che contengono "ERRORE".',
    start: 'import io\nf = io.StringIO()\nf.write("avvio ok\\n")\nf.write("ERRORE pompa\\n")\nf.write("ERRORE valvola\\n")\nf.seek(0)\n# stampa solo le righe con ERRORE\n',
    sol: 'import io\nf = io.StringIO()\nf.write("avvio ok\\n")\nf.write("ERRORE pompa\\n")\nf.write("ERRORE valvola\\n")\nf.seek(0)\nfor riga in f:\n    if "ERRORE" in riga:\n        print(riga.strip())\n',
    test: 'if lines() != ["ERRORE pompa", "ERRORE valvola"]:\n    fail("Attese le due righe con ERRORE.\\nOttenuto: " + " / ".join(lines()))'
  },
];

const SEC = [
  {
    title: 'ROT13 a mano', pill: 'ROT13 sposta ogni lettera di 13 posizioni. In Python <code>ord(c)</code> dà il codice numerico di un carattere e <code>chr(n)</code> fa il contrario. Per le minuscole: <code>chr((ord(c) - 97 + 13) % 26 + 97)</code>.',
    goal: 'Scrivi rot13(testo) che ruota di 13 solo le lettere (maiuscole e minuscole) e lascia il resto com\'è. Poi decodifica e stampa il messaggio.',
    start: 'def rot13(testo):\n    risultato = ""\n    for c in testo:\n        # ruota le lettere, lascia uguale il resto\n        risultato += c\n    return risultato\n\nmsg = "Cnffjbeq: cnyyrg-42"\nprint(rot13(msg))\n',
    sol: 'def rot13(testo):\n    risultato = ""\n    for c in testo:\n        if c.islower():\n            risultato += chr((ord(c) - 97 + 13) % 26 + 97)\n        elif c.isupper():\n            risultato += chr((ord(c) - 65 + 13) % 26 + 65)\n        else:\n            risultato += c\n    return risultato\n\nmsg = "Cnffjbeq: cnyyrg-42"\nprint(rot13(msg))\n',
    test: 'eq(call("rot13", "Cnffjbeq: cnyyrg-42"), "Password: pallet-42", "rot13 non decodifica bene il messaggio.")\neq(call("rot13", "Abc"), "Nop", "Controlla maiuscole e minuscole insieme.")\neq(call("rot13", call("rot13", "Ciao, Davide!")), "Ciao, Davide!", "Applicato due volte deve tornare il testo di partenza (simboli compresi).")\nhas("Password: pallet-42")'
  },
  {
    title: 'Cifrario di Cesare a forza bruta', pill: 'Il cifrario di Cesare ruota le lettere di uno spostamento sconosciuto (0-25). Senza chiave si provano tutti gli spostamenti e si cerca quello sensato.',
    goal: 'Scrivi cesare(testo, k) che sposta le minuscole di k. Prova tutti i k e stampa "k=... -> ..." per ciascuno; la riga giusta contiene "pallet".',
    start: 'def cesare(testo, k):\n    r = ""\n    for c in testo:\n        if c.islower():\n            r += \n        else:\n            r += c\n    return r\n\ncifrato = "rfwjy fqqf ujwxutyf: ufqqjy"\nfor k in range(26):\n    print(f"k={k} -> {cesare(cifrato, k)}")\n',
    sol: 'def cesare(testo, k):\n    r = ""\n    for c in testo:\n        if c.islower():\n            r += chr((ord(c) - 97 + k) % 26 + 97)\n        else:\n            r += c\n    return r\n\ncifrato = "rfwjy fqqf ujwxutyf: ufqqjy"\nfor k in range(26):\n    print(f"k={k} -> {cesare(cifrato, k)}")\n',
    test: 'eq(call("cesare", "abc", 1), "bcd", "cesare(\\"abc\\", 1) deve dare bcd.")\neq(call("cesare", "xyz", 3), "abc", "Lo spostamento deve essere circolare (% 26).")\nif len([l for l in lines() if "pallet" in l]) == 0:\n    fail("Nessuna riga contiene la parola decifrata \\"pallet\\": controlla il ciclo su tutti i k.")\nif len(lines()) < 26:\n    fail("Devi stampare tutti e 26 i tentativi.")'
  },
  {
    title: 'XOR', pill: 'Lo XOR (<code>^</code>) combina due byte ed è il suo stesso inverso: cifri e decifri con la stessa chiave. Con una chiave di un byte: ogni byte del testo XOR la chiave.',
    goal: 'Scrivi xor(dati, chiave) che fa lo XOR di ogni byte con chiave (0-255) e restituisce byte. Decifra dati con chiave 42 e stampa il testo.',
    start: 'def xor(dati, chiave):\n    # dati è di tipo bytes, restituisci bytes\n    return bytes()\n\ndati = bytes([0x7a, 0x4b, 0x46, 0x46, 0x4f, 0x5e, 0x65, 0x41])\nprint(xor(dati, 42).decode())\n',
    sol: 'def xor(dati, chiave):\n    return bytes([b ^ chiave for b in dati])\n\ndati = bytes([0x7a, 0x4b, 0x46, 0x46, 0x4f, 0x5e, 0x65, 0x41])\nprint(xor(dati, 42).decode())\n',
    test: 'r = call("xor", bytes([0x7a, 0x4b, 0x46, 0x46, 0x4f, 0x5e, 0x65, 0x41]), 42)\neq(bytes(r), b"PalletOk", "xor con chiave 42 deve dare PalletOk.")\neq(bytes(call("xor", call("xor", b"ciao", 99), 99)), b"ciao", "XOR due volte con la stessa chiave deve tornare il testo di partenza.")\nhas("PalletOk")'
  },
  {
    title: 'Cracking di hash con wordlist', pill: 'Gli hash non si "decifrano": si prova a ricalcolarli. Si prende una lista di parole candidate, se ne calcola l\'hash e si confronta con quello cercato.',
    goal: 'Trova quale parola della wordlist ha md5 uguale a target e stampala.',
    start: 'import hashlib\n# target è l\'md5 (esadecimale) di UNA delle parole della wordlist\ntarget = "d3f8b2c0e1a2..."  # (l\'md5 vero lo calcoli tu qui sotto)\nwordlist = ["estate", "inverno", "pallet", "motore", "sensore"]\ntarget = hashlib.md5(b"sensore").hexdigest()\n# confronta l\'md5 di ogni parola con target e stampa quella giusta\n',
    sol: 'import hashlib\nwordlist = ["estate", "inverno", "pallet", "motore", "sensore"]\ntarget = hashlib.md5(b"sensore").hexdigest()\nfor p in wordlist:\n    if hashlib.md5(p.encode()).hexdigest() == target:\n        print(p)\n        break\n',
    test: 'import hashlib\nexpect_out("sensore")\nif "hashlib.md5" not in code.replace(" ", "") and "md5" not in code:\n    fail("Devi calcolare l\'md5 delle parole con hashlib, non indovinare.")'
  },
  {
    title: 'Log: troppi accessi falliti', pill: 'Un attacco a forza bruta lascia tante righe di login fallito dallo stesso IP. Si contano i fallimenti per IP e si segnalano quelli oltre una soglia. Un dizionario tiene i conteggi.',
    goal: 'Conta i "FAIL" per IP e stampa gli IP con 3 o più fallimenti (uno per riga, dal più sospetto). Atteso: solo 10.0.0.9',
    start: 'log = """10.0.0.5 OK\n10.0.0.9 FAIL\n10.0.0.9 FAIL\n10.0.0.5 OK\n10.0.0.9 FAIL\n10.0.0.2 FAIL\n10.0.0.9 FAIL"""\nconteggi = {}\n# conta i FAIL per IP, poi stampa quelli con >= 3\n',
    sol: 'log = """10.0.0.5 OK\n10.0.0.9 FAIL\n10.0.0.9 FAIL\n10.0.0.5 OK\n10.0.0.9 FAIL\n10.0.0.2 FAIL\n10.0.0.9 FAIL"""\nconteggi = {}\nfor riga in log.splitlines():\n    ip, esito = riga.split()\n    if esito == "FAIL":\n        conteggi[ip] = conteggi.get(ip, 0) + 1\nfor ip, n in conteggi.items():\n    if n >= 3:\n        print(ip)\n',
    test: 'if lines() != ["10.0.0.9"]:\n    fail("Deve uscire solo 10.0.0.9 (4 fallimenti).\\nOttenuto: " + " / ".join(lines()))'
  },
  {
    title: 'Robustezza di una password', pill: 'Una password robusta è lunga e mischia tipi di carattere. Si controllano lunghezza, presenza di minuscole, maiuscole, cifre e simboli.',
    goal: 'Scrivi forza(pw) che restituisce un punteggio 0-5: +1 se lunga almeno 8, +1 per minuscole, +1 per maiuscole, +1 per cifre, +1 per simboli (non alfanumerici). Stampa forza("Pallet-2026").',
    start: 'def forza(pw):\n    punti = 0\n    # +1 lunghezza>=8, +1 minuscole, +1 maiuscole, +1 cifre, +1 simboli\n    return punti\n\nprint(forza("Pallet-2026"))\n',
    sol: 'def forza(pw):\n    punti = 0\n    if len(pw) >= 8:\n        punti += 1\n    if any(c.islower() for c in pw):\n        punti += 1\n    if any(c.isupper() for c in pw):\n        punti += 1\n    if any(c.isdigit() for c in pw):\n        punti += 1\n    if any(not c.isalnum() for c in pw):\n        punti += 1\n    return punti\n\nprint(forza("Pallet-2026"))\n',
    test: 'eq(call("forza", "Pallet-2026"), 5, "\\"Pallet-2026\\" ha tutto: dovrebbe fare 5.")\neq(call("forza", "abc"), 1, "\\"abc\\": solo minuscole, punteggio 1.")\neq(call("forza", "ABCDEFGH"), 2, "\\"ABCDEFGH\\": lunga + maiuscole = 2.")\neq(call("forza", "aB3!"), 4, "\\"aB3!\\": corta ma 4 tipi = 4.")\nhas("5")'
  },
  {
    title: 'Decodifica a strati', pill: 'Un messaggio può essere codificato più volte. Si disfano gli strati in ordine inverso. Qui: prima base64, poi ROT13 sul testo ottenuto.',
    goal: 'dato è stato fatto così: testo -> ROT13 -> base64. Riportalo indietro e stampa il testo in chiaro.',
    start: 'import base64, codecs\ndato = "U3ludDogZmdlbmdiLXN2YW55ci1ieA=="\n# prima togli il base64, poi il ROT13 (modulo codecs: codecs.decode(s, "rot13"))\n',
    sol: 'import base64, codecs\ndato = "U3ludDogZmdlbmdiLXN2YW55ci1ieA=="\npasso1 = base64.b64decode(dato).decode()\nin_chiaro = codecs.decode(passo1, "rot13")\nprint(in_chiaro)\n',
    test: 'import base64, codecs\nexpect = codecs.decode(base64.b64decode("U3ludDogZmdlbmdiLXN2YW55ci1ieA==").decode(), "rot13")\nexpect_out(expect)'
  },
  {
    title: 'Mini-CTF: port scanner + flag', pill: 'Un port scanner prova a connettersi a un elenco di porte e segnala quelle aperte. Qui le "connessioni" sono simulate da un dizionario. Metti insieme quello che hai imparato.',
    goal: 'Tra le porte 20-30 trova quelle "open" in stato, ordinale, e per ciascuna stampa "porta N: SERVIZIO". Poi stampa la flag: gli md5 (prime 4 cifre esadecimali) delle porte aperte, uniti da "-".',
    start: 'import hashlib\nstato = {21: ("closed","ftp"), 22: ("open","ssh"), 25: ("open","smtp"),\n         26: ("closed","-"), 30: ("open","custom")}\n# 1) stampa "porta N: servizio" per le porte open, in ordine crescente\n# 2) stampa la flag: per ogni porta open, md5(str(porta)).hexdigest()[:4], uniti da "-"\n',
    sol: 'import hashlib\nstato = {21: ("closed","ftp"), 22: ("open","ssh"), 25: ("open","smtp"),\n         26: ("closed","-"), 30: ("open","custom")}\naperte = sorted(p for p in stato if stato[p][0] == "open")\nfor p in aperte:\n    print(f"porta {p}: {stato[p][1]}")\npezzi = [hashlib.md5(str(p).encode()).hexdigest()[:4] for p in aperte]\nprint("-".join(pezzi))\n',
    test: 'import hashlib\naperte = [22, 25, 30]\nwant = [f"porta {p}: {s}" for p, s in [(22,"ssh"),(25,"smtp"),(30,"custom")]]\nflag = "-".join(hashlib.md5(str(p).encode()).hexdigest()[:4] for p in aperte)\nwant.append(flag)\nif lines() != want:\n    fail("Output atteso:\\n" + "\\n".join(want) + "\\nOttenuto:\\n" + "\\n".join(lines()))'
  },
];

export default {
  levels: [
    { id: 'base', title: 'Principiante', desc: 'Le basi: print, variabili, if, cicli, liste, funzioni', ex: BEGINNER },
    { id: 'inter', title: 'Intermedio', desc: 'Stringhe, byte, moduli, json, file, errori', ex: INTER },
    { id: 'sec', title: 'Sicurezza', desc: 'Cifrari, XOR, hash, analisi di log, mini-CTF', ex: SEC },
  ],
};
