// Il pitch del progetto: le linee guida per raccontare davanti a una platea la
// storia dietro il lavoro della Task Force. Non è un capitolo del libro: è una
// tappa dopo il libro, con il suo completamento, il copione e le slide.
// Modulo ES puro, condiviso tra browser (UI, Maia) e server (contesto di Maia, test).

import { SECTIONS, NASCOSTI, capShort, FASCE, SUPERVISIONE, COMPETENZE, LIVELLI_COMP, FIELDS, items, filled, protoWorkflow } from './model.js';
import { workflowsOf, readingOrder } from './grafo-core.js';
import { protoData, protoModel, casiDaTesto } from './prototipo.js';
import { AIMPRO_LOGO, AIMPRO_NOME } from './aimpro-logo.js';

/** La tappa del pitch, con la stessa forma di una voce di SECTIONS. */
export const PITCH = { key: 'pitch', n: '★', titolo: 'Pitch', num: 'Il pitch', short: 'Pitch', giorno: 'pitch', tempo: '45 minuti' };

/** Capitoli e pitch: ciò in cui Maia sa guidare. */
export const GUIDE_SECTIONS = [...SECTIONS, PITCH];
export const findSection = (key) => GUIDE_SECTIONS.find((s) => s.key === key) || null;

export const DURATE = { 3: '3 minuti', 5: '5 minuti', 7: '7 minuti', 10: '10 minuti' };
export const DURATA_STD = 5;
/** Ritmo di chi parla in pubblico senza correre (italiano, con le pause). */
export const PAROLE_AL_MINUTO = 130;
/** Il messaggio da ricordare non supera queste parole. */
export const MAX_PAROLE_MESSAGGIO = 15;
/** Di quanto si può sforare la durata prima dell'avviso. */
const TOLLERANZA = 1.1;

/**
 * L'arco del pitch: otto momenti, nell'ordine in cui si dicono. Il racconto è un prima
 * e un dopo: com'è oggi, cosa abbiamo costruito, com'è con il sistema, cosa è cambiato in noi.
 * `peso` è la quota del tempo totale; `fonti` dice da quali capitoli prendere il materiale.
 */
export const PITCH_BEATS = [
  {
    key: 'aggancio', titolo: "L'aggancio", peso: 0.07, fonti: 'Cap. 1–2',
    sottotitolo: 'I primi secondi: una persona, una scena, un numero.',
    domanda: 'Quale momento della giornata di una vostra persona farebbe pensare alla platea «è capitato anche a me»?',
    consigli: [
      'Partite da una persona (Cap. 2), non dalla tecnologia: niente «abbiamo usato quattro agenti» nella prima frase.',
      'Una frase vera, un numero che sorprende o una domanda alla sala: una cosa sola.',
      'Non cominciate presentandovi: il nome della Task Force può aspettare la fine.',
    ],
    ph: 'Cosa dite nei primi secondi, con le vostre parole',
  },
  {
    key: 'problema', titolo: 'Il problema', peso: 0.12, fonti: 'Cap. 1',
    sottotitolo: 'Il prima: perché conta, per chi, quanto costa oggi.',
    domanda: 'Cosa succede oggi, e quanto costa, se nessuno fa niente?',
    consigli: [
      'Un numero solo, detto bene: «900 richieste al mese» resta in mente, una tabella no.',
      'Mostrate chi paga il problema, compresa la persona toccata che non userebbe mai il sistema.',
      'Il processo di oggi in tre passi al massimo: le slide aggiungono «Prima: com\'è oggi», con i passi presi dallo scenario.',
    ],
    ph: 'Il problema raccontato a chi non conosce il vostro settore',
  },
  {
    key: 'soluzione', titolo: "L'idea: la squadra di agenti", peso: 0.17, fonti: 'Cap. 5–7',
    sottotitolo: "Cosa avete costruito, detto a chi non sa cos'è un agente.",
    domanda: 'Se i vostri agenti fossero colleghi in un ufficio, come li presentereste?',
    consigli: [
      'Presentate gli agenti come personaggi con un mestiere (Cap. 5), uno per frase.',
      'Dite dove entra la persona nel ciclo (Cap. 7): chi approva, chi decide.',
      'Una sola immagine: il grafo del workflow semplificato, non tutto.',
    ],
    ph: 'La soluzione in parole semplici: chi fa cosa, e dove decide una persona',
  },
  {
    key: 'demo', titolo: 'La demo', peso: 0.2, fonti: 'Cap. 8',
    sottotitolo: 'Il dopo: il prototipo in azione, su un caso preparato.',
    domanda: 'Quale caso, in un minuto, fa vedere sia cosa fa il sistema sia il punto in cui si ferma e chiede a una persona?',
    consigli: [
      'Un caso tipico preparato e provato prima: non improvvisate l\'input davanti alla sala.',
      'Dite alla platea cosa guardare prima di premere «▶». Dopo la demo, la slide «Dopo» mette a confronto la stessa scena prima e con il sistema.',
      'Preparate il piano B: se la rete o il modello non rispondono, la simulazione o il registro dell\'esecuzione (Cap. 8).',
    ],
    ph: 'Cosa dite mentre il prototipo lavora: cosa deve guardare la platea, passo per passo',
  },
  {
    key: 'svolta', titolo: 'La svolta: dove si è rotto', peso: 0.14, fonti: 'Cap. 6, 8',
    sottotitolo: "La storia dietro il progetto: l'errore che vi ha insegnato qualcosa.",
    domanda: 'In quale momento avete capito di aver sbagliato qualcosa, e cosa avete cambiato?',
    consigli: [
      'Scegliete UN episodio: una prova del prototipo andata storta (Cap. 8) o una versione del prompt (Cap. 6).',
      'Raccontatelo come una scena: cosa vi aspettavate, cosa è successo, cosa avete cambiato.',
      'Gli errori raccontati rendono credibili: un pitch senza errori sembra una pubblicità.',
    ],
    ph: 'L\'episodio, come una piccola storia: aspettativa, sorpresa, correzione',
  },
  {
    key: 'umano', titolo: 'Cosa resta umano', peso: 0.12, fonti: 'Cap. 1, 9',
    sottotitolo: 'Etica, sostenibilità e controllo: perché ci si può fidare.',
    domanda: 'Cosa non affidereste mai a questo sistema, e chi se ne fa carico?',
    consigli: [
      'Dite cosa resta a una persona, e perché (Cap. 1 e 9).',
      "La fascia dell'AI Act in una frase, senza gergo.",
      'Un rischio che resta, detto con onestà, vale più di dieci rassicurazioni.',
      'Le slide aggiungono «Chi proteggiamo» e «Si poteva fare con meno?» dal Cap. 9: preparate una frase per ciascuna.',
    ],
    ph: 'I limiti dichiarati: cosa resta umano, quale rischio rimane, chi controlla',
  },
  {
    key: 'noi', titolo: 'Cosa è cambiato in noi', peso: 0.1, fonti: 'Cap. 10',
    sottotitolo: 'Il prima e il dopo di chi ha costruito il progetto.',
    domanda: 'Cosa pensavate dell\'AI prima del corso, e cosa pensate adesso che ne avete costruita una?',
    consigli: [
      'Partite dal «prima» sincero: l\'idea ingenua o sbagliata che avevate all\'inizio.',
      'Una competenza, un esempio: «prima scrivevamo…, ora…». Niente elenchi di livelli a voce: li mostra la slide.',
      'Dite dove avete faticato. La platea si fida di chi racconta anche cosa non ha capito subito.',
    ],
    ph: 'Il vostro prima e dopo, in poche frasi: cosa pensavate, cosa sapete ora, dove avete faticato',
  },
  {
    key: 'chiusura', titolo: 'Impatto e richiesta', peso: 0.08, fonti: 'Cap. 1, 8, 10',
    sottotitolo: 'Cosa cambia, e cosa chiedete alla sala.',
    domanda: 'Se dopo il vostro pitch la platea potesse fare una sola cosa, quale vorreste?',
    consigli: [
      "L'impatto con la misura del Cap. 1: da X a Y.",
      'Una richiesta concreta: provarlo, darvi dati veri, un pilota, un\'approvazione (Cap. 8, «Per farlo diventare vero»).',
      "Chiudete tornando all'aggancio: la persona dell'inizio, dopo.",
    ],
    ph: 'L\'ultima cosa che sentono: l\'impatto, la richiesta, la frase finale',
  },
];
export const BEAT_KEYS = PITCH_BEATS.map((b) => b.key);

/** Campi di ogni momento. */
export const BEAT_FIELDS = [
  { key: 'dire', label: 'Cosa dite' },
  { key: 'slide', label: 'Cosa si vede', ph: 'Una frase grande, un numero o un\'immagine: non il testo che dite' },
  { key: 'chi', label: 'Chi parla', ph: 'Un nome' },
  { key: 'img', label: 'Immagine', ph: 'Facoltativa: il link a una foto (https://…), per esempio del mockup o del luogo. Senza, la slide usa i dati del libro' },
];

