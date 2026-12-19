# Drop-in piano drills

New piano drills live here, one file each, so a new drill never edits the core scoring
(`../analysis.js`) or the existing drills. The nightly build adds them; a person can too.
`../generic.js` runs any drill that follows this contract: count-in and metronome on the
audio clock, MIDI capture, a staircase, attempt logging, practice time. Each drill is a
**trial** until it is approved on the piano Path.

## Contract

```js
import { measure, passes, diagnose } from '../analysis.js';   // optional: reuse the timing measures

export default {
  built: { date: '2026-12-20', request: 'Melody over accompaniment' },
  lesson: { id: 'pv-balance', stage: 4, name: 'Melody over accompaniment' },  // stage: 1–5 on the piano Path
  exercise: {
    id: 'balance', name: 'Melody over accompaniment',
    verb: 'Play the top line louder than the chords under it.',
    ladder: 'What gets harder as the level rises, in one sentence.',
    stair: { v: 1, min: 1, max: 12, discrete: true, unit: 'level' },   // or { v: 2, min: 0.8, max: 12, unit: 'notes/s' }
    mastery: 8,                                   // threshold that counts as passed
    generate(level, opts) {                      // opts: { sub } (subdivision setting)
      return { events: [{ beat, p, hand: 'R'|'L', dur?, vel? }], bpm, bar: 4, lengthBeats, hint, keys?: [lo, hi] };
    },
    score(played, spec) {                        // played: [{p, vel, t, off}] with spec.expected (events with t)
      return { pass, err, metrics: [{ label, value, ok }], diag: 'one sentence' };
    },
    ideal(spec) { return played; },              // for tests: a clean performance of spec.expected
    careless(spec) { return played; },           // for tests: one that must fail (wrong notes, sloppy timing or the targeted fault)
  },
  why: { trains: '...', why: '...', scored: '...', later: '...' },
};
```

Rules:

- Import only from `../analysis.js` and `../theory.js`. No DOM, no audio, no network, no storage.
- Difficulty lives in the generated material (tempo, key, texture, span) and rises with the
  level; the pass criterion stays fixed.
- `score` receives `spec.expected` (the events with times `t` in ms) and the played notes;
  match them with `measure()` from analysis.js unless the drill needs something else (e.g. velocity).
- `node tests/piano/drops.test.mjs` must pass: ideal passes and careless fails at every level.
