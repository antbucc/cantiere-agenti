// Capitolo 8 · Prototipo: dal workflow (Cap. 7), dagli agenti (Cap. 5) e dai loro
// prompt (Cap. 6) genera il codice di un prototipo che si può eseguire davvero.
//
// Il prototipo è UN file Python (prototipo.py), senza dipendenze obbligatorie,
// che esegue il workflow passo per passo nel terminale:
//   - in simulazione le risposte degli agenti le scrive il gruppo (va sempre);
//   - con --modello gli agenti chiamano un modello (open, compatibile OpenAI,
//     per esempio Ollama; oppure Claude con ANTHROPIC_API_KEY);
//   - i passi umani si fermano e chiedono: informare, approvare, decidere;
//   - i router scelgono un'uscita, il critico può rimandare indietro (con un limite);
//   - alla fine scrive registro-esecuzione.md, da incollare nel capitolo.
//
// Il codice si genera in modo deterministico dai dati: niente LLM, sempre
// allineato al capitolo, uguale nel browser (download) e nel libro (export).
// Modulo ES puro, condiviso tra browser e server.

import { filled, items, PATTERNS, LIVELLI_UMANO, MODELLI, NASCOSTI, protoWorkflow } from './model.js';
import { workflowsOf, graphOf, graphCheck, topoOrder, resolveAgent, nodeLabel, buildCatalog } from './grafo-core.js';

export { PROTO_MODALITA, protoWorkflow } from './model.js';

/** Nome del file: prototipo-<task-force>.py */
export function protoFileName(group) {
  const slug = String(group?.name || 'task-force').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'task-force';
  return `prototipo-${slug}.py`;
}

// ---------------------------------------------------------------------------
// Dal capitolo ai dati del prototipo
// ---------------------------------------------------------------------------

const slugId = (text, fallback) => {
  const s = String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
  return s && /^[a-z]/.test(s) ? s : fallback;
};
const unique = (used, base) => {
  let k = base;
  for (let i = 2; used.has(k); i += 1) k = `${base}_${i}`;
  used.add(k);
  return k;
};

/** Prompt dell'agente; se manca, uno ricostruito dalla scheda (e lo diciamo). */
function promptOf(a) {
  if (filled(a.prompt)) return { testo: a.prompt.trim(), ricostruito: false };
  const righe = [`Sei ${a.nome || "un agente"}.`];
  if (filled(a.ruolo)) righe.push(`Ruolo: ${a.ruolo.trim()}`);
  if (filled(a.obiettivo)) righe.push(`Obiettivo: ${a.obiettivo.trim()}`);
  if (filled(a.effetti)) righe.push(`Devi produrre: ${a.effetti.trim()}`);
  if (filled(a.regole)) righe.push(`Regole: ${a.regole.trim()}`);
  if (a.socratico && filled(a.domande)) righe.push(`Fai domande invece di dare la risposta, per esempio: ${a.domande.trim()}`);
  righe.push(`Se non sai: ${filled(a.umano) ? a.umano.trim() : 'dillo e passa la mano a una persona.'}`);
  return { testo: righe.join('\n'), ricostruito: true };
}

/**
 * Il modello del prototipo: agenti, nodi in ordine di esecuzione, frecce, avvisi.
 * @returns null se non c'è un workflow
 */
