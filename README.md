# Freehands

A learn-to-draw trainer that measures every rep. Web first; built to port to iPad (SwiftUI + PencilKit).

## How it works

- **Daily guided session** (about 15 min): warm-up → focus skill → technique → review → free study.
- **Staircases titrate difficulty.** Each exercise has a weighted up-down staircase (Kaernbach) targeting 80% success: a pass moves you up one step, a miss moves you down four. A fresh staircase starts with big steps that shrink after the first reversals. The level varies the *stimulus* (size, angle, guide fading, speed floor); the pass *criterion* never moves, so a level means the same thing every day.
- **Speed is constrained**, so the staircase can't be beaten by slow tracing.
- **Warm start**: each session starts 1.5 levels below your last threshold.
- **Mastery**: a lesson passes when your session threshold clears its mastery level in 3 sessions. Then the next lesson unlocks.
- **Free study** (unscored): prompts pair a subject (nature, animals, humans) with a technique constraint. Studies are rated and saved to the Sketchbook.

## Curriculum

| Track | Status |
|---|---|
| Hand control: lines, ellipses, C/S curves, line weight (Pencil) | live |
| Technique: hatching | live |
| Technique: cross-hatching, contour, texture | planned |
| Seeing: angles, proportion (Procrustes overlay), negative space | planned |
| Form: boxes, cylinders, organic forms | planned |
| Light and value | planned |
| Nature, Animals, Humans | planned |
| Style: master copies, constraint studies, mark vocabularies | planned |

## Layout

```
js/core/      framework-free logic (no DOM): port this
  geometry.js    resampling, distances, ellipse/curve maths
  staircase.js   weighted up-down staircase
  exercises.js   generate(level) → spec, score(strokes, spec) → result
  curriculum.js  tracks, lessons, prompts (plain data)
  progress.js    learner state, mastery, session plan
js/ui/pad.js  pointer capture (pressure, tilt, timestamps) + rendering
js/app.js     screens and the session runner
```

Strokes are `{x, y, p, tx, ty, t, type}` arrays, which map one-to-one onto PencilKit's stroke points. Guides and feedback are lists of drawing primitives (`line`, `dot`, `ellipse`, `polyline`, `polygon`, `band`), so a native renderer only needs to draw those six shapes. Progress exports as JSON from the Workshop.

All data lives in the browser's localStorage.
