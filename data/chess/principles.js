// PRINCIPI: niente repertorio, solo idee. Ogni quiz: posizione (da mosse o FEN), tre mosse candidate, una giusta.
// Le scelte sono verificate con Stockfish (tests/chess/verify-principles.mjs).
export default [
  {
    id: 'centro', title: 'Il centro', sub: 'Occupa e controlla e4, d4, e5, d5',
    pill: `<p>Le case centrali sono le più preziose: un pezzo al centro controlla più case e arriva prima dappertutto. In apertura metti <b>pedoni al centro</b> (e4/d4) e sostienili con i pezzi.</p><p>Se l'avversario ti lascia il centro, prendilo; se lo occupa, attaccalo con i pedoni (…c5, …e5, …d5).</p>`,
    quiz: [
      { moves: 'e4 e5 Nf3 d6', q: 'Il Nero gioca in modo passivo. Cosa fai?', a: 'd4',
        options: { d4: 'Giusto: occupi il centro e apri le linee per i pezzi.', Ng5: 'Il cavallo si muove di nuovo e non minaccia niente di serio: …h6 o …Be7 e hai perso tempo.', b4: 'Pedone regalato lontano dal centro.' } },
      { moves: 'e4 c5 Nf3 d6 d4', q: 'Giochi col Nero: il Bianco attacca il centro.', a: 'cxd4',
        options: { cxd4: 'Giusto: cambi un pedone laterale per uno centrale.', h6: 'Perdi tempo mentre il Bianco si prende il centro.', a5: 'Lento e senza scopo.' } },
      { fen: 'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2', q: 'Giochi col Nero: il Bianco ha due pedoni al centro. Come reagisci?', a: 'e6',
        options: { e6: 'Giusto: prepari …d5 e liberi l\'alfiere f8.', Ng8: 'Torni indietro: perdi due tempi.', h5: 'Non tocca il centro e indebolisce il re.' } },
    ],
  },
  {
    id: 'sviluppo', title: 'Sviluppo', sub: 'Prima i pezzi leggeri',
    pill: `<p>In apertura conta il <b>tempo</b>: ogni mossa deve portare un pezzo nuovo in gioco. Prima cavalli e alfieri, poi l'arrocco, poi le torri.</p><p>La donna uscita presto diventa un bersaglio: l'avversario la attacca sviluppandosi e guadagna tempi.</p>`,
    quiz: [
      { moves: 'e4 e5 Nf3 Nc6', q: 'Come continui?', a: 'Bc4',
        options: { Bc4: 'Giusto: sviluppi un pezzo verso il centro e prepari l\'arrocco.', Qe2: 'La donna blocca l\'alfiere f1: sviluppo peggiore.', a3: 'Non sviluppa nulla.' } },
      { moves: 'd4 d5 c4 e6', q: 'Come continui?', a: 'Nc3',
        options: { Nc3: 'Giusto: cavallo sviluppato che preme su d5.', Qa4: 'Donna fuori presto: si gioca …c6 o …Nc6 e la donna deve muovere ancora.', h4: 'Nessuno sviluppo, solo debolezze.' } },
      { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', q: 'Giochi col Nero. Quale mossa?', a: 'Bc5',
        options: { Bc5: 'Giusto: alfiere attivo, poi arrocco.', Qe7: 'La donna blocca l\'alfiere f8 e ritarda l\'arrocco.', h5: 'Spinta senza scopo: il Bianco si sviluppa e tu no.' } },
    ],
  },
  {
    id: 'arrocco', title: 'Arrocco', sub: 'Re al sicuro, torri collegate',
    pill: `<p>Il re al centro è esposto quando le colonne si aprono. Di solito si arrocca <b>presto</b>, nelle prime 10 mosse: il re va al riparo e la torre entra in gioco.</p><p>Dopo l'arrocco non spingere senza motivo i pedoni davanti al re.</p>`,
    quiz: [
      { moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6', q: 'Tutti i pezzi leggeri del lato di re sono fuori. E ora?', a: 'O-O',
        options: { 'O-O': 'Giusto: re al sicuro, torre verso il centro.', Ng5: 'Attacco prematuro: dopo …O-O il cavallo non ha appoggi.', Rg1: 'Togli al re la possibilità di arroccare.' } },
      { moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3', q: 'Giochi col Nero. Quale mossa?', a: 'O-O',
        options: { 'O-O': 'Giusto: il re va al sicuro prima che il centro si apra.', g5: 'Indebolisce il tuo re senza motivo.', Kf8: 'Rinunci all\'arrocco e la torre h8 resta fuori gioco.' } },
    ],
  },
  {
    id: 'tempi', title: 'Non muovere due volte lo stesso pezzo', sub: 'Ogni mossa un pezzo nuovo',
    pill: `<p>In apertura muovere di nuovo un pezzo già sviluppato regala tempi all'avversario. Eccezioni: quando catturi, quando il pezzo è attaccato, o quando c'è un guadagno concreto.</p><p>Domanda da farti: "questa mossa sviluppa qualcosa di nuovo?"</p>`,
    quiz: [
      { moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5', q: 'Il cavallo f3 può saltare in g5. Conviene?', a: 'O-O',
        options: { 'O-O': 'Giusto: completi lo sviluppo; l\'attacco a f7 può aspettare.', Ng5: 'Secondo movimento dello stesso pezzo: dopo …Nh6 o …Qf6 hai solo perso tempo.', Bxf7: 'Sacrificio senza seguito: perdi un pezzo per un pedone.' } },
      { moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6', q: 'Come continui?', a: 'Bb5',
        options: { Bb5: 'Giusto: sviluppi un pezzo nuovo.', Ng5: 'Lo stesso cavallo di nuovo, senza minacce vere.', Nh4: 'Il cavallo va sul bordo e torna indietro di fatto.' } },
    ],
  },
  {
    id: 'piani', title: 'Piani nel mediogioco', sub: 'Colonne aperte, case forti, pezzi cattivi',
    pill: `<p>Finito lo sviluppo, cerca un <b>piano</b>: torri sulle colonne aperte, cavalli su case forti che i pedoni avversari non possono attaccare (avamposti), migliorare il pezzo peggiore.</p><p>Attacca dalla parte dove hai più spazio o più pedoni; non aprire il gioco dove sei più debole.</p>`,
    quiz: [
      { fen: '2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1', q: 'Finale di torri. La colonna d è tua. Quale piano?', a: 'Rd7',
        options: { Rd7: 'Giusto: la torre in settima attacca i pedoni e lega il re nero.', Rb1: 'Torre passiva a difesa di b2: la torre attiva è metà del vantaggio.', a4: 'Mossa di pedone che non cambia nulla: la torre nera entra in c2.' } },
      { fen: 'r1b2rk1/pp1nqppp/2p5/3p4/3P4/2NBP3/PP3PPP/R2Q1RK1 w - - 0 11', q: 'Struttura Carlsbad. Quale mossa segue un piano sensato?', a: 'Qc2',
        options: { Qc2: 'Giusto: la donna guarda h7 e prepara Tab1 e b4 (attacco di minoranza).', g4: 'Spinta davanti al tuo re senza preparazione: indebolisce tutto.', Bxh7: 'Sacrificio che non funziona: il re nero prende e non c\'è seguito.' } },
    ],
  },
  {
    id: 'conversione', title: 'Convertire il vantaggio', sub: 'Semplifica, non complicare',
    pill: `<p>Con materiale in più, <b>cambia i pezzi</b> (non i pedoni): meno pezzi restano, più pesa il tuo vantaggio. Togli contro-gioco: controlla prima le minacce dell'avversario.</p><p>In vantaggio la mossa sicura che non regala nulla è spesso migliore della mossa "brillante".</p>`,
    quiz: [
      { fen: '3r2k1/5ppp/8/8/3q4/2N5/5PPP/3Q1RK1 w - - 0 1', q: 'Hai un cavallo in più, ma la donna nera è molto attiva. Quale mossa?', a: 'Qxd4',
        options: { Qxd4: 'Giusto: cambi le donne, sparisce il contro-gioco e il finale con un pezzo in più è facile.', Qe2: 'Lasci la donna nera al centro: il Nero attacca f2 e il cavallo.', Qc1: 'Donna passiva: il Nero resta attivo al centro e cerca contro-gioco.' } },
      { fen: '6k1/5ppp/8/8/8/8/1r3PPP/1R3BK1 w - - 0 1', q: 'Hai un alfiere in più. Quale mossa?', a: 'Rxb2',
        options: { Rxb2: 'Giusto: cambi le torri e il finale di alfiere contro pedoni è vinto.', Rc1: 'Lasci alla torre nera la seconda traversa.', g3: 'Ignori la torre nera attiva.' } },
    ],
  },
  {
    id: 'controllo', title: 'Prima di muovere: cosa minaccia?', sub: 'Il controllo che evita i regali',
    pill: `<p>Prima di ogni mossa: <b>cosa vuole fare l'avversario con la sua ultima mossa?</b> Scacchi, catture, minacce. Poi: i miei pezzi non difesi sono al sicuro?</p><p>Molte partite a 1600 si decidono per un pezzo lasciato in presa, non per la strategia.</p>`,
    quiz: [
      { moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4', q: 'Il Nero ha giocato …Cd4. Prendi in e5?', a: 'Nxd4',
        options: { Nxd4: 'Giusto: semplice e buono, il cavallo al centro sparisce.', Nxe5: 'Dopo …Dg5! la donna attacca cavallo e g2: perdi materiale.', c3: 'Dopo …Cxf3+ la tua struttura del lato di re si rovina.' } },
      { moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', q: 'Giochi col Nero: il Bianco minaccia f7. Come difendi?', a: 'd5',
        options: { d5: 'Giusto: chiudi la diagonale dell\'alfiere con tempo.', h6: 'Troppo lento: Cxf7 forchetta donna e torre.', Be7: 'Non para la minaccia: Cxf7 e la torre h8 è attaccata.' } },
    ],
  },
];