export function protoModel(group, { groups = [group], workflowId } = {}) {
  const doc = group?.data || {};
  const wfs = workflowsOf(doc);
  const wf = wfs.find((w) => w.id === workflowId) || protoWorkflow(doc);
  if (!wf) return null;
  const catalog = buildCatalog(groups);
  const ctx = [doc, catalog, group.id];
  const { edges } = graphOf(wf);
  const { order } = topoOrder(wf);

  const agenti = new Map(); // ref → { key, ... }
  const usedA = new Set();
  const nodi = [];
  const usedN = new Set();
  const keyOf = new Map();
  const avvisi = [];
  const documenti = new Map(); // «gruppo/id» → { key, nome, testo }: l'archivio simulato che gli agenti consultano
  const usedD = new Set();
  /** I documenti dell'archivio che l'agente può leggere (le spunte nel Capitolo 5). */
  const docsDi = (a, docDi, gid) => items(docDi?.documenti).filter((d) => a.documenti?.[d.id] && (filled(d.nome) || filled(d.testo))).map((d) => {
    const ref = `${gid}/${d.id}`;
    if (!documenti.has(ref)) documenti.set(ref, { key: unique(usedD, slugId(d.nome, 'documento')), nome: (d.nome || 'Documento senza nome').trim(), testo: (d.testo || '').trim() });
    return documenti.get(ref).key;
  });

  for (const n of order) {
    const nome = nodeLabel(n, ...ctx);
    const base = { input: 'ingresso', output: 'uscita' }[n.tipo] || slugId(nome, n.tipo === 'umano' ? 'umano' : 'agente');
    const key = unique(usedN, slugId(n.tipo === 'agente' || n.tipo === 'umano' ? nome : (filled(n.etichetta) ? n.etichetta : base), base));
    keyOf.set(n.id, key);
    const nodo = { key, tipo: { input: 'ingresso', output: 'uscita' }[n.tipo] || n.tipo, nome, nota: n.nota || '', x: Math.round(n.x ?? 0), y: Math.round(n.y ?? 0) };
    if (n.tipo === 'umano') nodo.livello = n.livello || 'approva';
    if (n.tipo === 'agente') {
      const r = resolveAgent(n.agente, ...ctx);
      if (r?.agent) {
        const ref = n.agente;
        if (!agenti.has(ref)) {
          const a = r.agent;
          const p = promptOf(a);
          if (p.ricostruito) avvisi.push(`«${a.nome || 'Agente'}» non ha ancora un prompt: il prototipo ne usa uno ricostruito dalla scheda (scrivetelo nel Capitolo 6).`);
          const t = Number(a.temperatura);
          agenti.set(ref, {
            key: unique(usedA, slugId(a.nome, 'agente')),
            nome: a.nome || 'Agente senza nome',
            ruolo: a.ruolo || '',
            taglia: a.modello || '',
            temperatura: Number.isFinite(t) && a.temperatura !== '' ? t : 0.2,
            socratico: Boolean(a.socratico),
            origine: r.external ? (r.group?.name || 'catalogo') : '',
            versione: (a.versioni || []).length,
            prompt: p.testo,
            ricostruito: p.ricostruito,
            regole: a.regole || '',
            passaMano: a.umano || '',
            documenti: docsDi(a, r.external ? r.group?.data : doc, r.external ? r.group?.id : group.id),
          });
        }
        nodo.agente = agenti.get(ref).key;
      } else {
        avvisi.push(`Il nodo «${nome}» non ha un agente: nel prototipo risponderà sempre in simulazione.`);
        nodo.agente = null;
      }
    }
    nodi.push(nodo);
  }
  // anche i documenti che nessun agente legge: si vede che lì rispondono solo le persone
  for (const d of items(doc.documenti)) {
    const ref = `${group.id}/${d.id}`;
    if (!documenti.has(ref) && (filled(d.nome) || filled(d.testo))) documenti.set(ref, { key: unique(usedD, slugId(d.nome, 'documento')), nome: (d.nome || 'Documento senza nome').trim(), testo: (d.testo || '').trim() });
  }
  const ordDoc = new Map(items(doc.documenti).map((d, i) => [`${group.id}/${d.id}`, i]));
  const frecce = edges.map((e) => ({ da: keyOf.get(e.da), a: keyOf.get(e.a), condizione: (e.condizione || '').trim(), ritorno: Boolean(e.ritorno) }));
  const check = graphCheck(wf, { doc, catalog, groupId: group.id });
  for (const c of check.checks.filter((x) => !x.ok)) avvisi.unshift(`Verifica del grafo: ${c.label.toLowerCase()} — non ancora.${c.detail ? ' ' + c.detail + '.' : ''}`);
  return { wf, agenti: [...agenti.values()], nodi, frecce, avvisi, check, documenti: [...documenti.entries()].sort(([a], [b]) => (ordDoc.get(a) ?? 1e9) - (ordDoc.get(b) ?? 1e9)).map(([, d]) => d) };
}

// ---------------------------------------------------------------------------
// Il codice Python
// ---------------------------------------------------------------------------

/** Stringa Python: tra triple virgolette se si legge meglio, altrimenti come JSON (valido in Python). */
function py(text) {
  const t = String(text ?? '');
  if (t.includes('\n') && !t.includes('"""') && !t.includes('\\') && !t.endsWith('"')) return `"""\\\n${t}"""`;
  return JSON.stringify(t);
}
const pyBool = (b) => (b ? 'True' : 'False');
const pyNum = (n) => (Number.isInteger(n) ? `${n}.0` : String(n));
/** Commento Python su più righe (accorcia le righe lunghe). */
const comment = (text, pad = '') => String(text).split('\n').map((l) => `${pad}# ${l}`.trimEnd()).join('\n');

