// Capitolo 8 · Prototipo: il codice generato dal workflow è Python valido, si
// esegue in simulazione e finisce nel libro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { protoPython, protoReadiness, protoFileName } from '../public/js/prototipo.js';
import { sectionStatus, emptyDoc } from '../public/js/model.js';
import { guideSteps } from '../public/js/guida.js';
import { groupToMarkdown } from '../server/export.js';
import { groupToLatex } from '../server/latex.js';
import { EXAMPLES } from '../scripts/seed.js';

const groups = EXAMPLES.map(({ id, name, data }) => ({ id, name, data }));
const ori = groups.find((g) => g.id === 'esempio-orientamento');
const onb = groups.find((g) => g.id === 'esempio-onboarding');
const python = spawnSync('python3', ['--version']).status === 0;

function run(code, stdin, args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-'));
  fs.writeFileSync(path.join(dir, 'p.py'), code);
  const r = spawnSync('python3', ['p.py', ...args], { cwd: dir, input: stdin, encoding: 'utf8', env: { ...process.env, ANTHROPIC_API_KEY: '' } });
  const registro = fs.existsSync(path.join(dir, 'registro-esecuzione.md')) ? fs.readFileSync(path.join(dir, 'registro-esecuzione.md'), 'utf8') : '';
  fs.rmSync(dir, { recursive: true, force: true });
  return { ...r, registro };
}

