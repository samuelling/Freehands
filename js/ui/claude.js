// Calls the Claude API straight from the browser with the user's own key.
// The key lives in this device's localStorage under its own name, so it is never
// part of the progress export, and nothing else in Freehands reads it.
import { buildRequest, parseCritique, MODELS } from '../core/critique.js';

const KEY = 'freehands.claudeKey', MODEL = 'freehands.claudeModel';
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage off */ } };

export const claudeSettings = {
  get key() { return get(KEY); }, set key(v) { set(KEY, v.trim()); },
  get model() { return get(MODEL) || MODELS[0].id; }, set model(v) { set(MODEL, v); },
  get ready() { return !!get(KEY); },
};

async function call(body) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': claudeSettings.key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j?.error?.message || `HTTP ${r.status}`;
    throw new Error(r.status === 401 ? 'The API key was not accepted.' : r.status === 429 ? 'Rate limited by the API. Try again in a minute.' : msg);
  }
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
}

export async function critique(work) {
  return parseCritique(await call(buildRequest(work, claudeSettings.model)));
}

// Cheap check that the key works: a one-word reply.
export async function testKey() {
  await call({ model: claudeSettings.model, max_tokens: 5, messages: [{ role: 'user', content: 'Reply with the word ok.' }] });
}