const ENGINE = String.raw`
# =============================================================================
# 3. Il motore: esegue il grafo passo per passo
# =============================================================================
# Non serve modificarlo: per cambiare il comportamento cambiate i prompt
# (sezione 1) o il grafo (sezione 2), oppure tornate in AIM-PRO Lab e rigenerate.

import json
import os
import sys
import urllib.request
from datetime import datetime

MAX_GIRI = 3            # quante volte al massimo si torna indietro sulla stessa freccia
REGISTRO = "registro-esecuzione.md"

registro = []           # cosa è successo, passo per passo (finisce nel file REGISTRO)
chiamate = 0            # chiamate al modello: servono al bilancio di sobrietà


def scrivi(testo=""):
    print(testo, flush=True)


def chiedi(domanda):
    """Chiede una riga a chi esegue il prototipo (vuota se l'input è finito)."""
    try:
        return input(domanda).strip()
    except EOFError:
        scrivi()
        return ""


def annota(titolo, testo):
    registro.append("### " + titolo + "\n\n" + (testo.strip() or "(vuoto)") + "\n")


def chiama_modello(sistema, messaggio, temperatura=0.2):
    """Una chiamata al modello. Claude se c'è ANTHROPIC_API_KEY, altrimenti un
    modello compatibile OpenAI (Ollama, vLLM, LM Studio...) su AI_BASE_URL."""
    global chiamate
    chiamate += 1
    if os.environ.get("ANTHROPIC_API_KEY"):
        import anthropic  # pip install anthropic
        risposta = anthropic.Anthropic().messages.create(
            model=os.environ.get("CLAUDE_MODEL", "claude-opus-5-5"),
            max_tokens=8000,
            output_config={"effort": "low"},
            system=sistema,
            messages=[{"role": "user", "content": messaggio}],
        )
        return "".join(b.text for b in risposta.content if b.type == "text").strip()
    base = os.environ.get("AI_BASE_URL", "http://localhost:11434/v1").rstrip("/")
    corpo = {
        "model": os.environ.get("AI_MODEL", "qwen2.5:7b"),
        "temperature": temperatura,
        "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": messaggio}],
    }
    richiesta = urllib.request.Request(
        base + "/chat/completions",
        data=json.dumps(corpo).encode("utf-8"),
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer " + os.environ.get("AI_API_KEY", "nessuna")},
    )
    with urllib.request.urlopen(richiesta, timeout=300) as r:
        return json.load(r)["choices"][0]["message"]["content"].strip()


def entrate(nodo, prodotto):
    """Cosa arriva a un nodo: l'input del caso e i risultati dei nodi collegati."""
    parti = []
    for f in FRECCE:
        if f["a"] == nodo and f["da"] in prodotto and NODI[f["da"]]["tipo"] != "ingresso":
            parti.append("[" + NODI[f["da"]]["nome"] + "]\n" + prodotto[f["da"]])
    return parti


def messaggio_per(nodo, prodotto):
    testo = "Input del caso:\n" + prodotto.get("_input", "")
    parti = entrate(nodo, prodotto)
    if parti:
        testo += "\n\nDai passi precedenti:\n\n" + "\n\n".join(parti)
    return testo


VUOTE = set("che chi per con non una uno del dei gli nel nei sul sui dal dai mio mia tuo suo sua sei sto due tre poi già qui ciao alla alle allo anche ancora avere come con cosa dalla dalle dello della delle degli dove essere fare hanno ogni oppure perché però per più quale quando questo questa quello sono stato sulla sulle tutti tutto vorrei voglio grazie buongiorno salve".split())


def parole(testo):
    import re
    import unicodedata
    t = unicodedata.normalize("NFD", (testo or "").lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return {w[:6] for w in re.split(r"[^a-z0-9]+", t) if len(w) >= 3 and w not in VUOTE}


def cerca_documenti(agente, testo, massimo=3):
    """I documenti dell'archivio che l'agente può leggere con più parole in comune con il caso (il nome conta triplo)."""
    tutti = [dict(DOCUMENTI[k], key=k) for k in (agente or {}).get("documenti", []) if k in DOCUMENTI]
    if len(tutti) <= 1:
        return tutti
    q = parole(testo)
    insiemi = [(parole(d["nome"]), parole(d["testo"])) for d in tutti]
    # contano solo le parole distintive: quelle che stanno in al più metà dei documenti
    distintive = {w for w in q if 2 * sum(1 for n, t in insiemi if w in n or w in t) <= len(tutti)}
    tutti_punti = [(3 * len(n & distintive) + len((t - n) & distintive), i, d) for i, ((n, t), d) in enumerate(zip(insiemi, tutti))]
    meglio = max(p for p, _, _ in tutti_punti)
    punti = [(-p, i, d) for p, i, d in tutti_punti if p >= 2 and p * 2 >= meglio]
    scelti = sorted(sorted(punti)[:massimo], key=lambda x: x[1])
    return [d for _, _, d in scelti]


def esegui_agente(nodo, prodotto, usa_modello):
    n = NODI[nodo]
    agente = AGENTI.get(n["agente"]) if n["agente"] else None
    messaggio = messaggio_per(nodo, prodotto)
    scrivi("\n-- Agente: " + n["nome"] + (" (socratico)" if agente and agente["socratico"] else "") + " · lavoro dell'AI")
    if n["nota"]:
        scrivi("   " + n["nota"])
    consulta = ""
    if agente and agente.get("documenti"):
        letti = cerca_documenti(agente, messaggio)
        if letti:
            scrivi("   Consulta l'archivio: " + ", ".join(d["nome"] for d in letti))
            messaggio += "\n\nDocumenti dall'archivio del sistema (rispondi solo con quello che c'è scritto qui; se una cosa non c'è, dillo):\n\n" + "\n\n".join("[" + d["nome"] + "]\n" + d["testo"] for d in letti)
        else:
            scrivi("   Consulta l'archivio: nessun documento su questo caso")
            messaggio += "\n\nNell'archivio del sistema non c'è nessun documento su questo caso: non inventare, dillo e passa la mano a una persona."
        consulta = "**Consulta l'archivio:** " + (", ".join(d["nome"] for d in letti) or "nessun documento utile") + "\n\n"
    if usa_modello and agente:
        scrivi("   ...sto chiedendo al modello")
        try:
            risposta = chiama_modello(agente["prompt"], messaggio, agente["temperatura"])
        except Exception as errore:
            scrivi("   Il modello non risponde (" + str(errore) + "): scrivete voi la risposta.")
            risposta = chiedi("   Risposta di " + n["nome"] + ": ")
    else:
        scrivi("   Riceve:\n" + "\n".join("   | " + r for r in messaggio.splitlines()))
        if agente:
            scrivi("   Il suo prompt comincia così: «" + agente["prompt"].splitlines()[0][:100] + "»")
        risposta = chiedi("   Simulazione: scrivete la risposta che darebbe " + n["nome"] + ": ")
    scrivi("   -> " + risposta.replace("\n", "\n     "))
    annota("Agente · " + n["nome"], consulta + "**Riceve**\n\n" + messaggio + "\n\n**Risponde**\n\n" + risposta)
    return risposta


def esegui_umano(nodo, prodotto):
    """Restituisce (testo, approvato)."""
    n = NODI[nodo]
    livello = n.get("livello", "approva")
    scrivi("\n-- Umano nel ciclo: " + n["nome"] + " · " + LIVELLI.get(livello, livello))
    if n["nota"]:
        scrivi("   " + n["nota"])
    arriva = "\n\n".join(entrate(nodo, prodotto)) or prodotto.get("_input", "")
    scrivi("   Arriva:\n" + "\n".join("   | " + r for r in arriva.splitlines()))
    if livello == "informato":
        chiedi("   (" + n["nome"] + " viene informata: premete Invio per proseguire) ")
        annota("Umano · " + n["nome"] + " (informato)", arriva)
        return "Informata/o: " + n["nome"], True
    if livello == "decide":
        decisione = chiedi("   " + n["nome"] + " decide: scrivete la decisione: ")
        annota("Umano · " + n["nome"] + " (decide)", "**Arriva**\n\n" + arriva + "\n\n**Decisione**\n\n" + decisione)
        return "Decisione di " + n["nome"] + ": " + (decisione or "(nessuna)"), True
    si = chiedi("   " + n["nome"] + " approva? [s/n] ").lower().startswith("s")
    nota = "" if si else chiedi("   Cosa non va? ")
    esito = "approvato" if si else "NON approvato" + (": " + nota if nota else "")
    annota("Umano · " + n["nome"] + " (approva)", "**Arriva**\n\n" + arriva + "\n\n**Esito:** " + esito)
    return ("Approvato da " + n["nome"]) if si else ("Non approvato da " + n["nome"] + (": " + nota if nota else "")), si


def etichetta(f):
    if f["condizione"]:
        return f["condizione"]
    return ("torna a " if f["ritorno"] else "avanti verso ") + NODI[f["a"]]["nome"]


def scegli_uscite(nodo, uscite, risultato, approvato, usa_modello, giri):
    """Quali frecce seguire dopo un nodo."""
    # un "no" dell'umano: si torna indietro se c'è una freccia di ritorno, altrimenti ci si ferma
    if not approvato:
        indietro = [f for f in uscite if f["ritorno"] and giri.get(id(f), 0) < MAX_GIRI]
        if not indietro:
            scrivi("   Nessuna strada senza approvazione: il processo si ferma qui.")
        return indietro[:1]
    if NODI[nodo]["tipo"] == "umano":
        uscite = [f for f in uscite if not f["ritorno"]]  # approvato: si va avanti
    possibili = [f for f in uscite if not f["ritorno"] or giri.get(id(f), 0) < MAX_GIRI]
    if len(uscite) != len(possibili):
        scrivi("   (limite di " + str(MAX_GIRI) + " giri raggiunto: niente più ritorni)")
    if len(possibili) <= 1:
        return possibili
    if not any(f["condizione"] for f in possibili):
        return [f for f in possibili if not f["ritorno"]]  # in parallelo
    # un router (o un critico che può rimandare indietro): si sceglie UNA uscita
    scelte = "\n".join(str(i + 1) + ". " + etichetta(f) for i, f in enumerate(possibili))
    n = NODI[nodo]
    if usa_modello and n["tipo"] == "agente":
        domanda = ("Ecco il risultato di un passo di un workflow:\n\n" + risultato
                   + "\n\nQuale di queste condizioni vale? Rispondi SOLO con il numero.\n" + scelte)
        try:
            risposta = chiama_modello("Scegli la strada giusta in un workflow. Rispondi solo con un numero.", domanda, 0)
            numero = int("".join(c for c in risposta if c.isdigit())[:2] or 0)
            if 1 <= numero <= len(possibili):
                scrivi("   Il modello sceglie: " + etichetta(possibili[numero - 1]))
                return [possibili[numero - 1]]
        except Exception as errore:
            scrivi("   Il modello non sceglie (" + str(errore) + ").")
    scrivi("   Dove si va adesso?\n" + "\n".join("     " + r for r in scelte.splitlines()))
    while True:
        r = chiedi("   Numero: ")
        if not r:
            return [possibili[0]]
        if r.isdigit() and 1 <= int(r) <= len(possibili):
            return [possibili[int(r) - 1]]


def esegui(usa_modello, input_iniziale=None):
    ordine = list(NODI)
    prodotto = {}
    giri = {}
    da_fare = [k for k, n in NODI.items() if n["tipo"] == "ingresso"]
    passi = 0
    percorso = []
    scrivi("=" * 70)
    scrivi(TITOLO)
    scrivi("Modalità: " + ("modello (" + modello_in_uso() + ")" if usa_modello else "simulazione"))
    scrivi("=" * 70)
    while da_fare and passi < 50:
        da_fare.sort(key=ordine.index)
        nodo = da_fare.pop(0)
        n = NODI[nodo]
        passi += 1
        percorso.append(n["nome"])
        approvato = True
        if n["tipo"] == "ingresso":
            testo = input_iniziale or chiedi("\n>> " + n["nome"] + ": scrivete l'input del caso: ")
            input_iniziale = None
            prodotto["_input"] = testo
            prodotto[nodo] = testo
            annota("Ingresso · " + n["nome"], testo)
        elif n["tipo"] == "agente":
            prodotto[nodo] = esegui_agente(nodo, prodotto, usa_modello)
        elif n["tipo"] == "umano":
            prodotto[nodo], approvato = esegui_umano(nodo, prodotto)
        else:  # uscita
            # il risultato del caso: l'ultimo testo di ogni passo, nell'ordine in cui sono stati eseguiti
            visti = []
            for nome in percorso:
                k = next((k for k, x in NODI.items() if x["nome"] == nome and x["tipo"] in ("agente", "umano")), None)
                if k and k in prodotto and k not in visti:
                    visti.append(k)
            finale = "\n\n".join("[" + NODI[k]["nome"] + "]\n" + prodotto[k] for k in visti) or prodotto.get("_input", "")
            scrivi("\n## " + n["nome"] + ":\n" + "\n".join("  " + r for r in finale.splitlines()))
            scrivi("  (percorso: " + " -> ".join(percorso) + ")")
            annota("Uscita · " + n["nome"], finale + "\n\nPercorso: " + " -> ".join(percorso))
            continue
        uscite = [f for f in FRECCE if f["da"] == nodo]
        for f in scegli_uscite(nodo, uscite, prodotto[nodo], approvato, usa_modello, giri):
            if f["ritorno"]:
                giri[id(f)] = giri.get(id(f), 0) + 1
                scrivi("   << si torna a " + NODI[f["a"]]["nome"])
            if f["a"] not in da_fare:
                da_fare.append(f["a"])
    salva_registro(usa_modello, passi)


def modello_in_uso():
    if os.environ.get("ANTHROPIC_API_KEY"):
        return os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")
    return os.environ.get("AI_MODEL", "qwen2.5:7b") + " @ " + os.environ.get("AI_BASE_URL", "http://localhost:11434/v1")


def salva_registro(usa_modello, passi):
    testa = ["# Registro di esecuzione · " + TITOLO, "",
             "- Data: " + datetime.now().strftime("%d/%m/%Y %H:%M"),
             "- Modalità: " + ("modello " + modello_in_uso() if usa_modello else "simulazione"),
             "- Passi eseguiti: " + str(passi),
             "- Chiamate al modello: " + str(chiamate), ""]
    with open(REGISTRO, "w", encoding="utf-8") as f:
        f.write("\n".join(testa) + "\n" + "\n".join(registro))
    scrivi("\n" + "=" * 70)
    scrivi("Fatto: " + str(passi) + " passi, " + str(chiamate) + " chiamate al modello.")
    scrivi("Il registro è in " + REGISTRO + ": incollatelo nel Capitolo 8 di AIM-PRO Lab.")


if __name__ == "__main__":
    argomenti = sys.argv[1:]
    usa_modello = "--modello" in argomenti
    input_iniziale = None
    if "--input" in argomenti and argomenti.index("--input") + 1 < len(argomenti):
        input_iniziale = argomenti[argomenti.index("--input") + 1]
    try:
        esegui(usa_modello, input_iniziale)
    except KeyboardInterrupt:
        scrivi("\nInterrotto.")
`;