export const PITCH_FIELDS = {
  preparazione: [
    { key: 'titolo', label: 'Titolo del pitch', ph: 'Una promessa o una domanda, non il nome della tecnologia' },
    { key: 'pubblico', label: "Chi c'è in platea", ph: 'Chi vi ascolta, cosa sa già di AI, cosa gli importa (tempo, soldi, persone, rischi)' },
    { key: 'messaggio', label: 'Il messaggio da ricordare', ph: `Una frase, al massimo ${MAX_PAROLE_MESSAGGIO} parole: se la platea ricorda solo questa, cosa deve dire?` },
  ],
  demo: [
    { key: 'caso', label: 'Il caso che eseguite', ph: 'L\'input esatto, preparato e provato prima con il prototipo' },
    { key: 'pianoB', label: 'Il piano B', ph: 'Se la rete o il modello non rispondono: simulazione, registro, screenshot? Chi se ne accorge e cosa dice?' },
  ],
  coinvolgimento: [
    { key: 'coinvolgimento', label: 'Il momento della platea', ph: 'Una domanda per alzata di mano, la sala che decide nel passo umano della demo («voi approvereste?»), un caso proposto dal pubblico' },
  ],
  prova: [
    { key: 'prova', label: 'La prova generale', ph: 'Quanto è durata con il cronometro? Cosa avete tagliato o cambiato dopo averla fatta davanti a un altro gruppo?' },
  ],
};

export const N_DOMANDE = 3;
export const DOMANDE_KEYS = Array.from({ length: N_DOMANDE }, (_, i) => `d${i + 1}`);

// ---------------------------------------------------------------------------
// Tempi
// ---------------------------------------------------------------------------

export const contaParole = (t) => (String(t || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’.,-]*/gu) || []).length;
const fmtSec = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export { fmtSec };

export const durataDi = (doc) => Number(doc?.pitch?.durata) || DURATA_STD;

/** Tempo stimato di ogni momento (dalle parole di «Cosa dite») e tempo previsto dalla durata scelta. */
export function pitchTiming(doc) {
  const p = doc?.pitch || {};
  const totale = durataDi(doc) * 60;
  const beats = PITCH_BEATS.map((b) => {
    const parole = contaParole(p[b.key]?.dire);
    return { key: b.key, titolo: b.titolo, parole, sec: Math.round((parole / PAROLE_AL_MINUTO) * 60), previsto: Math.round(totale * b.peso) };
  });
  const sec = beats.reduce((s, b) => s + b.sec, 0);
  return { beats, sec, previsto: totale, parole: beats.reduce((s, b) => s + b.parole, 0), troppo: sec > totale * TOLLERANZA };
}

// ---------------------------------------------------------------------------
// Completamento
// ---------------------------------------------------------------------------

const ratio = (obj, keys) => (keys.length ? keys.filter((k) => filled(obj?.[k])).length / keys.length : 1);
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

/** Stato del pitch, come sectionStatus(): { pct, warnings }. Non conta nel totale del libro. */
export function pitchStatus(doc) {
  const p = doc?.pitch || {};
  const w = [];
  const prep = ratio(p, ['titolo', 'pubblico', 'messaggio', 'durata']);
  if (prep < 1) w.push('Preparazione: titolo, platea, messaggio e durata.');
  if (filled(p.messaggio) && contaParole(p.messaggio) > MAX_PAROLE_MESSAGGIO) w.push(`Il messaggio da ricordare ha ${contaParole(p.messaggio)} parole: stringetelo a ${MAX_PAROLE_MESSAGGIO}.`);
  const dire = PITCH_BEATS.filter((b) => !filled(p[b.key]?.dire)).map((b) => b.titolo);
  if (dire.length) w.push(`Momenti ancora da scrivere: ${dire.join(', ')}.`);
  const chi = PITCH_BEATS.filter((b) => filled(p[b.key]?.dire) && !filled(p[b.key]?.chi)).map((b) => b.titolo);
  if (chi.length) w.push(`Manca chi parla in: ${chi.join(', ')}.`);
  if (!filled(p.demo?.caso)) w.push('Scegliete il caso della demo e provatelo prima.');
  if (!filled(p.demo?.pianoB)) w.push('Manca il piano B della demo: cosa fate se il prototipo non risponde?');
  if (!filled(p.coinvolgimento)) w.push('Manca il momento in cui la platea partecipa.');
  const dom = DOMANDE_KEYS.map((k) => ratio(p.domande?.[k], ['q', 'r']));
  if (dom.some((r) => r < 1)) w.push(`Preparate ${N_DOMANDE} domande difficili con la vostra risposta.`);
  if (!filled(p.prova)) w.push('Fate la prova generale con il cronometro e scrivete cosa avete cambiato.');
  const t = pitchTiming(doc);
  if (t.troppo) w.push(`Il pitch dura circa ${fmtSec(t.sec)} su ${fmtSec(t.previsto)}: tagliate.`);
  const checks = [
    prep,
    (PITCH_BEATS.length - dire.length) / PITCH_BEATS.length,
    avg(PITCH_BEATS.map((b) => (filled(p[b.key]?.chi) ? 1 : 0))),
    ratio(p.demo, ['caso', 'pianoB']),
    filled(p.coinvolgimento) ? 1 : 0,
    avg(dom),
    filled(p.prova) ? 1 : 0,
    t.parole && !t.troppo && !(contaParole(p.messaggio) > MAX_PAROLE_MESSAGGIO) ? 1 : 0,
  ];
  return { pct: Math.round(avg(checks) * 100), warnings: w };
}

// ---------------------------------------------------------------------------
// Il materiale dai capitoli: da dove prendere la storia
// ---------------------------------------------------------------------------

