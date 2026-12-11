// L'app del prototipo (Capitolo 8): esegue il workflow di una Task Force con
// un'interfaccia grafica. Il grafo si illumina passo per passo, gli agenti
// rispondono (un modello, o il gruppo in simulazione), le persone nel ciclo
// approvano o decidono con un pulsante, alla fine c'è il registro dell'esecuzione.
//
// Lo stesso file serve in due posti:
//   - dentro AIM-PRO Lab («▶ Prova il prototipo»), con il modello del server;
//   - nel file .html scaricabile, che si apre con un doppio clic: qui il modello
//     è Ollama sul computer o Claude con una chiave incollata (resta nel browser).
// Per questo NON importa nulla e porta con sé il suo stile: il generatore
// (prototipo.js) lo copia così com'è dentro il file .html.

const STILE = `
.pa { --pa-primario: #5F56A5; --pa-primario-ink: #fff; --pa-menta: #A3D9CC; --pa-giallo: #FFC000; --pa-rosso: #E26D5A; --pa-verde: #2e8b6a;
  --pa-sfondo: #f6f5fb; --pa-carta: #fff; --pa-carta-2: #f1f0f8; --pa-ink: #1f1d33; --pa-muted: #625f7a; --pa-linea: #dedbea;
  font-family: Poppins, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--pa-ink); background: var(--pa-sfondo);
  display: flex; flex-direction: column; height: 100%; min-height: 0; font-size: 15px; line-height: 1.45; }
@media (prefers-color-scheme: dark) { .pa { --pa-primario: #A39CE3; --pa-primario-ink: #1b1838; --pa-sfondo: #15131f; --pa-carta: #1e1b2c; --pa-carta-2: #262236;
  --pa-ink: #ecebf5; --pa-muted: #a9a6bf; --pa-linea: #353048; --pa-verde: #5fc59e; } }
.pa * { box-sizing: border-box; }
.pa button, .pa input, .pa select, .pa textarea { font: inherit; color: inherit; }
.pa-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 16px; background: var(--pa-carta); border-bottom: 1px solid var(--pa-linea); }
.pa-logo { width: 34px; height: 34px; border-radius: 10px; background: var(--pa-primario); color: var(--pa-primario-ink); display: grid; place-items: center; font-weight: 700; flex: none; }
.pa-title { min-width: 0; flex: 1 1 240px; }
.pa-title b { display: block; font-size: 1.02rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pa-title small { color: var(--pa-muted); }
.pa-mode { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pa-mode select { width: auto; max-width: 100%; }
.pa-mode select, .pa-set input { border: 1px solid var(--pa-linea); background: var(--pa-carta); border-radius: 10px; padding: 6px 10px; }
.pa-btn { border: 1px solid var(--pa-linea); background: var(--pa-carta); border-radius: 10px; padding: 7px 14px; cursor: pointer; font-weight: 600; }
.pa-btn:hover:not(:disabled) { border-color: var(--pa-primario); color: var(--pa-primario); }
.pa-btn.primary { background: var(--pa-primario); border-color: var(--pa-primario); color: var(--pa-primario-ink); }
.pa-btn.primary:hover:not(:disabled) { filter: brightness(1.08); color: var(--pa-primario-ink); }
.pa-btn.ok { background: var(--pa-verde); border-color: var(--pa-verde); color: #fff; }
.pa-btn.no { background: var(--pa-rosso); border-color: var(--pa-rosso); color: #fff; }
.pa-btn:disabled { opacity: .5; cursor: default; }
.pa-set { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding: 8px 16px; background: var(--pa-carta-2); border-bottom: 1px solid var(--pa-linea); font-size: .85rem; }
.pa-set[hidden] { display: none; }
.pa-set label { display: flex; gap: 6px; align-items: center; }
.pa-set input { min-width: 220px; }
.pa-set small { color: var(--pa-muted); flex-basis: 100%; }
.pa-set code { background: var(--pa-carta); padding: 1px 6px; border-radius: 6px; }
.pa-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.pa-graph { flex: none; max-height: 40vh; overflow: auto; padding: 12px 16px; border-bottom: 1px solid var(--pa-linea); background: var(--pa-carta); }
.pa-graph svg { display: block; width: 100%; height: auto; margin: 0 auto; }
@media (max-width: 600px) { .pa-graph svg { min-width: 460px; } }
.pa-scroll { flex: 1; min-height: 0; overflow-y: auto; }
.pa-run { max-width: 940px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
@media (max-width: 820px) { .pa-graph { max-height: 30vh; } }
.pa-reply-label { margin: 10px 0 0; font-size: .78rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--pa-primario); }
.pa-reply-label + .pa-scena { border-left-color: var(--pa-giallo); background: color-mix(in srgb, var(--pa-giallo) 10%, var(--pa-carta)); }
.pa-scena blockquote { margin: 6px 0; font-size: 1.05rem; font-weight: 600; }
.pa-scena p { margin: 4px 0; font-size: .9rem; }
.pa-casi { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 2px; }
.pa-caso { border: 1px dashed var(--pa-primario); background: transparent; color: var(--pa-primario); border-radius: 99px; padding: 3px 10px; font-size: .8rem; font-weight: 600; cursor: pointer; text-align: left; }
.pa-caso:hover { background: color-mix(in srgb, var(--pa-primario) 10%, transparent); }
.pa-reply { margin-top: 4px; }
.pa-n rect { fill: var(--pa-carta); stroke: var(--pa-linea); stroke-width: 2; transition: fill .3s, stroke .3s; }
.pa-n.agente rect { stroke: var(--pa-primario); }
.pa-n.umano rect { stroke: var(--pa-giallo); }
.pa-n.ingresso rect, .pa-n.uscita rect { stroke: var(--pa-menta); }
.pa-n text { fill: var(--pa-ink); font-size: 14px; font-weight: 600; }
.pa-n text.sub { font-size: 11px; font-weight: 400; fill: var(--pa-muted); }
.pa-n.done rect { fill: var(--pa-carta-2); }
.pa-n.on rect { fill: var(--pa-primario); stroke: var(--pa-primario); }
.pa-n.on text { fill: var(--pa-primario-ink); }
.pa-n.on { animation: pa-pulse 1.4s ease-in-out infinite; }
@keyframes pa-pulse { 50% { opacity: .75; } }
.pa-e path { fill: none; stroke: var(--pa-linea); stroke-width: 2; }
.pa-e.back path { stroke-dasharray: 6 5; }
.pa-e.used path { stroke: var(--pa-primario); stroke-width: 3; }
.pa-e text { font-size: 11px; fill: var(--pa-muted); }
.pa-card { background: var(--pa-carta); border: 1px solid var(--pa-linea); border-left: 5px solid var(--pa-linea); border-radius: 14px; padding: 12px 14px; }
.pa-card.agente { border-left-color: var(--pa-primario); }
.pa-card.umano { border-left-color: var(--pa-giallo); }
.pa-card.ingresso, .pa-card.uscita, .pa-card.fine { border-left-color: var(--pa-menta); }
.pa-card.errore { border-left-color: var(--pa-rosso); }
.pa h3 { font-family: inherit; letter-spacing: normal; text-transform: none; color: inherit; }
.pa-card h3 { margin: 0 0 4px; font-size: 1rem; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pa-chip { font-size: .72rem; font-weight: 600; padding: 2px 8px; border-radius: 99px; background: var(--pa-carta-2); color: var(--pa-muted); }
.pa-note { color: var(--pa-muted); font-size: .88rem; margin: 0 0 6px; }
.pa-card details { margin: 6px 0; font-size: .86rem; }
.pa-card summary { cursor: pointer; color: var(--pa-primario); font-weight: 600; }
.pa-text { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--pa-carta-2); border-radius: 10px; padding: 8px 10px; margin: 6px 0; font-size: .9rem; }
.pa-text.mono { font-family: "Roboto Mono", ui-monospace, Menlo, monospace; font-size: .8rem; }
.pa-reply { white-space: pre-wrap; overflow-wrap: anywhere; margin: 8px 0 0; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--pa-primario) 10%, var(--pa-carta)); }
.pa-card textarea { width: 100%; min-height: 76px; resize: vertical; border: 1px solid var(--pa-linea); border-radius: 10px; padding: 8px 10px; background: var(--pa-carta); margin: 6px 0; }
.pa-card textarea:focus, .pa-set input:focus, .pa-mode select:focus { outline: 2px solid var(--pa-primario); outline-offset: 1px; }
.pa-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
.pa-line { color: var(--pa-muted); font-size: .88rem; padding: 0 6px; }
.pa-wait { display: inline-flex; gap: 4px; margin: 6px 0; }
.pa-wait i { width: 7px; height: 7px; border-radius: 50%; background: var(--pa-muted); animation: pa-dot 1.2s infinite; }
.pa-wait i:nth-child(2) { animation-delay: .15s; } .pa-wait i:nth-child(3) { animation-delay: .3s; }
@keyframes pa-dot { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
.pa-card.done-card .pa-actions, .pa-card.done-card textarea { display: none; }
.pa-answer { margin: 6px 0 0; font-weight: 600; }
.pa-stats { display: flex; gap: 14px; flex-wrap: wrap; font-size: .9rem; margin: 6px 0; }
.pa-stats b { font-size: 1.2rem; display: block; }
@media (prefers-reduced-motion: reduce) { .pa-n.on, .pa-wait i { animation: none; } }
`;

