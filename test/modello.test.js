// Il modello AI scelto dal docente: fornitori, chiave API, ambiente dei moduli, API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/app.js';
import { FORNITORI, pulisciImpostazioni, envDelModello, chiaveMascherata, corpoChat, statoModello, modelloDaHeader } from '../server/modello.js';

test('impostazioni: fornitore dall\'elenco, chiave obbligatoria (tranne compatibile), modello suggerito', () => {
  assert.throws(() => pulisciImpostazioni({ fornitore: 'boh' }), /fornitore/);
  assert.throws(() => pulisciImpostazioni({ fornitore: 'openai' }), /chiave API di OpenAI/);
  assert.throws(() => pulisciImpostazioni({ fornitore: 'openai', chiave: 'sk 1' }), /niente spazi/);
  assert.throws(() => pulisciImpostazioni({ fornitore: 'compatibile', modello: 'm', baseUrl: 'ftp://x' }), /http/);
  const a = pulisciImpostazioni({ fornitore: 'anthropic', chiave: ' sk-ant-123456789 ' });
  assert.deepEqual(a, { fornitore: 'anthropic', modello: FORNITORI.anthropic.modello, baseUrl: 'https://api.anthropic.com/v1', chiave: 'sk-ant-123456789' });
  // chiave vuota con lo stesso fornitore: resta quella salvata; con un altro fornitore no
  assert.equal(pulisciImpostazioni({ fornitore: 'anthropic', modello: 'claude-sonnet-5-5' }, a).chiave, 'sk-ant-123456789');
  assert.throws(() => pulisciImpostazioni({ fornitore: 'openai' }, a), /chiave/);
  assert.equal(pulisciImpostazioni({ fornitore: 'compatibile', modello: 'qwen3:8b', baseUrl: 'http://localhost:11434/v1/' }).baseUrl, 'http://localhost:11434/v1');
});

test('ambiente: Anthropic usa Claude per la guida e l\'endpoint compatibile per le bozze; gli altri solo quello', () => {
  const server = { ANTHROPIC_API_KEY: 'del-server', AI_BASE_URL: 'http://ollama/v1', AI_MODEL: 'qwen', PORT: '3000' };
  assert.equal(envDelModello(server, null), server, 'senza scelte del docente vale il server');
  const a = envDelModello(server, { fornitore: 'anthropic', modello: 'claude-opus-5-5', baseUrl: FORNITORI.anthropic.baseUrl, chiave: 'sk-ant-x' });
  assert.equal(a.ANTHROPIC_API_KEY, 'sk-ant-x');
  assert.equal(a.CLAUDE_MODEL, 'claude-opus-5-5');
  assert.equal(a.AI_BASE_URL, 'https://api.anthropic.com/v1');
  assert.equal(a.AI_API_KEY, 'sk-ant-x');
  assert.equal(a.PORT, '3000');
  const o = envDelModello(server, { fornitore: 'openai', modello: 'gpt-5-mini', baseUrl: FORNITORI.openai.baseUrl, chiave: 'sk-o' });
  assert.equal(o.ANTHROPIC_API_KEY, undefined, 'la chiave Anthropic del server non si mescola');
  assert.equal(o.SOCRATICO_PROVIDER, 'openai');
  assert.deepEqual([o.AI_BASE_URL, o.AI_MODEL, o.AI_API_KEY, o.AI_PROVIDER], ['https://api.openai.com/v1', 'gpt-5-mini', 'sk-o', 'openai']);
});

test('la chiave non si rilegge: solo mascherata', () => {
  assert.equal(chiaveMascherata('sk-ant-api03-abcdefghijklmnop'), 'sk-ant-…mnop');
  assert.equal(chiaveMascherata('corta'), '••••');
  const s = statoModello({}, { fornitore: 'openai', modello: 'gpt-5-mini', baseUrl: 'u', chiave: 'sk-proj-segretissima-1234' });
  assert.ok(!JSON.stringify(s).includes('segretissima'));
  assert.equal(statoModello({}, null).origine, 'nessuno');
  assert.equal(statoModello({ ANTHROPIC_API_KEY: 'sk-ant-server-0000' }, null).origine, 'server');
});

