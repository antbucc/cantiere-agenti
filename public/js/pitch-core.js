// Il pitch del progetto: le linee guida per raccontare davanti a una platea la
// storia dietro il lavoro della Task Force. Non è un capitolo del libro: è una
// tappa dopo il libro, con il suo completamento, il copione e le slide.
// Modulo ES puro, condiviso tra browser (UI, Maia) e server (contesto di Maia, test).

import { SECTIONS, FASCE, SUPERVISIONE, items, filled, protoWorkflow } from './model.js';
import { workflowsOf, readingOrder } from './grafo-core.js';
import { protoData } from './prototipo.js';

/** La tappa del pitch, con la stessa forma di una voce di SECTIONS. */
export const PITCH = { key: 'pitch', n: '★', titolo: 'Pitch', num: 'Il pitch', short: 'Pitch', giorno: 'pitch', tempo: '45 minuti' };

/** Capitoli e pitch: ciò in cui Maia sa guidare. */
export const GUIDE_SECTIONS = [...SECTIONS, PITCH];
export const findSection = (key) => GUIDE_SECTIONS.find((s) => s.key === key) || null;

export const DURATE = { 3: '3 minuti', 5: '5 minuti', 7: '7 minuti' };
export const DURATA_STD = 5;
/** Ritmo di chi parla in pubblico senza correre (italiano, con le pause). */
export const PAROLE_AL_MINUTO = 130;
/** Il messaggio da ricordare non supera queste parole. */
export const MAX_PAROLE_MESSAGGIO = 15;
/** Di quanto si può sforare la durata prima dell'avviso. */
const TOLLERANZA = 1.1;

