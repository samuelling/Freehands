// Engraving generated exercises with VexFlow (vendored, window.Vex).
import { vfKey, keyAccCount } from './theory.js';

// ex: {key, ts:[n,4], hands:'R'|'L'|'both'|'alt', bars:[{R:[tok], L:[tok]}]}
// tok: {dur:'w'|'hd'|'h'|'qd'|'q'|'8', beats, start, rest?, notes:[{name, midi}]}
// colors: Map key `${hand}:${bar}:${i}` -> css color
// Returns {xAt(beat) -> px, height}
export function renderExercise(el, ex, colors = new Map()) {
  const VF = window.Vex.Flow;
  el.innerHTML = '';
  const staves = ex.hands === 'R' ? ['R'] : ex.hands === 'L' ? ['L'] : ['R', 'L'];
  const W = Math.max(520, el.clientWidth || 800);
  const nb = ex.bars.length;
  const firstExtra = 70 + 11 * keyAccCount(ex.key);
  const barW = Math.floor((W - 12 - (staves.length === 2 ? 20 : 0) - firstExtra) / nb);
  const gap = 110;
  const H = 40 + staves.length * gap;
  const renderer = new VF.Renderer(el, VF.Renderer.Backends.SVG);
  renderer.resize(W, H);
  const ctx = renderer.getContext();
  const marks = []; // {beat, x}
  let x = staves.length === 2 ? 26 : 6;
  const barLen = ex.ts[0];
  for (let b = 0; b < nb; b++) {
    const w = barW + (b === 0 ? firstExtra : 0);
    const sv = {};
    staves.forEach((hd, si) => {
      const st = new VF.Stave(x, 6 + si * gap, w);
      if (b === 0) st.addClef(hd === 'R' ? 'treble' : 'bass').addKeySignature(ex.key).addTimeSignature(`${ex.ts[0]}/${ex.ts[1]}`);
      if (b === nb - 1) st.setEndBarType(VF.Barline.type.END);
      st.setContext(ctx).draw();
      sv[hd] = st;
    });
    if (staves.length === 2) {
      const C = VF.StaveConnector;
      if (b === 0) {
        new C(sv.R, sv.L).setType(C.type.BRACE).setContext(ctx).draw();
        new C(sv.R, sv.L).setType(C.type.SINGLE_LEFT).setContext(ctx).draw();
      }
      new C(sv.R, sv.L).setType(b === nb - 1 ? C.type.BOLD_DOUBLE_RIGHT : C.type.SINGLE_RIGHT).setContext(ctx).draw();
    }
    const vs = [];
    for (const hd of staves) {
      const clef = hd === 'R' ? 'treble' : 'bass';
      const toks = (ex.bars[b] && ex.bars[b][hd]) || [];
      const notes = toks.map((tk, ti) => {
        const dots = tk.dur.endsWith('d') ? 1 : 0;
        const base = tk.dur.replace('d', '');
        let sn;
        if (tk.rest) sn = new VF.StaveNote({ clef, keys: [hd === 'R' ? 'b/4' : 'd/3'], duration: base + (dots ? 'd' : '') + 'r' });
        else sn = new VF.StaveNote({ clef, keys: tk.notes.map((n) => vfKey(n.name, n.midi)), duration: base + (dots ? 'd' : ''), auto_stem: true });
        if (dots) VF.Dot.buildAndAttach([sn], { all: true });
        const c = colors.get(`${hd}:${b}:${ti}`);
        if (c) sn.setStyle({ fillStyle: c, strokeStyle: c });
        sn.__tok = tk;
        return sn;
      });
      const voice = new VF.Voice({ num_beats: ex.ts[0], beat_value: ex.ts[1] }).setMode(VF.Voice.Mode.SOFT);
      voice.addTickables(notes);
      VF.Accidental.applyAccidentals([voice], ex.key);
      vs.push({ voice, notes, stave: sv[hd] });
    }
    const startX = Math.max(...vs.map((v) => v.stave.getNoteStartX()));
    vs.forEach((v) => v.stave.setNoteStartX(startX));
    const fmt = new VF.Formatter();
    vs.forEach((v) => fmt.joinVoices([v.voice]));
    fmt.format(vs.map((v) => v.voice), vs[0].stave.getNoteEndX() - startX - 12);
    for (const v of vs) {
      const beams = VF.Beam.generateBeams(v.notes.filter((n) => !n.isRest()));
      v.voice.draw(ctx, v.stave);
      beams.forEach((bm) => bm.setContext(ctx).draw());
      for (const n of v.notes) marks.push({ beat: b * barLen + n.__tok.start, x: n.getAbsoluteX() + 6 });
    }
    marks.push({ beat: (b + 1) * barLen, x: x + w - 4 });
    x += w;
  }
  const pts = [...new Map(marks.sort((a, c) => a.beat - c.beat).map((m) => [m.beat, m])).values()];
  const xAt = (beat) => {
    if (!pts.length) return 0;
    if (beat <= pts[0].beat) return pts[0].x;
    for (let i = 1; i < pts.length; i++) {
      if (beat <= pts[i].beat) {
        const a = pts[i - 1], c = pts[i];
        return a.x + ((beat - a.beat) / (c.beat - a.beat)) * (c.x - a.x);
      }
    }
    return pts[pts.length - 1].x;
  };
  return { xAt, height: H, staves, gap };
}

