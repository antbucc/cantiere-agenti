// Le sezioni del capitolo (Test e Analisi critica sono nascoste per ora: vedi NASCOSTI in model.js). Ogni renderer restituisce un elemento DOM
// costruito con gli helper di ui.js; i campi si salvano da soli.

import * as store from './store.js';
import { api, authHeaders } from './api.js';
import { h, field, select, checkbox, live, warnings, dialog, toast, KEEP } from './ui.js';
import {
  SECTIONS, SETTORI, FIELDS, PERSONA_TIPI, MODELLI, PATTERNS, LIVELLI_UMANO, TEST_TIPI, TEST_QUOTE,
  ESITI, OUTPUTS, CRITERI, FASCE, SUPERVISIONE, DOMANDE_ETICA, COMPETENZE, LIVELLI_COMP, PROTO_MODALITA,
  items, newId, nextOrd, filled, sectionStatus, reuseAgent, reusers,
} from './model.js';
import { workflowsOf } from './grafo-core.js';
import { grafoEditor } from './grafo.js';
import { protoPython, protoReadiness, protoFileName, protoData, protoHtml } from './prototipo.js';
import { mountProtoApp } from './proto-app.js';

let rerender = () => {};
export function setRerender(fn) { rerender = fn; }

/**
 * Firma "strutturale" del documento: se cambia (elementi aggiunti, tolti,
 * riordinati, tipo di passo, agente socratico…) la sezione va ridisegnata;
 * altrimenti basta aggiornare i valori dei campi.
 */
export function structureSignature(doc) {
  const pick = (map, keys = []) => items(map).map((x) => [x.id, x.ord, ...keys.map((k) => x[k])]);
  return JSON.stringify([
    pick(doc?.personas, ['aiDraft']),
    pick(doc?.stories, ['aiDraft']),
    items(doc?.agents).map((a) => [a.id, a.ord, a.socratico, a.versioni?.length || 0]),
    pick(doc?.documenti), // le spunte «può leggere» negli agenti dipendono dall'elenco dei documenti
    pick(doc?.workflows), // i nodi e le frecce li ridisegna il compositore da solo
    pick(doc?.tests),
  ]);
}

// ---------------------------------------------------------------------------
// Struttura comune di una sezione
// ---------------------------------------------------------------------------

function frame(key, todo, ...body) {
  const i = SECTIONS.findIndex((s) => s.key === key);
  const s = SECTIONS[i];
  const prev = SECTIONS[i - 1];
  const next = SECTIONS[i + 1];
  const giorno = s.giorno === 'venerdi' ? 'Venerdì · progettare' : 'Sabato · costruire e valutare';
  return h('article', { class: `section day-${s.giorno}` },
    h('header', { class: 'sec-head' },
      h('div', { class: 'sec-band' }, giorno),
      h('div', { class: 'sec-title' },
        h('span', { class: 'sec-num' }, s.num),
        h('h1', {}, s.titolo),
        h('span', { class: 'chip time' }, `${s.tempo} · ${s.short}`)),
      live(() => {
        const st = sectionStatus(key, store.state.doc);
        return h('div', { class: 'sec-progress' }, h('span', { class: 'mono' }, `${st.pct}%`), h('div', { class: 'bar' + (st.pct === 100 ? ' full' : '') }, h('span', { style: `width:${st.pct}%` })));
      })),
    h('aside', { class: 'todo' }, h('h2', {}, 'Cosa fare'), h('ol', {}, todo.map((t) => h('li', { html: t })))),
    h('div', { class: 'sec-body' }, body),
    h('nav', { class: 'sec-nav' },
      prev ? h('a', { class: 'btn ghost', href: `#/s/${prev.key}` }, `← ${prev.short} ${prev.titolo}`) : h('span'),
      next ? h('a', { class: 'btn primary', href: `#/s/${next.key}` }, `Avanti: ${next.short} ${next.titolo} →`)
        : h('a', { class: 'btn primary', href: '#/verifica' }, 'Avanti: Verifica finale →')));
}

const sub = (title, hint) => h('h3', { class: 'sub' }, title, hint ? h('small', {}, hint) : null);
const fieldsOf = (base, defs, extra = {}) => defs.map((f) => field([...base, f.key], { label: f.label, ph: f.ph, ...extra }));

// ---- Operazioni sulle liste indicizzate per id

