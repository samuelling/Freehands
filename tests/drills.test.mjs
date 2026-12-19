// Checks every drop-in drill listed in js/drills/index.js (and, with --fixture, a test one):
// its lesson fits the curriculum, it generates at every level, an ideal drawing passes and a
// careless one fails, its demo is well formed, and the core modules still load with it merged.
// Run: node tests/drills.test.mjs [--fixture]
import { DRILLS } from '../js/drills/index.js';

if (process.argv.includes('--fixture')) DRILLS.push((await import('./fixtures/sample-drill.js')).default);
const { EXERCISES } = await import('../js/core/exercises.js');
const { CURRICULUM, PATH } = await import('../js/core/curriculum.js');
const { DEMOS } = await import('../js/core/demos.js');
const { WHY } = await import('../js/core/why.js');
const P = await import('../js/core/progress.js');
const T = await import('../js/core/teacher.js');

let fails = 0;
const fail = (d, msg) => { fails++; console.log(`FAIL ${d}: ${msg}`); };
const CORE = new Set(['lines', 'ellipses', 'curves', 'weight', 'hatching', 'angles', 'proportion', 'shapecopy', 'perspective', 'crosshatch', 'notan']);
const ACTS = new Set(['guides', 'cap', 'hover', 'stroke', 'overlay', 'verdict', 'wait', 'clear']);
const ids = new Set();

for (const d of DRILLS) {
  const L = d.lesson || {}, ex = d.exercise || {}, name = L.id || '(no id)';
  if (!/^[a-z0-9-]+$/.test(L.id || '')) fail(name, 'lesson.id must be lowercase letters, digits and dashes');
  if (ids.has(L.id) || ids.has(ex.id)) fail(name, 'duplicate id'); ids.add(L.id); ids.add(ex.id);
  if (CORE.has(ex.id)) fail(name, `exercise id ${ex.id} clashes with a core exercise`);
  const track = CURRICULUM.tracks.find(t => t.id === L.track);
  if (!track) { fail(name, `unknown track ${L.track}`); continue; }
  const merged = track.lessons.find(l => l.id === L.id);
  if (!merged?.trial) fail(name, 'not merged into its track as a trial');
  if (!PATH.find(s => s.id === L.stage)?.lessons.includes(L.id)) fail(name, `not on Path stage ${L.stage}`);
  if (![1, 2, 3].includes(L.tier)) fail(name, 'tier must be 1, 2 or 3');
  for (const r of L.requires || []) if (!CURRICULUM.tracks.some(t => t.lessons.some(l => l.id === r))) fail(name, `requires unknown lesson ${r}`);
  if (EXERCISES[ex.id] !== ex) fail(name, 'exercise not merged');
  for (const k of ['name', 'verb', 'ladder']) if (!ex[k]) fail(name, `exercise.${k} missing`);
  if (!(ex.masteryLevel > 0 && ex.masteryLevel <= 12)) fail(name, 'masteryLevel must be in (0, 12]');
  if (typeof ex.ideal !== 'function' || typeof ex.careless !== 'function') { fail(name, 'exercise.ideal and exercise.careless are needed for testing'); continue; }
  if (!WHY[L.id]?.trains) fail(name, 'why panel missing');
  if (typeof DEMOS[ex.id] !== 'function') fail(name, 'demo missing');
  else {
    const acts = DEMOS[ex.id](640, 400);
    if (!Array.isArray(acts) || !acts.length) fail(name, 'demo returned no acts');
    else if (acts.some(a => !ACTS.has(a.t))) fail(name, 'demo has an unknown act');
    else if (!acts.some(a => a.t === 'verdict' && a.ok) || !acts.some(a => a.t === 'verdict' && !a.ok)) fail(name, 'demo should show a ✓ and a ✗');
  }
  for (const [W, H] of [[1000, 700], [700, 900]]) for (let lv = 0; lv <= 12; lv += 1) {
    let pass = 0, carelessPass = 0, N = 12;
    for (let k = 0; k < N; k++) {
      let spec;
      try { spec = ex.generate(lv, W, H, { hand: 'right' }); } catch (e) { fail(name, `generate(${lv}) threw ${e.message}`); break; }
      if (!Array.isArray(spec.guides) || !(spec.maxDur ?? spec.timeLimit)) { fail(name, `generate(${lv}) needs guides and a time limit`); break; }
      const ok = ex.score(ex.ideal(spec), spec), bad = ex.score(ex.careless(spec), spec);
      for (const r of [ok, bad]) if (typeof r.pass !== 'boolean' || !Array.isArray(r.metrics) || !Number.isFinite(r.err)) { fail(name, 'score must return {pass, err, metrics}'); break; }
      pass += ok.pass; carelessPass += bad.pass;
    }
    if (pass < N * 0.9) fail(name, `ideal passed only ${pass}/${N} at level ${lv} (${W}×${H})`);
    if (carelessPass > N * 0.1) fail(name, `careless passed ${carelessPass}/${N} at level ${lv} (${W}×${H})`);
  }
  // Trial rules: scored, assignable by the teacher, not counted until approved.
  const s = P.freshState(); s.settings.unlockAll = false;
  const lesson = track.lessons.find(l => l.id === L.id);
  if (P.lessonStatus(s, track.id, lesson) !== 'trial') fail(name, 'should show as trial before approval');
  s.exercises[ex.id] = { stair: null, log: [1, 2, 3].map(i => ({ sid: 's' + i, date: '2026-12-1' + i, threshold: 12, n: 8, pc: 1 })) };
  if (P.isMastered(s, lesson)) fail(name, 'counted as passed before approval');
  s.trials.approved[L.id] = '2026-12-20';
  if (!P.isMastered(s, lesson)) fail(name, 'not counted after approval');
  if ((L.requires || []).length === 0 && !T.usableLessons(P.freshState()).some(l => l.id === L.id)) fail(name, 'teacher cannot assign it');
  console.log(`${fails ? '…' : 'ok'} ${name}`);
}
console.log(`${DRILLS.length} drill(s), ${fails} failure(s)`);
process.exit(fails ? 1 : 0);
