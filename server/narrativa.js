// Il capitolo di una Task Force come racconto: sei sezioni corpose invece di dodici
// schede, con il testo che lega i dati (chi, perché, cosa è cambiato) e i blocchi
// da impaginare (tabelle, schede, diagrammi, grafici, riquadri).
//
// Il risultato è una struttura neutra ("blocchi"): la impaginano latex.js (libro PDF)
// e export.js (Markdown). Nessun LLM: il testo di raccordo è scritto qui, i contenuti
// sono quelli del gruppo. Funzioni pure.
//
// Nel testo dei paragrafi: **grassetto** e *corsivo*; il resto è testo semplice.

import {
  FIELDS, PERSONA_TIPI, MODELLI, PATTERNS, TEST_TIPI, ESITI, OUTPUTS, CRITERI,
  FASCE, SUPERVISIONE, DOMANDE_ETICA, COMPETENZE, LIVELLI_COMP, PROTO_MODALITA, NASCOSTI, items, filled, reusers,
} from '../public/js/model.js';
import { workflowsOf, graphCheck, buildCatalog, readingOrder, isExternal } from '../public/js/grafo-core.js';
import { protoModel, protoFileName } from '../public/js/prototipo.js';

export const CORSO = 'Corso di Perfezionamento in Prompting e Tecnologie AI';
export const UNIVERSITA = 'Università del Salento';
export const PROGETTO = 'AIM-PRO · AI Literacy for Multidisciplinary Professional Readiness and Outreach';

/** Le sei sezioni del capitolo e i capitoli del percorso da cui nascono. */
export const SEZIONI = [
  { key: 'problema', titolo: 'Il problema e le persone', da: 'Scenario, personas, user stories' },
  { key: 'esperienza', titolo: "L'esperienza che volevamo", da: 'Mockup' },
  { key: 'squadra', titolo: 'La squadra di agenti e il workflow', da: 'Agenti, prompt e versioni, workflow' },
  { key: 'prova', titolo: 'Il prototipo alla prova', da: NASCOSTI.has('tests') ? 'Prototipo' : 'Prototipo, test' },
  { key: 'valutazione', titolo: 'Valutazione critica, etica e sostenibilità', da: NASCOSTI.has('analisi') ? 'Etica e sostenibilità' : 'Analisi critica, etica e sostenibilità' },
  { key: 'imparato', titolo: 'Cosa abbiamo imparato', da: 'Competenze e lezioni' },
];

// ---------------------------------------------------------------------------
// Piccoli aiuti per scrivere in italiano
// ---------------------------------------------------------------------------

