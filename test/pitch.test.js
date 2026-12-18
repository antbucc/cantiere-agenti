// Il pitch: linee guida, tempi, completamento, spunti dai capitoli, copione,
// slide e Maia. Non fa parte del libro.
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
  PITCH_BEATS, pitchStatus, pitchTiming, pitchMaterials, pitchMarkdown, pitchSlidesHtml, contaParole, findSection,
} from '../public/js/pitch-core.js';
import { emptyDoc, completion, NASCOSTI } from '../public/js/model.js';
import { guideSteps, fieldGuide, guideKey } from '../public/js/guida.js';
import { buildContext } from '../server/socratico.js';
import { groupToMarkdown } from '../server/export.js';
import { protoData, protoCasi, protoScena, casiDaTesto } from '../public/js/prototipo.js';
import { EXAMPLES } from '../scripts/seed.js';

const appSource = fs.readFileSync(new URL('../public/js/proto-app.js', import.meta.url), 'utf8');
const groups = EXAMPLES.map(({ id, name, data }) => ({ id, name, data }));
/** Lo script principale delle slide è un modulo ES valido? (node --check) */
function checkModule(html) {
  const code = html.match(/<script type="module">([\s\S]*)<\/script>/)[1];
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'slide-')), 's.mjs');
  fs.writeFileSync(f, code);
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  fs.rmSync(path.dirname(f), { recursive: true, force: true });
  return r;
}

const ori = EXAMPLES.find((g) => g.id === 'esempio-orientamento');
const clone = (x) => JSON.parse(JSON.stringify(x));

test('un pitch vuoto ha tutto da fare, e il percorso di Maia parte dalla preparazione', () => {
  const st = pitchStatus(emptyDoc());
  assert.equal(st.pct, 0);
  assert.ok(st.warnings.some((w) => w.includes('Momenti ancora da scrivere')));
  const steps = guideSteps(emptyDoc(), 'pitch');
  assert.equal(steps[0].path, 'pitch.titolo');
  assert.ok(steps.some((s) => s.path === 'pitch.svolta.dire'));
  assert.ok(steps.some((s) => s.path === 'pitch.demo.pianoB'));
  // ogni campo del percorso ha la sua scheda: Maia spiega a cosa serve e quando è buono
  for (const s of steps.filter((x) => x.kind === 'campo')) assert.ok(fieldGuide(s.path), `scheda mancante per ${s.path}`);
});

test("il pitch dell'esempio è completo, sta nei tempi e non cambia il completamento del libro", () => {
  assert.deepEqual(pitchStatus(ori.data), { pct: 100, warnings: [] });
  assert.deepEqual(guideSteps(ori.data, 'pitch'), []);
  const t = pitchTiming(ori.data);
  assert.equal(t.previsto, 300);
  assert.ok(t.sec > 180 && t.sec <= 330, `durata stimata ${t.sec}s`);
  const senza = clone(ori.data);
  delete senza.pitch;
  assert.deepEqual(completion(senza), completion(ori.data));
});

test('troppo lungo o messaggio troppo lungo: avvisi e primo passo di Maia', () => {
  const d = clone(ori.data);
  d.pitch.soluzione.dire = 'parola '.repeat(700);
  d.pitch.messaggio = 'una frase molto lunga che nessuno in sala riuscirà mai a ricordare dopo cinque minuti di pitch davvero';
  const st = pitchStatus(d);
  assert.ok(st.pct < 100);
  assert.ok(st.warnings.some((w) => w.includes('tagliate')));
  assert.ok(st.warnings.some((w) => w.includes('Il messaggio da ricordare ha')));
  const steps = guideSteps(d, 'pitch');
  assert.equal(steps[0].kind, 'azione');
  assert.match(steps[0].label, /quale momento accorciate/);
  assert.equal(steps[1].path, 'pitch.messaggio');
  // con 7 minuti a disposizione la stessa lunghezza non sfora più di tanto
  assert.ok(pitchTiming({ ...d, pitch: { ...d.pitch, durata: '7' } }).previsto === 420);
});

test('gli spunti vengono dai capitoli visibili: versioni del prompt, etica, persone', () => {
  const m = pitchMaterials(ori.data);
  assert.deepEqual(Object.keys(m), PITCH_BEATS.map((b) => b.key));
  assert.ok(m.aggancio.some((x) => x.testo.includes('Mi basta sapere')));
  assert.ok(m.svolta.some((x) => /Cap\. 6 · .+ v2/.test(x.da)));
  // Test e Analisi critica sono nascosti: niente spunti da lì, e l'etica diventa il Capitolo 9
  assert.ok(!Object.values(m).flat().some((x) => /Test |Consiglio|produzione domani/.test(x.da)));
  assert.ok(m.umano.some((x) => x.da.startsWith("Cap. 9 · Fascia dell'AI Act")));
  assert.ok(m.chiusura.some((x) => x.da === 'Cap. 10 · Lezioni'));
  assert.ok(m.soluzione.some((x) => x.da.startsWith('Cap. 7 · Persone nel ciclo') && x.testo.includes('Segreteria')));
  // un gruppo appena nato non ha spunti, e non si rompe nulla
  assert.ok(Object.values(pitchMaterials(emptyDoc())).every((l) => l.length === 0));
});

