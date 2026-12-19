// Note reading: level contents, round generation, scoring, and the staircase it drives.
import assert from 'node:assert/strict';
import { NOTE_LEVELS, NOTE_MAX, makeRound, levelNotes, scoreRound, midiOf, nameOf, vfKeyOf } from '../../piano/js/reading.js';

assert.equal(midiOf('C', 0, 4), 60);
assert.equal(midiOf('F', 1, 3), 54);
assert.equal(midiOf('B', -1, 2), 46);
assert.equal(nameOf({ L: 'G', acc: 0, oct: 4 }), 'G4');
assert.equal(vfKeyOf({ L: 'E', acc: -1, oct: 5 }), 'eb/5');

// level 1 is exactly the three treble landmarks
assert.deepEqual(levelNotes(1).map(n => n.midi).sort((a, b) => a - b), [60, 67, 72]);
assert.deepEqual(levelNotes(2).map(n => n.midi), [60, 62, 64, 65, 67]);
assert.deepEqual(levelNotes(4).map(n => [n.clef, n.midi]), [['bass', 60], ['bass', 53], ['bass', 48]]);
// every level's notes sit in a readable place on their clef (no more than 3 ledger lines)
for (let lv = 1; lv <= NOTE_MAX; lv++) {
  for (const n of levelNotes(lv)) {
    const range = n.clef === 'treble' ? [57, 84] : [36, 64];
    assert.ok(n.midi >= range[0] && n.midi <= range[1], `level ${lv} ${nameOf(n)} on ${n.clef}`);
  }
  const r = makeRound(lv, 1234 + lv);
  assert.equal(r.length, 10);
  for (let i = 1; i < r.length; i++) assert.ok(!(r[i].midi === r[i - 1].midi && r[i].clef === r[i - 1].clef), `repeat at level ${lv}`);
  for (const x of r) assert.equal(x.midi, midiOf(x.L, x.acc, x.oct));
  if (!NOTE_LEVELS[lv].acc) assert.ok(r.every(x => x.acc === 0));
}
// accidentals show up at the sharps-and-flats level, and both clefs mix when both are in play
const many = Array.from({ length: 20 }, (_, k) => makeRound(10, k)).flat();
assert.ok(many.some(x => x.acc) && many.some(x => !x.acc));
const mixed = Array.from({ length: 10 }, (_, k) => makeRound(7, k)).flat();
assert.ok(mixed.some(x => x.clef === 'treble') && mixed.some(x => x.clef === 'bass'));

// scoring
const notes = makeRound(3, 99);
const perfect = notes.map(x => ({ midi: x.midi, ms: 1200 }));
let sc = scoreRound(3, notes, perfect);
assert.ok(sc.pass && sc.right === 10 && sc.medMs === 1200);
const oneOff = perfect.map((a, i) => i === 4 ? { midi: a.midi + 2, ms: 900 } : a);
assert.ok(scoreRound(3, notes, oneOff).pass);
const octaves = perfect.map((a, i) => i < 3 ? { midi: a.midi + 12, ms: 900 } : a);
sc = scoreRound(3, notes, octaves);
assert.ok(!sc.pass && sc.octave === 3 && /octave/.test(sc.diag));
const slow = perfect.map((a, i) => i < 2 ? { midi: a.midi, ms: 9000 } : a);
sc = scoreRound(3, notes, slow);
assert.ok(!sc.pass && sc.late === 2 && /slower/.test(sc.diag));
const blank = notes.map(() => ({ midi: null, ms: 12000 }));
sc = scoreRound(3, notes, blank);
assert.ok(!sc.pass && sc.right === 0 && isNaN(sc.medMs));

console.log('reading tests passed');
