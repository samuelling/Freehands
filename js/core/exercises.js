// Exercise definitions: each turns a continuous difficulty level into a trial spec,
// and scores the strokes drawn against that spec with a FIXED criterion.
// Difficulty lives in the stimulus (size, angle, guide fading, speed floor);
// the pass criterion never moves, so a level means the same thing every day.
//
// No DOM here. Guides and feedback are lists of drawing primitives that any
// renderer (canvas now, SwiftUI/PencilKit later) can draw:
//   {type:'line', a, b} {type:'dot', p, r} {type:'ellipse', e} {type:'polyline', pts}
//   {type:'polygon', pts} {type:'band', pts, widths}  + style: 'ghost'|'guide'|'target'

import {
  dist, pathLength, resample, lineDist, distToPolyline, wobble, duration, catmullRom,
  ellipseRadial, ellipsePoint, ellipseSweep, mean, sd, orientDiff, lerp,
} from './geometry.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const deg = r => r * 180 / Math.PI;
const rad = d => d * Math.PI / 180;
const pct = x => (100 * x).toFixed(1) + '%';
const secs = x => x.toFixed(2) + 's';

// Place a segment of length len at angle th fully inside W×H with margin m.
function placeSegment(W, H, len, th, m) {
  const hx = Math.abs(Math.cos(th)) * len / 2, hy = Math.abs(Math.sin(th)) * len / 2;
  const cx = rand(m + hx, Math.max(m + hx, W - m - hx));
  const cy = rand(m + hy, Math.max(m + hy, H - m - hy));
  return {
    a: { x: cx - Math.cos(th) * len / 2, y: cy - Math.sin(th) * len / 2 },
    b: { x: cx + Math.cos(th) * len / 2, y: cy + Math.sin(th) * len / 2 },
  };
}

// Comfortable stroke angles for beginners: pulling across the body.
function easyAngle(hand) {
  const base = hand === 'left' ? rand(-30, 15) + 180 : rand(-15, 30);
  return rad(base);
}

function endpointsError(stroke, a, b, len) {
  const s = stroke[0], e = stroke[stroke.length - 1];
  const fwd = (dist(s, a) + dist(e, b)) / 2, rev = (dist(s, b) + dist(e, a)) / 2;
  return Math.min(fwd, rev) / len;
}

// ---------------------------------------------------------------------------
export const lines = {
  id: 'lines',
  name: 'Straight lines',
  verb: 'Draw one confident straight line from dot to dot.',
  multiStroke: false,
  masteryLevel: 8,
  criterion: { dev: 0.018, ends: 0.06 },
  ladder: 'Longer lines, any angle, guide fades from full ghost line to bare dots, and the time limit shortens.',
  generate(L, W, H, opts = {}) {
    const S = Math.min(W, H), f = L / 10;
    const len = S * lerp(0.25, 0.72, f);
    const th = L < 4 ? easyAngle(opts.hand) : rand(0, Math.PI);
    const { a, b } = placeSegment(W, H, len, th, S * 0.08);
    const guideMode = L < 2.5 ? 'ghost' : L < 6.5 ? 'dots' : 'small-dots';
    const maxDur = len / (S * lerp(0.18, 1.0, f));
    const guides = [];
    if (guideMode === 'ghost') guides.push({ type: 'line', a, b, style: 'ghost' });
    const r = guideMode === 'small-dots' ? 3 : 6;
    guides.push({ type: 'dot', p: a, r, style: 'guide' }, { type: 'dot', p: b, r, style: 'guide' });
    return { ex: 'lines', level: L, a, b, len, maxDur, guideMode, guides,
      hint: `Ghost the motion first, then commit. Under ${secs(maxDur)}.` };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1];
    const r = resample(st, 64);
    const devs = r.map(p => lineDist(p, spec.a, spec.b) / spec.len);
    const dev = Math.sqrt(mean(devs.map(d => d * d)));
    const ends = endpointsError(st, spec.a, spec.b, spec.len);
    const dur = duration(st);
    const c = this.criterion;
    const metrics = [
      { label: 'Straightness', value: pct(dev), ok: dev <= c.dev },
      { label: 'Hit the dots', value: pct(ends), ok: ends <= c.ends },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
      { label: 'Wobble', value: pct(wobble(st)), ok: true, info: true },
    ];
    return {
      pass: metrics.every(m => m.ok), err: dev, metrics,
      pointDev: devs.map(d => d / (c.dev * 3)),
      overlay: [{ type: 'line', a: spec.a, b: spec.b, style: 'target' }],
    };
  },
};

