// A minimal piano drop-in drill used only by tests/piano/drops.test.mjs. Never ships.
import { measure, passes } from '../../../piano/js/analysis.js';

export default {
  built: { date: '2026-12-19', request: 'Even quarters (test)' },
  lesson: { id: 'pt-quarters', stage: 1, name: 'Even quarters (test)' },
  exercise: {
    id: 'quartest', name: 'Even quarters (test)', verb: 'Play C, D, E, F, G in even quarter notes.', ladder: 'Faster each level.',
    stair: { v: 1, min: 1, max: 12, discrete: true, unit: 'level' }, mastery: 8,
    generate(level) {
      const ps = [60, 62, 64, 65, 67];
      return { events: ps.map((p, i) => ({ beat: i, p, hand: 'R' })), bpm: 60 + level * 10, bar: 4, lengthBeats: 5, hint: 'Even and steady.' };
    },
    score(played, spec) {
      const m = measure(spec.expected, played, { kind: 'scale' });
      return { pass: passes(m, 12), err: m.sdPct, metrics: [{ label: 'notes', value: `${m.hit}/${m.n}`, ok: m.hit === m.n }], diag: '' };
    },
    ideal(spec) { return spec.expected.map(e => ({ p: e.p, vel: 70, t: e.t + 3, off: e.t + 200 })); },
    careless(spec) { return spec.expected.map((e, i) => ({ p: i === 2 ? e.p + 1 : e.p, vel: 40 + 50 * (i % 2), t: e.t + (i % 2 ? 140 : -90), off: e.t + 200 })); },
  },
  why: { trains: 'Even quarters.', why: 'Test.', scored: 'Notes and timing.', later: 'Test only.' },
};