const clip = (t, n = 380) => { const s = String(t || '').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
/** «Cap. N · …» col numero attuale; null se il capitolo è nascosto (lo spunto sparisce). */
const C = (key, resto) => { const c = capShort(key); return c ? `${c} · ${resto}` : null; };
const M = (da, testo) => (da && filled(testo) ? { da, testo: clip(testo) } : null);

/** Per ogni momento, i pezzi del libro della Task Force da cui partire. */
export function pitchMaterials(doc) {
  const d = doc || {};
  const sc = d.scenario || {};
  const personas = items(d.personas);
  const agents = items(d.agents);
  const tests = items(d.tests);
  const an = d.analisi || {};
  const et = d.etica || {};
  const co = d.competenze || {};
  const wf = protoWorkflow(d) || workflowsOf(d)[0];
  const umani = wf ? readingOrder(wf, { doc: d }).filter((r) => r.node.tipo === 'umano').map((r) => `${r.label} (${r.sub})`) : [];
  const rotti = [...tests.filter((t) => t.esito === 'fallito'), ...tests.filter((t) => t.esito === 'parziale')];
  const versioni = agents.flatMap((a) => (a.versioni || []).filter((v) => v.n > 1 && filled(v.nota)).map((v) => ({ a, v })));
  const tutti = {
    aggancio: [
      ...personas.map((p, i) => M(C('personas', `P${i + 1} ${p.nome || ''} · frase tipica`.trim()), p.frase)),
      ...personas.filter((p) => p.tipo === 'utente').slice(0, 1).map((p) => M(C('personas', `${p.nome || 'persona'} · giornata`), p.giornata)),
      M(C('scenario', 'Problema'), sc.problema),
    ],
    problema: [
      M(C('scenario', 'Problema'), sc.problema), M(C('scenario', 'Processo di oggi'), sc.processo), M(C('scenario', 'Stakeholder'), sc.stakeholder),
      ...personas.filter((p) => p.tipo === 'toccata').map((p) => M(C('personas', `${p.nome || 'persona toccata'} · vulnerabilità`), p.vulnerabilita)),
    ],
    soluzione: [
      M('In due frasi', d.sintesi),
      M(C('agents', 'Gli agenti'), agents.map((a) => `${a.nome || 'Agente'}: ${a.ruolo || '…'}`).join('\n')),
      M(C('workflow', `Persone nel ciclo${wf ? ` in «${wf.nome || 'Workflow'}»` : ''}`), umani.join(', ')),
      wf ? M(C('workflow', "Chi ha l'ultima parola"), wf.ultimo) : null,
    ],
    demo: [
      M(C('prototipo', 'Cosa ha funzionato'), d.prototipo?.funziona),
      ...tests.filter((t) => t.tipo === 'tipico' && t.esito === 'passato').slice(0, 2).map((t) => M(C('tests', 'Un caso tipico passato'), `${t.input} → ${t.ottenuto || t.atteso || ''}`)),
      M(C('prototipo', 'Registro dell\'esecuzione'), d.prototipo?.registro ? 'C\'è: è il vostro piano B se il modello non risponde.' : ''),
    ],
    svolta: [
      ...rotti.slice(0, 3).map((t) => M(C('tests', `Test ${t.esito}`), `${t.input} → atteso: ${t.atteso || '…'}; ottenuto: ${t.ottenuto || '…'}${t.note ? `. ${t.note}` : ''}`)),
      ...versioni.slice(0, 3).map(({ a, v }) => M(C('prompt', `${a.nome || 'Agente'} v${v.n}`), v.nota)),
      M(C('analisi', 'La domanda del Consiglio'), [an.consiglioDomanda, an.cambiato && `Cosa avete cambiato: ${an.cambiato}`].filter(Boolean).join(' ')),
      M(C('prototipo', 'Cosa non funziona'), d.prototipo?.limiti),
    ],
    umano: [
      M(C('scenario', 'Cosa resta umano'), sc.nonai),
      M(C('etica', "Fascia dell'AI Act"), et.fascia ? `${FASCE[et.fascia] || et.fascia}. ${et.fasciaMotivo || ''}` : ''),
      M(C('etica', 'Supervisione'), SUPERVISIONE[et.supervisione]),
      M(C('etica', 'Chi proteggiamo'), et.persone),
      M(C('etica', 'Quando sbaglia'), et.errore),
      M(C('etica', 'Il rischio che resta'), et.rischi),
      M(C('etica', 'Si poteva fare con meno?'), et.bilancio?.eliminato),
      M(C('analisi', 'Se andasse in produzione domani'), an.danno),
    ],
    noi: [
      M(C('competenze', 'Prima pensavamo che'), co.primaPensavo),
      M(C('competenze', 'Ora sappiamo che'), co.oraSappiamo),
      M(C('competenze', 'Dove abbiamo faticato'), co.fatica),
      ...COMPETENZE.filter((k) => filled(co[k.key]?.cambiato)).slice(0, 3).map((k) => M(C('competenze', `${k.label} · ${LIVELLI_COMP[co[k.key].prima] || '?'} → ${LIVELLI_COMP[co[k.key].livello] || '?'}`), co[k.key].cambiato)),
    ],
    chiusura: [
      M(C('scenario', 'Obiettivo e misura'), sc.obiettivo),
      M(C('prototipo', 'Per farlo diventare vero'), d.prototipo?.prossimo),
      M(C('etica', 'Proiezione'), et.bilancio?.proiezione),
      M(C('competenze', 'Lezioni'), co.lezioni),
    ],
  };
  return Object.fromEntries(Object.entries(tutti).map(([k, v]) => [k, v.filter(Boolean)]));
}

// ---------------------------------------------------------------------------
// Copione (Markdown) e slide (un file .html che si apre con un doppio clic)
// ---------------------------------------------------------------------------

const slug = (s) => String(s || 'task-force').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'task-force';
export const pitchFileBase = (group) => `pitch-${slug(group?.id || group?.name)}`;

const or = (v, alt) => (filled(v) ? String(v).trim() : alt);

/** Il copione del pitch, da stampare o condividere. */
export function pitchMarkdown(group) {
  const doc = group?.data || {};
  const p = doc.pitch || {};
  const t = pitchTiming(doc);
  const L = [];
  L.push(`# ${or(p.titolo, doc.titolo || 'Il nostro pitch')}`, '');
  L.push(`*Pitch della Task Force «${group?.name || ''}»${doc.membri ? ` · ${doc.membri}` : ''}*`, '');
  L.push(`- **Durata:** ${DURATE[durataDi(doc)] || `${durataDi(doc)} minuti`} (stima dal testo: ${fmtSec(t.sec)})`);
  L.push(`- **Platea:** ${or(p.pubblico, '—')}`);
  L.push(`- **Il messaggio da ricordare:** ${or(p.messaggio, '—')}`, '');
  for (const b of PITCH_BEATS) {
    const x = p[b.key] || {};
    const tb = t.beats.find((y) => y.key === b.key);
    L.push(`## ${b.titolo} · ${fmtSec(tb.previsto)}${filled(x.chi) ? ` · ${String(x.chi).trim()}` : ''}`, '');
    if (filled(x.slide)) L.push(`> **Slide:** ${String(x.slide).trim()}`, '');
    L.push(or(x.dire, '*(da scrivere)*'), '');
    if (b.key === 'demo') {
      L.push(`**Il caso:** ${or(p.demo?.caso, '—')}`, '', `**Piano B:** ${or(p.demo?.pianoB, '—')}`, '');
    }
  }
  L.push('## Il momento della platea', '', or(p.coinvolgimento, '—'), '');
  L.push('## Domande difficili', '');
  DOMANDE_KEYS.forEach((k, i) => {
    const q = p.domande?.[k] || {};
    L.push(`${i + 1}. **${or(q.q, '—')}**  `, `   ${or(q.r, '—')}`);
  });
  L.push('', '## La prova generale', '', or(p.prova, '—'), '');
  return L.join('\n');
}

const escHtml = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const UNITA = '(?:%|\\s?(?:ore|ora|giorni|giorno|minuti|settimane|mesi|anni|volte|euro|€))?';
const NUM_RE = new RegExp(`\\d[\\d.,]*${UNITA}`, 'i');
const LEAD_RE = new RegExp(`^\\s*(\\d[\\d.,]*${UNITA})\\s*(.*)$`, 'i');
const frasi = (t) => String(t || '').split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý«"“(\d])/).map((s) => s.trim()).filter(Boolean);
const corta = (t, n) => clip(String(t || '').replace(/\s+/g, ' '), n);
const primaFrase = (t, n = 160) => corta(frasi(t)[0] || '', n);
const iniziali = (nome) => (String(nome || '?').split(',')[0].trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase();

/** Un'immagine scelta dal gruppo: solo link http(s) o immagini incorporate. */
const immagine = (v) => (filled(v) && /^(https?:\/\/|data:image\/(png|jpe?g|gif|webp|svg\+xml);)/i.test(String(v).trim()) ? String(v).trim() : '');

/** I riquadri dei numeri: dalle parti della frase della slide («1.400 al mese · 3 giorni»), altrimenti dal testo. */
export function slideNumeri(testoSlide, fonte, max = 3) {
  const parti = String(testoSlide || '').split(/\s+[·|•]\s+/).map((x) => x.trim()).filter(Boolean);
  const contesto = (num) => {
    const cifre = String(num).match(/\d[\d.,]*\d|\d/)?.[0];
    if (!cifre) return '';
    const re = new RegExp(`(^|[^\\d.,])${cifre.replace(/[.]/g, '\\.')}(?![\\d]|[.,]\\d)`);
    const f = frasi(fonte).find((x) => re.test(x));
    if (!f) return '';
    // la parte della frase che parla di quel numero: «… 3 giorni lavorativi e il 40% dei cittadini …» → due pezzi
    const pezzo = f.split(/,\s+|;\s+|\s+e\s+(?=(?:il|la|lo|i|gli|le|l'|un|una)\s)/).find((x) => re.test(x)) || f;
    const c = corta(pezzo.replace(/[.;,]+$/, ''), 130);
    return c.charAt(0).toUpperCase() + c.slice(1);
  };
  if (parti.length >= 2) {
    return parti.slice(0, max).map((p) => {
      const da = p.match(/^da\s+(.+?)\s+a\s+(.+)$/i); // «Da 3 giorni a 24 ore»: conta dove si arriva
      if (da && NUM_RE.test(da[2])) return { num: corta(da[2], 16), label: `invece di ${corta(da[1], 40)}`, ctx: contesto(da[2]) };
      const m = p.match(LEAD_RE);
      return m && m[1] ? { num: m[1].trim(), label: corta(m[2], 60), ctx: contesto(m[1]) } : { num: '', label: corta(p, 80), ctx: '' };
    });
  }
  const out = [];
  for (const f of frasi(fonte)) {
    const m = f.match(NUM_RE);
    if (m) out.push({ num: m[0].trim(), label: '', ctx: corta(f, 120) });
    if (out.length === max) break;
  }
  return out;
}

/** La storia della svolta: il primo test fallito (o parziale), altrimenti la versione di un prompt. */
function slideSvolta(doc) {
  const tests = NASCOSTI.has('tests') ? [] : items(doc.tests);
  const t = tests.find((x) => x.esito === 'fallito') || tests.find((x) => x.esito === 'parziale');
  if (t) {
    const n = tests.indexOf(t) + 1;
    return {
      etichetta: `Test ${n} · ${t.esito}`,
      caso: corta(t.input, 170),
      passi: [
        { tono: 'atteso', titolo: 'Ci aspettavamo', testo: corta(t.atteso, 150) },
        { tono: 'rotto', titolo: 'È successo', testo: corta(String(t.ottenuto || '').split(/\.\s+Con la v\d/i)[0], 150) },
        { tono: 'ok', titolo: 'Abbiamo cambiato', testo: corta(t.note || '', 230) },
      ].filter((p) => filled(p.testo)),
    };
  }
  for (const a of items(doc.agents)) {
    const v = (a.versioni || []).filter((x) => x.n > 1 && filled(x.nota)).at(-1);
    if (v) return { etichetta: `${a.nome || 'Agente'} · versione ${v.n}`, caso: '', passi: [{ tono: 'ok', titolo: `Versione ${v.n}`, testo: corta(v.nota, 200) }] };
  }
  return null;
}

/**
 * Le slide del pitch: un file HTML autonomo, con note per chi parla e cronometro.
 * Con `appSource` (il testo di proto-app.js) dentro c'è anche il prototipo: sulla
 * slide della demo (o con il tasto D) si apre l'app, con lo scenario e i casi pronti.
 */
export function pitchSlidesHtml(group, { groups = [group], appSource } = {}) {
  const doc = group?.data || {};
  const P = appSource ? protoData(group, { groups }) : null;
  const Mo = protoModel(group, { groups });
  const p = doc.pitch || {};
  const sc = doc.scenario || {};
  const et = doc.etica || {};
  const t = pitchTiming(doc);
  const titolo = or(p.titolo, doc.titolo || 'Il nostro pitch');
  const personas = items(doc.personas);
  const utente = personas.find((x) => x.tipo === 'utente' && filled(x.frase)) || personas.find((x) => filled(x.frase)) || personas[0];
  const toccata = personas.find((x) => x.tipo === 'toccata');
  const nomeBreve = (x) => String(x?.nome || '').split(',')[0].trim();
  const membri = String(doc.membri || '').split(/\s*[,;\n]\s*|\s+e\s+/).map((x) => x.trim()).filter(Boolean).slice(0, 8);
  const umani = Mo ? Mo.nodi.filter((n) => n.tipo === 'umano').map((n) => ({ nome: n.nome, livello: n.livello || 'approva', nota: corta(n.nota, 90) })) : [];
  const grafo = Mo ? { nodi: Mo.nodi.map(({ key, tipo, nome, x, y, livello }) => ({ key, tipo, nome, x, y, livello })), frecce: Mo.frecce } : null;

  const extra = {
    aggancio: () => ({
      tipo: 'citazione',
      persona: utente ? { nome: nomeBreve(utente), chi: corta(String(utente.nome || '').split(',').slice(1).join(',').trim(), 60), iniziali: iniziali(utente.nome), frase: corta(String(utente.frase || '').replace(/^["«“]|["»”]$/g, ''), 200), giornata: primaFrase(utente.giornata, 150) } : null,
    }),
    problema: () => ({
      tipo: 'numeri',
      numeri: slideNumeri(p.problema?.slide, sc.problema),
      toccata: toccata ? { nome: nomeBreve(toccata), testo: primaFrase(toccata.vulnerabilita, 140) } : null,
    }),
    soluzione: () => ({
      tipo: 'squadra',
      agenti: (Mo?.agenti || items(doc.agents)).slice(0, 8).map((a) => ({ nome: a.nome || 'Agente', ruolo: primaFrase(a.ruolo, 95), iniziali: iniziali(a.nome), socratico: Boolean(a.socratico), origine: a.origine || '' })),
      umani,
    }),
    demo: () => ({ tipo: 'demo', casi: casiDaTesto(p.demo?.caso).slice(0, 2).map((c) => corta(c, 170)), grafo }),
    svolta: () => ({ tipo: 'svolta', storia: slideSvolta(doc) }),
    umano: () => ({
      tipo: 'umano', umani,
      fascia: et.fascia ? (FASCE[et.fascia] || et.fascia).replace(/\s*\(.*\)$/, '') : '',
      fasciaNota: et.fascia ? ((FASCE[et.fascia] || '').match(/\((.*)\)/)?.[1] || '') : '',
      supervisione: SUPERVISIONE[et.supervisione] ? corta(SUPERVISIONE[et.supervisione].split(' — ')[0], 60) : '',
      rischio: primaFrase(et.rischi, 170),
      resta: primaFrase(sc.nonai, 170),
    }),
    chiusura: () => ({ tipo: 'chiusura', numeri: slideNumeri(p.chiusura?.slide, sc.obiettivo), messaggio: or(p.messaggio, '') }),
  };

  // ---- Le slide in più: il prima e il dopo, l'etica, la sostenibilità, il gruppo
  const co = doc.competenze || {};
  const bil = et.bilancio || {};
  // frasi intere finché stanno in n caratteri (meglio di un taglio a metà parola)
  const fino = (testo, n) => { let o = ''; for (const f of frasi(testo)) { if ((o + ' ' + f).trim().length > n) break; o = (o + ' ' + f).trim(); } return o || corta(testo, n); };
  const passiPrima = String(sc.processo || '').split(/\n+|(?<=[.!?])\s+(?=\d+[.)]\s)/).flatMap((r) => (/^\s*\d+[.)]\s/.test(r) ? [r] : frasi(r)))
    .map((x) => x.replace(/^\s*(?:\d+[.)]|[-•])\s*/, '').trim()).filter(Boolean).slice(0, 4).map((x) => corta(x, 125));
  const agentiMo = new Map((Mo?.agenti || []).map((a) => [a.key, a]));
  const passiDopo = (Mo?.nodi || []).filter((n) => n.tipo === 'agente' || n.tipo === 'umano').slice(0, 6).map((n) => ({
    nome: n.nome, umano: n.tipo === 'umano',
    testo: n.tipo === 'umano' ? (({ approva: 'approva', decide: 'decide', informato: 'è informata' })[n.livello] || n.livello) + (n.nota ? ` · ${corta(n.nota, 70)}` : '') : primaFrase(agentiMo.get(n.agente)?.ruolo, 110),
  }));
  const ORD = Object.keys(LIVELLI_COMP);
  const livelli = COMPETENZE.map((k) => ({ k, r: co[k.key] || {} })).filter(({ r }) => r.prima || r.livello)
    .map(({ k, r }) => ({ label: k.label.replace(/^C\d\s*/, ''), codice: k.label.match(/^C\d/)?.[0] || '', prima: ORD.indexOf(r.prima) + 1, dopo: ORD.indexOf(r.livello) + 1, cambiato: corta(r.cambiato || r.prova || '', 110) }));
  const nota = (...righe) => righe.filter(Boolean).join('\n\n');
  const EXTRA = {
    problema: [{
      tipo: 'prima', kicker: 'Prima · com\'è oggi', big: 'Com\'è oggi',
      passi: passiPrima,
      persona: utente && filled(utente.giornata) ? { nome: nomeBreve(utente), testo: primaFrase(utente.giornata, 170) } : null,
      note: nota('PRIMA. Raccontate come funziona oggi, passo per passo, come se la platea fosse lì.',
        passiPrima.length ? passiPrima.map((x, k) => `${k + 1}. ${x}`).join('\n') : '(Il processo di oggi è nel Capitolo 1: compilatelo per avere i passi qui.)',
        utente && filled(utente.giornata) ? `Fate sentire la fatica con la giornata di ${nomeBreve(utente)}: ${primaFrase(utente.giornata, 200)}` : '',
        'Poi: «Ecco cosa abbiamo costruito».'),
    }],
    demo: [{
      tipo: 'dopo', kicker: 'Dopo · con il sistema', big: 'La stessa scena, con il sistema',
      prima: passiPrima, dopo: passiDopo,
      obiettivo: fino(sc.obiettivo, 200),
      note: nota('DOPO. Tornate alla scena dell\'inizio e raccontatela di nuovo, con il sistema: a sinistra com\'era, a destra com\'è.',
        passiDopo.length ? passiDopo.map((x) => `• ${x.nome}${x.umano ? ' (una persona)' : ''}: ${x.testo}`).join('\n') : '',
        filled(sc.obiettivo) ? `Chiudete con la misura: ${primaFrase(sc.obiettivo, 220)}` : ''),
    }],
    umano: [
      filled(et.persone) || filled(et.errore) ? {
        tipo: 'etica', kicker: 'Etica · chi proteggiamo', big: 'Chi proteggiamo, e cosa succede se sbaglia',
        persone: fino(et.persone, 230), errore: fino(et.errore, 230),
        supervisione: SUPERVISIONE[et.supervisione] ? SUPERVISIONE[et.supervisione].split(' — ') : null,
        note: nota('ETICA. Non serve il gergo: dite chi potrebbe farsi male e cosa avete fatto per lui.', filled(et.persone) ? `Chi proteggiamo: ${String(et.persone).trim()}` : '',
          filled(et.errore) ? `Quando sbaglia: ${String(et.errore).trim()}` : ''),
      } : null,
      FIELDS.bilancio.some((f) => filled(bil[f.key])) ? {
        tipo: 'sostenibilita', kicker: 'Sostenibilità', big: 'Si poteva fare con meno?',
        voci: FIELDS.bilancio.filter((f) => filled(bil[f.key])).map((f) => ({ key: f.key, label: f.label, testo: fino(bil[f.key], 210) })),
        note: nota('SOSTENIBILITÀ. Ogni chiamata a un modello costa tempo, denaro ed energia: dite cosa avete tolto, poi il conto sul volume vero.',
          ...FIELDS.bilancio.filter((f) => filled(bil[f.key])).map((f) => `${f.label}: ${String(bil[f.key]).trim()}`)),
      } : null,
    ],
    noi: [
      FIELDS.primaDopo.slice(2).some((f) => filled(co[f.key])) ? {
        tipo: 'lezioni', kicker: 'Cosa abbiamo imparato', big: 'Tre lezioni',
        lezioni: (String(co.lezioni || '').split(/\n+/).map((x) => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean)).slice(0, 3).map((x) => corta(x, 180)),
        fatica: fino(co.fatica, 200), nonauto: fino(co.nonauto, 170),
        note: nota('LEZIONI. Siate sinceri: la fatica rende credibili le lezioni.', filled(co.fatica) ? `Dove abbiamo faticato: ${String(co.fatica).trim()}` : '',
          filled(co.lezioni) ? `Le lezioni:\n${String(co.lezioni).trim()}` : '', filled(co.nonauto) ? `Cosa non automatizzeremmo: ${String(co.nonauto).trim()}` : ''),
      } : null,
    ],
  };
  extra.noi = () => ({
    tipo: 'noi', livelli, primaPensavo: primaFrase(co.primaPensavo, 200), oraSappiamo: primaFrase(co.oraSappiamo, 200),
  });

  const slides = [{
    tipo: 'copertina', kicker: group?.name || '', big: titolo, small: primaFrase(doc.sintesi, 240), membri,
    note: `Prima di cominciare: respirate. Il messaggio da ricordare è «${or(p.messaggio, '…')}».\n\nIl racconto è un prima e un dopo: com'è oggi, cosa abbiamo costruito, com'è con il sistema, cosa è cambiato in noi.`, chi: '', tempo: '',
  }];
  for (const b of PITCH_BEATS) {
    const x = p[b.key] || {};
    const tb = t.beats.find((y) => y.key === b.key);
    const extraSlides = (EXTRA[b.key] || []).filter(Boolean);
    const parti = 1 + extraSlides.length;
    const tempo = fmtSec(tb.previsto / parti);
    const defaultBig = { demo: '▶ Il prototipo dal vivo', noi: 'Cosa è cambiato in noi' }[b.key] || b.titolo;
    slides.push({
      kicker: b.titolo,
      big: or(x.slide, defaultBig),
      small: '',
      img: immagine(x.img),
      demo: b.key === 'demo' && Boolean(P),
      note: [or(x.dire, '(da scrivere)'), b.key === 'demo' && filled(p.demo?.pianoB) ? `PIANO B: ${String(p.demo.pianoB).trim()}` : '',
        b.key === 'demo' && filled(p.coinvolgimento) ? `LA PLATEA: ${String(p.coinvolgimento).trim()}` : ''].filter(Boolean).join('\n\n'),
      chi: or(x.chi, ''),
      tempo,
      ...extra[b.key](),
    });
    // le slide in più del momento: dopo la principale (per il problema, il «prima» viene subito dopo i numeri)
    for (const e of extraSlides) slides.push({ small: '', img: '', chi: or(x.chi, ''), tempo, ...e });
  }
  const dom = DOMANDE_KEYS.map((k) => p.domande?.[k]).filter((q) => filled(q?.q)).map((q) => `• ${String(q.q).trim()}\n  → ${or(q.r, '…')}`).join('\n');
  slides.push({ tipo: 'grazie', kicker: 'Grazie', big: or(p.messaggio, titolo), small: 'Domande?', membri, note: dom ? `Domande difficili preparate:\n${dom}` : 'Domande dalla sala.', chi: '', tempo: '' });

  const data = JSON.stringify({ slides, totale: t.previsto, tf: group?.name || '', titolo }).replace(/</g, '\\u003c');
  const proto = P ? JSON.stringify(P).replace(/</g, '\\u003c') : 'null';
  const codiceApp = P ? appSource.replace(/<\//g, '<\\/') : '';
  return {
    nomeFile: `${pitchFileBase(group)}.html`,
    html: `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pitch · ${escHtml(titolo)}</title>
<!-- Slide generate da AIM-PRO Lab. Frecce o clic per andare avanti, N per le note, T per azzerare il cronometro, F per lo schermo intero. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${SLIDE_CSS}</style>
</head>
<body>
<div class="stage" id="stage"></div>
<div class="bar" id="bar"><span></span></div>
<div class="notes" id="notes"></div>
<div class="help" id="help">← → slide · N note · T cronometro · F schermo intero${P ? ' · D demo' : ''}</div>
<div class="demo" id="demo" role="dialog" aria-modal="true" aria-label="Demo del prototipo"></div>
<script id="dati-prototipo" type="application/json">${proto}</script>
<script type="module">
${codiceApp}
{ // le slide: in un blocco a parte, così i loro nomi non toccano quelli del prototipo
const D = ${data};
${SLIDE_JS}
}
</script>
</body>
</html>
`,
  };
}


const SLIDE_CSS = String.raw`
  /* Stile AIM-PRO (aim-pro.eu): Inter, bianco e ardesia, blu, pillole; il viola e il menta del logo; il blu notte della rete */
  :root { --notte: #020b2e; --notte-2: #06184f; --blu: #1d4ed8; --blu-scuro: #1e40af; --blu-chiaro: #dbeafe; --blu-50: #eff6ff; --cielo: #60a5fa;
    --viola: #5f56a5; --menta: #a3d9cc; --verde: #065f46; --verde-chiaro: #d1fae5; --verde-50: #ecfdf5; --rosso: #b91c1c; --rosso-chiaro: #fee2e2; --rosso-50: #fef2f2;
    --ink: #0f172a; --testo: #334155; --muted: #64748b; --linea: #e2e8f0; --sfondo: #f8fafc; --carta: #fff;
    --font: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #0b1020; font-family: var(--font); color: var(--ink); }
  .stage { position: fixed; inset: 0; display: grid; place-items: center; }
  .slide { width: min(100vw, 177.78vh); height: min(56.25vw, 100vh); container-type: size; position: relative; overflow: hidden; background: var(--carta);
    display: grid; grid-template-rows: auto 1fr auto; padding: 3.4cqw 5.2cqw 2.6cqw; }
  .slide::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: .45cqw; background: linear-gradient(90deg, var(--viola), var(--blu) 55%, var(--menta)); }
  /* testata e piede */
  .top { display: flex; align-items: center; justify-content: space-between; gap: 2cqw; }
  .kicker { display: inline-flex; align-self: flex-start; align-items: center; gap: .6cqw; padding: .55cqw 1.3cqw; border-radius: 99cqw; background: var(--blu-chiaro); color: var(--blu);
    font: 700 1cqw/1 var(--font); letter-spacing: .1em; text-transform: uppercase; }
  .brand svg { display: block; height: 4cqw; width: auto; color: var(--ink); }
  .foot { display: flex; justify-content: space-between; align-items: center; font-size: .95cqw; color: var(--muted); padding-top: 1.2cqw; }
  .dots { display: flex; gap: .45cqw; }
  .dots i { width: .55cqw; height: .55cqw; border-radius: 50%; background: var(--linea); }
  .dots i.on { background: var(--blu); width: 1.8cqw; border-radius: 1cqw; }
  .main { min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 2.2cqw; padding-top: 1.2cqw; }
  .cols { display: grid; grid-template-columns: 1.25fr 1fr; gap: 4cqw; align-items: center; min-height: 0; }
  .cols.wide { grid-template-columns: 1fr 1.45fr; }
  h2 { margin: 0; font: 800 3.5cqw/1.12 var(--font); letter-spacing: -.025em; color: var(--ink); max-width: 88%; text-wrap: balance; }
  h2.lungo { font-size: 2.5cqw; }
  .media { width: 100%; height: 100%; max-height: 62cqh; object-fit: cover; border-radius: 1.4cqw; border: 1px solid var(--linea); box-shadow: 0 1cqw 2.6cqw #0f172a1f; }
  .card { background: var(--carta); border: 1px solid var(--linea); border-radius: 1.3cqw; padding: 1.6cqw 1.8cqw; box-shadow: 0 1px 2px #0f172a0d, 0 .6cqw 1.6cqw #0f172a0a; }
  .lab { font: 700 .9cqw var(--font); letter-spacing: .1em; text-transform: uppercase; color: var(--muted); margin: 0 0 .6cqw; }
  /* copertina e grazie: il blu notte con la rete, come sul sito */
  .slide.blu { background: radial-gradient(120% 95% at 78% 38%, #1e5bff 0%, #0b33b0 30%, var(--notte-2) 62%, var(--notte) 100%); color: #fff; }
  .slide.blu::after { background: linear-gradient(90deg, var(--viola), var(--menta)); }
  .rete { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .rete line { stroke: #7cc4ff; stroke-width: .6; opacity: .35; }
  .rete circle { fill: #bfe3ff; }
  .rete .glow { fill: #60a5fa; opacity: .35; }
  .slide.blu .top, .slide.blu .main, .slide.blu .foot { position: relative; z-index: 1; }
  .slide.blu .foot { color: #ffffffa6; }
  .slide.blu .dots i { background: #ffffff40; } .slide.blu .dots i.on { background: var(--menta); }
  .slide.blu .kicker { background: #ffffff1a; color: #dbeafe; border: 1px solid #ffffff33; }
  .logo-big svg { display: block; height: 8.5cqw; width: auto; color: #fff; }
  .slide.blu .brand svg { color: #fff; }
  .cover-title { font: 800 5.4cqw/1.04 var(--font); letter-spacing: -.035em; max-width: 64%; margin: 0; text-wrap: balance; }
  .cover-sub { font-size: 1.65cqw; line-height: 1.5; max-width: 52%; margin: 0; color: #dbeafe; }
  .team { display: flex; flex-wrap: wrap; gap: .7cqw; max-width: 62%; }
  .team span { padding: .45cqw 1.2cqw; border-radius: 99cqw; background: #ffffff14; border: 1px solid #ffffff33; font-size: 1.1cqw; font-weight: 600; }
  .claim { font-size: 1cqw; color: #ffffffa6; letter-spacing: .02em; }
  .thanks { font: 800 4.2cqw/1.12 var(--font); letter-spacing: -.03em; max-width: 66%; margin: 0; text-wrap: balance; }
  .thanks::before { content: '“'; display: block; font: 800 8cqw/.6 Georgia, serif; color: var(--menta); margin-bottom: .6cqw; }
  .ask { align-self: flex-start; background: #fff; color: var(--blu); font: 800 1.8cqw var(--font); padding: .7cqw 2.1cqw; border-radius: 99cqw; }
  /* aggancio: la frase della persona */
  .quote { font: 800 4cqw/1.15 var(--font); letter-spacing: -.03em; margin: 0; color: var(--ink); text-wrap: balance; }
  .quote::before { content: '“'; display: block; font: 800 10cqw/.55 Georgia, serif; color: var(--viola); margin-bottom: .4cqw; }
  .persona { display: flex; flex-direction: column; align-items: center; text-align: center; gap: .9cqw; padding: 3cqw 2.4cqw; }
  .avatar { width: 11cqw; height: 11cqw; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg, var(--viola), var(--blu)); color: #fff;
    font: 800 4cqw var(--font); box-shadow: 0 0 0 .7cqw #fff, 0 0 0 1.2cqw var(--menta); }
  .persona b { font-size: 2cqw; margin-top: 1.2cqw; }
  .persona .chi { display: inline-block; padding: .35cqw 1.1cqw; border-radius: 99cqw; background: var(--blu-50); color: var(--blu); font-size: 1.15cqw; font-weight: 600; }
  .persona .gior { font-size: 1.15cqw; color: var(--muted); margin: .4cqw 0 0; line-height: 1.5; }
  /* i numeri */
  .nums { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 1.8cqw; }
  .num { padding: 2.2cqw 2.2cqw 2.4cqw; }
  .num .n { font: 800 6cqw/1 var(--font); letter-spacing: -.04em; color: var(--blu); }
  .num:nth-child(2) .n, .num:nth-child(2) .t { color: var(--viola); } .num:nth-child(3) .n, .num:nth-child(3) .t { color: var(--verde); }
  .num .t { font: 800 2.2cqw/1.2 var(--font); color: var(--blu); }
  .num .l { font: 700 1.6cqw/1.3 var(--font); margin-top: .6cqw; color: var(--ink); }
  .num .c { font-size: 1.12cqw; color: var(--muted); margin-top: .9cqw; line-height: 1.5; }
  .chiusura .num { border: 0; }
  .chiusura .num:nth-child(1) { background: linear-gradient(135deg, var(--notte-2), var(--blu)); color: #fff; }
  .chiusura .num:nth-child(1) .n, .chiusura .num:nth-child(1) .t, .chiusura .num:nth-child(1) .l { color: #fff; }
  .chiusura .num:nth-child(2) { background: var(--blu-50); } .chiusura .num:nth-child(3) { background: var(--verde-50); }
  .strip { display: flex; align-items: center; gap: 1.2cqw; padding: 1.1cqw 1.6cqw; border-radius: 1.2cqw; background: var(--rosso-50); border: 1px solid var(--rosso-chiaro); font-size: 1.25cqw; color: var(--testo); line-height: 1.45; }
  .strip b { flex: none; padding: .3cqw .9cqw; border-radius: 99cqw; background: var(--rosso-chiaro); color: var(--rosso); font-size: 1cqw; }
  .strip.msg { background: var(--blu-50); border: 0; border-left: .6cqw solid var(--viola); font: 700 1.65cqw var(--font); color: var(--ink); }
  /* la squadra */
  .squad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.2cqw; }
  .ag { display: grid; grid-template-columns: auto 1fr; gap: .4cqw 1cqw; align-items: start; padding: 1.3cqw 1.4cqw; }
  .ag .ico { grid-row: span 2; width: 3.6cqw; height: 3.6cqw; border-radius: .9cqw; background: var(--blu); color: #fff; display: grid; place-items: center; font: 800 1.3cqw var(--font); }
  .ag b { font-size: 1.3cqw; line-height: 1.25; color: var(--ink); }
  .ag p { margin: 0; font-size: 1cqw; color: var(--muted); line-height: 1.45; }
  .ag .tag { display: inline-block; margin-left: .4cqw; padding: .1cqw .7cqw; border-radius: 99cqw; background: var(--blu-chiaro); color: var(--blu); font: 700 .78cqw var(--font); vertical-align: middle; }
  .ag.um { background: var(--verde-50); border-color: var(--verde-chiaro); } .ag.um .ico { background: var(--verde-chiaro); color: var(--verde); border-radius: 50%; }
  .ico svg { width: 2cqw; height: 2cqw; }
  /* la demo */
  .bubble { align-self: flex-start; max-width: 100%; background: var(--blu); color: #fff; padding: 1.2cqw 1.6cqw; border-radius: 1.6cqw 1.6cqw 1.6cqw .4cqw; font-size: 1.4cqw; line-height: 1.45; }
  .bubble + .bubble { background: var(--carta); color: var(--ink); border: 1px solid var(--linea); }
  .graph { padding: 1.4cqw; }
  .graph svg { width: 100%; height: auto; max-height: 52cqh; display: block; }
  .gn rect { fill: #fff; stroke: var(--blu); stroke-width: 2.5; } .gn.umano rect { fill: var(--verde-chiaro); stroke: #10b981; }
  .gn.ingresso rect, .gn.uscita rect { fill: #f1f5f9; stroke: #94a3b8; }
  .gn text { font: 600 17px var(--font); fill: var(--ink); }
  .ge path { fill: none; stroke: #94a3b8; stroke-width: 2.4; } .ge.back path { stroke-dasharray: 7 6; stroke: var(--rosso); }
  .demo-btn { align-self: flex-start; font: 700 1.6cqw var(--font); padding: .9cqw 2.2cqw; border-radius: 99cqw; border: 0; background: var(--blu); color: #fff; cursor: pointer; box-shadow: 0 .5cqw 1.4cqw #1d4ed84d; }
  .demo-btn:hover { background: var(--blu-scuro); }
  /* la svolta */
  .case { font-size: 1.4cqw; color: var(--muted); margin: 0; line-height: 1.45; } .case b { color: var(--ink); }
  .flow { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3cqw; }
  .step { position: relative; }
  .step .h { display: inline-block; padding: .3cqw .9cqw; border-radius: 99cqw; font: 700 .9cqw var(--font); letter-spacing: .08em; text-transform: uppercase; margin-bottom: .9cqw; }
  .step p { margin: 0; font-size: 1.4cqw; line-height: 1.45; color: var(--testo); }
  .step.atteso .h { background: var(--blu-chiaro); color: var(--blu); }
  .step.rotto { background: var(--rosso-50); border-color: var(--rosso-chiaro); } .step.rotto .h { background: var(--rosso-chiaro); color: var(--rosso); }
  .step.ok { background: var(--verde-50); border-color: var(--verde-chiaro); } .step.ok .h { background: var(--verde-chiaro); color: var(--verde); }
  .step:not(:last-child)::after { content: '→'; position: absolute; right: -2.3cqw; top: 50%; transform: translateY(-50%); font: 700 1.8cqw var(--font); color: #94a3b8; }
  .badge-tag { display: inline-flex; align-self: flex-start; padding: .45cqw 1.2cqw; border-radius: 99cqw; background: var(--rosso-chiaro); color: var(--rosso); font: 700 1cqw var(--font); letter-spacing: .08em; text-transform: uppercase; }
  /* cosa resta umano */
  .hum { display: flex; flex-direction: column; gap: 1.1cqw; }
  .shield { display: flex; flex-direction: column; gap: .9cqw; border: 0; background: linear-gradient(150deg, var(--notte-2), var(--blu)); color: #fff; }
  .shield .lab { color: #bfdbfe; }
  .shield .f { font: 800 2.6cqw/1.1 var(--font); letter-spacing: -.02em; }
  .shield .fn { font-size: 1.15cqw; color: #dbeafe; }
  .shield .r { margin-top: .6cqw; padding-top: 1cqw; border-top: 1px solid #ffffff33; font-size: 1.2cqw; line-height: 1.5; }
  .resta { font-size: 1.35cqw; line-height: 1.5; margin: 0; color: var(--testo); }
  /* prima e dopo */
  .passi { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.2cqw; }
  .passo { display: flex; gap: 1.2cqw; align-items: flex-start; background: var(--sfondo); }
  .passo .pn, .lezione .pn { flex: none; width: 3cqw; height: 3cqw; border-radius: 50%; display: grid; place-items: center; background: var(--linea); color: var(--muted); font: 800 1.3cqw var(--font); }
  .passo p, .lezione p { margin: 0; font-size: 1.35cqw; line-height: 1.45; color: var(--testo); }
  .confronto { display: grid; grid-template-columns: 1fr auto 1.2fr; gap: 1.6cqw; align-items: stretch; }
  .confronto .freccia { align-self: center; font: 800 3.2cqw var(--font); color: var(--viola); }
  .conf ol { margin: 0; padding-left: 1.6cqw; display: flex; flex-direction: column; gap: .7cqw; font-size: 1.15cqw; line-height: 1.4; color: var(--testo); }
  .conf.prima { background: var(--sfondo); } .conf.prima ol { color: var(--muted); }
  .conf.dopo { background: var(--blu-50); border-color: var(--blu-chiaro); } .conf.dopo .lab { color: var(--blu); }
  .conf li b { color: var(--ink); } .conf li.um b { color: var(--verde); }
  /* etica, sostenibilità, il gruppo, le lezioni */
  .trio, .lez { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 1.6cqw; }
  .quattro { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.3cqw; }
  .voce .h { display: inline-block; padding: .3cqw .9cqw; border-radius: 99cqw; background: var(--blu-chiaro); color: var(--blu); font: 700 .95cqw var(--font); letter-spacing: .06em; text-transform: uppercase; margin-bottom: .9cqw; }
  .voce p { margin: 0; font-size: 1.3cqw; line-height: 1.5; color: var(--testo); }
  .voce b { display: block; font-size: 1.7cqw; line-height: 1.25; margin-bottom: .6cqw; }
  .voce.ok, .voce.eliminato { background: var(--verde-50); border-color: var(--verde-chiaro); } .voce.ok .h, .voce.eliminato .h { background: var(--verde-chiaro); color: var(--verde); }
  .voce.rotto { background: var(--rosso-50); border-color: var(--rosso-chiaro); } .voce.rotto .h { background: var(--rosso-chiaro); color: var(--rosso); }
  .voce.blu { background: linear-gradient(150deg, var(--notte-2), var(--blu)); border: 0; color: #fff; } .voce.blu .h { background: #ffffff22; color: #dbeafe; } .voce.blu p { color: #dbeafe; }
  .voce.prima { background: var(--sfondo); } .voce.prima .h { background: var(--linea); color: var(--muted); }
  .pd { display: grid; grid-template-columns: 1fr 1fr; gap: 1.3cqw; }
  .cols.noi { grid-template-columns: 1.35fr 1fr; }
  .livelli { display: flex; flex-direction: column; gap: 1cqw; }
  .riga { display: grid; grid-template-columns: 1fr auto auto auto; gap: .9cqw; align-items: center; font-size: 1.15cqw; color: var(--testo); }
  .riga .cl b { color: var(--blu); }
  .liv { display: inline-flex; gap: .35cqw; } .liv i { width: 1.05cqw; height: 1.05cqw; border-radius: 50%; background: var(--linea); }
  .liv.prima i.on { background: #94a3b8; } .liv.dopo i.on { background: var(--blu); } .riga.su .liv.dopo i.on { background: #10b981; }
  .riga .fr { color: var(--muted); font-weight: 700; }
  .livelli .leg { font-size: .95cqw; color: var(--muted); margin-top: .3cqw; }
  .lezione { display: flex; flex-direction: column; gap: 1cqw; } .lezione .pn { background: var(--blu); color: #fff; }
  /* comparsa */
  .slide .main > *, .slide .cols > * > * { animation: su .5s cubic-bezier(.2,.7,.2,1) both; }
  .slide .main > *:nth-child(2), .slide .cols > *:nth-child(2) > * { animation-delay: .12s; }
  .slide .main > *:nth-child(3) { animation-delay: .24s; } .slide .main > *:nth-child(4) { animation-delay: .36s; }
  @keyframes su { from { opacity: 0; transform: translateY(1.2cqw); } }
  @media (prefers-reduced-motion: reduce) { .slide * { animation: none !important; } }
  /* strumenti di chi parla */
  .bar { position: fixed; left: 0; right: 0; bottom: 0; height: 5px; background: #ffffff1a; z-index: 3; }
  .bar > span { display: block; height: 100%; background: var(--cielo); transition: width .5s; }
  .bar.over > span { background: #ef4444; }
  .notes { position: fixed; left: 0; right: 0; bottom: 5px; max-height: 45vh; overflow: auto; background: #fffffff5; color: var(--ink); padding: 14px 22px; font-size: 18px; line-height: 1.5; white-space: pre-wrap; display: none; box-shadow: 0 -6px 18px #0006; z-index: 4; }
  .notes.on { display: block; }
  .notes .meta { font: 700 13px var(--font); color: var(--blu); margin-bottom: 6px; display: flex; gap: 18px; flex-wrap: wrap; }
  .help { position: fixed; top: 10px; right: 14px; color: #fffc; font: 12px var(--font); background: #0009; padding: 4px 10px; border-radius: 99px; z-index: 5; }
  .demo { position: fixed; inset: 0; z-index: 10; background: #0b1020; display: none; }
  .demo.on { display: block; }
  @media print { .bar, .notes, .help, .demo, .demo-btn { display: none !important; } }
`;

// Il codice delle slide nel file: usa D, mountProtoApp (se c'è il prototipo) e il DOM.
const SLIDE_JS = String.raw`
const LOGO = ${JSON.stringify(AIMPRO_LOGO).replace(/<\//g, '<\\/')};
const NOME = ${JSON.stringify(AIMPRO_NOME)};
const PROTO = JSON.parse(document.getElementById('dati-prototipo').textContent);
const demoBox = document.getElementById('demo');
let demoMontata = false;
function apriDemo() {
  if (!PROTO) return;
  demoBox.classList.add('on');
  if (!demoMontata) {
    demoMontata = true;
    const caso = (PROTO.casi || []).find((c) => c.etichetta.startsWith('🎤'));
    mountProtoApp(demoBox, PROTO, { autonomo: true, caso: caso ? caso.testo : '', chiudi: chiudiDemo });
  }
}
function chiudiDemo() { demoBox.classList.remove('on'); document.activeElement?.blur?.(); }
let i = 0, start = null, notesOn = false;
const stage = document.getElementById('stage'), notes = document.getElementById('notes'), bar = document.getElementById('bar');
/** Un elemento con classe e figli (testo come testo, mai come HTML). */
const h = (tag, cls, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const k of kids.flat(Infinity)) if (k != null && k !== false && k !== '') n.append(k instanceof Node ? k : String(k));
  return n;
};
const fromSvg = (s) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstChild; }; // solo SVG costanti
const PERSONA_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor"/><path d="M3.5 21c.8-4.4 4.2-7 8.5-7s7.7 2.6 8.5 7z" fill="currentColor"/></svg>';
const LIVELLO = { approva: 'approva ogni risposta', decide: 'decide', informato: 'è informata' };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const brand = () => h('div', 'brand', fromSvg(LOGO));
const top = (s) => h('div', 'top', h('div', 'kicker', s.kicker), brand());
const foot = () => h('div', 'foot', h('span', '', D.tf + ' · ' + D.titolo),
  h('div', 'dots', D.slides.map((_, k) => h('i', k === i ? 'on' : ''))), h('span', '', (i + 1) + ' / ' + D.slides.length));
const titolo = (s) => h('h2', s.big.length > 70 || /[→⇄]/.test(s.big) ? 'lungo' : '', s.big);
const media = (s) => { const im = document.createElement('img'); im.className = 'media'; im.src = s.img; im.alt = ''; return im; };
const conMedia = (s, ...kids) => (s.img ? h('div', 'cols', h('div', 'main', kids), h('div', '', media(s))) : kids);

function numeri(list) {
  return h('div', 'nums', list.map((x) => h('div', 'card num',
    x.num ? h('div', 'n', x.num) : h('div', 't', x.label),
    x.num && x.label ? h('div', 'l', x.label) : null,
    x.ctx ? h('div', 'c', x.ctx) : null)));
}
function scheda(a, umano) {
  return h('div', 'card ag' + (umano ? ' um' : ''),
    h('div', 'ico', umano ? fromSvg(PERSONA_ICO) : a.iniziali),
    h('b', '', a.nome, a.socratico ? h('span', 'tag', 'fa domande') : null),
    h('p', '', umano ? (LIVELLO[a.livello] || a.livello) + (a.nota ? ' · ' + a.nota : '') : a.ruolo));
}
function disegnaGrafo(G) {
  const NS = 'http://www.w3.org/2000/svg', W = 170, H = 56;
  const S = (tag, at, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); for (const c of kids) n.append(c); return n; };
  const xs = G.nodi.map((n) => n.x), ys = G.nodi.map((n) => n.y);
  const x0 = Math.min(...xs) - 20, y0 = Math.min(...ys) - 44, w = Math.max(...xs) + W + 20 - x0, hh = Math.max(...ys) + H + 20 - y0;
  const svg = S('svg', { viewBox: x0 + ' ' + y0 + ' ' + w + ' ' + hh, role: 'img', 'aria-label': 'Il workflow' });
  svg.append(S('defs', {}, S('marker', { id: 'fr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, S('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#8f8aa8' }))));
  const by = Object.fromEntries(G.nodi.map((n) => [n.key, n]));
  for (const f of G.frecce) {
    const a = by[f.da], b = by[f.a];
    if (!a || !b) continue;
    let d;
    if (f.ritorno) { const t = Math.min(a.y, b.y) - 36; d = 'M' + (a.x + W / 2) + ',' + a.y + ' C' + (a.x + W / 2) + ',' + t + ' ' + (b.x + W / 2) + ',' + t + ' ' + (b.x + W / 2) + ',' + b.y; }
    else if (Math.abs(a.x - b.x) < 10) { const dn = b.y > a.y; d = 'M' + (a.x + W / 2) + ',' + (dn ? a.y + H : a.y) + ' L' + (b.x + W / 2) + ',' + (dn ? b.y : b.y + H); }
    else { const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, m = (x1 + x2) / 2; d = 'M' + x1 + ',' + y1 + ' C' + m + ',' + y1 + ' ' + m + ',' + y2 + ' ' + x2 + ',' + y2; }
    svg.append(S('g', { class: 'ge' + (f.ritorno ? ' back' : '') }, S('path', { d, 'marker-end': 'url(#fr)' })));
  }
  for (const n of G.nodi) {
    const nome = n.nome.length > 19 ? n.nome.slice(0, 18) + '…' : n.nome;
    svg.append(S('g', { class: 'gn ' + n.tipo }, S('rect', { x: n.x, y: n.y, width: W, height: H, rx: n.tipo === 'umano' ? 28 : 12 }),
      S('text', { x: n.x + W / 2, y: n.y + H / 2 + 5, 'text-anchor': 'middle' }, (n.tipo === 'umano' ? '👤 ' : '') + nome)));
  }
  return svg;
}

/** La rete di punti luminosi delle slide blu (come l'immagine del sito): sempre la stessa, generata. */
function rete() {
  const NS = 'http://www.w3.org/2000/svg';
  const S = (tag, at) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); return n; };
  let seme = 7;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const punti = [];
  for (let k = 0; k < 60; k += 1) {
    const x = 50 + Math.pow(caso(), .8) * 50, y = 4 + caso() * 92; // più fitta a destra, lontano dal testo
    punti.push([x * 16, y * 9]);
  }
  const svg = S('svg', { class: 'rete', viewBox: '0 0 1600 900', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  for (let a = 0; a < punti.length; a += 1) {
    for (let b = a + 1; b < punti.length; b += 1) {
      const dx = punti[a][0] - punti[b][0], dy = punti[a][1] - punti[b][1];
      if (dx * dx + dy * dy < 150 * 150) svg.append(S('line', { x1: punti[a][0], y1: punti[a][1], x2: punti[b][0], y2: punti[b][1] }));
    }
  }
  punti.forEach(([x, y], k) => {
    const r = 1.6 + (k % 5) * .7;
    svg.append(S('circle', { class: 'glow', cx: x, cy: y, r: r * 3.2 }), S('circle', { cx: x, cy: y, r }));
  });
  return svg;
}

const VISTE = {
  copertina(s, box) {
    box.classList.add('blu');
    box.append(rete(),
      h('div', 'top', h('div', 'logo-big', fromSvg(LOGO)), null),
      h('div', 'main', h('div', 'kicker', 'Il pitch · ' + s.kicker), h('h1', 'cover-title', s.big), s.small ? h('p', 'cover-sub', s.small) : null,
        s.membri.length ? h('div', 'team', s.membri.map((m) => h('span', '', m))) : null),
      h('div', 'foot', h('span', 'claim', 'AIM-PRO Lab · ' + NOME), h('span', '', '')));
    return true;
  },
  grazie(s, box) {
    box.classList.add('blu');
    box.append(rete(),
      h('div', 'top', h('div', 'kicker', s.kicker), h('div', 'brand', fromSvg(LOGO))),
      h('div', 'main', h('p', 'thanks', s.big), h('div', 'ask', s.small),
        s.membri.length ? h('div', 'team', h('span', '', D.tf), s.membri.map((m) => h('span', '', m))) : null),
      foot());
    return true;
  },
  citazione(s) {
    const pe = s.persona;
    const q = s.big.replace(/^\s*[«"“]\s*|\s*[»"”]\s*$/g, '');
    const testo = h('div', 'main', h('p', 'quote', q));
    if (s.img) return h('div', 'cols', testo, h('div', '', media(s)));
    if (!pe) return testo;
    return h('div', 'cols', testo, h('div', 'card persona', h('div', 'avatar', pe.iniziali), h('b', '', pe.nome), pe.chi ? h('span', 'chi', pe.chi) : null,
      pe.frase && !pe.frase.includes(q.replace(/[.!?]+$/, '')) ? h('p', 'gior', '«' + pe.frase + '»') : pe.giornata ? h('p', 'gior', pe.giornata) : null));
  },
  numeri(s) {
    const daSlide = s.numeri.length >= 2 && s.big.includes('·');
    return conMedia(s, daSlide ? null : titolo(s), s.numeri.length ? numeri(s.numeri) : null,
      s.toccata && s.toccata.testo ? h('div', 'strip', h('b', '', 'Anche chi non lo usa · ' + s.toccata.nome), h('span', '', s.toccata.testo)) : null);
  },
  squadra(s) {
    return conMedia(s, titolo(s), h('div', 'squad', s.agenti.map((a) => scheda(a, false)), s.umani.map((u) => scheda(u, true))));
  },
  demo(s) {
    const sinistra = h('div', 'main', titolo(s),
      s.casi.length ? h('p', 'lab', 'Il caso') : null, s.casi.map((c) => h('div', 'bubble', c)),
      s.demo ? (() => { const b = h('button', 'demo-btn', '▶ Avvia il prototipo (D)'); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); apriDemo(); }); return b; })() : null);
    const destra = s.img ? media(s) : s.grafo ? h('div', 'card graph', h('p', 'lab', 'Il workflow'), disegnaGrafo(s.grafo)) : null;
    return destra ? h('div', 'cols wide', sinistra, h('div', '', destra)) : sinistra;
  },
  svolta(s) {
    const st = s.storia;
    return conMedia(s, st ? h('span', 'badge-tag', st.etichetta) : null, titolo(s),
      st && st.caso ? h('p', 'case', h('b', '', 'Il caso: '), '«' + st.caso + '»') : null,
      st && st.passi.length ? h('div', 'flow', st.passi.map((p) => h('div', 'card step ' + p.tono, h('div', 'h', p.titolo), h('p', '', p.testo)))) : null);
  },
  umano(s) {
    const sx = h('div', 'main', titolo(s), s.umani.length ? h('div', 'hum', s.umani.map((u) => scheda(u, true))) : s.resta ? h('p', 'resta', s.resta) : null);
    const dx = s.img ? media(s) : (s.fascia || s.rischio) ? h('div', 'card shield',
      s.fascia ? [h('p', 'lab', "AI Act · la nostra fascia"), h('div', 'f', s.fascia), s.fasciaNota ? h('div', 'fn', s.fasciaNota) : null] : null,
      s.supervisione ? h('div', 'fn', 'Supervisione: ' + s.supervisione) : null,
      s.rischio ? h('div', 'r', h('b', '', 'Il rischio che resta: '), s.rischio) : null) : null;
    return dx ? h('div', 'cols', sx, h('div', '', dx)) : sx;
  },
  prima(s) {
    return h('div', 'main', titolo(s),
      s.passi.length ? h('div', 'passi', s.passi.map((x, k) => h('div', 'card passo', h('span', 'pn', String(k + 1)), h('p', '', x)))) : null,
      s.persona ? h('div', 'strip', h('b', '', 'La giornata di ' + s.persona.nome), h('span', '', s.persona.testo)) : null);
  },
  dopo(s) {
    const col = (cls, lab, list) => h('div', 'card conf ' + cls, h('p', 'lab', lab), h('ol', '', list.length ? list : h('li', '', '—')));
    return h('div', 'main', titolo(s),
      h('div', 'confronto',
        col('prima', 'Prima', s.prima.map((x) => h('li', '', x))),
        h('div', 'freccia', '→'),
        col('dopo', 'Con il sistema', s.dopo.map((x) => h('li', x.umano ? 'um' : '', h('b', '', (x.umano ? '👤 ' : '') + x.nome), x.testo ? ' · ' + x.testo : null)))),
      s.obiettivo ? h('div', 'strip msg', s.obiettivo) : null);
  },
  etica(s) {
    return h('div', 'main', titolo(s), h('div', 'trio',
      s.persone ? h('div', 'card voce ok', h('div', 'h', 'Chi proteggiamo'), h('p', '', s.persone)) : null,
      s.errore ? h('div', 'card voce rotto', h('div', 'h', 'Quando sbaglia'), h('p', '', s.errore)) : null,
      s.supervisione ? h('div', 'card voce blu', h('div', 'h', 'Il controllo umano'), h('b', '', s.supervisione[0]), s.supervisione[1] ? h('p', '', s.supervisione[1]) : null) : null));
  },
  sostenibilita(s) {
    return h('div', 'main', titolo(s), h('div', 'quattro', s.voci.map((v) => h('div', 'card voce ' + v.key, h('div', 'h', v.label), h('p', '', v.testo)))));
  },
  noi(s) {
    const pallini = (n, cls) => h('span', 'liv ' + cls, [1, 2, 3].map((k) => h('i', k <= n ? 'on' : '')));
    const tab = s.livelli.length ? h('div', 'card livelli', h('p', 'lab', 'Prima del corso → ora'),
      s.livelli.map((l) => h('div', 'riga' + (l.dopo > l.prima ? ' su' : ''), h('span', 'cl', h('b', '', l.codice), ' ' + l.label), pallini(l.prima, 'prima'), h('span', 'fr', '→'), pallini(l.dopo, 'dopo'))),
      h('div', 'leg', '● iniziale  ●● intermedio  ●●● avanzato')) : null;
    const pd = s.primaPensavo || s.oraSappiamo ? h('div', 'pd',
      s.primaPensavo ? h('div', 'card voce prima', h('div', 'h', 'Prima pensavamo che…'), h('p', '', s.primaPensavo)) : null,
      s.oraSappiamo ? h('div', 'card voce ok', h('div', 'h', 'Ora sappiamo che…'), h('p', '', s.oraSappiamo)) : null) : null;
    if (s.img) return conMedia(s, titolo(s), pd);
    return tab ? h('div', 'cols noi', h('div', 'main', titolo(s), pd), h('div', '', tab)) : h('div', 'main', titolo(s), pd);
  },
  lezioni(s) {
    return h('div', 'main', titolo(s),
      s.lezioni.length ? h('div', 'lez', s.lezioni.map((x, k) => h('div', 'card lezione', h('span', 'pn', String(k + 1)), h('p', '', x)))) : null,
      s.fatica ? h('div', 'strip', h('b', '', 'Dove abbiamo faticato'), h('span', '', s.fatica)) : null,
      s.nonauto ? h('div', 'strip msg', 'Non lo automatizzeremmo: ' + s.nonauto.charAt(0).toLowerCase() + s.nonauto.slice(1)) : null);
  },
  chiusura(s) {
    const tiles = s.numeri.length >= 2 ? h('div', 'nums chiusura', s.numeri.map((x) => h('div', 'card num',
      x.num ? h('div', 'n', x.num) : h('div', 't', x.label), x.num && x.label ? h('div', 'l', x.label) : null))) : null;
    return conMedia(s, tiles ? null : titolo(s), tiles, s.messaggio ? h('div', 'strip msg', s.messaggio) : null);
  },
};

function show() {
  const s = D.slides[i];
  const box = h('div', 'slide');
  const vista = VISTE[s.tipo];
  const r = vista ? vista(s, box) : null;
  if (r !== true) box.append(top(s), r instanceof Node ? r : h('div', 'main', r || h('h2', '', s.big)), foot());
  stage.replaceChildren(box);
  tick();
}
function tick() {
  const s = D.slides[i];
  const el2 = start ? (Date.now() - start) / 1000 : 0;
  bar.firstChild.style.width = Math.min(100, (el2 / D.totale) * 100) + '%';
  bar.classList.toggle('over', el2 > D.totale);
  const meta = h('div', 'meta', h('span', '', '⏱ ' + mmss(el2) + ' / ' + mmss(D.totale)),
    s.tempo ? h('span', '', 'questo momento: ' + s.tempo) : null, s.chi ? h('span', '', '🎤 ' + s.chi) : null);
  notes.replaceChildren(meta, document.createTextNode(s.note || ''));
  notes.classList.toggle('on', notesOn);
}
function go(d) { if (!start) start = Date.now(); i = Math.max(0, Math.min(D.slides.length - 1, i + d)); show(); }
document.addEventListener('keydown', (e) => {
  if (demoBox.classList.contains('on')) {
    // dentro la demo i tasti sono del prototipo; Esc torna alle slide (non mentre si scrive)
    if (e.key === 'Escape' && !e.target.closest?.('textarea, input, select')) chiudiDemo();
    return;
  }
  if (e.key === 'd' || e.key === 'D') { if (PROTO) { e.preventDefault(); apriDemo(); } return; }
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
  else if (e.key === 'n' || e.key === 'N') { notesOn = !notesOn; tick(); }
  else if (e.key === 't' || e.key === 'T') { start = Date.now(); tick(); }
  else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
  else if (e.key === 'Home') { i = 0; show(); }
});
stage.addEventListener('click', (e) => { if (e.target.closest('button')) return; go(e.clientX < innerWidth / 3 ? -1 : 1); });
setInterval(tick, 1000);
setTimeout(() => document.getElementById('help').remove(), 6000);
show();
`;