// ---------------------------------------------------------------------------
export const ellipses = {
  id: 'ellipses',
  name: 'Ellipses',
  verb: 'Draw the ellipse in one stroke. Going round twice is fine.',
  multiStroke: false,
  masteryLevel: 8,
  criterion: { dev: 0.05, peak: 0.16, sweep: 0.92 },
  ladder: 'From circles to narrow, rotated ellipses; the guide fades from ghost ellipse to box to four tick marks; speed floor rises.',
  generate(L, W, H) {
    const S = Math.min(W, H), f = L / 10;
    const a = S * lerp(0.12, 0.3, f);
    const ratio = lerp(1.0, 0.3, L / 9);
    const b = a * ratio;
    const rot = L < 3 ? 0 : rand(0, Math.PI);
    const m = S * 0.06 + a;
    const e = { cx: rand(m, Math.max(m, W - m)), cy: rand(m, Math.max(m, H - m)), a, b, rot };
    const guideMode = L < 3 ? 'ghost' : L < 6.5 ? 'box' : 'ticks';
    const circ = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    const maxDur = 2 * circ / (S * lerp(0.4, 1.8, f)); // allows two laps
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => {
      const c = Math.cos(rot), s = Math.sin(rot);
      return { x: e.cx + u * a * c - v * b * s, y: e.cy + u * a * s + v * b * c };
    });
    const guides = [];
    if (guideMode === 'ghost') guides.push({ type: 'ellipse', e, style: 'ghost' });
    if (guideMode !== 'ticks') guides.push({ type: 'polygon', pts: corners, style: 'guide' });
    else {
      for (const th of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
        const p = ellipsePoint(e, th), q1 = ellipsePoint(e, th - 0.12), q2 = ellipsePoint(e, th + 0.12);
        guides.push({ type: 'line', a: q1, b: q2, style: 'guide' });
        guides.push({ type: 'dot', p, r: 2, style: 'guide' });
      }
    }
    return { ex: 'ellipses', level: L, e, maxDur, guideMode, guides,
      hint: guideMode === 'ticks' ? 'Touch all four ticks. Draw from the shoulder.' : 'Fill the box exactly. Draw from the shoulder.' };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1];
    const r = resample(st, 96);
    const devs = r.map(p => Math.abs(ellipseRadial(p, spec.e) - 1));
    const dev = mean(devs), peak = Math.max(...devs);
    const sweep = ellipseSweep(r, spec.e) / (2 * Math.PI);
    const dur = duration(st);
    const c = this.criterion;
    const metrics = [
      { label: 'Shape error', value: pct(dev), ok: dev <= c.dev },
      { label: 'Worst bulge', value: pct(peak), ok: peak <= c.peak },
      { label: 'Went all the way round', value: Math.round(sweep * 360) + '°', ok: sweep >= c.sweep },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
    ];
    return {
      pass: metrics.every(m => m.ok), err: dev, metrics,
      pointDev: devs.map(d => d / (c.dev * 3)),
      overlay: [{ type: 'ellipse', e: spec.e, style: 'target' }],
    };
  },
};

