// Test dell'API su un database in memoria: patch concorrenti, permessi, export.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';

let ctx, server, base;
const S = { 'X-Codice-Corso': 'corso', 'Content-Type': 'application/json' };
const call = (method, path, body, headers = S) => fetch(base + path, { method, headers, body: body && JSON.stringify(body) });

before(async () => {
  ctx = createApp({ dbFile: ':memory:', courseCode: 'corso', teacherCode: 'docente', env: {} });
  server = ctx.app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); ctx.close(); });

test('senza codice del corso: 401', async () => {
  assert.equal((await call('GET', '/groups', undefined, {})).status, 401);
});

test('patch concorrenti su campi diversi vengono unite', async () => {
  const g = await (await call('POST', '/groups', { name: 'Alfa', settore: 'Ricerca' })).json();
  await Promise.all([
    call('PATCH', `/groups/${g.id}`, { data: { personas: { p1: { nome: 'Giulia' } } } }),
    call('PATCH', `/groups/${g.id}`, { data: { personas: { p1: { tipo: 'toccata' } } } }),
    call('PATCH', `/groups/${g.id}`, { data: { titolo: 'Titolo' } }),
  ]);
  const after = await (await call('GET', `/groups/${g.id}`)).json();
  assert.deepEqual(after.data.personas.p1, { nome: 'Giulia', tipo: 'toccata' });
  assert.equal(after.data.titolo, 'Titolo');
  assert.equal(after.settore, 'Ricerca');
});

test('la lavagna e il libro richiedono il codice docente', async () => {
  const g = await (await call('POST', '/groups', { name: 'Beta' })).json();
  assert.equal((await call('PUT', `/board/${g.id}`, { punti: { quiz: 5 } })).status, 403);
  assert.equal((await call('GET', '/export/book.md')).status, 403);
  const T = { ...S, 'X-Codice-Docente': 'docente' };
  const b = await (await call('PUT', `/board/${g.id}`, { punti: { quiz: 5 }, badges: ['Mentore', 'Inventato'] }, T)).json();
  assert.deepEqual(b.punti, { tappe: 0, quiz: 5, revisione: 0, consiglio: 0 });
  assert.deepEqual(b.badges, ['Mentore']);
  const book = await call('GET', '/export/book.md', undefined, T);
  assert.equal(book.status, 200);
  assert.match(await book.text(), /Appendice A · Registro degli agenti/);
});

test('export del capitolo in Markdown', async () => {
  const g = await (await call('POST', '/groups', { name: 'Gamma' })).json();
  const res = await call('GET', `/export/${g.id}.md?download`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/markdown/);
  assert.match(res.headers.get('content-disposition'), /parte-gamma\.md/);
  assert.match(await res.text(), /^# Gamma$/m);
});

test('dati del corso: solo il docente scarica tutto e ricarica, con gli stessi id e le stesse date', async () => {
  const T = { ...S, 'X-Codice-Docente': 'docente' };
  assert.equal((await call('GET', '/backup')).status, 403);
  assert.equal((await call('POST', '/ripristino', { groups: [] })).status, 403);
  const g = await (await call('POST', '/groups', { name: 'Copia-Alfa' })).json();
  await call('PATCH', `/groups/${g.id}`, { data: { titolo: 'Prima versione', agents: { a1: { nome: 'Lettore', prompt: 'Sei…' } } } });
  await call('PUT', `/board/${g.id}`, { punti: { quiz: 7 }, badges: ['Mentore'] }, T);
  const res = await call('GET', '/backup', undefined, T);
  assert.match(res.headers.get('content-disposition'), /attachment; filename="aim-pro-lab-.*\.json"/);
  const copia = await res.json();
  assert.equal(copia.app, 'AIM-PRO Lab');
  const saved = copia.groups.find((x) => x.id === g.id);
  assert.equal(saved.data.agents.a1.nome, 'Lettore');

  // dopo la copia il gruppo cambia, e ne nasce un altro
  await call('PATCH', `/groups/${g.id}`, { data: { titolo: 'Seconda versione' } });
  const extra = await (await call('POST', '/groups', { name: 'Copia-Beta' })).json();

  // «unisci»: Gamma torna come nella copia, Delta resta
  let r = await (await call('POST', '/ripristino?modo=unisci', copia, T)).json();
  assert.equal(r.eliminate.length, 0);
  assert.ok(r.sostituite >= 1);
  let now = await (await call('GET', `/groups/${g.id}`)).json();
  assert.equal(now.data.titolo, 'Prima versione');
  assert.equal(now.created_at, saved.created_at);
  assert.equal((await call('GET', `/groups/${extra.id}`)).status, 200);
  const board = await (await call('GET', '/board')).json();
  assert.deepEqual(board.find((b) => b.group_id === g.id).badges, ['Mentore']);

  // «sostituisci»: restano solo le Task Force della copia
  r = await (await call('POST', '/ripristino?modo=sostituisci', copia, T)).json();
  assert.deepEqual(r.eliminate, [extra.id]);
  assert.equal((await call('GET', `/groups/${extra.id}`)).status, 404);

  // file non valido: niente cambia
  const bad = await call('POST', '/ripristino', { groups: [{ id: 'x y', name: 'Rotto', data: {} }] }, T);
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).error, /id non valido/);
  assert.equal((await call('POST', '/ripristino', { ciao: 1 }, T)).status, 400);
  const tutti = await (await call('GET', '/groups')).json();
  assert.equal(tutti.length, copia.groups.length);

  // una copia grande (oltre il limite di 2 MB delle altre richieste) passa
  const big = structuredClone(copia);
  big.groups.find((x) => x.id === g.id).data.note = 'x'.repeat(3_000_000);
  assert.equal((await call('POST', '/ripristino', big, T)).status, 200);
  now = await (await call('GET', `/groups/${g.id}`)).json();
  assert.equal(now.data.note.length, 3_000_000);
});

test('il docente aggiunge le Task Force d\'esempio che mancano, senza toccare quelle presenti', async () => {
  assert.equal((await call('POST', '/esempi', {})).status, 403);
  const T = { ...S, 'X-Codice-Docente': 'docente' };
  const r1 = await (await call('POST', '/esempi', {}, T)).json();
  assert.deepEqual(r1.aggiunte, ['Esempio · Onboarding', 'Esempio · Orientamento', 'Esempio · Segnalazioni']);
  // una modifica del docente resta: la seconda volta non si rigenera nulla
  await call('PATCH', '/groups/esempio-segnalazioni', { data: { titolo: 'Modificato in aula' } });
  const r2 = await (await call('POST', '/esempi', {}, T)).json();
  assert.deepEqual(r2.aggiunte, []);
  assert.equal(r2.presenti.length, 3);
  const g = await (await call('GET', '/groups/esempio-segnalazioni')).json();
  assert.equal(g.data.titolo, 'Modificato in aula');
});
