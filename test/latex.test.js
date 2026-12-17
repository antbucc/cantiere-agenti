// Test dell'export LaTeX: escape del testo libero, struttura del progetto, zip, PDF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { tex, texBlock, verbText, labelSlug, groupToLatex, bookProject, groupProject, singleFile } from '../server/latex.js';
import { makeZip, crc32 } from '../server/zip.js';
import { pdfAvailable, compilePdf } from '../server/pdf.js';
import { exampleDoc } from '../scripts/seed.js';
import { NASCOSTI } from '../public/js/model.js';
import { SEZIONI, CORSO } from '../server/narrativa.js';

const esempio = { id: 'esempio', name: 'Esempio · Onboarding', data: exampleDoc };

test('tex: escape dei caratteri speciali e dei simboli', () => {
  assert.equal(tex('50% & $x_1$ #2 {a} \\ ~^'), '50\\% \\& \\$x\\_1\\$ \\#2 \\{a\\} \\textbackslash{} \\textasciitilde{}\\textasciicircum{}');
  assert.equal(tex('[nota] → ✓'), '{[}nota{]} $\\rightarrow$ \\checkmark{}');
  assert.equal(tex('«Zoë» àèìòù Łukasz'), '\\guillemotleft{}Zoë\\guillemotright{} àèìòù Łukasz');
  assert.equal(tex('ciao 😀 🚀 mondo'), 'ciao mondo', 'le emoji non bloccano pdfLaTeX');
  assert.equal(tex('"dritte"'), '\\textquotedbl{}dritte\\textquotedbl{}', 'niente " attivo di babel-italian');
});

test('texBlock: paragrafi e a capo', () => {
  assert.equal(texBlock('a\nb\n\nc'), 'a \\newline\nb\n\nc');
  assert.equal(texBlock('a\n\nb', { inCell: true }), 'a \\newline\nb');
  assert.equal(texBlock('  '), '\\textit{---}');
});

test('verbText: il prompt resta letterale ma sicuro', () => {
  assert.equal(verbText('{x} \\n % → …'), '{x} \\n % -> ...');
  assert.equal(verbText('fine\n\\end{Verbatim}\nresto 😀'), 'fine\n\\end {Verbatim}\nresto ?');
});