// ---------------------------------------------------------------------------
export const curves = {
  id: 'curves',
  name: 'Curves',
  verb: 'Draw one smooth curve through every dot, in order.',
  multiStroke: false,
  masteryLevel: 8,
  criterion: { dev: 0.022, ends: 0.07 },
  ladder: 'C-curves, then S-curves; larger spans and deeper bends; guide fades from ghost curve to dots; speed floor rises.',
  generate(L, W, H, opts = {}) {
    const S = Math.min(W, H), f = L / 10;
    const span = S * lerp(0.35, 0.7, f);
    const th = L < 4 ? easyAngle(opts.hand) : rand(0, 2 * Math.PI);
    const { a, b } = placeSegment(W, H, span, th, S * 0.2);
    const nx = -Math.sin(th), ny = Math.cos(th);
    const bend = span * lerp(0.15, 0.32, f) * pick([-1, 1]);
    const at = (u, off) => ({ x: a.x + (b.x - a.x) * u + nx * off, y: a.y + (b.y - a.y) * u + ny * off });
    const ctrl = L < 4 ? [a, at(0.5, bend), b] : [a, at(1 / 3, bend), at(2 / 3, -bend), b];
    const path = catmullRom(ctrl, 40);
    const len = pathLength(path);
    const maxDur = len / (S * lerp(0.2, 0.95, f));
    const guideMode = L < 2.5 ? 'ghost' : 'dots';
    const guides = [];
    if (guideMode === 'ghost') guides.push({ type: 'polyline', pts: path, style: 'ghost' });
    ctrl.forEach(p => guides.push({ type: 'dot', p, r: 5, style: 'guide' }));
    return { ex: 'curves', level: L, ctrl, path, len, maxDur, guideMode, guides,
      hint: `See the whole curve before you start. Under ${secs(maxDur)}.` };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1];
    const r = resample(st, 80);
    const tgt = resample(spec.path, 80);
    const devs = r.map(p => distToPolyline(p, spec.path) / spec.len);
    const back = tgt.map(p => distToPolyline(p, r) / spec.len); // catches drawing only part of it
    const dev = (mean(devs) + mean(back)) / 2;
    const ends = endpointsError(st, spec.ctrl[0], spec.ctrl[spec.ctrl.length - 1], spec.len);
    const dur = duration(st);
    const c = this.criterion;
    const metrics = [
      { label: 'Followed the curve', value: pct(dev), ok: dev <= c.dev },
      { label: 'Hit the ends', value: pct(ends), ok: ends <= c.ends },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
      { label: 'Wobble', value: pct(wobble(st)), ok: true, info: true },
    ];
    return {
      pass: metrics.every(m => m.ok), err: dev, metrics,
      pointDev: devs.map(d => d / (c.dev * 3)),
      overlay: [{ type: 'polyline', pts: spec.path, style: 'target' }],
    };
  },
};

