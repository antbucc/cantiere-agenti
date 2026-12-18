// La tappa «Pitch»: linee guida per raccontare il progetto davanti a una platea.
// Non è un capitolo del libro: il gruppo prepara il racconto partendo da ciò che
// ha già scritto, e porta via le slide e il copione.

import * as store from './store.js';
import { openRunner, downloadApp } from './sections.js';
import { protoReadiness, casiDaTesto } from './prototipo.js';
import { h, field, select, live, warnings, toast, progressBar } from './ui.js';
import {
  PITCH, PITCH_BEATS, BEAT_FIELDS, PITCH_FIELDS, DURATE, DURATA_STD, DOMANDE_KEYS, MAX_PAROLE_MESSAGGIO, PAROLE_AL_MINUTO,
  pitchStatus, pitchTiming, pitchMaterials, pitchMarkdown, pitchSlidesHtml, pitchFileBase, contaParole, fmtSec,
} from './pitch-core.js';

const sub = (title, hint) => h('h3', { class: 'sub' }, title, hint ? h('small', {}, hint) : null);
const fieldsOf = (base, defs, extra = {}) => defs.map((f) => field([...base, f.key], { label: f.label, ph: f.ph, ...extra }));

/** La Task Force attiva con i dati correnti. */
const activeGroup = () => ({ ...(store.state.groups.get(store.state.activeId) || { id: store.state.activeId, name: 'Task Force' }), data: store.state.doc });
/** Tutte le Task Force, con quella attiva aggiornata (per gli agenti presi dal catalogo). */
const allGroups = () => { const own = activeGroup(); return [...store.state.groups.values()].map((g) => (g.id === own.id ? own : g)); };

// Il codice dell'app del prototipo, da mettere dentro le slide: lo carichiamo
// quando si apre la pagina, così «▶ Prova con le slide» apre la scheda subito.
let appSource = null;
const loadAppSource = () => {
  if (appSource !== null) return Promise.resolve(appSource);
  return fetch('js/proto-app.js').then((r) => (r.ok ? r.text() : '')).then((t) => { appSource = t; return t; }).catch(() => '');
};
const slides = () => pitchSlidesHtml(activeGroup(), { groups: allGroups(), appSource: appSource || undefined });

