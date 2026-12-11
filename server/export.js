// Export in Markdown: il capitolo di una Task Force e il libro intero.
// Stessa struttura del libro LaTeX (server/latex.js): il racconto viene da
// server/narrativa.js (sei sezioni, blocchi neutri) e qui diventa Markdown, con
// il workflow in Mermaid. Funzioni pure (nessun accesso al DB), testate in test/export.test.js.

import { MODELLI, items, filled, reusers, SETTORI } from '../public/js/model.js';
import { workflowsOf, buildCatalog, toMermaid, usedIn } from '../public/js/grafo-core.js';
import { capitolo, SEZIONI, CORSO, UNIVERSITA, PROGETTO } from './narrativa.js';

const NA = '—';

/** Numero romano (per le parti del libro). */
export const roman = (n) => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');

/** Testo libero dentro una cella di tabella: niente pipe né a capo. */
export function cell(v) {
  if (!filled(v)) return NA;
  return String(v).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>').trim();
}

function table(headers, rows) {
  if (!rows.length) return '*Nessuna riga.*\n';
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`),
  ].join('\n') + '\n';
}

/** Blocco di codice con un recinto più lungo di qualunque sequenza di backtick nel testo. */
function codeBlock(text, lang = 'text') {
  const t = String(text || '').replace(/\s+$/, '');
  const longest = Math.max(2, ...(t.match(/`+/g) || []).map((m) => m.length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${lang}\n${t || '(vuoto)'}\n${fence}\n`;
}

const TONI = { info: 'ℹ️', ok: '✅', rotto: '⚠️', nota: '📝', citazione: '💬' };
const quote = (text) => String(text).trim().split('\n').map((l) => (l.trim() ? `> ${l}` : '>')).join('\n');
const slugOf = (name) => String(name || 'tf').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tf';

/** Un blocco del racconto in Markdown. */
function bloccoMd(b, ctx) {
  switch (b.t) {
    case 'p': return `${b.testo}\n`;
    case 'titoletto': return `${ctx.H3} ${b.testo}\n`;
    case 'elenco': return `${b.items.map((x, i) => `${b.numerato ? `${i + 1}.` : '-'} ${x}`).join('\n')}\n`;
    case 'box': {
      const corpo = b.items ? b.items.map((x) => `- ${x}`).join('\n') : b.testo;
      return `${quote(`${TONI[b.tono] || TONI.info} **${b.titolo || ''}**\n\n${corpo}`)}\n`;
    }
    case 'citazione': return `${quote(`*«${b.testo}»*${b.chi ? `\n\n— ${b.chi}` : ''}`)}\n`;
    case 'numeri': return b.items.length ? table(b.items.map((x) => x.label), [b.items.map((x) => `**${x.n}**`)]) : '';
    case 'tabella': return `${table(b.colonne.map((c) => c.h), b.righe)}${b.nota ? `\n*${b.nota}*\n` : ''}`;
    case 'persone': return b.items.map((p) => [
      `**${p.nome}**${p.tipo ? ` · *${p.tipo}*` : ''}\n`,
      p.frase ? `${quote(`*«${p.frase}»*`)}\n` : '',
      p.righe.map(([k, v]) => `- **${k}.** ${String(v).replace(/\n+/g, ' ')}`).join('\n'),
      p.nota ? `\n*${p.nota}*` : '',
    ].filter(Boolean).join('\n') + '\n').join('\n');
    case 'storyboard': return table(b.items.map((x) => x.titolo), [b.items.map((x) => x.testo)]);
    case 'workflow': return `${codeBlock(toMermaid(b.wf, { doc: b.group.data, catalog: ctx.catalog, groupId: b.group.id }), 'mermaid')}\n*${b.didascalia}*\n`;
    case 'barre': return table(['Tipo di test', 'Passati', 'Parziali', 'Falliti'], b.serie.map((s) => [s.label, s.passato, s.parziale, s.fallito]));
    case 'codice': return `${b.titolo ? `**${b.titolo}**\n\n` : ''}${codeBlock(b.testo, b.lingua || 'text')}`;
    case 'rimando': return `→ ${b.testo}: ${ctx.inBook ? 'Appendice B · I prompt degli agenti' : 'in fondo al capitolo'}.\n`;
    default: return '';
  }
}

/** I prompt completi di una Task Force, con le versioni precedenti. */
function promptMd(cap, H) {
  const out = [];
  if (!cap.prompt.length) out.push('*Nessun agente.*\n');
  for (const a of cap.prompt) {
    const tags = [a.socratico ? 'socratico' : '', a.modello ? `modello ${a.modello.toLowerCase()}` : '', a.temperatura !== undefined && a.temperatura !== '' ? `temperatura ${a.temperatura}` : '',
      a.versioni.length ? `versione ${a.versioni.length}` : ''].filter(Boolean);
    out.push(`${H} ${a.agente}\n`);
    if (tags.length) out.push(`*${tags.join(' · ')}*\n`);
    out.push(codeBlock(a.testo));
    const prec = a.versioni.filter((v) => v.n < a.versioni.length);
    if (prec.length) {
      out.push('**Le versioni precedenti**\n');
      for (const v of prec) out.push(`**v${v.n}.** ${v.nota || ''}\n`, codeBlock(v.testo));
    }
  }
  return out.join('\n');
}

/**
 * Il capitolo di una Task Force, in sei sezioni.
 * @param opts.depth   livello del titolo del capitolo (1 = #)
 * @param opts.inBook  nel libro i prompt completi vanno in appendice
 * @param opts.groups  tutte le Task Force (catalogo, riuso)
 */
export function groupToMarkdown(group, { depth = 1, inBook = false, groups = [group], numero } = {}) {
  const all = groups.some((g) => g.id === group.id) ? groups : [group, ...groups];
  const cap = capitolo(group, { groups: all, inBook, slug: slugOf(group.name) });
  const H = (k) => '#'.repeat(Math.min(6, depth + k));
  const ctx = { catalog: buildCatalog(all), inBook, H3: H(2) };
  const out = [];
  out.push(`${H(0)} ${numero ? `Capitolo ${numero} · ` : ''}${cap.titolo}\n`);
  out.push(`*Task Force ${cap.gruppo}${cap.settore ? ` · ${cap.settore}` : ''}*${cap.membri ? `  \n${cap.membri}` : ''}\n`);
  if (!inBook) out.push(`*${CORSO} · ${UNIVERSITA} · AIM-PRO*\n`);
  if (cap.sintesi) out.push(`${quote(`**In due frasi.** ${cap.sintesi}`)}\n`);
  if (cap.numeri.length) out.push(bloccoMd({ t: 'numeri', items: cap.numeri }, ctx));
  cap.sezioni.forEach((s, i) => {
    out.push(`${H(1)} ${i + 1}. ${s.titolo}\n`);
    out.push(...s.blocchi.map((b) => bloccoMd(b, ctx)));
  });
  if (!inBook) out.push(`${H(1)} I prompt degli agenti\n`, promptMd(cap, H(2)));
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Ordine delle Task Force nel libro: per settore (nell'ordine dell'elenco), poi per data di creazione. */
export function bookOrder(groups) {
  const settoreOf = (g) => (SETTORI.includes(g.data?.settore) ? g.data.settore : 'Altro');
  return SETTORI.map((settore) => ({ settore, groups: groups.filter((g) => settoreOf(g) === settore) }))
    .filter((x) => x.groups.length);
}

/**
 * Il libro intero: titolo e corso, come leggerlo, una parte per settore con un
 * capitolo per Task Force; in appendice il registro degli agenti e i prompt.
 */
export function bookToMarkdown(groups, { titolo = 'Agenti al Lavoro', sottotitolo = "Libro dei casi d'uso" } = {}) {
  const out = [];
  const bySettore = bookOrder(groups);
  const ordered = bySettore.flatMap((x) => x.groups);
  const nAgents = ordered.reduce((n, g) => n + items(g.data?.agents).length, 0);
  const nWf = ordered.reduce((n, g) => n + workflowsOf(g.data).length, 0);
  out.push(`# ${titolo}\n`, `**${sottotitolo}**\n`);
  out.push(`${CORSO}  \n${UNIVERSITA} · ${PROGETTO}\n`);
  out.push(`*${ordered.length} progetti · ${nAgents} agenti · ${nWf} workflow · ${new Date().toLocaleDateString('it-IT', { dateStyle: 'long' })}*\n`);

  out.push('## Come leggere questo libro\n');
  out.push(`Questo libro raccoglie i progetti del **${CORSO}**. Ogni gruppo è partito da un problema vero del proprio lavoro e ha progettato una piccola squadra di agenti AI con le persone al centro: chi la usa, chi ne subisce gli effetti, chi la controlla. Poi l'ha costruita, l'ha messa alla prova e ne ha discusso i limiti.\n`);
  out.push('Ogni capitolo racconta un progetto, sempre con le stesse sei sezioni:\n');
  out.push(SEZIONI.map((s, i) => `${i + 1}. **${s.titolo}** *(${s.da})*`).join('\n') + '\n');
  out.push('In appendice ci sono il registro di tutti gli agenti (Appendice A) e i loro prompt completi, con le versioni (Appendice B).\n');

  out.push('## Indice\n');
  let n = 0;
  bySettore.forEach(({ settore, groups: gs }, i) => {
    out.push(`- **Parte ${roman(i + 1)} · ${settore}**`);
    gs.forEach((g) => { n += 1; out.push(`  - Capitolo ${n} · ${filled(g.data?.titolo) ? g.data.titolo.trim() : g.name} *(${g.name})*`); });
  });
  out.push('- Appendice A · Registro degli agenti', '- Appendice B · I prompt degli agenti\n');

  n = 0;
  bySettore.forEach(({ settore, groups: gs }, i) => {
    out.push('---\n', `# Parte ${roman(i + 1)} · ${settore}\n`);
    gs.forEach((g) => { n += 1; out.push(groupToMarkdown(g, { depth: 2, numero: n, inBook: true, groups: ordered })); });
  });

  out.push('---\n', '# Appendice A · Registro degli agenti\n');
  const rows = [];
  for (const g of ordered) {
    for (const a of items(g.data?.agents)) {
      rows.push([a.nome, a.ruolo, g.name, MODELLI[a.modello] || a.modello, a.socratico ? 'sì' : 'no',
        usedIn(ordered, g.id, a.id).map(({ group, wf }) => `${wf.nome || 'Workflow'}${group.id === g.id ? '' : ` (${group.name})`}`).join(', '),
        a.origine ? `da ${a.origine.nome || 'agente'} di ${a.origine.groupName}` : '', reusers(ordered, a.id).join(', ')]);
    }
  }
  out.push(table(['Agente', 'Ruolo', 'Task Force', 'Modello', 'Socratico', 'Nei workflow', 'Origine', 'Riusato da'], rows));

  out.push('# Appendice B · I prompt degli agenti\n');
  for (const g of ordered) {
    out.push(`## ${g.name}\n`, promptMd(capitolo(g, { groups: ordered, inBook: true, slug: slugOf(g.name) }), '###'));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
