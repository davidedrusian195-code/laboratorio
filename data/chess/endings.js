// FINALI alla maniera del maestro: pillola breve, poi posizioni da giocare contro il motore.
// goal: mate{moves} | promote | capture{moves} (lascia l'avversario col solo re) | draw{moves} | keep{moves,min}
// expect: 'win' | 'draw' (valutazione attesa per chi gioca), cut = soglia (centipawn) del controllo "hai buttato via il risultato".
export default [
  {
    id: 'kqk', title: 'Matto di donna', sub: 'Re e donna contro re',
    pill: `<p>La donna da sola non dà matto: serve il re. Metodo semplice: la donna si mette a <b>una mossa di cavallo</b> dal re nemico e lo segue, chiudendolo in una scatola sempre più piccola.</p>
<p>Quando il re è sul bordo, fermati: porta il tuo re vicino e poi dai il matto. <b>Attenzione allo stallo</b>: prima di ogni mossa di donna chiediti "il re nero ha ancora una casa libera?"</p>`,
    positions: [
      { fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: { type: 'mate', moves: 14 }, expect: 'win',
        task: 'Dai matto entro 14 mosse.',
        steps: ['Metti la donna a una mossa di cavallo dal re nero: gli togli un sacco di case.', 'Restringi la scatola un passo alla volta, senza dare scacco a vuoto.', 'Re nero sul bordo? Ora avvicina il tuo re fino a fronteggiarlo.', 'Prima di ogni mossa di donna controlla che il nero abbia una mossa legale (niente stallo).'],
        explain: 'La donna lavora come un recinto, il re bianco fa da martello. Il matto arriva sul bordo con il re bianco di fronte (o a un salto di cavallo) a quello nero.' },
      { fen: 'k7/2Q5/8/8/8/8/8/4K3 w - - 0 1', goal: { type: 'mate', moves: 12 }, expect: 'win',
        task: 'Il re nero è già in gabbia. Dai matto entro 12 mosse, senza stallo.',
        steps: ['Conta le mosse del nero: in questo momento ne ha zero!', 'Se muovi il re, è stallo. Prima dai aria al re nero con la donna.', 'Poi porta il re bianco verso c7/b6 e chiudi.'],
        explain: 'Con il nero senza mosse legali, qualsiasi mossa che non gli liberi una casa è stallo. Si sposta la donna (per esempio Dd7 o De7), poi arriva il re.' },
      { fen: '8/8/3k4/8/8/8/8/K6Q w - - 0 1', goal: { type: 'mate', moves: 16 }, expect: 'win',
        task: 'Re bianco lontano: dai matto entro 16 mosse.',
        steps: ['Prima restringi con la donna (salto di cavallo).', 'Il tuo re deve fare tanta strada: non avere fretta, la donna tiene la scatola.', 'Ricordati lo stallo quando il re nero è nell\'angolo.'],
        explain: 'Stesso metodo: donna a salto di cavallo, il re nero finisce sul bordo, il re bianco arriva, matto.' },
    ],
  },
  {
    id: 'krk', title: 'Matto di torre', sub: 'Re e torre contro re',
    pill: `<p>Con la torre il matto si dà solo sul bordo, con i re <b>in opposizione</b> (uno di fronte all'altro) e la torre che dà scacco lungo il bordo.</p>
<p>Metodo: la torre taglia il re nero, il tuo re si avvicina. Quando i re sono di fronte, scacco di torre e la scatola si stringe di una traversa. Se il re nero scappa di lato, una <b>mossa d'attesa</b> della torre lo costringe a tornare.</p>`,
    positions: [
      { fen: '3k4/8/4K3/8/8/8/8/7R w - - 0 1', goal: { type: 'mate', moves: 4 }, expect: 'win',
        task: 'Dai matto entro 4 mosse.',
        steps: ['Se dai scacco subito il re scappa: i re non sono di fronte.', 'Togli al re nero la colonna c con la torre: dove può andare?', 'Quando i re si fronteggiano, scacco lungo l\'ottava traversa.'],
        explain: 'Tc1! toglie la colonna c: il nero deve andare in e8, di fronte al re bianco, e Tc8 è matto.' },
      { fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', goal: { type: 'mate', moves: 25 }, expect: 'win',
        task: 'Dalla posizione aperta: matto entro 25 mosse.',
        steps: ['Usa la torre per tagliare il re nero su una traversa o colonna.', 'Avvicina il re bianco tenendo la torre lontana dal re nero (non fartela prendere).', 'Re di fronte → scacco di torre, la scatola si stringe.', 'Re nero di lato → mossa d\'attesa di torre.'],
        explain: 'Taglia, avvicina il re, opposizione, scacco: ripeti finché il re nero è sull\'ultima traversa.' },
    ],
  },
  {
    id: 'opp', title: 'Re e pedone: l\'opposizione', sub: 'Chi deve muovere perde terreno',
    pill: `<p>Due re sulla stessa colonna con <b>una casa in mezzo</b>: chi deve muovere deve cedere il passo. Chi non deve muovere "ha l'opposizione".</p>
<p>Con re e pedone contro re: se il tuo re sta <b>davanti</b> al pedone e hai l'opposizione, passi e fai la regina. Una mossa di pedone di riserva serve a regalare la mossa all'avversario. In difesa: tieni il re davanti al pedone e prendi tu l'opposizione.</p>`,
    positions: [
      { fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina (e tienila).',
        steps: ['I re sono in opposizione e tocca a te: muovere il re ora cederebbe terreno?', 'Hai una mossa di pedone di riserva: cosa succede se la usi adesso?', 'Dopo, avanza con il re davanti al pedone, non il pedone davanti al re.'],
        explain: 'e3! regala la mossa al nero: ora è lui a dover cedere e il re bianco passa (anche Rd4/Rf4 vincono). Errori tipici: spingere subito e4? o ritirare il re.' },
      { fen: '8/4k3/8/8/4K3/4P3/8/8 b - - 0 1', goal: { type: 'draw', moves: 10 }, expect: 'draw', cut: 300,
        task: 'Giochi col Nero: patta per 10 mosse.',
        steps: ['Dove deve stare il tuo re rispetto a quello bianco?', 'Opposizione: re di fronte con una casa in mezzo, e deve muovere lui.', 'Quando il pedone avanza, torna indietro DRITTO davanti a lui.'],
        explain: 'Re6! prende l\'opposizione. Ogni altra mossa lascia passare il re bianco in d5/f5 e il pedone promuove.' },
      { fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Re in sesta: fai la regina.',
        steps: ['Il re bianco blocca il pedone: deve fare spazio.', 'Spostalo di lato in sesta traversa, non indietro.', 'Poi il pedone avanza con il re accanto.'],
        explain: 'Rd6 o Rf6: il re resta in sesta, controlla le case davanti al pedone e il nero non può fermarlo. Re5? o Rf5? ritirano il re e il nero torna in opposizione.' },
    ],
  },
  {
    id: 'keysq', title: 'Re e pedone: le case chiave', sub: 'Prima il re, poi il pedone',
    pill: `<p>Ogni pedone ha delle <b>case chiave</b>: se il tuo re ci arriva, vinci qualunque cosa faccia l'avversario. Per un pedone fino alla 4ª traversa sono le tre case <b>due traverse davanti</b> a lui (pedone e4 → d6, e6, f6).</p>
<p>Regola pratica: il pedone resta indietro, il re va avanti. Spingere il pedone troppo presto avvicina le case chiave al re nemico.</p>`,
    positions: [
      { fen: '8/8/8/8/1k6/8/4P3/4K3 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina.',
        steps: ['Le case chiave del pedone e2 sono d4, e4, f4.', 'Chi arriva prima sulle case chiave? Conta.', 'Muovi il re, non il pedone.'],
        explain: 'Rd2, Rf2 o Rf1: il re corre avanti e conquista una casa chiave. e4? o e3? sono errori: il re nero arriva davanti al pedone.' },
      { fen: '8/8/2k5/8/4P3/4K3/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina: una sola mossa vince.',
        steps: ['Pedone in e4: le case chiave sono d6, e6, f6.', 'Il re nero è vicino a d6. Da che parte devi girare?', 'Il re va davanti al pedone dal lato lontano dal re nero.'],
        explain: 'Rf4! va verso f5 e le case chiave e6/f6. Dopo Rd4? o e5? il nero arriva in tempo e patta.' },
    ],
  },
  {
    id: 'rookpawn', title: 'Il pedone di torre', sub: 'Quando il re va nell\'angolo è patta',
    pill: `<p>Il pedone di torre (colonna a o h) è il più difficile da vincere: se il re che difende arriva <b>nell'angolo</b> davanti al pedone, è patta (o stallo).</p>
<p>Chi attacca vince solo se tiene il re nemico <b>lontano dall'angolo</b>, per esempio bloccandolo sulla colonna c (o f) con il proprio re. Chi difende corre verso l'angolo.</p>`,
    positions: [
      { fen: '8/3k4/1K6/P7/8/8/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina. Il re nero vuole c8/b8.',
        steps: ['Dove vuole andare il re nero?', 'Il tuo re può sbarrargli la strada verso l\'angolo.', 'Dopo, il pedone corre da solo.'],
        explain: 'Rb7! tiene il re nero fuori da c8 e b8 (anche a6 vince). Ra6? o Rb5? lasciano entrare il re nero nell\'angolo: patta.' },
      { fen: '8/8/5k2/8/P7/1K6/8/8 b - - 0 1', goal: { type: 'draw', moves: 12 }, expect: 'draw', cut: 300,
        task: 'Giochi col Nero: arriva in tempo e fai patta (12 mosse).',
        steps: ['Il tuo obiettivo è l\'angolo a8 (o b8/c8 davanti al pedone).', 'Conta le mosse: corri in diagonale.', 'Una volta nell\'angolo resta lì: non uscire.'],
        explain: 'Re7 (o Re6, Re5) e poi Rd7–c7–b8: il re nero arriva nell\'angolo e il bianco non può più vincere. Rg5? si allontana.' },
    ],
  },
  {
    id: 'pawn67', title: 'Pedone in 6ª e 7ª', sub: 'Stallo e re davanti',
    pill: `<p>Con il pedone in <b>7ª</b> e il re che difende davanti, attenzione allo <b>stallo</b>: se il re nero non ha case e non è sotto scacco, è patta.</p>
<p>Con il pedone in <b>6ª</b>: se il pedone avanza dando scacco (re nero davanti), di solito è patta; se avanza <b>senza scacco</b> con il re bianco accanto, vince. In difesa: re davanti al pedone, e sulla casa giusta.</p>`,
    positions: [
      { fen: '3k4/8/3PK3/8/8/8/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina.',
        steps: ['Se muovi il re, il nero si mette in opposizione?', 'Il pedone in d7 senza scacco: dove va il re nero?', 'Poi il re bianco protegge la casa di promozione.'],
        explain: 'd7! (senza scacco): il nero deve andare in c7, il re bianco va in e7 e il pedone promuove. Le mosse di re pattano.' },
      { fen: '8/8/4k3/4P3/5K2/8/8/8 b - - 0 1', goal: { type: 'draw', moves: 10 }, expect: 'draw', cut: 300,
        task: 'Giochi col Nero: patta per 10 mosse.',
        steps: ['Stai davanti al pedone: non allontanarti.', 'Quando il pedone arriva in 6ª con scacco, vai dritto in ottava.', 'Il pedone in 7ª con scacco: il re si mette davanti e arriva lo stallo.'],
        explain: 'Re7, Rd7 o Rf7: il re resta davanti al pedone. Rd5? lascia passare il re bianco.' },
    ],
  },
  {
    id: 'square', title: 'La regola del quadrato', sub: 'Il re prende il pedone?',
    pill: `<p>Disegna il quadrato che va dal pedone alla sua casa di promozione. Se il re che difende <b>entra nel quadrato</b> (con la sua mossa), prende il pedone. Se no, il pedone promuove.</p>
<p>Due trappole: un pedone in 2ª traversa può fare il <b>passo doppio</b> (conta da 3ª); e il re può <b>fare due cose insieme</b>, come nella famosa manovra di Réti.</p>`,
    positions: [
      { fen: '7k/8/p7/8/8/8/6K1/8 w - - 0 1', goal: { type: 'capture', moves: 12 }, expect: 'draw', cut: 300,
        task: 'Ferma il pedone e catturalo (12 mosse).',
        steps: ['Disegna il quadrato a6–a1–f1–f6.', 'Il re bianco è in g2: è dentro?', 'Con una mossa entri nel quadrato: quale casa?'],
        explain: 'Rf2, Rf3 o Rf1 entrano nel quadrato. Rg3? o Rg1? restano fuori e il pedone promuove.' },
      { fen: '8/8/8/8/8/6k1/P7/7K w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina.',
        steps: ['Il pedone in 2ª può fare due passi.', 'Dopo a4, il quadrato è a4–a8–e8–e4: il re nero ci entra?', 'Confronta con a3: quale quadrato è più piccolo?'],
        explain: 'a4! sfrutta il passo doppio: il re nero non entra più nel quadrato. a3? e Rg1? lasciano tempo al nero.' },
      { fen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1', goal: { type: 'draw', moves: 10 }, expect: 'draw', cut: 300,
        task: 'Sembra perso. Trova la patta (10 mosse).',
        steps: ['Il re bianco è fuori dal quadrato di h5... in linea retta.', 'Il re in diagonale si avvicina sia al pedone h sia al tuo pedone c.', 'Cerca una mossa che tenga due minacce insieme.'],
        explain: 'Manovra di Réti: Rg7! poi Rf6–e5. Il re insegue il pedone h e intanto aiuta il pedone c: il nero non può fare tutte e due le cose.' },
    ],
  },
  {
    id: 'race', title: 'Gare di pedoni', sub: 'Conta le mosse',
    pill: `<p>Quando due pedoni corrono, <b>conta</b>: quante mosse a ciascuno per promuovere? Chi arriva prima vince... a meno che l'altro promuova con <b>scacco</b>, o la nuova donna controlli la casa di promozione avversaria.</p>
<p>Prima di spingere, guarda anche dove sono i re: un re che blocca il pedone o la nuova donna cambia il conto.</p>`,
    positions: [
      { fen: '8/6p1/8/8/1P6/8/8/K6k w - - 0 1', goal: { type: 'capture', moves: 20 }, expect: 'win', cut: 300,
        task: 'Vinci: promuovi e poi ferma il pedone nero (20 mosse).',
        steps: ['Conta: quante mosse ti servono per promuovere? E al nero?', 'Il tuo re in a1 ti aiuta o ti ostacola?', 'Spingi subito: ogni tempo conta.'],
        explain: 'b5! e il bianco promuove per primo; poi la donna ferma il pedone g (donna contro pedone in 7ª non di torre o alfiere: vince). Una mossa di re regala il tempo decisivo.' },
      { fen: '8/8/8/p7/7P/8/8/2k2K2 w - - 0 1', goal: { type: 'draw', moves: 10 }, expect: 'draw', cut: 300,
        task: 'Il nero sembra più veloce. Salva la partita (10 mosse).',
        steps: ['Conta le mosse di entrambi i pedoni.', 'Una mossa di re ora fa perdere un tempo prezioso?', 'Promuoverete quasi insieme: basta?'],
        explain: 'h5! subito: entrambi promuovono e si arriva a donna contro donna, patta. Ogni mossa di re perde la corsa.' },
    ],
  },
  {
    id: 'breakthrough', title: 'Sfondamento di pedoni', sub: 'Tre contro tre',
    pill: `<p>Con tre pedoni contro tre affiancati, si può creare un pedone passato con un <b>sacrificio</b>: si spinge il pedone centrale, e dopo le catture un pedone passa.</p>
<p>Funziona se i re sono <b>lontani</b>: prima di sfondare conta se il re avversario arriva in tempo. Se è vicino, lo sfondamento è un regalo.</p>`,
    positions: [
      { fen: '8/ppp5/8/PPP5/8/8/8/k6K w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 150,
        task: 'Fai la regina con uno sfondamento.',
        steps: ['I re sono lontanissimi: è il momento di sfondare.', 'Spingi il pedone centrale.', 'Dopo la cattura, spingi il pedone che crea un passato.'],
        explain: 'b6! Se cxb6 a6! bxa6 c6 e il pedone c promuove; se axb6 c6! bxc6 a6.' },
      { fen: '6k1/5ppp/8/5PPP/8/8/8/K7 w - - 0 1', goal: { type: 'draw', moves: 8 }, expect: 'draw', cut: 300,
        task: 'Qui il re nero è vicino. Non perdere (8 mosse).',
        steps: ['Se sfondi, il re nero mangia i pedoni passati?', 'Quanto ci mette il tuo re ad aiutare?', 'A volte la mossa giusta è aspettare.'],
        explain: 'Lo sfondamento g6? qui perde: il re nero in g8 ferma tutto. Meglio avvicinare il re (Rb1, Rb2).' },
    ],
  },
  {
    id: 'activeking', title: 'Il re attivo', sub: 'Nei finali il re è un pezzo d\'attacco',
    pill: `<p>Nei finali il re smette di nascondersi: va al <b>centro</b> e poi verso i pedoni avversari. Un re attivo vale spesso un pedone.</p>
<p>Prima di spingere pedoni chiediti: il mio re può entrare? Dove sono i pedoni deboli dell'avversario?</p>`,
    positions: [
      { fen: '8/p4k2/1p6/8/3K4/1P6/P7/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Fai la regina usando il re.',
        steps: ['Dov\'è il re nero? Quanto è lontano dal lato di donna?', 'Il tuo re punta ai pedoni neri (c6, b7, a7).', 'Le mosse di pedone possono aspettare.'],
        explain: 'Rd5! (o Rc4) e il re entra in c6: i pedoni neri cadono. Spingere a4? o b4? perde tempo e il re nero torna.' },
      { fen: '8/5k2/1p4p1/p7/P2K4/1P4P1/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Fai la regina.',
        steps: ['Il re bianco è più attivo: quale debolezza può attaccare?', 'Il pedone b6 è difeso solo da... nessuno.', 'Entra con il re, senza ritirarti.'],
        explain: 'Rc4 o Rd5: il re va verso b5 e prende b6, poi i pedoni bianchi passano. Ritirarsi (Rc3? Re3?) butta via il vantaggio.' },
    ],
  },
  {
    id: 'rookbehind', title: 'Torre dietro al pedone passato', sub: 'Regola di Tarrasch',
    pill: `<p>La torre va <b>dietro</b> al pedone passato: al tuo, per spingerlo (più avanza, più la torre è attiva); a quello avversario, per frenarlo (più avanza, più la sua torre diventa passiva).</p>
<p>La torre davanti al pedone invece diventa una guardia passiva. In questi finali conta l'<b>attività</b> più del materiale.</p>`,
    positions: [
      { fen: '1r4k1/5ppp/P7/8/8/8/5PPP/R5K1 w - - 0 1', goal: { type: 'keep', moves: 10, min: 250 }, expect: 'win', cut: 250,
        task: 'Mantieni un vantaggio decisivo (almeno +2,5) per 10 mosse.',
        steps: ['La tua torre è già dietro al pedone: spingilo!', 'Con il pedone in 7ª la torre nera è inchiodata in a8.', 'Poi porta il re verso il centro e i pedoni neri.'],
        explain: 'a7! lega la torre nera in a8 e il re nero non può muoversi troppo (Txa7 sarebbe possibile solo dopo). Poi il re bianco avanza: il nero è senza mosse utili.' },
      { fen: '8/6k1/8/8/8/p7/6K1/1R6 w - - 0 1', goal: { type: 'capture', moves: 15 }, expect: 'win', cut: 250,
        task: 'Ferma e cattura il pedone nero (15 mosse).',
        steps: ['La torre dietro al pedone lo controlla per tutta la colonna.', 'Il re bianco deve arrivare a dare il colpo finale.', 'Non lasciare che il re nero lo sostenga.'],
        explain: 'Ta1 (dietro al pedone) e il re va verso b2/a2: il pedone cade. Anche altre mosse vincono, ma l\'idea è sempre la torre dietro.' },
    ],
  },
  {
    id: 'lucena', title: 'Lucena: costruire il ponte', sub: 'Torre e pedone contro torre, vincere',
    pill: `<p>Posizione di Lucena: il tuo re è davanti al pedone in 7ª, il re nero è tagliato di lato. Il problema: il re bianco deve uscire, ma la torre nera dà scacchi dal lato.</p>
<p>Soluzione, il <b>ponte</b>: prima scacco per spingere via il re nero, poi la torre in <b>4ª traversa</b>. Quando il re esce e arrivano gli scacchi, la torre si interpone e fa da scudo.</p>`,
    positions: [
      { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Promuovi e tieni la donna.',
        steps: ['Prima allontana il re nero di un\'altra colonna con uno scacco.', 'Poi la torre in quarta traversa: sarà il ponte.', 'Ora esci con il re verso il lato della torre nera; agli scacchi rispondi interponendo la torre.'],
        explain: 'Td1+ Re7, Td4! (il ponte), poi Rc7 e quando la torre nera dà scacco il re si avvicina e la torre si interpone in c4 o b4. Anche Tc4 subito funziona.' },
      { fen: '3K4/3P1k2/8/8/8/8/7r/4R3 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Promuovi e tieni la donna.',
        steps: ['Il re nero è vicino: scacco per allontanarlo?', 'Torre in quarta traversa (Te4 o Tf4).', 'Re fuori verso c7/c8 e torre che si interpone.'],
        explain: 'Stesso schema: allontani il re nero, ponte in 4ª, poi il re esce e la torre fa da scudo.' },
    ],
  },
  {
    id: 'philidor', title: 'Philidor: la difesa in 3ª traversa', sub: 'Torre e pedone contro torre, pattare',
    pill: `<p>Difesa di Philidor: il re nero sta davanti al pedone, la torre sulla <b>3ª traversa dal tuo lato</b> (6ª per il Nero) e impedisce al re bianco di avanzare.</p>
<p>Quando il pedone arriva in 6ª, il re bianco non ha più riparo: la torre va subito <b>in fondo</b> e dà scacchi da dietro. Errore classico: torre passiva in ottava troppo presto.</p>`,
    positions: [
      { fen: '4k3/7r/8/3PK3/8/8/8/R7 b - - 0 1', goal: { type: 'draw', moves: 12 }, expect: 'draw', cut: 250,
        task: 'Giochi col Nero: patta per 12 mosse.',
        steps: ['La torre in 6ª traversa (Th6) tiene il re bianco fuori.', 'Aspetta lì con la torre lungo la traversa.', 'Se il pedone va in d6, torre giù in prima traversa e scacchi da dietro.'],
        explain: 'Th6! è la posizione di Philidor. Se d6, Th1! e scacchi da dietro: il re bianco non ha riparo davanti al pedone.' },
      { fen: '3k4/8/3P3r/4K3/8/8/8/2R5 b - - 0 1', goal: { type: 'draw', moves: 12 }, expect: 'draw', cut: 250,
        task: 'Il pedone è già in 6ª. Patta per 12 mosse.',
        steps: ['Il pedone in d6 non protegge più il re bianco dagli scacchi.', 'Torre lontana e scacchi da dietro.', 'Il re nero resta davanti al pedone.'],
        explain: 'Th5+ o Th8/Th1 e scacchi continui: il re bianco non trova riparo. Tenere la torre in 6ª ora non serve più.' },
    ],
  },
  {
    id: 'rookvspawn', title: 'Torre contro pedone', sub: 'Il re fa la differenza',
    pill: `<p>La torre di solito vince contro un pedone, ma solo se il tuo <b>re arriva in tempo</b>. Metodo: la torre taglia il re nemico (colonna o traversa) o si mette dietro al pedone, e il re si avvicina.</p>
<p>Se il pedone è già avanzato e appoggiato dal suo re, a volte la torre deve accontentarsi della patta: prima del materiale conta il tempo.</p>`,
    positions: [
      { fen: '8/8/8/8/1k6/2p5/8/5K1R w - - 0 1', goal: { type: 'capture', moves: 15 }, expect: 'win', cut: 250,
        task: 'Vinci il pedone (15 mosse).',
        steps: ['Il tuo re è vicino: portalo verso il pedone.', 'La torre può mettersi dietro al pedone (colonna c) o tagliare il re.', 'Non lasciare il pedone arrivare in c1 protetto.'],
        explain: 'Re2 (o Th3/Tc1) e il re arriva in d3: il pedone cade.' },
      { fen: '8/8/8/8/8/2k5/1p6/4K2R w - - 0 1', goal: { type: 'draw', moves: 10 }, expect: 'draw', cut: 300,
        task: 'Il pedone è pericoloso: non perdere (10 mosse).',
        steps: ['b1=D è una minaccia immediata?', 'La torre controlla la prima traversa: tienila lì o dai scacco.', 'Il re bianco non deve finire troppo lontano.'],
        explain: 'Re2, Rf2 o Th3+ tengono la patta. Th4? Th5? lasciano promuovere con guadagno di tempo.' },
    ],
  },
  {
    id: 'qvsp', title: 'Donna contro pedone in 7ª', sub: 'E le eccezioni di alfiere e torre',
    pill: `<p>Contro un pedone centrale o di cavallo in 7ª, la donna vince: con scacchi e attacchi costringe il re nemico a <b>mettersi davanti al pedone</b>; ogni volta guadagni un tempo e avvicini il tuo re.</p>
<p>Eccezioni: con pedone di <b>alfiere</b> o di <b>torre</b> il re che difende ha il trucco dello <b>stallo</b> (va nell'angolo invece di proteggere il pedone). Spesso è patta se il re che attacca è lontano.</p>`,
    positions: [
      { fen: '8/8/8/8/8/8/3pk3/K6Q w - - 0 1', goal: { type: 'capture', moves: 20 }, expect: 'win', cut: 300,
        task: 'Vinci il pedone d2 (20 mosse).',
        steps: ['Scacchi e attacchi al pedone avvicinandoti con la donna.', 'Obiettivo: il re nero in d1, davanti al pedone.', 'In quel momento hai un tempo: avvicina il re bianco.'],
        explain: 'Dh5+/Dh2 e poi a zig-zag (De4+, Dd3...) finché il re nero è in d1. Il re bianco fa un passo ogni volta. Alla fine il pedone cade.' },
      { fen: '6K1/8/8/8/1Q6/8/2pk4/8 b - - 0 1', goal: { type: 'draw', moves: 10 }, expect: 'draw', cut: 300,
        task: 'Giochi col Nero (pedone di alfiere): patta per 10 mosse.',
        steps: ['Dove deve stare il tuo re per non perdere il pedone?', 'Il trucco: se la donna prende il pedone, sei in stallo?', 'Quando ti cacciano davanti al pedone, vai verso l\'angolo a1/b1.'],
        explain: 'Re2, Rd1 o Rc1 tengono il pedone; nei momenti critici il re va in b1/a1: se la donna prende c2 è stallo.' },
    ],
  },
  {
    id: 'wrongbishop', title: 'Alfiere di colore sbagliato', sub: 'Pedone di torre e angolo',
    pill: `<p>Alfiere e pedone di torre: se l'alfiere <b>non controlla</b> la casa di promozione (colore sbagliato) e il re nemico arriva nell'angolo, è <b>patta</b>: non lo puoi più cacciare.</p>
<p>Chi difende corre verso l'angolo. Chi attacca deve impedirlo, oppure avere l'alfiere del colore giusto.</p>`,
    positions: [
      { fen: '8/8/8/8/2k4P/8/4B3/6K1 b - - 0 1', goal: { type: 'draw', moves: 12 }, expect: 'draw', cut: 300,
        task: 'Giochi col Nero: arriva in h8 e patta (12 mosse).',
        steps: ['L\'alfiere bianco è su case chiare; h8 è scura.', 'Il tuo obiettivo è l\'angolo h8 (o g8/g7).', 'Qual è la strada più corta? Attento ai controlli dell\'alfiere.'],
        explain: 'Rd5! e poi Re6–f7–g8: il re arriva nell\'angolo. Le altre mosse sono troppo lente.' },
      { fen: '8/8/8/8/2k4P/8/3B4/6K1 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 300,
        task: 'Qui l\'alfiere è del colore giusto. Promuovi.',
        steps: ['L\'alfiere scuro controlla h8.', 'Spingi il pedone, il re nero non può fermarlo da solo.', 'Usa l\'alfiere per controllare le case davanti al pedone.'],
        explain: 'Con l\'alfiere scuro la casa h8 è controllata: il pedone promuove anche con il re nero vicino.' },
    ],
  },
  {
    id: 'triangulation', title: 'Triangolazione', sub: 'Perdere un tempo con il re',
    pill: `<p>A volte vinci solo se <b>tocca all'avversario</b> muovere. Se il tuo re ha tre case a triangolo e quello nemico solo due per rispondere, giri nel triangolo e <b>passi la mossa</b>.</p>
<p>Idea pratica: trova la posizione in cui il nero, se deve muovere, perde. Poi arrivaci in modo che tocchi a lui.</p>`,
    positions: [
      { fen: '8/3k4/2p5/2Pp4/3P1K2/8/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Fai la regina.',
        steps: ['Bersaglio: il pedone d5. Ci arrivi da e5.', 'Re bianco in e5 e re nero in e7 con il nero a muovere: il nero perde.', 'Scegli la casa che ti fa arrivare lì con il tempo giusto.'],
        explain: 'Rf5! Se Re7 Re5 e il nero deve cedere; se Rd8/Re8 il re bianco va avanti (Rf6). Re5? subito permette Re7 con il bianco a muovere: patta.' },
      { fen: '8/3k4/2p2K2/2Pp4/3P4/8/8/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Fai la regina.',
        steps: ['Re6 sembra naturale... ma c\'è una casa da cui il nero risponde?', 'Torna di un passo per guadagnare il tempo.', 'Triangolo: f6–f5–e5 (oppure f7).'],
        explain: 'Rf5! (o Rf7) perde un tempo: il nero non può mantenere la posizione giusta e il re bianco entra. Mosse "dirette" come Re5? o Rg6? pattano.' },
    ],
  },
  {
    id: 'zugzwang', title: 'Zugzwang', sub: 'Costretto a peggiorare',
    pill: `<p><b>Zugzwang</b>: qualunque mossa peggiora la tua posizione, ma devi muovere. Nei finali di pedoni è l'arma principale.</p>
<p>Due strumenti: una <b>mossa di pedone di riserva</b> (un tempo da spendere al momento giusto) e la scelta della casa del re che mette l'avversario "in mossa". Non sprecare i tempi di riserva troppo presto.</p>`,
    positions: [
      { fen: '8/8/8/1p1k4/1P6/3K4/P7/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Fai la regina.',
        steps: ['Il tuo pedone a2 ha mosse di riserva: tienile per dopo.', 'Con quale mossa di re metti il nero in zugzwang?', 'Il bersaglio è il pedone b5.'],
        explain: 'Rc3! e il nero è in zugzwang: qualunque mossa di re lascia entrare il re bianco (in d4 o in b3–a5 verso b5). I tempi a3/a4 servono più tardi: a3? subito li spreca e pareggia.' },
      { fen: '8/5pk1/6p1/4K2p/7P/6P1/5P2/8 w - - 0 1', goal: { type: 'promote' }, expect: 'win', cut: 200,
        task: 'Fai la regina.',
        steps: ['Il re nero difende f7 e g6. Se dovesse muovere?', 'Hai mosse di pedone che non cambiano nulla... tranne il turno.', 'Dopo, il re bianco entra in d6/e7 o f6.'],
        explain: 'f3! (o f4): mossa d\'attesa, il nero è in zugzwang e deve far entrare il re bianco. Le mosse di re (Rd5? Rf4?) lasciano la posizione in equilibrio.' },
    ],
  },
];
