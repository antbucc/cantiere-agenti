// L'app del prototipo (Capitolo 8): esegue il workflow di una Task Force con
// un'interfaccia grafica. Il grafo si illumina passo per passo, gli agenti
// rispondono (un modello, o il gruppo in simulazione), le persone nel ciclo
// approvano o decidono con un pulsante, alla fine c'è il registro dell'esecuzione.
//
// Lo stesso file serve in due posti:
//   - dentro AIM-PRO Lab («▶ Prova il prototipo»), con il modello del server;
//   - nel file .html scaricabile, che si apre con un doppio clic: qui il modello
//     è Ollama sul computer o Claude con una chiave incollata (resta nel browser).
// Per questo NON importa nulla e porta con sé il suo stile: il generatore
// (prototipo.js) lo copia così com'è dentro il file .html.

const STILE = `
.pa { --pa-primario: #5F56A5; --pa-primario-ink: #fff; --pa-menta: #A3D9CC; --pa-giallo: #FFC000; --pa-rosso: #E26D5A; --pa-verde: #2e8b6a;
  --pa-sfondo: #f6f5fb; --pa-carta: #fff; --pa-carta-2: #f1f0f8; --pa-ink: #1f1d33; --pa-muted: #625f7a; --pa-linea: #dedbea;
  font-family: Poppins, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--pa-ink); background: var(--pa-sfondo);
  display: flex; flex-direction: column; height: 100%; min-height: 0; font-size: 15px; line-height: 1.45; }
@media (prefers-color-scheme: dark) { .pa { --pa-primario: #A39CE3; --pa-primario-ink: #1b1838; --pa-sfondo: #15131f; --pa-carta: #1e1b2c; --pa-carta-2: #262236;
  --pa-ink: #ecebf5; --pa-muted: #a9a6bf; --pa-linea: #353048; --pa-verde: #5fc59e; } }
.pa * { box-sizing: border-box; }
.pa button, .pa input, .pa select, .pa textarea { font: inherit; color: inherit; }
.pa-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 16px; background: var(--pa-carta); border-bottom: 1px solid var(--pa-linea); }
.pa-logo { width: 34px; height: 34px; border-radius: 10px; background: var(--pa-primario); color: var(--pa-primario-ink); display: grid; place-items: center; font-weight: 700; flex: none; }
.pa-title { min-width: 0; flex: 1 1 240px; }
.pa-title b { display: block; font-size: 1.02rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pa-title small { color: var(--pa-muted); }
.pa-mode { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pa-mode select { width: auto; max-width: 100%; }
.pa-mode select, .pa-set input { border: 1px solid var(--pa-linea); background: var(--pa-carta); border-radius: 10px; padding: 6px 10px; }
.pa-btn { border: 1px solid var(--pa-linea); background: var(--pa-carta); border-radius: 10px; padding: 7px 14px; cursor: pointer; font-weight: 600; }
.pa-btn:hover:not(:disabled) { border-color: var(--pa-primario); color: var(--pa-primario); }
.pa-btn.primary { background: var(--pa-primario); border-color: var(--pa-primario); color: var(--pa-primario-ink); }
.pa-btn.primary:hover:not(:disabled) { filter: brightness(1.08); color: var(--pa-primario-ink); }
.pa-btn.ok { background: var(--pa-verde); border-color: var(--pa-verde); color: #fff; }
.pa-btn.no { background: var(--pa-rosso); border-color: var(--pa-rosso); color: #fff; }
.pa-btn:disabled { opacity: .5; cursor: default; }
.pa-set { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding: 8px 16px; background: var(--pa-carta-2); border-bottom: 1px solid var(--pa-linea); font-size: .85rem; }
.pa-set[hidden] { display: none; }
.pa-set label { display: flex; gap: 6px; align-items: center; }
.pa-set input { min-width: 220px; }
.pa-set small { color: var(--pa-muted); flex-basis: 100%; }
.pa-set code { background: var(--pa-carta); padding: 1px 6px; border-radius: 6px; }
.pa-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.pa-graph { flex: none; max-height: 40vh; overflow: auto; padding: 12px 16px; border-bottom: 1px solid var(--pa-linea); background: var(--pa-carta); }
.pa-graph svg { display: block; width: 100%; height: auto; margin: 0 auto; }
@media (max-width: 600px) { .pa-graph svg { min-width: 460px; } }
.pa-scroll { flex: 1; min-height: 0; overflow-y: auto; }
.pa-run { max-width: 940px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
@media (max-width: 820px) { .pa-graph { max-height: 30vh; } }
.pa-reply-label { margin: 10px 0 0; font-size: .78rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--pa-primario); }
.pa-reply-label + .pa-scena { border-left-color: var(--pa-giallo); background: color-mix(in srgb, var(--pa-giallo) 10%, var(--pa-carta)); }
.pa-scena blockquote { margin: 6px 0; font-size: 1.05rem; font-weight: 600; }
.pa-scena p { margin: 4px 0; font-size: .9rem; }
.pa-casi { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 2px; }
.pa-caso { border: 1px dashed var(--pa-primario); background: transparent; color: var(--pa-primario); border-radius: 99px; padding: 3px 10px; font-size: .8rem; font-weight: 600; cursor: pointer; text-align: left; }
.pa-caso:hover { background: color-mix(in srgb, var(--pa-primario) 10%, transparent); }
.pa-reply { margin-top: 4px; }
.pa-n rect { fill: var(--pa-carta); stroke: var(--pa-linea); stroke-width: 2; transition: fill .3s, stroke .3s; }
.pa-n.agente rect { stroke: var(--pa-primario); }
.pa-n.umano rect { stroke: var(--pa-giallo); }
.pa-n.ingresso rect, .pa-n.uscita rect { stroke: var(--pa-menta); }
.pa-n text { fill: var(--pa-ink); font-size: 14px; font-weight: 600; }
.pa-n text.sub { font-size: 11px; font-weight: 400; fill: var(--pa-muted); }
.pa-n.done rect { fill: var(--pa-carta-2); }
.pa-n.on rect { fill: var(--pa-primario); stroke: var(--pa-primario); }
.pa-n.on text { fill: var(--pa-primario-ink); }
.pa-n.on { animation: pa-pulse 1.4s ease-in-out infinite; }
@keyframes pa-pulse { 50% { opacity: .75; } }
.pa-e path { fill: none; stroke: var(--pa-linea); stroke-width: 2; }
.pa-e.back path { stroke-dasharray: 6 5; }
.pa-e.used path { stroke: var(--pa-primario); stroke-width: 3; }
.pa-e text { font-size: 11px; fill: var(--pa-muted); }
.pa-card { background: var(--pa-carta); border: 1px solid var(--pa-linea); border-left: 5px solid var(--pa-linea); border-radius: 14px; padding: 12px 14px; }
.pa-card.agente { border-left-color: var(--pa-primario); }
.pa-card.umano { border-left-color: var(--pa-giallo); }
.pa-card.ingresso, .pa-card.uscita, .pa-card.fine { border-left-color: var(--pa-menta); }
.pa-card.errore { border-left-color: var(--pa-rosso); }
.pa h3 { font-family: inherit; letter-spacing: normal; text-transform: none; color: inherit; }
.pa-card h3 { margin: 0 0 4px; font-size: 1rem; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pa-chip { font-size: .72rem; font-weight: 600; padding: 2px 8px; border-radius: 99px; background: var(--pa-carta-2); color: var(--pa-muted); }
.pa-note { color: var(--pa-muted); font-size: .88rem; margin: 0 0 6px; }
.pa-card details { margin: 6px 0; font-size: .86rem; }
.pa-card summary { cursor: pointer; color: var(--pa-primario); font-weight: 600; }
.pa-text { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--pa-carta-2); border-radius: 10px; padding: 8px 10px; margin: 6px 0; font-size: .9rem; }
.pa-text.mono { font-family: "Roboto Mono", ui-monospace, Menlo, monospace; font-size: .8rem; }
.pa-reply { white-space: pre-wrap; overflow-wrap: anywhere; margin: 8px 0 0; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--pa-primario) 10%, var(--pa-carta)); }
.pa-card textarea { width: 100%; min-height: 76px; resize: vertical; border: 1px solid var(--pa-linea); border-radius: 10px; padding: 8px 10px; background: var(--pa-carta); margin: 6px 0; }
.pa-card textarea:focus, .pa-set input:focus, .pa-mode select:focus { outline: 2px solid var(--pa-primario); outline-offset: 1px; }
.pa-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
.pa-line { color: var(--pa-muted); font-size: .88rem; padding: 0 6px; }
.pa-wait { display: inline-flex; gap: 4px; margin: 6px 0; }
.pa-wait i { width: 7px; height: 7px; border-radius: 50%; background: var(--pa-muted); animation: pa-dot 1.2s infinite; }
.pa-wait i:nth-child(2) { animation-delay: .15s; } .pa-wait i:nth-child(3) { animation-delay: .3s; }
@keyframes pa-dot { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
.pa-card.done-card .pa-actions, .pa-card.done-card textarea { display: none; }
.pa-answer { margin: 6px 0 0; font-weight: 600; }
.pa-stats { display: flex; gap: 14px; flex-wrap: wrap; font-size: .9rem; margin: 6px 0; }
.pa-stats b { font-size: 1.2rem; display: block; }
@media (prefers-reduced-motion: reduce) { .pa-n.on, .pa-wait i { animation: none; } }
.pa-seg { display: inline-flex; }
.pa-seg .pa-btn { border-radius: 0; }
.pa-seg .pa-btn:first-child { border-radius: 10px 0 0 10px; }
.pa-seg .pa-btn:last-child { border-radius: 0 10px 10px 0; border-left: 0; }
.pa-seg .pa-btn[aria-pressed="true"] { background: var(--pa-primario); border-color: var(--pa-primario); color: var(--pa-primario-ink); }
.pa-back { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.pa:not(.vista-app) .pa-col { display: none; }
.pa.vista-app .pa-body { display: grid; grid-template-columns: minmax(300px, 380px) minmax(240px, 1fr) minmax(320px, 1.25fr); }
.pa.vista-app .pa-back { border-left: 1px solid var(--pa-linea); }
.pa.vista-app .pa-graph { max-height: 32vh; padding: 10px; }
.pa.vista-app .pa-run { padding: 12px; }
.pa-col { min-height: 0; overflow-y: auto; padding: 14px; }
.pa-col-desks { border-left: 1px solid var(--pa-linea); background: var(--pa-carta-2); }
.pa-col-title { margin: 0 0 10px; font-size: .76rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--pa-muted); }
.pa-back-title { margin: 0; padding: 10px 14px 0; background: var(--pa-carta); }
.pa-phone { max-width: 360px; margin: 0 auto; height: min(620px, 72vh); min-height: 420px; display: flex; flex-direction: column; overflow: hidden;
  background: var(--pa-carta); border: 9px solid #1f1d33; border-radius: 32px; box-shadow: 0 12px 30px #0002; }
.pa-phone-top { padding: 12px 16px 10px; background: var(--pa-primario); color: var(--pa-primario-ink); }
.pa-phone-top b { display: block; font-size: .95rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pa-phone-top small { font-size: .72rem; opacity: .9; }
.pa-chat { flex: 1; min-height: 0; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 8px; background: var(--pa-sfondo); }
.pa-msg { max-width: 88%; padding: 8px 11px; border-radius: 14px; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .88rem; }
.pa-msg.me { align-self: flex-end; background: var(--pa-primario); color: var(--pa-primario-ink); border-bottom-right-radius: 4px; }
.pa-msg.ai { align-self: flex-start; background: var(--pa-carta); border: 1px solid var(--pa-linea); border-bottom-left-radius: 4px; }
.pa-msg.sys { align-self: center; max-width: 100%; padding: 2px 6px; color: var(--pa-muted); font-size: .76rem; text-align: center; }
.pa-msg .who { display: block; margin-bottom: 3px; font-size: .66rem; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--pa-primario); }
.pa-compose { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-top: 1px solid var(--pa-linea); background: var(--pa-carta); }
.pa-compose[hidden] { display: none; }
.pa-compose textarea { width: 100%; min-height: 62px; max-height: 160px; resize: vertical; border: 1px solid var(--pa-linea); border-radius: 12px; padding: 7px 9px; background: var(--pa-carta); font-size: .88rem; }
.pa-compose textarea:focus { outline: 2px solid var(--pa-primario); outline-offset: 1px; }
.pa-compose .pa-actions { margin: 0; justify-content: flex-end; }
.pa-status { display: flex; align-items: center; gap: 6px; min-height: 30px; padding: 6px 14px; border-top: 1px solid var(--pa-linea); background: var(--pa-carta-2); color: var(--pa-muted); font-size: .76rem; }
.pa-mock { max-width: 360px; margin: 10px auto 0; padding: 7px 10px; border: 1px dashed var(--pa-linea); border-radius: 10px; color: var(--pa-muted); font-size: .78rem; }
.pa-mock[hidden] { display: none; }
.pa-mock b { color: var(--pa-ink); }
.pa-desk { margin-bottom: 10px; transition: box-shadow .3s; }
.pa-desk.attiva { box-shadow: 0 0 0 3px color-mix(in srgb, var(--pa-giallo) 60%, transparent); }
.pa-vuoto { margin: 4px 0 0; color: var(--pa-muted); font-size: .85rem; }
.pa-badge { padding: 1px 7px; border-radius: 99px; background: var(--pa-rosso); color: #fff; font-size: .7rem; font-weight: 700; }
.pa-storia { margin: 6px 0 0; padding-left: 20px; color: var(--pa-muted); font-size: .8rem; }
.pa-storia[hidden] { display: none; }
.pa-archivio { position: relative; flex: none; max-height: 22vh; overflow-y: auto; padding: 8px 14px; border-bottom: 1px solid var(--pa-linea); background: var(--pa-carta-2); font-size: .84rem; }
.pa-archivio[hidden] { display: none; }
.pa-archivio > summary { cursor: pointer; font-weight: 700; color: var(--pa-ink); }
.pa-archivio > summary small { font-weight: 400; color: var(--pa-muted); }
.pa-archivio ul { list-style: none; margin: 6px 0 2px; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.pa-doc { border: 1px solid var(--pa-linea); border-radius: 10px; background: var(--pa-carta); padding: 4px 9px; transition: box-shadow .3s, border-color .3s; }
.pa-doc summary { cursor: pointer; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.pa-doc .pa-text { font-size: .8rem; }
.pa-doc.letto { border-color: var(--pa-primario); box-shadow: 0 0 0 2px color-mix(in srgb, var(--pa-primario) 35%, transparent); }
.pa-doc .chi { font-size: .7rem; font-weight: 600; padding: 1px 7px; border-radius: 99px; background: color-mix(in srgb, var(--pa-primario) 14%, var(--pa-carta)); color: var(--pa-primario); }
.pa-ruoli { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 10px; margin-top: 6px; }
.pa-ruoli > div { border-radius: 12px; padding: 8px 10px; font-size: .84rem; }
.pa-ruoli .ai { background: color-mix(in srgb, var(--pa-primario) 9%, var(--pa-carta)); }
.pa-ruoli .persone { background: color-mix(in srgb, var(--pa-giallo) 14%, var(--pa-carta)); }
.pa-ruoli h4 { margin: 0 0 4px; font-size: .86rem; }
.pa-ruoli ul { margin: 0; padding-left: 18px; }
.pa-ruoli li { margin: 3px 0; }
.pa-ruoli small { display: block; color: var(--pa-muted); }
.pa-chi { font-size: .7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; text-transform: uppercase; letter-spacing: .04em; }
.pa-chi.ai { background: color-mix(in srgb, var(--pa-primario) 15%, var(--pa-carta)); color: var(--pa-primario); }
.pa-chi.umano { background: color-mix(in srgb, var(--pa-giallo) 30%, var(--pa-carta)); color: var(--pa-ink); }
.pa-fonti { margin: 6px 0 0; padding: 6px 10px; border-radius: 10px; border: 1px dashed var(--pa-primario); font-size: .84rem; }
.pa-fonti.nessuna { border-color: var(--pa-rosso); }
.pa-msg.umano { align-self: flex-start; background: color-mix(in srgb, var(--pa-giallo) 18%, var(--pa-carta)); border: 1px solid color-mix(in srgb, var(--pa-giallo) 60%, var(--pa-linea)); border-bottom-left-radius: 4px; }
.pa-msg.umano .who { color: var(--pa-ink); }
.pa-msg .firma { display: block; margin-top: 5px; font-size: .68rem; color: var(--pa-muted); }
.pa-field-label { margin: 8px 0 0; font-size: .76rem; font-weight: 700; color: var(--pa-muted); }
/* la guida «cosa fare adesso», l'avviso sulla modalità, costi ed etica di ogni passo */
.pa-avviso { padding: 8px 16px; font-size: .86rem; background: color-mix(in srgb, var(--pa-giallo) 20%, var(--pa-carta)); border-bottom: 1px solid var(--pa-linea); }
.pa-avviso.ok { background: color-mix(in srgb, var(--pa-verde) 12%, var(--pa-carta)); }
.pa-avviso[hidden] { display: none; }
.pa-guida { display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: var(--pa-primario); color: var(--pa-primario-ink); font-weight: 600; font-size: .95rem; }
.pa-guida .pa-passo { flex: none; padding: 2px 9px; border-radius: 99px; background: #ffffff2e; font-size: .74rem; }
.pa-guida .testo { flex: 1; }
.pa-guida button { flex: none; border: 1px solid #ffffff80; background: transparent; color: inherit; border-radius: 99px; padding: 3px 12px; cursor: pointer; font-weight: 600; }
.pa-evidenzia { box-shadow: 0 0 0 3px var(--pa-giallo) !important; animation: pa-luce 1.2s ease-in-out 3; }
@keyframes pa-luce { 50% { box-shadow: 0 0 0 7px color-mix(in srgb, var(--pa-giallo) 45%, transparent); } }
.pa-attivita { margin-top: 8px; display: grid; gap: 4px; font-size: .8rem; color: var(--pa-muted); border-top: 1px dashed var(--pa-linea); padding-top: 8px; }
.pa-attivita .pii { color: var(--pa-rosso); font-weight: 600; }
.pa-attivita .ok { color: var(--pa-verde); }
.pa-bilancio { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 8px 0; }
.pa-bilancio > div { background: var(--pa-carta-2); border-radius: 10px; padding: 8px 10px; font-size: .85rem; }
.pa-bilancio h4 { margin: 0 0 4px; font-size: .88rem; }
.pa-bilancio ul { margin: 0; padding-left: 18px; }
@media (max-width: 700px) { .pa-bilancio { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .pa-evidenzia { animation: none; } }
@media (max-width: 1000px) {
  .pa.vista-app .pa-body { display: block; overflow-y: auto; }
  .pa.vista-app .pa-col, .pa.vista-app .pa-scroll { overflow: visible; }
  .pa.vista-app .pa-back { border-left: 0; border-top: 1px solid var(--pa-linea); }
}
`;

