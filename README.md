# AIM-PRO Lab

Strumento del progetto europeo AIM-PRO (*AI Literacy for Multidisciplinary Professional Readiness and Outreach*).

Strumento di lavoro per le Task Force del corso di due giornate su AI literacy e agenti AI.
Ogni gruppo compila, capitolo per capitolo, la propria parte di un libro collettivo di casi d'uso;
il docente vede tutti i gruppi, gestisce la lavagna e scarica il libro intero.

- **Backend:** Node.js + Express + SQLite (better-sqlite3)
- **Frontend:** HTML/CSS/JS vanilla, nessun build step
- **Tempo reale:** Server-Sent Events; salvataggio automatico con JSON merge patch a livello di campo

## Installazione

Serve Node.js 18.17 o successivo (consigliato 20 o 22).

```bash
npm install
cp .env.example .env      # poi modificate i codici!
npm run seed              # facoltativo: crea la Task Force "Esempio · Onboarding"
npm start
```

Aprite http://localhost:3000 e inserite il codice del corso.
Il codice resta salvato nel browser. Per tornare alla schermata d'ingresso (per esempio per passare da docente a studente) cliccate **Esci** in alto a destra: il lavoro resta sul server, il browser dimentica i codici e, se volete, la chiave API personale.

## Avvio in aula (rete locale)

1. Collegate il portatile alla stessa rete Wi-Fi degli studenti.
2. `npm start`: il terminale mostra gli indirizzi, per esempio `rete locale: http://192.168.1.23:3000`.
3. Scrivete alla lavagna (o proiettate) l'indirizzo e il **codice del corso**.
4. Se il sistema operativo lo chiede, consentite a Node di accettare connessioni in entrata.

Note pratiche:

- Se la porta 3000 è occupata: `PORT=3100 npm start`.
- Alcune reti (eduroam, Wi-Fi per ospiti) isolano i dispositivi tra loro: in quel caso usate l'hotspot del telefono o un piccolo router.
- I font (Poppins, Roboto Mono) arrivano da Google Fonts. Senza internet l'app funziona lo stesso, con i font di sistema.
- Ogni gruppo può lavorare da più computer insieme: i campi si salvano dopo 800 ms di pausa, e gli altri vedono le modifiche in pochi istanti. Due persone che scrivono nello **stesso** campo nello stesso momento vedranno vincere l'ultima che salva. Campi diversi non si sovrascrivono mai.

## Deploy su Railway

Il repository contiene un `Dockerfile` e un `railway.json`: Railway costruisce l'immagine con Docker invece di Railpack.
Così il build non scarica strumenti da GitHub, che a volte risponde con errori 504, e l'immagine include LaTeX per il PDF.

