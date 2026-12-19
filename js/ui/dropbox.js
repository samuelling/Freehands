// Dropbox sync for one person: an app-folder Dropbox app, connected with PKCE, so there is
// no secret in the page. The refresh token lives in this device's localStorage under its own
// name (never in the progress export). The app can see only its own folder, /Apps/<app name>.
//
// Files in that folder:
//   freehands-state.json  the whole progress state (also a backup)
//   teacher.json          the teacher's notebook, build requests, recent plans and reviews
//   builds.json           written by the nightly build: drills built or declined, and why
//   photos/<id>.jpg       photos of the subjects you drew from life

// Sam's own Dropbox app ("Freehands Ling", app folder). An app key is public; PKCE needs no secret.
const DEFAULT_APP = '82sz6jbblb3mv9y';
const K = { app: 'freehands.dbxApp', tok: 'freehands.dbxToken', pkce: 'freehands.dbxPkce', last: 'freehands.dbxLast' };
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage off */ } };
const tok = () => { try { return JSON.parse(get(K.tok) || 'null'); } catch { return null; } };

export const dropbox = {
  get appKey() { return get(K.app) || DEFAULT_APP; }, set appKey(v) { set(K.app, v.trim()); },
  get connected() { return !!tok()?.refresh; },
  get lastSync() { return get(K.last); },
  // Dropbox sends you back to the Sensei home page, which finishes the sign-in and returns you here.
  redirectUri: () => new URL('../../', import.meta.url).href,
};

const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function connect() {
  if (!dropbox.appKey) throw new Error('Paste the Dropbox app key first.');
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const st = b64url(crypto.getRandomValues(new Uint8Array(12)));
  set(K.pkce, JSON.stringify({ verifier, st, back: location.href.split('#')[0].split('?')[0] }));
  const q = new URLSearchParams({ client_id: dropbox.appKey, response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256',
    token_access_type: 'offline', redirect_uri: dropbox.redirectUri(), state: st });
  location.href = 'https://www.dropbox.com/oauth2/authorize?' + q;
}

async function tokenCall(params) {
  const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: dropbox.appKey, ...params }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `Dropbox said ${r.status}`);
  return j;
}

// Call on page load: finishes a connect if Dropbox just sent us back with a code.
// Returns true (connected now), false (nothing to do) or throws.
export async function finishConnect() {
  const u = new URL(location.href), code = u.searchParams.get('code'), st = u.searchParams.get('state');
  const err = u.searchParams.get('error_description') || u.searchParams.get('error');
  if (!code && !err) return false;
  history.replaceState(null, '', location.origin + location.pathname + u.hash);
  if (err) throw new Error(err);
  const p = JSON.parse(get(K.pkce) || '{}');
  set(K.pkce, '');
  if (!p.verifier || p.st !== st) throw new Error('The Dropbox sign-in did not match this device. Try Connect again.');
  const j = await tokenCall({ code, grant_type: 'authorization_code', code_verifier: p.verifier, redirect_uri: dropbox.redirectUri() });
  set(K.tok, JSON.stringify({ refresh: j.refresh_token, access: j.access_token, exp: Date.now() + (j.expires_in || 14400) * 1000 }));
  set('sensei.dbxJustConnected', '1');
  return p.back || true;
}

async function access() {
  const t = tok();
  if (!t?.refresh) throw new Error('Dropbox is not connected.');
  if (t.access && t.exp - 60e3 > Date.now()) return t.access;
  const j = await tokenCall({ grant_type: 'refresh_token', refresh_token: t.refresh });
  set(K.tok, JSON.stringify({ ...t, access: j.access_token, exp: Date.now() + (j.expires_in || 14400) * 1000 }));
  return j.access_token;
}

export async function upload(path, body) {
  const r = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + await access(), 'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': JSON.stringify({ path, mode: 'overwrite', mute: true }) },
    body: body instanceof Blob ? body : new Blob([body], { type: 'application/octet-stream' }),
  });
  if (!r.ok) throw new Error(`Dropbox upload failed (${r.status})`);
  set(K.last, new Date().toISOString());
}

// Text of a file in the app folder, or null if it is not there.
export async function download(path) {
  const r = await fetch('https://content.dropboxapi.com/2/files/download', {
    method: 'POST', headers: { Authorization: 'Bearer ' + await access(), 'Dropbox-API-Arg': JSON.stringify({ path }) },
  });
  if (r.status === 409) return null;
  if (!r.ok) throw new Error(`Dropbox download failed (${r.status})`);
  return r.text();
}

export async function disconnect() {
  try { await fetch('https://api.dropboxapi.com/2/auth/token/revoke', { method: 'POST', headers: { Authorization: 'Bearer ' + await access() } }); }
  catch { /* forget locally either way */ }
  set(K.tok, ''); set(K.last, '');
}