test('una Task Force è un capitolo in sei sezioni, con le label; da sola ha i prompt in fondo', () => {
  const t = groupToLatex(esempio, { slug: 'esempio' });
  assert.match(t, /\\chapter\{Il primo mese senza panico\}\\label\{cap:esempio\}/);
  assert.match(t, /\\capinfo\{Task Force Esempio \\textperiodcentered\{\} Onboarding/);
  assert.match(t, /\\begin\{induefrasi\}/);
  assert.equal([...t.matchAll(/\\section\{/g)].length, SEZIONI.length);
  for (const s of SEZIONI) assert.match(t, new RegExp(`\\\\label\\{sec:esempio:${s.key}\\}`));
  assert.match(t, /\\begin\{persona\}/);
  assert.match(t, /\\begin\{schermata\}\{Prima\}/);
  assert.match(t, /\\begin\{xltabular\}/);
  assert.match(t, /\\begin\{tikzpicture\}/);
  assert.match(t, /\\node\[nodo, tipo-umano\] \(n\d+\) at \([\d.-]+,[\d.-]+\) \{\\textbf\{Tutor\}/);
  assert.match(t, /node\[etichetta-freccia\] \{procedura\}/);
  if (NASCOSTI.has('tests')) assert.doesNotMatch(t, /\\fill\[verde, rounded corners=2pt\]/, 'niente barre: i test sono nascosti');
  else assert.match(t, /\\fill\[verde, rounded corners=2pt\]/, 'le barre dei test');
  assert.match(t, /\\section\*\{I prompt degli agenti\}\\label\{prompt-esempio\}/);
  assert.match(t, /\\begin\{Verbatim\}\[[^\]]*breaklines[^\]]*\]\nSei lo Smistatore dello studio\./);
});

test('il libro: copertina con corso e loghi, una parte per settore, capitoli, appendici', async () => {
  const { EXAMPLES } = await import('../scripts/seed.js');
  const gs = EXAMPLES.map(({ id, name, data }) => ({ id, name, data }));
  const ori = gs.find((g) => g.id === 'esempio-orientamento');
  const files = bookProject([ori, ...gs.filter((g) => g !== ori)]);
  assert.deepEqual(Object.keys(files).sort(), ['appendici.tex', 'capitoli/01-esempio-onboarding.tex', 'capitoli/02-esempio-segnalazioni.tex', 'capitoli/03-esempio-orientamento.tex', 'img/unisalento.png', 'main.tex', 'preambolo.tex']);
  assert.ok(Buffer.isBuffer(files['img/unisalento.png']));
  const main = files['main.tex'];
  assert.ok(main.includes(CORSO));
  assert.match(main, /\\logoaimpro\[white\]/);
  assert.match(main, /\\includegraphics\[height=[^\]]+\]\{img\/unisalento\.png\}/);
  assert.match(main, /\\part\{Amministrazione e servizi\}\n\\input\{capitoli\/01-esempio-onboarding\}\n\\input\{capitoli\/02-esempio-segnalazioni\}\n\\part\{Formazione e scuola\}\n\\input\{capitoli\/03-esempio-orientamento\}/);
  assert.match(files['preambolo.tex'], /\\newcommand\{\\logoaimpro\}/);
  // nel libro i prompt vanno in appendice, con un rimando dal capitolo
  assert.doesNotMatch(files['capitoli/01-esempio-onboarding.tex'], /I prompt degli agenti\}/);
  assert.match(files['capitoli/01-esempio-onboarding.tex'], /\\hyperref\[app-prompt-esempio-onboarding\]/);
  assert.match(files['appendici.tex'], /\\appendix\n\\chapter\{Registro degli agenti\}/);
  assert.match(files['appendici.tex'], /\\section\{Esempio \\textperiodcentered\{\} Onboarding\}\\label\{app-prompt-esempio-onboarding\}/);
  // l'agente preso dal catalogo: nodo tratteggiato nel workflow di chi lo usa
  assert.match(files['capitoli/03-esempio-orientamento.tex'], /\\node\[nodo, tipo-agente, esterno\]/);
  const one = singleFile(files);
  assert.doesNotMatch(one, /\\input\{/);
  assert.match(one, /\\documentclass/);
});

test('nomi di Task Force simili non producono label duplicate', () => {
  const a = { id: 'a', name: 'Alfa!', data: {} };
  const b = { id: 'b', name: 'Alfa?', data: {} };
  const files = bookProject([a, b]);
  assert.ok(files['capitoli/02-alfa-2.tex']);
  assert.equal(labelSlug('Le Sentinelle & Co_#1'), 'le-sentinelle-co-1');
});

test('zip valido (verificato con unzip, se presente)', (t) => {
  const zip = makeZip({ 'main.tex': 'ciao', 'parti/à.tex': 'è' }, { folder: 'progetto' });
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  if (zlib.crc32) assert.equal(crc32(Buffer.from('ciao è')), zlib.crc32(Buffer.from('ciao è'))); // confronto con l'implementazione di Node
  let unzip = true;
  try { execFileSync('unzip', ['-v'], { stdio: 'ignore' }); } catch { unzip = false; }
  if (!unzip) return t.skip('unzip non disponibile');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-test-'));
  const file = path.join(dir, 'p.zip');
  fs.writeFileSync(file, zip);
  const list = execFileSync('unzip', ['-t', file], { encoding: 'utf8' });
  assert.match(list, /No errors detected/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('il libro con gli esempi compila in PDF', { skip: !pdfAvailable() && 'LaTeX non installato', timeout: 240000 }, async () => {
  const { EXAMPLES } = await import('../scripts/seed.js');
  const pdf = await compilePdf(bookProject(EXAMPLES.map(({ id, name, data }) => ({ id, name, data }))));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 100000);
  const single = await compilePdf(groupProject(esempio));
  assert.equal(single.subarray(0, 5).toString(), '%PDF-');
});
