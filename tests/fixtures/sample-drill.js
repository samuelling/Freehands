// A minimal drill used only by tests/drills.test.mjs to check the drop-in pipeline.
// It is not listed in js/drills/index.js and never ships.
import { dist, lineDist, duration, lerp } from '../../js/core/geometry.js';

const stroke = (a, b, ms, wob = 0) => Array.from({ length: 30 }, (_, i) => {
  const u = i / 29, n = wob * Math.sin(u * 17);
  return { x: a.x + (b.x - a.x) * u + n, y: a.y + (b.y - a.y) * u, p: 0.5, t: u * ms, type: 'pen' };
});

export default {
  built: { date: '2026-12-19', request: 'Plumb lines (test)' },
  lesson: { id: 'hand-plumb-test', track: 'hand', stage: 1, tier: 1, name: 'Plumb lines (test)' },
  exercise: {
    id: 'plumbtest', name: 'Plumb lines (test)', verb: 'Draw a vertical line between the dots.', multiStroke: false,
    masteryLevel: 7, criterion: { dev: 0.02, end: 0.05 },
    ladder: 'Longer lines, fainter dots, less time.',
    generate(L, W, H) {
      const len = H * lerp(0.3, 0.7, L / 10), x = W / 2, y0 = (H - len) / 2;
      const a = { x, y: y0 }, b = { x, y: y0 + len };
      return { ex: 'plumbtest', level: L, a, b, len, maxDur: lerp(3, 1, L / 10), hint: 'One stroke, top to bottom.',
        guides: [{ type: 'dot', p: a, r: 5, style: 'guide' }, { type: 'dot', p: b, r: 5, style: 'guide' }] };
    },
    score(strokes, spec) {
      const st = strokes[strokes.length - 1], c = this.criterion;
      const dev = Math.max(...st.map(q => lineDist(q, spec.a, spec.b))) / spec.len;
      const end = (dist(st[0], spec.a) + dist(st[st.length - 1], spec.b)) / 2 / spec.len;
      const dur = duration(st);
      const metrics = [
        { label: 'Straight', value: (100 * dev).toFixed(1) + '%', ok: dev <= c.dev },
        { label: 'Ends', value: (100 * end).toFixed(1) + '%', ok: end <= c.end },
        { label: 'Time', value: dur.toFixed(2) + 's', ok: dur <= spec.maxDur },
      ];
      return { pass: metrics.every(m => m.ok), err: dev, metrics, overlay: [{ type: 'line', a: spec.a, b: spec.b, style: 'target' }] };
    },
    ideal(spec) { return [stroke(spec.a, spec.b, spec.maxDur * 600)]; },
    careless(spec) { return [stroke(spec.a, spec.b, spec.maxDur * 600, spec.len * 0.06)]; },
  },
  demo(W, H, kit) {
    const a = { x: W / 2, y: H * 0.2 }, b = { x: W / 2, y: H * 0.8 };
    return [kit.G([kit.dot(a), kit.dot(b)]), kit.Cap('Top to bottom, one stroke.'), kit.K([a, b], 900), kit.V(true), kit.Wt(800), kit.C(),
      kit.Cap('Wandering off the plumb line.'), kit.K([a, { x: W / 2 + 25, y: H / 2 }, b], 900), kit.V(false), kit.Wt(800)];
  },
  why: { trains: 'Vertical lines.', why: 'Test fixture.', scored: 'Straightness, ends, time.', later: 'Nowhere: test only.' },
};
