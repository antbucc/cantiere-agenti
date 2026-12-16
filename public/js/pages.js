// Pagine fuori dal percorso: Task Force, Verifica del capitolo, Lavagna, Registro, Esporta.

import * as store from './store.js';
import { api, codes, request, mioModello } from './api.js';
import { h, live, KEEP, refreshLive, progressBar, toast, dialog } from './ui.js';
import {
  SECTIONS, SETTORI, BADGES, PUNTI_BADGE, MODELLI, items, completion, boardTotal, reusers,
} from './model.js';
import { workflowsOf, graphCheck, buildCatalog, usedIn } from './grafo-core.js';
import { addReusedAgent } from './sections.js';
import { pitchStatus } from './pitch-core.js';
import { downloadSlides, downloadScript } from './pitch.js';

const page = (title, lead, ...body) => h('article', { class: 'page' },
  h('header', { class: 'page-head' }, h('h1', {}, title), lead ? h('p', { class: 'lead' }, lead) : null),
  body);

/** Chiede il codice docente e lo salva nel browser. */
export async function unlockTeacher() {
  const res = await dialog({ title: 'Codice docente', body: 'Serve per modificare la lavagna e scaricare il libro intero.',
    fields: [{ key: 'codice', label: 'Codice', type: 'password', required: true }], ok: 'Sblocca' });
  if (!res) return false;
  try {
    await api.loginDocente(res.codice.trim());
    codes.docente = res.codice.trim();
    store.state.config.docente = true;
    toast('Modalità docente attiva.');
    return true;
  } catch (e) {
    toast(e.message, 'error');
    return false;
  }
}

// ---------------------------------------------------------------------------
// Task Force
// ---------------------------------------------------------------------------

export function taskforce() {
  const form = h('form', { class: 'card new-tf', onsubmit: async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    try {
      const g = await api.createGroup({ name: fd.get('name'), settore: fd.get('settore'), membri: fd.get('membri') });
      store.receiveGroup(g);
      store.setActive(g.id);
      location.hash = '#/s/scenario';
    } catch (err) { toast(err.message, 'error'); }
  } },
  h('h2', {}, 'Nuova Task Force'),
  h('label', { class: 'dlg-field' }, 'Nome della Task Force', h('input', { name: 'name', required: true, maxlength: 80, placeholder: 'Es. Le Sentinelle' })),
  h('label', { class: 'dlg-field' }, 'Settore', h('select', { name: 'settore' }, h('option', { value: '' }, '— scegli —'), SETTORI.map((s) => h('option', { value: s }, s)))),
  h('label', { class: 'dlg-field' }, 'Membri', h('input', { name: 'membri', placeholder: 'Solo i nomi, es. Anna, Luca, Sara' })),
  h('button', { class: 'btn primary', type: 'submit' }, 'Crea e inizia →'));

  return page('Task Force', 'Scegliete la vostra Task Force: tutti i membri possono scrivere insieme, i campi si salvano da soli.',
    live(() => {
      const groups = [...store.state.groups.values()];
      if (!groups.length) return h('p', { class: 'empty' }, 'Nessuna Task Force ancora: createne una qui sotto.');
      return h('div', { class: 'cards tf-list' }, groups.map((g) => {
        const c = completion(g.data);
        const active = g.id === store.state.activeId;
        return h('div', { class: 'card tf' + (active ? ' active' : '') },
          h('div', { class: 'tf-top' }, h('h3', {}, g.name), active ? h('span', { class: 'chip' }, 'attiva') : null),
          h('p', { class: 'muted' }, g.data.titolo || 'Parte senza titolo'),
          h('p', { class: 'small' }, [g.data.settore || 'Settore non indicato', g.data.membri].filter(Boolean).join(' · ')),
          h('div', { class: 'tf-progress' }, h('span', { class: 'mono' }, `${c.total}%`), progressBar(c.total)),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', onclick: () => { store.setActive(g.id); location.hash = '#/s/scenario'; } }, active ? 'Continua →' : 'Apri →'),
            store.state.config.docente ? h('button', { class: 'btn ghost danger', onclick: async () => {
              const ok = await dialog({ title: `Eliminare «${g.name}»?`, body: 'Il lavoro della Task Force e i punti in lavagna saranno cancellati definitivamente.', ok: 'Elimina' });
              if (ok) api.deleteGroup(g.id).then(() => store.removeGroup(g.id)).catch((e) => toast(e.message, 'error'));
            } }, 'Elimina') : null));
      }));
    }),
    form);
}

// ---------------------------------------------------------------------------
// Verifica del capitolo
// ---------------------------------------------------------------------------