/**
 * Il codice del prototipo.
 * @returns { codice, nomeFile, modello } oppure null se non c'è un workflow
 */
export function protoPython(group, { groups = [group], workflowId, data = new Date() } = {}) {
  const m = protoModel(group, { groups, workflowId });
  if (!m) return null;
  const doc = group.data || {};
  const titolo = filled(doc.titolo) ? doc.titolo.trim() : group.name;
  const wfNome = m.wf.nome || 'Workflow';
  const quando = data.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

  const f = protoFileName(group);
  const head = [
    '#!/usr/bin/env python3',
    `"""Prototipo · ${titolo.replace(/"""/g, "'''").replace(/\\/g, '/')}`,
    '',
    `Task Force: ${group.name.replace(/"""/g, "'''").replace(/\\/g, '/')}`,
    `Workflow: ${wfNome.replace(/"""/g, "'''").replace(/\\/g, '/')}${m.wf.pattern ? ` (${PATTERNS[m.wf.pattern] || m.wf.pattern})` : ''}`,
    `Generato da AIM-PRO Lab il ${quando}, dai Capitoli 5 (agenti), 6 (prompt) e 7 (workflow).`,
    '',
    'Un prototipo da laboratorio: esegue il workflow passo per passo nel terminale.',
    'Gli agenti usano il loro prompt; i passi umani si fermano e aspettano voi.',
    '',
    'Come si usa (basta Python 3.9 o successivo):',
    `  python3 ${f}                  simulazione: le risposte degli agenti le scrivete voi`,
    `  python3 ${f} --modello        gli agenti chiamano davvero un modello`,
    `  python3 ${f} --input "..."    parte subito con questo input`,
    '',
    'Per --modello serve uno dei due:',
    '  - un modello open compatibile OpenAI, per esempio Ollama sul vostro computer:',
    '      AI_BASE_URL=http://localhost:11434/v1  AI_MODEL=qwen2.5:7b',
    '  - Claude: ANTHROPIC_API_KEY=...  (e prima: pip install anthropic)',
    '',
    'Alla fine scrive registro-esecuzione.md: incollatelo nel Capitolo 8.',
    '"""',
  ];
  if (m.avvisi.length) head.push('', comment(['DA SISTEMARE PRIMA DI FIDARSI DEL PROTOTIPO:', ...m.avvisi.map((a) => `- ${a}`)].join('\n')));

  const agenti = m.agenti.map((a) => {
    const info = [
      a.ruolo ? `Ruolo: ${a.ruolo.replace(/\s+/g, ' ').trim()}` : null,
      a.origine ? `Dal catalogo della Task Force «${a.origine}».` : null,
      a.ricostruito ? 'PROMPT RICOSTRUITO DALLA SCHEDA: scrivete quello vero nel Capitolo 6.' : (a.versione ? `Prompt: versione corrente (${a.versione} ${a.versione === 1 ? 'versione congelata' : 'versioni congelate'}).` : 'Prompt: versione corrente (nessuna versione congelata).'),
    ].filter(Boolean).join('\n');
    return [
      comment(info, '    '),
      `    ${JSON.stringify(a.key)}: {`,
      `        "nome": ${JSON.stringify(a.nome)},`,
      `        "socratico": ${pyBool(a.socratico)},`,
      `        "taglia": ${JSON.stringify(MODELLI[a.taglia] || a.taglia || '')},  # taglia scelta nel Capitolo 5`,
      `        "temperatura": ${pyNum(a.temperatura)},`,
      `        "prompt": ${py(a.prompt)},`,
      `        "documenti": ${JSON.stringify(a.documenti || [])},  # cosa può leggere nell'archivio (Capitolo 5)`,
      '    },',
    ].join('\n');
  });

  const nodi = m.nodi.map((n) => {
    const parts = [`"tipo": ${JSON.stringify(n.tipo)}`, `"nome": ${JSON.stringify(n.nome)}`];
    if (n.tipo === 'agente') parts.push(`"agente": ${n.agente ? JSON.stringify(n.agente) : 'None'}`);
    if (n.tipo === 'umano') parts.push(`"livello": ${JSON.stringify(n.livello)}`);
    parts.push(`"nota": ${JSON.stringify(n.nota.replace(/\s+/g, ' ').trim())}`);
    return `    ${JSON.stringify(n.key)}: {${parts.join(', ')}},`;
  });
  const frecce = m.frecce.map((f) => `    {"da": ${JSON.stringify(f.da)}, "a": ${JSON.stringify(f.a)}, "condizione": ${JSON.stringify(f.condizione)}, "ritorno": ${pyBool(f.ritorno)}},`);

  const codice = [
    ...head,
    '',
    `TITOLO = ${JSON.stringify(`${titolo} · ${wfNome}`)}`,
    '',
    '# =============================================================================',
    '# 1. Gli agenti (Capitolo 5) con il loro prompt (Capitolo 6)',
    '# =============================================================================',
    '',
    'AGENTI = {',
    agenti.join('\n\n'),
    '}',
    '',
    '# L\'archivio del sistema (Capitolo 5), simulato: gli agenti ci cercano le risposte.',
    '# Nel sistema vero questi testi arriverebbero dal gestionale, sempre aggiornati.',
    'DOCUMENTI = {',
    ...m.documenti.map((d) => `    ${JSON.stringify(d.key)}: {"nome": ${JSON.stringify(d.nome)}, "testo": ${py(d.testo)}},`),
    '}',
    '',
    '# =============================================================================',
    '# 2. Il workflow (Capitolo 7): i nodi in ordine di lettura e le frecce',
    '# =============================================================================',
    '# Una freccia da A a B: gli effetti di A soddisfano le precondizioni di B.',
    '# "condizione": quando si prende (uscite di un router); "ritorno": torna indietro.',
    '',
    `LIVELLI = {${Object.entries(LIVELLI_UMANO).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')}}`,
    '',
    'NODI = {',
    ...nodi,
    '}',
    '',
    'FRECCE = [',
    ...frecce,
    ']',
    ENGINE,
  ].join('\n');

  return { codice, nomeFile: protoFileName(group), modello: m };
}