/**
 * L'arco del pitch: sette momenti, nell'ordine in cui si dicono.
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
    key: 'problema', titolo: 'Il problema', peso: 0.13, fonti: 'Cap. 1',
    sottotitolo: 'Perché conta, per chi, quanto costa oggi.',
    domanda: 'Cosa succede oggi, e quanto costa, se nessuno fa niente?',
    consigli: [
      'Un numero solo, detto bene: «900 richieste al mese» resta in mente, una tabella no.',
      'Mostrate chi paga il problema, compresa la persona toccata che non userebbe mai il sistema.',
      'Il processo di oggi in tre passi al massimo.',
    ],
    ph: 'Il problema raccontato a chi non conosce il vostro settore',
  },
  {
    key: 'soluzione', titolo: "L'idea: la squadra di agenti", peso: 0.2, fonti: 'Cap. 5–7',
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
    key: 'demo', titolo: 'La demo', peso: 0.23, fonti: 'Cap. 8–9',
    sottotitolo: 'Il prototipo in azione, su un caso preparato.',
    domanda: 'Quale caso, in un minuto, fa vedere sia cosa fa il sistema sia il punto in cui si ferma e chiede a una persona?',
    consigli: [
      'Un caso tipico scritto prima (Cap. 9): non improvvisate l\'input davanti alla sala.',
      'Dite alla platea cosa guardare prima di premere «▶».',
      'Preparate il piano B: se la rete o il modello non rispondono, la simulazione o il registro dell\'esecuzione (Cap. 8).',
    ],
    ph: 'Cosa dite mentre il prototipo lavora: cosa deve guardare la platea, passo per passo',
  },
  {
    key: 'svolta', titolo: 'La svolta: dove si è rotto', peso: 0.17, fonti: 'Cap. 6, 9, 10',
    sottotitolo: "La storia dietro il progetto: l'errore che vi ha insegnato qualcosa.",
    domanda: 'In quale momento avete capito di aver sbagliato qualcosa, e cosa avete cambiato?',
    consigli: [
      'Scegliete UN episodio: un test fallito (Cap. 9), una versione del prompt (Cap. 6) o la domanda del Consiglio (Cap. 10).',
      'Raccontatelo come una scena: cosa vi aspettavate, cosa è successo, cosa avete cambiato.',
      'Gli errori raccontati rendono credibili: un pitch senza errori sembra una pubblicità.',
    ],
    ph: 'L\'episodio, come una piccola storia: aspettativa, sorpresa, correzione',
  },
  {
    key: 'umano', titolo: 'Cosa resta umano', peso: 0.1, fonti: 'Cap. 1, 11',
    sottotitolo: 'Limiti, rischi e controllo: perché ci si può fidare.',
    domanda: 'Cosa non affidereste mai a questo sistema, e chi se ne fa carico?',
    consigli: [
      'Dite cosa resta a una persona, e perché (Cap. 1 e 11).',
      "La fascia dell'AI Act in una frase, senza gergo.",
      'Un rischio che resta, detto con onestà, vale più di dieci rassicurazioni.',
    ],
    ph: 'I limiti dichiarati: cosa resta umano, quale rischio rimane, chi controlla',
  },
  {
    key: 'chiusura', titolo: 'Impatto e richiesta', peso: 0.1, fonti: 'Cap. 1, 8, 12',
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
];

export const PITCH_FIELDS = {
  preparazione: [
    { key: 'titolo', label: 'Titolo del pitch', ph: 'Una promessa o una domanda, non il nome della tecnologia' },
    { key: 'pubblico', label: "Chi c'è in platea", ph: 'Chi vi ascolta, cosa sa già di AI, cosa gli importa (tempo, soldi, persone, rischi)' },
    { key: 'messaggio', label: 'Il messaggio da ricordare', ph: `Una frase, al massimo ${MAX_PAROLE_MESSAGGIO} parole: se la platea ricorda solo questa, cosa deve dire?` },
  ],
  demo: [
    { key: 'caso', label: 'Il caso che eseguite', ph: 'L\'input esatto, preparato e provato prima (dal Cap. 9)' },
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
const M = (da, testo) => (filled(testo) ? { da, testo: clip(testo) } : null);

/** Per ogni momento, i pezzi del libro della Task Force da cui partire. */
export function pitchMaterials(doc) {
  const d = doc || {};
  const sc = d.scenario || {};
  const personas = items(d.personas);
  const agents = items(d.agents);
  const tests = items(d.tests);
  const an = d.analisi || {};
  const et = d.etica || {};
  const wf = protoWorkflow(d) || workflowsOf(d)[0];
  const umani = wf ? readingOrder(wf, { doc: d }).filter((r) => r.node.tipo === 'umano').map((r) => `${r.label} (${r.sub})`) : [];
  const rotti = [...tests.filter((t) => t.esito === 'fallito'), ...tests.filter((t) => t.esito === 'parziale')];
  const versioni = agents.flatMap((a) => (a.versioni || []).filter((v) => v.n > 1 && filled(v.nota)).map((v) => ({ a, v })));
  const tutti = {
    aggancio: [
      ...personas.map((p, i) => M(`Cap. 2 · P${i + 1} ${p.nome || ''} · frase tipica`.trim(), p.frase)),
      ...personas.filter((p) => p.tipo === 'utente').slice(0, 1).map((p) => M(`Cap. 2 · ${p.nome || 'persona'} · giornata`, p.giornata)),
      M('Cap. 1 · Problema', sc.problema),
    ],
    problema: [
      M('Cap. 1 · Problema', sc.problema), M('Cap. 1 · Processo di oggi', sc.processo), M('Cap. 1 · Stakeholder', sc.stakeholder),
      ...personas.filter((p) => p.tipo === 'toccata').map((p) => M(`Cap. 2 · ${p.nome || 'persona toccata'} · vulnerabilità`, p.vulnerabilita)),
    ],
    soluzione: [
      M('In due frasi', d.sintesi),
      M('Cap. 5 · Gli agenti', agents.map((a) => `${a.nome || 'Agente'}: ${a.ruolo || '…'}`).join('\n')),
      M(`Cap. 7 · Persone nel ciclo${wf ? ` in «${wf.nome || 'Workflow'}»` : ''}`, umani.join(', ')),
      wf ? M("Cap. 7 · Chi ha l'ultima parola", wf.ultimo) : null,
    ],
    demo: [
      M('Cap. 8 · Cosa ha funzionato', d.prototipo?.funziona),
      ...tests.filter((t) => t.tipo === 'tipico' && t.esito === 'passato').slice(0, 2).map((t) => M('Cap. 9 · Un caso tipico passato', `${t.input} → ${t.ottenuto || t.atteso || ''}`)),
      M('Cap. 8 · Registro dell\'esecuzione', d.prototipo?.registro ? 'C\'è: è il vostro piano B se il modello non risponde.' : ''),
    ],
    svolta: [
      ...rotti.slice(0, 3).map((t) => M(`Cap. 9 · Test ${t.esito}`, `${t.input} → atteso: ${t.atteso || '…'}; ottenuto: ${t.ottenuto || '…'}${t.note ? `. ${t.note}` : ''}`)),
      ...versioni.slice(0, 3).map(({ a, v }) => M(`Cap. 6 · ${a.nome || 'Agente'} v${v.n}`, v.nota)),
      M('Cap. 10 · La domanda del Consiglio', [an.consiglioDomanda, an.cambiato && `Cosa avete cambiato: ${an.cambiato}`].filter(Boolean).join(' ')),
      M('Cap. 8 · Cosa non funziona', d.prototipo?.limiti),
    ],
    umano: [
      M('Cap. 1 · Cosa resta umano', sc.nonai),
      M("Cap. 11 · Fascia dell'AI Act", et.fascia ? `${FASCE[et.fascia] || et.fascia}. ${et.fasciaMotivo || ''}` : ''),
      M('Cap. 11 · Supervisione', SUPERVISIONE[et.supervisione]),
      M('Cap. 11 · Rischi che restano', et.rischi),
      M('Cap. 10 · Se andasse in produzione domani', an.danno),
    ],
    chiusura: [
      M('Cap. 1 · Obiettivo e misura', sc.obiettivo),
      M('Cap. 8 · Per farlo diventare vero', d.prototipo?.prossimo),
      M('Cap. 11 · Proiezione', et.bilancio?.proiezione),
      M('Cap. 12 · Lezioni', d.competenze?.lezioni),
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

/**
 * Le slide del pitch: un file HTML autonomo, con note per chi parla e cronometro.
 * Con `appSource` (il testo di proto-app.js) dentro c'è anche il prototipo: sulla
 * slide della demo (o con il tasto D) si apre l'app, con lo scenario e i casi pronti.
 */
export function pitchSlidesHtml(group, { groups = [group], appSource } = {}) {
  const doc = group?.data || {};
  const P = appSource ? protoData(group, { groups }) : null;
  const p = doc.pitch || {};
  const t = pitchTiming(doc);
  const titolo = or(p.titolo, doc.titolo || 'Il nostro pitch');
  const slides = [{ kicker: group?.name || '', big: titolo, small: or(doc.membri, ''), note: `Prima di cominciare: respirate. Il messaggio da ricordare è «${or(p.messaggio, '…')}».`, chi: '', tempo: '' }];
  for (const b of PITCH_BEATS) {
    const x = p[b.key] || {};
    const tb = t.beats.find((y) => y.key === b.key);
    slides.push({
      kicker: b.titolo,
      big: or(x.slide, b.key === 'demo' ? '▶ Demo' : b.titolo),
      small: b.key === 'demo' ? or(p.demo?.caso, '') : '',
      demo: b.key === 'demo' && Boolean(P),
      note: [or(x.dire, '(da scrivere)'), b.key === 'demo' && filled(p.demo?.pianoB) ? `PIANO B: ${String(p.demo.pianoB).trim()}` : ''].filter(Boolean).join('\n\n'),
      chi: or(x.chi, ''),
      tempo: fmtSec(tb.previsto),
    });
  }
  const dom = DOMANDE_KEYS.map((k) => p.domande?.[k]).filter((q) => filled(q?.q)).map((q) => `• ${String(q.q).trim()}\n  → ${or(q.r, '…')}`).join('\n');
  slides.push({ kicker: 'Grazie', big: or(p.messaggio, titolo), small: 'Domande?', note: dom ? `Domande difficili preparate:\n${dom}` : 'Domande dalla sala.', chi: '', tempo: '' });

  const data = JSON.stringify({ slides, totale: t.previsto }).replace(/</g, '\\u003c');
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
<style>
  :root { --viola: #5F56A5; --giallo: #FFC000; --menta: #A3D9CC; --ink: #23243a; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: #15161d; font-family: Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif; }
  .stage { position: fixed; inset: 0; display: grid; place-items: center; }
  .slide { width: min(100vw, 177.78vh); height: min(56.25vw, 100vh); background: var(--viola); color: #fff; position: relative; display: flex; flex-direction: column; justify-content: center; padding: 6% 8%; overflow: hidden; }
  .slide::after { content: ''; position: absolute; right: -6%; bottom: -14%; width: 34%; aspect-ratio: 1; border-radius: 50%; background: var(--giallo); opacity: .9; }
  .kicker { font: 700 clamp(12px, 1.6vw, 22px) ui-monospace, Menlo, monospace; text-transform: uppercase; letter-spacing: .12em; color: var(--giallo); margin-bottom: 2.5%; position: relative; z-index: 1; }
  .big { font-weight: 700; font-size: clamp(22px, 4.6vw, 72px); line-height: 1.12; max-width: 80%; white-space: pre-wrap; position: relative; z-index: 1; }
  .small { margin-top: 3%; font-size: clamp(13px, 1.8vw, 28px); color: var(--menta); max-width: 75%; white-space: pre-wrap; position: relative; z-index: 1; }
  .foot { position: absolute; left: 8%; bottom: 5%; font-size: clamp(10px, 1.1vw, 16px); opacity: .7; z-index: 1; }
  .bar { position: fixed; left: 0; right: 0; bottom: 0; height: 6px; background: #ffffff22; }
  .bar > span { display: block; height: 100%; background: var(--giallo); transition: width .5s; }
  .bar.over > span { background: #E26D5A; }
  .notes { position: fixed; left: 0; right: 0; bottom: 6px; max-height: 45vh; overflow: auto; background: #fffffff2; color: var(--ink); padding: 14px 22px; font-size: 18px; line-height: 1.5; white-space: pre-wrap; display: none; box-shadow: 0 -6px 18px #0006; }
  .notes.on { display: block; }
  .notes .meta { font: 700 13px ui-monospace, Menlo, monospace; color: var(--viola); margin-bottom: 6px; display: flex; gap: 18px; flex-wrap: wrap; }
  .help { position: fixed; top: 10px; right: 14px; color: #fff9; font: 12px ui-monospace, Menlo, monospace; }
  .demo-btn { margin-top: 4%; align-self: flex-start; position: relative; z-index: 2; font: 700 clamp(14px, 1.8vw, 26px) inherit; font-family: inherit; padding: .5em 1.1em; border-radius: 14px; border: 0; background: var(--giallo); color: #3b2c00; cursor: pointer; }
  .demo { position: fixed; inset: 0; z-index: 10; background: #15161d; display: none; }
  .demo.on { display: block; }
  @media print { .bar, .notes, .help, .demo, .demo-btn { display: none !important; } }
</style>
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
const el = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function show() {
  const s = D.slides[i];
  const box = el('div', 'slide', '');
  box.append(el('div', 'kicker', s.kicker), el('div', 'big', s.big));
  if (s.small) box.append(el('div', 'small', s.small));
  if (s.demo) { const b = el('button', 'demo-btn', '▶ Avvia il prototipo (D)'); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); apriDemo(); }); box.append(b); }
  box.append(el('div', 'foot', (i + 1) + ' / ' + D.slides.length));
  stage.replaceChildren(box);
  tick();
}
function tick() {
  const s = D.slides[i];
  const el2 = start ? (Date.now() - start) / 1000 : 0;
  bar.firstChild.style.width = Math.min(100, (el2 / D.totale) * 100) + '%';
  bar.classList.toggle('over', el2 > D.totale);
  const meta = el('div', 'meta', '');
  meta.append(el('span', '', '⏱ ' + mmss(el2) + ' / ' + mmss(D.totale)));
  if (s.tempo) meta.append(el('span', '', 'questo momento: ' + s.tempo));
  if (s.chi) meta.append(el('span', '', '🎤 ' + s.chi));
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
stage.addEventListener('click', (e) => go(e.clientX < innerWidth / 3 ? -1 : 1));
setInterval(tick, 1000);
setTimeout(() => document.getElementById('help').remove(), 6000);
show();
}
</script>
</body>
</html>
`,
  };
}