export function verifica() {
  return page('Verifica finale', 'Tutto quello che manca prima di consegnare, capitolo per capitolo.',
    live(() => {
      const doc = store.state.doc;
      const c = completion(doc);
      const catalog = buildCatalog([...store.state.groups.values()]);
      const wfs = workflowsOf(doc);
      return [
        h('div', { class: 'summary-box' },
          h('div', {}, h('span', { class: 'big mono' }, `${c.total}%`), h('span', {}, ' completato')),
          h('div', {}, h('span', { class: 'big mono' }, `${c.complete}/${SECTIONS.length}`), h('span', {}, ' capitoli completi')),
          h('div', {}, h('span', { class: 'big mono' }, String(c.puntiPotenziali)), h('span', {}, ' punti di tappa potenziali'))),
        h('ul', { class: 'verify' }, SECTIONS.map((s) => {
          const st = c.sections[s.key];
          return h('li', { class: `day-${s.giorno} ${st.pct === 100 ? 'ok' : ''}` },
            h('a', { href: `#/s/${s.key}` }, h('span', { class: 'mono' }, s.short), ' ', s.titolo),
            h('span', { class: 'mono pct' }, `${st.pct}%`), progressBar(st.pct),
            st.warnings.length ? h('ul', { class: 'warn-list' }, st.warnings.map((w) => h('li', {}, w))) : h('p', { class: 'ok-text' }, '✓ Completa'));
        })),
        wfs.length ? wfs.map((wf) => {
          const res = graphCheck(wf, { doc, catalog, groupId: store.state.activeId });
          return h('div', { class: 'plan ' + (res.ok ? 'ok' : '') }, h('h3', {}, `Verifica del grafo · «${wf.nome || 'Workflow'}» (Capitolo 7)`),
            h('ul', {}, res.checks.map((k) => h('li', { class: k.ok ? 'ok' : 'ko' }, h('span', { class: 'mark' }, k.ok ? '✓' : '✕'), k.label, k.detail ? h('small', {}, ' — ' + k.detail) : null))));
        }) : h('div', { class: 'plan' }, h('h3', {}, 'Verifica del grafo (Capitolo 7)'), h('p', {}, 'Nessun workflow ancora.')),
      ];
    }),
    live(() => {
      const st = pitchStatus(store.state.doc);
      return h('div', { class: 'plan pitch-verify' + (st.pct === 100 ? ' ok' : '') },
        h('h3', {}, `Il pitch · ${st.pct}%`),
        h('p', { class: 'small muted' }, 'Non fa parte del libro e non conta nel completamento: è il racconto del progetto davanti alla platea.'),
        st.warnings.length ? h('ul', { class: 'warn-list' }, st.warnings.map((w) => h('li', {}, w))) : h('p', { class: 'ok-text' }, '✓ Pronto'));
    }),
    h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/esporta' }, 'Vai all\'export →'), h('a', { class: 'btn', href: '#/s/pitch' }, '★ Prepara il pitch →')));
}

// ---------------------------------------------------------------------------
// Lavagna
// ---------------------------------------------------------------------------

const PUNTI = [['tappe', 'Tappe'], ['quiz', 'Quiz'], ['revisione', 'Revisione'], ['consiglio', 'Consiglio']];
const saveTimers = new Map();

/** Aggiorna la riga della lavagna partendo dallo stato attuale (non da quello del render). */
function saveBoard(groupId, change) {
  const cur = store.state.board.get(groupId) || { punti: {}, badges: [] };
  const b = { punti: { ...cur.punti, ...(change.punti || {}) }, badges: change.badges || cur.badges || [] };
  store.receiveBoard({ group_id: groupId, ...b });
  clearTimeout(saveTimers.get(groupId));
  saveTimers.set(groupId, setTimeout(() => api.setBoard(groupId, b).catch((e) => toast(e.message, 'error')), 500));
}