// ---------------------------------------------------------------------------
// L'app (file .html che si apre con un doppio clic, e «Prova» dentro il Lab)
// ---------------------------------------------------------------------------

/** I dati che servono all'app del prototipo (proto-app.js). */
export function protoData(group, { groups = [group], workflowId } = {}) {
  const m = protoModel(group, { groups, workflowId });
  if (!m) return null;
  const doc = group.data || {};
  const titoloParte = filled(doc.titolo) ? doc.titolo.trim() : group.name;
  // taglia, regole e «passa la mano»: l'app li mostra sotto ogni passo, per i costi e per l'etica
  const agenti = Object.fromEntries(m.agenti.map((a) => [a.key, { nome: a.nome, socratico: a.socratico, temperatura: a.temperatura, prompt: a.prompt, origine: a.origine,
    taglia: a.taglia || 'medio', regole: corto(a.regole, 240), passaMano: corto(a.passaMano, 200), ruolo: corto(a.ruolo, 200), documenti: a.documenti }]));
  return {
    titolo: `${titoloParte} · ${m.wf.nome || 'Workflow'}`,
    titoloParte,
    taskForce: group.name,
    workflow: m.wf.nome || 'Workflow',
    workflowId: m.wf.id,
    agenti,
    nodi: m.nodi.map(({ key, tipo, nome, agente, livello, nota, x, y }) => ({ key, tipo, nome, agente, livello, nota, x, y })),
    frecce: m.frecce,
    avvisi: m.avvisi,
    documenti: m.documenti, // l'archivio del sistema (simulato): gli agenti ci cercano le risposte
    scena: protoScena(doc),
    casi: protoCasi(doc),
    app: protoApp(doc),
  };
}