1. **New Project → Deploy from GitHub repo** → scegliete questo repository.
2. **Variables** del servizio:
   - `CODICE_CORSO` e `CODICE_DOCENTE`: **obbligatorie**, senza l'app non parte;
   - `SEED_ESEMPIO=1`: facoltativa, crea la Task Force di esempio al primo avvio (solo se il database è vuoto);
   - `WITH_LATEX=0`: facoltativa, immagine più leggera e build più veloce, senza PDF sul server (resta l'export per Overleaf).
3. **Volume:** aggiungete un Volume al servizio, montato per esempio su `/data`. L'app lo trova da sola
   (`RAILWAY_VOLUME_MOUNT_PATH`) e ci mette il database. **Senza Volume i dati si cancellano a ogni deploy**:
   nel log compare un avviso.
4. **Networking → Generate Domain** per avere l'indirizzo pubblico (HTTPS).
5. Tenete **una sola replica**: database SQLite ed eventi in tempo reale stanno in un solo processo.

Il primo build richiede qualche minuto, perché installa TeX Live, e compila il libro di esempio per verificare che LaTeX funzioni.
L'healthcheck è su `/salute`.

**Modello AI dall'app (il modo più semplice).** Il docente apre **Esporta → Modello AI**, sceglie il fornitore,
incolla la chiave API e clicca **▶ Prova la connessione** e poi **Salva**. Fornitori disponibili:

| Fornitore | Come lo chiama l'app | Modello suggerito |
| --- | --- | --- |
| Anthropic · Claude | SDK ufficiale per Maia; endpoint compatibile OpenAI di Anthropic per le bozze | `claude-opus-5-5` |
| OpenAI · GPT | `https://api.openai.com/v1` | `gpt-5-mini` |
| Google · Gemini | endpoint compatibile OpenAI di Gemini | `gemini-2.5-flash` |
| Mistral, OpenRouter, Groq | il loro endpoint compatibile OpenAI | uno per ciascuno |
| Altro, compatibile OpenAI | l'indirizzo che scrivete voi (Ollama, vLLM, LM Studio…); chiave facoltativa | — |

Il nome del modello si può cambiare: è un suggerimento, scrivete quello esatto del fornitore. La scelta vale per tutte le
Task Force: Maia, le «Bozze con AI» e il prototipo «con un modello vero». Ha la precedenza sulle variabili d'ambiente qui sotto.
**Togli la chiave** torna alle variabili d'ambiente.

- La chiave sta nel database del server (tabella `settings`). Non torna mai al browser: si vede solo mascherata (`sk-ant-…a1b2`).
  Non entra nella copia dei dati del corso. Proteggete il file del database come proteggereste la chiave.
- Con i modelli di ragionamento di OpenAI (`gpt-5…`, `o3`, `o4…`) l'app usa `max_completion_tokens` e la temperatura predefinita.
- Il prototipo Python scaricato dagli studenti (`--modello`) resta indipendente: usa le variabili d'ambiente di chi lo esegue.

**La chiave propria degli studenti (facoltativa).** In **Esporta → La vostra chiave API** ogni studente può incollare la
propria chiave (Anthropic, OpenAI, Gemini, Mistral, OpenRouter, Groq) e cliccare **Prova e usa la mia chiave**. Da quel
momento, **in quel browser**, Maia, le bozze e il prototipo usano il suo modello e il suo credito; senza chiave si usa quella
del corso. L'ordine è: chiave dello studente → chiave del docente (Modello AI) → variabili d'ambiente del server.

- La chiave sta solo nel browser dello studente (`localStorage`). Viaggia negli header delle richieste al server, che la usa e
  non la salva né la scrive nei log. Sconsigliatela sui computer condivisi.
- Gli studenti scelgono solo tra i fornitori dell'elenco, non un indirizzo libero: così nessuno può far chiamare al server
  indirizzi della rete interna.

**Guida socratica con Claude (Anthropic).** La via più veloce e affidabile, anche su Railway: basta la chiave API.

```
ANTHROPIC_API_KEY=sk-ant-...
```

La guida usa allora `claude-opus-5-5` (cambiabile con `CLAUDE_MODEL`) tramite l'SDK ufficiale, in streaming, con:
- `effort` basso (`CLAUDE_EFFORT=low`): per un tutor in chat conta la rapidità;
- il prompt di sistema in cache, quindi le richieste successive costano meno;
- il ripiego automatico (`fallbacks: "default"`): se il modello declina una richiesta per i suoi filtri di sicurezza,
  il server la rifà con il modello consigliato.

Le regole della guida e i controlli che la rendono non risolutiva sono gli stessi degli altri modelli. **Attenzione:** con Claude
i testi su cui lavora la guida (scenario, campo attivo, conversazione) vengono inviati ad Anthropic. Ditelo agli studenti, e
ricordate loro di non scrivere dati personali reali. Claude ha la precedenza su Ollama; con `SOCRATICO_PROVIDER=openai`
si torna a Ollama. Le «Bozze con AI» continuano a usare l'endpoint compatibile OpenAI (`AI_BASE_URL`), se c'è.

**Guida socratica su Railway con un modello open: la via più semplice (Ollama integrato).**
L'immagine dell'app contiene già Ollama (solo CPU). Basta **una variabile** nel servizio dell'app:

```
MODELLO_INTEGRATO=qwen2.5:7b
```

Al riavvio l'app:
1. avvia Ollama al proprio interno;
2. scarica il modello (4,7 GB, qualche minuto la prima volta) nel **Volume** dell'app, se ha almeno 6 GB liberi;
   altrimenti lo scarica sul disco del container, e lo riscarica a ogni riavvio;
3. lo carica in memoria;
4. si collega da sola, con `AI_BASE_URL`, `AI_MODEL` e `SOCRATICO_PROFILO=leggero` impostati in automatico.

Potete seguire l'avanzamento su **`https://<vostro-dominio>/salute`**:
`"fase": "download", "progresso": 45` … poi `"fase": "pronto"`. Fino ad allora la guida risponde in modalità di base.

Servono circa **8 GB di RAM** per il servizio. Se Ollama si ferma più volte, `/salute` lo segnala: di solito vuol dire che la RAM
non basta. Nel log del servizio le righe che iniziano con `[ollama]` raccontano cosa succede.

**In alternativa, un servizio Ollama separato.** La cartella [ollama/](ollama/) contiene un secondo servizio: Ollama con
`qwen2.5:7b`, raggiungibile solo dall'app sulla rete privata. È più pulito, perché app e modello si riavviano in modo
indipendente, ma richiede più configurazione:

1. Nel progetto: **+ Create → GitHub Repo** → lo stesso repository. Rinominate il servizio **`Ollama`**.
2. Nel servizio Ollama, **Settings**: Root Directory `/ollama`; Railway config file `/ollama/railway.json`;
   nessun dominio pubblico; almeno 8 GB di RAM; un Volume su `/root/.ollama` è facoltativo.
3. Nel servizio **dell'app**, **Variables** (senza `MODELLO_INTEGRATO`):
   ```
   AI_BASE_URL=http://${{Ollama.RAILWAY_PRIVATE_DOMAIN}}:11434/v1
   AI_MODEL=qwen2.5:7b
   SOCRATICO_PROFILO=leggero
   ```
4. Nel log del servizio Ollama aspettate `Ollama pronto con: qwen2.5:7b`.

**Cosa aspettarsi.** Su CPU, con il profilo `leggero` (prompt corto, stesse regole), una risposta richiede circa 10–30 secondi
(misurato solo CPU su un Mac M3; le vCPU di Railway possono essere più lente). Ollama risponde a un gruppo alla volta.
Il 7B scrive in un italiano meno curato del 14B: i controlli che rendono la guida non risolutiva sono gli stessi
e non dipendono dal modello.

| Opzione | Dove gira | Velocità | Qualità |
| --- | --- | --- | --- |
| `qwen2.5:14b`, profilo `completo` | Ollama sul portatile del docente (GPU), app in rete locale | 20–30 s | la migliore |
| `qwen2.5:7b`, profilo `leggero` | Ollama su Railway (integrato o servizio separato, CPU) | 10–30 s, un gruppo alla volta | buona |
| `llama3.2:3b`, profilo `leggero` | come sopra, con meno RAM | 5–15 s | sconsigliato: sbaglia i pareri |


## Server Linux dietro reverse proxy

```bash
HOST=127.0.0.1 PORT=3000 npm start      # oppure con systemd/pm2
```

Esempio nginx (anche sotto un sotto-percorso: tutti gli URL dell'app sono relativi):

```nginx
location /cantiere/ {
    proxy_pass http://127.0.0.1:3000/;
    proxy_http_version 1.1;
    proxy_set_header Connection '';
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;            # necessario per gli eventi in tempo reale (SSE)
    proxy_read_timeout 1h;
}
```

Servite il sito in HTTPS: i codici viaggiano negli header delle richieste.

## Variabili d'ambiente (`.env`)

| Variabile | Predefinito | Significato |
| --- | --- | --- |
| `CODICE_CORSO` | — (obbligatoria) | Codice che gli studenti inseriscono una volta; resta salvato nel loro browser |
| `CODICE_DOCENTE` | — (obbligatoria) | Codice per la lavagna, per eliminare Task Force e scaricare il libro intero. Vale anche come codice del corso |
| `PORT` | `3000` | Porta |
| `HOST` | `0.0.0.0` | Indirizzo di ascolto (`127.0.0.1` dietro un reverse proxy) |
| `DB_FILE` | `./data/cantiere.sqlite` (su Railway con Volume: `<volume>/cantiere.sqlite`) | File del database |
| `SEED_ESEMPIO` | — | `1` crea la Task Force di esempio all'avvio, solo se il database è vuoto |
| `AI_BASE_URL` | — | Attiva la Guida socratica e «Bozza con AI»: endpoint compatibile OpenAI, es. `http://localhost:11434/v1` (Ollama) |
| `AI_MODEL` | — | Nome del modello, es. `qwen2.5:14b` |
| `AI_API_KEY` | — | Facoltativa, per endpoint che la richiedono |
| `AI_TIMEOUT_MS` | `90000` | Tempo massimo di attesa della bozza |

I codici restano sul server: il frontend non li contiene. Ognuno li digita e il suo browser li ricorda.
Per far uscire tutti, cambiate `CODICE_CORSO` e riavviate.

### Bozza con AI (facoltativa)

Con `AI_BASE_URL` e `AI_MODEL` impostate, compare il pulsante **✨ Bozza con AI** su personas e user stories.
Il server manda al modello il contesto dello scenario e chiede un JSON con i campi della scheda.
**I campi già compilati non vengono sovrascritti.** Dopo l'uso compare il campo
«Cosa avete cambiato rispetto alla bozza», che finisce anche nell'export.

```bash
ollama pull llama3.2
AI_BASE_URL=http://localhost:11434/v1 AI_MODEL=llama3.2 npm start
```

## Backup del database

Tutti i dati stanno in `data/cantiere.sqlite`, più due file temporanei `-wal` e `-shm`.

- **Con il server fermo:** copiate la cartella `data/`.
- **Con il server acceso** (copia coerente):
  ```bash
  sqlite3 data/cantiere.sqlite ".backup 'backup-$(date +%F-%H%M).sqlite'"
  ```
  Su Linux potete metterlo in un cron ogni ora durante il corso.
- **Ripristino:** fermate il server, sostituite `data/cantiere.sqlite` con il backup, cancellate i file `-wal` e `-shm`, riavviate.

**Dall'app (solo docente):** in **Esporta → Dati del corso**, sbloccata con il codice docente:
- **⬇ Scarica tutti i dati**: un file `aim-pro-lab-<data>.json` con tutte le Task Force (ogni capitolo, agenti, prompt
  con le versioni, workflow) e la lavagna. Fatelo prima di ogni aggiornamento dell'app e a fine giornata.
- **⬆ Carica dati da un file**: rimette i dati di una copia, con gli stessi id e le stesse date. L'app mostra prima cosa
  succederà (Task Force nuove, sostituite, non presenti nella copia) e chiede se lasciare o eliminare quelle che non sono
  nella copia. Prima di caricare, il server salva da solo lo stato attuale in `copie/prima-del-ripristino-<data>.json`,
  accanto al database (su Railway: nel Volume). Il caricamento è tutto o niente: un file non valido non cambia nulla.

**Copia di un'istanza online da terminale (stesso formato), senza codice docente:**
```bash
node scripts/backup.js https://vostra-app.up.railway.app CODICE_CORSO
```
salva tutte le Task Force e la lavagna in `backup/aim-pro-lab-<data>.json` (la cartella `backup/` non va su GitHub:
contiene il lavoro e i nomi dei gruppi). Fatela prima di ogni deploy e a fine giornata.

**Rimettere una copia in un database** (gli id restano gli stessi; le Task Force con lo stesso id vengono sostituite):
```bash
node scripts/ripristina.js backup/aim-pro-lab-….json              # nel database locale
node scripts/ripristina.js backup/aim-pro-lab-….json altro.sqlite # in un altro file
node scripts/ripristina.js backup/aim-pro-lab-….json --sostituisci # restano solo quelle della copia
```

Anche l'export Markdown del libro intero è un buon backup leggibile: scaricatelo a fine giornata.

## Esportare: PDF, LaTeX per Overleaf, Markdown

Il libro è impaginato nello stile di **AIM-PRO** (font Inter, blu e ardesia, il logo viola e menta). In copertina ci sono il
titolo, il **Corso di Perfezionamento in Prompting e Tecnologie AI**, il logo AIM-PRO e quello dell'Università del Salento
(`server/assets/unisalento.png`). Poi una pagina su come leggerlo, l'elenco dei progetti per settore e l'indice.

| Parte | Contenuto |
| --- | --- |
| **Una parte per settore** | Un **capitolo per Task Force**. Il capitolo si apre con il titolo, la Task Force e i membri, il progetto *in due frasi* e *in numeri*. Poi vengono sei sezioni corpose, in forma di racconto |
| **Appendici** | A · Registro di tutti gli agenti (dove lavorano, da dove vengono, chi li ha ripresi) · B · I prompt completi, con le versioni precedenti e il motivo di ogni cambiamento |

Le sei sezioni di ogni capitolo:

1. **Il problema e le persone**: lo scenario, che cosa non funziona oggi, chi è coinvolto, l'obiettivo, i confini (dati, etica, sostenibilità), le schede delle personas e le storie d'uso in tabella.
2. **L'esperienza che volevamo**: il mockup prima, durante e dopo, in tre riquadri, e le domande di progetto.
3. **La squadra di agenti e il workflow**: la tabella degli agenti, le regole e i passaggi di mano, come sono cambiati i prompt. Poi il diagramma del workflow (TikZ nel PDF, Mermaid nel Markdown), passo per passo, con le scelte di progetto.
4. **Il prototipo alla prova**: cosa ha funzionato e cosa no, il registro di un'esecuzione (e i test, quando il loro capitolo è visibile).
5. **Valutazione critica, etica e sostenibilità**: chi proteggiamo, cosa succede quando il sistema sbaglia, la fascia dell'AI Act, il rischio che resta e il bilancio di sobrietà.
6. **Cosa abbiamo imparato**: le competenze prima del corso e ora, con cosa è cambiato; il prima e dopo sincero («pensavamo che… / ora sappiamo che…»), dove abbiamo faticato, tre lezioni.

Il testo di raccordo è generato dai dati (`server/narrativa.js`), senza LLM; i contenuti sono quelli scritti dal gruppo.
PDF, LaTeX e Markdown raccontano la stessa cosa. L'export della **singola Task Force** è un capitolo autonomo, con
la sua copertina e i prompt in fondo. Il codice Python del prototipo non entra nel libro: è nello zip, in `prototipi/`.

Dalla pagina **Esporta**, per la vostra parte e (con il codice docente) per il libro intero:

| Formato | Cosa contiene |
| --- | --- |
| **PDF** | Compilato sul server con la TeX Live installata (latexmk + pdfLaTeX). Il libro dell'esempio richiede circa 2 secondi; il risultato resta in memoria finché il contenuto non cambia |
| **Progetto Overleaf (.zip)** | `main.tex`, `preambolo.tex`, `capitoli/NN-task-force.tex` (uno per gruppo), `appendici.tex`, `img/unisalento.png`. Su Overleaf: *New Project → Upload Project* e caricate lo zip. Compilatore: pdfLaTeX, quello predefinito |
| **Apri in Overleaf** | Crea direttamente un progetto su overleaf.com, in un unico file `.tex` (senza il logo dell'università, che è un'immagine: al suo posto c'è il nome). Il contenuto lascia il computer solo con questo clic |
| **.tex (file unico)** | Lo stesso progetto in un solo file, da incollare in un progetto esistente |
| **Markdown** | Per wiki, pandoc, documenti condivisi |

Note sul LaTeX:

- **Etichette per i rimandi:** `cap:<task-force>`, `sec:<task-force>:<sezione>`, `wf:<task-force>:<id>`,
  `app:registro`, `app:prompt`, `app:prompt:<task-force>`. Ogni capitolo rimanda all'appendice con i suoi prompt.
- **Diagrammi:** TikZ, con le posizioni prese dal compositore; i nodi tratteggiati sono agenti presi dal catalogo di
  un'altra Task Force, le frecce tratteggiate sono frecce di ritorno.
- **Testo libero:** viene convertito in LaTeX sicuro (`% & _ # { } \`, virgolette, frecce…). Le emoji vengono tolte,
  perché pdfLaTeX si fermerebbe davanti a caratteri che non conosce.
- **Prompt:** sono in blocchi `Verbatim` che vanno a capo da soli (pacchetto `fvextra`).
- **Pacchetti usati:** tutti standard e presenti su Overleaf (`xltabular`, `fvextra`, `tcolorbox`, `tikz` con `svg.path`, `titlesec`, `fancyhdr`, `enumitem`, `hyperref`, `inter`).
  Si compila anche con XeLaTeX e LuaLaTeX.

Senza TeX Live sul server il pulsante PDF non compare: si usa il progetto Overleaf.
Su Linux: `apt install latexmk texlive-latex-extra texlive-lang-italian`.

| Variabile | Predefinito | Significato |
| --- | --- | --- |
| `PDF` | `on` se c'è latexmk | `off` disattiva la compilazione sul server |
| `LATEX_ENGINE` | `pdflatex` | `pdflatex`, `lualatex` o `xelatex` |
| `PDF_TIMEOUT_MS` | `180000` | Tempo massimo per una compilazione |

Da riga di comando (sostituite il formato con `md`, `tex`, `zip` o `pdf`):

```bash
curl -H "X-Codice-Docente: IL_CODICE" http://localhost:3000/api/export/book.pdf -o libro.pdf
curl -H "X-Codice-Corso: IL_CODICE" http://localhost:3000/api/export/esempio-onboarding.zip -o parte.zip
```

## Maia, la guida socratica

In basso a destra c'è **Maia**, una civetta (il simbolo di Atena) che prende il nome dalla *maieutica*, l'arte di Socrate
di far nascere le idee con le domande. Si apre con un clic o con **Ctrl+K / ⌘K**, si chiude con **Esc**. Il numero accanto
dice quanti passi mancano nel capitolo aperto; mentre pensa, la civetta guarda di qua e di là.
La guida accompagna la Task Force **capitolo per capitolo e campo per campo**.

**Il pulsante c'è sempre**, anche senza un modello collegato. In quel caso la guida lavora in **modalità di base**
(etichetta gialla nel pannello): percorso guidato, schede dei campi, definizioni dal glossario, rifiuto con appiglio se le si
chiede di scrivere al posto del gruppo, e sempre una domanda per far ragionare. La stessa risposta di base arriva, con un avviso,
se il modello è configurato ma non risponde (per esempio mentre il servizio Ollama sta ancora scaricando il modello).

**Il percorso guidato** (in cima al pannello) mostra sempre il *prossimo passo* del capitolo, nell'ordine giusto:
- prima le **azioni** che creano la struttura (es. «manca una persona toccata ma non utente», «congelate la prima versione del prompt»);
- poi i **campi** da compilare, ognuno con la sua scheda: *a cosa serve* e *quando è buono*.

La scheda è compatta: il pulsante principale è **Ragioniamoci** (apre il dialogo su quel passo); accanto ci sono **Mostrami**
(porta al campo o al pulsante giusto e lo evidenzia) e **Salta**. *Perché?* (a cosa serve il campo, quando è buono) e
l'elenco completo dei passi sono richiudibili sotto la scheda. Quando un campo del percorso viene compilato,
la guida lo nota e propone un **parere critico** prima di passare al successivo.

**Le domande.** Se qualcosa non è chiaro, i gruppi chiedono, anche con le (al massimo due) domande rapide sopra la casella
di scrittura, come «Cosa chiede questo campo?» o «Dateci un parere». La guida risponde in modo **corretto** perché il server le passa:
- il **glossario del corso** (definizioni ed esempi su casi diversi: precondizioni, criteri di accettazione, router, fasce dell'AI Act…);
- la **scheda del campo** attivo;
- lo stato del capitolo e i prossimi passi.

Se una domanda esce dal corso (cifre di sanzioni, norme, prezzi) lo dice e rimanda al docente, invece di inventare.

**Non risolutiva.** La guida spiega e valuta, ma non scrive il contenuto dei campi. Oltre alle regole del prompt ci sono controlli
deterministici, che valgono con qualsiasi modello:
1. **citazioni lunghe sul vostro caso:** una frase tra virgolette lunga che riguarda il caso del gruppo (molte parole in comune
   con il suo scenario) viene sostituita da «(questa parte la scrivete voi)». Restano le citazioni del testo del gruppo
   e gli esempi su casi diversi;
2. **soluzioni consegnate:** frasi come «ecco il testo…», «vi propongo…», «potreste scrivere:» o una riga che inizia con il nome
   del campo fermano la risposta, che viene sostituita da un rifiuto gentile con un appiglio preso dalla scheda del campo;
3. **«scrivetecelo voi»:** la richiesta di scrivere al posto del gruppo riceve subito quel rifiuto, senza nemmeno chiamare il modello;
4. **cifre di legge inventate:** frasi con importi di multe, sanzioni o articoli che non vengono dal materiale del gruppo sono
   sostituite da «chiedete al docente»;
5. **una sola domanda:** la risposta si chiude alla prima domanda, e la generazione viene interrotta.

Solo **le frasi scritte dal gruppo** hanno sotto il pulsante «↳ Inserisci», che le mette nel campo attivo.
C'è una conversazione per Task Force e per capitolo, che resta se ricaricate la pagina; non viene salvata sul server.

Dove modificare la guida:
- regole e intenti: [server/socratico.js](server/socratico.js) (`SYSTEM_PROMPT`, `INTENTS`);
- schede dei campi, glossario e ordine dei passi: [public/js/guida.js](public/js/guida.js) (`FIELD_GUIDE`, `GLOSSARIO`).

### Configurazione con Ollama (consigliata: tutto in locale, modelli open)

```bash
brew install ollama            # oppure https://ollama.com
ollama pull qwen2.5:14b        # Apache 2.0, buono in italiano, ~9 GB: portatile con 16+ GB di RAM
ollama pull llama3.1:8b        # alternativa più leggera, ~5 GB
```

Nel `.env`:

```bash
AI_BASE_URL=http://localhost:11434/v1
AI_MODEL=qwen2.5:14b
# SOCRATICO_MODEL=llama3.1:8b   # un modello diverso solo per la guida
# BOZZE_AI=off                  # per tenere solo la guida e spegnere «Bozza con AI»
```

**In aula, con più gruppi.** Su un Mac M3 con 24 GB e `qwen2.5:14b` la prima parola arriva dopo circa 5–20 secondi
(il primo messaggio di un capitolo è il più lento) e una risposta completa dopo circa 20–30 secondi. Ollama risponde a un gruppo alla volta:
con 6 gruppi che chiedono insieme, l'ultimo aspetta. Per migliorare:

```bash
OLLAMA_NUM_PARALLEL=3 OLLAMA_CONTEXT_LENGTH=8192 ollama serve   # più richieste in parallelo e contesto più lungo
```

poi nel `.env` impostate `SOCRATICO_CTX=8192`, così la guida ricorda più turni. Con molti gruppi conviene `llama3.1:8b`,
oppure Ollama (o vLLM) su un server con GPU: basta cambiare `AI_BASE_URL`.

| Variabile | Predefinito | Significato |
| --- | --- | --- |
| `SOCRATICO` | `on` | `off` nasconde la guida |
| `SOCRATICO_MODEL` | `AI_MODEL` | Modello usato dalla guida |
| `SOCRATICO_TEMPERATURE` | `0.3` | Variabilità delle risposte |
| `SOCRATICO_MAX_TOKENS` | `450` | Lunghezza massima di una risposta |
| `ANTHROPIC_API_KEY` | — | Guida socratica con Claude (ha la precedenza su Ollama) |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Modello Claude della guida |
| `CLAUDE_EFFORT` | `low` | Quanto ragiona il modello: `low`, `medium`, `high` |
| `MODELLO_INTEGRATO` | — | Avvia Ollama dentro l'app con questo modello (es. `qwen2.5:7b`) e lo collega da solo |
| `SOCRATICO_PROFILO` | `completo` | `leggero` per modelli piccoli su CPU (es. Ollama su Railway): prompt più corto, stesse regole |
| `SOCRATICO_CTX` | `4096` | Contesto del modello in token. I turni vecchi vengono scartati per restarci dentro, le regole mai |
| `BOZZE_AI` | `on` | `off` spegne «Bozza con AI» su personas e storie |

## Capitolo 7 · Il compositore a grafo

I workflow si **disegnano**: nel Capitolo 7 c'è una tela con

- **tavolozza** a sinistra: ingresso, umano nel ciclo, uscita, gli agenti della Task Force e quelli **dal catalogo** delle altre
  Task Force (con ricerca). Un agente dal catalogo è usato *per riferimento*: nel grafo ha il bordo tratteggiato e, se il suo
  gruppo lo modifica, cambia anche qui. Per adattarlo lo si copia nel Capitolo 5;
- **tela** al centro: i nodi si trascinano; si collegano trascinando dal pallino a destra di un nodo fino al nodo successivo.
  Una freccia da A a B significa *gli effetti di A soddisfano le precondizioni di B*. Pulsanti «Disponi automaticamente»,
  «Adatta», zoom; il tasto Canc elimina ciò che è selezionato;
- **ispettore** a destra: cliccando una freccia mette fianco a fianco gli effetti del nodo di partenza e le precondizioni di
  quello d'arrivo («gli effetti coprono le precondizioni?»), e permette di dare una **condizione** (router) o di segnarla
  come **ritorno** (il critico che rimanda al produttore);
- sotto: la **verifica del grafo** (ingresso e uscita, ogni passo raggiunto dall'ingresso, almeno un umano, nessun ciclo
  nascosto, condizioni sulle uscite dei router, agenti esistenti), il **workflow in parole** e l'**elenco dei collegamenti**
  con i menu, per chi usa tastiera, telefono o lettore di schermo.

Ogni Task Force può avere **più workflow**. I workflow scritti con la versione precedente (elenco di passi) vengono
convertiti in grafo da soli, la prima volta che si apre il capitolo. Il Registro mostra in quali workflow compare ogni agente.

## Capitolo 8 · Il prototipo

Dopo il workflow, ogni Task Force produce un **oggetto tangibile**: un'app che esegue davvero il suo workflow, generata da
AIM-PRO Lab a partire dai Capitoli 5–7 (agenti, prompt, grafo). Si rigenera da sola quando cambiano agenti, prompt o grafo.

**Provarla, in due modi:**
- **▶ Prova il prototipo**, nel Capitolo 8: l'app si apre sopra la pagina, senza installare nulla. Gli agenti li fa
  rispondere il **modello del corso** (lo stesso di Maia: quello scelto dal docente in Esporta → Modello AI, o la chiave
  propria degli studenti), oppure si sceglie la **simulazione** e le risposte le scrive il gruppo.
- **⬇ Scarica l'app**: un solo file, `prototipo-<task-force>.html`, che si apre con un **doppio clic** nel browser, su
  qualunque computer, anche senza internet (in simulazione). Per far rispondere un modello si sceglie in alto **Claude** o
  **OpenAI** (incollando una chiave API, che resta nella pagina) oppure **Ollama** (sul computer, avviato con
  `OLLAMA_ORIGINS=*`). È la stessa app che si apre dentro le slide del pitch.

**Chi esegue la demo sa sempre cosa fare.** Sotto la testata dell'app:
- un **avviso** dice chi fa il lavoro degli agenti: il modello (e quale), oppure la simulazione, con come collegare un
  modello (la chiave del corso, la propria, o quella da incollare nel file scaricato);
- la barra **👉 Cosa fare adesso**, con il numero del passo, dice in una riga cosa serve per andare avanti («Scegliete un
  caso e premete Invia», «L'agente sta lavorando: aspettate», «Tocca a voi: siete la Segreteria, approvate o rimandate
  indietro», «Simulazione: scrivete voi la risposta di…», «Scegliete la strada»). **Mostrami dove** illumina il riquadro
  su cui agire.

**Costi ed etica di ogni attività.** Sotto la risposta di ogni agente:
- **💶 costo**: token in ingresso e in uscita (stima: un token ≈ 4 caratteri) e costo indicativo con la **taglia** scelta
  nel Capitolo 5 (prezzi di listino tipici per piccolo, medio, grande). In simulazione: quanto costerebbe con un modello;
- **⚖️ etica**: se ha ricevuto **dati personali** riconoscibili (email, telefono, codice fiscale, IBAN, targa), le sue
  **regole e limiti** e quando **passa la mano** a una persona (Capitolo 5). Le scrivanie delle persone ricordano che lì
  c'è un punto di controllo umano.

**Chi fa cosa: l'AI e le persone.** Prima del caso, la scheda **👥 Chi fa cosa** mette uno accanto all'altro il lavoro
dell'AI (ogni agente con il suo ruolo, i documenti che legge e cosa non fa mai) e quello delle persone (chi approva, chi
decide, chi è informato). Ogni passo porta l'etichetta **lavoro dell'AI** o **persona**, e nel telefono la risposta è
firmata: «Scritto dall'AI (Informatore) · con: Scheda LOG-02 · controllato da Segreteria (persona)», oppure, quando decide
una persona, il messaggio è suo («Orientatrice · una persona»), in un altro colore.

**L'archivio del sistema (simulato).** Nel Capitolo 5, sotto gli agenti, c'è **🗄️ L'archivio del sistema** (facoltativo):
i documenti che il sistema avrebbe davvero (schede, calendari, regolamenti), in una versione breve, e per ogni agente le
spunte **Documenti che può leggere**. Nel prototipo, dietro le quinte, l'archivio si vede: quando un agente lavora cerca
tra i documenti che può leggere quelli pertinenti al caso (conta le parole distintive in comune, il nome vale triplo, al
più 3), li riceve in fondo al messaggio con l'istruzione di usare solo quelli, e il documento si illumina («letto da
Informatore»). Sotto la risposta: **📄 Ha consultato: …**, oppure l'avviso che nessun documento parla del caso (e allora
l'agente riceve l'istruzione di non inventare e di passare la mano). Un documento che nessun agente può leggere (🔒, per
esempio il regolamento delle borse) resta alle persone. Il programma Python fa lo stesso, e il registro annota cosa è stato
consultato.

Alla fine del caso, il **bilancio**: chiamate, token, costo del caso e ogni 1.000 casi (da confrontare con il Capitolo 9);
a quali agenti sono arrivati dati personali, quante volte è intervenuta una persona, quanti ritorni indietro.

L'app ha due viste, da scegliere in alto:

- **📱 App** (quella che si apre): l'app come la vede chi la usa. A sinistra lo **schermo della persona** (la prima persona
  «utente» del Capitolo 2) con la sua conversazione e, sotto, la frase del **mockup** che vale in quel momento (Prima,
  Durante, Dopo). Al centro le **scrivanie** delle persone nel ciclo, dove arriva il lavoro da leggere, approvare o
  decidere. A destra, **dietro le quinte**, il grafo e i passi degli agenti. Le domande di un **agente socratico** arrivano
  davvero alla persona, che risponde dal telefono: la risposta prosegue nel workflow. Chi **approva** vede il testo che
  partirà e può correggerlo. Alla persona arriva l'ultimo testo di un agente che non è socratico né critico (un critico
  ha una freccia di ritorno), oppure il testo corretto o la decisione di un umano.
- **🔍 Dietro le quinte**: solo il grafo e i passi, come strumento di lavoro.

Dietro le quinte si vede il **grafo che si accende** passo per passo: si scrive il caso, ogni agente risponde con il **suo prompt**
(si vede cosa riceve e cosa risponde), i **router** scelgono un'uscita (la sceglie il modello, o il gruppo con un pulsante),
il **critico** può rimandare indietro (al massimo 3 volte), le **persone nel ciclo** si fermano e chiedono un pulsante
(«Ho letto», «✓ Approvo / ✗ Non approvo», «Decidi»). Alla fine: passi, chiamate al modello e il **registro**, che si
inserisce nel capitolo con un clic («Inserisci il registro nel Capitolo 8»), si copia o si scarica.

Nel capitolo il gruppo dice poi cosa ha funzionato, cosa manca e cosa servirebbe per farlo diventare vero. Una lista dice
se il prototipo è **pronto** (grafo verificato, ogni agente con il suo prompt, almeno un passo umano).

**Nel libro** il Capitolo 8 di ogni Task Force contiene la valutazione, il registro e il **codice**: lo stesso workflow come
programma Python (`prototipo-<task-force>.py`, si esegue anche da terminale: `python3 prototipo-….py` in simulazione,
`--modello` con `AI_BASE_URL`/`AI_MODEL` o `ANTHROPIC_API_KEY`). Il progetto LaTeX (.zip) contiene in `prototipi/` sia
l'app `.html` sia il `.py`.

## Il pitch del progetto (dopo il libro)

Oltre alla sua parte del libro, ogni Task Force prepara il **pitch**: la storia dietro il progetto, da raccontare davanti a
una platea per coinvolgerla. Si apre dal menu, sotto la Verifica finale (**★ Il pitch**, `#/s/pitch`). Non entra nel libro
e non conta nel completamento né nei punti di tappa; ha il suo indicatore nel menu e nella Verifica finale.

**Le linee guida.** Prima la preparazione: titolo, platea, durata (3, 5 o 7 minuti) e **un messaggio da ricordare**
(al massimo 15 parole). Poi l'**arco in otto momenti**: un prima e un dopo, del progetto e del gruppo. Ognuno ha una domanda guida, tre consigli e la sua quota di tempo:

| Momento | Quota | Da dove prendere il materiale |
| --- | --- | --- |
| 1 · L'aggancio: una persona, una scena, un numero | 7% | Cap. 1–2 (frase tipica, giornata, problema) |
| 2 · Il problema (il prima): perché conta, per chi, quanto costa | 12% | Cap. 1 (problema, processo, stakeholder), persona toccata |
| 3 · L'idea: la squadra di agenti | 17% | Cap. 5–7 (agenti, persone nel ciclo, ultima parola) |
| 4 · La demo (il dopo), con il caso preparato e il piano B | 20% | Cap. 8 (cosa ha funzionato, registro) |
| 5 · La svolta: dove si è rotto e cosa avete cambiato | 14% | Cap. 6, 8 (versioni del prompt, prove del prototipo) |
| 6 · Cosa resta umano: etica, sostenibilità, controllo | 12% | Cap. 1, 9 (non-AI, chi proteggiamo, errori, fascia AI Act, si poteva fare con meno?) |
| 7 · Cosa è cambiato in noi: il prima e dopo del gruppo | 10% | Cap. 10 (competenze prima e ora, pensavamo/sappiamo, fatica) |
| 8 · Impatto e richiesta, tornando all'aggancio | 8% | Cap. 1, 8, 10 (obiettivo, «per farlo diventare vero», lezioni) |

Per ogni momento il gruppo scrive **cosa dice**, **cosa si vede** (facoltativo), **chi parla** e, se vuole, il link a
un'**immagine** (una foto del mockup, del luogo, della squadra). Gli spunti dei capitoli
compaiono già pronti, ma da ridire con parole proprie. La **durata si stima dal testo** (130 parole al minuto): una barra
fissa in alto diventa rossa dove un momento è troppo lungo. Chiudono il pitch il **momento della platea** (alzata di mano,
la sala che decide nel passo umano della demo…), **tre domande difficili** con risposta e la **prova generale** cronometrata.
In fondo ci sono sette regole per coinvolgere la platea.

**La demo usa il prototipo del Capitolo 8.** Nel momento «La demo» ci sono **▶ Prova la demo nel prototipo** (l'app si apre
sopra la pagina, con il caso della demo già scritto e il modello del corso o la simulazione) e **⬇ Scarica l'app del
prototipo**. L'app del prototipo, ovunque si apra (Capitolo 8, pitch, file scaricato), mostra prima **la scena**: la persona,
la sua frase, il problema e l'obiettivo dal Capitolo 1. Propone poi i **casi pronti** con un clic: i casi tra «» del campo
«Il caso che eseguite» del pitch (e i test tipici e al limite, quando il capitolo dei test è visibile).

> **Per ora i capitoli «Test» e «Analisi critica» sono nascosti**: non compaiono nel menu, non contano nel
> completamento, non entrano nel libro né negli spunti del pitch, e i capitoli dopo si rinumerano (Etica è il 9,
> Competenze il 10). I dati restano nel database. Per rimetterli basta togliere `nascosto: true` in `public/js/model.js`.

**Sul palco:**
- **▶ Prova con le slide** / **⬇ Scarica le slide con il prototipo**: un solo file `pitch-<task-force>.html`, che si apre
  con un doppio clic anche senza internet. **Da 12 a 15 slide**, che raccontano il prima e il dopo, nello **stile di [AIM-PRO](https://aim-pro.eu/)**: il
  logo del progetto, il font Inter, il bianco e l'ardesia con il blu e le etichette a pillola del sito, il viola e il menta
  del logo; copertina e chiusura sul blu notte con la rete di punti luminosi. Ogni momento ha la sua impaginazione, con le immagini costruite dai
  dati del libro:
  - **aggancio**: la frase in grande e la scheda della persona;
  - **problema**: i numeri in riquadri, presi da «cosa si vede» (`1.400 al mese · 3 giorni · 40% riscrive`) con la frase
    del Capitolo 1 che li spiega, e la persona toccata;
  - **idea**: la squadra, con gli agenti e le persone nel ciclo;
  - **demo**: il caso in fumetti e il grafo del workflow;
  - **svolta**: il test fallito come «ci aspettavamo → è successo → abbiamo cambiato»;
  - **cosa resta umano**: le persone nel ciclo e la fascia dell'AI Act;
  - **cosa è cambiato in noi**: «prima pensavamo che… / ora sappiamo che…» e le competenze C1–C6, prima e ora, a pallini;
  - **chiusura**: i numeri dell'impatto (`Da 3 giorni a 24 ore` diventa «24 ore, invece di 3 giorni») e il messaggio.

  Alcuni momenti hanno una seconda slide, costruita da sola dai capitoli (con le note per chi parla già scritte):
  - dopo il problema, **Prima: com'è oggi**, i passi del processo di oggi e la giornata della persona;
  - dopo la demo, **Dopo: la stessa scena, con il sistema**, il processo di prima accanto ai passi del workflow, e l'obiettivo;
  - dopo cosa resta umano, **Chi proteggiamo** (etica: persone, errori, controllo umano) e **Si poteva fare con meno?**
    (sostenibilità), se il Capitolo 9 è compilato;
  - dopo cosa è cambiato in noi, **Tre lezioni**, con dove avete faticato e cosa non automatizzereste.

  Il tempo di un momento si divide tra le sue slide.
  Se un momento ha un'immagine, la slide la usa al posto di quella costruita. Durata: 3, 5, 7 o 10 minuti.
  Frecce o clic per andare avanti,
  **N** per le note di chi parla (testo, chi parla, tempo del momento), **T** per azzerare il cronometro, **F** per lo
  schermo intero. La barra gialla in basso è il tempo: diventa rossa quando si sfora.
  **Dentro c'è anche il prototipo**: sulla slide della demo il pulsante **▶ Avvia il prototipo** (o il tasto **D**, da
  qualunque slide) apre l'app a tutto schermo, con la scena e il caso della demo; **Esc** torna alle slide e la demo resta
  dov'era. Chi risponde si sceglie in alto, come nell'app scaricata: simulazione, Ollama sul computer o Claude con una chiave.
- **⬇ Solo il prototipo (.html)**: l'app del Capitolo 8, per chi preferisce tenerla in una finestra a parte.
- **⬇ Copione (.md)**: tutto il pitch in Markdown, da stampare. Gli stessi pulsanti sono anche in **Esporta**.

**Maia** accompagna anche il pitch: ha una scheda per ogni campo, un percorso guidato (prima segnala se il pitch è troppo
lungo, poi la preparazione e i momenti in ordine) e la voce «Pitch» nel glossario. Le regole non cambiano: aiuta a
scegliere e a tagliare, ma non scrive il pitch al posto del gruppo.

L'esempio **Orientamento** contiene un pitch completo di 5 minuti, da mostrare in aula.
Dove modificare le linee guida: [public/js/pitch-core.js](public/js/pitch-core.js) (`PITCH_BEATS`, `PITCH_FIELDS`, tempi,
copione, slide); la pagina è in [public/js/pitch.js](public/js/pitch.js).

## Riusare gli agenti di altre Task Force

Mentre lavorano, i gruppi possono riusare gli agenti degli altri:

- dal **Registro**: pulsante «♻ Usa nel nostro capitolo» su ogni riga;
- dal **Capitolo 5 · Agenti**: «♻ Riusa un agente di un'altra Task Force».

Il riuso è una **copia con provenienza**, non un collegamento: il gruppo la adatta al proprio scenario, e le modifiche successive
del gruppo d'origine non la cambiano. La copia parte senza versioni congelate e chiede «Cosa avete adattato rispetto all'originale»:
finché il campo è vuoto il capitolo non arriva al 100%. Il gruppo d'origine vede in tempo reale «★ Riusato da N Task Force»
(utile anche per assegnare il badge *Mentore*). Origine, adattamento e «riusato da» compaiono nell'export e nel registro del libro.

## Gli esempi da mostrare in aula

`npm run seed` crea (o rigenera) tre Task Force di esempio e non tocca le altre:

| Esempio | Stato | Cosa mostra |
| --- | --- | --- |
| **Esempio · Orientamento**, «Lo sportello che fa domande» (Formazione e scuola) | **Completo**: tutte le tappe al 100% | Sportello informazioni e orientamento di un centro di formazione. **Archivio simulato** di 8 documenti (elenco dei corsi, cinque schede, calendario, regolamento delle borse riservato alla segreteria): nel prototipo si vede quale scheda legge ogni agente, e che per il corso di saldatura l'AI non inventa la data. Workflow *combinazione* (router + produttore e critico) con due passi umani (*approva*, *decide*); un agente socratico (l'Orientatore); un agente **riusato** dallo Smistatore dell'Onboarding, con cosa è stato adattato; prompt con 1–3 versioni legate ai test; 12 test (9 passati, 2 parziali, 1 fallito, tutti poi corretti); fascia AI Act discussa al confine con l'alto rischio; persona «toccata ma non utente» nata da una bozza AI riscritta |
| **Esempio · Segnalazioni**, «Il quartiere che segnala» (Amministrazione e servizi) | **Completo dalla A alla Z**: tutte le tappe e il pitch al 100% | **Il più chiaro da mostrare**: le segnalazioni dei cittadini al Comune (buche, lampioni, rifiuti, verde), un caso che tutti conoscono. **Cinque agenti** con un solo ruolo ciascuno: Smistatore (router), Completatore **socratico** (chiede il luogo invece di indovinarlo), Cercaduplicati, Redattore (produttore) e Revisore (critico, **copiato e adattato** dal Critico dell'Orientamento). **Workflow «Segnalazioni dei cittadini»**: router all'ingresso (pericolo / manca il luogo / completa), produttore e critico con **freccia di ritorno**, due persone nel ciclo (il reperibile *decide* sui pericoli, l'operatore URP *approva* ogni risposta). **Workflow «Report del lunedì»**: pipeline con un agente preso **dal catalogo** dell'Onboarding. Ogni prompt ha le sue versioni, legate al test che le ha fatte nascere; 12 test (8 passati, 3 parziali, 1 fallito: il ramo sopra la fermata classificato «non urgente»); registro vero del prototipo eseguito in simulazione; pitch di 5 minuti costruito attorno a quel fallimento |
| **Esempio · Onboarding**, «Il primo mese senza panico» (Amministrazione e servizi) | **A metà**: etica e competenze parziali | Come appaiono avvisi, lacune e la Verifica finale di un lavoro in corso |

Suggerimento per la lezione: mostrate prima **le Segnalazioni** dalla **Verifica finale** e dall'export **PDF** («ecco dove
arriverete»). Poi aprite il Capitolo 7, dove il grafo mostra tutti i pattern in un colpo solo, e provate il prototipo nel Capitolo 8 con i casi pronti.
Infine il pitch, con le slide e la demo dentro. L'Onboarding serve per far vedere cosa segnala l'app quando manca qualcosa.

Su Railway, con `SEED_ESEMPIO=1` gli esempi vengono creati al primo avvio, solo se il database è vuoto. **Su un'istanza già
in uso** il docente li aggiunge da **Esporta → Dati del corso → ＋ Aggiungi le Task Force d'esempio**. Vengono aggiunti solo quelli
che mancano (stesso id o stesso nome), quelli presenti restano come sono e le altre Task Force non vengono toccate.

## Struttura

```
server/
  index.js     avvio, porta, indirizzi di rete, avviso se manca il Volume su Railway
  app.js       API Express, autenticazione con codici, SSE, export
  db.js        schema SQLite e merge patch transazionale
  export.js    parte e libro in Markdown (funzioni pure)
  latex.js     parte e libro in LaTeX: progetto per Overleaf
  pdf.js       compilazione del PDF con latexmk (coda e cache)
  ollama-integrato.js  Ollama dentro l'app (MODELLO_INTEGRATO): avvio, download, stato in /salute
  zip.js       archivio zip minimo per il progetto Overleaf
  ai.js        bozza con AI (endpoint compatibile OpenAI)
  socratico.js guida socratica: regole, intenti, contesto, filtri, streaming dal modello
  backup.js       dati del corso: copia completa e ripristino (solo docente)
  prototipo.js    «▶ Prova il prototipo»: il server risponde come l'agente scelto, con il suo prompt
  claude.js    Claude come modello della guida (SDK ufficiale @anthropic-ai/sdk)
  modello.js   il modello AI scelto dal docente (fornitore, chiave, modello) sopra le variabili d'ambiente
public/
  index.html, css/style.css
  js/model.js     modello dati, etichette, completamento, verifica del piano (condiviso con il server)
  js/merge.js     JSON merge patch (condiviso con il server)
  js/store.js     stato, salvataggio con debounce, unione degli aggiornamenti remoti
  js/ui.js        helper DOM e campi legati al documento
  js/sections.js  i capitoli 1–12
  js/prototipo.js generatore del prototipo (Capitolo 8): dati dell'app, file .html, programma Python
  js/proto-app.js l'app del prototipo: motore del grafo e interfaccia (nel Lab e nel file .html)
  js/pages.js     Task Force, Verifica, Lavagna, Registro, Esporta
  js/guida.js     schede dei campi, glossario del corso, percorso guidato (condiviso con il server)
  js/grafo-core.js workflow a grafo: conversione, verifica, disposizione, Mermaid (condiviso con il server)
  js/grafo.js     compositore a grafo del Capitolo 7
  js/socratico.js pannello di Maia, la guida socratica (civetta SVG, percorso, chat)
  js/app.js       router, barra in alto, menu, login, eventi
scripts/seed.js   Task Force di esempio (scripts/esempi/ per l'esempio completo)
scripts/check-latex.js  verifica di LaTeX nel build Docker
Dockerfile, railway.json  deploy su Railway
ollama/           servizio Ollama per Railway (Dockerfile, avvio.sh, railway.json)
test/             node:test (merge patch, export Markdown e LaTeX/PDF, API, bozza AI, riuso, guida socratica)
```

### API

| Metodo | Percorso | Note |
| --- | --- | --- |
| `POST` | `/api/login` | `{codice}` → `{ruolo}` |
| `GET` | `/api/events` | SSE: `group`, `group-deleted`, `board` (codice in `?codice=`) |
| `GET/POST` | `/api/groups` | elenco / nuova Task Force `{name, settore, membri}` |
| `GET/PATCH` | `/api/groups/:id` | PATCH = JSON merge patch su `{name, data}` |
| `DELETE` | `/api/groups/:id` | docente |
| `GET` | `/api/board` · `PUT /api/board/:id` | lavagna; PUT solo docente |
| `GET` | `/api/agents` | registro di tutti gli agenti |
| `GET` | `/api/export/:id.{md,tex,zip,pdf}` · `/api/export/book.{md,tex,zip,pdf}` | `?download` per l'allegato; libro solo docente |
| `POST` | `/api/ai/draft` | `{groupId, kind: persona \| story, personaId?}` |
| `POST` | `/api/socratico` | `{groupId, section, intent: guida \| parere \| domanda \| libero, field: {path, label}, messages}` → testo in streaming |

Il codice si passa nell'header `X-Codice-Corso` (o `X-Codice-Docente`) oppure nella query `?codice=` / `?docente=`.

## Test

```bash
npm test
```