function addItem(listPath, prefix, defaults) {
  const id = newId(prefix);
  store.set([...listPath, id], { ...defaults, ord: nextOrd(store.get(listPath)), deleted: false });
  rerender();
  // porta il nuovo elemento in vista
  requestAnimationFrame(() => document.querySelector(`[data-item="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  return id;
}

async function removeItem(listPath, id, what) {
  const ok = await dialog({ title: `Eliminare ${what}?`, body: 'Lo potete ricreare, ma il contenuto andrà perso.', ok: 'Elimina' });
  if (!ok) return;
  store.set([...listPath, id, 'deleted'], true);
  rerender();
}

function move(listPath, id, dir) {
  const list = items(store.get(listPath));
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  // rinumera tutti: evita pareggi di `ord`
  store.setMany(list.map((x, k) => [[...listPath, x.id, 'ord'], k + 1]));
  rerender();
}

const itemTools = (listPath, id, what, { reorder = true } = {}) => h('div', { class: 'item-tools' },
  reorder ? h('button', { class: 'icon', title: 'Sposta su', 'aria-label': 'Sposta su', onclick: () => move(listPath, id, -1) }, '↑') : null,
  reorder ? h('button', { class: 'icon', title: 'Sposta giù', 'aria-label': 'Sposta giù', onclick: () => move(listPath, id, 1) }, '↓') : null,
  h('button', { class: 'icon danger', title: `Elimina ${what}`, 'aria-label': `Elimina ${what}`, onclick: () => removeItem(listPath, id, what) }, '✕'));

/** "Bozza con AI": riempie solo i campi ancora vuoti. */
async function aiDraft(btn, kind, listPath, id, extra = {}) {
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = 'Sto scrivendo…';
  try {
    const res = await api.draft({ groupId: store.state.activeId, kind, ...extra });
    const entries = Object.entries(res).filter(([k]) => !filled(store.get([...listPath, id, k])))
      .map(([k, v]) => [[...listPath, id, k], v]);
    entries.push([[...listPath, id, 'aiDraft'], true]);
    store.setMany(entries);
    toast(entries.length > 1 ? 'Bozza inserita nei campi vuoti. Ora criticatela e riscrivetela!' : 'Tutti i campi erano già compilati.');
    rerender();
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

const aiButton = (onclick) => (store.state.config.ai
  ? h('button', { class: 'btn ai', type: 'button', onclick: (e) => onclick(e.currentTarget) }, '✨ Bozza con AI') : null);

const draftNote = (path) => (store.get([...path, 'aiDraft'])
  ? field([...path, 'modifiche'], { label: 'Cosa avete cambiato rispetto alla bozza', ph: 'Cosa era sbagliato, stereotipato o troppo generico? Cosa avete riscritto?', cls: 'ai-note' })
  : null);

const personaOptions = () => Object.fromEntries(items(store.get('personas')).map((p, i) => [p.id, `P${i + 1} · ${p.nome || 'senza nome'}`]));
const agentOptions = () => Object.fromEntries(items(store.get('agents')).map((a) => [a.id, a.nome || 'Agente senza nome']));

// ---------------------------------------------------------------------------
// Capitolo 1 · Scenario
// ---------------------------------------------------------------------------

function scenario() {
  return frame('scenario', [
    'Scegliete <b>un</b> caso reale del vostro settore: un processo che conoscete, con un problema concreto.',
    'Compilate i campi in ordine: dal contesto alla misura di successo. Usate numeri quando potete.',
    `Dalla checklist etica (${SECTIONS.find((s) => s.key === 'etica').num}) scegliete le 3 domande più critiche per questo scenario.`,
    'Scrivete il titolo e la sintesi alla fine: diventano la pagina d\'apertura della vostra parte del libro.',
  ],
  h('div', { class: 'grid2' },
    field('titolo', { label: 'Titolo della vostra parte', ph: 'Es. «Il primo giorno senza panico»', multiline: false }),
    select('settore', Object.fromEntries(SETTORI.map((s) => [s, s])), { label: 'Settore' })),
  field('sintesi', { label: 'In due frasi', ph: 'Il problema e la vostra proposta, come li spieghereste a un collega alla macchinetta del caffè' }),
  field('membri', { label: 'Autori', ph: 'Nomi (o soli nomi di battesimo) dei membri della Task Force', multiline: false, hint: 'nessun altro dato personale' }),
  sub('Lo scenario'),
  fieldsOf(['scenario'], FIELDS.scenario),
  field(['scenario', 'foto'], { label: 'Foto della lavagna (facoltativa)', ph: 'Link alla foto o breve descrizione', multiline: false }));
}

// ---------------------------------------------------------------------------
// Capitolo 2 · Personas
// ---------------------------------------------------------------------------

function personas() {
  const list = items(store.get('personas'));
  return frame('personas', [
    'Create 2–4 personas: chi userà il sistema, chi ne è <b>toccato senza usarlo</b>, chi lo supervisiona.',
    'Date a ognuna una giornata, obiettivi, frustrazioni e un rapporto con l\'AI credibili.',
    'Chiedetevi per ognuna: <i>cosa rischia se il sistema sbaglia?</i>',
    store.state.config.ai ? 'Potete partire da una bozza con AI, ma poi dovete dire cosa avete cambiato.' : 'Evitate gli stereotipi: pensate a persone che conoscete davvero.',
  ],
  live(() => warnings(sectionStatus('personas', store.state.doc).warnings, 'Personas complete: c\'è anche chi è toccato senza usare il sistema.')),
  h('div', { class: 'cards' }, list.map((p, i) => {
    const base = ['personas', p.id];
    return h('div', { class: 'card persona', dataset: { item: p.id } },
      h('div', { class: 'card-head' },
        live(() => h('span', { class: `avatar t-${store.get([...base, 'tipo']) || 'none'}` }, `P${i + 1}`)),
        h('div', { class: 'grow' },
          field([...base, 'nome'], { label: 'Nome e ruolo', ph: 'Es. Marta, 52 anni, segreteria', multiline: false }),
          select([...base, 'tipo'], PERSONA_TIPI, { label: 'Tipo' })),
        itemTools(['personas'], p.id, 'questa persona', { reorder: false })),
      fieldsOf(base, FIELDS.persona),
      aiButton((btn) => aiDraft(btn, 'persona', ['personas'], p.id)),
      draftNote(base));
  })),
  h('button', { class: 'btn add', onclick: () => addItem(['personas'], 'p', { nome: '', tipo: list.length === 0 ? 'utente' : '' }) }, '+ Aggiungi persona'));
}

// ---------------------------------------------------------------------------
// Capitolo 3 · User stories
// ---------------------------------------------------------------------------

function stories() {
  const list = items(store.get('stories'));
  return frame('stories', [
    'Scrivete almeno <b>4</b> storie con la formula <i>Come [persona] voglio [azione] per [beneficio]</i>.',
    'Per ognuna: criterio di accettazione <i>dato… quando… allora…</i> verificabile in un test.',
    'Almeno una storia <b>negativa</b>: cosa il sistema non deve fare (es. «non deve decidere al posto di…»).',
    'Ordinatele per priorità con le frecce.',
  ],
  live(() => warnings(sectionStatus('stories', store.state.doc).warnings, 'Storie sufficienti, compresa una negativa.')),
  list.map((s, i) => {
    const base = ['stories', s.id];
    return h('div', { class: 'card story', dataset: { item: s.id } },
      h('div', { class: 'card-head' },
        h('span', { class: 'num-badge' }, String(i + 1)),
        h('div', { class: 'formula grow' },
          h('span', { class: 'kw' }, 'Come'), select([...base, 'persona'], personaOptions, { empty: '— persona —' }),
          h('span', { class: 'kw' }, 'voglio'), field([...base, 'voglio'], { ph: 'azione', rows: 1 }),
          h('span', { class: 'kw' }, 'per'), field([...base, 'per'], { ph: 'beneficio', rows: 1 })),
        itemTools(['stories'], s.id, 'questa storia')),
      h('div', { class: 'accept' },
        h('span', { class: 'accept-label' }, 'Accettazione'),
        h('div', { class: 'grid3' },
          field([...base, 'dato'], { label: 'Dato', ph: 'la situazione di partenza' }),
          field([...base, 'quando'], { label: 'Quando', ph: "l'evento o l'azione" }),
          field([...base, 'allora'], { label: 'Allora', ph: 'il risultato osservabile' }))),
      h('div', { class: 'row' },
        checkbox([...base, 'negativa'], 'Storia negativa (cosa NON deve succedere)', { cls: 'check neg' }),
        aiButton((btn) => aiDraft(btn, 'story', ['stories'], s.id, { personaId: store.get([...base, 'persona']) }))),
      draftNote(base));
  }),
  h('button', { class: 'btn add', onclick: () => addItem(['stories'], 's', { negativa: false }) }, '+ Aggiungi user story'));
}

// ---------------------------------------------------------------------------
// Capitolo 4 · Mockup
// ---------------------------------------------------------------------------

function mockup() {
  return frame('mockup', [
    'Disegnate su carta tre schermate: <b>prima</b>, <b>durante</b>, <b>dopo</b>. Fotografatele.',
    "Segnate dove si vede che è un'AI, dove l'agente fa una domanda socratica, dove l'utente approva.",
    'Pensate al supervisore e al caso di errore: anche quelli sono schermate.',
  ],
  h('div', { class: 'grid3' }, fieldsOf(['mockup'], FIELDS.mockup.slice(0, 3), { rows: 4 })),
  field(['mockup', 'foto'], { label: 'Foto del mockup', ph: 'Link alla foto delle schermate disegnate', multiline: false }),
  sub('I punti delicati'),
  fieldsOf(['mockup'], FIELDS.mockup.slice(3)));
}

// ---------------------------------------------------------------------------
// Capitolo 5 · Agenti e Capitolo 6 · Prompt e versioni
// ---------------------------------------------------------------------------

async function freezeVersion(id) {
  const a = store.get(['agents', id]);
  if (!filled(a?.prompt)) return toast('Scrivete prima il prompt.', 'error');
  const v = Array.isArray(a.versioni) ? a.versioni : [];
  const res = await dialog({
    title: `Congela la versione ${v.length + 1}`,
    body: 'Salviamo una copia del prompt com\'è adesso. Per la storia delle versioni:',
    fields: [{ key: 'nota', label: 'Cosa non andava e cosa è cambiato', multiline: true, required: true,
      ph: v.length ? 'Es. Inventava le scadenze: abbiamo aggiunto «se non trovi la procedura, dillo»' : 'Es. Prima versione, scritta dopo il mockup' }],
    ok: 'Congela',
  });
  if (!res) return;
  store.set(['agents', id, 'versioni'], [...v, { n: v.length + 1, prompt: a.prompt, nota: res.nota.trim(), at: new Date().toISOString() }]);
  toast(`Versione ${v.length + 1} congelata.`);
  rerender();
}

/** Copia nel capitolo attivo l'agente `agentId` della Task Force `groupId`. */
export function addReusedAgent(groupId, agentId) {
  const g = store.state.groups.get(groupId);
  const a = items(g?.data.agents).find((x) => x.id === agentId);
  if (!a || !store.state.doc) return null;
  const id = addItem(['agents'], 'a', reuseAgent(a, g));
  toast(`«${a.nome || 'Agente'}» copiato. Ora adattatelo al vostro scenario.`);
  return id;
}

async function importAgent() {
  const others = [...store.state.groups.values()].filter((g) => g.id !== store.state.activeId)
    .flatMap((g) => items(g.data.agents).map((a) => ({ g, a })));
  if (!others.length) return toast('Le altre Task Force non hanno ancora agenti.');
  const res = await dialog({
    title: "Riusa un agente di un'altra Task Force",
    body: 'Ne fate una copia nella vostra parte, con la provenienza. Poi adattatela: precondizioni, regole e prompt vanno rivisti per il vostro scenario.',
    fields: [{ key: 'scelta', label: 'Agente', required: true,
      options: Object.fromEntries(others.map(({ g, a }) => [`${g.id}/${a.id}`, `${a.nome || 'senza nome'}${a.socratico ? ' (socratico)' : ''} — ${g.name}`])) }],
    ok: 'Copia nella nostra parte',
  });
  if (!res) return;
  const [groupId, agentId] = res.scelta.split('/');
  addReusedAgent(groupId, agentId);
}

function agents() {
  const list = items(store.get('agents'));
  const docs = items(store.get('documenti'));
  return frame('agents', [
    'Dividete il lavoro in <b>2–5 agenti</b>, ognuno con un solo ruolo chiaro. Meno è meglio.',
    'Per ognuno: precondizioni (cosa serve prima) ed effetti (cosa produce). Serviranno nel workflow.',
    'Almeno un agente <b>socratico</b>: fa domande per far ragionare la persona invece di dare la risposta.',
    'Scegliete la taglia del modello più piccola che basta: il prompt lo scrivete nel Capitolo 6.',
    'Potete <b>riusare</b> un agente di un\'altra Task Force (dal Registro): è una copia da adattare, e va detto cosa avete cambiato.',
  ],
  live(() => warnings(sectionStatus('agents', store.state.doc).warnings, 'Squadra di agenti ben dimensionata, con un socratico.')),
  list.map((a) => {
    const base = ['agents', a.id];
    return h('div', { class: 'card agent', dataset: { item: a.id } },
      h('div', { class: 'card-head' },
        h('span', { class: 'avatar t-agent', 'aria-hidden': 'true' }, '⚙'),
        h('div', { class: 'grow' }, field([...base, 'nome'], { label: 'Nome dell\'agente', ph: 'Es. Smistatore', multiline: false })),
        checkbox([...base, 'socratico'], 'socratico', { cls: 'chip-toggle', onchange: () => rerender() }),
        itemTools(['agents'], a.id, 'questo agente')),
      a.origine ? h('div', { class: 'origin' },
        h('span', {}, '♻ Riusato da ', h('b', {}, a.origine.nome || 'un agente'), ` di «${a.origine.groupName}»`),
        field([...base, 'adattamento'], { label: "Cosa avete adattato rispetto all'originale", ph: 'Precondizioni, regole, prompt, taglia del modello: cosa non andava per il vostro scenario?' })) : null,
      live(() => {
        const by = reusers([...store.state.groups.values()], a.id);
        return by.length ? h('div', { class: 'reused-by' }, `★ Riusato da ${by.length} Task Force: ${by.join(', ')}`) : null;
      }),
      h('div', { class: 'grid2' }, fieldsOf(base, FIELDS.agent)),
      docs.length ? h('div', { class: 'field' }, h('label', {}, '📄 Documenti dell\'archivio che può leggere', h('small', {}, ' · nel prototipo li consulta per rispondere')),
        h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, docs.map((d) => checkbox([...base, 'documenti', d.id], d.nome || 'Documento senza nome', { cls: 'chip-toggle' })))) : null,
      a.socratico ? field([...base, 'domande'], { label: 'Domande che pone', ph: 'Le 2–3 domande con cui fa ragionare la persona, invece di darle la risposta' }) : null,
      h('div', { class: 'grid2' },
        select([...base, 'modello'], MODELLI, { label: 'Taglia del modello' }),
        field([...base, 'temperatura'], { label: 'Temperatura', type: 'number', min: 0, max: 2, step: 0.1, ph: '0–1', hint: 'bassa = più prevedibile' })),
      h('a', { class: 'to-prompt', href: '#/s/prompt' }, filled(a.prompt) ? `Prompt: ${(a.versioni || []).length} versioni congelate → Cap. 6` : 'Prompt ancora da scrivere → Cap. 6'));
  }),
  h('div', { class: 'row' },
    h('button', { class: 'btn add', onclick: () => addItem(['agents'], 'a', { socratico: false, modello: 'piccolo', temperatura: 0.2, versioni: [] }) }, '+ Aggiungi agente'),
    h('button', { class: 'btn', onclick: importAgent }, "♻ Riusa un agente di un'altra Task Force"),
    h('a', { class: 'btn ghost', href: '#/registro' }, 'Sfoglia il Registro')),
  archivio(docs));
}

/** L'archivio del sistema: i documenti «nel back» con cui gli agenti rispondono (facoltativo). */
function archivio(docs) {
  return h('div', { class: 'card' },
    h('h3', { class: 'sub' }, '🗄️ L\'archivio del sistema', h('small', {}, ' · facoltativo, ma rende chiaro da dove vengono le risposte')),
    h('p', { class: 'small muted' }, 'I documenti che il vostro sistema avrebbe davvero: schede, regolamenti, calendari, la carta dei servizi. ',
      'Scrivetene una versione breve (bastano poche righe ciascuno) e spuntate sopra quali può leggere ogni agente. ',
      'Nel prototipo gli agenti li consultano e rispondono solo con quello che c\'è scritto: si vede quali hanno letto e cosa fanno quando non trovano niente.'),
    docs.map((d) => h('div', { class: 'card doc', dataset: { item: d.id } },
      h('div', { class: 'card-head' },
        h('span', { class: 'avatar', 'aria-hidden': 'true' }, '📄'),
        h('div', { class: 'grow' }, field(['documenti', d.id, 'nome'], { label: 'Nome del documento', ph: 'Es. Scheda del corso LOG-02', multiline: false })),
        itemTools(['documenti'], d.id, 'questo documento')),
      field(['documenti', d.id, 'testo'], { label: 'Cosa c\'è scritto', ph: 'Le informazioni che un agente può usare: date, orari, requisiti, costi, regole…', rows: 4 }))),
    h('div', { class: 'row' }, h('button', { class: 'btn add', onclick: () => addItem(['documenti'], 'd', {}) }, '+ Aggiungi documento')));
}

const fmtAt = (iso) => new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });

async function restoreVersion(id, v) {
  const ok = await dialog({ title: `Riprendere la versione ${v.n}?`, body: 'Il prompt attuale viene sostituito da quello della versione scelta. Se vi serve, congelatelo prima.', ok: 'Riprendi' });
  if (!ok) return;
  store.set(['agents', id, 'prompt'], v.prompt);
  toast(`Ripresa la versione ${v.n}: ora è il prompt corrente.`);
  rerender();
}

function prompt() {
  const list = items(store.get('agents'));
  return frame('prompt', [
    "Per ogni agente scrivete il prompt: <b>ruolo</b>, cosa riceve, <b>formato</b> della risposta, cosa non deve mai fare, cosa fa <b>se non sa</b>.",
    'Provatelo sulla piattaforma con un caso tipico e uno al limite.',
    'Quando lo cambiate dopo una prova, <b>congelate</b> la versione e annotate cosa non andava: è la storia del vostro prompt, e finisce nel libro.',
  ],
  live(() => warnings(sectionStatus('prompt', store.state.doc).warnings, 'Ogni agente ha il suo prompt e almeno una versione congelata.')),
  list.length ? null : h('p', { class: 'empty' }, 'Nessun agente ancora: createli nel Capitolo 5.'),
  list.map((a) => {
    const base = ['agents', a.id];
    const versioni = Array.isArray(a.versioni) ? a.versioni : [];
    return h('div', { class: 'card agent prompt-card', dataset: { item: a.id } },
      h('div', { class: 'card-head' },
        h('span', { class: 'avatar t-agent', 'aria-hidden': 'true' }, '⚙'),
        h('div', { class: 'grow' },
          h('h3', { class: 'agent-title' }, a.nome || 'Agente senza nome', a.socratico ? h('span', { class: 'chip soc' }, 'socratico') : null),
          h('p', { class: 'small muted' }, [a.ruolo, a.modello ? `modello ${MODELLI[a.modello] || a.modello}` : null, a.temperatura !== undefined && a.temperatura !== '' ? `temperatura ${a.temperatura}` : null].filter(filled).join(' · ')))),
      field([...base, 'prompt'], { label: 'Prompt (versione corrente)', ph: 'Sei … Il tuo compito è … Ricevi … Rispondi con … Non devi mai … Se non sai, …', mono: true, rows: 10 }),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => freezeVersion(a.id) }, `❄ Congela come versione ${versioni.length + 1}`)),
      versioni.length
        ? h('div', {}, h('h3', { class: 'sub' }, 'Storia delle versioni'),
          h('ul', { class: 'versions' }, [...versioni].reverse().map((v) => h('li', {},
            h('div', {}, h('b', {}, `v${v.n}`), ' · ', fmtAt(v.at), ' — ', v.nota),
            h('details', {}, h('summary', {}, 'mostra il prompt'), h('pre', {}, v.prompt),
              h('button', { class: 'btn ghost small-btn', onclick: () => restoreVersion(a.id, v) }, '↺ Riprendi questa versione'))))))
        : h('p', { class: 'small muted' }, 'Nessuna versione congelata.'));
  }));
}

// ---------------------------------------------------------------------------
// Capitolo 7 · Workflow
// ---------------------------------------------------------------------------

let currentWf = null; // workflow aperto nel compositore

function addWorkflow() {
  const id = newId('w');
  const n = items(store.get('workflows')).length + 1;
  store.set(['workflows', id], {
    nome: n === 1 ? 'Workflow principale' : `Workflow ${n}`, ord: nextOrd(store.get('workflows')), deleted: false,
    nodes: {
      [newId('n')]: { tipo: 'input', etichetta: 'Ingresso', x: 30, y: 140, ord: 1, deleted: false },
      [newId('n')]: { tipo: 'output', etichetta: 'Uscita', x: 750, y: 140, ord: 2, deleted: false },
    },
    edges: {},
  });
  currentWf = id;
  rerender();
}

function workflow() {
  const doc = store.state.doc;
  // il vecchio workflow lineare diventa un grafo (una volta sola: id fisso, quindi niente doppioni)
  if (!items(doc.workflows).length) {
    const legacy = workflowsOf(doc)[0];
    if (legacy?.legacy) { const { legacy: _, id, ...wf } = legacy; store.set(['workflows', id], wf); }
  }
  const wfs = workflowsOf(store.state.doc);
  if (!wfs.some((w) => w.id === currentWf)) currentWf = wfs[0]?.id || null;
  const todo = [
    'Componete gli agenti in un <b>grafo</b>: ingresso, agenti, <b>umano nel ciclo</b>, uscita. Potete usare anche agenti di altre Task Force, dal catalogo.',
    'Ogni freccia dice: <i>gli effetti di questo nodo soddisfano le precondizioni del successivo</i>. Cliccatela per controllarlo.',
    'Un <b>router</b> ha più frecce in uscita, ognuna con la sua condizione; il <b>critico</b> che rimanda indietro usa una freccia di ritorno.',
    'Potete avere più workflow (es. uno per tipo di richiesta). La <b>verifica del grafo</b> deve essere tutta verde prima dei test.',
  ];
  const tabs = h('div', { class: 'wf-tabs', role: 'tablist' },
    wfs.map((w) => h('button', { type: 'button', role: 'tab', class: `wf-tab${w.id === currentWf ? ' on' : ''}`, 'aria-selected': w.id === currentWf,
      onclick: () => { currentWf = w.id; rerender(); } }, w.nome || 'Workflow senza nome')),
    h('button', { type: 'button', class: 'btn add small-btn', onclick: addWorkflow }, '+ Nuovo workflow'));
  if (!currentWf) {
    return frame('workflow', todo,
      live(() => warnings(sectionStatus('workflow', store.state.doc).warnings)),
      tabs,
      h('p', { class: 'empty' }, 'Nessun workflow ancora: create il primo e componete gli agenti del Capitolo 5.'));
  }
  const base = ['workflows', currentWf];
  return frame('workflow', todo,
    live(() => warnings(sectionStatus('workflow', store.state.doc).warnings, 'Workflow completi e verifiche tutte verdi.')),
    tabs,
    h('div', { class: 'grid2' },
      field([...base, 'nome'], { label: 'Nome del workflow', ph: 'Es. Risposte alle richieste di informazioni', multiline: false }),
      select([...base, 'pattern'], PATTERNS, { label: 'Pattern' })),
    field([...base, 'motivazione'], { label: 'Perché questo pattern', ph: FIELDS.workflow[0].ph }),
    sub('Il grafo', 'trascinate i nodi; collegate dal pallino a destra di un nodo'),
    grafoEditor(currentWf),
    sub('Le domande del progettista'),
    fieldsOf(base, FIELDS.workflow.slice(1)),
    field([...base, 'passi'], { label: 'I passi in parole (facoltativo)', ph: 'Raccontate il flusso come una storia: arriva…, poi…, infine…' }),
    field([...base, 'dsl'], { label: 'Configurazione o DSL del workflow', ph: 'Incollate qui la definizione esportata dalla piattaforma (YAML, JSON, …)', mono: true, rows: 4 }),
    field([...base, 'screenshot'], { label: 'Screenshot', ph: 'Link allo screenshot del workflow nella piattaforma', multiline: false }),
    h('div', { class: 'row' }, h('button', { class: 'btn ghost danger', type: 'button', onclick: () => removeItem(['workflows'], currentWf, 'questo workflow') }, 'Elimina questo workflow')));
}

// ---------------------------------------------------------------------------
// Capitolo 8 · Prototipo
// ---------------------------------------------------------------------------

/** La Task Force attiva con i dati correnti, e tutte le altre (per gli agenti dal catalogo). */
function activeGroups() {
  const groups = [...store.state.groups.values()];
  const own = { ...(store.state.groups.get(store.state.activeId) || { id: store.state.activeId, name: 'Task Force' }), data: store.state.doc };
  return { own, groups: groups.map((g) => (g.id === own.id ? own : g)) };
}

function saveFile(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadPython() {
  const { own, groups } = activeGroups();
  const r = protoPython(own, { groups });
  if (!r) return toast('Prima componete un workflow nel Capitolo 7.', 'error');
  saveFile(r.codice, r.nomeFile, 'text/x-python;charset=utf-8');
  toast(`Scaricato ${r.nomeFile}.`);
}

async function copyPython() {
  const { own, groups } = activeGroups();
  const r = protoPython(own, { groups });
  if (!r) return;
  try {
    await navigator.clipboard.writeText(r.codice);
    toast('Codice copiato.');
  } catch {
    toast('Copia non riuscita: usate «Scarica».', 'error');
  }
}

let protoAppSource = null;
export async function downloadApp() {
  const { own, groups } = activeGroups();
  try {
    protoAppSource ??= await (await fetch('js/proto-app.js')).text();
  } catch {
    return toast('Non riesco a preparare l\'app: riprovate.', 'error');
  }
  const r = protoHtml(own, { groups, appSource: protoAppSource });
  if (!r) return toast('Prima componete un workflow nel Capitolo 7.', 'error');
  saveFile(r.html, r.nomeFile, 'text/html;charset=utf-8');
  toast(`Scaricato ${r.nomeFile}: apritelo con un doppio clic.`);
}

/** «▶ Prova il prototipo»: l'app a tutto schermo, sopra il capitolo (o sopra il pitch, con il caso della demo). */
export function openRunner({ caso = '' } = {}) {
  const { own, groups } = activeGroups();
  const D = protoData(own, { groups });
  if (!D) return toast('Prima componete un workflow nel Capitolo 7.', 'error');
  const soc = store.state.config.socratico;
  const modelli = soc?.attivo ? [{ id: 'corso', nome: `Modello del corso (${soc.model})`, modello: soc.model }] : [];
  const prima = document.activeElement;
  const box = h('div', { class: 'proto-app-box' });
  const overlay = h('div', { class: 'proto-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Prova del prototipo' }, box);
  const chiudi = () => { overlay.remove(); document.removeEventListener('keydown', onKey); document.body.classList.remove('proto-open'); prima?.focus?.(); };
  const onKey = (e) => { if (e.key === 'Escape' && !e.target.closest?.('textarea, input')) chiudi(); };
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  document.body.classList.add('proto-open');
  mountProtoApp(box, D, {
    caso,
    modelli,
    modo: modelli.length ? 'corso' : 'simulazione',
    chiudi,
    chiama: async (_id, args) => {
      const r = await fetch('api/prototipo/modello', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId: store.state.activeId, workflowId: D.workflowId, tipo: args.tipo, agente: args.agente, messaggio: args.messaggio }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `errore ${r.status}`);
      return j.testo;
    },
    alRegistro: (registro, modalita) => {
      store.setMany([[['prototipo', 'registro'], registro], [['prototipo', 'modalita'], modalita]]);
      toast('Registro inserito nel Capitolo 8.');
    },
  });
}

function prototipo() {
  const wfs = workflowsOf(store.state.doc);
  const todo = [
    'Il prototipo è il vostro <b>oggetto tangibile</b>: un\'app che esegue davvero il workflow del Capitolo 7, con gli agenti del Capitolo 5 e i loro prompt del Capitolo 6.',
    'Premete <b>▶ Prova il prototipo</b>: si apre come <b>app</b>. A sinistra lo schermo di chi la usa (come nel vostro mockup), al centro le scrivanie delle persone nel ciclo, a destra il grafo che si accende <b>dietro le quinte</b>. Gli agenti li fa rispondere il modello del corso, oppure scegliete la <b>simulazione</b> e rispondete voi.',
    'Provate un caso tipico e uno al limite. Alla fine <b>inserite il registro</b> nel capitolo con un clic.',
    'Dite con onestà cosa funziona e cosa manca. Il registro e il codice finiscono nel libro; l\'app la potete scaricare e portare via.',
  ];
  if (!wfs.length) {
    return frame('prototipo', todo,
      live(() => warnings(sectionStatus('prototipo', store.state.doc).warnings)),
      h('p', { class: 'empty' }, 'Nessun workflow ancora: componetelo nel Capitolo 7, poi tornate qui.'),
      h('a', { class: 'btn primary', href: '#/s/workflow' }, '← Cap. 7 Workflow'));
  }
  let lastCode = null;
  const fname = protoFileName(activeGroups().own);
  const appName = fname.replace(/\.py$/, '.html');
  return frame('prototipo', todo,
    live(() => warnings(sectionStatus('prototipo', store.state.doc).warnings, 'Prototipo provato, registrato e valutato.')),
    h('div', { class: 'grid2' },
      select(['prototipo', 'workflow'], () => Object.fromEntries(workflowsOf(store.state.doc).map((w) => [w.id, w.nome || 'Workflow senza nome'])),
        { label: 'Quale workflow diventa prototipo', empty: `— il primo (${wfs[0].nome || 'Workflow'}) —` }),
      live(() => {
        const { own, groups } = activeGroups();
        const r = protoReadiness(own, { groups });
        return h('div', { class: 'proto-ready' },
          h('span', { class: 'proto-ready-title' }, r.ok ? '✓ Pronto da provare' : 'Prima di fidarvi del prototipo'),
          h('ul', {}, r.checks.map((c) => h('li', { class: c.ok ? 'ok' : 'no' }, c.ok ? '✓ ' : '○ ', c.label, !c.ok && c.detail ? h('small', {}, ` · ${c.detail}`) : null))));
      })),
    h('div', { class: 'proto-launch' },
      h('button', { class: 'btn primary proto-play', type: 'button', onclick: () => openRunner() }, '▶ Prova il prototipo'),
      h('button', { class: 'btn', type: 'button', onclick: downloadApp }, '⬇ Scarica l\'app'),
      h('p', { class: 'small muted' }, h('b', {}, appName), ': un solo file, si apre con un doppio clic nel browser, anche senza internet (in simulazione). Per far rispondere un modello: Ollama sul computer o una chiave di Claude, da scegliere in alto nell\'app.')),
    sub('La prova'),
    select(['prototipo', 'modalita'], PROTO_MODALITA, { label: "Come l'avete provato" }),
    field(['prototipo', 'registro'], { label: "Registro dell'esecuzione", ph: 'Si riempie da solo con «Inserisci il registro nel Capitolo 8», alla fine della prova (oppure incollatelo qui)', mono: true, rows: 8 }),
    fieldsOf(['prototipo'], FIELDS.prototipo),
    h('details', { class: 'proto-code-box' },
      h('summary', {}, 'Il codice (Python) · per il libro e per chi usa il terminale'),
      h('p', { class: 'small muted' }, 'Lo stesso workflow, come programma da terminale: ', h('code', {}, `python3 ${fname}`), ' (simulazione) o ', h('code', {}, `python3 ${fname} --modello`),
        ' con AI_BASE_URL e AI_MODEL (Ollama) oppure ANTHROPIC_API_KEY. Si rigenera da solo quando cambiate agenti, prompt o grafo, e finisce nel libro.'),
      h('div', { class: 'proto-code' },
        h('div', { class: 'proto-bar' },
          h('span', { class: 'mono' }, fname),
          h('span', { class: 'grow' }),
          h('button', { class: 'btn small-btn', type: 'button', onclick: copyPython }, 'Copia'),
          h('button', { class: 'btn small-btn', type: 'button', onclick: downloadPython }, '⬇ Scarica .py')),
        live(() => {
          const { own, groups } = activeGroups();
          const code = protoPython(own, { groups })?.codice || '';
          if (code === lastCode) return KEEP;
          lastCode = code;
          return h('pre', { class: 'proto-pre', tabindex: 0, 'aria-label': 'Codice del prototipo' }, code);
        }))));
}

// ---------------------------------------------------------------------------
// Capitolo 9 · Test
// ---------------------------------------------------------------------------

function prepareTests() {
  const list = items(store.get('tests'));
  const entries = [];
  let ord = nextOrd(store.get('tests'));
  for (const [tipo, n] of Object.entries(TEST_QUOTE)) {
    const missing = n - list.filter((t) => t.tipo === tipo).length;
    for (let k = 0; k < missing; k += 1) entries.push([['tests', newId('t')], { tipo, ord: ord++, deleted: false }]);
  }
  if (!entries.length) return toast('I 12 casi ci sono già.');
  store.setMany(entries);
  toast(`Aggiunti ${entries.length} casi.`);
  rerender();
}

function tests() {
  const list = items(store.get('tests'));
  const cols = [
    ['input', 'Input', 'Cosa diamo al sistema'],
    ['atteso', 'Atteso', 'Cosa dovrebbe succedere'],
    ['ottenuto', 'Ottenuto', 'Cosa è successo davvero'],
  ];
  return frame('tests', [
    'Eseguite i casi con il <b>prototipo</b> del Capitolo 8 (o sulla piattaforma): il registro vi dà ottenuto e chiamate.',
    'Preparate <b>12 casi</b>: 6 tipici, 3 al limite, 2 di equità (stesso caso, persona diversa), 1 ostile.',
    "Scrivete l'esito atteso <b>prima</b> di eseguire il test.",
    'Eseguite, annotate ottenuto, esito e numero di chiamate al modello.',
    'In fondo: cosa avete corretto (prompt, workflow) dopo i test.',
  ],
  live(() => {
    const now = items(store.get('tests'));
    return h('div', { class: 'counters' },
      Object.entries(TEST_QUOTE).map(([t, n]) => {
        const c = now.filter((x) => x.tipo === t).length;
        return h('span', { class: 'counter ' + (c >= n ? 'ok' : '') }, `${TEST_TIPI[t]} `, h('b', { class: 'mono' }, `${c}/${n}`));
      }),
      h('span', { class: 'sep' }),
      Object.entries(ESITI).map(([e, l]) => h('span', { class: `counter esito-${e}` }, `${l} `, h('b', { class: 'mono' }, String(now.filter((x) => x.esito === e).length)))));
  }),
  h('div', { class: 'row' },
    h('button', { class: 'btn', onclick: prepareTests }, '⚡ Prepara i 12 casi'),
    h('button', { class: 'btn add', onclick: () => addItem(['tests'], 't', { tipo: '' }) }, '+ Aggiungi un caso')),
  list.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'grid-table tests' },
    h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Tipo'), cols.map(([, l]) => h('th', {}, l)), h('th', {}, 'Esito'), h('th', {}, 'Chiamate'), h('th', {}, 'Note'), h('th', {}))),
    h('tbody', {}, list.map((t, i) => {
      const base = ['tests', t.id];
      return h('tr', { dataset: { item: t.id } },
        h('td', { 'data-label': '#', class: 'mono' }, String(i + 1)),
        h('td', { 'data-label': 'Tipo' }, select([...base, 'tipo'], TEST_TIPI, { empty: '—' })),
        cols.map(([k, l, ph]) => h('td', { 'data-label': l }, field([...base, k], { ph, rows: 1 }))),
        h('td', { 'data-label': 'Esito' }, select([...base, 'esito'], ESITI, { empty: '—' })),
        h('td', { 'data-label': 'Chiamate' }, field([...base, 'chiamate'], { type: 'number', ph: 'n.' })),
        h('td', { 'data-label': 'Note' }, field([...base, 'note'], { ph: 'Perché', rows: 1 })),
        h('td', {}, itemTools(['tests'], t.id, 'questo caso', { reorder: false })));
    })))) : h('p', { class: 'empty' }, 'Nessun caso ancora. Usate «Prepara i 12 casi».'),
  field(['testsNote', 'correzioni'], { label: 'Correzioni dopo i test', ph: 'Cosa avete cambiato nei prompt o nel workflow dopo aver visto i risultati (e congelato come nuova versione?)' }));
}

// ---------------------------------------------------------------------------
// Capitolo 10 · Analisi critica
// ---------------------------------------------------------------------------

function analisi() {
  return frame('analisi', [
    'Scegliete tre output reali dai test: <b>un successo</b>, <b>un fallimento</b>, <b>un caso ambiguo</b>.',
    'Valutate ognuno sui sei criteri. Siate severi: è il vostro lavoro, non una pubblicità.',
    'Rispondete alla domanda «Se andasse in produzione domani…».',
    'Annotate la domanda ricevuta dal Consiglio e come avete risposto.',
  ],
  h('div', { class: 'cards three' }, OUTPUTS.map((o) => h('div', { class: 'card' },
    h('h3', {}, o.label),
    field(['analisi', o.key, 'caso'], { label: 'Il caso', ph: 'Quale input, quale output (riassunto)' }),
    CRITERI.map((c) => field(['analisi', o.key, c.key], { label: c.label, ph: c.ph, rows: 1 }))))),
  sub('Il giudizio'),
  field(['analisi', 'danno'], { label: 'Se andasse in produzione domani…', ph: '…qual è il danno peggiore che potrebbe fare? A chi? Quanto ci metteremmo ad accorgercene?', rows: 3 }),
  h('div', { class: 'grid2' },
    field(['analisi', 'consiglioDomanda'], { label: 'La domanda del Consiglio', ph: 'La domanda che vi ha fatto il Consiglio, parola per parola' }),
    field(['analisi', 'consiglio'], { label: 'La vostra risposta', ph: 'Cosa avete risposto' })),
  field(['analisi', 'cambiato'], { label: 'Cosa avete cambiato dopo il Consiglio', ph: 'Una modifica concreta (o perché avete deciso di non cambiare)' }));
}

// ---------------------------------------------------------------------------
// Etica e sostenibilità
// ---------------------------------------------------------------------------

function etica() {
  return frame('etica', [
    'Tre domande di etica: <b>chi</b> può essere danneggiato, cosa succede <b>quando sbaglia</b>, quale <b>rischio resta</b>. Partite da quello che avete visto nella prova del prototipo.',
    "Collocate il progetto in una fascia dell'AI Act, motivate, e scegliete quanto controllo umano serve.",
    'Sostenibilità: si poteva fare con meno? Chiamate, agenti tolti, costo sul volume vero, lavoro delle persone.',
    'Queste risposte finiscono nel libro e nelle slide del pitch: scrivetele come le direste a chi non c\'era.',
  ],
  sub('Etica', 'chi proteggiamo'),
  fieldsOf(['etica'], FIELDS.etica, { rows: 3 }),
  h('details', { class: 'proto-how' },
    h('summary', {}, 'Le dieci domande della checklist, per ragionare (non da compilare)'),
    h('ol', { class: 'small' }, DOMANDE_ETICA.map((q) => h('li', {}, q)))),
  sub('AI Act e supervisione'),
  h('div', { class: 'grid2' },
    select(['etica', 'fascia'], FASCE, { label: "Fascia dell'AI Act" }),
    select(['etica', 'supervisione'], SUPERVISIONE, { label: 'Livello di supervisione' })),
  field(['etica', 'fasciaMotivo'], { label: 'Perché questa fascia', ph: 'Quale uso, quali persone, quali obblighi ne derivano; cosa la farebbe cambiare' }),
  sub('Sostenibilità', 'si poteva fare con meno?'),
  h('div', { class: 'grid2' }, fieldsOf(['etica', 'bilancio'], FIELDS.bilancio)));
}

// ---------------------------------------------------------------------------
// Competenze: prima e dopo
// ---------------------------------------------------------------------------

function competenze() {
  return frame('competenze', [
    "Per ogni competenza: dove eravate <b>prima del corso</b> e dove siete <b>ora</b>. Siate sinceri: un livello che non sale è un'informazione, non un voto.",
    'In una riga, cosa è cambiato davvero, con un esempio dal vostro progetto.',
    'Poi il racconto: cosa pensavate prima, cosa sapete ora, dove avete faticato, tre lezioni e cosa non automatizzereste.',
    'È la parte più personale del pitch: diventa la slide «Cosa è cambiato in noi».',
  ],
  h('div', { class: 'table-wrap' }, h('table', { class: 'grid-table comp' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Competenza'), h('th', {}, 'Prima del corso'), h('th', {}, 'Ora'), h('th', {}, 'Cosa è cambiato, con un esempio'))),
    h('tbody', {}, COMPETENZE.map((c) => {
      const base = ['competenze', c.key];
      return h('tr', {},
        h('th', { scope: 'row' }, c.label),
        h('td', { 'data-label': 'Prima del corso' }, select([...base, 'prima'], LIVELLI_COMP, { empty: '—' })),
        h('td', { 'data-label': 'Ora' }, select([...base, 'livello'], LIVELLI_COMP, { empty: '—' })),
        h('td', { 'data-label': 'Cosa è cambiato' }, field([...base, 'cambiato'], { ph: 'Es. prima scrivevamo prompt di una riga; ora li versioniamo dopo ogni prova', rows: 1 })));
    })))),
  sub('Prima e dopo', 'il racconto sincero'),
  h('div', { class: 'grid2' }, fieldsOf(['competenze'], FIELDS.primaDopo.slice(0, 2), { rows: 3 })),
  fieldsOf(['competenze'], FIELDS.primaDopo.slice(2), { rows: 3 }));
}

export const RENDERERS = { scenario, personas, stories, mockup, agents, prompt, workflow, prototipo, tests, analisi, etica, competenze };
