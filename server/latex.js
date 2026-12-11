// Export in LaTeX: un progetto pronto per Overleaf (o per latexmk in locale), nello stile di AIM-PRO.
//
// Il libro: copertina (AIM-PRO, il corso, l'Università del Salento), una \part per settore,
// un \chapter per Task Force. Ogni capitolo racconta il progetto in sei sezioni (narrativa.js):
// testo di raccordo, tabelle, schede delle persone, storyboard del mockup, diagramma del
// workflow, grafico dei test, riquadri. In appendice il registro degli agenti e i prompt completi.
//
// Il testo degli studenti è libero (emoji, simboli…): lo convertiamo in LaTeX
// sicuro per pdfLaTeX, il compilatore predefinito di Overleaf, che si fermerebbe
// davanti a un carattere Unicode che non conosce.

import fs from 'node:fs';
import { items, filled, reusers } from '../public/js/model.js';
import { bookOrder } from './export.js';
import { workflowsOf, graphOf, buildCatalog, nodeLabel, nodeSub, isExternal, usedIn, NODE_W } from '../public/js/grafo-core.js';
import { AIMPRO_LOGO } from '../public/js/aimpro-logo.js';
import { capitolo, SEZIONI, CORSO, UNIVERSITA, PROGETTO } from './narrativa.js';

// ---------------------------------------------------------------------------
// Testo → LaTeX
// ---------------------------------------------------------------------------

/** Caratteri speciali di LaTeX e simboli tipografici comuni. */
const TEX_MAP = {
  '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', $: '\\$', '&': '\\&', '#': '\\#', '%': '\\%', _: '\\_',
  '^': '\\textasciicircum{}', '~': '\\textasciitilde{}', '<': '\\textless{}', '>': '\\textgreater{}', '|': '\\textbar{}',
  '[': '{[}', ']': '{]}', '"': '\\textquotedbl{}', '\t': ' ', '\u00a0': '~',
  '→': '$\\rightarrow$', '←': '$\\leftarrow$', '↔': '$\\leftrightarrow$', '⇒': '$\\Rightarrow$', '↓': '$\\downarrow$', '↑': '$\\uparrow$',
  '✓': '\\checkmark{}', '✔': '\\checkmark{}', '✅': '\\checkmark{}', '✗': '$\\times$', '✕': '$\\times$', '❌': '$\\times$', '×': '$\\times$',
  '≤': '$\\leq$', '≥': '$\\geq$', '≈': '$\\approx$', '≠': '$\\neq$', '±': '$\\pm$', '★': '$\\star$', '☆': '$\\star$',
  '•': '\\textbullet{}', '…': '\\dots{}', '€': '\\texteuro{}', '–': '--', '—': '---', '‑': '-',
  '“': '``', '”': "''", '„': ',,', '‘': '`', '’': "'", '«': '\\guillemotleft{}', '»': '\\guillemotright{}',
  '·': '\\textperiodcentered{}', '°': '\\textdegree{}', '§': '\\S{}', '¶': '\\P{}', '©': '\\textcopyright{}', '®': '\\textregistered{}',
};

/** Vero per i caratteri che pdfLaTeX (T1 + utf8) stampa senza aiuto. */
const passThrough = (cp) => (cp >= 32 && cp < 127) || (cp >= 0xa1 && cp <= 0x17f && cp !== 0xd7);

/** Una riga di testo libero → LaTeX. I caratteri sconosciuti (emoji…) vengono tolti. */
export function tex(value) {
  let out = '';
  for (const ch of String(value ?? '').normalize('NFC')) {
    if (ch in TEX_MAP) out += TEX_MAP[ch];
    else if (passThrough(ch.codePointAt(0))) out += ch;
    // altrimenti: carattere non stampabile con pdfLaTeX, lo omettiamo
  }
  // "--" resterebbe una lineetta per le legature di LaTeX: teniamo i trattini come li hanno scritti
  return out.replace(/ {2,}/g, ' ').replace(/-(?=-)/g, '-{}');
}

const NA = '\\textit{---}';

/** Testo su più righe: i paragrafi restano paragrafi, gli a capo diventano \newline. */
export function texBlock(value, { inCell = false } = {}) {
  if (!filled(value)) return NA;
  const paras = String(value).replace(/\r/g, '').trim().split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => tex(l.trim())).filter(Boolean).join(' \\newline\n'));
  return paras.join(inCell ? ' \\newline\n' : '\n\n');
}
const cellTex = (v) => texBlock(v, { inCell: true });

/** Testo dentro Verbatim: niente da escapare, ma solo caratteri che pdfLaTeX conosce. */
const VERB_MAP = { '→': '->', '←': '<-', '⇒': '=>', '…': '...', '–': '-', '—': '--', '“': '"', '”': '"', '‘': "'", '’': "'", '\t': '  ', '\u00a0': ' ', '•': '*', '✓': 'v', '✗': 'x', '×': 'x' };
export function verbText(value) {
  let out = '';
  for (const ch of String(value ?? '').replace(/\r/g, '').normalize('NFC')) {
    if (ch === '\n') out += ch;
    else if (ch in VERB_MAP) out += VERB_MAP[ch];
    else if (passThrough(ch.codePointAt(0)) || ch === '«' || ch === '»') out += ch;
    else out += '?';
  }
  return out.replace(/\\end\{Verbatim\}/g, '\\end {Verbatim}').replace(/\s+$/, '');
}
const verbatim = (text, opts = '') => `\\begin{Verbatim}[${['breaklines', 'breakanywhere', 'fontsize=\\small', 'frame=single', 'rulecolor=\\color{linea}', 'framesep=6pt', opts].filter(Boolean).join(',')}]\n${verbText(text) || '(vuoto)'}\n\\end{Verbatim}\n`;

