// Test della "Bozza con AI" contro un finto endpoint compatibile OpenAI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { draft, extractJson } from '../server/ai.js';

test('extractJson trova il JSON anche dentro testo', () => {
  assert.deepEqual(extractJson('Ecco:\n```json\n{"a":1}\n```'), { a: 1 });
});

test('draft chiama /chat/completions e tiene solo i campi attesi', async () => {
  let received;
  const mock = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      received = { url: req.url, body: JSON.parse(body) };
      const content = JSON.stringify({ nome: 'Ugo, magazziniere', tipo: 'inventato', frase: '"Ciao"', ai: { fiducia: 'poca', timori: ['errori', 'controlli'] }, extra: 'x' });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    });
  });
  await new Promise((r) => mock.listen(0, r));
  const env = { AI_BASE_URL: `http://127.0.0.1:${mock.address().port}/v1/`, AI_MODEL: 'finto' };
  const out = await draft({ doc: { titolo: 'T', scenario: { contesto: 'Magazzino' } }, kind: 'persona' }, env);
  mock.close();
  assert.equal(received.url, '/v1/chat/completions');
  assert.equal(received.body.model, 'finto');
  assert.match(received.body.messages[1].content, /Contesto: Magazzino/);
  assert.deepEqual(out, { nome: 'Ugo, magazziniere', ai: 'fiducia: poca; timori: errori; controlli', frase: '"Ciao"' }); // tipo non valido ed extra scartati, oggetti in testo
});

test('con una chiave Anthropic la bozza c\'è e usa Claude (SDK ufficiale), come Maia e il prototipo', async () => {
  const { createApp } = await import('../server/app.js');
  let req;
  const sse = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const mock = http.createServer((r, res) => {
    let body = '';
    r.on('data', (c) => { body += c; });
    r.on('end', () => {
      req = { url: r.url, body: JSON.parse(body) };
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(sse('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } }));
      res.write(sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }));
      res.write(sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: '```json\n{"voglio": "sapere gli orari", ' } }));
      res.write(sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: '"per": "organizzarmi", "altro": 1}\n```' } }));
      res.write(sse('content_block_stop', { index: 0 }));
      res.write(sse('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 30 } }));
      res.end(sse('message_stop', {}));
    });
  });
  await new Promise((r) => mock.listen(0, r));
  // solo la chiave, come su Railway: niente AI_BASE_URL né AI_MODEL
  const env = { ANTHROPIC_API_KEY: 'sk-ant-finta', ANTHROPIC_BASE_URL: `http://127.0.0.1:${mock.address().port}` };
  const ctx = createApp({ dbFile: ':memory:', courseCode: 'c', teacherCode: 'd', env });
  const server = ctx.app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const H = { 'X-Codice-Corso': 'c', 'Content-Type': 'application/json' };
  try {
    const cfg = await (await fetch(base + '/config', { headers: H })).json();
    assert.equal(cfg.ai, true, 'il pulsante «Bozza con AI» compare');
    const g = ctx.store.createGroup({ name: 'Bozze', data: { scenario: { contesto: 'Sportello' }, personas: { p1: { nome: 'Sara', tipo: 'utente' } } } });
    const res = await fetch(base + '/ai/draft', { method: 'POST', headers: H, body: JSON.stringify({ groupId: g.id, kind: 'story', personaId: 'p1' }) });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { voglio: 'sapere gli orari', per: 'organizzarmi' });
    assert.equal(req.url.split('?')[0], '/v1/messages');
    assert.equal(req.body.model, 'claude-opus-5-5');
    assert.match(req.body.messages[0].content, /Contesto: Sportello[\s\S]*La storia riguarda la persona: Sara/);
  } finally {
    server.close();
    mock.close();
  }
});