// ---------------------------------------------------------------------------
// Costi ed etica di ogni passo: stime semplici, da leggere ad alta voce
// ---------------------------------------------------------------------------

/** Prezzi di listino tipici, in euro per milione di token, per la taglia scelta nel Capitolo 5: una stima, non una fattura. */
export const PREZZI = { piccolo: { in: 0.25, out: 1.25 }, medio: { in: 3, out: 15 }, grande: { in: 15, out: 75 } };
/** Un token è circa quattro caratteri di testo italiano. */
export const stimaToken = (t) => Math.max(1, Math.round(String(t || '').length / 4));
export const stimaCosto = (inTok, outTok, taglia) => { const p = PREZZI[taglia] || PREZZI.medio; return (inTok * p.in + outTok * p.out) / 1e6; };
export const euro = (x) => (x < 0.01 ? `${(x * 100).toFixed(x < 0.0001 ? 3 : 2).replace('.', ',')} cent` : `${x.toFixed(2).replace('.', ',')} €`);

const DATI_PERSONALI = [
  ['email', /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ['telefono', /(?:\+39[\s.]?)?\b(?:3\d{2}|0\d{1,3})[\s./-]?\d{3}[\s.-]?\d{3,4}\b/],
  ['codice fiscale', /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/i],
  ['IBAN', /\bIT\d{2}[A-Z]\d{10}[0-9A-Z]{12}\b/i],
  ['targa', /\b[A-Z]{2}\s?\d{3}\s?[A-Z]{2}\b/],
];
/** I tipi di dato personale riconoscibili in un testo (email, telefono, codice fiscale, IBAN, targa). */
export const datiPersonali = (t) => DATI_PERSONALI.filter(([, re]) => re.test(String(t || ''))).map(([nome]) => nome);

// ---------------------------------------------------------------------------
// Il motore: esegue il grafo (stessa logica del prototipo Python)
// ---------------------------------------------------------------------------

export const MAX_GIRI = 3;
const SCELTA_SISTEMA = 'Scegli la strada giusta in un workflow. Rispondi solo con un numero.';

// ---------------------------------------------------------------------------
// L'archivio del sistema (simulato): i documenti che gli agenti consultano
// ---------------------------------------------------------------------------

const VUOTE = new Set('che chi per con non una uno del dei gli nel nei sul sui dal dai mio mia tuo suo sua sei sto due tre poi già qui ciao alla alle allo anche ancora avere come con cosa dalla dalle dello della delle degli dove essere fare hanno ogni oppure perché però per più quale quando questo questa quello sono stato sulla sulle tutti tutto vorrei voglio grazie buongiorno salve'.split(' '));
const parole = (t) => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !VUOTE.has(w)).map((w) => w.slice(0, 6))); // radice grezza: «magazziniere» ≈ «magazzino»