// ---------------------------------------------------------------------------
// Il motore: esegue il grafo (stessa logica del prototipo Python)
// ---------------------------------------------------------------------------

export const MAX_GIRI = 3;
const SCELTA_SISTEMA = 'Scegli la strada giusta in un workflow. Rispondi solo con un numero.';

const etichetta = (f, NODI) => f.condizione || `${f.ritorno ? 'torna a ' : 'avanti verso '}${NODI[f.a].nome}`;

/**
 * Esegue il workflow. `io` collega il motore al mondo:
 *   input(nodo) → testo · agente(nodo, agente, messaggio) → testo · umano(nodo, arriva) → { testo, approvato, nota }
 *   scegli(nodo, etichette, risultato) → indice · modello({ tipo, agente, sistema, messaggio, temperatura }) → testo (o null)
 *   entra(key), ritorno(freccia), uscita(nodo, finale, percorso), frecce(scelte)  (facoltativi, per l'interfaccia)
 * Restituisce { registro (Markdown), passi, chiamate, percorso, finale }.
 */
export async function runWorkflow(D, io) {
  const NODI = Object.fromEntries(D.nodi.map((n) => [n.key, n]));
  const ordine = D.nodi.map((n) => n.key);
  const FRECCE = D.frecce.map((f, i) => ({ ...f, i }));
  const prodotto = {};
  const giri = {};
  const percorso = [];
  const righe = [];
  let passi = 0;
  let chiamate = 0;
  let modelloUsato = null;
  let finale = '';
  const annota = (titolo, testo) => righe.push(`### ${titolo}\n\n${String(testo || '').trim() || '(vuoto)'}\n`);
  const entrate = (k) => FRECCE.filter((f) => f.a === k && f.da in prodotto && NODI[f.da].tipo !== 'ingresso')
    .map((f) => `[${NODI[f.da].nome}]\n${prodotto[f.da]}`);
  const messaggioPer = (k) => {
    const parti = entrate(k);
    return `Input del caso:\n${prodotto._input || ''}${parti.length ? `\n\nDai passi precedenti:\n\n${parti.join('\n\n')}` : ''}`;
  };
  const chiama = async (args) => {
    const r = await io.modello?.(args);
    if (r == null) return null;
    chiamate += 1;
    modelloUsato = io.nomeModello?.() || 'modello';
    return String(r).trim();
  };

  async function scegliUscite(k, uscite, risultato, approvato) {
    if (!approvato) {
      const indietro = uscite.filter((f) => f.ritorno && (giri[f.i] || 0) < MAX_GIRI);
      if (!indietro.length) io.nota?.('Nessuna strada senza approvazione: il processo si ferma qui.');
      return indietro.slice(0, 1);
    }
    if (NODI[k].tipo === 'umano') uscite = uscite.filter((f) => !f.ritorno);
    const possibili = uscite.filter((f) => !f.ritorno || (giri[f.i] || 0) < MAX_GIRI);
    if (possibili.length !== uscite.length) io.nota?.(`Limite di ${MAX_GIRI} giri raggiunto: niente più ritorni.`);
    if (possibili.length <= 1) return possibili;
    if (!possibili.some((f) => f.condizione)) return possibili.filter((f) => !f.ritorno); // in parallelo
    const nomi = possibili.map((f) => etichetta(f, NODI));
    if (NODI[k].tipo === 'agente' && io.modello) {
      const domanda = `Ecco il risultato di un passo di un workflow:\n\n${risultato}\n\nQuale di queste condizioni vale? Rispondi SOLO con il numero.\n${nomi.map((x, i) => `${i + 1}. ${x}`).join('\n')}`;
      try {
        const r = await chiama({ tipo: 'scelta', sistema: SCELTA_SISTEMA, messaggio: domanda, temperatura: 0 });
        const num = Number(String(r ?? '').replace(/\D/g, '').slice(0, 2));
        if (num >= 1 && num <= possibili.length) {
          io.nota?.(`Il modello sceglie: ${nomi[num - 1]}`);
          return [possibili[num - 1]];
        }
      } catch (e) {
        io.nota?.(`Il modello non sceglie (${e.message}).`);
      }
    }
    const i = await io.scegli(NODI[k], nomi, risultato);
    return [possibili[Math.max(0, Math.min(possibili.length - 1, i))]];
  }

  const daFare = D.nodi.filter((n) => n.tipo === 'ingresso').map((n) => n.key);
  while (daFare.length && passi < 50) {
    daFare.sort((a, b) => ordine.indexOf(a) - ordine.indexOf(b));
    const k = daFare.shift();
    const n = NODI[k];
    passi += 1;
    percorso.push(n.nome);
    io.entra?.(k);
    let approvato = true;
    if (n.tipo === 'ingresso') {
      const testo = await io.input(n);
      prodotto._input = testo;
      prodotto[k] = testo;
      annota(`Ingresso · ${n.nome}`, testo);
    } else if (n.tipo === 'agente') {
      const ag = n.agente ? D.agenti[n.agente] : null;
      const messaggio = messaggioPer(k);
      let risposta = null;
      if (ag && io.modello) {
        try {
          risposta = await chiama({ tipo: 'agente', agente: n.agente, sistema: ag.prompt, messaggio, temperatura: ag.temperatura });
        } catch (e) {
          io.nota?.(`${n.nome}: il modello non risponde (${e.message}). Scrivete voi la risposta.`);
        }
      }
      risposta = risposta ?? await io.agente(n, ag, messaggio);
      io.risposta?.(n, risposta, messaggio);
      prodotto[k] = risposta;
      annota(`Agente · ${n.nome}`, `**Riceve**\n\n${messaggio}\n\n**Risponde**\n\n${risposta}`);
    } else if (n.tipo === 'umano') {
      const arriva = entrate(k).join('\n\n') || prodotto._input || '';
      const livello = n.livello || 'approva';
      const r = await io.umano(n, arriva);
      approvato = r.approvato !== false;
      if (livello === 'informato') {
        prodotto[k] = `Informata/o: ${n.nome}`;
        annota(`Umano · ${n.nome} (informato)`, arriva);
      } else if (livello === 'decide') {
        prodotto[k] = `Decisione di ${n.nome}: ${r.testo || '(nessuna)'}`;
        annota(`Umano · ${n.nome} (decide)`, `**Arriva**\n\n${arriva}\n\n**Decisione**\n\n${r.testo || ''}`);
      } else {
        prodotto[k] = approvato ? `Approvato da ${n.nome}` : `Non approvato da ${n.nome}${r.nota ? `: ${r.nota}` : ''}`;
        annota(`Umano · ${n.nome} (approva)`, `**Arriva**\n\n${arriva}\n\n**Esito:** ${approvato ? 'approvato' : `NON approvato${r.nota ? `: ${r.nota}` : ''}`}`);
      }
    } else {
      // uscita: l'ultimo testo di ogni passo, nell'ordine in cui sono stati eseguiti
      const visti = [];
      for (const nome of percorso) {
        const key = ordine.find((x) => NODI[x].nome === nome && ['agente', 'umano'].includes(NODI[x].tipo));
        if (key && key in prodotto && !visti.includes(key)) visti.push(key);
      }
      finale = visti.map((x) => `[${NODI[x].nome}]\n${prodotto[x]}`).join('\n\n') || prodotto._input || '';
      io.uscita?.(n, finale, [...percorso]);
      annota(`Uscita · ${n.nome}`, `${finale}\n\nPercorso: ${percorso.join(' -> ')}`);
      continue;
    }
    const scelte = await scegliUscite(k, FRECCE.filter((f) => f.da === k), prodotto[k], approvato);
    io.frecce?.(scelte);
    for (const f of scelte) {
      if (f.ritorno) {
        giri[f.i] = (giri[f.i] || 0) + 1;
        io.ritorno?.(f, NODI[f.a]);
      }
      if (!daFare.includes(f.a)) daFare.push(f.a);
    }
  }
  const ora = io.ora ? io.ora() : new Date();
  const pad = (x) => String(x).padStart(2, '0');
  const testa = [`# Registro di esecuzione · ${D.titolo}`, '',
    `- Data: ${pad(ora.getDate())}/${pad(ora.getMonth() + 1)}/${ora.getFullYear()} ${pad(ora.getHours())}:${pad(ora.getMinutes())}`,
    `- Modalità: ${modelloUsato ? `modello ${modelloUsato}` : 'simulazione'}`,
    `- Passi eseguiti: ${passi}`,
    `- Chiamate al modello: ${chiamate}`, ''];
  return { registro: `${testa.join('\n')}\n${righe.join('\n')}`, passi, chiamate, percorso, finale, modello: modelloUsato };
}

