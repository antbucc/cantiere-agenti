// Rimette in un database SQLite i dati di una copia (quella scaricata dal docente in
// «Esporta → Dati del corso», o fatta con scripts/backup.js). Stessa logica del
// pulsante «Carica dati» dell'app: gli id e le date restano quelli della copia.
//
//   node scripts/ripristina.js backup/aim-pro-lab-….json [file del database] [--sostituisci]
//
// Predefinito: database locale (data/cantiere.sqlite), modalità «unisci» (le Task Force
// con lo stesso id vengono sostituite, le altre restano). Con --sostituisci restano
// solo quelle della copia.

import fs from 'node:fs';
import { openDb, defaultDbFile } from '../server/db.js';
import { restoreBackup } from '../server/backup.js';

const args = process.argv.slice(2);
const modo = args.includes('--sostituisci') ? 'sostituisci' : 'unisci';
const [file, dbFile = defaultDbFile()] = args.filter((a) => !a.startsWith('--'));
if (!file) {
  console.error('Uso: node scripts/ripristina.js <copia .json> [file del database] [--sostituisci]');
  process.exit(1);
}
const store = openDb(dbFile);
try {
  const r = restoreBackup(store, JSON.parse(fs.readFileSync(file, 'utf8')), { modo });
  console.log(`✓ In ${dbFile}: ${r.aggiunte} Task Force aggiunte, ${r.sostituite} sostituite${r.eliminate.length ? `, ${r.eliminate.length} eliminate` : ''}.`);
} catch (e) {
  console.error('✗', e.message);
  process.exitCode = 1;
} finally {
  store.db.close();
}