/**
 * Quali documenti dell'archivio legge un agente per questo caso: quelli che può leggere
 * (le spunte del Capitolo 5) che hanno più parole distintive in comune con ciò che riceve; il nome conta triplo.
 * Al più `max` documenti. Se ne può leggere uno solo, lo legge sempre.
 */
export function cercaDocumenti(D, ag, testo, max = 3) {
  const tutti = (ag?.documenti || []).map((k) => (D.documenti || []).find((d) => d.key === k)).filter(Boolean);
  if (tutti.length <= 1) return tutti;
  const q = parole(testo);
  // contano solo le parole distintive: quelle che stanno in al più metà dei documenti (non «orari», «corso», «2027»…)
  const insiemi = tutti.map((d) => ({ nome: parole(d.nome), testo: parole(d.testo) }));
  const quanti = (w) => insiemi.filter((x) => x.nome.has(w) || x.testo.has(w)).length;
  const distintiva = (w) => q.has(w) && quanti(w) * 2 <= tutti.length;
  const punti = (d, i) => {
    let p = 0;
    for (const w of insiemi[i].nome) if (distintiva(w)) p += 3;
    for (const w of insiemi[i].testo) if (distintiva(w) && !insiemi[i].nome.has(w)) p += 1;
    return p;
  };
  const conPunti = tutti.map((d, i) => ({ d, i, p: punti(d, i) }));
  const meglio = Math.max(...conPunti.map((x) => x.p));
  return conPunti.filter((x) => x.p >= 2 && x.p * 2 >= meglio) // solo quelli pertinenti quanto il migliore, o quasi
    .sort((a, b) => b.p - a.p || a.i - b.i).slice(0, max).sort((a, b) => a.i - b.i).map((x) => x.d);
}

const etichetta = (f, NODI) => f.condizione || `${f.ritorno ? 'torna a ' : 'avanti verso '}${NODI[f.a].nome}`;

/**
 * Esegue il workflow. `io` collega il motore al mondo:
 *   input(nodo) → testo · agente(nodo, agente, messaggio) → testo
 *   umano(nodo, arriva, bozza) → { testo, approvato, nota }  (approva: `testo` è la bozza corretta, se cambiata)
 *   scegli(nodo, etichette, risultato) → indice · modello({ tipo, agente, sistema, messaggio, temperatura }) → testo (o null)
 *   entra(key), ritorno(freccia), uscita(nodo, finale, percorso, perPersona, daChi), frecce(scelte)  (facoltativi, per l'interfaccia)
 *   documenti(nodo, letti, agente)  (facoltativo: l'agente ha consultato l'archivio del sistema)
 *   chiediAllaPersona(nodo, domanda) → risposta  (facoltativo: la domanda di un agente socratico arriva davvero alla persona)
 * `perPersona` è ciò che la persona riceve: l'ultimo testo di un agente che non è socratico né critico
 * (un critico ha una freccia di ritorno), oppure il testo corretto o la decisione di un umano.
 * Restituisce { registro (Markdown), passi, chiamate, percorso, finale, perPersona }.
 */
export async function runWorkflow(D, io) {
  const NODI = Object.fromEntries(D.nodi.map((n) => [n.key, n]));
  const ordine = D.nodi.map((n) => n.key);
  const FRECCE = D.frecce.map((f, i) => ({ ...f, i }));
  const prodotto = {};
  const giri = {};
  const percorso = [];
  const righe = [];
  let passi = 0;
  let chiamate = 0;
  let modelloUsato = null;
  let finale = '';
  let perPersona = '';
  let daChi = { tipo: 'nessuno' }; // chi ha scritto ciò che la persona riceve: un agente (e chi l'ha controllato) o una persona
  const critici = new Set(FRECCE.filter((f) => f.ritorno).map((f) => f.da));
  const annota = (titolo, testo) => righe.push(`### ${titolo}\n\n${String(testo || '').trim() || '(vuoto)'}\n`);
  const entrate = (k) => FRECCE.filter((f) => f.a === k && f.da in prodotto && NODI[f.da].tipo !== 'ingresso')
    .map((f) => `[${NODI[f.da].nome}]\n${prodotto[f.da]}`);
  const messaggioPer = (k) => {
    const parti = entrate(k);
    return `Input del caso:\n${prodotto._input || ''}${parti.length ? `\n\nDai passi precedenti:\n\n${parti.join('\n\n')}` : ''}`;
  };
  const chiama = async (args) => {
    const r = await io.modello?.(args);
    if (r == null) return null;
    chiamate += 1;
    modelloUsato = io.nomeModello?.() || 'modello';
    return String(r).trim();
  };

  async function scegliUscite(k, uscite, risultato, approvato) {
    if (!approvato) {
      const indietro = uscite.filter((f) => f.ritorno && (giri[f.i] || 0) < MAX_GIRI);
      if (!indietro.length) io.nota?.('Nessuna strada senza approvazione: il processo si ferma qui.');
      return indietro.slice(0, 1);
    }
    if (NODI[k].tipo === 'umano') uscite = uscite.filter((f) => !f.ritorno);
    const possibili = uscite.filter((f) => !f.ritorno || (giri[f.i] || 0) < MAX_GIRI);
    if (possibili.length !== uscite.length) io.nota?.(`Limite di ${MAX_GIRI} giri raggiunto: niente più ritorni.`);
    if (possibili.length <= 1) return possibili;
    if (!possibili.some((f) => f.condizione)) return possibili.filter((f) => !f.ritorno); // in parallelo
    const nomi = possibili.map((f) => etichetta(f, NODI));
    if (NODI[k].tipo === 'agente' && io.modello) {
      const domanda = `Ecco il risultato di un passo di un workflow:\n\n${risultato}\n\nQuale di queste condizioni vale? Rispondi SOLO con il numero.\n${nomi.map((x, i) => `${i + 1}. ${x}`).join('\n')}`;
      try {
        const r = await chiama({ tipo: 'scelta', sistema: SCELTA_SISTEMA, messaggio: domanda, temperatura: 0 });
        const num = Number(String(r ?? '').replace(/\D/g, '').slice(0, 2));
        if (num >= 1 && num <= possibili.length) {
          io.nota?.(`Il modello sceglie: ${nomi[num - 1]}`);
          return [possibili[num - 1]];
        }
      } catch (e) {
        io.nota?.(`Il modello non sceglie (${e.message}).`);
      }
    }
    const i = await io.scegli(NODI[k], nomi, risultato);
    return [possibili[Math.max(0, Math.min(possibili.length - 1, i))]];
  }

  const daFare = D.nodi.filter((n) => n.tipo === 'ingresso').map((n) => n.key);
  while (daFare.length && passi < 50) {
    daFare.sort((a, b) => ordine.indexOf(a) - ordine.indexOf(b));
    const k = daFare.shift();
    const n = NODI[k];
    passi += 1;
    percorso.push(n.nome);
    io.entra?.(k);
    let approvato = true;
    if (n.tipo === 'ingresso') {
      const testo = await io.input(n);
      prodotto._input = testo;
      prodotto[k] = testo;
      annota(`Ingresso · ${n.nome}`, testo);
    } else if (n.tipo === 'agente') {
      const ag = n.agente ? D.agenti[n.agente] : null;
      let messaggio = messaggioPer(k);
      const letti = cercaDocumenti(D, ag, messaggio);
      if (ag?.documenti?.length) {
        io.documenti?.(n, letti, ag);
        messaggio += letti.length
          ? `\n\nDocumenti dall'archivio del sistema (rispondi solo con quello che c'è scritto qui; se una cosa non c'è, dillo):\n\n${letti.map((d) => `[${d.nome}]\n${d.testo}`).join('\n\n')}`
          : '\n\nNell\'archivio del sistema non c\'è nessun documento su questo caso: non inventare, dillo e passa la mano a una persona.';
      }
      let risposta = null;
      if (ag && io.modello) {
        try {
          risposta = await chiama({ tipo: 'agente', agente: n.agente, sistema: ag.prompt, messaggio, temperatura: ag.temperatura });
        } catch (e) {
          io.nota?.(`${n.nome}: il modello non risponde (${e.message}). Scrivete voi la risposta.`);
        }
      }
      risposta = risposta ?? await io.agente(n, ag, messaggio);
      io.risposta?.(n, risposta, messaggio);
      prodotto[k] = risposta;
      let dallaPersona = '';
      if (ag?.socratico && io.chiediAllaPersona) {
        const r = String(await io.chiediAllaPersona(n, risposta) ?? '').trim() || '(nessuna risposta)';
        dallaPersona = `\n\n**Risponde la persona**\n\n${r}`;
        prodotto[k] = `${risposta}\n\nRisposta della persona: ${r}`;
      } else if (!ag?.socratico && !critici.has(k)) {
        perPersona = risposta;
        daChi = { tipo: 'ai', nome: n.nome, controlli: [], corretto: '', fonti: letti.map((d) => d.nome) };
      }
      const consulta = ag?.documenti?.length ? `**Consulta l'archivio:** ${letti.length ? letti.map((d) => d.nome).join(', ') : 'nessun documento utile'}\n\n` : '';
      annota(`Agente · ${n.nome}`, `${consulta}**Riceve**\n\n${messaggio}\n\n**Risponde**\n\n${risposta}${dallaPersona}`);
    } else if (n.tipo === 'umano') {
      const arriva = entrate(k).join('\n\n') || prodotto._input || '';
      const livello = n.livello || 'approva';
      const r = await io.umano(n, arriva, perPersona);
      approvato = r.approvato !== false;
      if (livello === 'informato') {
        prodotto[k] = `Informata/o: ${n.nome}`;
        annota(`Umano · ${n.nome} (informato)`, arriva);
      } else if (livello === 'decide') {
        prodotto[k] = `Decisione di ${n.nome}: ${r.testo || '(nessuna)'}`;
        if (r.testo) { perPersona = r.testo; daChi = { tipo: 'umano', nome: n.nome }; }
        annota(`Umano · ${n.nome} (decide)`, `**Arriva**\n\n${arriva}\n\n**Decisione**\n\n${r.testo || ''}`);
      } else {
        const corretto = approvato && r.testo && r.testo.trim() !== perPersona.trim() ? r.testo.trim() : '';
        if (corretto) perPersona = corretto;
        if (approvato && daChi.tipo === 'ai') { if (corretto) daChi.corretto = n.nome; else daChi.controlli.push(n.nome); }
        prodotto[k] = approvato ? `Approvato da ${n.nome}${corretto ? `, con correzioni:\n${corretto}` : ''}` : `Non approvato da ${n.nome}${r.nota ? `: ${r.nota}` : ''}`;
        annota(`Umano · ${n.nome} (approva)`, `**Arriva**\n\n${arriva}\n\n**Esito:** ${approvato ? 'approvato' : `NON approvato${r.nota ? `: ${r.nota}` : ''}`}${corretto ? `\n\n**Testo corretto**\n\n${corretto}` : ''}`);
      }
    } else {
      // uscita: l'ultimo testo di ogni passo, nell'ordine in cui sono stati eseguiti
      const visti = [];
      for (const nome of percorso) {
        const key = ordine.find((x) => NODI[x].nome === nome && ['agente', 'umano'].includes(NODI[x].tipo));
        if (key && key in prodotto && !visti.includes(key)) visti.push(key);
      }
      finale = visti.map((x) => `[${NODI[x].nome}]\n${prodotto[x]}`).join('\n\n') || prodotto._input || '';
      io.uscita?.(n, finale, [...percorso], perPersona, daChi);
      annota(`Uscita · ${n.nome}`, `${finale}\n\nPercorso: ${percorso.join(' -> ')}`);
      continue;
    }
    const scelte = await scegliUscite(k, FRECCE.filter((f) => f.da === k), prodotto[k], approvato);
    io.frecce?.(scelte);
    for (const f of scelte) {
      if (f.ritorno) {
        giri[f.i] = (giri[f.i] || 0) + 1;
        io.ritorno?.(f, NODI[f.a]);
      }
      if (!daFare.includes(f.a)) daFare.push(f.a);
    }
  }
  const ora = io.ora ? io.ora() : new Date();
  const pad = (x) => String(x).padStart(2, '0');
  const testa = [`# Registro di esecuzione · ${D.titolo}`, '',
    `- Data: ${pad(ora.getDate())}/${pad(ora.getMonth() + 1)}/${ora.getFullYear()} ${pad(ora.getHours())}:${pad(ora.getMinutes())}`,
    `- Modalità: ${modelloUsato ? `modello ${modelloUsato}` : 'simulazione'}`,
    `- Passi eseguiti: ${passi}`,
    `- Chiamate al modello: ${chiamate}`, ''];
  return { registro: `${testa.join('\n')}\n${righe.join('\n')}`, passi, chiamate, percorso, finale, perPersona, daChi, modello: modelloUsato };
}

