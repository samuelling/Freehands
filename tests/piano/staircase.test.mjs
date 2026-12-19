// Piano staircases on the shared Kaernbach engine: simulated players, migration from the
// old 2-down/1-up records, and the −/+ buttons.  Run: node tests/piano/staircase.test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };

const store = await import('../../piano/js/store.js');
const { Staircase } = await import('../../js/core/staircase.js');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) fails++; };

// Seeded random, so the test gives the same result every run.
let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

// A player who plays cleanly with probability p(x) = 1 / (1 + exp((x - x75) / w + ln 3)),
// i.e. 75% clean at x75, getting worse with x.
const p = (x, x75, w) => 1 / (1 + Math.exp((x - x75) / w + Math.log(1 / 3)));

// 1. Tempo item (notes/s, log ladder). A player whose 75% point is 6 notes/s.
{
  const s = store.stair('test:tempo', { v: 2, min: 0.8, max: 16 });
  for (let i = 0; i < 400; i++) store.stairUpdate(s, rand() < p(Math.log(s.v), Math.log(6), 0.08));
  const th = store.threshold(s);
  ok(th > 5.2 && th < 6.9, `tempo threshold ${th.toFixed(2)} n/s for a player at 6.0`);
  ok(s.v >= 0.8 && s.v <= 16, `tempo stays in bounds (${s.v})`);
  ok(s.rev.length >= 4 && s.rev.every((x) => x >= 0.8 && x <= 16), 'reversals kept in notes/s for the rest of the app');
}

// 2. How fast a new tempo item finds its range: from 2 n/s to a player at 6.
{
  const s = store.stair('test:climb', { v: 2, min: 0.8, max: 16 });
  let n = 0;
  while (s.v < 5 && n < 100) { store.stairUpdate(s, true); n++; }
  ok(n <= 20, `climbs from 2 to 5 n/s in ${n} clean takes (old rule: about 26)`);
  const before = s.v; store.stairUpdate(s, false);
  ok(s.v < before && s.v / before > 0.7, `one miss early on: ${before} → ${s.v} n/s`);
}

// 3. Discrete item (sight-reading levels 1–12): always a whole level, converges near the player.
{
  const s = store.stair('test:sight', { v: 1, min: 1, max: 12, discrete: true });
  for (let i = 0; i < 300; i++) store.stairUpdate(s, rand() < p(s.v, 7, 0.6));
  const th = store.threshold(s);
  ok(Number.isInteger(s.v) && s.v >= 1 && s.v <= 12, `level is a whole number (${s.v})`);
  ok(th > 6 && th < 8.2, `sight threshold ${th.toFixed(2)} for a player at level 7`);
}

// 4. A record saved under the old rule keeps its threshold.
{
  store.db().items['test:old'] = { v: 4.4, min: 0.8, max: 16, discrete: false, step: 0.03, streak: 1, dir: 1,
    rev: [4.0, 4.8, 4.2, 4.6, 4.3, 4.5], n: 40, passes: 29, last: 1 };
  const before = store.threshold(store.db().items['test:old']);
  const s = store.stair('test:old', {});
  const after = store.threshold(s);
  ok(Math.abs(after - before) < 0.05, `old threshold kept: ${before.toFixed(2)} → ${after.toFixed(2)} n/s`);
  ok(s.v === 4.4 && s.n === 40 && s.passes === 29, 'old value and counts kept');
  ok(!('streak' in s) && s.k && s.k.target === store.TARGET, 'converted to the shared staircase');
  store.stairUpdate(s, true);
  ok(s.v > 4.4 && s.v < 4.7, `first clean take after conversion: 4.4 → ${s.v} n/s`);
}

// 5. The −/+ buttons (and the placement) set v directly; the staircase follows.
{
  const s = store.stair('test:manual', { v: 3, min: 0.8, max: 16 });
  s.v = 5.0;
  store.stairUpdate(s, true);
  ok(s.v > 5.0 && s.v < 5.6, `after setting 5.0 by hand, a clean take gives ${s.v}`);
}

// 6. A drop-in with its own discrete bounds.
{
  const s = store.stair('drop:test', { v: 3, min: 2, max: 6, discrete: true });
  for (let i = 0; i < 30; i++) store.stairUpdate(s, true);
  ok(s.v === 6, `capped at its own max (${s.v})`);
  for (let i = 0; i < 30; i++) store.stairUpdate(s, false);
  ok(s.v === 2, `floored at its own min (${s.v})`);
}

// 7. The drawing app's staircase is unchanged by default.
{
  const k = new Staircase({ level: 3 });
  ok(k.curStep === 1 && !('coarse' in k.toJSON()), 'drawing staircase: same first step, same saved shape');
}

// 8. The saved record stays small.
{
  const s = store.db().items['test:tempo'];
  ok(s.k.trials.length <= 300, `trial history trimmed (${s.k.trials.length})`);
}

console.log(fails ? `${fails} failure(s)` : 'all passed');
process.exit(fails ? 1 : 0);
