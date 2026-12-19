# Handoff: fold Pianono into Freehands

*From the Claude chat that built Pianono, 19 Dec 2026. Delete this file once the merge plan is agreed with Sam.*

## What Sam asked for

Sam wants Pianono "baked into" Freehands: **one suite for learning piano and drawing**, with the instructor-based learning ideas built here (teacher, examiner, demos, critique, Path, studio projects) applied to piano as well. Nothing has been merged yet. This note says what Pianono is and how its parts map onto Freehands, so the next step can be planned in that chat with Sam.

## What Pianono is today

- Repo `samuelling/pianono`, live at https://linglab.org/pianono/. Plain ES modules, no build, same style as Freehands. Chrome only (Web MIDI); training is MIDI-only (Sam said that is fine; his upright piano is out of scope for now).
- **Guided Today session**: rhythm warm-up → technique → passage work → sight-reading → wrap-up. A **Workshop** has every drill with full controls; **Progress** has a key × hand threshold map and daily trends.
- **Staircases**: 2-down/1-up (converges at 70.7%), on tempo in notes/s (technique), % of target tempo (passages) or level 1–12 (sight-reading). The pass criterion is fixed and only the stimulus varies, as in Freehands. Freehands' Kaernbach weighted staircase (80%, big first steps, warm start) is the better engine; switch Pianono to `core/staircase.js`.
- **Measures per attempt** (`js/analysis.js`, DOM-free): played notes are greedily matched to the score, with a window that follows the player's running offset. Timing deviation is split into constant bias (lead/lag), linear drift (rushing/dragging, %) and residual scatter (SD in ms and as % of note spacing). It also measures velocity CV, legato overlap/gap per hand, and the left–right hand split (mean and SD). Thumb-crossing interval error is compared with other transitions, and thumb-note accent with the hand mean. Both are reported only when Welch t > 3.2, which gives about 2.5% false alarms on noisy runs in `tests/analysis.test.mjs`. `diagnose()` writes the one-line verdict.
- **Technique** (`js/theory.js`): 2-octave major and harmonic-minor scales and major/minor arpeggios, RH/LH/hands together. Standard fingerings are given only where they are standard: all major scales, and arpeggios on white-key roots. Minors have none.
- **Pieces** (`js/pieces.js`): MIDI, MusicXML and .mxl import (zip read with DecompressionStream). Hands come from tracks or staves. Repeats are not expanded. Play-through scores each bar into an EWMA bar score. The weakest 2-bar window becomes a tempo-staircase drill. Wait mode advances on correct chords with no click. Display is a piano roll (`js/roll.js`), not notation.
- **Sight-reading** (`js/sight.js`): 12 generated levels, each adding one demand (C position RH → LH → alternating → keys, eighths → held bass → dotted, moving bass, 3/4 → accidentals → RH dyads → broken-chord bass, 4 accidentals → two independent voices). Engraved with vendored VexFlow 4.2.5 (`vendor/vexflow.js`, ~1 MB, MIT). Notes are coloured green/amber/red afterwards.
- **Rhythm**: subdivisions, syncopation, 3:2 and 4:3 between the hands (any key; hands split at middle C).
- **Timing** (`js/runner.js`): count-in and clicks are scheduled on the AudioContext clock and mapped to performance.now() via getOutputTimestamp; MIDI event timestamps are used directly. Attempts start with space or a sustain-pedal tap, so the hands stay on the keys.
- **Storage**: localStorage `pianono.v1` (settings, staircases, attempt log, sessions, piece metadata) and `pianono.piece.<id>` (note lists). Sam has only just started, so there is little or no history to migrate.

## How the Freehands ideas map onto piano

| Freehands | Piano counterpart |
|---|---|
| Animated demo: ghost pen, stroke at tempo, then the common mistake (✓ then ✗) | Keyboard and finger animation playing the passage at the target tempo with sound, then the typical error: thumb-under bump, uneven LH, rushing. Same "Show me" button, and the same auto-replay after two misses. |
| Fixed criterion, stimulus varies, speed floor | Already true: tempo is the stimulus and the criterion is fixed. The metronome is the speed floor. |
| Mastery: threshold clears the mastery level in 3 sessions | Per item: e.g. a scale at N notes/s, sight-reading level L, a passage at 100% tempo. |
| Path (5 stages) and curriculum tracks | Piano tracks: technique, reading, rhythm, repertoire, possibly theory and ear. It needs its own Path: from notes to music (time and touch → reading fluency → hands independence → voicing and dynamics → interpretation). |
| Studio projects: envision → make → reflect, returned to after 4–6 weeks | Repertoire pieces: set an intention, record a full performance (MIDI), reflect. Then-and-now compares the two MIDI recordings. |
| Critique from Claude | Claude reads a performance digest: per-bar accuracy and timing, the dynamics curve, pedal, hand split, the diagnosis lines. With MIDI there is no image; the digest is the critique input, and it is richer and more exact than a photo of a drawing. |
| Teacher (slow loop) and Examiner | The same architecture, with piano skills added to the digest and skill map. Thresholds are the slow-loop data; the teacher must not move levels or criteria (same guardrail). |
| Drop-in drills plus the nightly build | The same contract, with `score(strokes, spec)` becoming `score(midiEvents, spec)`. Every piano drill has an obvious `ideal()` and `careless()` for tests: perfect timing, and noisy timing or wrong notes. |
| Subject photos | No direct counterpart. Optionally keep the MIDI recording of each studio performance. |

## Decisions to raise with Sam before building

1. **Shape of the suite.** Options: one app with a Drawing/Piano switch sharing Today, Path, teacher and Dropbox, or two apps sharing a core. One Today that interleaves both is possible, but sessions are likely in different places (iPad vs the piano).
2. **Where it lives.** Freehands as the suite, with linglab.org/pianono redirecting? Or a new suite name? Sam named both, so ask.
3. **Platform.** Freehands is heading to iPad (SwiftUI + PencilKit). Piano on iPad is fine natively via CoreMIDI, but Safari has no Web MIDI, so the piano side of the web version is Chrome-on-Mac only.
4. **His level and goals at the piano** were never answered (repertoire, sight-reading, technique). The piano Path and starting levels depend on it.

## Practical notes for the merge

- Pianono's `analysis.js`, `theory.js`, `sight.js` and `pieces.js` are DOM-free and fit `js/core/`. `pieces.js` uses DOMParser for MusicXML, which works in browsers but needs an XML parser in Swift. `drills.js` and `app.js` are UI and should be rebuilt on Freehands' session runner rather than ported.
- Two units that differ: Pianono stores technique levels in notes/s; Freehands levels are 0–12. Map each piano ladder onto 0–12, or let staircase bounds be per-exercise (they already are via min/max).
- Add `vendor/vexflow.js` to the service-worker cache list (`sw.js`), or the offline mode breaks sight-reading.
- Checks: `node tests/analysis.test.mjs` and `python3 tests/smoke.py <url>`. The smoke test plays simulated MIDI via `window.__pianonoInject` and reads `window.__pianonoRun` for the expected note times.
