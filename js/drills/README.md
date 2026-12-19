# Drop-in drills

New drills live here, one file each, so a new drill never edits the core scoring code.
The nightly build adds them; a person can too. Each drill is a trial until it is approved
in the app (Path → the lesson → Approve), so a badly tuned one cannot change what counts
toward passing.

## Contract

A drill module has a default export:

```js
import { dist, resample, pathLength, duration, lerp, orientDiff } from '../core/geometry.js';

export default {
  built: { date: '2026-12-20', request: 'Timed gesture' },   // which teacher request it answers
  lesson: {
    id: 'ani-gesture-timed',         // unique; prefix with the track's own prefix
    track: 'animals',                // an existing track id in core/curriculum.js
    stage: 4,                        // the Path stage (1–5) it belongs to
    tier: 2,                         // 1 Foundation, 2 Intermediate, 3 Advanced
    name: 'Timed gesture',
    requires: ['hand-curves'],       // optional; lesson ids that must be passed first
  },
  exercise: {
    id: 'gesturetimed',              // unique exercise id
    name: 'Timed gesture', verb: '...', multiStroke: false, needsPen: false,
    masteryLevel: 7, criterion: { ... },
    ladder: 'What gets harder as the level rises, in one sentence.',
    generate(L, W, H, opts) { return { ex: 'gesturetimed', level: L, guides: [...], hint: '...', timeLimit or maxDur, ... }; },
    score(strokes, spec) { return { pass, err, metrics: [{ label, value, ok }], overlay: [...] }; },
  },
  demo(W, H, kit) { return [ /* acts, built with kit.G, kit.Cap, kit.Hv, kit.K, kit.O, kit.V, kit.Wt, kit.C */ ]; },
  why: { trains: '...', why: '...', scored: '...', later: '...' },
};
```

Rules:

- Import only from `../core/geometry.js` (and `../core/scenes.js` if needed). Never import
  exercises.js, curriculum.js, demos.js, why.js or progress.js: they import this folder.
- `generate(L, ...)` takes a level from 0 to 12. Difficulty lives in the stimulus; the pass
  criterion stays fixed. Include a time limit, so going slowly cannot beat the staircase.
- `score` must pass an ideal drawing and fail a careless one at every level. Tests in
  `tests/drills.test.mjs` check this for every drill listed in `index.js`; give the drill an
  `ideal(spec)` and a `careless(spec)` function that return strokes for the test.
- The demo shows the good way, then the common mistake (✓ then ✗), like the core demos.
- Shapes guides may use: line, dot, ellipse, polyline, polygon, band, raster;
  styles: ghost, guide, target, ref, frame, thumb.
