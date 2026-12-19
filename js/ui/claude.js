// Calls the Claude API straight from the browser with the user's own key.
// The key lives in this device's localStorage under its own name, so it is never
// part of the progress export, and nothing else in Freehands reads it.
import { buildRequest, parseCritique, MODELS } from '../core/critique.js';
import { buildTeacherRequest, parseTeacher, buildReviewRequest, parseReview } from '../core/teacher.js';

const KEY = 'freehands.claudeKey', MODEL = 'freehands.claudeModel', WS = 'freehands.claudeWorkspace';
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage off */ } };

export const claudeSettings = {
  get key() { return get(KEY); }, set key(v) { set(KEY, v.trim()); },
  get model() { return get(MODEL) || MODELS[0].id; }, set model(v) { set(MODEL, v); },
  get workspace() { return get(WS); }, set workspace(v) { set(WS, v.trim()); },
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
      // keys that are not tied to one workspace must name the workspace on every request
      ...(claudeSettings.workspace ? { 'anthropic-workspace-id': claudeSettings.workspace } : {}),
    },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    let msg = j?.error?.message || `HTTP ${r.status}`;
    if (/not scoped to a workspace/i.test(msg)) msg = 'This key is not tied to a workspace. Paste your workspace ID (it starts with wrkspc_) below, or make a key inside a workspace instead.';
    else if (/workspace id/i.test(msg)) msg = 'That workspace ID was not accepted. Check it in Console → Settings → Workspaces.';
    throw new Error(r.status === 401 ? 'The API key was not accepted.' : r.status === 429 ? 'Rate limited by the API. Try again in a minute.' : msg);
  }
  const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  // Keep the last raw reply on this device, to see what went wrong if it can't be read.
  try { localStorage.setItem('freehands.lastReply', JSON.stringify({ at: new Date().toISOString(), model: body.model, stop: j.stop_reason, blocks: (j.content || []).map(c => c.type), text: text.slice(0, 6000) })); } catch { /* storage off */ }
  if (j.stop_reason === 'refusal') throw new Error('Claude declined to answer this one.');
  if (!text.trim()) throw new Error(j.stop_reason === 'max_tokens'
    ? 'The reply ran out of room before it wrote anything (the model spent its budget thinking). Try again.'
    : `The reply was empty (${j.stop_reason || 'no reason given'}). Try again.`);
  if (j.stop_reason === 'max_tokens' && !/\}\s*(```)?\s*$/.test(text)) throw new Error('The reply was cut off before it finished. Try again.');
  return text;
}

// One retry if the reply can't be read: the second answer is usually fine.
async function twice(fn) {
  try { return await fn(); }
  catch (e) { if (/unexpected form|cut off|ran out of room|empty|JSON/i.test(e.message)) return fn(); throw e; }
}

export async function critique(work) {
  return twice(async () => parseCritique(await call(buildRequest(work, claudeSettings.model))));
}

// Cheap check that the key works: a one-word reply.
export async function testKey() {
  await call({ model: claudeSettings.model, max_tokens: 5, messages: [{ role: 'user', content: 'Reply with the word ok.' }] });
}

// The teacher's next plan, and the examiner's review of the route. See core/teacher.js.
export async function askTeacher(state, opts) {
  return twice(async () => parseTeacher(await call(buildTeacherRequest(state, { ...opts, model: claudeSettings.model })), state));
}
export async function askExaminer(state, opts) {
  return twice(async () => parseReview(await call(buildReviewRequest(state, { ...opts, model: claudeSettings.model }))));
}

// Any other caller (the piano teacher) builds its own request and parses the text itself.
export async function callClaude(body) { return call(body); }
