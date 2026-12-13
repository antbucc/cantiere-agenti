// «▶ Prova il prototipo» dentro AIM-PRO Lab: le chiamate al modello degli agenti.
//
// Il browser manda solo QUALE agente deve rispondere e il messaggio (il caso e i
// risultati dei passi precedenti); il prompt di sistema lo prende il server dai dati
// salvati della Task Force, così l'endpoint non diventa un modello "a uso libero".
// Il modello è lo stesso di Maia: Claude se c'è ANTHROPIC_API_KEY, altrimenti il
// modello compatibile OpenAI su AI_BASE_URL (per esempio Ollama).

import { claudeEnabled, streamClaude } from './claude.js';
import { socraticoEnabled, socraticoModel } from './socratico.js';
import { protoData } from '../public/js/prototipo.js';
import { corpoChat, erroreServizio } from './modello.js';

export const prototipoEnabled = socraticoEnabled;
export const prototipoModel = socraticoModel;

const SCELTA = 'Scegli la strada giusta in un workflow. Rispondi solo con un numero.';
const MAX_MESSAGGIO = 20000;

/** Il prompt di sistema e la temperatura per una richiesta del prototipo. */
export function richiestaPrototipo(group, groups, { workflowId, tipo, agente, messaggio }) {
  if (typeof messaggio !== 'string' || !messaggio.trim()) throw Object.assign(new Error('Messaggio vuoto'), { status: 400 });
  if (messaggio.length > MAX_MESSAGGIO) throw Object.assign(new Error('Messaggio troppo lungo'), { status: 400 });
  if (tipo === 'scelta') return { sistema: SCELTA, messaggio, temperatura: 0 };
  const D = protoData(group, { groups, workflowId });
  const ag = D?.agenti?.[agente];
  if (!ag) throw Object.assign(new Error('Agente non trovato in questo workflow'), { status: 404 });
  return { sistema: ag.prompt, messaggio, temperatura: ag.temperatura };
}

/** Una chiamata al modello, testo intero. */
export async function chiamaModello({ sistema, messaggio, temperatura = 0.2 }, env = process.env, signal) {
  const messages = [{ role: 'system', content: sistema }, { role: 'user', content: messaggio }];
  if (claudeEnabled(env)) {
    let testo = '';
    for await (const pezzo of streamClaude(messages, env, signal)) testo += pezzo;
    return testo.trim();
  }
  const headers = { 'Content-Type': 'application/json' };
  if (env.AI_API_KEY) headers.Authorization = `Bearer ${env.AI_API_KEY}`;
  const res = await fetch(env.AI_BASE_URL.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers,
    signal: signal || AbortSignal.timeout(Number(env.AI_TIMEOUT_MS) || 300_000),
    body: JSON.stringify(corpoChat(env, { model: socraticoModel(env), messages, temperature: Number(temperatura) || 0, maxTokens: 1500 })),
  });
  if (!res.ok) throw new Error(erroreServizio(res.status, env));
  const body = await res.json();
  return String(body.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}
