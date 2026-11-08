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

test('nel libro il capitolo 8 ha registro e codice completo, in Markdown e in LaTeX', () => {
  const md = groupToMarkdown(ori, { groups });
  assert.match(md, /^## Capitolo 8 · Prototipo$/m);
  assert.match(md, /Il prototipo esegue il workflow \*\*«Sportello informazioni e orientamento»\*\*/);
  assert.match(md, /```markdown\n# Registro di esecuzione · /);
  assert.match(md, /```python\n#!\/usr\/bin\/env python3/);
  const t = groupToLatex(ori, { slug: 'ori', allGroups: groups });
  assert.match(t, /\\chapter\{Prototipo\}\\label\{cap:ori:prototipo\}/);
  assert.match(t, /\\section\{Il codice\}\n\\begin\{Verbatim\}\[[^\]]*numbers=left[^\]]*\]\n#!\/usr\/bin\/env python3/);
  assert.match(t, /\\texttt\{prototipo-esempio-orientamento.py\}/);
  // nel Verbatim niente caratteri che pdfLaTeX non conosce (diventerebbero «?»)
  const code = t.slice(t.indexOf('\\section{Il codice}'));
  assert.doesNotMatch(code.slice(0, code.indexOf('\\end{Verbatim}')), /[─│■▶↺]/);
});

test('nome del file del prototipo', () => {
  assert.equal(protoFileName({ name: 'Città & Comune!' }), 'prototipo-citta-comune.py');
  assert.equal(protoFileName({ name: '' }), 'prototipo-task-force.py');
});

// ---------------------------------------------------------------------------
// L'app (proto-app.js): stesso motore, guidato da un'interfaccia
// ---------------------------------------------------------------------------

import { runWorkflow } from '../public/js/proto-app.js';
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
