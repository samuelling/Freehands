# Pianono

A personal piano trainer that listens to a MIDI keyboard and adapts to the player.
Live at **https://linglab.org/pianono/** (Chrome on a Mac; Web MIDI is Chrome-only).

## How it trains

Every drill runs the same weighted up-down staircase as the drawing app (Kaernbach 1991,
`js/core/staircase.js`): each clean attempt makes it a little harder, each slip makes it three
times as much easier, so it settles where you play cleanly about 75% of the time. That point is
shown as the threshold for each skill. Tempo drills move on a ladder of 5% steps between the
drill's slowest and fastest tempo; levelled drills (sight-reading, most new drills) move about a
third of a level per clean attempt. Early on the steps are bigger, until it finds your range.

- **Today** — a guided session: rhythm warm-up → technique → passage work → note reading → sight-reading → wrap-up. Note reading stays in the day until level 10; sight-reading joins once note reading reaches level 3 (its level 1 assumes the treble C position reads).
- **Technique** — major and harmonic-minor scales, major/minor arpeggios, either hand or together,
  with standard fingerings where they are standard. Tempo is the staircase variable (notes/s).
  Each attempt reports note accuracy, timing scatter after removing steady lead/lag and drift,
  drift (rushing/dragging), velocity spread, legato overlap, hand split, and — only when the
  evidence clears a t > 3.2 bar — late thumb crossings and accented thumb notes.
- **Pieces** — import MIDI, MusicXML or .mxl. Play-throughs score every bar; the weakest
  two-bar window becomes a tempo-staircase drill. Wait mode follows you without a click.
- **Note reading** (`js/reading.js`) — one note on the staff, play that key in that octave. 11 levels: treble landmarks (middle C, G, treble C) → treble C position → treble octave → bass landmarks → bass F to C → bass octave → both clefs → the whole staff → ledger lines → sharps and flats → fluent (2.5 s a note). Rounds of 10; 9 right within the level's time is a clean round, and one round is one step of the level staircase. "Show me" draws the level's notes, named, with the keys marked. A wrong key shows the right one. Response times are logged for the teacher.
- **Sight-reading** — 12 generated levels (VexFlow engraving), staircased on level.
- **Rhythm** — subdivisions, syncopation and 3:2 / 4:3 polyrhythms between the hands.
- **Workshop** — every drill with all its controls. **Progress** — threshold map and trends.

Start attempts with space or a tap of the sustain pedal; Esc stops.
Data lives in this browser's localStorage; Settings has export/import.

## Code

Plain ES modules, no build step. `js/analysis.js` matches played notes to the score and
computes the measures; `js/runner.js` does count-ins and timing on the audio clock;
`js/sight.js` generates reading exercises; `js/pieces.js` parses MIDI/MusicXML.
VexFlow 4.2.5 is vendored in `vendor/` (MIT).

Checks: `node tests/analysis.test.mjs` (synthetic performances through the scoring) and
`python3 tests/smoke.py http://localhost:8765/` (headless Chrome with simulated MIDI).