// ---------------------------------------------------------------------------
// L'interfaccia
// ---------------------------------------------------------------------------

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : String(c));
  return n;
}
function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const c of kids) if (c != null) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
const LIVELLI = { informato: 'è informata', approva: 'approva', decide: 'decide' };
const W = 180;
const H = 64;

/** Il disegno del grafo, con i nodi che si accendono. */
function graphView(D) {
  const xs = D.nodi.map((n) => n.x ?? 0);
  const ys = D.nodi.map((n) => n.y ?? 0);
  const minX = Math.min(...xs) - 20;
  const minY = Math.min(...ys) - 40;
  const w = Math.max(...xs) + W + 20 - minX;
  const h = Math.max(...ys) + H + 30 - minY;
  const root = svg('svg', { viewBox: `${minX} ${minY} ${w} ${h}`, style: `max-width:min(${Math.round(w)}px, calc((40vh - 30px) * ${(w / h).toFixed(3)}))`, role: 'img', 'aria-label': `Il grafo del workflow ${D.workflow}` });
  root.append(svg('defs', {}, svg('marker', { id: 'pa-freccia', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
    svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#8f8aa8' }))));
  const byKey = Object.fromEntries(D.nodi.map((n) => [n.key, n]));
  const edges = D.frecce.map((f, i) => {
    const a = byKey[f.da];
    const b = byKey[f.a];
    let d;
    let lx;
    let ly;
    if (f.ritorno) {
      const x1 = a.x + W / 2; const y1 = a.y; const x2 = b.x + W / 2; const y2 = b.y;
      const top = Math.min(y1, y2) - 34;
      d = `M${x1},${y1} C${x1},${top} ${x2},${top} ${x2},${y2}`;
      lx = (x1 + x2) / 2; ly = top + 2;
    } else if (Math.abs(a.x - b.x) < 10) {
      const down = b.y > a.y;
      const x = a.x + W / 2;
      d = `M${x},${down ? a.y + H : a.y} L${x},${down ? b.y : b.y + H}`;
      lx = x + 6; ly = (a.y + b.y + H) / 2;
    } else {
      const x1 = a.x + W; const y1 = a.y + H / 2; const x2 = b.x; const y2 = b.y + H / 2;
      const mx = (x1 + x2) / 2;
      d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      lx = mx; ly = (y1 + y2) / 2 - 6;
    }
    const g = svg('g', { class: `pa-e${f.ritorno ? ' back' : ''}`, 'data-i': i },
      svg('path', { d, 'marker-end': 'url(#pa-freccia)' }),
      f.condizione ? svg('text', { x: lx, y: ly, 'text-anchor': 'middle' }, f.condizione.length > 26 ? `${f.condizione.slice(0, 25)}…` : f.condizione) : null);
    root.append(g);
    return g;
  });
  const nodes = {};
  for (const n of D.nodi) {
    const sub = n.tipo === 'umano' ? `persona · ${LIVELLI[n.livello] || 'approva'}` : n.tipo === 'agente' ? (D.agenti[n.agente]?.socratico ? 'agente socratico' : 'agente') : n.tipo;
    const nome = n.nome.length > 22 ? `${n.nome.slice(0, 21)}…` : n.nome;
    const g = svg('g', { class: `pa-n ${n.tipo}` },
      svg('rect', { x: n.x, y: n.y, width: W, height: H, rx: n.tipo === 'umano' ? 22 : 12 }),
      svg('text', { x: n.x + W / 2, y: n.y + 28, 'text-anchor': 'middle' }, nome),
      svg('text', { class: 'sub', x: n.x + W / 2, y: n.y + 46, 'text-anchor': 'middle' }, sub),
      svg('title', {}, n.nome));
    root.append(g);
    nodes[n.key] = g;
  }
  let current = null;
  return {
    el: root,
    on(key) {
      current?.classList.replace('on', 'done');
      current = nodes[key];
      current?.classList.add('on');
      current?.classList.remove('done');
      current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    },
    used(f) { edges[f.i]?.classList.add('used'); },
    end() { current?.classList.replace('on', 'done'); current = null; },
  };
}

/**
 * Monta l'app in `root`.
 * @param D     i dati del prototipo (protoData)
 * @param opts.modelli    [{ id, nome }] modalità disponibili oltre alla simulazione
 * @param opts.chiama     async (idModello, { tipo, agente, sistema, messaggio, temperatura }) → testo
 * @param opts.autonomo   true nel file .html: mostra le impostazioni per Ollama e Claude
 * @param opts.alRegistro facoltativo: (registro, modalità) → void («Inserisci nel Capitolo 8»)
 * @param opts.caso       facoltativo: il testo con cui si apre l'ingresso (es. il caso della demo del pitch)
 * D.scena (persona, frase, problema) e D.casi ([{ etichetta, testo }]) sono facoltativi: mostrano lo scenario e i casi pronti
 */
export function mountProtoApp(root, D, opts = {}) {
  if (!document.getElementById('pa-stile')) document.head.append(el('style', { id: 'pa-stile' }, STILE));
  const autonomo = Boolean(opts.autonomo);
  const impostazioni = { ollamaUrl: 'http://localhost:11434/v1', ollamaModello: 'qwen2.5:7b', chiave: '', claudeModello: 'claude-opus-5-5', ...(opts.impostazioni || {}) };
  const modelli = autonomo
    ? [{ id: 'ollama', nome: 'Ollama (modello open sul computer)' }, { id: 'claude', nome: 'Claude (con chiave API)' }]
    : (opts.modelli || []);
  let modo = opts.modo && modelli.some((m) => m.id === opts.modo) ? opts.modo : 'simulazione';
  let corsa = 0;

  const select = el('select', { 'aria-label': 'Chi scrive le risposte degli agenti', onchange: () => { modo = select.value; aggiornaSet(); } },
    el('option', { value: 'simulazione' }, 'Simulazione: le risposte le scrivete voi'),
    modelli.map((m) => el('option', { value: m.id }, m.nome)));
  select.value = modo;

  const input = (key, attrs) => el('input', { ...attrs, value: impostazioni[key], oninput: (e) => { impostazioni[key] = e.target.value; } });
  const setOllama = el('div', { class: 'pa-set', hidden: true },
    el('label', {}, 'Indirizzo', input('ollamaUrl', { 'aria-label': 'Indirizzo di Ollama' })),
    el('label', {}, 'Modello', input('ollamaModello', { 'aria-label': 'Modello di Ollama', style: 'min-width:140px' })),
    el('small', {}, 'Ollama deve accettare le richieste da questo file: avviatelo con ', el('code', {}, 'OLLAMA_ORIGINS=* ollama serve'),
      ' (su Mac, se usate l\'app: ', el('code', {}, 'launchctl setenv OLLAMA_ORIGINS "*"'), ' e riaprite Ollama).'));
  const setClaude = el('div', { class: 'pa-set', hidden: true },
    el('label', {}, 'Chiave API', input('chiave', { type: 'password', autocomplete: 'off', placeholder: 'sk-ant-…', 'aria-label': 'Chiave API di Anthropic' })),
    el('label', {}, 'Modello', input('claudeModello', { 'aria-label': 'Modello Claude', style: 'min-width:150px' })),
    el('small', {}, 'La chiave resta in questa pagina: non viene salvata né inviata ad altri che ad Anthropic. Chiudendo la pagina sparisce.'));
  function aggiornaSet() {
    setOllama.hidden = !(autonomo && modo === 'ollama');
    setClaude.hidden = !(autonomo && modo === 'claude');
  }

  const graphBox = el('section', { class: 'pa-graph', 'aria-label': 'Grafo del workflow' });
  const run = el('section', { class: 'pa-run', 'aria-live': 'polite' });
  root.replaceChildren(el('div', { class: 'pa' },
    el('header', { class: 'pa-head' },
      el('div', { class: 'pa-logo', 'aria-hidden': 'true' }, '▶'),
      el('div', { class: 'pa-title' }, el('b', {}, `Prototipo · ${D.titoloParte || D.titolo}`), el('small', {}, `${D.taskForce} · workflow «${D.workflow}»`)),
      el('div', { class: 'pa-mode' }, select,
        el('button', { class: 'pa-btn', type: 'button', onclick: () => avvia() }, '↺ Ricomincia'),
        opts.chiudi ? el('button', { class: 'pa-btn', type: 'button', 'aria-label': 'Chiudi', onclick: opts.chiudi }, '✕') : null)),
    setOllama, setClaude,
    el('div', { class: 'pa-body' }, graphBox, el('div', { class: 'pa-scroll' }, run))));
  aggiornaSet();

  const scrolla = (n) => requestAnimationFrame(() => n.scrollIntoView({ block: 'end', behavior: 'smooth' }));
  const add = (n) => { run.append(n); scrolla(n); return n; };
  const textBox = (t, mono = false) => el('div', { class: `pa-text${mono ? ' mono' : ''}` }, t || '(vuoto)');
  const fatto = (card, testo) => { card.classList.add('done-card'); if (testo) card.append(el('p', { class: 'pa-answer' }, testo)); };

  /** Una scheda che aspetta i pulsanti: restituisce una Promise. */
  function attendi(build) {
    return new Promise((resolve) => {
      const card = build((v, riassunto) => { fatto(card, riassunto); resolve(v); });
      add(card);
      card.querySelector('textarea, button')?.focus({ preventScroll: true });
    });
  }

  async function chiamaModello(args) {
    if (modo === 'simulazione') return null;
    if (!autonomo) return opts.chiama(modo, args);
    if (modo === 'ollama') {
      const r = await fetch(`${impostazioni.ollamaUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: impostazioni.ollamaModello, temperature: args.temperatura ?? 0.2,
          messages: [{ role: 'system', content: args.sistema }, { role: 'user', content: args.messaggio }] }),
      }).catch(() => { throw new Error('Ollama non risponde: è avviato con OLLAMA_ORIGINS=*?'); });
      if (!r.ok) throw new Error(`Ollama ha risposto ${r.status}`);
      const j = await r.json();
      return String(j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    }
    if (!impostazioni.chiave.trim()) throw new Error('manca la chiave API di Anthropic');
    const { default: Anthropic } = await import('https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.6.0/+esm');
    const client = new Anthropic({ apiKey: impostazioni.chiave.trim(), dangerouslyAllowBrowser: true });
    const risposta = await client.messages.create({
      model: impostazioni.claudeModello || 'claude-opus-5-5',
      max_tokens: 8000,
      output_config: { effort: 'low' },
      system: args.sistema,
      messages: [{ role: 'user', content: args.messaggio }],
    });
    return risposta.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  }
  const nomeModello = () => {
    if (!autonomo) return modelli.find((m) => m.id === modo)?.modello || modo;
    return modo === 'ollama' ? `${impostazioni.ollamaModello} (Ollama)` : impostazioni.claudeModello;
  };

  async function avvia() {
    corsa += 1;
    const questa = corsa;
    const vivo = () => questa === corsa; // «Ricomincia» abbandona la corsa precedente
    const g = graphView(D);
    graphBox.replaceChildren(g.el);
    run.replaceChildren();
    if (D.scena && (D.scena.frase || D.scena.problema)) {
      run.append(el('div', { class: 'pa-card pa-scena' },
        el('h3', {}, '🎬 La scena', D.scena.persona ? el('span', { class: 'pa-chip' }, D.scena.persona) : null),
        D.scena.frase ? el('blockquote', {}, D.scena.frase) : null,
        D.scena.problema ? el('p', {}, el('b', {}, 'Il problema: '), D.scena.problema) : null,
        D.scena.obiettivo ? el('p', {}, el('b', {}, 'Cosa vogliamo: '), D.scena.obiettivo) : null));
    }
    const mai = new Promise(() => {});
    let simCard = null;
    const io = {
      entra: (k) => vivo() && g.on(k),
      frecce: (fs) => vivo() && fs.forEach((f) => g.used(f)),
      nota: (t) => vivo() && add(el('p', { class: 'pa-line' }, t)),
      ritorno: (f, nodo) => vivo() && add(el('p', { class: 'pa-line' }, `↺ Si torna a ${nodo.nome}`)),
      nomeModello,
      get modello() {
        if (modo === 'simulazione') return null;
        return async (args) => {
          if (!vivo()) return mai;
          const chi = args.tipo === 'agente' ? `🤖 ${D.agenti[args.agente]?.nome || 'Agente'} sta pensando` : 'Il modello sceglie la strada';
          const attesa = add(el('div', { class: 'pa-line' }, `${chi} `, el('span', { class: 'pa-wait', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'))));
          try { return await chiamaModello(args); } finally { attesa.remove(); }
        };
      },
      input: (n) => (!vivo() ? mai : attendi((done) => {
        const ta = el('textarea', { placeholder: 'Scrivete il caso, come arriverebbe davvero: per esempio la richiesta di una persona', 'aria-label': `Input: ${n.nome}` });
        if (opts.caso) ta.value = opts.caso;
        const go = () => { if (ta.value.trim()) done(ta.value.trim(), ta.value.trim()); else ta.focus(); };
        ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go(); });
        const casi = (D.casi || []).filter((c) => c && c.testo);
        return el('div', { class: 'pa-card ingresso' }, el('h3', {}, `▶ ${n.nome}`), el('p', { class: 'pa-note' }, 'Da dove parte il caso.'),
          casi.length ? el('div', { class: 'pa-casi', role: 'group', 'aria-label': 'Casi pronti' },
            casi.map((c) => el('button', { class: 'pa-caso', type: 'button', title: c.testo, onclick: () => { ta.value = c.testo; ta.focus(); } }, c.etichetta))) : null,
          ta,
          el('div', { class: 'pa-actions' }, el('button', { class: 'pa-btn primary', type: 'button', onclick: go }, 'Avvia il workflow')));
      })),
      agente: (n, ag, messaggio) => (!vivo() ? mai : attendi((done) => {
        const card = el('div', { class: 'pa-card agente' });
        simCard = card;
        const ta = el('textarea', { placeholder: `Cosa risponderebbe ${n.nome}? Seguite il suo prompt.`, 'aria-label': `Risposta di ${n.nome}` });
        const go = () => { if (ta.value.trim()) done(ta.value.trim()); else ta.focus(); };
        card.append(
          el('h3', {}, `🤖 ${n.nome}`, el('span', { class: 'pa-chip' }, 'simulazione'), ag?.socratico ? el('span', { class: 'pa-chip' }, 'socratico') : null),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null,
          el('details', { open: true }, el('summary', {}, 'Cosa riceve'), textBox(messaggio)),
          ag ? el('details', {}, el('summary', {}, 'Il suo prompt'), textBox(ag.prompt, true)) : el('p', { class: 'pa-note' }, 'Questo nodo non ha un agente.'),
          ta, el('div', { class: 'pa-actions' }, el('button', { class: 'pa-btn primary', type: 'button', onclick: go }, 'Invia la risposta')));
        return card;
      })),
      risposta: (n, testo, messaggio) => {
        if (!vivo()) return;
        // scritta da voi: va sotto la sua scheda; dal modello: una scheda nuova
        if (simCard) {
          simCard.append(el('p', { class: 'pa-reply-label' }, 'Risponde'), el('div', { class: 'pa-reply' }, testo));
          simCard = null;
          return;
        }
        add(el('div', { class: 'pa-card agente' }, el('h3', {}, `🤖 ${n.nome}`, el('span', { class: 'pa-chip' }, nomeModello())),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null,
          el('details', {}, el('summary', {}, 'Cosa riceve'), textBox(messaggio)), el('p', { class: 'pa-reply-label' }, 'Risponde'), el('div', { class: 'pa-reply' }, testo)));
      },
      umano: (n, arriva) => (!vivo() ? mai : attendi((done) => {
        const livello = n.livello || 'approva';
        const head = [el('h3', {}, `🧑 ${n.nome}`, el('span', { class: 'pa-chip' }, LIVELLI[livello] || livello)),
          n.nota ? el('p', { class: 'pa-note' }, n.nota) : null, el('details', { open: true }, el('summary', {}, 'Cosa arriva'), textBox(arriva))];
        if (livello === 'informato') {
          return el('div', { class: 'pa-card umano' }, head, el('div', { class: 'pa-actions' },
            el('button', { class: 'pa-btn primary', type: 'button', onclick: () => done({ approvato: true }, '✓ Letto') }, 'Ho letto, prosegui')));
        }
        if (livello === 'decide') {
          const ta = el('textarea', { placeholder: `Cosa decide ${n.nome}?`, 'aria-label': `Decisione di ${n.nome}` });
          return el('div', { class: 'pa-card umano' }, head, ta, el('div', { class: 'pa-actions' },
            el('button', { class: 'pa-btn primary', type: 'button', onclick: () => done({ approvato: true, testo: ta.value.trim() }, `Decisione: ${ta.value.trim() || '(nessuna)'}`) }, 'Decidi')));
        }
        const ta = el('textarea', { placeholder: 'Se non approvate: cosa non va?', 'aria-label': 'Cosa non va', style: 'min-height:54px' });
        return el('div', { class: 'pa-card umano' }, head, ta, el('div', { class: 'pa-actions' },
          el('button', { class: 'pa-btn ok', type: 'button', onclick: () => done({ approvato: true }, '✓ Approvato') }, '✓ Approvo'),
          el('button', { class: 'pa-btn no', type: 'button', onclick: () => done({ approvato: false, nota: ta.value.trim() }, `✗ Non approvato${ta.value.trim() ? `: ${ta.value.trim()}` : ''}`) }, '✗ Non approvo')));
      })),
      scegli: (n, nomi, risultato) => (!vivo() ? mai : attendi((done) => el('div', { class: 'pa-card' },
        el('h3', {}, 'Dove si va adesso?'),
        el('p', { class: 'pa-note' }, `Dopo ${n.nome}: scegliete la strada che vale per questo risultato.`),
        el('div', { class: 'pa-actions' }, nomi.map((x, i) => el('button', { class: 'pa-btn', type: 'button', onclick: () => done(i, `→ ${x}`) }, x)))))),
      uscita: (n, finale, percorso) => vivo() && add(el('div', { class: 'pa-card uscita' }, el('h3', {}, `■ ${n.nome}`),
        textBox(finale), el('p', { class: 'pa-note' }, `Percorso: ${percorso.join(' → ')}`))),
    };
    let esito;
    try {
      esito = await runWorkflow(D, io);
    } catch (e) {
      if (vivo()) add(el('div', { class: 'pa-card errore' }, el('h3', {}, 'Qualcosa si è rotto'), el('p', {}, e.message)));
      return;
    }
    if (!vivo()) return;
    g.end();
    const copia = el('button', { class: 'pa-btn', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(esito.registro); copia.textContent = '✓ Copiato'; } catch { copia.textContent = 'Copia non riuscita'; }
    } }, 'Copia il registro');
    const scarica = el('button', { class: 'pa-btn', type: 'button', onclick: () => {
      const url = URL.createObjectURL(new Blob([esito.registro], { type: 'text/markdown;charset=utf-8' }));
      const a = el('a', { href: url, download: 'registro-esecuzione.md' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } }, 'Scarica il registro');
    const inserisci = opts.alRegistro ? el('button', { class: 'pa-btn primary', type: 'button', onclick: () => {
      opts.alRegistro(esito.registro, esito.chiamate ? 'modello' : 'simulazione');
      inserisci.textContent = '✓ Inserito nel Capitolo 8';
      inserisci.disabled = true;
    } }, 'Inserisci il registro nel Capitolo 8') : null;
    add(el('div', { class: 'pa-card fine' },
      el('h3', {}, '✓ Fine del caso'),
      el('div', { class: 'pa-stats' },
        el('span', {}, el('b', {}, String(esito.passi)), 'passi'),
        el('span', {}, el('b', {}, String(esito.chiamate)), 'chiamate al modello'),
        el('span', {}, el('b', {}, esito.modello || 'simulazione'), 'chi ha risposto')),
      el('details', {}, el('summary', {}, 'Il registro'), textBox(esito.registro, true)),
      el('div', { class: 'pa-actions' }, inserisci, copia, scarica, el('button', { class: 'pa-btn', type: 'button', onclick: () => avvia() }, '↺ Un altro caso'))));
  }

  avvia();
  return { riavvia: avvia };
}
