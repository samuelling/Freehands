# Freehands

A learn-to-draw trainer that measures every rep. Web first; built to port to iPad (SwiftUI + PencilKit).

## How it works

- **Daily guided session** (about 15 min): warm-up → focus skill → technique → review → free study.
- **Staircases titrate difficulty.** Each exercise has a weighted up-down staircase (Kaernbach) targeting 80% success: a pass moves you up one step, a miss moves you down four. A fresh staircase starts with big steps that shrink after the first reversals. The level varies the *stimulus* (size, angle, guide fading, speed floor); the pass *criterion* never moves, so a level means the same thing every day.
- **Speed is constrained**, so the staircase can't be beaten by slow tracing.
- **Warm start**: each session starts 1.5 levels below your last threshold.
- **Mastery**: a lesson passes when your session threshold clears its mastery level in 3 sessions. Then the next lesson unlocks.
- **Free study** (unscored): prompts pair a subject (nature, animals, humans) with a technique constraint. Studies are rated and saved to the Sketchbook.

## Animated demos

Every step opens with a looping demo of the movement, and every lesson in the Curriculum plays its demo when opened. Demos are scripts (`js/core/demos.js`): the pen ghosting, ink going down stroke by stroke at the tempo you should draw at, then the common mistake. "Show me" replays the demo mid-step, and it replays by itself after two misses in a row. Free-study prompts have construction demos (big shapes first, then what sits on them).

## Curriculum

Tiers: Foundation, Intermediate, Advanced. A lesson passes when its staircase threshold holds at the pass level for 3 sessions; that unlocks the next. "Try it" in the Curriculum opens any live lesson early.

| Track | Foundation | Intermediate | Advanced (planned) |
|---|---|---|---|
| Hand control | lines, ellipses, curves | line weight (Pencil) | |
| Seeing | angles | proportion, shape copy (block-in) | negative space, contour copy |
| Technique | hatching | cross-hatching | value steps, cross-contour, texture |
| Form | | converging lines | boxes, cylinders, organic forms |
| Light, Nature, Animals, Humans, Style | | | planned |

A session is: warm-up → hand → seeing → technique or form (alternating) → review → free study.

## Why it is built this way

- Adults' drawing errors come mostly from perceiving and attending to the subject, not from the hand ([Cohen & Bennett 1997](https://doi.org/10.1037/0096-1523.23.3.609), not read in full; [Chamberlain & Wagemans 2016](https://doi.org/10.1016/j.neubiorev.2016.04.002)). So Seeing is in every session from day one, and the intermediate tier is mostly measuring by eye.
- Angle judgment tracks drawing accuracy, and looking back at the model often helps (reviewed in Chamberlain & Wagemans 2016). Hence the angle exercise and the look-then-draw rhythm of shape copy.
- Watching a movement being made changes how you make it, within one session, where the same amount of extra physical practice did not ([Friedman & Korman 2019](https://doi.org/10.1038/s41598-019-40924-9)); watching a drawing built stroke by stroke improved later drawing where seeing the finished drawing did not ([Fan et al. 2016](https://doi.org/10.1167/16.12.673), conference abstract). Hence animated demos interleaved with practice rather than text or finished pictures.
- Art students tend to start with the global shape ([Drake et al. 2024](https://doi.org/10.1037/aca0000424), not read in full). Hence construction demos that go big shapes first.
- The exercises themselves come from studio practice: ghosted lines, ellipses and converging edges (Drawabox), block-in and sight-size comparison (atelier training), gesture and construction (Nicolaïdes, Loomis).

## Layout

```
js/core/      framework-free logic (no DOM): port this
  geometry.js    resampling, distances, ellipse/curve maths
  staircase.js   weighted up-down staircase
  exercises.js   generate(level) → spec, score(strokes, spec) → result
  demos.js       animated demo scripts (acts: hover, stroke, verdict, caption)
  curriculum.js  tracks, lessons, prompts (plain data)
  progress.js    learner state, mastery, session plan
js/ui/pad.js  pointer capture (pressure, tilt, timestamps) + rendering
js/ui/demo.js demo player
js/app.js     screens and the session runner
```

Strokes are `{x, y, p, tx, ty, t, type}` arrays, which map one-to-one onto PencilKit's stroke points. Guides and feedback are lists of drawing primitives (`line`, `dot`, `ellipse`, `polyline`, `polygon`, `band`), so a native renderer only needs to draw those six shapes. Progress exports as JSON from the Workshop.

All data lives in the browser's localStorage.