// ---------------------------------------------------------------------------
// Line weight: control of pressure along a stroke — the root of tapered,
// expressive line, which is most of what reads as "style" in a line drawing.
const PROFILES = {
  swell: u => 0.2 + 0.6 * Math.sin(Math.PI * u),
  'taper-out': u => 0.8 - 0.62 * u,
  'taper-in': u => 0.18 + 0.62 * u,
  'double-swell': u => 0.2 + 0.6 * Math.abs(Math.sin(2 * Math.PI * u)),
  'thick-thin-thick': u => 0.8 - 0.6 * Math.sin(Math.PI * u),
};
export const weight = {
  id: 'weight',
  name: 'Line weight',
  verb: 'Trace the line, pressing to match the band: thick where it is wide, light where it is thin.',
  multiStroke: false,
  needsPen: true,
  masteryLevel: 8,
  criterion: { pdev: 0.13, path: 0.05, cover: 0.9 },
  ladder: 'Swells, then tapers, then multi-peak profiles; the line tilts; time limit shortens.',
  generate(L, W, H, opts = {}) {
    const S = Math.min(W, H), f = L / 10;
    const len = S * lerp(0.5, 0.7, f);
    const th = L < 5 ? easyAngle(opts.hand) * 0.4 : easyAngle(opts.hand);
    const { a, b } = placeSegment(W, H, len, th, S * 0.1);
    const kind = L < 3 ? 'swell' : L < 6 ? pick(['taper-out', 'taper-in', 'swell']) : pick(Object.keys(PROFILES));
    const fn = PROFILES[kind];
    const pts = [], widths = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      pts.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
      widths.push(2 + 22 * fn(u));
    }
    const maxDur = lerp(3.0, 1.1, f);
    return { ex: 'weight', level: L, a, b, len, kind, maxDur,
      guides: [{ type: 'band', pts, widths, style: 'ghost' }, { type: 'dot', p: a, r: 4, style: 'guide' }],
      hint: `Profile: ${kind.replace(/-/g, ' ')}. Start at the dot.` };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1];
    const r = resample(st, 64);
    const vx = spec.b.x - spec.a.x, vy = spec.b.y - spec.a.y, L2 = vx * vx + vy * vy;
    const fn = PROFILES[spec.kind];
    const us = r.map(p => ((p.x - spec.a.x) * vx + (p.y - spec.a.y) * vy) / L2);
    const pdevs = r.map((p, i) => Math.abs((p.p ?? 0.5) - fn(Math.max(0, Math.min(1, us[i])))));
    const pdev = Math.sqrt(mean(pdevs.map(d => d * d)));
    const path = mean(r.map(p => lineDist(p, spec.a, spec.b))) / spec.len;
    const cover = Math.min(1, Math.max(...us)) - Math.max(0, Math.min(...us));
    const dur = duration(st);
    const c = this.criterion;
    const metrics = [
      { label: 'Pressure match', value: pct(pdev), ok: pdev <= c.pdev },
      { label: 'Stayed on the line', value: pct(path), ok: path <= c.path },
      { label: 'Full length', value: Math.round(cover * 100) + '%', ok: cover >= c.cover },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
    ];
    return {
      pass: metrics.every(m => m.ok), err: pdev, metrics,
      pointDev: pdevs.map(d => d / (c.pdev * 2.5)),
      overlay: [{ type: 'band', pts: spec.guides[0].pts, widths: spec.guides[0].widths, style: 'target' }],
    };
  },
};