const t = (v) => (filled(v) ? String(v).replace(/\r/g, '').trim() : '');
/** Una frase che finisce con il punto (se non ha già una chiusura). */
const frase = (v) => { const s = t(v); return !s ? '' : /[.!?…»"”)]$/.test(s) ? s : `${s}.`; };
/** «a», «a e b», «a, b e c». */
export const elenco = (xs) => { const a = xs.filter(Boolean); return a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} e ${a.at(-1)}`; };
const nome = (p) => t(p?.nome).split(',')[0].trim() || 'senza nome';
const numero = (n, uno, molti) => `${n === 1 ? 'una' : n} ${n === 1 ? uno : molti}`;
const unoUna = (n, uno, molti) => `${n === 1 ? 'un' : n} ${n === 1 ? uno : molti}`;

/** I passi numerati di un testo («1) … 2) …» o una riga per passo), se ci sono. */
export function passiDi(v) {
  const s = t(v);
  if (!s) return [];
  const numerati = s.split(/(?:^|\s)(?=\d{1,2}[).]\s)/).map((x) => x.replace(/^\d{1,2}[).]\s*/, '').trim()).filter(Boolean);
  if (numerati.length >= 2) return numerati;
  const righe = s.split(/\n+/).map((x) => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
  return righe.length >= 2 ? righe : [];
}

// ---------------------------------------------------------------------------
// I blocchi
// ---------------------------------------------------------------------------
// { t: 'p', testo }                                  paragrafo
// { t: 'titoletto', testo }                          titolo di un paragrafo (dentro una sezione)
// { t: 'elenco', items, numerato }                   elenco puntato o numerato
// { t: 'box', tono, titolo, testo | items }          riquadro (tono: info, ok, rotto, nota, citazione)
// { t: 'citazione', testo, chi }                     una frase detta da qualcuno
// { t: 'numeri', items: [{ n, label }] }             i numeri in riquadri
// { t: 'tabella', colonne: [{ h, w }], righe, nota } w: larghezza relativa (LaTeX)
// { t: 'persone', items: [{ nome, tipo, frase, righe: [[etichetta, testo]], nota }] }
// { t: 'storyboard', items: [{ titolo, testo }] }    prima · durante · dopo
// { t: 'workflow', wf, group, didascalia, label }    il diagramma (TikZ o Mermaid)
// { t: 'barre', serie: [{ label, passato, parziale, fallito }] }
// { t: 'codice', testo, lingua, titolo }
// { t: 'rimando', testo, label }                     «vedi …» con il riferimento interno

const P = (testo) => (t(testo) ? { t: 'p', testo: t(testo) } : null);

/**
 * Il capitolo di una Task Force.
 * @param opts.groups   tutte le Task Force (agenti presi dal catalogo, riuso)
 * @param opts.inBook   nel libro: i prompt completi vanno in appendice (con rimando)
 * @param opts.slug     prefisso delle etichette interne
 */
export function capitolo(group, { groups = [group], inBook = false, slug = 'tf' } = {}) {
  const d = group.data || {};
  const gs = groups.some((g) => g.id === group.id) ? groups : [group, ...groups];
  const catalog = buildCatalog(gs);
  const c = { doc: d, catalog, groupId: group.id };
  const sc = d.scenario || {};
  const personas = items(d.personas);
  const stories = items(d.stories);
  const agents = items(d.agents);
  const wfs = workflowsOf(d);
  // I capitoli nascosti per ora (model.js) non entrano nel libro.
  const tests = NASCOSTI.has('tests') ? [] : items(d.tests);
  const titolo = t(d.titolo) || group.name;
  const membri = t(d.membri);

  // ---- In apertura: chi, in due frasi, in numeri
  const umani = wfs.flatMap((wf) => readingOrder(wf, c).filter((r) => r.node.tipo === 'umano'));
  const passati = tests.filter((x) => x.esito === 'passato').length;
  const numeri = [
    { n: String(personas.length), label: personas.length === 1 ? 'persona' : 'personas' },
    { n: String(stories.length), label: stories.length === 1 ? 'storia d\'uso' : 'storie d\'uso' },
    { n: String(agents.length), label: agents.length === 1 ? 'agente' : 'agenti' },
    { n: String(umani.length), label: umani.length === 1 ? 'persona nel ciclo' : 'persone nel ciclo' },
    NASCOSTI.has('tests') ? null : { n: tests.length ? `${passati}/${tests.length}` : '0', label: 'test passati' },
  ].filter(Boolean);
  if (d.etica?.fascia) numeri.push({ n: (FASCE[d.etica.fascia] || d.etica.fascia).replace(/\s*\(.*\)$/, '').replace(/^Rischio /, ''), label: 'rischio AI Act' });

  const sezioni = SEZIONI.map((s) => ({ ...s, blocchi: [] }));
  const S = Object.fromEntries(sezioni.map((s) => [s.key, s.blocchi]));
  const add = (key, ...b) => S[key].push(...b.flat().filter(Boolean));

  // =========================================================================
  // 1 · Il problema e le persone
  // =========================================================================
  add('problema', P(`${t(d.settore) ? `Settore: **${t(d.settore)}**. ` : ''}${frase(sc.contesto)}`));
  if (t(sc.problema)) add('problema', { t: 'titoletto', testo: 'Che cosa non funziona' }, P(sc.problema));
  const passiOggi = passiDi(sc.processo);
  if (passiOggi.length) add('problema', P('Oggi il lavoro si svolge così:'), { t: 'elenco', numerato: true, items: passiOggi });
  else if (t(sc.processo)) add('problema', P(`Oggi il lavoro si svolge così. ${frase(sc.processo)}`));
  if (t(sc.stakeholder)) add('problema', { t: 'titoletto', testo: 'Chi è coinvolto' }, P(sc.stakeholder));
  if (t(sc.obiettivo)) add('problema', { t: 'box', tono: 'info', titolo: 'Obiettivo e misura del successo', testo: t(sc.obiettivo) });
  const vincoli = [
    ['Dati e documenti', sc.dati], ['Vincoli etici', sc.etica], ['Sostenibilità', sc.sostenibilita], ['Cosa resta volutamente umano', sc.nonai],
  ].filter(([, v]) => t(v));
  if (vincoli.length) add('problema', P('Prima di disegnare qualsiasi agente, il gruppo ha fissato i confini del progetto:'),
    { t: 'tabella', colonne: [{ h: 'Confine', w: 1 }, { h: 'Cosa abbiamo deciso', w: 3.2 }], righe: vincoli.map(([k, v]) => [k, t(v)]) });

  if (personas.length) {
    const tipi = (k) => personas.filter((p) => p.tipo === k).map(nome);
    const toccate = tipi('toccata');
    const sup = tipi('supervisore');
    add('problema', { t: 'titoletto', testo: 'Le persone' },
      P(`Per non progettare per un utente immaginario, il gruppo ha descritto ${numero(personas.length, 'persona', 'personas')}: ${elenco(personas.map((p) => `**${nome(p)}**`))}.`
        + `${toccate.length ? ` ${elenco(toccate)} ${toccate.length === 1 ? 'non userebbe mai il sistema, ma ne subisce gli effetti' : 'non userebbero mai il sistema, ma ne subiscono gli effetti'}: è il punto di vista che più spesso si dimentica.` : ''}`
        + `${sup.length ? ` ${elenco(sup)} ${sup.length === 1 ? 'guarda il sistema da supervisore' : 'lo guardano da supervisori'}.` : ''}`),
      { t: 'persone', items: personas.map((p) => ({
        nome: t(p.nome) || 'Senza nome', tipo: PERSONA_TIPI[p.tipo] || '', frase: t(p.frase).replace(/^["«“]|["»”]$/g, ''),
        righe: FIELDS.persona.filter((f) => f.key !== 'frase' && t(p[f.key])).map((f) => [f.label, t(p[f.key])]),
        nota: p.aiDraft ? `Nata da una bozza scritta con l'AI. ${t(p.modifiche) ? `Cosa abbiamo cambiato: ${t(p.modifiche)}` : ''}`.trim() : '',
      })) });
  }
  if (stories.length) {
    const neg = stories.filter((s) => s.negativa).length;
    const nomeP = new Map(personas.map((p) => [p.id, nome(p)]));
    add('problema', { t: 'titoletto', testo: 'Le storie d\'uso' },
      P(`Dalle persone nascono ${numero(stories.length, 'storia d\'uso', 'storie d\'uso')}${neg ? `, ${neg === 1 ? 'una delle quali negativa' : `${neg} delle quali negative`}: descrive${neg === 1 ? '' : 'no'} ciò che il sistema **non** deve fare` : ''}. Ogni storia ha un criterio di accettazione (dato, quando, allora) che si può verificare con un test.`),
      { t: 'tabella', colonne: [{ h: 'Chi', w: .8 }, { h: 'Vuole…', w: 1.6 }, { h: 'Per…', w: 1.3 }, { h: 'Criterio di accettazione', w: 2.4 }],
        righe: stories.map((s) => [`${nomeP.get(s.persona) || '—'}${s.negativa ? ' (negativa)' : ''}`, t(s.voglio), t(s.per),
          `Dato ${t(s.dato) || '…'}; quando ${t(s.quando) || '…'}; allora ${t(s.allora) || '…'}.`.replace(/\.\.$/, '.')]) });
  }

  // =========================================================================
  // 2 · L'esperienza che volevamo
  // =========================================================================
  const mk = d.mockup || {};
  if (['prima', 'durante', 'dopo'].some((k) => t(mk[k]))) {
    add('esperienza', P('Prima di scrivere un prompt, il gruppo ha disegnato su carta che cosa vede chi usa il sistema: la schermata iniziale, lo scambio, il risultato. Il mockup è il contratto con le persone: gli agenti vengono dopo, per mantenere quello che le schermate promettono.'),
      { t: 'storyboard', items: [['Prima', mk.prima], ['Durante', mk.durante], ['Dopo', mk.dopo]].filter(([, v]) => t(v)).map(([titolo, v]) => ({ titolo, testo: t(v) })) });
  }
  const scelte = [
    ["Dove si vede che è un'AI", mk.ai], ['Dove l\'agente fa domande invece di rispondere', mk.socratico], ['Dove la persona approva o corregge', mk.approva],
    ['Cosa vede il supervisore', mk.supervisore], ["Cosa succede quando l'AI sbaglia", mk.errore],
  ].filter(([, v]) => t(v));
  if (scelte.length) add('esperienza', P('Cinque domande hanno guidato il disegno: sono quelle che separano un assistente di cui ci si può fidare da uno che si limita a rispondere.'),
    { t: 'tabella', colonne: [{ h: 'Domanda di progetto', w: 1.2 }, { h: 'La nostra risposta', w: 3 }], righe: scelte.map(([k, v]) => [k, t(v)]) });
  if (t(mk.foto)) add('esperienza', { t: 'box', tono: 'nota', titolo: 'Le schermate disegnate', testo: t(mk.foto) });
  if (!S.problema.length) add('problema', P('Lo scenario e le persone non sono ancora stati descritti.'));
  if (!S.esperienza.length) add('esperienza', P('Il mockup non è ancora stato descritto.'));

  // =========================================================================
  // 3 · La squadra di agenti e il workflow
  // =========================================================================
  if (agents.length) {
    const soc = agents.filter((a) => a.socratico).map((a) => t(a.nome));
    const copiati = agents.filter((a) => a.origine);
    add('squadra', P(`Il lavoro è diviso tra ${unoUna(agents.length, 'agente', 'agenti')}, ognuno con un solo compito: ${elenco(agents.map((a) => `**${t(a.nome) || 'Agente'}**`))}. Ogni agente ha precondizioni (cosa deve essere vero prima che parta) ed effetti (cosa produce): è così che si capisce se due agenti si possono mettere uno dopo l'altro.`
      + `${soc.length ? ` ${elenco(soc)} ${soc.length === 1 ? 'è socratico: invece di rispondere, fa domande' : 'sono socratici: invece di rispondere, fanno domande'}.` : ''}`),
    { t: 'tabella', colonne: [{ h: 'Agente', w: 1 }, { h: 'Ruolo', w: 2.2 }, { h: 'Modello', w: .7 }, { h: 'Precondizioni → effetti', w: 2.4 }],
      righe: agents.map((a) => [`${t(a.nome) || 'Agente'}${a.socratico ? ' (socratico)' : ''}`, t(a.ruolo), MODELLI[a.modello] || '—', `${t(a.precond) || '…'} → ${t(a.effetti) || '…'}`]) });
    const limiti = agents.filter((a) => t(a.regole) || t(a.umano));
    if (limiti.length) add('squadra', P('Quello che un agente **non** deve fare conta quanto quello che fa. Per ognuno il gruppo ha scritto le regole e il momento in cui passa la mano a una persona:'),
      { t: 'tabella', colonne: [{ h: 'Agente', w: 1 }, { h: 'Regole e limiti', w: 2.6 }, { h: 'Quando passa la mano', w: 2.2 }], righe: limiti.map((a) => [t(a.nome) || 'Agente', t(a.regole), t(a.umano)]) });
    for (const a of copiati) {
      add('squadra', { t: 'box', tono: 'nota', titolo: `Riuso: ${t(a.nome) || 'agente'}`,
        testo: `Non è nato qui: è stato copiato da ${t(a.origine.nome) || 'un agente'} della Task Force «${t(a.origine.groupName)}» e adattato. ${t(a.adattamento) ? `Cosa è cambiato: ${frase(a.adattamento)}` : ''}`.trim() });
    }
    const dati = agents.map((a) => ({ a, by: reusers(gs, a.id) })).filter((x) => x.by.length);
    if (dati.length) add('squadra', P(`Il lavoro del gruppo è servito anche ad altri: ${elenco(dati.map(({ a, by }) => `${t(a.nome)} è stato ripreso da ${elenco(by)}`))}.`));

    const versioni = agents.flatMap((a) => (a.versioni || []).filter((v) => v.n > 1 && t(v.nota)).map((v) => ({ a, v })));
    const totV = agents.reduce((n, a) => n + Math.max(1, (a.versioni || []).length), 0);
    add('squadra', { t: 'titoletto', testo: 'Come sono cambiati i prompt' });
    if (versioni.length) {
      add('squadra', P(`I prompt non sono nati giusti: in tutto ${totV} versioni per ${unoUna(agents.length, 'agente', 'agenti')}. Ogni versione nuova è legata a un errore visto in prova, spesso a un test preciso:`),
        { t: 'elenco', items: versioni.map(({ a, v }) => `**${t(a.nome)} v${v.n}.** ${frase(v.nota)}`) });
    } else add('squadra', P('Ogni agente è alla prima versione del prompt: non ci sono ancora correzioni registrate.'));
    add('squadra', inBook
      ? { t: 'rimando', testo: 'I prompt completi, con tutte le versioni, sono nell\'appendice', label: `app:prompt:${slug}` }
      : { t: 'rimando', testo: 'I prompt completi, con tutte le versioni, sono alla fine del capitolo', label: `prompt:${slug}` });
  } else add('squadra', P('Gli agenti non sono ancora stati descritti.'));

  for (const wf of wfs) {
    const steps = readingOrder(wf, c);
    const nodiUmani = steps.filter((r) => r.node.tipo === 'umano');
    const check = graphCheck(wf, c);
    const nomeWf = t(wf.nome) || 'Workflow';
    add('squadra', { t: 'titoletto', testo: `Il workflow «${nomeWf}»` },
      P(`Gli agenti lavorano insieme nel workflow **${nomeWf}**${wf.pattern ? `, con lo schema *${(PATTERNS[wf.pattern] || wf.pattern).toLowerCase()}*` : ''}. ${frase(wf.motivazione)}`),
      { t: 'workflow', wf, group, label: `wf:${slug}:${wf.id}`,
        didascalia: `Il workflow «${nomeWf}». ${nodiUmani.length ? `In giallo-verde le persone nel ciclo (${elenco(nodiUmani.map((r) => r.label))}).` : ''} Le frecce tratteggiate tornano indietro.`.replace(/\s+/g, ' ').trim() });
    const passi = steps.filter((r) => r.node.tipo !== 'output').map((r) => {
      const dove = r.to.map((x) => `${x.label}${t(x.condizione) ? ` se ${t(x.condizione)}` : ''}${x.ritorno ? ' (si torna indietro)' : ''}`);
      const chi = r.node.tipo === 'umano' ? `**${r.label}** (persona, ${t(r.sub).toLowerCase()})` : `**${r.label}**${isExternal(r.node.agente) ? ` (${t(r.sub)})` : ''}`;
      return `${chi}${t(r.node.nota) ? `: ${t(r.node.nota)}` : ''}${dove.length ? ` → ${elenco(dove)}` : ''}`;
    });
    if (passi.length) add('squadra', P('Passo per passo:'), { t: 'elenco', numerato: true, items: passi });
    const qa = FIELDS.workflow.slice(1).filter((f) => t(wf[f.key])).map((f) => [f.label, t(wf[f.key])]);
    if (qa.length) add('squadra', P('Le scelte di progetto, in breve:'), { t: 'tabella', colonne: [{ h: 'Domanda', w: 1.2 }, { h: 'Risposta', w: 3 }], righe: qa });
    const ko = check.checks.filter((k) => !k.ok);
    add('squadra', ko.length
      ? { t: 'box', tono: 'rotto', titolo: 'Verifica del grafo: da sistemare', items: ko.map((k) => `${k.label}${k.detail ? ` (${k.detail})` : ''}`) }
      : P(`La verifica automatica del grafo è tutta verde: ${elenco(check.checks.map((k) => k.label.charAt(0).toLowerCase() + k.label.slice(1)))}.`));
  }
  if (!wfs.length) add('squadra', P('Il workflow non è ancora stato composto.'));

  // =========================================================================
  // 4 · Il prototipo alla prova
  // =========================================================================
  const pr = d.prototipo || {};
  const m = protoModel(group, { groups: gs });
  if (m) {
    const file = protoFileName(group);
    add('prova', P(`Per vedere se il disegno regge, il gruppo ha costruito un prototipo che esegue davvero il workflow **${t(m.wf.nome) || 'Workflow'}**: ${unoUna(m.agenti.length, 'agente', 'agenti')}, ${numero(m.nodi.filter((n) => n.tipo === 'umano').length, 'persona nel ciclo', 'persone nel ciclo')}, ognuno con il suo prompt. `
      + `L'app (\`${file.replace(/\.py$/, '.html')}\`) si apre nel browser: a sinistra lo schermo di chi la usa, al centro le scrivanie delle persone nel ciclo, a destra il grafo che si accende passo per passo. Lo stesso workflow esiste come programma Python (\`${file}\`).`
      + `${PROTO_MODALITA[pr.modalita] ? ` Come l'abbiamo provato: ${(PROTO_MODALITA[pr.modalita].charAt(0).toLowerCase() + PROTO_MODALITA[pr.modalita].slice(1)).replace(/\((--[\w-]+)\)/, '(\x60$1\x60)')}.` : ''}`));
    if (m.avvisi.length) add('prova', { t: 'box', tono: 'rotto', titolo: 'Da sistemare nel prototipo', items: m.avvisi });
  }
  if (t(pr.funziona)) add('prova', { t: 'box', tono: 'ok', titolo: 'Cosa ha funzionato', testo: t(pr.funziona) });
  if (t(pr.limiti)) add('prova', { t: 'box', tono: 'rotto', titolo: 'Cosa non funziona o manca', testo: t(pr.limiti) });
  if (t(pr.prossimo)) add('prova', { t: 'box', tono: 'info', titolo: 'Per farlo diventare vero', testo: t(pr.prossimo) });
  if (t(pr.registro)) {
    const righe = t(pr.registro).split('\n');
    add('prova', P('Ecco l\'inizio del registro di un\'esecuzione: è la prova che il prototipo ha girato davvero, passo dopo passo.'),
      { t: 'codice', lingua: 'markdown', titolo: "Registro di un'esecuzione", testo: righe.slice(0, 32).join('\n') + (righe.length > 32 ? `\n… (${righe.length - 32} righe ancora)` : '') });
  }

  if (tests.length) {
    const conta = (k, v) => tests.filter((x) => x[k] === v).length;
    const NOMI = { tipico: ['tipico', 'tipici'], limite: ['al limite', 'al limite'], equita: ['di equità', 'di equità'], ostile: ['ostile', 'ostili'] };
    const quote = Object.keys(TEST_TIPI).map((k) => [conta('tipo', k), (NOMI[k] || [k, k])[conta('tipo', k) === 1 ? 0 : 1]]).filter(([n]) => n);
    const esiti = Object.entries(ESITI).map(([k, l]) => [conta('esito', k), l.toLowerCase()]).filter(([n]) => n);
    add('prova', { t: 'titoletto', testo: 'I test' },
      P(`Il gruppo ha scritto ${tests.length} casi di prova **prima** di eseguirli, con l'esito atteso: ${elenco(quote.map(([n, l]) => `${n} ${l}`))}. I casi di equità ripetono lo stesso caso cambiando la persona; quello ostile prova a far sbagliare il sistema. Risultato: ${elenco(esiti.map(([n, l]) => `${n} ${l === 'passato' ? (n === 1 ? 'passato' : 'passati') : l === 'parziale' ? (n === 1 ? 'parziale' : 'parziali') : (n === 1 ? 'fallito' : 'falliti')}`))}.`),
      { t: 'barre', serie: Object.entries(TEST_TIPI).map(([k, l]) => ({ label: l, passato: tests.filter((x) => x.tipo === k && x.esito === 'passato').length, parziale: tests.filter((x) => x.tipo === k && x.esito === 'parziale').length, fallito: tests.filter((x) => x.tipo === k && x.esito === 'fallito').length })).filter((s) => s.passato + s.parziale + s.fallito) },
      { t: 'tabella', colonne: [{ h: '#', w: .25 }, { h: 'Tipo', w: .55 }, { h: 'Input', w: 2 }, { h: 'Atteso', w: 1.5 }, { h: 'Ottenuto', w: 1.7 }, { h: 'Esito', w: .6 }],
        righe: tests.map((x, i) => [String(i + 1), TEST_TIPI[x.tipo] || '', t(x.input), t(x.atteso), `${t(x.ottenuto)}${t(x.note) ? `\n${t(x.note)}` : ''}`, ESITI[x.esito] || '']) });
    const rotto = tests.find((x) => x.esito === 'fallito') || tests.find((x) => x.esito === 'parziale');
    if (rotto) {
      const n = tests.indexOf(rotto) + 1;
      add('prova', { t: 'box', tono: 'rotto', titolo: `Il test che ci ha insegnato di più (test ${n}, ${(ESITI[rotto.esito] || '').toLowerCase()})`,
        testo: [`Il caso: «${t(rotto.input)}»`, `Ci aspettavamo: ${frase(rotto.atteso)}`, `È successo: ${frase(rotto.ottenuto)}`, t(rotto.note) ? `Che cosa abbiamo cambiato: ${frase(rotto.note)}` : ''].filter(Boolean).join('\n') });
    }
    if (!NASCOSTI.has('tests') && t(d.testsNote?.correzioni)) add('prova', P(`Dopo i test: ${frase(d.testsNote.correzioni)}`));
  }
  if (!S.prova.length) add('prova', P(NASCOSTI.has('tests') ? 'Il prototipo non è ancora stato descritto.' : 'Il prototipo e i test non sono ancora stati descritti.'));

  // =========================================================================
  // 5 · Valutazione critica, etica e sostenibilità
  // =========================================================================
  const an = NASCOSTI.has('analisi') ? {} : d.analisi || {};
  if (OUTPUTS.some((o) => t(an[o.key]?.caso))) {
    add('valutazione', P('Tre risposte del sistema sono state guardate da vicino, con gli stessi sei criteri: un successo, un fallimento e un caso ambiguo. Il confronto dice più di una media.'),
      { t: 'tabella', colonne: [{ h: 'Criterio', w: .9 }, ...OUTPUTS.map((o) => ({ h: o.label.replace(/^Output \d · /, ''), w: 1.6 }))],
        righe: [['Il caso', ...OUTPUTS.map((o) => t(an[o.key]?.caso))], ...CRITERI.map((k) => [k.label, ...OUTPUTS.map((o) => t(an[o.key]?.[k.key]))])] });
  }
  if (t(an.danno)) add('valutazione', P(`**Se andasse in produzione domani**, il danno peggiore sarebbe questo. ${frase(an.danno)}`));
  if (t(an.consiglioDomanda) || t(an.consiglio)) {
    add('valutazione', { t: 'box', tono: 'citazione', titolo: 'La domanda del Consiglio',
      testo: [t(an.consiglioDomanda) ? `«${t(an.consiglioDomanda).replace(/^[«"]|[»"]$/g, '')}»` : '', t(an.consiglio) ? `La nostra risposta: ${frase(an.consiglio)}` : '', t(an.cambiato) ? `Cosa abbiamo cambiato: ${frase(an.cambiato)}` : ''].filter(Boolean).join('\n') });
  }
  const e = d.etica || {};
  const etica = DOMANDE_ETICA.map((q, i) => ({ q, r: e[`q${i + 1}`] || {} })).filter(({ r }) => t(r.previsto) || t(r.osservato) || t(r.cambiamo));
  if (etica.length) add('valutazione', { t: 'titoletto', testo: 'Le domande etiche, prima e dopo' },
    P('Le stesse dieci domande sono state poste due volte: il primo giorno, prima di costruire (cosa prevedevamo), e il secondo, dopo i test (cosa abbiamo osservato). La terza colonna dice cosa è cambiato nel progetto.'),
    { t: 'tabella', colonne: [{ h: 'Domanda', w: 1.5 }, { h: 'Previsto', w: 1.4 }, { h: 'Osservato', w: 1.4 }, { h: 'Cosa cambiamo', w: 1.5 }], righe: etica.map(({ q, r }) => [q, t(r.previsto), t(r.osservato), t(r.cambiamo)]) });
  if (e.fascia || t(e.fasciaMotivo) || e.supervisione) {
    add('valutazione', { t: 'box', tono: 'info', titolo: `AI Act: ${FASCE[e.fascia] || 'fascia da definire'}`,
      testo: [t(e.fasciaMotivo), SUPERVISIONE[e.supervisione] ? `Supervisione umana: ${SUPERVISIONE[e.supervisione]}.` : ''].filter(Boolean).join('\n') });
  }
  if (t(e.rischi)) add('valutazione', P(`**I rischi che restano.** ${frase(e.rischi)}`));
  const bil = FIELDS.bilancio.filter((f) => t(e.bilancio?.[f.key]));
  if (bil.length) add('valutazione', { t: 'titoletto', testo: 'Il bilancio di sobrietà' },
    P('Un agente in più non è gratis: ogni chiamata a un modello costa tempo, denaro ed energia. Il gruppo ha fatto i conti:'),
    { t: 'tabella', colonne: [{ h: 'Voce', w: 1 }, { h: 'Il nostro bilancio', w: 3.4 }], righe: bil.map((f) => [f.label, t(e.bilancio[f.key])]) });
  if (!S.valutazione.length) add('valutazione', P('La valutazione critica non è ancora stata scritta.'));

  // =========================================================================
  // 6 · Cosa abbiamo imparato
  // =========================================================================
  const co = d.competenze || {};
  const comp = COMPETENZE.map((k) => ({ k, r: co[k.key] || {} })).filter(({ r }) => r.prima || r.livello || t(r.dove));
  if (comp.length) {
    const cresciute = comp.filter(({ r }) => r.prima && r.livello && Object.keys(LIVELLI_COMP).indexOf(r.livello) > Object.keys(LIVELLI_COMP).indexOf(r.prima));
    add('imparato', P(`Il gruppo ha valutato le proprie competenze all'inizio e alla fine dei due giorni${cresciute.length ? `: ${numero(cresciute.length, 'competenza è cresciuta', 'competenze sono cresciute')} di almeno un livello` : ''}. Ogni livello è legato a un punto del lavoro che lo dimostra.`),
      { t: 'tabella', colonne: [{ h: 'Competenza', w: 1.1 }, { h: 'Prima → dopo', w: 1.2 }, { h: 'Dove si vede', w: 2 }, { h: 'La prova', w: 2 }],
        righe: comp.map(({ k, r }) => [k.label, `${LIVELLI_COMP[r.prima] || '—'} → ${LIVELLI_COMP[r.livello] || '—'}`, t(r.dove), t(r.prova)]) });
  }
  const lezioni = passiDi(co.lezioni);
  if (lezioni.length) add('imparato', { t: 'titoletto', testo: 'Tre lezioni' }, { t: 'elenco', numerato: true, items: lezioni });
  else if (t(co.lezioni)) add('imparato', { t: 'titoletto', testo: 'Le lezioni' }, P(co.lezioni));
  if (t(co.raccomandazione)) add('imparato', { t: 'box', tono: 'info', titolo: 'Il consiglio a chi rifà il percorso', testo: t(co.raccomandazione) });
  if (t(co.nonauto)) add('imparato', P(`**Cosa non automatizzeremmo.** ${frase(co.nonauto)}`));
  if (t(co.usoai)) add('imparato', P(`**Dove abbiamo usato un assistente AI.** ${frase(co.usoai)}`));
  if (t(d.pitch?.messaggio)) add('imparato', { t: 'citazione', testo: t(d.pitch.messaggio), chi: `Il messaggio del pitch di ${group.name}` });
  if (!S.imparato.length) add('imparato', P('Le lezioni non sono ancora state scritte.'));

  // ---- I prompt completi (alla fine del capitolo o in appendice)
  const prompt = agents.map((a) => ({
    agente: t(a.nome) || 'Agente', id: a.id, socratico: Boolean(a.socratico), modello: MODELLI[a.modello] || '', temperatura: a.temperatura,
    testo: t(a.prompt), versioni: (a.versioni || []).map((v) => ({ n: v.n, nota: t(v.nota), testo: t(v.prompt), at: v.at })),
  }));

  return {
    titolo, gruppo: group.name, settore: t(d.settore), membri, sintesi: t(d.sintesi), numeri,
    sezioni, prompt,
  };
}