export function lavagna(rerender) {
  const editable = store.state.config.docente;
  return page('Lavagna', `Classifica delle Task Force. Totale = punti + ${PUNTI_BADGE} per badge. ${editable ? '' : 'Solo il docente può modificarla.'}`,
    editable ? null : h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async () => { if (await unlockTeacher()) rerender(); } }, '🔒 Sblocca con codice docente')),
    live(() => {
      const rows = [...store.state.groups.values()].map((g) => {
        const b = store.state.board.get(g.id) || { punti: {}, badges: [] };
        return { g, b, total: boardTotal(b), pot: completion(g.data).puntiPotenziali };
      }).sort((x, y) => y.total - x.total || x.g.name.localeCompare(y.g.name));
      if (!rows.length) return h('p', { class: 'empty' }, 'Nessuna Task Force.');
      // Se il docente sta scrivendo in un campo, non ridisegniamo la tabella
      if (editable && document.activeElement?.matches?.('.board input')) return KEEP;
      return h('div', { class: 'table-wrap' }, h('table', { class: 'board' },
        h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Task Force'), PUNTI.map(([, l]) => h('th', { class: 'num' }, l)), h('th', {}, 'Badge'), h('th', { class: 'num' }, 'Totale'))),
        h('tbody', {}, rows.map(({ g, b, total, pot }, i) => h('tr', {},
          h('td', { class: 'mono rank' }, String(i + 1)),
          h('td', { 'data-label': 'Task Force' }, h('b', {}, g.name), h('div', { class: 'small muted' }, g.data.settore || '')),
          PUNTI.map(([k, l]) => h('td', { class: 'num', 'data-label': l },
            editable
              ? h('input', { type: 'number', class: 'mono', value: b.punti?.[k] ?? 0, min: -99, max: 999, oninput: (e) => saveBoard(g.id, { punti: { [k]: Number(e.target.value) || 0 } }), onblur: () => setTimeout(refreshLive) })
              : h('span', { class: 'mono' }, String(b.punti?.[k] ?? 0)),
            k === 'tappe' ? h('small', { class: 'pot', title: '10 punti per ogni capitolo completo' }, `potenziali ${pot}`) : null)),
          h('td', { 'data-label': 'Badge' }, h('div', { class: 'badges' }, BADGES.map((badge) => {
            const on = b.badges?.includes(badge);
            if (!editable) return on ? h('span', { class: 'badge on' }, badge) : null;
            return h('button', { class: 'badge' + (on ? ' on' : ''), type: 'button', 'aria-pressed': on, onclick: () => {
              const cur = store.state.board.get(g.id)?.badges || [];
              saveBoard(g.id, { badges: cur.includes(badge) ? cur.filter((x) => x !== badge) : [...cur, badge] });
              document.activeElement?.blur?.(); // esce dal campo numerico, così la tabella si aggiorna
              refreshLive();
            } }, badge);
          }))),
          h('td', { class: 'num total mono', 'data-label': 'Totale' }, String(total)))))));
    }));
}

// ---------------------------------------------------------------------------
// Registro degli agenti
// ---------------------------------------------------------------------------