// ---------------------------------------------------------------------------
// Hatching: the first mark-making technique — parallel, evenly spaced, straight,
// edge-to-edge strokes. Scored as a set, not stroke by stroke.
export const hatching = {
  id: 'hatching',
  name: 'Hatching',
  verb: 'Fill the box with parallel strokes at the angle shown, evenly spaced, edge to edge. Tap Done.',
  multiStroke: true,
  masteryLevel: 7,
  criterion: { angErr: 6, angSd: 5, cv: 0.35, straight: 0.035, inside: 0.9, coverage: 0.8, minStrokes: 6 },
  ladder: 'Tighter spacing, bigger fields, harder angles, shorter time.',
  generate(L, W, H, opts = {}) {
    const S = Math.min(W, H), f = L / 10;
    const w = S * lerp(0.36, 0.62, f), h = w * rand(0.6, 0.85);
    const x0 = (W - w) / 2, y0 = (H - h) / 2 + S * 0.02;
    const easy = opts.hand === 'left' ? 135 : 45;
    const angle = L < 3 ? easy : pick([30, 45, 60, 120, 135, 150, 0, 90, easy]);
    const spacing = S * lerp(0.036, 0.015, f);
    const timeLimit = Math.max(6, (w / spacing) * lerp(1.4, 0.55, f));
    const rect = [{ x: x0, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }];
    const guides = [{ type: 'polygon', pts: rect, style: 'guide' }];
    // angle indicator in the corner
    const t = rad(angle), cx = x0 - S * 0.06, cy = y0 + S * 0.02, l = S * 0.035;
    guides.push({ type: 'line', a: { x: cx - Math.cos(t) * l, y: cy + Math.sin(t) * l }, b: { x: cx + Math.cos(t) * l, y: cy - Math.sin(t) * l }, style: 'guide' });
    if (L < 2) {
      for (const k of [-1, 0, 1]) {
        const mx = x0 + w / 2 + k * spacing * Math.sin(t) * 1, my = y0 + h / 2 + k * spacing * Math.cos(t);
        guides.push({ type: 'line', a: { x: mx - Math.cos(t) * h * 0.4, y: my + Math.sin(t) * h * 0.4 }, b: { x: mx + Math.cos(t) * h * 0.4, y: my - Math.sin(t) * h * 0.4 }, style: 'ghost' });
      }
    }
    return { ex: 'hatching', level: L, rect, x0, y0, w, h, angle, spacing, timeLimit, guides,
      hint: `${angle}°, about ${Math.round(spacing)}px apart. ${Math.round(timeLimit)}s.` };
  },
  score(strokes, spec) {
    const c = this.criterion;
    const sts = strokes.filter(s => s.length > 2 && pathLength(s) > spec.spacing * 1.5);
    const t = rad(spec.angle);
    const nx = Math.sin(t), ny = Math.cos(t); // normal to hatch direction (screen y down)
    const angs = sts.map(s => {
      const a = s[0], b = s[s.length - 1];
      return deg(Math.atan2(-(b.y - a.y), b.x - a.x));
    });
    const errs = angs.map(a => orientDiff(a, spec.angle));
    const angErr = mean(errs.map(Math.abs));
    const angSd = sd(errs);
    const proj = sts.map(s => { const r = resample(s, 16); return mean(r.map(p => p.x * nx + p.y * ny)); }).sort((a, b) => a - b);
    const gaps = proj.slice(1).map((p, i) => p - proj[i]).filter(g => g > 0.5);
    const cv = gaps.length > 1 ? sd(gaps) / mean(gaps) : 1;
    const straight = mean(sts.map(s => { const r = resample(s, 32); return mean(r.map(p => lineDist(p, s[0], s[s.length - 1]))) / (pathLength(s) || 1); }));
    const all = sts.flat();
    const pad = Math.min(spec.w, spec.h) * 0.04;
    const inside = all.length ? all.filter(p => p.x > spec.x0 - pad && p.x < spec.x0 + spec.w + pad && p.y > spec.y0 - pad && p.y < spec.y0 + spec.h + pad).length / all.length : 0;
    const cornersProj = spec.rect.map(p => p.x * nx + p.y * ny);
    const extent = Math.max(...cornersProj) - Math.min(...cornersProj);
    const coverage = proj.length > 1 ? (proj[proj.length - 1] - proj[0] + mean(gaps.length ? gaps : [0])) / extent : 0;
    const t0 = sts.length ? sts[0][0].t : 0, t1 = sts.length ? sts[sts.length - 1].at(-1).t : 0;
    const dur = (t1 - t0) / 1000;
    const metrics = [
      { label: 'Strokes', value: String(sts.length), ok: sts.length >= c.minStrokes },
      { label: 'Angle', value: `${angErr.toFixed(1)}° off`, ok: angErr <= c.angErr },
      { label: 'Parallel', value: `±${angSd.toFixed(1)}°`, ok: angSd <= c.angSd },
      { label: 'Even spacing', value: `CV ${cv.toFixed(2)}`, ok: cv <= c.cv },
      { label: 'Straight strokes', value: pct(straight), ok: straight <= c.straight },
      { label: 'Stayed in the box', value: Math.round(inside * 100) + '%', ok: inside >= c.inside },
      { label: 'Filled the box', value: Math.round(Math.min(1, coverage) * 100) + '%', ok: coverage >= c.coverage },
      { label: 'Time', value: `${dur.toFixed(1)}s / ${Math.round(spec.timeLimit)}s`, ok: dur <= spec.timeLimit },
    ];
    return { pass: metrics.every(m => m.ok), err: angSd, metrics, overlay: [] };
  },
};

export const EXERCISES = { lines, ellipses, curves, weight, hatching };