function saveFile(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadSlides() {
  await loadAppSource();
  const r = slides();
  saveFile(r.html, r.nomeFile, 'text/html;charset=utf-8');
  toast(`Scaricato ${r.nomeFile}: apritelo con un doppio clic.`);
}

export function downloadScript() {
  const g = activeGroup();
  saveFile(pitchMarkdown(g), `${pitchFileBase(g)}.md`, 'text/markdown;charset=utf-8');
  toast('Copione scaricato.');
}

async function copyScript() {
  try {
    await navigator.clipboard.writeText(pitchMarkdown(activeGroup()));
    toast('Copione copiato.');
  } catch {
    toast('Copia non riuscita: usate «Scarica».', 'error');
  }
}

/** Le slide in una nuova scheda, per provare il pitch con il cronometro. */
function openSlides() {
  const r = slides();
  const url = URL.createObjectURL(new Blob([r.html], { type: 'text/html;charset=utf-8' }));
  const w = window.open(url, '_blank');
  if (!w) toast('Il browser ha bloccato la nuova scheda: usate «Scarica le slide».', 'error');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const REGOLE = [
  ['Una storia, non un elenco di funzioni.', 'Qualcuno ha un problema, voi avete provato a risolverlo, qualcosa si è rotto, avete imparato. Il resto è nel libro.'],
  ['Una persona attraversa tutto il pitch.', 'Quella dell\'aggancio torna nella demo e nella chiusura: la platea si ricorda di lei, non dei vostri agenti.'],
  ['Mostrate, non descrivete.', 'Un minuto di prototipo che lavora vale più di tre slide che lo spiegano.'],
  ['Le slide hanno poche parole: il resto lo dite voi.', 'Una frase, un numero o un\'immagine per slide. Se la sala legge, non vi ascolta.'],
  ['Dite cosa non funziona.', 'Un limite dichiarato rende credibile tutto il resto.'],
  ['Fate partecipare la sala almeno una volta.', 'Una domanda, una scelta, una decisione da prendere insieme.'],
  ['Finite in tempo.', 'Chi sfora perde la chiusura, che è la parte che la platea si porta a casa.'],
];

/** La barra dei tempi: un segmento per momento, rosso dove il testo è troppo lungo. */
function timingBar() {
  return live(() => {
    const t = pitchTiming(store.state.doc);
    return h('div', { class: 'pitch-timing' + (t.troppo ? ' over' : '') },
      h('div', { class: 'pitch-timing-head' },
        h('b', {}, 'Durata stimata '),
        h('span', { class: 'mono big-ish' }, fmtSec(t.sec)), h('span', { class: 'muted' }, ` su ${fmtSec(t.previsto)}`),
        h('span', { class: 'small muted' }, ` · ${t.parole} parole, a ${PAROLE_AL_MINUTO} al minuto`)),
      h('div', { class: 'pitch-segs' }, t.beats.map((b, i) => {
        const fill = b.previsto ? Math.min(100, Math.round((b.sec / b.previsto) * 100)) : 0;
        const over = b.sec > b.previsto * 1.25;
        return h('a', { class: 'pitch-seg' + (over ? ' over' : '') + (b.sec ? ' some' : ''), href: `#beat-${b.key}`, style: `flex:${b.previsto}`,
          title: `${b.titolo}: ${fmtSec(b.sec)} su ${fmtSec(b.previsto)}`,
          onclick: (e) => { e.preventDefault(); document.getElementById(`beat-${b.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        h('span', { class: 'pitch-seg-fill', style: `width:${fill}%` }),
        h('span', { class: 'pitch-seg-label' }, `${i + 1}`));
      })),
      t.troppo ? h('p', { class: 'small pitch-warn' }, 'Troppo lungo: tagliate dove la barra è rossa. Di solito si taglia nella soluzione, non nella demo né nella chiusura.') : null);
  }, 'pitch-timing-wrap');
}

function beatCard(b, i, materials) {
  const base = ['pitch', b.key];
  const mat = materials[b.key] || [];
  return h('section', { class: 'card pitch-beat', id: `beat-${b.key}` },
    h('div', { class: 'pitch-beat-head' },
      h('span', { class: 'pitch-beat-num mono' }, String(i + 1)),
      h('div', { class: 'grow' }, h('h3', {}, b.titolo), h('p', { class: 'small muted' }, b.sottotitolo)),
      live(() => {
        const tb = pitchTiming(store.state.doc).beats[i];
        const over = tb.sec > tb.previsto * 1.25;
        return h('span', { class: 'chip pitch-time' + (over ? ' over' : ''), title: 'Stima dal testo / tempo previsto' }, `${fmtSec(tb.sec)} / ${fmtSec(tb.previsto)}`);
      })),
    h('p', { class: 'pitch-q' }, '❓ ', b.domanda),
    h('ul', { class: 'pitch-tips' }, b.consigli.map((c) => h('li', {}, c))),
    mat.length ? h('details', { class: 'pitch-mat' },
      h('summary', {}, `Dal vostro lavoro (${b.fonti}) · ${mat.length} spunti`),
      h('p', { class: 'small muted' }, 'Non copiate: scegliete un pezzo e ditelo come lo raccontereste a un amico.'),
      h('ul', {}, mat.map((m) => h('li', {}, h('b', {}, m.da), h('span', {}, m.testo)))))
      : h('p', { class: 'small muted' }, `Il materiale per questo momento è nei capitoli ${b.fonti.replace('Cap. ', '')}: compilateli e qui compariranno gli spunti.`),
    field([...base, 'dire'], { label: BEAT_FIELDS[0].label, ph: b.ph, rows: 4 }),
    b.key === 'demo' ? h('div', { class: 'grid2' }, fieldsOf(['pitch', 'demo'], PITCH_FIELDS.demo, { rows: 2 })) : null,
    b.key === 'demo' ? demoBox() : null,
    h('div', { class: 'grid2' },
      field([...base, 'slide'], { label: BEAT_FIELDS[1].label, ph: BEAT_FIELDS[1].ph, rows: 1, hint: 'facoltativo' }),
      field([...base, 'chi'], { label: BEAT_FIELDS[2].label, ph: BEAT_FIELDS[2].ph, multiline: false })),
    field([...base, 'img'], { label: BEAT_FIELDS[3].label, ph: BEAT_FIELDS[3].ph, multiline: false, hint: 'facoltativo' }));
}

/** La demo usa il prototipo del Capitolo 8: provarla da qui, con il caso della demo, o scaricare l'app. */
function demoBox() {
  return h('div', { class: 'pitch-demo' },
    live(() => {
      const r = protoReadiness(activeGroup(), { groups: allGroups() });
      const casi = casiDaTesto(store.state.doc?.pitch?.demo?.caso);
      return [
        h('p', { class: 'small' }, h('b', {}, 'Il prototipo della demo · '),
          r.checks.length === 1 && !r.ok ? 'prima componete un workflow nel Capitolo 7 e provatelo nel Capitolo 8.'
            : r.ok ? '✓ pronto. Mostra la scena (persona, frase, problema), poi esegue il workflow passo per passo. Nelle slide si apre sulla slide della demo, con il tasto D.'
              : `da sistemare prima del palco: ${r.checks.filter((c) => !c.ok).map((c) => c.label.toLowerCase()).join('; ')} (Capitoli 6–8).`),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'button', disabled: r.checks.length === 1 && !r.ok, onclick: () => openRunner({ caso: casi[0] || '' }) }, '▶ Prova la demo nel prototipo'),
          h('button', { class: 'btn', type: 'button', disabled: r.checks.length === 1 && !r.ok, onclick: downloadApp }, '⬇ Scarica l\'app del prototipo'),
          casi.length > 1 ? h('span', { class: 'small muted' }, `Parte dal primo caso tra «»; gli altri ${casi.length - 1} sono tra i casi pronti dell'app.`) : null),
      ];
    }));
}

export function pitchPage() {
  loadAppSource();
  const materials = pitchMaterials(store.state.doc);
  return h('article', { class: 'section day-pitch' },
    h('header', { class: 'sec-head' },
      h('div', { class: 'sec-band' }, 'Dopo il libro · raccontarlo'),
      h('div', { class: 'sec-title' },
        h('span', { class: 'sec-num' }, PITCH.num),
        h('h1', {}, 'Il pitch del progetto'),
        h('span', { class: 'chip time' }, `${PITCH.tempo} · più la prova`)),
      live(() => {
        const st = pitchStatus(store.state.doc);
        return h('div', { class: 'sec-progress' }, h('span', { class: 'mono' }, `${st.pct}%`), progressBar(st.pct));
      })),
    h('aside', { class: 'todo' }, h('h2', {}, 'Cosa fare'), h('ol', {}, [
      'Il pitch racconta <b>la storia dietro il progetto</b>, non tutto il libro: una persona con un problema, la vostra idea, il prototipo che lavora, il punto in cui si è rotto e cosa avete cambiato.',
      'Seguite l\'<b>arco in otto momenti</b>: un prima e un dopo, del progetto e vostro. Per ognuno trovate una domanda guida, tre consigli e gli spunti già scritti nei vostri capitoli: sceglietene uno e ditelo con parole vostre.',
      'Scrivete <b>cosa dite</b> come lo direste ad alta voce. La durata si stima da sola: se la barra diventa rossa, tagliate.',
      'Preparate la <b>demo con il piano B</b>, il <b>momento della platea</b> e tre <b>domande difficili</b>. Poi fate la prova generale davanti a un altro gruppo, con il cronometro.',
      'Portate tutto sul palco: <b>le slide</b> (un file che si apre con un doppio clic; N mostra le note, T azzera il cronometro) e <b>il copione</b>.',
    ].map((t) => h('li', { html: t })))),
    h('div', { class: 'sec-body' },
      live(() => warnings(pitchStatus(store.state.doc).warnings, 'Pitch pronto: ora provatelo ad alta voce.')),
      h('details', { class: 'card pitch-rules' },
        h('summary', {}, h('b', {}, 'Sette regole per coinvolgere la platea')),
        h('ol', {}, REGOLE.map(([r, d]) => h('li', {}, h('b', {}, r), ' ', h('span', { class: 'muted' }, d))))),

      sub('1 · La preparazione', 'prima di scrivere: per chi parlate e cosa devono ricordare'),
      h('div', { class: 'grid2' },
        field(['pitch', 'titolo'], { label: PITCH_FIELDS.preparazione[0].label, ph: PITCH_FIELDS.preparazione[0].ph, multiline: false }),
        select(['pitch', 'durata'], DURATE, { label: 'Quanto tempo avete', empty: `— scegli (di solito ${DURATA_STD} minuti) —` })),
      fieldsOf(['pitch'], PITCH_FIELDS.preparazione.slice(1)),
      live(() => {
        const n = contaParole(store.state.doc?.pitch?.messaggio);
        if (!n) return null;
        return h('p', { class: 'small ' + (n > MAX_PAROLE_MESSAGGIO ? 'pitch-warn' : 'muted') }, `Il messaggio ha ${n} parole${n > MAX_PAROLE_MESSAGGIO ? `: troppe, al massimo ${MAX_PAROLE_MESSAGGIO}` : ''}.`);
      }),

      sub('2 · L\'arco del pitch', 'otto momenti, nell\'ordine in cui li dite'),
      h('div', { class: 'pitch-arc' }, timingBar(), PITCH_BEATS.map((b, i) => beatCard(b, i, materials))),

      sub('3 · Coinvolgere la platea'),
      h('p', { class: 'small muted' }, 'Idee che funzionano: chiedere per alzata di mano chi ha vissuto il problema; far decidere alla sala il passo umano della demo («voi approvereste questa risposta?»); far proporre un caso dal pubblico e provarlo (solo se il prototipo è robusto!).'),
      fieldsOf(['pitch'], PITCH_FIELDS.coinvolgimento, { rows: 2 }),

      sub('4 · Le domande difficili', 'quelle che temete di più sono quelle da preparare'),
      h('div', { class: 'pitch-domande' }, DOMANDE_KEYS.map((k, i) => h('div', { class: 'grid2 pitch-domanda' },
        field(['pitch', 'domande', k, 'q'], { label: `Domanda ${i + 1}`, ph: i === 0 ? 'Es. «E se il modello sbaglia con una persona vera?»' : i === 1 ? 'Es. «Quanto costa, e chi lo paga?»' : 'Es. «Perché serve l\'AI? Non bastava un modulo fatto meglio?»', rows: 2 }),
        field(['pitch', 'domande', k, 'r'], { label: 'La vostra risposta', ph: 'Due frasi, con un fatto preso dai capitoli (un test, un numero, una scelta)', rows: 2 })))),

      sub('5 · La prova generale'),
      fieldsOf(['pitch'], PITCH_FIELDS.prova, { rows: 3 }),

      sub('6 · Sul palco'),
      h('div', { class: 'proto-launch' },
        h('button', { class: 'btn primary', type: 'button', onclick: openSlides }, '▶ Prova con le slide'),
        h('button', { class: 'btn', type: 'button', onclick: downloadSlides }, '⬇ Scarica le slide con il prototipo (.html)'),
        h('button', { class: 'btn', type: 'button', onclick: downloadApp }, '⬇ Solo il prototipo (.html)'),
        h('button', { class: 'btn', type: 'button', onclick: downloadScript }, '⬇ Copione (.md)'),
        h('button', { class: 'btn ghost', type: 'button', onclick: copyScript }, '⧉ Copia il copione'),
        h('p', { class: 'small muted' }, 'Le slide sono un solo file, con dentro anche il prototipo: si apre con un doppio clic, anche senza internet. Frecce o clic per andare avanti, ', h('b', {}, 'N'), ' per le note di chi parla, ',
          h('b', {}, 'T'), ' per azzerare il cronometro, ', h('b', {}, 'F'), ' per lo schermo intero, ', h('b', {}, 'D'), ' per la demo (Esc per tornare alle slide). Nella demo si sceglie chi risponde: simulazione, Ollama sul computer o Claude con una chiave. La barra gialla in basso è il tempo: diventa rossa quando sforate.'))),
    h('nav', { class: 'sec-nav' },
      h('a', { class: 'btn ghost', href: '#/verifica' }, '← Verifica finale'),
      h('a', { class: 'btn primary', href: '#/esporta' }, 'Avanti: Esporta →')));
}