// Single notes on a staff for note reading: notes [{clef, key: 'c/4', acc: -1|0|1, label?, color?}].
// grand draws treble and bass together (one note at a time sits on its own clef).
export function renderNotes(el, notes, { grand = false, width } = {}) {
  const VF = window.Vex.Flow;
  el.innerHTML = '';
  const clefs = grand ? ['treble', 'bass'] : [notes[0]?.clef || 'treble'];
  const W = width || Math.max(260, Math.min(el.clientWidth || 600, 120 + notes.length * 70));
  const gap = 110, top = 46, H = top + clefs.length * gap + 50;
  const renderer = new VF.Renderer(el, VF.Renderer.Backends.SVG);
  renderer.resize(W, H);
  const ctx = renderer.getContext();
  const sv = {};
  clefs.forEach((c, i) => {
    sv[c] = new VF.Stave(clefs.length === 2 ? 26 : 6, top + i * gap, W - (clefs.length === 2 ? 32 : 12));
    sv[c].addClef(c).setContext(ctx).draw();
  });
  if (clefs.length === 2) {
    const C = VF.StaveConnector;
    new C(sv.treble, sv.bass).setType(C.type.BRACE).setContext(ctx).draw();
    new C(sv.treble, sv.bass).setType(C.type.SINGLE_LEFT).setContext(ctx).draw();
    new C(sv.treble, sv.bass).setType(C.type.SINGLE_RIGHT).setContext(ctx).draw();
  }
  // one voice per clef; the other clef gets an invisible rest in that slot
  const voices = clefs.map(c => {
    const one = notes.length === 1; // a lone note sits in the middle of the staff
    const tick = (one ? [null, notes[0], null] : notes).map(n => {
      if (!n) return new VF.GhostNote({ duration: 'w' });
      if (n.clef !== c) return new VF.GhostNote({ duration: 'w' });
      const sn = new VF.StaveNote({ clef: c, keys: [n.key], duration: 'w' });
      if (n.acc) sn.addModifier(new VF.Accidental(n.acc > 0 ? '#' : 'b'), 0);
      if (n.label) sn.addModifier(new VF.Annotation(n.label).setVerticalJustification(VF.Annotation.VerticalJustify.BOTTOM), 0);
      if (n.color) sn.setStyle({ fillStyle: n.color, strokeStyle: n.color });
      return sn;
    });
    const v = new VF.Voice({ num_beats: 4 * tick.length, beat_value: 4 }).setMode(VF.Voice.Mode.SOFT);
    v.addTickables(tick);
    return { v, c };
  });
  const startX = Math.max(...clefs.map(c => sv[c].getNoteStartX()));
  clefs.forEach(c => sv[c].setNoteStartX(startX));
  const fmt = new VF.Formatter();
  fmt.joinVoices(voices.map(x => x.v));
  fmt.format(voices.map(x => x.v), sv[clefs[0]].getNoteEndX() - startX - 20);
  voices.forEach(x => x.v.draw(ctx, sv[x.c]));
  return { height: H };
}