/** Pezzo sicuro per una \label: lettere, cifre e trattini. */
export const labelSlug = (s) => String(s || 'x').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'x';

// ---------------------------------------------------------------------------
// Il diagramma di un workflow
// ---------------------------------------------------------------------------

/**
 * Il grafo di un workflow in TikZ. Le posizioni vengono dal compositore, ma le
 * distanze sono fisse in centimetri (abbastanza per due o tre righe di testo):
 * se il diagramma è più largo della pagina viene ridotto in blocco, così i nodi
 * non si sovrappongono mai.
 */
export function tikzGraph(wf, c) {
  const { nodes, edges } = graphOf(wf);
  if (!nodes.length) return '\\textit{Grafo vuoto.}\n';
  const minX = Math.min(...nodes.map((n) => n.x ?? 0));
  const minY = Math.min(...nodes.map((n) => n.y ?? 0));
  const KX = 3.3 / 240; // cm per pixel in orizzontale (una colonna del compositore = 3,3 cm)
  const KY = 2.0 / 100; // cm per pixel in verticale (una riga = 2 cm)
  const BOX_W = 2.9;
  const width = Math.max(...nodes.map((n) => ((n.x ?? 0) - minX) * KX)) + BOX_W;
  const id = new Map(nodes.map((n, i) => [n.id, `n${i + 1}`]));
  const style = { agente: 'tipo-agente', umano: 'tipo-umano', input: 'tipo-io', output: 'tipo-io' };
  const lines = ['\\begin{tikzpicture}'];
  for (const n of nodes) {
    const ext = n.tipo === 'agente' && isExternal(n.agente);
    const sub = n.tipo === 'umano' || ext ? `\\\\[-1pt]{\\scriptsize ${tex(nodeSub(n, c.doc, c.catalog, c.groupId))}}` : '';
    const x = (((n.x ?? 0) - minX) * KX + BOX_W / 2).toFixed(2);
    const y = (-((n.y ?? 0) - minY) * KY).toFixed(2);
    lines.push(`  \\node[nodo, ${style[n.tipo] || 'tipo-agente'}${ext ? ', esterno' : ''}] (${id.get(n.id)}) at (${x},${y}) {\\textbf{${tex(nodeLabel(n, c.doc, c.catalog, c.groupId))}}${sub}};`);
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const e of edges) {
    const a = byId.get(e.da); const b = byId.get(e.a);
    const lbl = filled(e.condizione) ? ` node[etichetta-freccia] {${tex(e.condizione)}}` : '';
    const dx = (b.x ?? 0) - (a.x ?? 0); const dy = (b.y ?? 0) - (a.y ?? 0);
    if (e.ritorno) {
      // il ritorno passa sopra i nodi, dove non c'è niente
      lines.push(`  \\draw[freccia, dashed] (${id.get(e.da)}.north) to[out=90, in=90, looseness=1.1]${lbl.replace('etichetta-freccia', 'etichetta-freccia, above')} (${id.get(e.a)}.north);`);
    } else if (Math.abs(dx) < NODE_W) {
      // stessa colonna: dall'alto in basso (o viceversa)
      lines.push(dy >= 0
        ? `  \\draw[freccia] (${id.get(e.da)}.south) -- ${lbl ? lbl.replace('etichetta-freccia', 'etichetta-freccia, right, pos=0.5') : ''} (${id.get(e.a)}.north);`
        : `  \\draw[freccia] (${id.get(e.da)}.north) -- ${lbl ? lbl.replace('etichetta-freccia', 'etichetta-freccia, right, pos=0.5') : ''} (${id.get(e.a)}.south);`);
    } else {
      // curve divaricate quando il nodo d'arrivo è più in alto o più in basso
      const out = dy < -10 ? 25 : dy > 10 ? -25 : 0;
      lines.push(`  \\draw[freccia] (${id.get(e.da)}.east) to[out=${out}, in=180]${lbl} (${id.get(e.a)}.west);`);
    }
  }
  lines.push('\\end{tikzpicture}');
  const body = lines.join('\n');
  // più largo della pagina: riduzione in blocco (testo compreso), senza sovrapposizioni
  return `\\begin{center}\n${width > 15.5 ? `\\resizebox{\\linewidth}{!}{%\n${body}%\n}` : body}\n\\end{center}\n`;
}


// ---------------------------------------------------------------------------
// Il racconto (narrativa.js) → LaTeX
// ---------------------------------------------------------------------------