test('corpo della richiesta: i modelli di ragionamento OpenAI vogliono max_completion_tokens e niente temperatura', () => {
  const m = [{ role: 'user', content: 'ciao' }];
  assert.deepEqual(corpoChat({}, { model: 'qwen', messages: m, temperature: 0.3, maxTokens: 400 }), { model: 'qwen', messages: m, temperature: 0.3, max_tokens: 400 });
  const g5 = corpoChat({ AI_PROVIDER: 'openai' }, { model: 'gpt-5-mini', messages: m, temperature: 0.3, maxTokens: 400, stream: true });
  assert.equal(g5.temperature, undefined);
  assert.equal(g5.max_tokens, undefined);
  assert.ok(g5.max_completion_tokens >= 400);
  assert.equal(g5.stream, true);
  assert.equal(corpoChat({ AI_PROVIDER: 'openai' }, { model: 'gpt-4.1', messages: m, temperature: 0.3 }).temperature, 0.3);
});

test('API: solo il docente imposta il modello; la chiave non torna; la configurazione e la prova lo usano', async () => {
  let ricevuta;
  const mock = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      ricevuta = { url: req.url, auth: req.headers.authorization, body: JSON.parse(body) };
      if (req.headers.authorization !== 'Bearer sk-giusta-0001') { res.statusCode = 401; return res.end('{}'); }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: 'Sono un modello finto, piacere.' } }] }));
    });
  });
  await new Promise((r) => mock.listen(0, r));
  const ctx = createApp({ dbFile: ':memory:', courseCode: 'corso', teacherCode: 'docente', env: {} });
  const server = ctx.app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const S = { 'Content-Type': 'application/json', 'X-Codice-Corso': 'corso' };
  const D = { ...S, 'X-Codice-Docente': 'docente' };
  const call = (method, path, body, headers = D) => fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  try {
    assert.equal((await call('GET', '/modello', undefined, S)).status, 403);
    assert.equal((await call('PUT', '/modello', { fornitore: 'openai', chiave: 'x' }, S)).status, 403);
    assert.equal((await (await call('GET', '/config', undefined, S)).json()).socratico.attivo, false);

    const imp = { fornitore: 'compatibile', modello: 'finto-1', baseUrl: `http://127.0.0.1:${mock.address().port}/v1`, chiave: 'sk-sbagliata-9' };
    const r1 = await call('POST', '/modello/prova', imp);
    assert.equal(r1.status, 502);
    assert.match((await r1.json()).error, /chiave API non è valida/);
    assert.equal((await (await call('GET', '/config', undefined, S)).json()).socratico.attivo, false, 'la prova non salva');

    const put = await call('PUT', '/modello', { ...imp, chiave: 'sk-giusta-0001' });
    assert.equal(put.status, 200);
    const letto = await (await call('GET', '/modello')).json();
    assert.equal(letto.attuale.origine, 'docente');
    assert.equal(letto.attuale.modello, 'finto-1');
    assert.ok(!JSON.stringify(letto).includes('sk-giusta-0001'), 'la chiave non torna al browser');
    assert.ok(letto.fornitori.anthropic && letto.fornitori.openai);

    const cfg = await (await call('GET', '/config', undefined, S)).json();
    assert.deepEqual(cfg.socratico, { attivo: true, model: 'finto-1' });
    assert.equal(cfg.ai, true);

    const r2 = await call('POST', '/modello/prova', {});
    assert.equal(r2.status, 200);
    const p = await r2.json();
    assert.equal(p.testo, 'Sono un modello finto, piacere.');
    assert.equal(ricevuta.url, '/v1/chat/completions');
    assert.equal(ricevuta.body.model, 'finto-1');

    // salvare di nuovo con il campo chiave vuoto tiene quella salvata
    assert.equal((await call('PUT', '/modello', { ...imp, chiave: '', modello: 'finto-2' })).status, 200);
    assert.equal((await (await call('POST', '/modello/prova', {})).json()).modello, 'finto-2');

    // la copia dei dati del corso non contiene la chiave
    assert.ok(!(await (await call('GET', '/backup')).text()).includes('sk-giusta-0001'));

    const del = await (await call('DELETE', '/modello')).json();
    assert.equal(del.attuale.origine, 'nessuno');
    assert.equal((await (await call('GET', '/config', undefined, S)).json()).socratico.attivo, false);
  } finally {
    server.close();
    mock.close();
    ctx.close?.();
  }
});