export function registro() {
  const filter = h('input', { type: 'search', placeholder: 'Cerca per nome, ruolo o Task Force…', class: 'search' });
  const body = live(() => {
    const q = filter.value.trim().toLowerCase();
    const rows = [...store.state.groups.values()].flatMap((g) => items(g.data.agents).map((a) => ({ a, g })))
      .filter(({ a, g }) => !q || [a.nome, a.ruolo, g.name].join(' ').toLowerCase().includes(q));
    if (!rows.length) return h('p', { class: 'empty' }, 'Nessun agente.');
    const groups = [...store.state.groups.values()];
    const mine = items(store.state.doc?.agents);
    const useCell = (a, g) => {
      if (!store.state.doc) return h('span', { class: 'small muted' }, 'scegliete una Task Force');
      if (g.id === store.state.activeId) return h('span', { class: 'small muted' }, 'vostro');
      if (mine.some((m) => m.origine?.agentId === a.id)) return h('span', { class: 'chip' }, '✓ già nella vostra parte');
      return h('button', { class: 'btn small-btn', onclick: () => { if (addReusedAgent(g.id, a.id)) location.hash = '#/s/agents'; } }, '♻ Usa nella nostra parte');
    };
    return h('div', { class: 'table-wrap' }, h('table', { class: 'registry' },
      h('thead', {}, h('tr', {}, ['Agente', 'Ruolo', 'Task Force', 'Modello', 'Socratico', 'Precondizioni → effetti', 'Nei workflow', 'Riusato da', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, rows.map(({ a, g }) => h('tr', {},
        h('td', { 'data-label': 'Agente' }, h('b', {}, a.nome || '—'),
          a.origine ? h('div', { class: 'small muted' }, `♻ da ${a.origine.nome || 'agente'} di «${a.origine.groupName}»`) : null),
        h('td', { 'data-label': 'Ruolo' }, a.ruolo || '—'),
        h('td', { 'data-label': 'Task Force' }, g.name),
        h('td', { 'data-label': 'Modello' }, MODELLI[a.modello] || '—'),
        h('td', { 'data-label': 'Socratico' }, a.socratico ? h('span', { class: 'chip soc' }, 'socratico') : '—'),
        h('td', { 'data-label': 'Precondizioni → effetti', class: 'pe' }, h('span', {}, a.precond || '…'), h('span', { class: 'arrow' }, ' → '), h('span', {}, a.effetti || '…')),
        h('td', { 'data-label': 'Nei workflow' }, usedIn(groups, g.id, a.id).map(({ group, wf }) => `«${wf.nome || 'Workflow'}»${group.id === g.id ? '' : ` (${group.name})`}`).join(', ') || '—'),
        h('td', { 'data-label': 'Riusato da' }, reusers(groups, a.id).join(', ') || '—'),
        h('td', {}, useCell(a, g)))))));
  });
  filter.addEventListener('input', refreshLive);
  return page('Registro degli agenti', 'Tutti gli agenti di tutte le Task Force. Potete riusarne uno nella vostra parte: è una copia da adattare, con la provenienza.', filter, body);
}

// ---------------------------------------------------------------------------
// Esporta
// ---------------------------------------------------------------------------

/** Scarica un export (testo o binario) con gli header di autenticazione. */
async function download(path, filename, btn) {
  const label = btn?.textContent;
  if (btn) { btn.disabled = true; if (/\.pdf$/.test(filename)) btn.textContent = 'Compilo il PDF…'; }
  try {
    const res = await request('GET', path, undefined, { raw: true });
    const url = URL.createObjectURL(await res.blob());
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    toast(e.message.split('\n')[0], 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

async function copy(path, what) {
  try { await navigator.clipboard.writeText(await api.exportText(path)); toast(`${what} copiato negli appunti.`); } catch (e) { toast('Copia non riuscita: ' + e.message, 'error'); }
}

/**
 * "Apri in Overleaf": invia il .tex a overleaf.com, che crea un nuovo progetto.
 * Il contenuto lascia il computer solo con questo clic esplicito.
 */
async function openInOverleaf(path, name, btn) {
  btn.disabled = true;
  try {
    const texSrc = await api.exportText(path);
    const form = h('form', { method: 'POST', action: 'https://www.overleaf.com/docs', target: '_blank', hidden: true },
      h('input', { type: 'hidden', name: 'encoded_snip', value: encodeURIComponent(texSrc) }),
      h('input', { type: 'hidden', name: 'snip_name', value: name }),
      h('input', { type: 'hidden', name: 'engine', value: 'pdflatex' }));
    document.body.append(form);
    form.submit();
    form.remove();
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

const fileSlug = (s) => String(s || 'capitolo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

/** I pulsanti di export per un capitolo o per il libro. */
function exportBlock(base, fileBase, overleafName, what) {
  const pdf = store.state.config.pdf;
  const btn = (cls, text, onclick, title) => h('button', { class: `btn ${cls}`, type: 'button', title, onclick: (e) => onclick(e.currentTarget) }, text);
  return h('div', { class: 'export-grid' },
    h('div', { class: 'export-row' },
      h('div', { class: 'fmt' }, h('b', {}, 'PDF'), h('small', {}, pdf ? 'impaginato, pronto da leggere o stampare' : 'non disponibile su questo server')),
      pdf ? h('div', { class: 'row' }, btn('primary', '⬇ Scarica il PDF', (b) => download(`${base}.pdf`, `${fileBase}.pdf`, b))) : h('span', { class: 'small muted' }, 'Compilatelo su Overleaf con il progetto qui sotto.')),
    h('div', { class: 'export-row' },
      h('div', { class: 'fmt' }, h('b', {}, 'LaTeX per Overleaf'), h('small', {}, 'progetto con main.tex, preambolo, la cartella capitoli/ e i loghi; si compila con pdfLaTeX')),
      h('div', { class: 'row' },
        btn('primary', '⬇ Progetto Overleaf (.zip)', (b) => download(`${base}.zip`, `${fileBase}.zip`, b), 'Su Overleaf: New Project → Upload Project'),
        btn('', '↗ Apri in Overleaf', (b) => openInOverleaf(`${base}.tex`, overleafName, b), 'Crea un nuovo progetto su overleaf.com con questo contenuto'),
        btn('', '⬇ .tex (file unico)', (b) => download(`${base}.tex`, `${fileBase}.tex`, b)),
        btn('ghost', '⧉ Copia LaTeX', () => copy(`${base}.tex`, 'LaTeX')))),
    h('div', { class: 'export-row' },
      h('div', { class: 'fmt' }, h('b', {}, 'Markdown'), h('small', {}, 'testo semplice, per wiki, pandoc, documenti condivisi')),
      h('div', { class: 'row' },
        btn('', '⬇ .md', (b) => download(`${base}.md`, `${fileBase}.md`, b)),
        btn('ghost', '⧉ Copia Markdown', () => copy(`${base}.md`, what)))));
}

// ---- Dati del corso (solo docente): copia completa e ripristino

const oggi = () => new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '');
const quando = (iso) => (iso ? new Date(iso).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' }) : 'data sconosciuta');

async function caricaDati(file, rerender) {
  let copia;
  try {
    copia = JSON.parse(await file.text());
  } catch {
    return toast('Il file non è leggibile: serve una copia .json scaricata da qui.', 'error');
  }
  if (!copia || !Array.isArray(copia.groups)) return toast('Questo file non è una copia dei dati di AIM-PRO Lab.', 'error');
  const attuali = store.state.groups;
  const nuove = copia.groups.filter((g) => !attuali.has(g.id));
  const uguali = copia.groups.filter((g) => attuali.has(g.id));
  const fuori = [...attuali.values()].filter((g) => !copia.groups.some((x) => x.id === g.id));
  const elenco = (l) => l.map((g) => `«${g.name}»`).join(', ');
  const res = await dialog({
    title: 'Caricare questi dati?',
    body: [
      `Copia del ${quando(copia.creato)}: ${copia.groups.length} Task Force.`,
      nuove.length ? `Nuove (si aggiungono): ${elenco(nuove)}.` : '',
      uguali.length ? `Già presenti (vengono SOSTITUITE dalla copia): ${elenco(uguali)}.` : '',
      fuori.length ? `Qui ma non nella copia: ${elenco(fuori)}.` : '',
      'Prima di caricare, il server salva da solo una copia di come è adesso.',
    ].filter(Boolean).join('\n\n'),
    fields: [{ key: 'modo', label: 'Cosa fare con le Task Force che non sono nella copia', required: true, value: 'unisci',
      options: { unisci: 'Lasciarle come sono (consigliato)', sostituisci: 'Eliminarle: restano solo quelle della copia' } }],
    ok: 'Carica i dati',
  });
  if (!res) return;
  if (res.modo === 'sostituisci' && fuori.length) {
    const ok = await dialog({ title: `Eliminare ${fuori.length} Task Force?`, body: `${elenco(fuori)} verranno eliminate. Restano recuperabili solo dalla copia automatica sul server.`, ok: 'Sì, elimina' });
    if (!ok) return;
  }
  try {
    const r = await request('POST', `api/ripristino?modo=${res.modo}`, copia);
    await store.loadAll();
    toast(`Dati caricati: ${r.aggiunte} Task Force aggiunte, ${r.sostituite} sostituite${r.eliminate.length ? `, ${r.eliminate.length} eliminate` : ''}.`);
    rerender();
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function aggiungiEsempi(btn) {
  btn.disabled = true;
  try {
    const r = await request('POST', 'api/esempi', {});
    await store.loadAll();
    toast(r.aggiunte.length ? `Aggiunte: ${r.aggiunte.join(', ')}.` : 'Gli esempi ci sono già tutti: nessuna modifica.');
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

/**
 * La chiave API propria (facoltativa), per chi vuole usare il proprio account invece di quello del corso.
 * Resta in questo browser: il server la riceve con le richieste al modello e non la salva.
 */
function miaChiave() {
  const cfg = store.state.config.modello || {};
  const fornitori = cfg.fornitori || {};
  const attuale = mioModello.get();
  const stato = h('p', { class: 'small' });
  const esito = h('p', { class: 'small', 'aria-live': 'polite' });
  const togli = h('button', { class: 'btn ghost danger', type: 'button' }, 'Togli la mia chiave');
  const descrivi = () => {
    const m = mioModello.get();
    togli.hidden = !m;
    const corso = store.state.config.socratico?.attivo && !m ? `il modello del corso (${store.state.config.socratico.model})` : 'nessun modello: Maia usa le schede e il glossario';
    stato.replaceChildren(m
      ? h('span', {}, h('b', {}, `In uso: la vostra chiave · ${fornitori[m.fornitore]?.nome || m.fornitore} · ${m.modello || fornitori[m.fornitore]?.modello || ''}`),
        cfg.propria === 'non valida' ? h('span', { class: 'danger' }, ' (non valida: si usa quella del corso)') : '')
      : h('span', {}, h('b', {}, 'In uso: '), corso));
  };
  const sel = h('select', {}, Object.entries(fornitori).map(([k, f]) => h('option', { value: k, selected: k === (attuale?.fornitore || 'anthropic') }, f.nome)));
  const chiave = h('input', { type: 'password', autocomplete: 'off', spellcheck: false });
  const modello = h('input', { type: 'text', spellcheck: false });
  const link = h('a', { target: '_blank', rel: 'noopener' });
  const aggiorna = () => {
    const f = fornitori[sel.value] || {};
    const stesso = attuale?.fornitore === sel.value;
    chiave.value = '';
    chiave.placeholder = stesso ? 'salvata in questo browser: lasciate vuoto per tenerla' : (f.chiave || 'la vostra chiave API');
    modello.value = stesso && attuale.modello ? attuale.modello : f.modello || '';
    link.hidden = !f.console;
    if (f.console) { link.href = f.console; link.textContent = 'Dove si crea la chiave →'; }
  };
  sel.addEventListener('change', aggiorna);
  aggiorna();
  descrivi();
  const leggi = () => ({ fornitore: sel.value, chiave: chiave.value.trim() || (attuale?.fornitore === sel.value ? attuale.chiave : ''), modello: modello.value.trim() });
  const salva = async (e) => {
    const m = leggi();
    if (!m.chiave) { esito.className = 'small danger'; esito.textContent = '✗ Incollate la chiave API.'; return; }
    const btn = e.currentTarget; btn.disabled = true;
    const prima = mioModello.get();
    mioModello.set(m); // la prova usa gli header: la mettiamo, e se non funziona la togliamo
    esito.className = 'small muted'; esito.textContent = 'Provo la chiave…';
    try {
      const r = await request('POST', 'api/modello/mio/prova');
      esito.className = 'small'; esito.textContent = `✓ Funziona: ${r.modello} risponde in ${(r.ms / 1000).toFixed(1)} s. Da ora Maia, le bozze e il prototipo usano la vostra chiave in questo browser.`;
      await store.reloadConfig(); descrivi(); toast('La vostra chiave è attiva.');
    } catch (err) {
      mioModello.set(prima);
      esito.className = 'small danger'; esito.textContent = `✗ ${err.message}. La chiave non è stata salvata.`;
    } finally { btn.disabled = false; }
  };
  togli.addEventListener('click', async () => {
    mioModello.set(null); aggiorna(); esito.textContent = '';
    await store.reloadConfig().catch(() => {}); descrivi(); toast('Si torna al modello del corso.');
  });
  return h('div', { class: 'card' },
    h('h2', {}, 'La vostra chiave API ', h('small', { class: 'muted' }, '(facoltativa)')),
    h('p', { class: 'small muted' }, 'Se avete un account con un fornitore di AI potete usare la vostra chiave: Maia, le «Bozze con AI» e il prototipo useranno il vostro modello e il vostro credito. Senza, si usa il modello del corso. La chiave resta solo in questo browser: il server la usa per ogni richiesta e non la salva. Non usatela su un computer condiviso.'),
    stato,
    h('div', { class: 'grid2' },
      h('div', { class: 'field' }, h('label', {}, 'Fornitore'), sel),
      h('div', { class: 'field' }, h('label', {}, 'Modello'), modello)),
    h('div', { class: 'field' }, h('label', {}, 'Chiave API ', link), chiave),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: salva }, 'Prova e usa la mia chiave'), togli),
    esito);
}

/**
 * Il modello AI del corso (solo docente): fornitore, chiave API e modello.
 * Vale per Maia, le «Bozze con AI» e il prototipo collegato al modello.
 * La chiave si scrive ma non si rilegge: il server la restituisce solo mascherata.
 */
function modelloAI() {
  const box = h('div', { class: 'card teacher' }, h('h2', {}, 'Modello AI'), h('p', { class: 'small muted' }, 'Caricamento…'));
  request('GET', 'api/modello').then(({ fornitori, attuale }) => box.replaceChildren(...modelloForm(fornitori, attuale)))
    .catch((e) => box.replaceChildren(h('h2', {}, 'Modello AI'), h('p', { class: 'small muted' }, e.message)));
  return box;
}

function modelloForm(fornitori, attuale) {
  const stato = h('p', { class: 'small' });
  const togliBtn = h('button', { class: 'btn ghost danger', type: 'button', title: 'Cancella la chiave salvata qui e usa le variabili d\'ambiente del server' }, 'Togli la chiave');
  const descrivi = (a) => {
    togliBtn.hidden = a.origine !== 'docente';
    stato.replaceChildren(...(a.origine === 'nessuno'
      ? [h('b', {}, 'Nessun modello collegato. '), 'Maia, le bozze e il prototipo lavorano senza AI (guida a domande fisse, simulazione).']
      : [h('b', {}, `In uso: ${a.nome} · ${a.modello}`), a.chiave ? ` · chiave ${a.chiave}` : '',
        h('span', { class: 'muted' }, a.origine === 'server' ? ' (dalle variabili d\'ambiente del server)' : ' (scelto qui dal docente)')]));
  };
  descrivi(attuale);
  const iniziale = attuale.origine === 'docente' ? attuale.fornitore : 'anthropic';
  const sel = h('select', {}, Object.entries(fornitori).map(([k, f]) => h('option', { value: k, selected: k === iniziale }, f.nome)));
  const chiave = h('input', { type: 'password', autocomplete: 'off', spellcheck: false });
  const modello = h('input', { type: 'text', spellcheck: false });
  const url = h('input', { type: 'url', spellcheck: false });
  const urlField = h('div', { class: 'field' }, h('label', {}, 'Indirizzo del servizio ', h('small', {}, 'compatibile OpenAI, es. http://localhost:11434/v1')), url);
  const link = h('a', { target: '_blank', rel: 'noopener' });
  const esito = h('p', { class: 'small', 'aria-live': 'polite' });
  const aggiorna = (primo = false) => {
    const f = fornitori[sel.value];
    const stesso = attuale.origine === 'docente' && attuale.fornitore === sel.value;
    chiave.value = '';
    chiave.placeholder = stesso ? `salvata (${attuale.chiave || 'nessuna'}): lasciate vuoto per tenerla` : (f.chiave || (sel.value === 'compatibile' ? 'facoltativa' : 'la chiave API'));
    modello.value = stesso ? attuale.modello : f.modello;
    modello.placeholder = f.modello || 'es. qwen3:8b';
    url.value = stesso ? attuale.baseUrl : f.baseUrl;
    urlField.hidden = sel.value !== 'compatibile';
    link.hidden = !f.console;
    if (f.console) { link.href = f.console; link.textContent = 'Dove si crea la chiave →'; }
    if (!primo) esito.textContent = '';
  };
  sel.addEventListener('change', () => aggiorna());
  aggiorna(true);
  const corpo = () => ({ fornitore: sel.value, chiave: chiave.value.trim(), modello: modello.value.trim(), baseUrl: sel.value === 'compatibile' ? url.value.trim() : '' });
  const occupato = async (btn, fn) => { btn.disabled = true; try { await fn(); } finally { btn.disabled = false; } };
  const prova = (e) => occupato(e.currentTarget, async () => {
    esito.className = 'small muted'; esito.textContent = 'Provo a chiamare il modello…';
    try {
      const r = await request('POST', 'api/modello/prova', corpo());
      esito.className = 'small'; esito.textContent = `✓ ${r.modello} risponde in ${(r.ms / 1000).toFixed(1)} s: «${r.testo}»`;
    } catch (err) { esito.className = 'small danger'; esito.textContent = `✗ ${err.message}`; }
  });
  const salva = (e) => occupato(e.currentTarget, async () => {
    try {
      const r = await request('PUT', 'api/modello', corpo());
      attuale = r.attuale; descrivi(attuale); aggiorna(true);
      esito.className = 'small'; esito.textContent = '✓ Salvato: da ora Maia, le bozze e il prototipo usano questo modello.';
      toast('Modello AI salvato.');
    } catch (err) { esito.className = 'small danger'; esito.textContent = `✗ ${err.message}`; }
  });
  const togli = (e) => occupato(e.currentTarget, async () => {
    const r = await request('DELETE', 'api/modello');
    attuale = r.attuale; descrivi(attuale); aggiorna();
    toast('Chiave rimossa: si torna alle impostazioni del server.');
  });
  togliBtn.addEventListener('click', togli);
  return [
    h('h2', {}, 'Modello AI'),
    h('p', { class: 'small muted' }, 'Il modello che usano Maia, le «Bozze con AI» e il prototipo «con un modello vero», per tutte le Task Force. Scegliete il fornitore e incollate la chiave API: resta sul server, non si può rileggere e non entra nella copia dei dati. I testi su cui lavorano gli studenti vengono inviati al fornitore scelto: ditelo al corso e chiedete di non scrivere dati personali reali.'),
    stato,
    h('div', { class: 'grid2' },
      h('div', { class: 'field' }, h('label', {}, 'Fornitore'), sel),
      h('div', { class: 'field' }, h('label', {}, 'Modello ', h('small', {}, 'il nome esatto, come lo scrive il fornitore')), modello)),
    h('div', { class: 'field' }, h('label', {}, 'Chiave API ', link), chiave),
    urlField,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: salva }, 'Salva'),
      h('button', { class: 'btn', type: 'button', onclick: prova }, '▶ Prova la connessione'),
      togliBtn),
    esito,
  ];
}

function datiCorso(rerender) {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true,
    onchange: (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) caricaDati(f, rerender); } });
  return h('div', { class: 'card teacher' },
    h('h2', {}, 'Dati del corso'),
    h('p', { class: 'small muted' }, 'Tutte le Task Force (ogni capitolo, agenti, prompt con le versioni, workflow) e la lavagna, in un file .json. Scaricatelo prima di ogni aggiornamento dell\'app e a fine giornata; caricatelo per ripristinare i dati o per spostarli su un altro server.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: (e) => download('api/backup', `aim-pro-lab-${oggi()}.json`, e.currentTarget) }, '⬇ Scarica tutti i dati'),
      h('button', { class: 'btn', type: 'button', onclick: () => input.click() }, '⬆ Carica dati da un file…'),
      h('button', { class: 'btn ghost', type: 'button', title: 'Onboarding (a metà), Orientamento e Segnalazioni (completi): aggiunge solo quelli che mancano', onclick: (e) => aggiungiEsempi(e.currentTarget) }, '＋ Aggiungi le Task Force d\'esempio'),
      input),
    h('p', { class: 'small muted' }, `Ora: ${store.state.groups.size} Task Force. Il file contiene il lavoro e i nomi dei gruppi: conservatelo con cura e non pubblicatelo.`));
}

let previewFmt = 'md';

export function esporta(rerender) {
  const g = store.activeGroup();
  const docente = store.state.config.docente;
  const base = g ? `api/export/${encodeURIComponent(g.id)}` : null;
  const pre = h('pre', { class: 'md-preview' }, 'Caricamento…');
  const loadPreview = () => { if (base) api.exportText(`${base}.${previewFmt}`).then((t) => { pre.textContent = t; }).catch((e) => { pre.textContent = e.message; }); };
  loadPreview();
  const tabs = h('div', { class: 'seg' }, [['md', 'Markdown'], ['tex', 'LaTeX']].map(([f, l]) => h('button', { type: 'button', class: previewFmt === f ? 'on' : '',
    onclick: (e) => { previewFmt = f; tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); loadPreview(); } }, l)));

  return page('Esporta', 'Il vostro lavoro in PDF, in LaTeX per Overleaf o in Markdown.',
    g ? h('div', { class: 'card' },
      h('h2', {}, 'La vostra parte del libro'),
      h('p', { class: 'small muted' }, `«${g.data.titolo || g.name}»: il capitolo della Task Force ${g.name}, in sei sezioni, con copertina AIM-PRO e i prompt in fondo.`),
      exportBlock(base, `parte-${fileSlug(g.name)}`, `AIM-PRO Lab - ${g.name}`, 'Testo'))
      : h('p', { class: 'empty' }, 'Scegliete prima una Task Force.'),
    g ? h('div', { class: 'card' },
      h('h2', {}, 'Il vostro pitch'),
      h('p', { class: 'small muted' }, `Le slide e il copione per raccontare il progetto alla platea (${pitchStatus(g.data).pct}% pronto). Non entrano nel libro.`),
      h('div', { class: 'export-grid' }, h('div', { class: 'export-row' },
        h('div', { class: 'fmt' }, h('b', {}, 'Slide e copione'), h('small', {}, 'slide in un file .html (doppio clic; N per le note, T per il cronometro) e copione in Markdown')),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'button', onclick: downloadSlides }, '⬇ Slide (.html)'),
          h('button', { class: 'btn', type: 'button', onclick: downloadScript }, '⬇ Copione (.md)'),
          h('a', { class: 'btn ghost', href: '#/s/pitch' }, 'Apri il pitch →')))))
      : null,
    h('div', { class: 'card teacher' },
      h('h2', {}, 'Libro intero'),
      h('p', { class: 'small muted' }, 'Il libro del corso, nello stile AIM-PRO: una parte per settore, un capitolo per Task Force; in appendice il registro degli agenti e i prompt completi.'),
      docente
        ? exportBlock('api/export/book', 'libro-agenti-al-lavoro', 'Agenti al Lavoro - libro', 'Libro')
        : h('button', { class: 'btn', onclick: async () => { if (await unlockTeacher()) rerender(); } }, '🔒 Sblocca con codice docente')),
    store.state.config.modello?.fornitori ? miaChiave() : null,
    docente ? modelloAI() : null,
    docente ? datiCorso(rerender) : null,
    g ? h('div', { class: 'row' }, h('h2', { class: 'sub', style: 'margin:0' }, 'Anteprima'), tabs) : null,
    g ? pre : null);
}
