// Il modello AI del corso, scelto dal docente dall'app (pagina Esporta → Modello AI).
//
// Le impostazioni (fornitore, chiave API, modello, indirizzo) stanno nel database
// e si sovrappongono alle variabili d'ambiente: envDelModello() restituisce lo stesso
// oggetto `env` che i moduli usano già (ANTHROPIC_API_KEY, CLAUDE_MODEL, AI_BASE_URL,
// AI_API_KEY, AI_MODEL…), così la Guida socratica, le «Bozze con AI» e il prototipo
// usano il modello scelto senza sapere da dove viene.
//
// La chiave non torna mai al browser: chiaveMascherata() ne mostra solo l'inizio e la fine.
// Non entra nella copia dei dati del corso (backup.js copia solo Task Force e lavagna).

/**
 * I fornitori. Anthropic usa l'SDK ufficiale per la guida e il suo endpoint compatibile
 * OpenAI per le bozze; tutti gli altri parlano l'API compatibile OpenAI (/chat/completions).
 * I modelli sono suggerimenti: il docente può scriverne un altro.
 */
export const FORNITORI = {
  anthropic: { nome: 'Anthropic · Claude', baseUrl: 'https://api.anthropic.com/v1', modello: 'claude-opus-5-5', chiave: 'sk-ant-…', console: 'https://console.anthropic.com/settings/keys' },
  openai: { nome: 'OpenAI · GPT', baseUrl: 'https://api.openai.com/v1', modello: 'gpt-5-mini', chiave: 'sk-…', console: 'https://platform.openai.com/api-keys' },
  google: { nome: 'Google · Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', modello: 'gemini-2.5-flash', chiave: 'AIza…', console: 'https://aistudio.google.com/apikey' },
  mistral: { nome: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', modello: 'mistral-small-latest', chiave: '', console: 'https://console.mistral.ai/api-keys' },
  openrouter: { nome: 'OpenRouter (molti modelli)', baseUrl: 'https://openrouter.ai/api/v1', modello: 'anthropic/claude-sonnet-4.5', chiave: 'sk-or-…', console: 'https://openrouter.ai/keys' },
  groq: { nome: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', modello: 'llama-3.3-70b-versatile', chiave: 'gsk_…', console: 'https://console.groq.com/keys' },
  compatibile: { nome: 'Altro, compatibile OpenAI (Ollama, vLLM, LM Studio…)', baseUrl: '', modello: '', chiave: '', console: '' },
};

/** Le variabili che il modello del docente sostituisce: tutte, per non mescolare due fornitori. */
const CHIAVI_MODELLO = ['ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL', 'CLAUDE_MODEL', 'AI_BASE_URL', 'AI_API_KEY', 'AI_MODEL', 'AI_PROVIDER', 'SOCRATICO_MODEL', 'SOCRATICO_PROVIDER'];

const httpUrl = (u) => { try { return ['http:', 'https:'].includes(new URL(u).protocol); } catch { return false; } };

/**
 * Controlla e pulisce le impostazioni inviate dal docente.
 * `precedente` serve a tenere la chiave salvata quando il campo arriva vuoto.
 * Lancia un errore con status 400 e un messaggio leggibile.
 */
export function pulisciImpostazioni(body, precedente = null) {
  const fail = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  const fornitore = String(body?.fornitore || '');
  const f = FORNITORI[fornitore];
  if (!f) fail('Scegliete un fornitore dall\'elenco.');
  const modello = String(body?.modello ?? '').trim() || f.modello;
  if (!modello) fail('Scrivete il nome del modello.');
  if (modello.length > 120 || /\s/.test(modello)) fail('Il nome del modello non è valido.');
  const baseUrl = (String(body?.baseUrl ?? '').trim() || f.baseUrl).replace(/\/+$/, '');
  if (!httpUrl(baseUrl)) fail('L\'indirizzo del servizio deve iniziare con http:// o https://.');
  let chiave = String(body?.chiave ?? '').trim();
  if (!chiave && precedente?.fornitore === fornitore) chiave = precedente.chiave || ''; // campo vuoto: resta quella salvata
  if (chiave.length > 400 || /\s/.test(chiave)) fail('La chiave API non è valida (niente spazi né a capo).');
  if (!chiave && fornitore !== 'compatibile') fail(`Serve la chiave API di ${f.nome}.`);
  return { fornitore, modello, baseUrl, chiave };
}

/** L'ambiente per i moduli del modello: quello del server, con sopra le scelte del docente. */
export function envDelModello(env, imp) {
  if (!imp?.fornitore || !FORNITORI[imp.fornitore]) return env;
  const out = { ...env };
  for (const k of CHIAVI_MODELLO) delete out[k];
  out.AI_BASE_URL = imp.baseUrl;
  out.AI_MODEL = imp.modello;
  out.AI_PROVIDER = imp.fornitore;
  if (imp.chiave) out.AI_API_KEY = imp.chiave;
  if (imp.fornitore === 'anthropic') {
    out.ANTHROPIC_API_KEY = imp.chiave;
    out.CLAUDE_MODEL = imp.modello;
    if (imp.baseUrl !== FORNITORI.anthropic.baseUrl) out.ANTHROPIC_BASE_URL = imp.baseUrl.replace(/\/v1$/, '');
  } else {
    out.SOCRATICO_PROVIDER = 'openai'; // la guida usa l'endpoint compatibile OpenAI
  }
  return out;
}

/** «sk-ant-…a1b2»: abbastanza per riconoscerla, non per usarla. */
export function chiaveMascherata(k) {
  if (!k) return '';
  return k.length <= 10 ? '••••' : `${k.slice(0, Math.min(7, k.length - 8))}…${k.slice(-4)}`;
}

/** Che cosa usa il corso adesso, per la pagina del docente (senza la chiave). */
export function statoModello(env, imp) {
  if (imp?.fornitore) {
    return { origine: 'docente', fornitore: imp.fornitore, nome: FORNITORI[imp.fornitore]?.nome || imp.fornitore, modello: imp.modello, baseUrl: imp.baseUrl, chiave: chiaveMascherata(imp.chiave) };
  }
  if (env.ANTHROPIC_API_KEY && env.SOCRATICO_PROVIDER !== 'openai') {
    return { origine: 'server', fornitore: 'anthropic', nome: FORNITORI.anthropic.nome, modello: env.CLAUDE_MODEL || FORNITORI.anthropic.modello, baseUrl: env.ANTHROPIC_BASE_URL || FORNITORI.anthropic.baseUrl, chiave: chiaveMascherata(env.ANTHROPIC_API_KEY) };
  }
  if (env.AI_BASE_URL && (env.SOCRATICO_MODEL || env.AI_MODEL)) {
    return { origine: 'server', fornitore: 'compatibile', nome: 'Endpoint compatibile OpenAI', modello: env.SOCRATICO_MODEL || env.AI_MODEL, baseUrl: env.AI_BASE_URL, chiave: chiaveMascherata(env.AI_API_KEY) };
  }
  return { origine: 'nessuno' };
}

/**
 * Il corpo di una richiesta /chat/completions. I modelli di ragionamento di OpenAI
 * (gpt-5, o1, o3, o4…) vogliono max_completion_tokens e solo la temperatura predefinita.
 */
export function corpoChat(env, { model, messages, temperature, maxTokens, ...resto }) {
  const body = { model, messages, ...resto };
  const ragiona = env.AI_PROVIDER === 'openai' && /^(gpt-5|o\d)/i.test(String(model));
  if (temperature !== undefined && !ragiona) body.temperature = temperature;
  if (ragiona) body.reasoning_effort = 'low';
  if (maxTokens) body[env.AI_PROVIDER === 'openai' ? 'max_completion_tokens' : 'max_tokens'] = ragiona ? Math.max(maxTokens, 4000) : maxTokens;
  return body;
}

/** Un errore HTTP del servizio, in parole che il docente può usare. */
export function erroreServizio(status, env) {
  const chi = FORNITORI[env.AI_PROVIDER]?.nome || 'il servizio del modello';
  if (status === 401) return `${chi}: la chiave API non è valida`;
  if (status === 403) return `${chi}: la chiave non ha accesso a questo modello`;
  if (status === 404) return `${chi}: il modello «${env.AI_MODEL}» non esiste o non è disponibile`;
  if (status === 429) return `${chi}: troppe richieste o credito esaurito, riprovate tra poco`;
  return `${chi} ha risposto ${status}`;
}

/**
 * Il modello proprio di uno studente, dagli header della richiesta (X-Modello-Fornitore,
 * X-Modello-Chiave, X-Modello-Nome). Solo i fornitori dell'elenco, con il loro indirizzo:
 * niente «compatibile», così nessuno può far chiamare al server un indirizzo qualsiasi.
 * Restituisce null se non c'è; lancia un errore (status 400) se c'è ma non è valido.
 */
export function modelloDaHeader(get) {
  const fornitore = String(get('X-Modello-Fornitore') || '').trim();
  if (!fornitore) return null;
  if (fornitore === 'compatibile') throw Object.assign(new Error('Con la vostra chiave si può scegliere solo un fornitore dell\'elenco.'), { status: 400 });
  return pulisciImpostazioni({ fornitore, chiave: get('X-Modello-Chiave') || '', modello: get('X-Modello-Nome') || '', baseUrl: '' });
}
