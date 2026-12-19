// Persistent state in localStorage (this browser only), with export/import.
import { Staircase } from '../../js/core/staircase.js';

const KEY = 'pianono.v1';
const PIECE_PREFIX = 'pianono.piece.';

const DEFAULTS = () => ({
  version: 1,
  settings: {
    synth: true, synthVol: 0.6, clickVol: 0.6, latencyMs: 0,
    tolTech: 10, tolPiece: 14, tolSight: 18, // timing tolerance: residual SD as % of the note spacing
    kbd: true, pedalStart: true, midiIn: 'all', subdivision: 2,
  },
  items: {},     // id -> staircase state + meta
  attempts: [],  // compact log
  sessions: [],  // finished guided sessions
  sight: null,   // sight-reading level staircase
  pieces: [],    // [{id, title, bars, bpm, ts, addedAt, lastPracticed, barScore: {barIdx: ewma}}]
  day: {},       // 'YYYY-MM-DD' -> seconds practised
});

let data = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS();
    const d = JSON.parse(raw);
    const def = DEFAULTS();
    return { ...def, ...d, settings: { ...def.settings, ...(d.settings || {}) } };
  } catch (e) {
    return DEFAULTS();
  }
}

export function db() { return data; }

let saveTimer = null;
export function save(now = false) {
  const write = () => {
    try {
      if (data.attempts.length > 6000) data.attempts = data.attempts.slice(-6000);
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) { console.warn('save failed', e); }
  };
  clearTimeout(saveTimer);
  if (now) write(); else saveTimer = setTimeout(write, 200);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addPractice(seconds) {
  const k = today();
  data.day[k] = (data.day[k] || 0) + seconds;
  save();
}

export function logAttempt(a) {
  data.attempts.push({ at: Date.now(), ...a });
  save();
}

export function getPieceNotes(id) {
  try { return JSON.parse(localStorage.getItem(PIECE_PREFIX + id) || 'null'); } catch (e) { return null; }
}
export function putPieceNotes(id, obj) {
  try { localStorage.setItem(PIECE_PREFIX + id, JSON.stringify(obj)); return true; } catch (e) { return false; }
}
export function deletePiece(id) {
  data.pieces = data.pieces.filter((p) => p.id !== id);
  for (const k of Object.keys(data.items)) if (k.startsWith(`piece:${id}:`)) delete data.items[k];
  try { localStorage.removeItem(PIECE_PREFIX + id); } catch (e) { /* ignore */ }
  save();
}

// How much practice a state holds (attempts, sessions, pieces); it only grows on one device.
export function practiceCount(d) {
  return ((d && d.attempts) || []).length + ((d && d.sessions) || []).length + ((d && d.pieces) || []).length;
}

export function exportAll() {
  const pieces = {};
  for (const p of data.pieces) pieces[p.id] = getPieceNotes(p.id);
  return JSON.stringify({ app: 'pianono', exported: new Date().toISOString(), data, pieces });
}

export function importAll(text) {
  const obj = JSON.parse(text);
  if (obj.app !== 'pianono' || !obj.data) throw new Error('Not a Pianono export file');
  data = { ...DEFAULTS(), ...obj.data };
  for (const [id, notes] of Object.entries(obj.pieces || {})) putPieceNotes(id, notes);
  save(true);
}

export function resetAll() {
  for (const p of data.pieces) { try { localStorage.removeItem(PIECE_PREFIX + p.id); } catch (e) { /* */ } }
  data = DEFAULTS();
  save(true);
}

// ------------------------------------------------------------ staircases
// The drawing app's weighted up-down staircase (Kaernbach 1991, js/core/staircase.js), run on a
// level axis that each exercise maps onto its own bounds:
//   tempo-like items (notes/s, % of piece tempo): a log ladder, one level = 5% faster, from min to max;
//   discrete items (sight-reading level, most drop-ins): one level = one step, shown as the floor.
// Every attempt moves the track: a clean one up by `step`, a miss down by step·p/(1−p), so it
// settles where you play cleanly a fraction p of the time (TARGET). Early on it moves in bigger
// steps (COARSE) until it finds your range.
// The item record keeps its old shape (v, min, max, n, passes, last, rev) so the rest of the app,
// the teacher and the analysis read it as before; the staircase itself lives in `k`.

export const TARGET = 0.75;          // 3 clean for each miss; the drawing app uses 0.8
const LOG_Q = 0.05;                  // tempo ladder: 5% per level (same as the −/+ buttons)
const TEMPO = { step: 0.6, coarse: [2, 1.5] };   // ≈3% up per clean take, ≈9% down per miss once settled
const STEPS = { step: 0.34, coarse: [3, 1.5] };  // discrete: about three clean takes per level once settled

const ladder = (s) => s.discrete
  ? { toLevel: (v) => v - s.min, toValue: (L) => Math.min(s.max, s.min + Math.floor(L + 1e-9)), max: s.max - s.min }
  : { toLevel: (v) => Math.log(Math.max(s.min, v) / s.min) / Math.log(1 + LOG_Q),
      toValue: (L) => Math.round(Math.min(s.max, s.min * (1 + LOG_Q) ** L) * 10) / 10,
      max: Math.log(s.max / s.min) / Math.log(1 + LOG_Q) };

function staircaseOf(s) {
  const L = ladder(s);
  if (!s.k) {
    // New item, or one saved by the old 2-down/1-up rule: start the track at its current value and
    // carry its reversals over, so an existing threshold isn't lost.
    const base = s.discrete ? STEPS : TEMPO;
    s.k = new Staircase({ target: TARGET, step: base.step, coarse: base.coarse, min: 0, max: L.max,
      level: L.toLevel(s.v), reversals: (s.rev || []).map(L.toLevel), lastDir: s.dir || 0 }).toJSON();
    delete s.streak; delete s.step; delete s.dir;
  }
  const k = new Staircase(s.k);
  // The −/+ buttons and the placement test set v directly; follow them.
  if (L.toValue(k.level) !== s.v) k.level = Math.max(0, Math.min(L.max, L.toLevel(s.v)));
  return { k, L };
}

export function stair(id, init) {
  if (!data.items[id]) data.items[id] = { v: init.v, min: init.min, max: init.max, discrete: !!init.discrete,
    n: 0, passes: 0, last: 0, rev: [] };
  const s = data.items[id];
  if (!s.k) staircaseOf(s);
  return s;
}

export function stairUpdate(s, pass) {
  const { k, L } = staircaseOf(s);
  s.n++;
  s.last = Date.now();
  if (pass) s.passes++;
  const before = s.v;
  k.update(pass);
  s.k = k.toJSON();
  if (s.k.trials.length > 300) s.k.trials = s.k.trials.slice(-300);
  s.v = L.toValue(k.level);
  s.rev = k.reversals.slice(-20).map((x) => (s.discrete ? s.min + x : L.toValue(x)));
  save();
  return { move: Math.sign(s.v - before), before, after: s.v, pass };
}

// Threshold: the staircase's mean level over its last (up to) six reversals, as a value
// (for tempo items that is the geometric mean of the reversal tempos). Null until two reversals.
export function threshold(s) {
  if (!s) return null;
  if (!s.k) return legacyThreshold(s);
  const r = s.k.reversals.slice(-6);
  if (r.length < 2) return null;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  if (s.discrete) return s.min + mean;
  return s.min * (1 + LOG_Q) ** mean;
}

function legacyThreshold(s) {
  const r = (s.rev || []).slice(-6);
  if (r.length < 2) return null;
  if (s.discrete) return r.reduce((a, b) => a + b, 0) / r.length;
  return Math.exp(r.reduce((a, b) => a + Math.log(b), 0) / r.length);
}
