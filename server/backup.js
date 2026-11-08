// Copia e ripristino di TUTTI i dati del corso (solo docente).
//
// La copia è un file JSON: { app, formato, creato, groups: [...], board: [...] },
// lo stesso formato di scripts/backup.js. Il ripristino:
//   - "unisci":      le Task Force del file sostituiscono quelle con lo stesso id,
//                    quelle nuove si aggiungono, le altre restano come sono;
//   - "sostituisci": alla fine restano SOLO le Task Force del file.
// Gli id restano quelli del file (servono ai riferimenti tra agenti del catalogo)
// e anche le date di creazione. Tutto avviene in una transazione: o tutto o niente.

import { isPlainObject } from '../public/js/merge.js';

export const FORMATO = 1;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** La copia completa, pronta da scaricare. */
export function makeBackup(store, ora = new Date()) {
  return { app: 'AIM-PRO Lab', formato: FORMATO, creato: ora.toISOString(), groups: store.listGroups(), board: store.listBoard() };
}

/** Controlla un file di copia; restituisce { groups, board } puliti o lancia un errore leggibile. */
export function parseBackup(obj) {
  const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  if (!isPlainObject(obj) || !Array.isArray(obj.groups)) fail('Questo file non è una copia dei dati di AIM-PRO Lab.');
  if (obj.formato && obj.formato > FORMATO) fail('La copia viene da una versione più nuova di AIM-PRO Lab: aggiornate prima l\'app.');
  const seen = new Set();
  const groups = obj.groups.map((g, i) => {
    if (!isPlainObject(g)) fail(`Task Force n. ${i + 1}: non valida.`);
    const name = typeof g.name === 'string' ? g.name.trim().slice(0, 80) : '';
    if (!ID.test(String(g.id || ''))) fail(`Task Force n. ${i + 1}: id non valido.`);
    if (!name) fail(`Task Force n. ${i + 1}: manca il nome.`);
    if (!isPlainObject(g.data)) fail(`Task Force «${name}»: mancano i dati.`);
    if (seen.has(g.id)) fail(`Task Force «${name}»: id ripetuto nel file.`);
    seen.add(g.id);
    const date = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
    return { id: g.id, name, data: g.data, createdAt: date(g.created_at ?? g.createdAt), updatedAt: date(g.updated_at ?? g.updatedAt) };
  });
  const board = (Array.isArray(obj.board) ? obj.board : [])
    .filter((b) => isPlainObject(b) && seen.has(b.group_id))
    .map((b) => ({ group_id: b.group_id, punti: isPlainObject(b.punti) ? b.punti : {}, badges: Array.isArray(b.badges) ? b.badges.filter((x) => typeof x === 'string') : [] }));
  return { groups, board, creato: typeof obj.creato === 'string' ? obj.creato : null };
}

/**
 * Rimette i dati di una copia nel database, in una transazione.
 * @returns { aggiunte, sostituite, eliminate: [id], gruppi: [id] }
 */
export function restoreBackup(store, backup, { modo = 'unisci' } = {}) {
  const { groups, board } = parseBackup(backup);
  const ids = new Set(groups.map((g) => g.id));
  const out = { aggiunte: 0, sostituite: 0, eliminate: [], gruppi: [...ids] };
  store.db.transaction(() => {
    if (modo === 'sostituisci') {
      for (const g of store.listGroups()) if (!ids.has(g.id)) { store.deleteGroup(g.id); out.eliminate.push(g.id); }
    }
    for (const g of groups) {
      if (store.getGroup(g.id)) { store.deleteGroup(g.id); out.sostituite += 1; } else out.aggiunte += 1;
      store.insertGroupRaw(g);
    }
    for (const b of board) store.setBoard(b.group_id, { punti: b.punti, badges: b.badges });
  })();
  return out;
}
