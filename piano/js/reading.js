// Note reading: one note on the staff, play that key. The foundation under sight-reading.
// Levels grow the way readers learn: a few landmark notes first, then the notes between
// them, treble before bass, then both clefs, ledger lines, sharps and flats, then speed.
// Pure: no DOM, so the tests can run it.

const W = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LET = 'CDEFGAB';

// A written note: letter, accidental (-1, 0, 1), octave. midi from those.
export const midiOf = (L, acc, oct) => 12 * (oct + 1) + W[L] + acc;
export const nameOf = n => n.L + (n.acc > 0 ? '♯' : n.acc < 0 ? '♭' : '') + n.oct;
export const vfKeyOf = n => n.L.toLowerCase() + (n.acc > 0 ? '#' : n.acc < 0 ? 'b' : '') + '/' + n.oct;

// White notes from one written note to another, inclusive ("C4".."G4").
function whites(a, b) {
  const p = s => ({ L: s[0], oct: +s.slice(1) });
  const out = [];
  let { L, oct } = p(a);
  const end = p(b);
  for (let i = 0; i < 60; i++) {
    out.push({ L, acc: 0, oct });
    if (L === end.L && oct === end.oct) break;
    const k = LET.indexOf(L) + 1;
    L = LET[k % 7]; if (k === 7) oct++;
  }
  return out;
}
const pts = (...s) => s.map(x => ({ L: x[0], acc: 0, oct: +x.slice(1) }));

// Each level: name, which clef(s) and notes, seconds allowed per note, and what it teaches.
export const NOTE_LEVELS = [
  null,
  { name: 'Treble landmarks', treble: pts('C4', 'G4', 'C5'), secs: 6,
    learn: 'Three notes to anchor the treble staff. Middle C sits on its own little line just below the staff. G is the second line from the bottom: the treble clef curls around it. Treble C is the third space. Find the rest by counting up or down from these.' },
  { name: 'Treble: middle C to G', treble: whites('C4', 'G4'), secs: 6,
    learn: 'Middle C, then up by steps: line, space, line, space. D hangs just under the staff, E is the bottom line, F the first space, G the second line.' },
  { name: 'Treble: the full octave', treble: whites('C4', 'C5'), secs: 5,
    learn: 'Middle C up to treble C. The spaces of the treble staff spell F A C E from the bottom.' },
  { name: 'Bass landmarks', bass: pts('C4', 'F3', 'C3'), secs: 6,
    learn: 'The bass staff\'s anchors. Middle C is now the little line just above the staff. F is the second line from the top: the bass clef\'s two dots sit either side of it. Bass C is the second space from the bottom.' },
  { name: 'Bass: F up to middle C', bass: whites('F3', 'C4'), secs: 6,
    learn: 'From the F line up by steps to middle C: G space, A line, B space, then middle C above the staff.' },
  { name: 'Bass: the full octave', bass: whites('C3', 'C4'), secs: 5,
    learn: 'Bass C up to middle C. The spaces of the bass staff are A C E G from the bottom.' },
  { name: 'Both clefs', treble: whites('C4', 'C5'), bass: whites('C3', 'C4'), secs: 5,
    learn: 'The grand staff: treble on top for the right hand, bass below for the left, middle C between them. Read the clef first, then the note.' },
  { name: 'The whole staff', treble: whites('C4', 'G5'), bass: whites('F2', 'C4'), secs: 5,
    learn: 'Up to the top of each staff. Treble lines are E G B D F from the bottom; bass lines are G B D F A. The landmarks still work: treble G, bass F, middle C, and now high G at the top of the treble.' },
  { name: 'Ledger lines', treble: whites('A3', 'C6'), bass: whites('C2', 'E4'), secs: 5,
    learn: 'Short lines extend the staff. Count them from the nearest landmark: two ledger lines above the treble is high C, two below the bass is low C.' },
  { name: 'Sharps and flats', treble: whites('C4', 'G5'), bass: whites('F2', 'C4'), acc: 0.5, secs: 5,
    learn: 'A sharp (♯) is the next key up, a flat (♭) the next key down, usually black. E♯ is F and C♭ is B: there is no black key between.' },
  { name: 'Fluent: anything, quickly', treble: whites('A3', 'C6'), bass: whites('C2', 'E4'), acc: 0.3, secs: 2.5,
    learn: 'Everything so far, with less time per note. The goal is to see the note and know the key, without counting.' },
];
export const NOTE_MAX = NOTE_LEVELS.length - 1;
export const ROUND = 10;            // notes per round
export const PASS_RIGHT = 9;       // right keys needed for a clean round

function rngFrom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// A round of notes for a level: no note twice in a row, both clefs mixed when the level has both.
export function makeRound(level, seed = (Math.random() * 1e9) | 0, n = ROUND) {
  const Lv = NOTE_LEVELS[Math.max(1, Math.min(NOTE_MAX, Math.round(level)))];
  const rng = rngFrom(seed);
  const pool = [...(Lv.treble || []).map(x => ({ ...x, clef: 'treble' })), ...(Lv.bass || []).map(x => ({ ...x, clef: 'bass' }))];
  const out = [];
  let prev = null;
  for (let i = 0; i < n; i++) {
    let x;
    for (let tries = 0; tries < 20; tries++) {
      x = { ...pool[Math.floor(rng() * pool.length)] };
      if (Lv.acc && rng() < Lv.acc) x.acc = rng() < 0.5 ? 1 : -1;
      x.midi = midiOf(x.L, x.acc, x.oct);
      if (!prev || x.midi !== prev.midi || x.clef !== prev.clef) break;
    }
    out.push(x); prev = x;
  }
  return out;
}

// Every note a level can ask for (for the "learn" card and the keyboard range).
export function levelNotes(level) {
  const Lv = NOTE_LEVELS[level];
  return [...(Lv.treble || []).map(x => ({ ...x, clef: 'treble' })), ...(Lv.bass || []).map(x => ({ ...x, clef: 'bass' }))]
    .map(x => ({ ...x, midi: midiOf(x.L, x.acc, x.oct) }));
}

// Score a round. answers: [{midi of key played or null, ms}] in order with notes.
export function scoreRound(level, notes, answers) {
  const Lv = NOTE_LEVELS[level];
  const limit = Lv.secs * 1000;
  let right = 0, octave = 0, late = 0;
  const times = [];
  notes.forEach((x, i) => {
    const a = answers[i] || {};
    if (a.midi === x.midi && a.ms <= limit) { right++; times.push(a.ms); }
    else if (a.midi === x.midi) late++;
    else if (a.midi != null && ((a.midi - x.midi) % 12 + 12) % 12 === 0) octave++;
  });
  times.sort((p, q) => p - q);
  const med = times.length ? times[Math.floor(times.length / 2)] : NaN;
  const pass = right >= Math.min(PASS_RIGHT, notes.length - 1);
  const wrong = notes.length - right - late - octave;
  let diag = '';
  if (octave >= 2) diag = 'Right letter, wrong octave: the staff also says which octave. Find the landmark nearest the note (middle C, treble G, bass F) and play that same key first.';
  else if (late >= 2) diag = `Right notes, but slower than ${Lv.secs} s on some. Fine for now: speed comes from seeing the landmarks without counting.`;
  else if (!pass && wrong) diag = 'Use "Show me" to see this level\'s notes on the staff and the keys side by side, then try again.';
  return { pass, right, octave, late, wrong, n: notes.length, medMs: med, limit, diag };
}