test('copione in Markdown con i sette momenti, la demo e le domande', () => {
  const md = pitchMarkdown(ori);
  assert.match(md, /^# Sara scrive alle 23\. Chi le risponde\?/);
  for (const b of PITCH_BEATS) assert.ok(md.includes(`## ${b.titolo} · `), b.titolo);
  assert.match(md, /## L'aggancio · 0:21 · Giorgia/);
  assert.match(md, /\*\*Piano B:\*\* Se il modello non risponde/);
  assert.match(md, /1\. \*\*E se l'Informatore inventa una data/);
  assert.equal((pitchMarkdown({ name: 'X', data: emptyDoc() }).match(/\(da scrivere\)/g) || []).length, PITCH_BEATS.length);
});

test('le slide sono un file autonomo, con dati al sicuro e script valido', () => {
  const r = pitchSlidesHtml(ori);
  assert.equal(r.nomeFile, 'pitch-esempio-orientamento.html');
  assert.match(r.html, /^<!doctype html>/);
  assert.equal(checkModule(r.html).status, 0, checkModule(r.html).stderr);
  const D = JSON.parse(r.html.match(/const D = (.*);\n/)[1]);
  // l'esempio completo ha tutte le slide del racconto: 15; un pitch vuoto ne ha comunque almeno 12
  assert.equal(D.slides.length, 15);
  const vuoto = JSON.parse(pitchSlidesHtml({ name: 'X', data: emptyDoc() }).html.match(/const D = (.*);\n/)[1]);
  assert.equal(vuoto.slides.length, PITCH_BEATS.length + 4);
  assert.equal(D.totale, 300);
  assert.equal(D.slides[1].big, ori.data.pitch.aggancio.slide);
  assert.match(D.slides.at(-1).note, /Domande difficili preparate/);
  // senza il codice dell'app le slide funzionano lo stesso, senza demo
  assert.match(r.html, /<script id="dati-prototipo" type="application\/json">null<\/script>/);
  assert.ok(D.slides.every((s) => !s.demo));

  // un testo ostile non chiude lo script né il titolo
  const evil = clone(ori);
  evil.data.pitch.titolo = '</script><script>alert(1)</script>';
  const h = pitchSlidesHtml(evil).html;
  assert.equal(h.match(/<\/script>/g).length, 2);
  assert.ok(h.includes('<title>Pitch · &lt;/script&gt;'));
});

test('le slide contengono il prototipo: la demo si apre sulla sua slide, con scena e casi pronti', () => {
  const r = pitchSlidesHtml(ori, { groups, appSource });
  const check = checkModule(r.html);
  assert.equal(check.status, 0, check.stderr);
  assert.match(r.html, /export function mountProtoApp/);
  const D = JSON.parse(r.html.match(/const D = (.*);\n/)[1]);
  assert.deepEqual(D.slides.map((s) => Boolean(s.demo)), D.slides.map((s) => s.tipo === 'demo'));
  const P = JSON.parse(r.html.match(/<script id="dati-prototipo" type="application\/json">(.*)<\/script>/)[1]);
  assert.equal(P.workflow, protoData(ori, { groups }).workflow);
  assert.match(P.scena.frase, /Mi basta sapere/);
  assert.equal(P.casi[0].etichetta, '🎤 Demo 1');
  // nessun </script> di troppo, anche con il codice dell'app dentro
  assert.equal(r.html.match(/<\/script>/g).length, 2);
});

test('il prototipo mostra lo scenario e propone i casi pronti (demo del pitch, poi test)', () => {
  assert.deepEqual(casiDaTesto('Prima: «Uno due tre» e poi «Quattro»'), ['Uno due tre', 'Quattro']);
  assert.deepEqual(casiDaTesto('Un caso senza virgolette'), ['Un caso senza virgolette']);
  assert.deepEqual(casiDaTesto(''), []);
  const casi = protoCasi(ori.data);
  assert.deepEqual(casi.slice(0, 2).map((c) => c.etichetta), ['🎤 Demo 1', '🎤 Demo 2']);
  assert.equal(casi.some((c) => c.etichetta.startsWith('Test ')), !NASCOSTI.has('tests'));
  assert.equal(new Set(casi.map((c) => c.testo)).size, casi.length, 'nessun caso doppio');
  assert.ok(casi.length <= 6);
  const sc = protoScena(ori.data);
  assert.match(sc.persona, /^Sara/);
  assert.match(sc.problema, /900 richieste/);
  assert.equal(protoScena(emptyDoc()), null);
  assert.deepEqual(protoCasi(emptyDoc()), []);
});

test('Maia riconosce il pitch: schede, chiavi e contesto per il modello', () => {
  assert.equal(findSection('pitch').titolo, 'Pitch');
  assert.equal(guideKey('pitch.demo.chi'), 'pitch.beat.chi');
  assert.equal(guideKey('pitch.aggancio.slide'), 'pitch.beat.slide');
  assert.equal(guideKey('pitch.domande.d3.r'), 'pitch.domande.r');
  assert.equal(guideKey('pitch.demo.caso'), 'pitch.demo.caso');
  const ctx = buildContext(ori.data, { section: 'pitch', field: { path: 'pitch.svolta.dire', label: 'La svolta · Cosa dite' }, intent: 'parere' });
  assert.match(ctx, /TAPPA APERTA: il pitch del progetto \(completamento 100%\)/);
  assert.match(ctx, /arco in otto momenti/);
  assert.match(ctx, /SCHEDA DEL CAMPO: serve a: L'episodio/);
  assert.match(ctx, /Pitch: Una presentazione breve/);
});

test('il pitch non entra nel libro', () => {
  const md = groupToMarkdown(ori);
  assert.ok(!md.includes(ori.data.pitch.titolo));
  assert.equal(contaParole("L'Informatore risponde, citando 2 schede."), 5);
});

test('slide in stile AIM-PRO: un impaginato per momento, con i dati del libro come immagini', async () => {
  const { slideNumeri } = await import('../public/js/pitch-core.js');
  const D = JSON.parse(pitchSlidesHtml(ori, { groups }).html.match(/const D = (.*);\n/)[1]);
  assert.deepEqual(D.slides.map((s) => s.tipo), ['copertina', 'citazione', 'numeri', 'prima', 'squadra', 'demo', 'dopo', 'svolta', 'umano', 'etica', 'sostenibilita', 'noi', 'lezioni', 'chiusura', 'grazie']);
  const T = Object.fromEntries(D.slides.map((s) => [s.tipo, s]));
  assert.equal(T.citazione.persona.nome, 'Sara');
  assert.ok(T.squadra.agenti.length >= 3 && T.squadra.umani.length >= 1);
  assert.ok(T.demo.grafo.nodi.length > 0);
  // il prima e il dopo: i passi di oggi dallo scenario, quelli con il sistema dal workflow
  assert.ok(T.prima.passi.length >= 2 && T.prima.note.startsWith('PRIMA.'));
  assert.ok(T.dopo.prima.length >= 2 && T.dopo.dopo.some((x) => x.umano) && T.dopo.dopo.some((x) => !x.umano));
  assert.match(T.dopo.obiettivo, /24 ore/);
  // la svolta: senza il capitolo dei test, una versione del prompt
  assert.match(T.svolta.storia.etichetta, NASCOSTI.has('tests') ? /· versione \d+$/ : /^Test \d+ · (fallito|parziale)$/);
  // etica, sostenibilità, il gruppo prima e dopo, le lezioni
  assert.ok(T.etica.persone && T.etica.errore && T.etica.supervisione);
  assert.deepEqual(T.sostenibilita.voci.map((v) => v.key), ['chiamate', 'eliminato', 'proiezione', 'compiti']);
  assert.equal(T.noi.livelli.length, 6);
  assert.ok(T.noi.livelli.every((l) => l.prima >= 1 && l.dopo >= l.prima));
  assert.match(T.noi.primaPensavo, /chatbot/);
  assert.equal(T.lezioni.lezioni.length, 3);
  assert.ok(T.lezioni.fatica);
  // il tempo di un momento si divide tra le sue slide
  assert.equal(T.umano.tempo, T.etica.tempo);
  // i riquadri dei numeri: dalla frase della slide, con il pezzo di testo che li spiega
  const n = slideNumeri('1.400 al mese · 3 giorni · 40% riscrive', 'Arrivano 1.400 segnalazioni al mese. Lo smistamento richiede 3 giorni lavorativi e il 40% dei cittadini scrive di nuovo.');
  assert.deepEqual(n.map((x) => [x.num, x.label]), [['1.400', 'al mese'], ['3 giorni', ''], ['40%', 'riscrive']]);
  assert.equal(n[2].ctx, 'Il 40% dei cittadini scrive di nuovo');
  assert.deepEqual(slideNumeri('Da 3 giorni a 24 ore · 2 settimane di prova', '')[0], { num: '24 ore', label: 'invece di 3 giorni', ctx: '' });
  // l'immagine scelta dal gruppo: solo link http(s) o immagini incorporate
  const conImg = clone(ori);
  conImg.data.pitch.aggancio.img = 'https://example.org/mockup.jpg';
  conImg.data.pitch.problema.img = 'javascript:alert(1)';
  const S = JSON.parse(pitchSlidesHtml(conImg, { groups }).html.match(/const D = (.*);\n/)[1]).slides;
  assert.equal(S[1].img, 'https://example.org/mockup.jpg');
  assert.equal(S[2].img, '');
});