/** Testo di un paragrafo: escape, poi **grassetto** e *corsivo*. */
export function inline(value) {
  return String(value ?? '').split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\s\n][^*\n]*\*)/).map((x) => {
    if (/^`[^`]+`$/.test(x)) return `\\texttt{${tex(x.slice(1, -1))}}`;
    if (/^\*\*[^*]+\*\*$/.test(x)) return `\\textbf{${tex(x.slice(2, -2))}}`;
    if (/^\*[^*].*\*$/.test(x)) return `\\emph{${tex(x.slice(1, -1))}}`;
    return tex(x);
  }).join('');
}
/** Più paragrafi; dentro un paragrafo gli a capo restano a capo. */
const par = (value) => String(value ?? '').replace(/\r/g, '').trim().split(/\n\s*\n/)
  .map((p) => p.split('\n').map((l) => inline(l.trim())).filter(Boolean).join(' \\newline\n')).join('\n\n');
/** In una cella: niente paragrafi vuoti, a capo con \newline. */
const cella = (value) => (filled(value) ? String(value).replace(/\r/g, '').trim().split(/\n+/).map((l) => inline(l.trim())).filter(Boolean).join(' \\newline ') : '---');

/** Tabella a tutta pagina (si spezza tra le pagine), con le larghezze relative delle colonne. */
function tabella({ colonne, righe }) {
  if (!righe.length) return '';
  const tot = colonne.reduce((n, c) => n + (c.w || 1), 0);
  const spec = colonne.map((c) => `>{\\raggedright\\arraybackslash\\hsize=${((c.w || 1) * colonne.length / tot).toFixed(3)}\\hsize}X`).join('');
  return [
    '{\\small\\renewcommand{\\arraystretch}{1.25}',
    `\\begin{xltabular}{\\linewidth}{@{}${spec}@{}}`,
    '\\arrayrulecolor{linea}\\toprule',
    `\\rowcolor{blu50}${colonne.map((c) => `\\textcolor{blu}{\\textbf{${tex(c.h)}}}`).join(' & ')} \\\\`,
    '\\midrule\n\\endhead',
    '\\bottomrule\n\\endfoot',
    righe.map((r) => r.map(cella).join(' & ') + ' \\\\').join('\n\\midrule[0.2pt]\n'),
    '\\end{xltabular}}\n',
  ].join('\n');
}

/** Le barre dei test: una riga per tipo, passati in verde, parziali in ambra, falliti in rosso. */
function barre(serie) {
  if (!serie.length) return '';
  const max = Math.max(...serie.map((s) => s.passato + s.parziale + s.fallito));
  const u = Math.min(1.6, 9.5 / max); // cm per test
  const out = ['\\begin{center}\\begin{tikzpicture}[font=\\small]'];
  serie.forEach((s, i) => {
    const y = -i * 0.75;
    out.push(`  \\node[anchor=east, text=testo] at (-0.2,${y}) {${tex(s.label)}};`);
    let x = 0;
    for (const [k, col] of [['passato', 'verde'], ['parziale', 'ambra'], ['fallito', 'rosso']]) {
      if (!s[k]) continue;
      out.push(`  \\fill[${col}, rounded corners=2pt] (${x.toFixed(2)},${y - 0.25}) rectangle (${(x + s[k] * u - 0.05).toFixed(2)},${y + 0.25});`);
      out.push(`  \\node[text=white, font=\\small\\bfseries] at (${(x + (s[k] * u) / 2).toFixed(2)},${y}) {${s[k]}};`);
      x += s[k] * u;
    }
  });
  const yl = -serie.length * 0.75 - 0.1;
  out.push(`  \\node[anchor=west, font=\\footnotesize, text=muted] at (0,${yl}) {\\textcolor{verde}{\\rule{8pt}{8pt}} passati \\quad \\textcolor{ambra}{\\rule{8pt}{8pt}} parziali \\quad \\textcolor{rosso}{\\rule{8pt}{8pt}} falliti};`);
  out.push('\\end{tikzpicture}\\end{center}\n');
  return out.join('\n');
}

const TONI = { info: 'riquadroInfo', ok: 'riquadroOk', rotto: 'riquadroRotto', nota: 'riquadroNota', citazione: 'riquadroCitazione' };
const elencoTex = (items, numerato) => `\\begin{${numerato ? 'enumerate' : 'itemize'}}\n${items.map((x) => `  \\item ${par(x)}`).join('\n')}\n\\end{${numerato ? 'enumerate' : 'itemize'}}\n`;

/** Un blocco del racconto in LaTeX. */
function bloccoTex(b, ctx) {
  switch (b.t) {
    case 'p': return `${par(b.testo)}\n`;
    case 'titoletto': return `\\subsection*{${tex(b.testo)}}\n`;
    case 'elenco': return elencoTex(b.items, b.numerato);
    case 'box': return `\\begin{${TONI[b.tono] || 'riquadroInfo'}}{${tex(b.titolo || '')}}\n${b.items ? elencoTex(b.items, false) : par(b.testo)}\n\\end{${TONI[b.tono] || 'riquadroInfo'}}\n`;
    case 'citazione': return `\\begin{citazione}\n${par(b.testo)}${b.chi ? `\\par\\smallskip{\\normalsize\\normalfont\\color{muted}--- ${tex(b.chi)}}` : ''}\n\\end{citazione}\n`;
    case 'numeri': return numeriTex(b.items);
    case 'tabella': return tabella(b);
    case 'persone': return b.items.map((p) => [
      `\\begin{persona}{${tex(p.nome)}}{${tex(p.tipo)}}`,
      p.frase ? `{\\large\\itshape\\color{viola} \\guillemotleft{}${tex(p.frase)}\\guillemotright{}}\\par\\medskip` : '',
      p.righe.length ? `\\begin{description}[style=sameline, leftmargin=0pt, labelsep=.5em, itemsep=2pt, font=\\color{blu}\\bfseries]\n${p.righe.map(([k, v]) => `  \\item[${tex(k)}.] ${cella(v)}`).join('\n')}\n\\end{description}` : '',
      p.nota ? `\\par\\smallskip{\\footnotesize\\color{muted}\\itshape ${tex(p.nota)}}` : '',
      '\\end{persona}\n'].filter(Boolean).join('\n')).join('\n');
    case 'storyboard': return `\\begin{tcbraster}[raster columns=${b.items.length}, raster equal height, raster column skip=8pt]\n${b.items.map((x) => `\\begin{schermata}{${tex(x.titolo)}}\n${cella(x.testo)}\n\\end{schermata}`).join('\n')}\n\\end{tcbraster}\n`;
    case 'workflow': return `\\begin{figure}[H]\n\\centering\n${tikzGraph(b.wf, { doc: b.group.data, catalog: ctx.catalog, groupId: b.group.id })}\\caption{${tex(b.didascalia)}}\\label{${labelSlug(b.label)}}\n\\end{figure}\n`;
    case 'barre': return barre(b.serie);
    case 'codice': return `\\begin{tcolorbox}[codice, title={${tex(b.titolo || '')}}]\n${verbatim(b.testo, 'fontsize=\\scriptsize,frame=none')}\\end{tcolorbox}\n`;
    case 'rimando': return `\\noindent{\\color{muted}$\\rightarrow$ ${tex(b.testo)}: \\hyperref[${labelSlug(b.label)}]{pagina~\\pageref*{${labelSlug(b.label)}}}.}\\par\n`;
    default: return '';
  }
}

/** I numeri del progetto, in riquadri affiancati. */
function numeriTex(list) {
  if (!list.length) return '';
  return `\\begin{tcbraster}[raster columns=${list.length}, raster equal height, raster column skip=6pt]\n${list.map((x) => `\\begin{numero}{\\Large\\bfseries\\color{blu} ${tex(x.n)}}\\par{\\footnotesize\\color{muted} ${tex(x.label)}}\\end{numero}`).join('\n')}\n\\end{tcbraster}\n`;
}

/** I prompt completi di una Task Force: nel capitolo (da solo) o in appendice (nel libro). */
function promptTex(cap, { slug, heading, label }) {
  const out = [`\\${heading}{${heading === 'section*' ? 'I prompt degli agenti' : tex(cap.gruppo)}}\\label{${labelSlug(label)}}`];
  if (!cap.prompt.length) out.push('\\textit{Nessun agente.}');
  for (const a of cap.prompt) {
    const tags = [a.socratico ? 'socratico' : '', a.modello ? `modello ${a.modello.toLowerCase()}` : '', a.temperatura !== undefined && a.temperatura !== '' ? `temperatura ${a.temperatura}` : '',
      a.versioni.length ? `versione ${a.versioni.length}` : ''].filter(Boolean);
    out.push(`\\subsection*{${tex(a.agente)}}\\label{${labelSlug(`agente:${slug}:${a.id}`)}}`);
    if (tags.length) out.push(`${tags.map((x) => `\\etichetta{${tex(x)}}`).join('~')}\\par\\smallskip`);
    out.push(verbatim(a.testo, 'fontsize=\\footnotesize'));
    const prec = a.versioni.filter((v) => v.n < a.versioni.length);
    if (prec.length) {
      out.push('{\\small\\textbf{\\color{blu}Le versioni precedenti}}\\par');
      for (const v of prec) out.push(`{\\small\\textbf{v${v.n}.} ${tex(v.nota)}}\\par`, verbatim(v.testo, 'fontsize=\\scriptsize'));
    }
  }
  return out.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// Una Task Force → un capitolo del libro, in sei sezioni
// ---------------------------------------------------------------------------

/**
 * Il capitolo di una Task Force.
 * @param opts.slug     prefisso delle label (cap:<slug>, wf:<slug>:<id>, agente:<slug>:<id>)
 * @param opts.inBook   nel libro i prompt completi vanno in appendice
 * @param opts.allGroups tutte le Task Force (riuso, catalogo)
 */
export function groupToLatex(group, { slug = labelSlug(group.name), allGroups = [group], inBook = false } = {}) {
  const cap = capitolo(group, { groups: allGroups, inBook, slug });
  const ctx = { catalog: buildCatalog(allGroups.some((g) => g.id === group.id) ? allGroups : [group, ...allGroups]) };
  const out = [`% ${'='.repeat(70)}\n% Task Force: ${verbText(group.name).replace(/\n/g, ' ')}\n% ${'='.repeat(70)}`];
  out.push(`\\chapter{${tex(cap.titolo)}}\\label{cap:${slug}}`);
  out.push(`\\capinfo{Task Force ${tex(cap.gruppo)}${cap.settore ? ` \\textperiodcentered{} ${tex(cap.settore)}` : ''}}{${cap.membri ? tex(cap.membri) : ''}}`);
  if (cap.sintesi) out.push(`\\begin{induefrasi}\n${par(cap.sintesi)}\n\\end{induefrasi}`);
  out.push(numeriTex(cap.numeri));
  for (const s of cap.sezioni) {
    out.push(`\\section{${tex(s.titolo)}}\\label{sec:${slug}:${s.key}}`);
    out.push(...s.blocchi.map((b) => bloccoTex(b, ctx)));
  }
  if (!inBook) out.push(promptTex(cap, { slug, heading: 'section*', label: `prompt:${slug}` }));
  return out.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// Preambolo, copertina e documento
// ---------------------------------------------------------------------------

/** Il logo AIM-PRO in TikZ (dallo stesso SVG delle slide): \logoaimpro[colore della scritta]{larghezza}. */
function logoTex() {
  const paths = [...AIMPRO_LOGO.matchAll(/<path fill="([^"]+)" d="([^"]+)"\/>/g)].map(([, fill, d]) => {
    const col = fill === 'currentColor' ? '#1' : fill.toLowerCase() === '#ffffff' ? 'white' : fill.toLowerCase() === '#5f56a5' ? 'viola' : 'menta';
    return `\\fill[${col}] svg {${d}};`;
  });
  return `\\newcommand{\\logoaimpro}[2][inchiostro]{\\resizebox{#2}{!}{\\begin{tikzpicture}[yscale=-1]${paths.join('')}\\end{tikzpicture}}}`;
}

export const PREAMBLE = String.raw`% Preambolo del libro "Agenti al Lavoro" — generato da AIM-PRO Lab, nello stile di AIM-PRO (aim-pro.eu).
% Compila con pdfLaTeX (predefinito su Overleaf), XeLaTeX o LuaLaTeX.
\usepackage{iftex}
\ifPDFTeX
  \usepackage[T1]{fontenc}
  \usepackage[utf8]{inputenc}
\else
  \usepackage{fontspec}
\fi
\IfFileExists{inter.sty}{\usepackage[sfdefault]{inter}}{\usepackage{lmodern}\renewcommand{\familydefault}{\sfdefault}}
\usepackage[italian]{babel}
\usepackage[a4paper,margin=2.3cm,top=2.6cm,bottom=2.6cm,headheight=15pt]{geometry}
\usepackage{microtype}
\usepackage{textcomp}
\usepackage{amssymb}
\usepackage[table]{xcolor}
\usepackage{booktabs,array,xltabular}
\usepackage{enumitem}
\usepackage{fvextra}
\usepackage[most]{tcolorbox}
\usepackage{titlesec}
\usepackage{fancyhdr}
\usepackage{graphicx}
\usepackage{float}
\usepackage[font=small,labelfont={bf,color=blu},textfont={color=testo}]{caption}
\usepackage{tikz}
\usetikzlibrary{arrows.meta,svg.path,shadings}
\usepackage[hidelinks,bookmarksnumbered]{hyperref}

% Colori di AIM-PRO: il blu, l'ardesia e le pillole del sito; il viola e il menta del logo; il blu notte della copertina
\definecolor{notte}{HTML}{06184F}
\definecolor{notte2}{HTML}{020B2E}
\definecolor{blu}{HTML}{1D4ED8}
\definecolor{blu50}{HTML}{EFF6FF}
\definecolor{bluchiaro}{HTML}{DBEAFE}
\definecolor{viola}{HTML}{5F56A5}
\definecolor{menta}{HTML}{A3D9CC}
\definecolor{verde}{HTML}{047857}
\definecolor{verde50}{HTML}{ECFDF5}
\definecolor{ambra}{HTML}{D97706}
\definecolor{rosso}{HTML}{B91C1C}
\definecolor{rosso50}{HTML}{FEF2F2}
\definecolor{inchiostro}{HTML}{0F172A}
\definecolor{testo}{HTML}{334155}
\definecolor{muted}{HTML}{64748B}
\definecolor{linea}{HTML}{E2E8F0}
\definecolor{ardesia50}{HTML}{F8FAFC}
% nomi usati dai diagrammi
\colorlet{primario}{blu}
\colorlet{secondario}{menta}

% Stili dei diagrammi dei workflow
\tikzset{
  nodo/.style={draw, rounded corners=4pt, align=center, font=\footnotesize, inner sep=3pt, line width=0.7pt, text width=2.6cm, minimum height=1cm, text=inchiostro},
  tipo-agente/.style={fill=blu50, draw=blu},
  tipo-umano/.style={fill=verde50, draw=verde, rounded corners=10pt},
  tipo-io/.style={fill=ardesia50, draw=muted, rounded corners=9pt},
  esterno/.style={dashed},
  freccia/.style={-{Stealth[length=2.2mm]}, draw=muted, line width=0.7pt},
  etichetta-freccia/.style={fill=white, font=\scriptsize, text=testo, inner sep=1pt, pos=0.38},
}

\setcounter{tocdepth}{1}
\color{testo}

% Titoli: «Capitolo N» in una pillola blu, come le etichette del sito
\titleformat{\part}[display]{\centering\normalfont\bfseries\color{inchiostro}}{\colorbox{bluchiaro}{\textcolor{blu}{\large\,\MakeUppercase{Parte}~\thepart\,}}}{14pt}{\Huge}
\titleformat{\chapter}[display]{\normalfont\bfseries\color{inchiostro}}{\colorbox{bluchiaro}{\textcolor{blu}{\small\,\MakeUppercase{\chaptertitlename}~\thechapter\,}}}{10pt}{\fontsize{26}{30}\selectfont}
\titlespacing*{\chapter}{0pt}{-20pt}{10pt}
\titleformat{\section}{\normalfont\Large\bfseries\color{inchiostro}}{\textcolor{blu}{\thesection}}{0.6em}{}
\titlespacing*{\section}{0pt}{22pt}{8pt}
\titleformat{\subsection}{\normalfont\large\bfseries\color{blu}}{}{0pt}{}
\titlespacing*{\subsection}{0pt}{14pt}{4pt}
\setlength{\parindent}{0pt}
\setlength{\parskip}{5pt}
\setlist{itemsep=3pt, topsep=4pt, leftmargin=1.5em}
\setlist[itemize]{label=\textcolor{blu}{\small\textbullet}}
\setlist[enumerate]{label=\textcolor{blu}{\bfseries\arabic*.}}

% Intestazione e piede
\pagestyle{fancy}
\fancyhf{}
\renewcommand{\headrulewidth}{0pt}
\fancyhead[R]{\footnotesize\color{muted}\nouppercase{\leftmark}}
\fancyfoot[L]{\footnotesize\color{muted}AIM-PRO \textperiodcentered{} Corso di Perfezionamento in Prompting e Tecnologie AI}
\fancyfoot[R]{\footnotesize\bfseries\color{blu}\thepage}
\fancypagestyle{plain}{\fancyhf{}\fancyfoot[R]{\footnotesize\bfseries\color{blu}\thepage}}
\renewcommand{\chaptermark}[1]{\markboth{#1}{}}

% Riquadri
\tcbset{aimpro/.style={enhanced, arc=6pt, boxrule=0.6pt, left=10pt, right=10pt, top=8pt, bottom=8pt, fonttitle=\bfseries\small, coltitle=inchiostro, before skip=8pt, after skip=10pt, breakable}}
\newtcolorbox{induefrasi}{aimpro, colback=blu50, colframe=blu, boxrule=0pt, leftrule=4pt, arc=4pt, fontupper=\large\color{inchiostro}}
\newtcolorbox{riquadroInfo}[1]{aimpro, colback=blu50, colframe=bluchiaro, title={\textcolor{blu}{#1}}, colbacktitle=blu50, titlerule=0pt}
\newtcolorbox{riquadroOk}[1]{aimpro, colback=verde50, colframe=verde!25, title={\textcolor{verde}{#1}}, colbacktitle=verde50, titlerule=0pt}
\newtcolorbox{riquadroRotto}[1]{aimpro, colback=rosso50, colframe=rosso!20, title={\textcolor{rosso}{#1}}, colbacktitle=rosso50, titlerule=0pt}
\newtcolorbox{riquadroNota}[1]{aimpro, colback=ardesia50, colframe=linea, title={\textcolor{viola}{#1}}, colbacktitle=ardesia50, titlerule=0pt}
\newtcolorbox{riquadroCitazione}[1]{aimpro, colback=white, colframe=viola, boxrule=0pt, leftrule=4pt, arc=0pt, title={\textcolor{viola}{#1}}, colbacktitle=white, titlerule=0pt, fontupper=\itshape}
\newtcolorbox{citazione}{enhanced, frame hidden, colback=white, left=28pt, fontupper=\Large\bfseries\color{inchiostro}, before skip=14pt, after skip=14pt,
  overlay={\node[anchor=north west, font=\fontsize{48}{48}\selectfont\bfseries, text=viola] at ([xshift=2pt, yshift=6pt]frame.north west) {\textquotedblleft};}}
\newtcolorbox{numero}{enhanced, colback=white, colframe=linea, boxrule=0.6pt, arc=6pt, halign=center, valign=center, left=2pt, right=2pt, top=6pt, bottom=6pt}
\newtcolorbox{schermata}[1]{enhanced, colback=white, colframe=inchiostro, boxrule=1.6pt, arc=10pt, fontupper=\small, title={#1}, fonttitle=\bfseries\small, colbacktitle=blu, coltitle=white, halign title=center, left=7pt, right=7pt}
\newtcolorbox{persona}[2]{aimpro, colback=white, colframe=linea, title={\textcolor{inchiostro}{#1}\hfill\colorbox{bluchiaro}{\textcolor{blu}{\scriptsize\,#2\,}}}, colbacktitle=ardesia50, titlerule=0.6pt, fonttitle=\bfseries\large, fontupper=\small}
\tcbset{codice/.style={aimpro, colback=ardesia50, colframe=linea, coltitle=muted, colbacktitle=ardesia50, titlerule=0pt, fonttitle=\footnotesize\bfseries}}
\newcommand{\etichetta}[1]{\colorbox{bluchiaro}{\textcolor{blu}{\scriptsize\bfseries\,#1\,}}}
\newcommand{\capinfo}[2]{{\color{muted}\large #1}\par{\color{muted}\itshape #2}\par\medskip}
`;

/** Una rete di punti luminosi per la copertina (come l'immagine del sito), sempre la stessa. */
function reteTex() {
  let seme = 7;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const p = Array.from({ length: 55 }, () => [6 + Math.pow(caso(), .8) * 15, -1 - caso() * 17]);
  const out = [];
  for (let a = 0; a < p.length; a += 1) for (let b = a + 1; b < p.length; b += 1) {
    if ((p[a][0] - p[b][0]) ** 2 + (p[a][1] - p[b][1]) ** 2 < 3.2 ** 2) out.push(`\\draw[cielo!70, opacity=.35, line width=.3pt] (${p[a][0].toFixed(2)},${p[a][1].toFixed(2)}) -- (${p[b][0].toFixed(2)},${p[b][1].toFixed(2)});`);
  }
  p.forEach(([x, y], k) => out.push(`\\fill[cielo, opacity=.25] (${x.toFixed(2)},${y.toFixed(2)}) circle (${(0.09 + (k % 4) * 0.03).toFixed(2)}); \\fill[white] (${x.toFixed(2)},${y.toFixed(2)}) circle (${(0.03 + (k % 4) * 0.012).toFixed(3)});`));
  return out.join('\n');
}

/** La copertina: il blu notte con la rete e il logo AIM-PRO; sotto, il corso e l'università. */
function copertina({ titolo, sottotitolo, riga }) {
  return String.raw`\begin{titlepage}
\begin{tikzpicture}[remember picture, overlay, shift={(current page.north west)}]
  \definecolor{cielo}{HTML}{60A5FA}
  \shade[inner color=blu!80!cyan, outer color=notte2] (0,0) rectangle (\paperwidth,-0.70\paperheight);
  \fill[notte2, opacity=.35] (0,-0.70\paperheight) rectangle (\paperwidth,-0.55\paperheight);
  ${reteTex()}
  \node[anchor=north west] at (2.2,-2.2) {\logoaimpro[white]{5.2cm}};
  \node[anchor=north west, text width=13.5cm, align=flush left] at (2.2,-9.6) {\hyphenpenalty=10000\exhyphenpenalty=10000%
    {\color{menta}\bfseries\large\MakeUppercase{${tex(sottotitolo)}}}\par\vspace{8pt}%
    {\color{white}\bfseries\fontsize{40}{46}\selectfont ${tex(titolo)}\par}\vspace{12pt}%
    {\color{bluchiaro}\large ${tex(riga)}}};
  \fill[viola] (0,-0.70\paperheight) rectangle (0.55\paperwidth,{-0.70\paperheight-4pt});
  \fill[menta] (0.55\paperwidth,-0.70\paperheight) rectangle (\paperwidth,{-0.70\paperheight-4pt});
  \node[anchor=north west, text width=14cm, align=flush left] at (2.2,{-0.70\paperheight-1.6cm}) {\hyphenpenalty=10000%
    {\color{inchiostro}\bfseries\Large ${tex(CORSO)}\par}\vspace{6pt}%
    {\color{muted}\normalsize ${tex(UNIVERSITA)}}};
  \node[anchor=south west] at (2.2,2.0cm-\paperheight) {\logoaimpro{3.4cm}};
  \node[anchor=south east] at (\paperwidth-2.2cm,2.0cm-\paperheight) {\IfFileExists{img/unisalento.png}{\includegraphics[height=1.55cm]{img/unisalento.png}}{\color{inchiostro}\bfseries\large ${tex(UNIVERSITA)}}};
\end{tikzpicture}
\end{titlepage}
`;
}

/** Il retro della copertina: chi, cosa, quando. */
function colophon(righe) {
  return String.raw`\thispagestyle{empty}
\vspace*{\fill}
{\small\color{muted}
${righe.map((r) => `${r}\\par\\smallskip`).join('\n')}
}
\clearpage
`;
}

const oggi = () => new Date().toLocaleDateString('it-IT', { dateStyle: 'long' });

/** Slug unici per le Task Force (due gruppi con nomi simili non collidono). */
function uniqueSlugs(groups) {
  const used = new Set();
  const out = new Map();
  for (const g of groups) {
    let s = labelSlug(g.name);
    for (let i = 2; used.has(s); i += 1) s = `${labelSlug(g.name)}-${i}`;
    used.add(s);
    out.set(g.id, s);
  }
  return out;
}

const pad = (n) => String(n).padStart(2, '0');

/** Registro degli agenti (appendice): chi, dove, da dove viene, chi l'ha ripreso. */
function registryTex(ordered, slugs) {
  const rows = [];
  for (const g of ordered) {
    for (const a of items(g.data?.agents)) {
      const lab = labelSlug(`agente:${slugs.get(g.id)}:${a.id}`);
      const wfs = usedIn(ordered, g.id, a.id).map(({ group, wf }) => `${wf.nome || 'Workflow'}${group.id === g.id ? '' : ` (${group.name})`}`);
      const da = a.origine ? `copiato da ${a.origine.nome || 'agente'} di ${a.origine.groupName}` : '';
      const by = reusers(ordered, a.id);
      rows.push([`\\hyperref[${lab}]{\\textbf{${tex(a.nome || '---')}}}${a.socratico ? ' \\newline{\\footnotesize socratico}' : ''}`, tex(g.name), cella(a.ruolo),
        cella([wfs.length ? `Nei workflow: ${wfs.join(', ')}` : 'In nessun workflow', da, by.length ? `ripreso da ${by.join(', ')}` : ''].filter(Boolean).join('. '))]);
    }
  }
  if (!rows.length) return '\\textit{Nessun agente.}\n';
  const cols = [1.1, 1, 2.2, 1.9];
  const spec = cols.map((w) => `>{\\raggedright\\arraybackslash\\hsize=${(w * cols.length / cols.reduce((x, y) => x + y)).toFixed(3)}\\hsize}X`).join('');
  return ['{\\small\\renewcommand{\\arraystretch}{1.25}', `\\begin{xltabular}{\\linewidth}{@{}${spec}@{}}`, '\\arrayrulecolor{linea}\\toprule',
    `\\rowcolor{blu50}${['Agente', 'Task Force', 'Ruolo', 'Dove e da dove'].map((h) => `\\textcolor{blu}{\\textbf{${h}}}`).join(' & ')} \\\\`,
    '\\midrule\n\\endhead', '\\bottomrule\n\\endfoot', rows.map((r) => r.join(' & ') + ' \\\\').join('\n\\midrule[0.2pt]\n'), '\\end{xltabular}}\n'].join('\n');
}

/** Il logo dell'Università del Salento, per la copertina (se il file c'è). */
let UNISALENTO;
function unisalento() {
  if (UNISALENTO === undefined) {
    try { UNISALENTO = fs.readFileSync(new URL('./assets/unisalento.png', import.meta.url)); } catch { UNISALENTO = null; }
  }
  return UNISALENTO ? { 'img/unisalento.png': UNISALENTO } : {};
}

/**
 * Il libro come progetto: { 'main.tex', 'preambolo.tex', 'capitoli/NN-….tex', 'appendici.tex', 'img/unisalento.png' }.
 * Una parte per settore, un capitolo per Task Force; in appendice il registro degli agenti e i prompt.
 */
export function bookProject(groups, { titolo = 'Agenti al Lavoro', sottotitolo = "Libro dei casi d'uso" } = {}) {
  const bySettore = bookOrder(groups);
  const ordered = bySettore.flatMap((x) => x.groups);
  const slugs = uniqueSlugs(ordered);
  const files = { 'preambolo.tex': `${PREAMBLE}${logoTex()}\n`, ...unisalento() };

  const inputs = [];
  let n = 0;
  for (const { settore, groups: gs } of bySettore) {
    inputs.push(`\\part{${tex(settore)}}`);
    for (const g of gs) {
      n += 1;
      const name = `capitoli/${pad(n)}-${slugs.get(g.id)}.tex`;
      files[name] = groupToLatex(g, { slug: slugs.get(g.id), allGroups: ordered, inBook: true });
      inputs.push(`\\input{${name.replace(/\.tex$/, '')}}`);
    }
  }

  const prompts = ordered.map((g) => promptTex(capitolo(g, { groups: ordered, inBook: true, slug: slugs.get(g.id) }), { slug: slugs.get(g.id), heading: 'section', label: `app:prompt:${slugs.get(g.id)}` })).join('\n');
  files['appendici.tex'] = [
    '\\appendix',
    '\\chapter{Registro degli agenti}\\label{app:registro}',
    'Tutti gli agenti del libro in una tabella: dove lavorano, da dove vengono e chi li ha ripresi. Il nome rimanda al prompt completo.\n',
    registryTex(ordered, slugs),
    '\\chapter{I prompt degli agenti}\\label{app:prompt}',
    'I prompt nella versione finale, con le versioni precedenti e il motivo di ogni cambiamento. Nei capitoli c\'è la storia; qui il testo esatto, per chi vuole riprovarli.\n',
    prompts || '\\textit{Nessuna Task Force.}',
  ].join('\n');

  const nAgents = ordered.reduce((k, g) => k + items(g.data?.agents).length, 0);
  const nWf = ordered.reduce((k, g) => k + workflowsOf(g.data).length, 0);
  const elencoCap = bySettore.map(({ settore, groups: gs }) => `\\item[${tex(settore)}] ${gs.map((g) => `Capitolo~\\ref{cap:${slugs.get(g.id)}}: ${tex(filled(g.data?.titolo) ? g.data.titolo.trim() : g.name)} \\textit{(${tex(g.name)})}`).join(' \\newline\n')}`);
  const sezioni = SEZIONI.map((s, i) => `  \\item \\textbf{${tex(s.titolo)}} \\textcolor{muted}{(${tex(s.da)})}`).join('\n');

  files['main.tex'] = String.raw`% Libro "Agenti al Lavoro" — progetto LaTeX generato da AIM-PRO Lab, nello stile di AIM-PRO.
% Su Overleaf: New Project → Upload Project → questo .zip. Compilatore: pdfLaTeX (predefinito).
% capitoli/ = un capitolo per Task Force; appendici.tex = registro degli agenti e prompt.
% Label: cap:<task-force>, sec:<task-force>:<sezione>, wf-<task-force>-<id>, agente-<task-force>-<id>, app:registro, app:prompt.
\documentclass[11pt,a4paper,openany,oneside]{book}
\input{preambolo}
\title{${tex(titolo)}}
\author{${tex(CORSO)}}
\date{${tex(oggi())}}

\begin{document}
\frontmatter
${copertina({ titolo, sottotitolo, riga: `${ordered.length} progetti \u00b7 ${nAgents} agenti \u00b7 ${nWf} workflow` })}
${colophon([
    `\\textbf{\\color{inchiostro}${tex(titolo)}} \\textperiodcentered{} ${tex(sottotitolo)}`,
    `${tex(CORSO)}, ${tex(UNIVERSITA)}.`,
    `Realizzato con AIM-PRO Lab nell'ambito del progetto ${tex(PROGETTO)}.`,
    `I capitoli sono scritti dalle Task Force del corso: i testi, le scelte e gli errori sono loro. Il testo di raccordo e l'impaginazione sono generati dai dati del lavoro.`,
    tex(oggi()),
  ])}
\chapter*{Come leggere questo libro}
\markboth{Come leggere questo libro}{}
Questo libro raccoglie i progetti del \textbf{${tex(CORSO)}}: ${ordered.length} Task Force, ${nAgents} agenti, ${nWf} workflow.
Ogni gruppo è partito da un problema vero del proprio lavoro e ha progettato, in due giorni, una piccola squadra di agenti AI
con le persone al centro: chi la usa, chi ne subisce gli effetti, chi la controlla. Poi l'ha costruita, l'ha messa alla prova e ne ha discusso i limiti.

Ogni capitolo racconta un progetto, sempre con le stesse sei sezioni:
\begin{enumerate}
${sezioni}
\end{enumerate}
In apertura di ogni capitolo trovate il progetto \textit{in due frasi} e \textit{in numeri}. In appendice ci sono il registro di tutti gli agenti
(Appendice~\ref{app:registro}) e i loro prompt completi, con le versioni (Appendice~\ref{app:prompt}).

\section*{I progetti, per settore}
\begin{description}[style=nextline,leftmargin=1em,labelindent=0pt,font=\color{blu}\bfseries]
${elencoCap.join('\n') || '\\item[---] Nessuna Task Force.'}
\end{description}

\tableofcontents

\mainmatter
${inputs.join('\n')}

\input{appendici}
\end{document}
`;
  return files;
}

/** Il capitolo di una sola Task Force come progetto autonomo, con copertina e prompt in fondo. */
export function groupProject(group, allGroups = [group]) {
  const slug = labelSlug(group.name);
  const titolo = filled(group.data?.titolo) ? group.data.titolo.trim() : group.name;
  const all = allGroups.some((g) => g.id === group.id) ? allGroups : [group, ...allGroups];
  return {
    'preambolo.tex': `${PREAMBLE}${logoTex()}\n`,
    ...unisalento(),
    [`capitoli/${slug}.tex`]: groupToLatex(group, { slug, allGroups: all }),
    'main.tex': String.raw`% Capitolo di una Task Force — generato da AIM-PRO Lab, nello stile di AIM-PRO.
% Su Overleaf: New Project → Upload Project → questo .zip. Compilatore: pdfLaTeX (predefinito).
\documentclass[11pt,a4paper,openany,oneside]{book}
\input{preambolo}
\title{${tex(titolo)}}
\author{Task Force ${tex(group.name)}}
\date{${tex(oggi())}}

\begin{document}
\frontmatter
${copertina({ titolo, sottotitolo: `Task Force ${group.name}`, riga: filled(group.data?.membri) ? group.data.membri.trim() : '' })}
\mainmatter
\input{capitoli/${slug}}
\end{document}
`,
  };
}

/**
 * Un progetto in un solo file .tex (preambolo e capitoli incorporati), comodo per
 * "Apri in Overleaf" o per incollarlo in un progetto esistente. Le immagini restano
 * fuori: la copertina mostra il nome dell'università al posto del logo.
 */
export function singleFile(files) {
  const read = (name) => { const v = files[name] ?? files[`${name}.tex`]; return typeof v === 'string' ? v : ''; };
  return files['main.tex']
    .replace('\\input{preambolo}', () => read('preambolo.tex'))
    .replace(/\\input\{([^}]+)\}/g, (m, name) => (name === 'preambolo' ? m : read(`${name}.tex`)));
}
