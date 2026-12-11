// Gli esempi da mostrare in aula: quelli «completi» devono esserlo davvero,
// capitolo per capitolo, nel grafo, nel prototipo e nel pitch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EXAMPLES } from '../scripts/seed.js';
import { SECTIONS, completion, items } from '../public/js/model.js';
import { guideSteps } from '../public/js/guida.js';
import { workflowsOf, graphCheck, buildCatalog, graphOf } from '../public/js/grafo-core.js';
import { protoReadiness, protoPython } from '../public/js/prototipo.js';
import { pitchStatus, pitchTiming } from '../public/js/pitch-core.js';
import { groupToMarkdown } from '../server/export.js';
import { groupToLatex } from '../server/latex.js';

const groups = EXAMPLES.map(({ id, name, data }) => ({ id, name, data }));
const catalog = buildCatalog(groups);
const COMPLETI = ['esempio-orientamento', 'esempio-segnalazioni'];
const python = spawnSync('python3', ['--version']).status === 0;

for (const id of COMPLETI) {
  const g = groups.find((x) => x.id === id);

  test(`${g.name}: tutti i capitoli e il pitch al 100%, e Maia non ha più passi da proporre`, () => {
    const c = completion(g.data);
    assert.deepEqual(Object.entries(c.sections).filter(([, s]) => s.pct < 100), []);
    for (const s of [...SECTIONS.map((x) => x.key), 'pitch']) assert.deepEqual(guideSteps(g.data, s), [], s);
    assert.deepEqual(pitchStatus(g.data), { pct: 100, warnings: [] });
    assert.ok(!pitchTiming(g.data).troppo);
  });

  test(`${g.name}: ogni workflow passa la verifica del grafo e il prototipo è pronto`, () => {
    for (const wf of workflowsOf(g.data)) assert.ok(graphCheck(wf, { doc: g.data, catalog, groupId: g.id }).ok, wf.nome);
    assert.ok(protoReadiness(g, { groups }).ok);
    assert.match(g.data.prototipo.registro, /^# Registro di esecuzione/);
  });

  test(`${g.name}: si esporta nel libro`, () => {
    assert.match(groupToMarkdown(g, { groups }), new RegExp(g.data.titolo));
    assert.ok(groupToLatex(g, { groups }).length > 1000);
  });
}

test('Segnalazioni mostra tutto ciò che serve a lezione: pattern, persone nel ciclo, socratico, riuso, versioni', () => {
  const d = groups.find((x) => x.id === 'esempio-segnalazioni').data;
  const agents = items(d.agents);
  assert.equal(agents.length, 5);
  assert.ok(agents.some((a) => a.socratico && a.domande));
  assert.ok(agents.some((a) => a.origine?.groupId === 'esempio-orientamento' && a.adattamento));
  assert.ok(agents.every((a) => a.versioni?.length >= 1));
  const [w1, w2] = workflowsOf(d);
  const { nodes, edges } = graphOf(w1);
  assert.equal(w1.pattern, 'combinazione');
  assert.deepEqual(nodes.filter((n) => n.tipo === 'umano').map((n) => n.livello).sort(), ['approva', 'decide']);
  assert.ok(edges.some((e) => e.ritorno));
  assert.ok(edges.filter((e) => e.da === 'n_smi').every((e) => e.condizione), 'il router ha le condizioni');
  assert.equal(w2.pattern, 'pipeline');
  assert.ok(graphOf(w2).nodes.some((n) => n.agente === 'esempio-onboarding/a_reg'), 'un agente dal catalogo');
  const tests = items(d.tests);
  assert.deepEqual(['tipico', 'limite', 'equita', 'ostile'].map((t) => tests.filter((x) => x.tipo === t).length), [6, 3, 2, 1]);
  assert.ok(tests.some((t) => t.esito === 'fallito'));
});

test('Segnalazioni: il prototipo in Python gira in simulazione sul caso del pitch, con il ritorno', { skip: !python && 'python3 non disponibile' }, async () => {
  const g = groups.find((x) => x.id === 'esempio-segnalazioni');
  const { codice } = protoPython(g, { groups });
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'segn-'));
  fs.writeFileSync(path.join(dir, 'p.py'), codice);
  const risposte = ['{"categoria":"strade","pericolo":false}', '3', '{"esito":"nuova"}', 'Interverremo domani.',
    '{"esito":"da_correggere"}', '2', 'Entro 10 giorni lavorativi.', '{"esito":"approvata"}', '1', 's'].join('\n') + '\n';
  const r = spawnSync('python3', ['p.py', '--input', 'Buca in via Garibaldi 12'], { cwd: dir, input: risposte, encoding: 'utf8', env: { ...process.env, ANTHROPIC_API_KEY: '' } });
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Redattore -> Revisore -> Redattore -> Revisore -> Operatore URP -> Risposta al cittadino/);
});
