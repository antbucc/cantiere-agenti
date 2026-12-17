// Test dell'export Markdown (capitolo e libro), costruito sul racconto di server/narrativa.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupToMarkdown, bookToMarkdown, cell } from '../server/export.js';
import { capitolo, SEZIONI, CORSO } from '../server/narrativa.js';
import { exampleDoc } from '../scripts/seed.js';
import { NASCOSTI } from '../public/js/model.js';

const group = { id: 'g1', name: 'Esempio · Onboarding', data: exampleDoc };
const SEI = SEZIONI.map((s) => s.titolo);

test('il capitolo: titolo, Task Force, corso, in due frasi, numeri e le sei sezioni', () => {
  const md = groupToMarkdown(group);
  assert.match(md, /^# Il primo mese senza panico$/m);
  assert.match(md, /^\*Task Force Esempio · Onboarding · Amministrazione e servizi\*  \nAnna, Bruno, Chiara, Davide$/m);
  assert.ok(md.includes(CORSO));
  assert.match(md, /^> \*\*In due frasi\.\*\* /m);
  assert.match(md, /\| personas \| storie d'uso \| agenti \|/);
  const sezioni = [...md.matchAll(/^## (\d)\. (.*)$/gm)].map((m) => m[2]);
  assert.deepEqual(sezioni, SEI);
  assert.match(md, /^## I prompt degli agenti$/m);
});

test('le sezioni sono corpose: persone, tabelle, storyboard, workflow, test', () => {
  const md = groupToMarkdown(group);
  assert.match(md, /^\*\*.+\*\* · \*Utente\*$/m); // una scheda persona
  assert.match(md, /\| Chi \| Vuole… \| Per… \| Criterio di accettazione \|/);
  assert.match(md, /\| Prima \| Durante \| Dopo \|/);
  assert.match(md, /```mermaid\nflowchart LR\n/);
  assert.match(md, /n2 -->\|"procedura"\| n3/);
  const barre = /\| Tipo di test \| Passati \| Parziali \| Falliti \|\n\| --- \| --- \| --- \| --- \|\n\| Tipico \| 1 \| 0 \| 0 \|/;
  // il Capitolo dei test, se nascosto, non entra nel libro
  if (NASCOSTI.has('tests')) assert.doesNotMatch(md, /Tipo di test|test passati/); else assert.match(md, barre);
});

test('ogni agente ha il prompt completo in un blocco di codice e la storia delle versioni', () => {
  const md = groupToMarkdown(group);
  const prompt = md.slice(md.indexOf('## I prompt degli agenti'));
  assert.match(prompt, /^### Smistatore$/m);
  assert.match(prompt, /```text\nSei lo Smistatore dello studio\./);
  assert.match(prompt, /Rispondi solo in JSON: \{"categoria"/);
  assert.match(prompt, /\*\*v1\.\*\* .*\n\n```text\n/);
});

test('il racconto viene da narrativa.js: stessi blocchi del LaTeX', () => {
  const cap = capitolo(group);
  assert.deepEqual(cap.sezioni.map((s) => s.titolo), SEI);
  const tipi = new Set(cap.sezioni.flatMap((s) => s.blocchi.map((b) => b.t)));
  for (const t of ['p', 'tabella', 'persone', 'storyboard', 'workflow']) assert.ok(tipi.has(t), t);
  assert.equal(tipi.has('barre'), !NASCOSTI.has('tests'));
});

test('le celle non rompono la tabella', () => {
  assert.equal(cell('a | b\nc'), 'a \\| b<br>c');
  assert.equal(cell(''), '—');
});

test('un capitolo vuoto non va in errore e ha comunque le sei sezioni', () => {
  const md = groupToMarkdown({ name: 'Vuoto', data: {} });
  assert.match(md, /^# Vuoto$/m);
  assert.deepEqual([...md.matchAll(/^## \d\. (.*)$/gm)].map((m) => m[1]), SEI);
  assert.match(md, /\*Nessun agente\.\*/);
  assert.doesNotMatch(md, /undefined|\[object/);
});

test('i prompt con backtick usano un recinto più lungo', () => {
  const data = { agents: { a: { ord: 1, nome: 'X', prompt: 'usa ```json``` per rispondere' } } };
  const md = groupToMarkdown({ name: 'T', data });
  assert.match(md, /````text\nusa ```json``` per rispondere\n````/);
});

test('il libro: titolo e corso, una parte per settore, un capitolo per Task Force, appendici', async () => {
  const { EXAMPLES } = await import('../scripts/seed.js');
  const gs = EXAMPLES.map(({ id, name, data }) => ({ id, name, data }));
  const ori = gs.find((g) => g.id === 'esempio-orientamento');
  const md = bookToMarkdown([ori, ...gs.filter((g) => g !== ori)]); // decide il settore, non l'ordine di inserimento
  assert.match(md, /^# Agenti al Lavoro$/m);
  assert.ok(md.slice(0, 400).includes(CORSO));
  assert.match(md, /^## Come leggere questo libro$/m);
  const parts = [...md.matchAll(/^# (Parte [IVX]+ · .*|Appendice [AB] · .*)$/gm)].map((m) => m[1]);
  assert.deepEqual(parts, [
    'Parte I · Amministrazione e servizi', 'Parte II · Formazione e scuola',
    'Appendice A · Registro degli agenti', 'Appendice B · I prompt degli agenti',
  ]);
  const capitoli = [...md.matchAll(/^## Capitolo (\d+) · (.*)$/gm)].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(capitoli, ['1 Il primo mese senza panico', '2 Il quartiere che segnala', '3 Lo sportello che fa domande']);
  // nel libro le sezioni scendono di un livello e i prompt stanno in appendice
  assert.equal([...md.matchAll(/^### 1\. Il problema e le persone$/gm)].length, 3);
  assert.doesNotMatch(md, /^### I prompt degli agenti$/m);
  assert.match(md, /→ .*: Appendice B · I prompt degli agenti\./);
  const appB = md.slice(md.indexOf('# Appendice B'));
  assert.match(appB, /^## Esempio · Onboarding$/m);
  assert.match(appB, /```text\nSei lo Smistatore dello studio\./);
  assert.match(md, /\| Registratore \| .* \| Esempio · Onboarding \| Piccolo \| no \| Domande dei nuovi assunti, .*Registro settimanale delle domande \(Esempio · Orientamento\)/);
});