// ---------------------------------------------------------------------------
// L'interfaccia
// ---------------------------------------------------------------------------

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : String(c));
  return n;
}
function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const c of kids) if (c != null) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
const LIVELLI = { informato: 'è informata', approva: 'approva', decide: 'decide' };
/** Cosa deve fare chi esegue la demo quando tocca a una persona nel ciclo (app: true nella vista «App»). */
const GUIDA_UMANO = {
  approva: (n, app) => `Tocca a voi: siete «${n.nome}». Leggete la bozza, correggetela se serve, poi ${app ? '«✓ Approva e invia» o «✗ Rimanda indietro»' : '«✓ Approvo» o «✗ Non approvo»'}.`,
  decide: (n) => `Tocca a voi: siete «${n.nome}». Leggete cosa arriva, scrivete la decisione e premete «Decidi».`,
  informato: (n, app) => `«${n.nome}» viene informata: leggete cosa arriva e premete ${app ? '«Ho letto»' : '«Ho letto, prosegui»'}.`,
};
const W = 180;
const H = 64;

/** Il disegno del grafo, con i nodi che si accendono. */
function graphView(D) {
  const xs = D.nodi.map((n) => n.x ?? 0);
  const ys = D.nodi.map((n) => n.y ?? 0);
  const minX = Math.min(...xs) - 20;
  const minY = Math.min(...ys) - 40;
  const w = Math.max(...xs) + W + 20 - minX;
  const h = Math.max(...ys) + H + 30 - minY;
  const root = svg('svg', { viewBox: `${minX} ${minY} ${w} ${h}`, style: `max-width:min(${Math.round(w)}px, calc((40vh - 30px) * ${(w / h).toFixed(3)}))`, role: 'img', 'aria-label': `Il grafo del workflow ${D.workflow}` });
  root.append(svg('defs', {}, svg('marker', { id: 'pa-freccia', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
    svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#8f8aa8' }))));
  const byKey = Object.fromEntries(D.nodi.map((n) => [n.key, n]));
  const edges = D.frecce.map((f, i) => {
    const a = byKey[f.da];
    const b = byKey[f.a];
    let d;
    let lx;
    let ly;
    if (f.ritorno) {
      const x1 = a.x + W / 2; const y1 = a.y; const x2 = b.x + W / 2; const y2 = b.y;
      const top = Math.min(y1, y2) - 34;
      d = `M${x1},${y1} C${x1},${top} ${x2},${top} ${x2},${y2}`;
      lx = (x1 + x2) / 2; ly = top + 2;
    } else if (Math.abs(a.x - b.x) < 10) {
      const down = b.y > a.y;
      const x = a.x + W / 2;
      d = `M${x},${down ? a.y + H : a.y} L${x},${down ? b.y : b.y + H}`;
      lx = x + 6; ly = (a.y + b.y + H) / 2;
    } else {
      const x1 = a.x + W; const y1 = a.y + H / 2; const x2 = b.x; const y2 = b.y + H / 2;
      const mx = (x1 + x2) / 2;
      d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      lx = mx; ly = (y1 + y2) / 2 - 6;
    }
    const g = svg('g', { class: `pa-e${f.ritorno ? ' back' : ''}`, 'data-i': i },
      svg('path', { d, 'marker-end': 'url(#pa-freccia)' }),
      f.condizione ? svg('text', { x: lx, y: ly, 'text-anchor': 'middle' }, f.condizione.length > 26 ? `${f.condizione.slice(0, 25)}…` : f.condizione) : null);
    root.append(g);
    return g;
  });
  const nodes = {};
  for (const n of D.nodi) {
    const sub = n.tipo === 'umano' ? `persona · ${LIVELLI[n.livello] || 'approva'}` : n.tipo === 'agente' ? (D.agenti[n.agente]?.socratico ? 'agente socratico' : 'agente') : n.tipo;
    const nome = n.nome.length > 22 ? `${n.nome.slice(0, 21)}…` : n.nome;
    const g = svg('g', { class: `pa-n ${n.tipo}` },
      svg('rect', { x: n.x, y: n.y, width: W, height: H, rx: n.tipo === 'umano' ? 22 : 12 }),
      svg('text', { x: n.x + W / 2, y: n.y + 28, 'text-anchor': 'middle' }, nome),
      svg('text', { class: 'sub', x: n.x + W / 2, y: n.y + 46, 'text-anchor': 'middle' }, sub),
      svg('title', {}, n.nome));
    root.append(g);
    nodes[n.key] = g;
  }
  let current = null;
  return {
    el: root,
    on(key) {
      current?.classList.replace('on', 'done');
      current = nodes[key];
      current?.classList.add('on');
      current?.classList.remove('done');
      current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    },
    used(f) { edges[f.i]?.classList.add('used'); },
    end() { current?.classList.replace('on', 'done'); current = null; },
  };
}

/**
 * Monta l'app in `root`.
 * @param D     i dati del prototipo (protoData)
 * @param opts.modelli    [{ id, nome }] modalità disponibili oltre alla simulazione
 * @param opts.chiama     async (idModello, { tipo, agente, sistema, messaggio, temperatura }) → testo
 * @param opts.autonomo   true nel file .html: mostra le impostazioni per Ollama e Claude
 * @param opts.alRegistro facoltativo: (registro, modalità) → void («Inserisci nel Capitolo 8»)
 * @param opts.caso       facoltativo: il testo con cui si apre l'ingresso (es. il caso della demo del pitch)
 * @param opts.vista      'app' (predefinita: lo schermo della persona, le scrivanie degli umani, il grafo dietro le quinte)
 *                        oppure 'quinte' (solo il grafo e i passi, come nel Capitolo 8)
 * D.scena (persona, frase, problema) e D.casi ([{ etichetta, testo }]) sono facoltativi: mostrano lo scenario e i casi pronti
 */
export function mountProtoApp(root, D, opts = {}) {
  if (!document.getElementById('pa-stile')) document.head.append(el('style', { id: 'pa-stile' }, STILE));
  const autonomo = Boolean(opts.autonomo);
  const impostazioni = { ollamaUrl: 'http://localhost:11434/v1', ollamaModello: 'qwen2.5:7b', chiave: '', claudeModello: 'claude-opus-5-5',
    openaiChiave: '', openaiModello: 'gpt-5-mini', ...(opts.impostazioni || {}) };
  const modelli = autonomo
    ? [{ id: 'claude', nome: 'Claude (con chiave API)' }, { id: 'openai', nome: 'OpenAI GPT (con chiave API)' }, { id: 'ollama', nome: 'Ollama (modello open sul computer)' }]
    : (opts.modelli || []);
  let modo = opts.modo && modelli.some((m) => m.id === opts.modo) ? opts.modo : 'simulazione';
  let corsa = 0;
  let vista = opts.vista === 'quinte' ? 'quinte' : 'app';

  const select = el('select', { 'aria-label': 'Chi scrive le risposte degli agenti', onchange: () => { modo = select.value; aggiornaSet(); } },
    el('option', { value: 'simulazione' }, 'Simulazione: le risposte degli agenti le scrivete voi'),
    modelli.map((m) => el('option', { value: m.id }, m.nome)));
  select.value = modo;

  const input = (key, attrs) => el('input', { ...attrs, value: impostazioni[key], oninput: (e) => { impostazioni[key] = e.target.value; aggiornaSet(); } });
  const setOllama = el('div', { class: 'pa-set', hidden: true },
    el('label', {}, 'Indirizzo', input('ollamaUrl', { 'aria-label': 'Indirizzo di Ollama' })),
    el('label', {}, 'Modello', input('ollamaModello', { 'aria-label': 'Modello di Ollama', style: 'min-width:140px' })),
    el('small', {}, 'Ollama deve accettare le richieste da questo file: avviatelo con ', el('code', {}, 'OLLAMA_ORIGINS=* ollama serve'),
      ' (su Mac, se usate l\'app: ', el('code', {}, 'launchctl setenv OLLAMA_ORIGINS "*"'), ' e riaprite Ollama).'));
  const setClaude = el('div', { class: 'pa-set', hidden: true },
    el('label', {}, 'Chiave API', input('chiave', { type: 'password', autocomplete: 'off', placeholder: 'sk-ant-…', 'aria-label': 'Chiave API di Anthropic' })),
    el('label', {}, 'Modello', input('claudeModello', { 'aria-label': 'Modello Claude', style: 'min-width:150px' })),
    el('small', {}, 'La chiave resta in questa pagina: non viene salvata né inviata ad altri che ad Anthropic. Chiudendo la pagina sparisce.'));
  const setOpenai = el('div', { class: 'pa-set', hidden: true },
    el('label', {}, 'Chiave API', input('openaiChiave', { type: 'password', autocomplete: 'off', placeholder: 'sk-…', 'aria-label': 'Chiave API di OpenAI' })),
    el('label', {}, 'Modello', input('openaiModello', { 'aria-label': 'Modello OpenAI', style: 'min-width:150px' })),
    el('small', {}, 'La chiave resta in questa pagina: non viene salvata né inviata ad altri che a OpenAI. Chiudendo la pagina sparisce.'));
  // L'avviso sulla modalità: chi fa il lavoro degli agenti, e come farlo fare davvero a un modello
  const avviso = el('div', { class: 'pa-avviso', role: 'note' });
  function aggiornaSet() {
    setOllama.hidden = !(autonomo && modo === 'ollama');
    setClaude.hidden = !(autonomo && modo === 'claude');
    setOpenai.hidden = !(autonomo && modo === 'openai');
    const senzaChiave = autonomo && ((modo === 'claude' && !impostazioni.chiave.trim()) || (modo === 'openai' && !impostazioni.openaiChiave.trim()));
    if (senzaChiave) {
      avviso.className = 'pa-avviso';
      avviso.replaceChildren(el('span', {}, '🔑 Incollate qui sopra la ', el('b', {}, 'chiave API'), ': senza, gli agenti non possono rispondere e le loro risposte dovrete scriverle voi.'));
    } else if (modo !== 'simulazione') {
      avviso.className = 'pa-avviso ok';
      avviso.replaceChildren('✓ Gli agenti lavorano davvero: ogni loro passo è una chiamata a ', el('b', {}, nomeModello()),
        '. Sotto ogni passo trovate quanto costa (una stima) e cosa riceve, per l\'etica.');
    } else if (autonomo) {
      avviso.className = 'pa-avviso';
      avviso.replaceChildren('⚠️ ', el('b', {}, 'Simulazione:'), ' gli agenti non rispondono da soli, le loro risposte le scrivete voi. ',
        'Per automatizzare le loro fasi scegliete in alto ', el('b', {}, 'Claude'), ' o ', el('b', {}, 'OpenAI'), ' e incollate la chiave API (resta solo in questa pagina), oppure ', el('b', {}, 'Ollama'), ' sul computer.');
    } else {
      avviso.className = 'pa-avviso';
      avviso.replaceChildren(el('span', {}, '⚠️ ', el('b', {}, 'Simulazione:'), ' gli agenti non rispondono da soli, le loro risposte le scrivete voi. ',
        modelli.length ? ['Per farli lavorare davvero scegliete in alto ', el('b', {}, modelli[0].nome), '.']
          : ['Nessun modello è collegato: il docente può impostare la chiave del corso in ', el('b', {}, 'Esporta → Modello AI'), ', oppure inserite la vostra in ', el('b', {}, 'Esporta → La vostra chiave API'), '.']));
    }
  }

  const graphBox = el('section', { class: 'pa-graph', 'aria-label': 'Grafo del workflow' });
  // L'archivio del sistema (simulato): i documenti «nel back» dove gli agenti cercano le risposte
  const archivio = el('details', { class: 'pa-archivio', open: true, hidden: !(D.documenti || []).length, 'aria-label': 'Archivio del sistema' });
  const lettoriDi = (key) => Object.values(D.agenti || {}).filter((a) => (a.documenti || []).includes(key)).map((a) => a.nome);
  const run = el('section', { class: 'pa-run', 'aria-live': 'polite' });
  const phoneCol = el('section', { class: 'pa-col pa-col-phone', 'aria-label': 'Lo schermo della persona' });
  const deskCol = el('section', { class: 'pa-col pa-col-desks', 'aria-label': 'Le scrivanie delle persone nel ciclo' });
  const vistaBtn = (id, label, title) => el('button', { class: 'pa-btn', type: 'button', 'data-v': id, title, 'aria-pressed': String(vista === id),
    onclick: () => { if (vista !== id) { vista = id; aggiornaVista(); avvia(); } } }, label);
  const vistaBox = el('div', { class: 'pa-seg', role: 'group', 'aria-label': 'Vista' },
    vistaBtn('app', '📱 App', "Come la vede chi la usa, con le scrivanie delle persone nel ciclo"),
    vistaBtn('quinte', '🔍 Dietro le quinte', 'Solo il grafo e i passi degli agenti'));
  // «Cosa fare adesso»: una riga sempre visibile che dice a chi esegue la demo cosa deve fare per andare avanti
  const guidaBar = el('div', { class: 'pa-guida', role: 'status', 'aria-live': 'polite' });
  let evidenziato = null;
  let passo = 0;
  function guida(testo, bersaglio) {
    evidenziato?.classList.remove('pa-evidenzia');
    evidenziato = bersaglio || null;
    const mostra = () => { if (!bersaglio) return; bersaglio.classList.remove('pa-evidenzia'); void bersaglio.offsetWidth; bersaglio.classList.add('pa-evidenzia'); bersaglio.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    guidaBar.replaceChildren(...[passo ? el('span', { class: 'pa-passo' }, `Passo ${passo}`) : null, el('span', { class: 'testo' }, '👉 ', testo),
      bersaglio ? el('button', { type: 'button', onclick: mostra }, 'Mostrami dove') : null].filter(Boolean));
    if (bersaglio) requestAnimationFrame(mostra);
  }
  const pa = el('div', { class: 'pa' },
    el('header', { class: 'pa-head' },
      el('div', { class: 'pa-logo', 'aria-hidden': 'true' }, '▶'),
      el('div', { class: 'pa-title' }, el('b', {}, `Prototipo · ${D.titoloParte || D.titolo}`), el('small', {}, `${D.taskForce} · workflow «${D.workflow}»`)),
      el('div', { class: 'pa-mode' }, vistaBox, select,
        el('button', { class: 'pa-btn', type: 'button', onclick: () => avvia() }, '↺ Ricomincia'),
        opts.chiudi ? el('button', { class: 'pa-btn', type: 'button', 'aria-label': 'Chiudi', onclick: opts.chiudi }, '✕') : null)),
    setOllama, setClaude, setOpenai, avviso, guidaBar,
    el('div', { class: 'pa-body' }, phoneCol, deskCol,
      el('div', { class: 'pa-back' }, el('p', { class: 'pa-col-title pa-col pa-back-title' }, '⚙️ Dietro le quinte'), graphBox, archivio, el('div', { class: 'pa-scroll' }, run))));
  root.replaceChildren(pa);
  aggiornaSet();
  function aggiornaVista() {
    pa.classList.toggle('vista-app', vista === 'app');
    for (const b of vistaBox.children) b.setAttribute('aria-pressed', String(b.dataset.v === vista));
  }
  aggiornaVista();

  const scrolla = (n) => requestAnimationFrame(() => n.scrollIntoView({ block: 'end', behavior: 'smooth' }));
  const add = (n) => { run.append(n); scrolla(n); return n; };
  const textBox = (t, mono = false) => el('div', { class: `pa-text${mono ? ' mono' : ''}` }, t || '(vuoto)');
  const fatto = (card, testo) => { card.classList.add('done-card'); if (testo) card.append(el('p', { class: 'pa-answer' }, testo)); };

  /** Una scheda che aspetta i pulsanti: restituisce una Promise. */
  function attendi(build) {
    return new Promise((resolve) => {
      const card = build((v, riassunto) => { fatto(card, riassunto); resolve(v); });
      add(card);
      card.querySelector('textarea, button')?.focus({ preventScroll: true });
    });
  }

  async function chiamaModello(args) {
    if (modo === 'simulazione') return null;
    if (!autonomo) return opts.chiama(modo, args);
    if (modo === 'ollama') {
      const r = await fetch(`${impostazioni.ollamaUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: impostazioni.ollamaModello, temperature: args.temperatura ?? 0.2,
          messages: [{ role: 'system', content: args.sistema }, { role: 'user', content: args.messaggio }] }),
      }).catch(() => { throw new Error('Ollama non risponde: è avviato con OLLAMA_ORIGINS=*?'); });
      if (!r.ok) throw new Error(`Ollama ha risposto ${r.status}`);
      const j = await r.json();
      return String(j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    }
    if (modo === 'openai') {
      if (!impostazioni.openaiChiave.trim()) throw new Error('manca la chiave API di OpenAI');
      const model = impostazioni.openaiModello.trim() || 'gpt-5-mini';
      const ragiona = /^(gpt-5|o\d)/i.test(model); // i modelli che ragionano non accettano temperature
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${impostazioni.openaiChiave.trim()}` },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: args.sistema }, { role: 'user', content: args.messaggio }],
          ...(ragiona ? { max_completion_tokens: 4000, reasoning_effort: 'low' } : { max_tokens: 1500, temperature: args.temperatura ?? 0.2 }) }),
      }).catch(() => { throw new Error('OpenAI non risponde: controllate la connessione'); });
      if (r.status === 401) throw new Error('la chiave API di OpenAI non è valida');
      if (!r.ok) throw new Error(`OpenAI ha risposto ${r.status}`);
      const j = await r.json();
      return String(j.choices?.[0]?.message?.content || '').trim();
    }
    if (!impostazioni.chiave.trim()) throw new Error('manca la chiave API di Anthropic');
    const { default: Anthropic } = await import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.6.0/+esm');
    const client = new Anthropic({ apiKey: impostazioni.chiave.trim(), dangerouslyAllowBrowser: true });
    const risposta = await client.messages.create({
      model: impostazioni.claudeModello || 'claude-opus-5-5',
      max_tokens: 8000,
      output_config: { effort: 'low' },
      system: args.sistema,
      messages: [{ role: 'user', content: args.messaggio }],
    });
    return risposta.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  }
  function nomeModello() {
    if (!autonomo) return modelli.find((m) => m.id === modo)?.modello || modo;
    if (modo === 'ollama') return `${impostazioni.ollamaModello} (Ollama)`;
    return modo === 'openai' ? impostazioni.openaiModello : impostazioni.claudeModello;
  }

  /** La vista «App»: lo schermo della persona (a sinistra) e le scrivanie degli umani nel ciclo (al centro). */
  function vistaApp(vivo) {
    const A = D.app || {};
    const chi = A.persona || (D.scena?.persona || '').split(',')[0] || 'la persona';
    const chat = el('div', { class: 'pa-chat', 'aria-live': 'polite', 'aria-label': 'La conversazione' });
    const compose = el('div', { class: 'pa-compose', hidden: true });
    const status = el('div', { class: 'pa-status' }, 'Pronta');
    const mock = el('p', { class: 'pa-mock' });
    const FASI = { prima: 'Prima', durante: 'Durante', dopo: 'Dopo' };
    const fase = (k) => {
      mock.hidden = !A[k];
      mock.replaceChildren(el('b', {}, `📝 Dal vostro mockup · ${FASI[k]}: `), A[k] || '');
    };
    phoneCol.replaceChildren(el('p', { class: 'pa-col-title' }, `📱 Cosa vede ${chi}`),
      el('div', { class: 'pa-phone' },
        el('div', { class: 'pa-phone-top', title: A.ai || '' }, el('b', {}, D.titoloParte), el('small', {}, '🤖 Ti risponde un assistente AI')),
        chat, compose, status),
      mock);
    fase('prima');
    const msg = (tipo, testo, who) => {
      const m = el('div', { class: `pa-msg ${tipo}` }, who ? el('span', { class: 'who' }, who) : null, testo || '(vuoto)');
      chat.append(m);
      requestAnimationFrame(() => { chat.scrollTop = chat.scrollHeight; });
      return m;
    };
    /** Il riquadro per scrivere: si risolve con il testo ('' con il pulsante secondario). */
    const componi = ({ placeholder, valore = '', casi = [], primario, secondario }) => (!vivo() ? new Promise(() => {}) : new Promise((resolve) => {
      const ta = el('textarea', { placeholder, 'aria-label': placeholder });
      ta.value = valore;
      const fine = (v) => { compose.hidden = true; compose.replaceChildren(); resolve(v); };
      const go = () => { if (ta.value.trim()) fine(ta.value.trim()); else ta.focus(); };
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go(); });
      compose.replaceChildren(...[
        casi.length ? el('div', { class: 'pa-casi', role: 'group', 'aria-label': 'Casi pronti' },
          casi.map((c) => el('button', { class: 'pa-caso', type: 'button', title: c.testo, onclick: () => { ta.value = c.testo; ta.focus(); } }, c.etichetta))) : null,
        ta,
        el('div', { class: 'pa-actions' },
          secondario ? el('button', { class: 'pa-btn', type: 'button', onclick: () => fine('') }, secondario) : null,
          el('button', { class: 'pa-btn primary', type: 'button', onclick: go }, primario))].filter(Boolean));
      compose.hidden = false;
      ta.focus({ preventScroll: true });
    }));

    const desks = {};
    const umani = D.nodi.filter((n) => n.tipo === 'umano');
    deskCol.replaceChildren(el('p', { class: 'pa-col-title' }, '🗂️ Le scrivanie delle persone nel ciclo'),
      ...(umani.length ? umani : []).map((n) => {
        const body = el('div', {}, el('p', { class: 'pa-vuoto' }, 'Niente da fare per ora.'));
        const storia = el('ol', { class: 'pa-storia', hidden: true });
        const box = el('div', { class: 'pa-card umano pa-desk' },
          el('h3', {}, `🧑 ${n.nome}`, el('span', { class: 'pa-chi umano' }, 'persona'), el('span', { class: 'pa-chip' }, LIVELLI[n.livello || 'approva'] || n.livello)),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null, body, storia);
        desks[n.key] = { box, body, storia };
        return box;
      }), umani.length ? '' : el('p', { class: 'pa-note' }, 'In questo workflow nessuna persona interviene: tutto lo fanno gli agenti.'));

    /** Il lavoro che arriva sulla scrivania di un umano: si risolve con { approvato, testo, nota }. */
    const lavora = (n, arriva, bozza) => (!vivo() ? new Promise(() => {}) : new Promise((resolve) => {
      const d = desks[n.key];
      const badge = el('span', { class: 'pa-badge' }, '1 nuova');
      d.box.classList.add('attiva');
      d.box.querySelector('h3').append(badge);
      const finisci = (v, riassunto) => {
        d.box.classList.remove('attiva');
        badge.remove();
        d.body.replaceChildren(el('p', { class: 'pa-vuoto' }, 'Niente da fare per ora.'));
        d.storia.hidden = false;
        d.storia.append(el('li', {}, riassunto));
        add(el('p', { class: 'pa-line' }, `🧑 ${n.nome} (persona): ${riassunto}`));
        resolve(v);
      };
      const livello = n.livello || 'approva';
      guida(GUIDA_UMANO[livello]?.(n, true) || GUIDA_UMANO.approva(n, true), d.box);
      const arrivo = el('details', { open: livello !== 'approva' || !bozza }, el('summary', {}, 'Cosa arriva'), textBox(arriva));
      let parti;
      if (livello === 'informato') {
        parti = [arrivo, el('div', { class: 'pa-actions' },
          el('button', { class: 'pa-btn primary', type: 'button', onclick: () => finisci({ approvato: true }, '✓ Letto') }, 'Ho letto'))];
      } else if (livello === 'decide') {
        const ta = el('textarea', { placeholder: `Cosa decide ${n.nome}?`, 'aria-label': `Decisione di ${n.nome}` });
        parti = [arrivo, ta, el('div', { class: 'pa-actions' },
          el('button', { class: 'pa-btn primary', type: 'button', onclick: () => finisci({ approvato: true, testo: ta.value.trim() }, `Decisione: ${ta.value.trim() || '(nessuna)'}`) }, 'Decidi'))];
      } else {
        const testo = bozza ? el('textarea', { 'aria-label': `Cosa riceve ${chi}`, style: 'min-height:110px' }) : null;
        if (testo) testo.value = bozza;
        const nota = el('textarea', { placeholder: 'Se rimandate indietro: cosa non va?', 'aria-label': 'Cosa non va', style: 'min-height:48px' });
        parti = [arrivo,
          testo ? [el('p', { class: 'pa-field-label' }, `Cosa riceve ${chi} · potete correggerlo`), testo] : null,
          nota,
          el('div', { class: 'pa-actions' },
            el('button', { class: 'pa-btn ok', type: 'button', onclick: () => {
              const t = testo ? testo.value.trim() : '';
              finisci({ approvato: true, testo: t }, t && t !== bozza.trim() ? '✓ Approvato, con correzioni' : '✓ Approvato');
            } }, '✓ Approva e invia'),
            el('button', { class: 'pa-btn no', type: 'button', onclick: () => finisci({ approvato: false, nota: nota.value.trim() }, `✗ Rimandato indietro${nota.value.trim() ? `: ${nota.value.trim()}` : ''}`) }, '✗ Rimanda indietro'))];
      }
      d.body.replaceChildren(el('p', { class: 'pa-note' }, '⚖️ Punto di controllo umano: qui decide una persona, non il modello.'), ...parti.flat().filter(Boolean));
      d.box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      d.box.querySelector('textarea, .pa-btn')?.focus({ preventScroll: true });
    }));
    return { chi, msg, componi, fase, lavora, compose, stato: (t) => status.replaceChildren(t) };
  }

  /** «Chi fa cosa»: il lavoro dell'AI e quello delle persone, prima di cominciare. */
  function ruoli() {
    const usati = [...new Set(D.nodi.filter((n) => n.tipo === 'agente' && n.agente).map((n) => n.agente))].map((k) => D.agenti[k]).filter(Boolean);
    const umani = D.nodi.filter((n) => n.tipo === 'umano');
    const nomeDoc = (k) => D.documenti?.find((d) => d.key === k)?.nome;
    return el('div', { class: 'pa-card pa-chi-fa' },
      el('h3', {}, '👥 Chi fa cosa in questo workflow'),
      el('div', { class: 'pa-ruoli' },
        el('div', { class: 'ai' }, el('h4', {}, '🤖 Il lavoro dell\'AI'),
          usati.length ? el('ul', {}, usati.map((a) => el('li', {}, el('b', {}, a.nome), a.socratico ? ' (socratico: fa domande, non dà risposte)' : '',
            a.ruolo ? el('small', {}, a.ruolo) : null,
            (a.documenti || []).length ? el('small', {}, `📄 Legge: ${a.documenti.map(nomeDoc).filter(Boolean).join(', ')}`) : el('small', {}, '📄 Non legge nessun documento: lavora solo con ciò che riceve'),
            a.regole ? el('small', {}, `⛔ ${a.regole}`) : null)))
            : el('p', { class: 'pa-note' }, 'Nessun agente.'),
          el('small', { style: 'margin-top:6px' }, 'Prepara, cerca e scrive bozze. Non decide e non firma: quando non sa, passa la mano.')),
        el('div', { class: 'persone' }, el('h4', {}, '🧑 Il lavoro delle persone'),
          umani.length ? el('ul', {}, umani.map((n) => el('li', {}, el('b', {}, n.nome), ` ${LIVELLI[n.livello || 'approva'] || n.livello}`,
            el('small', {}, n.nota || { approva: 'Controlla la bozza dell\'AI, la corregge e decide se mandarla.', decide: 'Decide al posto dell\'AI: la scelta è sua.', informato: 'Viene informata/o: non blocca, ma sa cosa succede.' }[n.livello || 'approva']))))
            : el('p', { class: 'pa-note' }, 'Nessuna persona nel ciclo: chi risponde se l\'AI sbaglia?'),
          el('small', { style: 'margin-top:6px' }, 'Le persone decidono, si prendono la responsabilità e parlano con chi ha casi difficili. In questa demo le fate voi.'))),
      (D.documenti || []).length ? el('p', { class: 'pa-note', style: 'margin:8px 0 0' }, `🗄️ L'archivio del sistema ha ${D.documenti.length} documenti (lo vedete qui sopra, simulato): gli agenti rispondono con quello che c'è scritto lì, non con quello che "sanno".`) : null);
  }

  async function avvia() {
    corsa += 1;
    const questa = corsa;
    const vivo = () => questa === corsa; // «Ricomincia» abbandona la corsa precedente
    const g = graphView(D);
    graphBox.replaceChildren(g.el);
    run.replaceChildren();
    if (D.scena && (D.scena.frase || D.scena.problema)) {
      run.append(el('div', { class: 'pa-card pa-scena' },
        el('h3', {}, '🎬 La scena', D.scena.persona ? el('span', { class: 'pa-chip' }, D.scena.persona) : null),
        D.scena.frase ? el('blockquote', {}, D.scena.frase) : null,
        D.scena.problema ? el('p', {}, el('b', {}, 'Il problema: '), D.scena.problema) : null,
        D.scena.obiettivo ? el('p', {}, el('b', {}, 'Cosa vogliamo: '), D.scena.obiettivo) : null));
    }
    const docEl = {};
    archivio.replaceChildren(el('summary', {}, '🗄️ Archivio del sistema ', el('small', {}, `· simulato · ${(D.documenti || []).length} documenti: è qui che gli agenti cercano le risposte`)),
      el('ul', {}, (D.documenti || []).map((d) => {
        const chi = el('span', { class: 'chi', hidden: true });
        const box = el('li', { class: 'pa-doc' }, el('details', {}, el('summary', {}, `${lettoriDi(d.key).length ? '📄' : '🔒'} ${d.nome}`, chi),
          el('p', { class: 'pa-note', style: 'margin:4px 0 0' }, lettoriDi(d.key).length ? `🤖 Lo può leggere: ${lettoriDi(d.key).join(', ')}` : '🧑 Nessun agente lo legge: lo usano solo le persone'), textBox(d.testo)));
        docEl[d.key] = { box, chi, da: [] };
        return box;
      })));
    run.append(ruoli());
    const mai = new Promise(() => {});
    let simCard = null;
    let fontiDi = null; // i documenti consultati dall'agente al lavoro
    passo = 0;
    const conto = { chiamate: 0, inTok: 0, outTok: 0, euro: 0 };
    const etica = { pii: [], umani: 0, ritorni: 0 };
    const misure = {}; // l'ultima chiamata vera di ogni agente: token e costo
    /** Costo ed etica di un'attività di un agente, sotto la sua risposta. */
    const attivita = (n, ag, messaggio, testo, misura) => {
      const taglia = ag?.taglia || 'medio';
      const m = misura || { inTok: stimaToken(`${ag?.prompt || ''}${messaggio}`), outTok: stimaToken(testo) };
      const c = misura ? misura.c : stimaCosto(m.inTok, m.outTok, taglia);
      const pii = datiPersonali(messaggio);
      if (pii.length) etica.pii.push(`${n.nome} (${pii.join(', ')})`);
      const num = (x) => x.toLocaleString('it-IT');
      return el('div', { class: 'pa-attivita' },
        el('div', {}, `💶 ${misura ? 'Costo' : 'Se lo facesse un modello'}: ~${num(m.inTok)} token in, ~${num(m.outTok)} out · taglia ${taglia} · ≈ ${euro(c)}`),
        pii.length ? el('div', { class: 'pii' }, `⚠️ Ha ricevuto dati personali (${pii.join(', ')}): servono davvero a questo agente?`)
          : el('div', { class: 'ok' }, '✓ Nessun dato personale riconoscibile in ciò che riceve'),
        ag?.regole ? el('div', {}, `⚖️ Regole e limiti: ${ag.regole}`) : null,
        ag?.passaMano ? el('div', {}, `🧑 Passa la mano a una persona: ${ag.passaMano}`) : null);
    };
    /** Le fonti di una risposta: i documenti dell'archivio che l'agente ha letto. */
    const fonti = (ag) => {
      if (!ag?.documenti?.length) return null;
      const f = fontiDi || [];
      fontiDi = null;
      return f.length
        ? el('div', { class: 'pa-fonti' }, el('b', {}, '📄 Ha consultato: '), f.map((d) => d.nome).join(', '), el('span', { class: 'pa-note' }, ' · li trovate in «Cosa riceve» e nell\'archivio'))
        : el('div', { class: 'pa-fonti nessuna' }, '📄 Nessun documento dell\'archivio parla di questo caso: se l\'agente risponde lo stesso, sta inventando?');
    };
    const conGuida = (testo, card) => { guida(testo, card); return card; };
    const avvisaDati = (testo) => {
      const pii = datiPersonali(testo);
      if (pii.length) add(el('p', { class: 'pa-line' }, `⚠️ Il caso contiene dati personali (${pii.join(', ')}): arriveranno agli agenti che lo leggono. Nel vostro sistema, chi li toglie?`));
    };
    const app = vista === 'app' ? vistaApp(vivo) : null;
    let risposto = false;
    const STATO = { ingresso: () => 'Pronta', agente: (n) => `⚙️ ${n.nome} sta lavorando…`, umano: (n) => `⏳ Ora tocca a: ${n.nome}`, uscita: () => '✓ Fatto' };
    const io = {
      entra: (k) => {
        if (!vivo()) return;
        g.on(k);
        const n = D.nodi.find((x) => x.key === k);
        passo += 1;
        app?.stato(STATO[n.tipo]?.(n) || '');
        if (n.tipo === 'agente' && modo !== 'simulazione') guida(`⚙️ «${n.nome}» sta lavorando con ${nomeModello()}: aspettate qualche secondo, non serve fare nulla.`);
      },
      frecce: (fs) => vivo() && fs.forEach((f) => g.used(f)),
      documenti: (n, letti) => {
        if (!vivo()) return;
        fontiDi = letti;
        for (const v of Object.values(docEl)) v.box.classList.remove('letto');
        for (const d of letti) {
          const v = docEl[d.key];
          if (!v) continue;
          if (!v.da.includes(n.nome)) v.da.push(n.nome);
          v.chi.hidden = false;
          v.chi.textContent = `letto da ${v.da.join(', ')}`;
          v.box.classList.add('letto');
        }
        archivio.open = true;
        const primo = letti.length ? docEl[letti[0].key]?.box : null;
        if (primo) requestAnimationFrame(() => { archivio.scrollTop = primo.offsetTop - 34; });
        add(el('p', { class: 'pa-line' }, letti.length ? `🗄️ ${n.nome} cerca nell'archivio e trova: ${letti.map((d) => d.nome).join(', ')}` : `🗄️ ${n.nome} cerca nell'archivio ma non trova niente su questo caso`));
      },
      nota: (t) => vivo() && add(el('p', { class: 'pa-line' }, t)),
      ritorno: (f, nodo) => { if (!vivo()) return; etica.ritorni += 1; add(el('p', { class: 'pa-line' }, `↺ Si torna a ${nodo.nome}`)); },
      nomeModello,
      get modello() {
        if (modo === 'simulazione') return null;
        return async (args) => {
          if (!vivo()) return mai;
          const chi = args.tipo === 'agente' ? `🤖 ${D.agenti[args.agente]?.nome || 'Agente'} sta pensando` : 'Il modello sceglie la strada';
          const attesa = add(el('div', { class: 'pa-line' }, `${chi} `, el('span', { class: 'pa-wait', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'))));
          try {
            const r = await chiamaModello(args);
            if (r != null) {
              const taglia = args.agente ? D.agenti[args.agente]?.taglia : 'piccolo';
              const inTok = stimaToken(`${args.sistema || ''}${args.messaggio || ''}`);
              const outTok = stimaToken(r);
              const c = stimaCosto(inTok, outTok, taglia);
              Object.assign(conto, { chiamate: conto.chiamate + 1, inTok: conto.inTok + inTok, outTok: conto.outTok + outTok, euro: conto.euro + c });
              if (args.tipo === 'agente') misure[args.agente] = { inTok, outTok, c };
            }
            return r;
          } finally { attesa.remove(); }
        };
      },
      input: (n) => (!vivo() ? mai : app ? (guida(`Scegliete un caso pronto (o scrivete la richiesta di ${app.chi}) e premete «Invia»: è da qui che parte tutto.`, app.compose), app.componi({
        placeholder: n.nome, valore: opts.caso || '', casi: (D.casi || []).filter((c) => c && c.testo), primario: 'Invia',
      })).then((testo) => {
        avvisaDati(testo);
        app.msg('me', testo);
        app.fase('durante');
        add(el('div', { class: 'pa-card ingresso done-card' }, el('h3', {}, `▶ ${n.nome}`), textBox(testo)));
        return testo;
      }) : attendi((done) => {
        const ta = el('textarea', { placeholder: 'Scrivete il caso, come arriverebbe davvero: per esempio la richiesta di una persona', 'aria-label': `Input: ${n.nome}` });
        if (opts.caso) ta.value = opts.caso;
        const go = () => { if (ta.value.trim()) { avvisaDati(ta.value); done(ta.value.trim(), ta.value.trim()); } else ta.focus(); };
        ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go(); });
        const casi = (D.casi || []).filter((c) => c && c.testo);
        return conGuida('Scegliete un caso pronto (o scrivetene uno) e premete «Avvia il workflow»: è da qui che parte tutto.', el('div', { class: 'pa-card ingresso' }, el('h3', {}, `▶ ${n.nome}`), el('p', { class: 'pa-note' }, 'Da dove parte il caso.'),
          casi.length ? el('div', { class: 'pa-casi', role: 'group', 'aria-label': 'Casi pronti' },
            casi.map((c) => el('button', { class: 'pa-caso', type: 'button', title: c.testo, onclick: () => { ta.value = c.testo; ta.focus(); } }, c.etichetta))) : null,
          ta,
          el('div', { class: 'pa-actions' }, el('button', { class: 'pa-btn primary', type: 'button', onclick: go }, 'Avvia il workflow'))));
      })),
      agente: (n, ag, messaggio) => (!vivo() ? mai : attendi((done) => {
        const card = el('div', { class: 'pa-card agente' });
        simCard = card;
        const ta = el('textarea', { placeholder: `Cosa risponderebbe ${n.nome}? Seguite il suo prompt.`, 'aria-label': `Risposta di ${n.nome}` });
        const go = () => { if (ta.value.trim()) done(ta.value.trim()); else ta.focus(); };
        card.append(
          el('h3', {}, `🤖 ${n.nome}`, el('span', { class: 'pa-chi ai' }, 'lavoro dell\'AI'), el('span', { class: 'pa-chip' }, 'simulazione'), ag?.socratico ? el('span', { class: 'pa-chip' }, 'socratico') : null),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null,
          fonti(ag),
          el('details', { open: true }, el('summary', {}, 'Cosa riceve'), textBox(messaggio)),
          ag ? el('details', {}, el('summary', {}, 'Il suo prompt'), textBox(ag.prompt, true)) : el('p', { class: 'pa-note' }, 'Questo nodo non ha un agente.'),
          ta, el('div', { class: 'pa-actions' }, el('button', { class: 'pa-btn primary', type: 'button', onclick: go }, 'Invia la risposta')));
        guida(`✍️ Simulazione: scrivete voi la risposta di «${n.nome}», come la darebbe seguendo il suo prompt, e premete «Invia la risposta». Per farla scrivere a un modello, sceglietelo in alto.`, card);
        return card;
      })),
      risposta: (n, testo, messaggio) => {
        if (!vivo()) return;
        // scritta da voi: va sotto la sua scheda; dal modello: una scheda nuova
        const ag = n.agente ? D.agenti[n.agente] : null;
        if (simCard) {
          simCard.append(el('p', { class: 'pa-reply-label' }, 'Risponde'), el('div', { class: 'pa-reply' }, testo), attivita(n, ag, messaggio, testo, null));
          simCard = null;
          return;
        }
        add(el('div', { class: 'pa-card agente' }, el('h3', {}, `🤖 ${n.nome}`, el('span', { class: 'pa-chi ai' }, 'lavoro dell\'AI'), el('span', { class: 'pa-chip' }, nomeModello())),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null, fonti(ag),
          el('details', {}, el('summary', {}, 'Cosa riceve'), textBox(messaggio)), el('p', { class: 'pa-reply-label' }, 'Risponde'), el('div', { class: 'pa-reply' }, testo),
          attivita(n, ag, messaggio, testo, misure[n.agente] || null)));
        delete misure[n.agente];
      },
      chiediAllaPersona: app ? async (n, domanda) => {
        if (!vivo()) return mai;
        app.msg('ai', domanda, `Assistente AI · ${n.nome}`);
        app.stato(`💬 L'assistente aspetta la risposta di ${app.chi}`);
        guida(`💬 L'assistente fa una domanda a ${app.chi}: rispondete voi al suo posto, nel telefono, e premete «Rispondi».`, app.compose);
        const r = await app.componi({ placeholder: 'Rispondi…', primario: 'Rispondi', secondario: 'Non rispondo' });
        if (r) app.msg('me', r); else app.msg('sys', `${app.chi} non risponde`);
        add(el('p', { class: 'pa-line' }, `💬 ${app.chi} risponde: ${r || '(nessuna risposta)'}`));
        app.stato(`⚙️ ${n.nome} riparte`);
        return r;
      } : undefined,
      umano: (n, arriva, bozza) => (!vivo() ? mai : (etica.umani += 1, app) ? app.lavora(n, arriva, bozza) : attendi((done) => {
        const livello = n.livello || 'approva';
        const head = [el('h3', {}, `🧑 ${n.nome}`, el('span', { class: 'pa-chi umano' }, 'lavoro di una persona'), el('span', { class: 'pa-chip' }, LIVELLI[livello] || livello)),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null, el('p', { class: 'pa-note' }, '⚖️ Punto di controllo umano: qui decide una persona, non il modello.'),
          el('details', { open: true }, el('summary', {}, 'Cosa arriva'), textBox(arriva))];
        const testoGuida = (GUIDA_UMANO[livello] || GUIDA_UMANO.approva)(n, false);
        if (livello === 'informato') {
          return conGuida(testoGuida, el('div', { class: 'pa-card umano' }, head, el('div', { class: 'pa-actions' },
            el('button', { class: 'pa-btn primary', type: 'button', onclick: () => done({ approvato: true }, '✓ Letto') }, 'Ho letto, prosegui'))));
        }
        if (livello === 'decide') {
          const ta = el('textarea', { placeholder: `Cosa decide ${n.nome}?`, 'aria-label': `Decisione di ${n.nome}` });
          return conGuida(testoGuida, el('div', { class: 'pa-card umano' }, head, ta, el('div', { class: 'pa-actions' },
            el('button', { class: 'pa-btn primary', type: 'button', onclick: () => done({ approvato: true, testo: ta.value.trim() }, `Decisione: ${ta.value.trim() || '(nessuna)'}`) }, 'Decidi'))));
        }
        const ta = el('textarea', { placeholder: 'Se non approvate: cosa non va?', 'aria-label': 'Cosa non va', style: 'min-height:54px' });
        return conGuida(testoGuida, el('div', { class: 'pa-card umano' }, head, ta, el('div', { class: 'pa-actions' },
          el('button', { class: 'pa-btn ok', type: 'button', onclick: () => done({ approvato: true }, '✓ Approvato') }, '✓ Approvo'),
          el('button', { class: 'pa-btn no', type: 'button', onclick: () => done({ approvato: false, nota: ta.value.trim() }, `✗ Non approvato${ta.value.trim() ? `: ${ta.value.trim()}` : ''}`) }, '✗ Non approvo'))));
      })),
      scegli: (n, nomi, risultato) => (!vivo() ? mai : attendi((done) => conGuida(`🔀 Scegliete voi la strada dopo «${n.nome}»: ${modo === 'simulazione' || n.tipo !== 'agente' ? 'leggete il risultato e premete la condizione che vale' : 'il modello non ha saputo scegliere'}.`, el('div', { class: 'pa-card' },
        el('h3', {}, 'Dove si va adesso?'),
        el('p', { class: 'pa-note' }, `Dopo ${n.nome}: scegliete la strada che vale per questo risultato.`),
        el('div', { class: 'pa-actions' }, nomi.map((x, i) => el('button', { class: 'pa-btn', type: 'button', onclick: () => done(i, `→ ${x}`) }, x))))))),
      uscita: (n, finale, percorso, perPersona, daChi = {}) => {
        if (!vivo()) return;
        if (app && !risposto) {
          risposto = true;
          if (daChi.tipo === 'umano') app.msg('umano', perPersona || finale, `🧑 ${daChi.nome} · una persona`);
          else {
            const firma = [daChi.nome ? `Scritto dall'AI (${daChi.nome})` : 'Scritto dall\'AI',
              daChi.fonti?.length ? `con: ${daChi.fonti.join(', ')}` : null,
              daChi.corretto ? `corretto e inviato da ${daChi.corretto} (persona)` : daChi.controlli?.length ? `controllato da ${daChi.controlli.join(', ')} (persona)` : 'nessuna persona l\'ha controllato'].filter(Boolean).join(' · ');
            app.msg('ai', perPersona || finale, '🤖 Assistente AI').append(el('span', { class: 'firma' }, firma));
          }
          app.fase('dopo');
        }
        add(el('div', { class: 'pa-card uscita' }, el('h3', {}, `■ ${n.nome}`),
          textBox(finale), el('p', { class: 'pa-note' }, `Percorso: ${percorso.join(' → ')}`)));
      },
    };
    let esito;
    try {
      esito = await runWorkflow(D, io);
    } catch (e) {
      if (vivo()) add(el('div', { class: 'pa-card errore' }, el('h3', {}, 'Qualcosa si è rotto'), el('p', {}, e.message)));
      return;
    }
    if (!vivo()) return;
    g.end();
    if (app && !risposto) {
      app.msg('sys', 'Il caso si è fermato prima di arrivare a una risposta: guardate il registro, dietro le quinte.');
      app.stato('■ Fermo');
    }
    const copia = el('button', { class: 'pa-btn', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(esito.registro); copia.textContent = '✓ Copiato'; } catch { copia.textContent = 'Copia non riuscita'; }
    } }, 'Copia il registro');
    const scarica = el('button', { class: 'pa-btn', type: 'button', onclick: () => {
      const url = URL.createObjectURL(new Blob([esito.registro], { type: 'text/markdown;charset=utf-8' }));
      const a = el('a', { href: url, download: 'registro-esecuzione.md' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } }, 'Scarica il registro');
    const inserisci = opts.alRegistro ? el('button', { class: 'pa-btn primary', type: 'button', onclick: () => {
      opts.alRegistro(esito.registro, esito.chiamate ? 'modello' : 'simulazione');
      inserisci.textContent = '✓ Inserito nel Capitolo 8';
      inserisci.disabled = true;
    } }, 'Inserisci il registro nel Capitolo 8') : null;
    const num = (x) => x.toLocaleString('it-IT');
    const bilancio = el('div', { class: 'pa-bilancio' },
      el('div', {}, el('h4', {}, '💶 Costi del caso'),
        conto.chiamate
          ? el('ul', {}, el('li', {}, `${conto.chiamate} chiamate al modello, ~${num(conto.inTok + conto.outTok)} token`),
            el('li', {}, `≈ ${euro(conto.euro)} per questo caso, con le taglie scelte nel Capitolo 5`),
            el('li', {}, `≈ ${euro(conto.euro * 1000)} ogni 1.000 casi: confrontatelo con le ore risparmiate (Capitolo 9)`))
          : el('p', { class: 'pa-note' }, 'Simulazione: nessuna chiamata, nessun costo. Sotto ogni agente c\'è la stima di quanto costerebbe con un modello.')),
      el('div', {}, el('h4', {}, '⚖️ Etica del caso'),
        el('ul', {},
          el('li', {}, etica.pii.length ? `Dati personali arrivati a: ${etica.pii.join('; ')}` : 'Nessun dato personale riconoscibile è arrivato agli agenti'),
          el('li', {}, etica.umani ? `Una persona è intervenuta ${etica.umani === 1 ? 'una volta' : `${etica.umani} volte`}: lì il modello non decide` : 'Nessuna persona è intervenuta: chi controlla questo caso?'),
          etica.ritorni ? el('li', {}, `${etica.ritorni === 1 ? 'Un ritorno indietro' : `${etica.ritorni} ritorni indietro`}: qualcosa è stato corretto prima di arrivare alla persona`) : null)));
    add(el('div', { class: 'pa-card fine' },
      el('h3', {}, '✓ Fine del caso'),
      el('div', { class: 'pa-stats' },
        el('span', {}, el('b', {}, String(esito.passi)), 'passi'),
        el('span', {}, el('b', {}, String(esito.chiamate)), 'chiamate al modello'),
        el('span', {}, el('b', {}, esito.modello || 'simulazione'), 'chi ha risposto')),
      bilancio,
      el('details', {}, el('summary', {}, 'Il registro'), textBox(esito.registro, true)),
      el('div', { class: 'pa-actions' }, inserisci, copia, scarica, el('button', { class: 'pa-btn', type: 'button', onclick: () => avvia() }, '↺ Un altro caso'))));
    passo = 0;
    guida('✓ Caso finito. Qui sotto trovate costi ed etica del caso; «↺ Un altro caso» per riprovare.', run.lastElementChild);
  }

  avvia();
  return { riavvia: avvia };
}
