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
    assert.ok(groupToLatex(g, { allGroups: groups }).length > 1000);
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

test("Segnalazioni nella vista App: la domanda socratica arriva alla persona, l'operatore corregge, la persona riceve il testo giusto", async () => {
  const { runWorkflow } = await import('../public/js/proto-app.js');
  const { protoData } = await import('../public/js/prototipo.js');
  const g = groups.find((x) => x.id === 'esempio-segnalazioni');
  const D = protoData(g, { groups });
  assert.equal(D.app.persona, 'Anna');
  assert.match(D.app.prima, /Cosa succede e dove/);
  const bozza = 'Gentile signora, pratica 2026/1402: la passiamo all\'Ufficio strade.';
  const risposte = { Smistatore: '{"luogo":null}', 'Completatore socratico': 'In quale via, vicino a quale civico?', Cercaduplicati: 'Nessun doppione.', Redattore: bozza, Revisore: '{"esito":"approvata"}' };
  const scelte = { Smistatore: 'manca il luogo', 'Completatore socratico': 'luogo chiarito', Revisore: 'approvata' };
  const visti = {};
  const r = await runWorkflow(D, {
    input: async () => 'Una buca enorme, ci sono finita dentro con la bici',
    agente: async (n, ag, messaggio) => { visti[n.nome] = messaggio; return risposte[n.nome]; },
    scegli: async (n, nomi) => nomi.indexOf(scelte[n.nome]),
    chiediAllaPersona: async (n, domanda) => { assert.equal(domanda, risposte['Completatore socratico']); return 'Via dei Mille 12'; },
    umano: async (n, arriva, b) => { assert.equal(b, bozza, "all'operatore arriva la bozza del Redattore, non il giudizio del Revisore"); return { approvato: true, testo: b.replace('signora', 'Anna') }; },
    ora: () => new Date(2026, 10, 7, 15, 40),
  });
  assert.match(visti.Cercaduplicati, /Risposta della persona: Via dei Mille 12/, 'la risposta della persona prosegue nel workflow');
  assert.equal(r.perPersona, bozza.replace('signora', 'Anna'));
  assert.match(r.registro, /\*\*Risponde la persona\*\*\n\nVia dei Mille 12/);
  assert.match(r.registro, /\*\*Testo corretto\*\*\n\nGentile Anna/);
  assert.equal(r.percorso.at(-1), "Risposta al cittadino e pratica all'ufficio");
});
