// Copia di sicurezza di TUTTI i dati di un'istanza di AIM-PRO Lab (anche online),
// senza toccare il server: legge le Task Force e la lavagna con il codice del corso
// e le salva in un file JSON sul vostro computer.
//
//   node scripts/backup.js https://vostra-app.up.railway.app CODICE_CORSO [cartella]
//
// Il file si può riaprire in locale (o rimettere in un database) con scripts/ripristina.js.

import fs from 'node:fs';
import path from 'node:path';

const [url, codice, cartella = 'backup'] = process.argv.slice(2);
if (!url || !codice) {
  console.error('Uso: node scripts/backup.js <indirizzo dell\'app> <codice del corso> [cartella]');
  process.exit(1);
}
const base = url.replace(/\/+$/, '');
const headers = { 'X-Codice-Corso': codice };

async function leggi(percorso) {
  const res = await fetch(`${base}/api/${percorso}`, { headers });
  if (res.status === 401 || res.status === 403) throw new Error('codice del corso non valido');
  if (!res.ok) throw new Error(`${percorso}: il server ha risposto ${res.status}`);
  return res.json();
}

try {
  const [groups, board] = await Promise.all([leggi('groups'), leggi('board')]);
  const ora = new Date();
  const stamp = ora.toISOString().slice(0, 16).replace('T', '-').replace(':', '');
  fs.mkdirSync(cartella, { recursive: true });
  const file = path.join(cartella, `aim-pro-lab-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify({ app: 'AIM-PRO Lab', creato: ora.toISOString(), da: base, groups, board }, null, 2));
  console.log(`✓ ${groups.length} Task Force e la lavagna salvate in ${file}`);
  for (const g of groups) console.log(`  - ${g.name}  (creata ${String(g.createdAt ?? g.created_at).slice(0, 16).replace("T", " ")}, ultima modifica ${String(g.updatedAt ?? g.updated_at).slice(0, 16).replace("T", " ")})`);
} catch (e) {
  console.error('✗ Copia non riuscita:', e.message);
  process.exit(1);
}
