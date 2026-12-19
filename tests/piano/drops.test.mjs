// Checks every piano drop-in drill in piano/js/drops/index.js (and, with --fixture, a test one):
// fields, generation at every level, ideal passes and careless fails, why panel, Path merge.
// Run: node tests/piano/drops.test.mjs [--fixture]
import { DROPS } from '../../piano/js/drops/index.js';
if (process.argv.includes('--fixture')) DROPS.push((await import('./fixtures/sample-drop.js')).default);
const { PIANO_PATH } = await import('../../piano/js/curriculum.js');

let fails = 0;
const fail = (d, m) => { fails++; console.log(`FAIL ${d}: ${m}`); };
const CORE_KINDS = new Set(['rhythm', 'tech', 'piece', 'sight']);
const ids = new Set();
for (const d of DROPS) {
  const L = d.lesson || {}, ex = d.exercise || {}, name = ex.id || '(no id)';
  if (!/^[a-z0-9-]+$/.test(L.id || '')) fail(name, 'lesson.id must be lowercase letters, digits and dashes');
  if (!/^[a-z0-9]+$/.test(ex.id || '')) fail(name, 'exercise.id must be lowercase letters and digits');
  if (CORE_KINDS.has(ex.id)) fail(name, 'exercise.id clashes with a core kind');
  if (ids.has(ex.id) || ids.has(L.id)) fail(name, 'duplicate id'); ids.add(ex.id); ids.add(L.id);
  if (![1, 2, 3, 4, 5].includes(L.stage)) fail(name, 'lesson.stage must be 1–5');
  if (!PIANO_PATH.find(s => s.id === L.stage)?.skills.some(x => x.startsWith(ex.name))) fail(name, 'not merged into its Path stage');
  for (const k of ['name', 'verb', 'ladder']) if (!ex[k]) fail(name, `exercise.${k} missing`);
  if (!d.why?.trains) fail(name, 'why panel missing');
  for (const f of ['generate', 'score', 'ideal', 'careless']) if (typeof ex[f] !== 'function') fail(name, `exercise.${f} missing`);
  if (fails) continue;
  const st = { v: 1, min: 1, max: 12, discrete: true, ...(ex.stair || {}) };
  const levels = st.discrete ? Array.from({ length: st.max - st.min + 1 }, (_, i) => st.min + i) : Array.from({ length: 9 }, (_, i) => st.min * Math.pow(st.max / st.min, i / 8));
  for (const lv of levels) {
    let ok = 0, bad = 0; const N = 10;
    for (let k = 0; k < N; k++) {
      const sp = ex.generate(lv, { sub: 2 });
      if (!Array.isArray(sp.events) || !sp.events.length || !(sp.bpm > 0)) { fail(name, `generate(${lv}) needs events and bpm`); break; }
      if (sp.events.some(e => !Number.isFinite(e.beat) || !(e.p >= 21 && e.p <= 108))) { fail(name, `generate(${lv}) has an event without a beat or a piano pitch`); break; }
      const ms = 60000 / sp.bpm, expected = sp.events.map(e => ({ ...e, t: 1000 + e.beat * ms }));
      const spec = { ...sp, expected };
      const a = ex.score(ex.ideal(spec), spec), b = ex.score(ex.careless(spec), spec);
      for (const r of [a, b]) if (typeof r.pass !== 'boolean' || !Array.isArray(r.metrics)) { fail(name, 'score must return {pass, metrics}'); break; }
      ok += a.pass; bad += b.pass;
    }
    if (ok < N * 0.9) fail(name, `ideal passed ${ok}/${N} at level ${lv.toFixed?.(2) ?? lv}`);
    if (bad > N * 0.1) fail(name, `careless passed ${bad}/${N} at level ${lv.toFixed?.(2) ?? lv}`);
  }
  console.log(`${fails ? '…' : 'ok'} ${name}`);
}
console.log(`${DROPS.length} drill(s), ${fails} failure(s)`);
process.exit(fails ? 1 : 0);