/** Cosa serve alla vista «App»: chi la usa e le tre schermate del mockup (Capitolo 4). */
export function protoApp(doc) {
  const mk = doc?.mockup || {};
  const pers = items(doc?.personas);
  const p = pers.find((x) => x.tipo === 'utente' && filled(x.nome)) || pers.find((x) => filled(x.nome));
  return {
    persona: corto(String(p?.nome || '').split(',')[0], 40),
    prima: corto(mk.prima, 400), durante: corto(mk.durante, 400), dopo: corto(mk.dopo, 400), ai: corto(mk.ai, 240),
  };
}

const corto = (t, n = 320) => { const x = String(t || '').trim(); return x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x; };

/** Lo scenario che l'app mostra prima del caso: chi, con quale frase, quale problema. */
export function protoScena(doc) {
  const sc = doc?.scenario || {};
  const pers = items(doc?.personas);
  const p = pers.find((x) => x.tipo === 'utente' && filled(x.frase)) || pers.find((x) => filled(x.frase));
  const scena = { persona: corto(p?.nome, 80), frase: corto(p?.frase, 240), problema: corto(sc.problema), obiettivo: corto(sc.obiettivo, 240) };
  return Object.values(scena).some(filled) ? scena : null;
}

/** I casi tra virgolette «…» di un testo; se non ce ne sono, il testo intero. */
export function casiDaTesto(t) {
  const q = [...String(t || '').matchAll(/«([^»]{3,})»/g)].map((m) => m[1].trim());
  return q.length ? q : filled(t) ? [String(t).trim()] : [];
}