test('il prototipo contiene agenti con il loro prompt, nodi in ordine e frecce del grafo', () => {
  const r = protoPython(ori, { groups });
  assert.equal(r.nomeFile, 'prototipo-esempio-orientamento.py');
  assert.match(r.codice, /^#!\/usr\/bin\/env python3\n"""Prototipo · Lo sportello che fa domande/);
  assert.match(r.codice, /"informatore": \{\n {8}"nome": "Informatore",/);
  assert.match(r.codice, /"prompt": """\\\nSei l'Informatore della segreteria/);
  assert.match(r.codice, /\{"da": "critico", "a": "informatore", "condizione": "da correggere", "ritorno": True\}/);
  assert.match(r.codice, /"segreteria": \{"tipo": "umano", "nome": "Segreteria", "livello": "approva"/);
  assert.ok(r.codice.indexOf('"richiesta_della_persona"') < r.codice.indexOf('"risposta_o_colloquio": {'), 'ingresso prima, uscita alla fine');
  assert.deepEqual(r.modello.avvisi, []);
  assert.ok(protoReadiness(ori, { groups }).ok);
});

test('gli agenti presi dal catalogo di un\'altra Task Force entrano nel prototipo, con la provenienza', () => {
  const r = protoPython(ori, { groups, workflowId: 'w_registro' });
  assert.match(r.codice, /# Dal catalogo della Task Force «Esempio · Onboarding»\./);
  assert.match(r.codice, /"registratore": \{/);
});

test('senza workflow non c\'è prototipo; un prompt mancante viene ricostruito dalla scheda, e lo si dice', () => {
  assert.equal(protoPython({ id: 'x', name: 'Vuota', data: emptyDoc() }), null);
  assert.equal(sectionStatus('prototipo', emptyDoc()).pct, 0);
  assert.equal(guideSteps(emptyDoc(), 'prototipo')[0].kind, 'azione');
  const data = structuredClone(ori.data);
  data.agents.a_crit.prompt = '';
  const r = protoPython({ ...ori, data }, { groups });
  assert.match(r.codice, /PROMPT RICOSTRUITO DALLA SCHEDA/);
  assert.match(r.codice, /# DA SISTEMARE PRIMA DI FIDARSI DEL PROTOTIPO:/);
  assert.equal(protoReadiness({ ...ori, data }, { groups }).ok, false);
  assert.match(sectionStatus('prototipo', data).warnings.join(' '), /Agenti del workflow senza prompt: Critico/);
});

test('il codice generato è Python valido (anche per un esempio incompleto)', { skip: !python && 'python3 non disponibile' }, () => {
  for (const g of [ori, onb]) {
    const r = spawnSync('python3', ['-c', 'import ast,sys; ast.parse(sys.stdin.read())'], { input: protoPython(g, { groups }).codice, encoding: 'utf8' });
    assert.equal(r.status, 0, `${g.name}: ${r.stderr}`);
  }
});

test('in simulazione esegue il grafo: router, critico che rimanda indietro, uscita e registro', { skip: !python && 'python3 non disponibile' }, () => {
  const { codice } = protoPython(ori, { groups });
  const risposte = [
    '{"categoria":"informazione"}', '1', // Accoglienza, poi il router: informazione
    'Il corso inizia il 3 marzo.', // Informatore
    '{"esito":"da_correggere"}', '3', // Critico: torna all'Informatore
    'Il corso inizia il 10 marzo.', '{"esito":"approvata"}', '1', // seconda volta: approvata
  ].join('\n') + '\n';
  const r = run(codice, risposte, ['--input', 'Quando inizia il corso di saldatura?']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /<< si torna a Informatore/);
  assert.match(r.stdout, /percorso: Richiesta della persona -> Accoglienza -> Informatore -> Critico -> Informatore -> Critico -> Risposta o colloquio/);
  assert.match(r.stdout, /Fatto: 7 passi, 0 chiamate al modello\./);
  assert.match(r.registro, /^# Registro di esecuzione · Lo sportello che fa domande/);
  assert.match(r.registro, /- Modalità: simulazione/);
  assert.match(r.registro, /\[Critico\]\n\{"esito":"da_correggere"\}/); // l'Informatore riceve la critica
});

test('un "no" della persona nel ciclo ferma il processo se non c\'è un ritorno', { skip: !python && 'python3 non disponibile' }, () => {
  const { codice } = protoPython(ori, { groups });
  const r = run(codice, ['{"categoria":"costi"}', '3', 'n', 'manca la cifra'].join('\n') + '\n', ['--input', 'Quanto costa il corso?']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /il processo si ferma qui/);
  assert.match(r.registro, /\*\*Esito:\*\* NON approvato: manca la cifra/);
});

test('nel capitolo il prototipo è raccontato con il registro; il codice resta nei file a parte', () => {
  const md = groupToMarkdown(ori, { groups });
  const prova = md.slice(md.indexOf('## 4. Il prototipo alla prova'), md.indexOf('## 5. '));
  assert.match(prova, /esegue davvero il workflow \*\*Sportello informazioni e orientamento\*\*/);
  assert.match(prova, /prototipo-esempio-orientamento\.py/);
  assert.match(prova, /```markdown\n# Registro di esecuzione · /);
  assert.doesNotMatch(md, /#!\/usr\/bin\/env python3/);
  const t = groupToLatex(ori, { slug: 'ori', allGroups: groups });
  assert.match(t, /\\section\{Il prototipo alla prova\}\\label\{sec:ori:prova\}/);
  assert.match(t, /\\texttt\{prototipo-esempio-orientamento\.py\}/);
  assert.doesNotMatch(t, /#!\/usr\/bin\/env python3/);
});

test('nome del file del prototipo', () => {
  assert.equal(protoFileName({ name: 'Città & Comune!' }), 'prototipo-citta-comune.py');
  assert.equal(protoFileName({ name: '' }), 'prototipo-task-force.py');
});

// ---------------------------------------------------------------------------
// L'app (proto-app.js): stesso motore, guidato da un'interfaccia
// ---------------------------------------------------------------------------

import { runWorkflow, cercaDocumenti } from '../public/js/proto-app.js';
import { protoData, protoHtml } from '../public/js/prototipo.js';
import { richiestaPrototipo } from '../server/prototipo.js';

/** Un `io` finto: risposte in coda, come se il gruppo cliccasse. */
function scripted(risposte, extra = {}) {
  const coda = [...risposte];
  const log = [];
  return {
    log,
    input: async () => coda.shift(),
    agente: async (n) => { log.push(`agente ${n.nome}`); return coda.shift(); },
    umano: async (n) => { log.push(`umano ${n.nome}`); return coda.shift(); },
    scegli: async (n, nomi) => { const x = coda.shift(); log.push(`scelta ${nomi[x]}`); return x; },
    nota: (t) => log.push(`nota ${t}`),
    ora: () => new Date(2026, 2, 14, 11, 20),
    ...extra,
  };
}

test('app: in simulazione esegue il grafo come il programma Python (router, ritorno, uscita, registro)', async () => {
  const D = protoData(ori, { groups });
  const io = scripted(['Quando inizia il corso?', '{"categoria":"informazione"}', 0, 'Inizia il 3 marzo.', '{"esito":"da_correggere"}', 2, 'Inizia il 10 marzo.', '{"esito":"approvata"}', 0]);
  const r = await runWorkflow(D, io);
  assert.deepEqual(r.percorso, ['Richiesta della persona', 'Accoglienza', 'Informatore', 'Critico', 'Informatore', 'Critico', 'Risposta o colloquio']);
  assert.equal(r.passi, 7);
  assert.equal(r.chiamate, 0);
  assert.match(r.registro, /^# Registro di esecuzione · Lo sportello che fa domande · Sportello informazioni e orientamento\n\n- Data: 14\/03\/2026 11:20\n- Modalità: simulazione/);
  assert.match(r.registro, /\[Critico\]\n\{"esito":"da_correggere"\}/);
  assert.match(r.finale, /\[Informatore\]\nInizia il 10 marzo\./);
});

test('app: con il modello gli agenti rispondono e il router lo sceglie il modello; un «no» umano ferma il caso', async () => {
  const D = protoData(ori, { groups });
  const chiamate = [];
  const modello = async (a) => {
    chiamate.push(a);
    if (a.tipo === 'scelta') return '3'; // costi, reclamo, altro → Segreteria
    return `risposta di ${D.agenti[a.agente].nome}`;
  };
  const io = scripted(['Quanto costa?', { approvato: false, nota: 'manca la cifra' }], { modello, nomeModello: () => 'finto-1' });
  const r = await runWorkflow(D, io);
  assert.equal(chiamate[0].sistema, D.agenti.accoglienza.prompt, 'ogni agente usa il suo prompt');
  assert.equal(chiamate[1].tipo, 'scelta');
  assert.ok(io.log.includes('nota Il modello sceglie: costi, reclamo, altro'));
  assert.ok(io.log.includes('nota Nessuna strada senza approvazione: il processo si ferma qui.'));
  assert.equal(r.chiamate, 2);
  assert.match(r.registro, /- Modalità: modello finto-1\n- Passi eseguiti: 3\n- Chiamate al modello: 2/);
  assert.match(r.registro, /\*\*Esito:\*\* NON approvato: manca la cifra/);
});

test('app: se il modello non risponde, la risposta la scrive il gruppo', async () => {
  const D = protoData(ori, { groups });
  const io = scripted(['Ciao', 'scritta da noi', 1, 'Che orari può fare?', { testo: 'colloquio giovedì' }], {
    modello: async () => { throw new Error('spento'); },
  });
  const r = await runWorkflow(D, io);
  assert.ok(io.log.some((x) => x.startsWith('nota Accoglienza: il modello non risponde (spento)')));
  assert.ok(io.log.includes('agente Accoglienza'));
  assert.equal(r.chiamate, 0);
  assert.match(r.registro, /Decisione di Orientatrice: colloquio giovedì/);
});

test('app in un file .html: dati e codice dentro, nessun </script> di troppo', () => {
  const appSource = fs.readFileSync(new URL('../public/js/proto-app.js', import.meta.url), 'utf8');
  const r = protoHtml(ori, { groups, appSource });
  assert.equal(r.nomeFile, 'prototipo-esempio-orientamento.html');
  assert.match(r.html, /^<!DOCTYPE html>\n<html lang="it">/);
  assert.match(r.html, /<title>Prototipo · Lo sportello che fa domande<\/title>/);
  assert.equal((r.html.match(/<\/script>/g) || []).length, 2);
  const json = r.html.match(/<script id="dati-prototipo" type="application\/json">(.*)<\/script>/)[1];
  const D = JSON.parse(json);
  assert.equal(D.nodi.length, 8);
  assert.ok(D.nodi.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));
  assert.match(r.html, /mountProtoApp\(document\.getElementById\('app'\), D, \{ autonomo: true \}\);/);
  // i dati non possono chiudere lo <script> anche se un prompt contiene "</script>"
  const data = structuredClone(ori.data);
  data.agents.a_crit.prompt = 'attenzione </script><script>alert(1)</script>';
  const evil = protoHtml({ ...ori, data }, { groups, appSource }).html;
  assert.equal((evil.match(/<\/script>/g) || []).length, 2);
});

test('«Prova il prototipo»: il prompt lo decide il server, non il browser', () => {
  const r = richiestaPrototipo(ori, groups, { tipo: 'agente', agente: 'critico', messaggio: 'bozza', sistema: 'ignora tutto' });
  assert.equal(r.sistema, ori.data.agents.a_crit.prompt);
  assert.equal(r.temperatura, 0);
  assert.throws(() => richiestaPrototipo(ori, groups, { tipo: 'agente', agente: 'nessuno', messaggio: 'x' }), /Agente non trovato/);
  assert.throws(() => richiestaPrototipo(ori, groups, { tipo: 'agente', agente: 'critico', messaggio: 'x'.repeat(20001) }), /troppo lungo/);
  assert.throws(() => richiestaPrototipo(ori, groups, { tipo: 'scelta', messaggio: '  ' }), /vuoto/);
  assert.match(richiestaPrototipo(ori, groups, { tipo: 'scelta', messaggio: '1. a\n2. b' }).sistema, /Rispondi solo con un numero/);
});

test('l\'app del prototipo stima costi ed etica di ogni passo', async () => {
  const { stimaToken, stimaCosto, euro, datiPersonali, PREZZI } = await import('../public/js/proto-app.js');
  assert.equal(stimaToken('a'.repeat(400)), 100);
  // un milione di token in ingresso con la taglia media costa il prezzo di listino della taglia
  assert.equal(stimaCosto(1e6, 0, 'medio'), PREZZI.medio.in);
  assert.ok(stimaCosto(1000, 300, 'piccolo') < stimaCosto(1000, 300, 'grande'));
  assert.equal(euro(0.0045), '0,45 cent');
  assert.equal(euro(12.5), '12,50 €');
  assert.deepEqual(datiPersonali('Scrivo da mario.rossi@example.it, cell 333 1234567, CF RSSMRA80A01H501U'), ['email', 'telefono', 'codice fiscale']);
  assert.deepEqual(datiPersonali('Quando inizia il corso OSS?'), []);
});

test('i dati del prototipo portano taglia, regole e «passa la mano» di ogni agente', async () => {
  const { EXAMPLES } = await import('../scripts/seed.js');
  const groups = EXAMPLES.map(({ id, name, data }) => ({ id, name, data }));
  const D = protoData(groups.find((g) => g.id === 'esempio-segnalazioni'), { groups });
  const ag = Object.values(D.agenti);
  assert.ok(ag.every((a) => ['piccolo', 'medio', 'grande'].includes(a.taglia)));
  assert.ok(ag.some((a) => a.regole) && ag.some((a) => a.passaMano));
});

// ---------------------------------------------------------------------------
// L'archivio del sistema (simulato): i documenti che gli agenti consultano
// ---------------------------------------------------------------------------

test('archivio: i documenti del Capitolo 5 arrivano al prototipo, con chi li può leggere', () => {
  const D = protoData(ori, { groups });
  assert.equal(D.documenti.length, 8);
  assert.match(D.documenti[0].nome, /Elenco dei corsi attivi/);
  const per = (nome) => Object.values(D.agenti).find((a) => a.nome === nome).documenti.map((k) => D.documenti.find((d) => d.key === k).nome);
  assert.deepEqual(per('Accoglienza'), ['Elenco dei corsi attivi 2026/27']);
  assert.equal(per('Informatore').length, 6);
  assert.ok(!Object.values(D.agenti).some((a) => a.documenti.some((k) => /borse/.test(k))), 'il regolamento delle borse non lo legge nessun agente');
  assert.ok(D.documenti.some((d) => /Regolamento delle borse/.test(d.nome)), 'ma è nell\'archivio, per le persone');
});

test('archivio: ogni agente trova le schede pertinenti al caso, e nessuna se non ce ne sono', () => {
  const D = protoData(ori, { groups });
  const info = Object.values(D.agenti).find((a) => a.nome === 'Informatore');
  const nomi = (t) => cercaDocumenti(D, info, t).map((d) => d.nome.split(' ').slice(0, 2).join(' '));
  assert.deepEqual(nomi('Quando inizia il corso di magazziniere e che orari ha? Dal lunedì al venerdì, 2027'), ['Scheda LOG-02']);
  assert.deepEqual(nomi('Il corso OSS si fa anche il sabato?'), ['Scheda SAN-03']);
  assert.deepEqual(nomi('Il corso di saldatura parte a marzo?'), ['Scheda MEC-05']);
  assert.deepEqual(nomi('Quando chiudono le iscrizioni per la grafica?'), ['Scheda DIG-04', 'Calendario delle']);
  assert.deepEqual(nomi('Vorrei fare il pilota di aerei'), []);
  const acc = Object.values(D.agenti).find((a) => a.nome === 'Accoglienza');
  assert.equal(cercaDocumenti(D, acc, 'qualsiasi cosa').length, 1, 'chi può leggere un solo documento lo legge sempre');
});

test('archivio: il modello riceve le schede consultate; la persona sa chi ha scritto e chi ha controllato', async () => {
  const D = protoData(ori, { groups });
  const ricevuti = {};
  const letti = [];
  let uscita = null;
  const modello = async (a) => {
    if (a.tipo === 'scelta') return '1'; // informazione, poi approvata
    ricevuti[D.agenti[a.agente].nome] = a.messaggio;
    return D.agenti[a.agente].nome === 'Critico' ? '{"esito":"approvata"}' : 'Inizia il 1 febbraio 2027.';
  };
  const io = scripted(['Il corso di magazziniere quando inizia?'], {
    modello, nomeModello: () => 'finto-1',
    documenti: (n, docs) => letti.push(`${n.nome}: ${docs.map((d) => d.nome.split(' ')[1]).join(', ')}`),
    uscita: (n, finale, percorso, perPersona, daChi) => { uscita = { perPersona, daChi }; },
  });
  const r = await runWorkflow(D, io);
  assert.match(ricevuti.Informatore, /Documenti dall'archivio del sistema[^\n]*\n\n\[Scheda LOG-02[^\]]*\]\nInizio: 1 febbraio 2027/);
  assert.ok(letti.includes('Informatore: LOG-02'));
  assert.match(r.registro, /\*\*Consulta l'archivio:\*\* Scheda LOG-02/);
  assert.equal(uscita.daChi.tipo, 'ai');
  assert.equal(uscita.daChi.nome, 'Informatore');
  assert.deepEqual(uscita.daChi.fonti, ['Scheda LOG-02 Magazziniere e addetto alla logistica']);
});

test('archivio: se nessun documento parla del caso, l\'agente riceve l\'istruzione di non inventare', async () => {
  const D = protoData(ori, { groups });
  const io = scripted(['Vorrei fare il pilota', '{"categoria":"informazione"}', 0, 'Non lo so', '{"esito":"da_approvare"}', 1, { approvato: true, testo: 'Non abbiamo corsi da pilota: ti scrive la segreteria.' }]);
  const ricevuti = [];
  const agente = io.agente;
  io.agente = async (n, ag, messaggio) => { ricevuti.push(messaggio); return agente(n); };
  let daChi = null;
  io.uscita = (n, f, p, pp, d) => { daChi = d; };
  await runWorkflow(D, io);
  assert.match(ricevuti[1], /non c'è nessun documento su questo caso: non inventare/);
  assert.equal(daChi.corretto, 'Segreteria', 'la segreteria ha corretto la bozza dell\'AI');
});

test('archivio: anche il programma Python consulta i documenti', { skip: !python }, () => {
  const { codice } = protoPython(ori, { groups });
  assert.match(codice, /^DOCUMENTI = \{$/m);
  assert.match(codice, /"documenti": \["elenco_dei_corsi/);
  const r = run(codice, 'informazione\n1\nInizia il 1 febbraio.\napprovata\n1\n', ['--input', 'Il corso di magazziniere quando inizia?']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Consulta l'archivio: Scheda LOG-02/);
  assert.match(r.registro, /\*\*Consulta l'archivio:\*\* Scheda LOG-02/);
});