test('la chiave propria dello studente: dagli header, solo fornitori dell\'elenco', () => {
  const H = (o) => (k) => o[k];
  assert.equal(modelloDaHeader(H({})), null);
  const m = modelloDaHeader(H({ 'X-Modello-Fornitore': 'openai', 'X-Modello-Chiave': 'sk-studente-1234' }));
  assert.deepEqual(m, { fornitore: 'openai', modello: FORNITORI.openai.modello, baseUrl: FORNITORI.openai.baseUrl, chiave: 'sk-studente-1234' });
  assert.throws(() => modelloDaHeader(H({ 'X-Modello-Fornitore': 'compatibile', 'X-Modello-Chiave': 'x', 'X-Modello-Nome': 'm' })), /fornitore dell'elenco/);
  assert.throws(() => modelloDaHeader(H({ 'X-Modello-Fornitore': 'openai' })), /chiave/);
});

test('API: la chiave dello studente vale solo per le sue richieste; senza, si usa quella del docente', async () => {
  const viste = [];
  const mock = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      viste.push({ auth: req.headers.authorization, model: JSON.parse(body).model });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
    });
  });
  await new Promise((r) => mock.listen(0, r));
  // il fornitore «openai» punta al mock: lo sostituiamo solo per questo test
  const vero = FORNITORI.openai.baseUrl;
  FORNITORI.openai.baseUrl = `http://127.0.0.1:${mock.address().port}/v1`;
  const ctx = createApp({ dbFile: ':memory:', courseCode: 'corso', teacherCode: 'docente', env: {} });
  const server = ctx.app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const S = { 'Content-Type': 'application/json', 'X-Codice-Corso': 'corso' };
  const mia = { ...S, 'X-Modello-Fornitore': 'openai', 'X-Modello-Chiave': 'sk-studente-1234', 'X-Modello-Nome': 'gpt-studente' };
  const call = (method, path, body, headers) => fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  try {
    // il docente mette la sua chiave
    await call('PUT', '/modello', { fornitore: 'openai', chiave: 'sk-docente-0000', modello: 'gpt-docente' }, { ...S, 'X-Codice-Docente': 'docente' });
    const cfgMia = await (await call('GET', '/config', undefined, mia)).json();
    assert.deepEqual(cfgMia.socratico, { attivo: true, model: 'gpt-studente' });
    assert.equal(cfgMia.modello.propria, 'attiva');
    assert.ok(cfgMia.modello.fornitori.anthropic && !cfgMia.modello.fornitori.compatibile);
    const cfg = await (await call('GET', '/config', undefined, S)).json();
    assert.deepEqual(cfg.socratico, { attivo: true, model: 'gpt-docente' });
    assert.equal(cfg.modello.propria, 'no');

    const g = await (await call('POST', '/groups', { name: 'TF' }, S)).json();
    await call('POST', '/ai/draft', { groupId: g.id, kind: 'persona' }, mia);
    await call('POST', '/ai/draft', { groupId: g.id, kind: 'persona' }, S);
    assert.deepEqual(viste.map((v) => [v.auth, v.model]), [['Bearer sk-studente-1234', 'gpt-studente'], ['Bearer sk-docente-0000', 'gpt-docente']]);

    const p = await call('POST', '/modello/mio/prova', undefined, mia);
    assert.equal(p.status, 200);
    assert.equal((await call('POST', '/modello/mio/prova', undefined, S)).status, 400);
    const comp = await call('POST', '/modello/mio/prova', undefined, { ...S, 'X-Modello-Fornitore': 'compatibile', 'X-Modello-Chiave': 'x', 'X-Modello-Nome': 'm' });
    assert.equal(comp.status, 400);
    // la chiave dello studente non resta sul server
    const letto = await (await call('GET', '/modello', undefined, { ...S, 'X-Codice-Docente': 'docente' })).json();
    assert.equal(letto.attuale.modello, 'gpt-docente');
    assert.ok(!(await (await call('GET', '/backup', undefined, { ...S, 'X-Codice-Docente': 'docente' })).text()).includes('sk-studente'));
  } finally {
    FORNITORI.openai.baseUrl = vero;
    server.close();
    mock.close();
    ctx.close?.();
  }
});
