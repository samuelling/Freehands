// The piano Path: global goals, from notes to music. The teacher may rewrite the route
// (order, grouping, names, what to skip for now); this original stays as the examiner's
// reference for where a sound piano education should lead.
import { DROPS } from './drops/index.js';

export const PIANO_PATH = [
  { id: 1, name: 'Time and touch', outcome: 'You keep a steady pulse and play evenly, hands separately, in the easy keys.',
    skills: ['Rhythm: quarters, eighths, dotted, syncopation (scatter under ~25 ms)', 'Major scales C, G, F, each hand, at 3+ notes/s', 'Note reading levels 1–7: landmarks, treble, bass, both clefs', 'Sight-reading levels 1–3'],
    measures: [{ kind: 'rhythm', ids: ['q', 'e', 'dq', 'sync'] }, { kind: 'tech', type: 'major', keys: ['C', 'G', 'F'], hands: ['R', 'L'], target: 3 }, { kind: 'notes', target: 7 }, { kind: 'sight', target: 3 }] },
  { id: 2, name: 'Keys and reading', outcome: 'You move around the keys hands together, and read simple two-hand music at sight.',
    skills: ['Major scales through 3 sharps and flats, hands together, at 4+ notes/s', 'Triplets and sixteenths', 'Note reading levels 8–11: the whole staff, ledger lines, sharps and flats, at speed', 'Sight-reading levels 4–6', 'A first piece at full tempo'],
    measures: [{ kind: 'tech', type: 'major', keys: ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb'], hands: ['B'], target: 4 }, { kind: 'rhythm', ids: ['trip', 's16'] }, { kind: 'notes', target: 11 }, { kind: 'sight', target: 6 }, { kind: 'piece' }] },
  { id: 3, name: 'Hands independence', outcome: 'Each hand does its own thing: arpeggios, minor keys, polyrhythms, a moving bass.',
    skills: ['Arpeggios, major and minor', 'Harmonic minor scales', '3 against 2 and 4 against 3', 'Sight-reading levels 7–9', 'A piece with a moving bass'],
    measures: [{ kind: 'tech', type: 'arpmaj', keys: ['C', 'G', 'F'], hands: ['R', 'L'], target: 3 }, { kind: 'tech', type: 'hminor', keys: ['A', 'E', 'D'], hands: ['R', 'L'], target: 3.5 }, { kind: 'rhythm', ids: ['p32', 'p43'] }, { kind: 'sight', target: 9 }] },
  { id: 4, name: 'Voicing and dynamics', outcome: 'You shape sound: a melody above its accompaniment, dynamics on purpose, clean pedalling.',
    skills: ['Melody over accompaniment (velocity balance)', 'Crescendo and diminuendo on purpose', 'Legato pedalling', 'Sight-reading levels 10–12'],
    measures: [{ kind: 'sight', target: 12 }] },
  { id: 5, name: 'Interpretation', outcome: 'You make choices: phrasing, timing and colour that sound like yours, in pieces you care about.',
    skills: ['Repertoire you chose, performed start to finish', 'Phrasing and rubato on purpose', 'Arranging or improvising over changes'],
    measures: [{ kind: 'piece' }] },
];

// Drop-in drills join their stage as trials.
for (const d of DROPS) {
  const st = PIANO_PATH.find(s => s.id === d.lesson.stage);
  if (st && !st.skills.some(x => x.startsWith(d.exercise.name))) st.skills.push(`${d.exercise.name} (new drill)`);
}

export const WHY_PIANO = {
  rhythm: { trains: 'Placing notes in time against a click, without the notes themselves to worry about.', why: 'Rhythm is the skeleton of everything you play; a wrong note in time sounds like a choice, a right note out of time sounds wrong.', scored: 'Timing scatter in ms after removing a steady lead or lag; drift (rushing or dragging) is shown separately.', later: 'Every piece, and the hands-independence work in stage 3.' },
  tech: { trains: 'Even, fast, relaxed finger patterns in every key: scales and arpeggios.', why: 'Scales are the vocabulary pieces are made from. Even timing and velocity at speed show that the fingering and thumb crossings are solved.', scored: 'Notes right, timing scatter as a share of the note spacing, drift, velocity evenness, and only when the evidence is strong, late thumb crossings or accented thumb notes. The tempo is the staircase.', later: 'Passages in pieces; the keys you can play in comfortably.' },
  piece: { trains: 'Real music: the weakest bars of a piece you are learning, at rising tempo.', why: 'Practising the hardest two bars slowly and then faster is how pianists fix a piece; playing through from the start mostly rehearses the easy bits.', scored: 'Notes and timing per bar; each bar keeps a running score, and the weakest two bars become the drill.', later: 'Performing the whole piece, then then-and-now recordings.' },
  notes: { trains: 'Reading single notes off the staff: see it, find the key, in the right octave.', why: 'Sight-reading needs this to be automatic. Reading grows from landmarks (middle C, treble G, bass F) outward, then speed: the goal is knowing the key without counting lines.', scored: 'Rounds of 10 notes: 9 right within the time allowed is a clean round. Response time per note is kept too. The level is the staircase.', later: 'Sight-reading, then learning pieces from the score.' },
  sight: { trains: 'Reading new music at tempo, without stopping.', why: 'Reading fluency decides how much music you can get to. It grows from patterns: steps, skips, hand positions, rhythms seen as shapes.', scored: 'Notes and timing on a short piece you have never seen; the level is the staircase.', later: 'Learning pieces faster; playing with others.' },
  drop: { trains: 'A skill your teacher asked to have built for you.', why: 'It targets something the record showed you need.', scored: 'As the drill describes; it is a trial until you approve it.', later: 'Where your teacher puts it on your route.' },
};
