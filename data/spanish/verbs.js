// I verbi più frequenti, coniugati nei tempi del corso.
// Le forme regolari sono generate; le irregolari sono scritte per esteso.
const END = {
  ar: { pres: ['o', 'as', 'a', 'amos', 'áis', 'an'], indef: ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'], imperf: ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'], subj: ['e', 'es', 'e', 'emos', 'éis', 'en'] },
  er: { pres: ['o', 'es', 'e', 'emos', 'éis', 'en'], indef: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'], imperf: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'], subj: ['a', 'as', 'a', 'amos', 'áis', 'an'] },
  ir: { pres: ['o', 'es', 'e', 'imos', 'ís', 'en'], indef: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'], imperf: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'], subj: ['a', 'as', 'a', 'amos', 'áis', 'an'] },
};
const FUT = ['é', 'ás', 'á', 'emos', 'éis', 'án'], COND = ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'];
const HABER = ['he', 'has', 'ha', 'hemos', 'habéis', 'han'];

function verb(inf, it, o = {}) {
  const cls = inf.slice(-2), stem = inf.slice(0, -2), E = END[cls];
  const v = { inf, it };
  for (const t of ['pres', 'indef', 'imperf', 'subj']) v[t] = o[t] || E[t].map(x => stem + x);
  const fs = o.futStem || inf;
  v.fut = FUT.map(x => fs + x);
  v.cond = COND.map(x => fs + x);
  v.ger = o.ger || stem + (cls === 'ar' ? 'ando' : 'iendo');
  v.part = o.part || stem + (cls === 'ar' ? 'ado' : 'ido');
  v.perf = HABER.map(h => h + ' ' + v.part);
  v.imp = o.imp === null ? null : [
    (o.imp && o.imp[0]) || v.pres[2],
    v.subj[2],
    (o.imp && o.imp[1]) || inf.slice(0, -1) + 'd',
    v.subj[5],
  ];
  if (o.note) v.note = o.note;
  return v;
}