/** I casi pronti: quelli della demo del pitch, poi i test tipici e al limite (se il capitolo dei test non è nascosto). */
export function protoCasi(doc) {
  const demo = casiDaTesto(doc?.pitch?.demo?.caso).map((testo, i, all) => ({ etichetta: `🎤 Demo${all.length > 1 ? ` ${i + 1}` : ''}`, testo }));
  const tests = (NASCOSTI.has('tests') ? [] : items(doc?.tests)).map((t, i) => ({ t, n: i + 1 })).filter(({ t }) => filled(t.input) && (t.tipo === 'tipico' || t.tipo === 'limite'))
    .slice(0, 4).map(({ t, n }) => ({ etichetta: `Test ${n} · ${t.tipo}`, testo: String(t.input).trim() }));
  const visti = new Set();
  return [...demo, ...tests].filter((c) => !visti.has(c.testo) && visti.add(c.testo)).slice(0, 6);
}

export const protoHtmlName = (group) => protoFileName(group).replace(/\.py$/, '.html');

/**
 * Il prototipo come app in un solo file .html: dati + proto-app.js, niente da installare.
 * @param appSource il testo di public/js/proto-app.js (il browser lo scarica, il server lo legge dal disco)
 */
export function protoHtml(group, { groups = [group], workflowId, appSource } = {}) {
  const D = protoData(group, { groups, workflowId });
  if (!D || !appSource) return null;
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // dentro <script> nessun "</": né nei dati né nel codice
  const json = JSON.stringify(D).replace(/</g, '\\u003c');
  const codice = appSource.replace(/<\//g, '<\\/');
  const html = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prototipo · ${esc(D.titoloParte)}</title>
<meta name="generator" content="AIM-PRO Lab">
<style>html, body { margin: 0; height: 100%; } #app { height: 100%; }</style>
</head>
<body>
<!--
  Prototipo della Task Force «${esc(D.taskForce).replace(/--/g, '- -')}», workflow «${esc(D.workflow).replace(/--/g, '- -')}».
  Generato da AIM-PRO Lab: apritelo con un doppio clic (si apre nel browser).
  In simulazione funziona anche senza internet; per far rispondere un modello
  scegliete Ollama (sul vostro computer) o Claude (con una chiave API) in alto.
-->
<div id="app"></div>
<noscript>Per usare il prototipo serve JavaScript attivo nel browser.</noscript>
<script id="dati-prototipo" type="application/json">${json}</script>
<script type="module">
${codice}
const D = JSON.parse(document.getElementById('dati-prototipo').textContent);
mountProtoApp(document.getElementById('app'), D, { autonomo: true });
</script>
</body>
</html>
`;
  return { html, nomeFile: protoHtmlName(group), dati: D };
}

/** Il prototipo è "pronto" quando il grafo è verificato e ogni agente ha il suo prompt. */
export function protoReadiness(group, opts = {}) {
  const m = protoModel(group, opts);
  if (!m) return { ok: false, checks: [{ ok: false, label: 'C\'è un workflow da prototipare' }] };
  const checks = [
    { ok: m.check.ok, label: 'La verifica del grafo è tutta verde', detail: m.check.checks.filter((c) => !c.ok).map((c) => c.label).join('; ') },
    { ok: m.agenti.length > 0 && m.agenti.every((a) => !a.ricostruito), label: 'Ogni agente del workflow ha il suo prompt', detail: m.agenti.filter((a) => a.ricostruito).map((a) => a.nome).join(', ') },
    { ok: m.nodi.some((n) => n.tipo === 'umano'), label: "C'è almeno un passo umano", detail: '' },
  ];
  return { ok: checks.every((c) => c.ok), checks, modello: m };
}