export default [
  verb('ser', 'essere (identità, professione, origine, carattere)', {
    pres: ['soy', 'eres', 'es', 'somos', 'sois', 'son'], indef: ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'],
    imperf: ['era', 'eras', 'era', 'éramos', 'erais', 'eran'], subj: ['sea', 'seas', 'sea', 'seamos', 'seáis', 'sean'],
    imp: ['sé', 'sed'], ger: 'siendo', part: 'sido', note: 'Indefinido uguale a «ir»: «fui» = fui / andai. Il contesto chiarisce.' }),
  verb('estar', 'essere, stare (stato, posizione)', {
    pres: ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'], indef: ['estuve', 'estuviste', 'estuvo', 'estuvimos', 'estuvisteis', 'estuvieron'],
    subj: ['esté', 'estés', 'esté', 'estemos', 'estéis', 'estén'], imp: ['está', 'estad'] }),
  verb('haber', 'avere (ausiliare); «hay» = c\'è, ci sono', {
    pres: HABER, indef: ['hube', 'hubiste', 'hubo', 'hubimos', 'hubisteis', 'hubieron'], futStem: 'habr',
    subj: ['haya', 'hayas', 'haya', 'hayamos', 'hayáis', 'hayan'], imp: null,
    note: 'Impersonale: hay, ha habido, hubo, había, habrá, habría, haya. «Hay que» + infinito = bisogna.' }),
  verb('tener', 'avere (possesso, età, obbligo: tener que)', {
    pres: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'], indef: ['tuve', 'tuviste', 'tuvo', 'tuvimos', 'tuvisteis', 'tuvieron'],
    futStem: 'tendr', subj: ['tenga', 'tengas', 'tenga', 'tengamos', 'tengáis', 'tengan'], imp: ['ten', 'tened'] }),
  verb('hacer', 'fare', {
    pres: ['hago', 'haces', 'hace', 'hacemos', 'hacéis', 'hacen'], indef: ['hice', 'hiciste', 'hizo', 'hicimos', 'hicisteis', 'hicieron'],
    futStem: 'har', subj: ['haga', 'hagas', 'haga', 'hagamos', 'hagáis', 'hagan'], imp: ['haz', 'haced'], part: 'hecho' }),
  verb('ir', 'andare', {
    pres: ['voy', 'vas', 'va', 'vamos', 'vais', 'van'], indef: ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'],
    imperf: ['iba', 'ibas', 'iba', 'íbamos', 'ibais', 'iban'], subj: ['vaya', 'vayas', 'vaya', 'vayamos', 'vayáis', 'vayan'],
    imp: ['ve', 'id'], ger: 'yendo', part: 'ido', note: 'Ir a + infinito = futuro vicino: «voy a llamar».' }),
  verb('poder', 'potere, riuscire', {
    pres: ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden'], indef: ['pude', 'pudiste', 'pudo', 'pudimos', 'pudisteis', 'pudieron'],
    futStem: 'podr', subj: ['pueda', 'puedas', 'pueda', 'podamos', 'podáis', 'puedan'], imp: null, ger: 'pudiendo' }),
  verb('decir', 'dire', {
    pres: ['digo', 'dices', 'dice', 'decimos', 'decís', 'dicen'], indef: ['dije', 'dijiste', 'dijo', 'dijimos', 'dijisteis', 'dijeron'],
    futStem: 'dir', subj: ['diga', 'digas', 'diga', 'digamos', 'digáis', 'digan'], imp: ['di', 'decid'], ger: 'diciendo', part: 'dicho',
    note: 'Al telefono in Spagna si risponde «¿Diga?» o «¿Dígame?».' }),
  verb('dar', 'dare', {
    pres: ['doy', 'das', 'da', 'damos', 'dais', 'dan'], indef: ['di', 'diste', 'dio', 'dimos', 'disteis', 'dieron'],
    subj: ['dé', 'des', 'dé', 'demos', 'deis', 'den'], imp: ['da', 'dad'] }),
  verb('ver', 'vedere, guardare', {
    pres: ['veo', 'ves', 've', 'vemos', 'veis', 'ven'], indef: ['vi', 'viste', 'vio', 'vimos', 'visteis', 'vieron'],
    imperf: ['veía', 'veías', 'veía', 'veíamos', 'veíais', 'veían'], subj: ['vea', 'veas', 'vea', 'veamos', 'veáis', 'vean'],
    imp: ['ve', 'ved'], part: 'visto', note: '«Ver la tele», «ver una peli»: guardare = ver.' }),
  verb('saber', 'sapere', {
    pres: ['sé', 'sabes', 'sabe', 'sabemos', 'sabéis', 'saben'], indef: ['supe', 'supiste', 'supo', 'supimos', 'supisteis', 'supieron'],
    futStem: 'sabr', subj: ['sepa', 'sepas', 'sepa', 'sepamos', 'sepáis', 'sepan'], imp: ['sabe', 'sabed'] }),
  verb('querer', 'volere; voler bene', {
    pres: ['quiero', 'quieres', 'quiere', 'queremos', 'queréis', 'quieren'], indef: ['quise', 'quisiste', 'quiso', 'quisimos', 'quisisteis', 'quisieron'],
    futStem: 'querr', subj: ['quiera', 'quieras', 'quiera', 'queramos', 'queráis', 'quieran'], imp: ['quiere', 'quered'] }),
  verb('poner', 'mettere; accendere (la tele, la radio)', {
    pres: ['pongo', 'pones', 'pone', 'ponemos', 'ponéis', 'ponen'], indef: ['puse', 'pusiste', 'puso', 'pusimos', 'pusisteis', 'pusieron'],
    futStem: 'pondr', subj: ['ponga', 'pongas', 'ponga', 'pongamos', 'pongáis', 'pongan'], imp: ['pon', 'poned'], part: 'puesto',
    note: 'Puesta en marcha = messa in servizio. «Ponerse» = mettersi, diventare.' }),
  verb('venir', 'venire', {
    pres: ['vengo', 'vienes', 'viene', 'venimos', 'venís', 'vienen'], indef: ['vine', 'viniste', 'vino', 'vinimos', 'vinisteis', 'vinieron'],
    futStem: 'vendr', subj: ['venga', 'vengas', 'venga', 'vengamos', 'vengáis', 'vengan'], imp: ['ven', 'venid'], ger: 'viniendo',
    note: '«¡Venga!» = dai!, forza!, va bene (molto usato in Spagna).' }),
  verb('salir', 'uscire; partire (treno, volo)', {
    pres: ['salgo', 'sales', 'sale', 'salimos', 'salís', 'salen'], futStem: 'saldr',
    subj: ['salga', 'salgas', 'salga', 'salgamos', 'salgáis', 'salgan'], imp: ['sal', 'salid'],
    note: 'Falso amico: «salir» = uscire. Salire = subir.' }),
  verb('llegar', 'arrivare', {
    indef: ['llegué', 'llegaste', 'llegó', 'llegamos', 'llegasteis', 'llegaron'],
    subj: ['llegue', 'llegues', 'llegue', 'lleguemos', 'lleguéis', 'lleguen'], note: 'g → gu davanti a e: llegué, llegue.' }),
  verb('pasar', 'passare; succedere (¿Qué pasa?)'),
  verb('deber', 'dovere'),
  verb('quedar', 'rimanere; darsi appuntamento (quedar con alguien)', { note: '«¿Quedamos?» = ci vediamo? «Me queda bien» = mi sta bene.' }),
  verb('creer', 'credere', {
    indef: ['creí', 'creíste', 'creyó', 'creímos', 'creísteis', 'creyeron'], ger: 'creyendo', part: 'creído' }),
  verb('hablar', 'parlare'),
  verb('llevar', 'portare (con sé); indossare; da (tempo)', { note: '«Llevo dos años aquí» = sono qui da due anni.' }),
  verb('dejar', 'lasciare; prestare; smettere (dejar de)'),
  verb('seguir', 'seguire; continuare', {
    pres: ['sigo', 'sigues', 'sigue', 'seguimos', 'seguís', 'siguen'], indef: ['seguí', 'seguiste', 'siguió', 'seguimos', 'seguisteis', 'siguieron'],
    subj: ['siga', 'sigas', 'siga', 'sigamos', 'sigáis', 'sigan'], ger: 'siguiendo',
    note: '«Sigo sin saber» = continuo a non sapere. «Seguir + gerundio» = continuare a fare.' }),
  verb('encontrar', 'trovare', {
    pres: ['encuentro', 'encuentras', 'encuentra', 'encontramos', 'encontráis', 'encuentran'],
    subj: ['encuentre', 'encuentres', 'encuentre', 'encontremos', 'encontréis', 'encuentren'] }),
  verb('llamar', 'chiamare; telefonare', { note: '«Me llamo Davide» = mi chiamo Davide.' }),
  verb('pensar', 'pensare', {
    pres: ['pienso', 'piensas', 'piensa', 'pensamos', 'pensáis', 'piensan'],
    subj: ['piense', 'pienses', 'piense', 'pensemos', 'penséis', 'piensen'] }),
  verb('volver', 'tornare; (volver a + inf.) rifare', {
    pres: ['vuelvo', 'vuelves', 'vuelve', 'volvemos', 'volvéis', 'vuelven'],
    subj: ['vuelva', 'vuelvas', 'vuelva', 'volvamos', 'volváis', 'vuelvan'], part: 'vuelto',
    note: '«Vuelve a llamar» = richiama. Participio irregolare: vuelto.' }),
  verb('conocer', 'conoscere', {
    pres: ['conozco', 'conoces', 'conoce', 'conocemos', 'conocéis', 'conocen'],
    subj: ['conozca', 'conozcas', 'conozca', 'conozcamos', 'conozcáis', 'conozcan'] }),
  verb('vivir', 'vivere, abitare'),
  verb('trabajar', 'lavorare (colloquiale: currar)'),
  verb('coger', 'prendere (in Spagna è normale: coger el avión)', {
    pres: ['cojo', 'coges', 'coge', 'cogemos', 'cogéis', 'cogen'],
    subj: ['coja', 'cojas', 'coja', 'cojamos', 'cojáis', 'cojan'], note: 'g → j davanti a o/a: cojo, coja.' }),
];
