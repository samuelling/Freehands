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
import { makeScene, greyRGBA, maskRGBA, coarse, SCENE_KINDS, GW, GH, ASPECT } from './scenes.js';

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
      widths.push(3 + 2.2 * (0.6 + 4.2 * Math.pow(fn(u), 1.2))); // a little wider than the ink that pressure makes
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

// ===========================================================================
// Intermediate tier. Research on why adults mis-draw points at perception and
// attention far more than at the hand, so this tier trains measuring by eye:
// angles, proportions, block-in, convergence.

const strokeAngle = st => deg(Math.atan2(st[st.length - 1].y - st[0].y, st[st.length - 1].x - st[0].x));
const frame = (cx, cy, s, tilt = 0) => {
  const c = Math.cos(tilt), n = Math.sin(tilt), h = s / 2;
  return [[-h, -h], [h, -h], [h, h], [-h, h]].map(([u, v]) => ({ x: cx + u * c - v * n, y: cy + u * n + v * c }));
};

// ---------------------------------------------------------------------------
export const angles = {
  id: 'angles',
  name: 'Angles',
  verb: 'Draw a line from the dot at the same angle as the line on the left.',
  multiStroke: false,
  masteryLevel: 7,
  criterion: { ang: 4, start: 0.05, minLen: 0.14 },
  ladder: 'From tracing a ghost, to copying inside matching frames, to no frames, to frames that are tilted to mislead you; reference lines get shorter.',
  generate(L, W, H) {
    const S = Math.min(W, H), f = L / 10;
    const th = rad(L < 3 ? pick([30, 45, 60, 120, 135, 150]) + rand(-6, 6) : pick([rand(8, 82), rand(98, 172)]));
    const len = S * lerp(0.36, 0.2, f);
    const fs = S * 0.5;
    const c1 = { x: W * 0.27, y: H * 0.5 }, c2 = { x: W * 0.73, y: H * 0.5 + (L > 4 ? rand(-0.08, 0.08) * S : 0) };
    const d = { x: Math.cos(th) * len / 2, y: Math.sin(th) * len / 2 };
    const ref = { a: { x: c1.x - d.x, y: c1.y - d.y }, b: { x: c1.x + d.x, y: c1.y + d.y } };
    const pivot = { x: c2.x - d.x, y: c2.y - d.y };
    const target = { a: pivot, b: { x: pivot.x + 2 * d.x, y: pivot.y + 2 * d.y } };
    const mode = L < 1.5 ? 'ghost' : L < 4.5 ? 'frames' : L < 7 ? 'bare' : 'tilted';
    const tilt = mode === 'tilted' ? rad(pick([-1, 1]) * lerp(8, 20, (L - 7) / 3)) : 0;
    const guides = [];
    if (mode !== 'bare') {
      guides.push({ type: 'polygon', pts: frame(c1.x, c1.y, fs), style: 'frame' });
      guides.push({ type: 'polygon', pts: frame(c2.x, c2.y, fs, tilt), style: 'frame' });
    }
    guides.push({ type: 'line', a: ref.a, b: ref.b, style: 'ref' });
    if (mode === 'ghost') guides.push({ type: 'line', a: target.a, b: target.b, style: 'ghost' });
    guides.push({ type: 'dot', p: pivot, r: 5, style: 'guide' });
    return { ex: 'angles', level: L, th, len, ref, pivot, target, mode, S, maxDur: lerp(7, 3, f), guides,
      hint: mode === 'tilted' ? 'The right frame is tilted. Trust the line, not the frame.' : 'Compare it to vertical and horizontal before you draw.' };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1], c = this.criterion;
    const ang = Math.abs(orientDiff(strokeAngle(st), deg(spec.th)));
    const start = Math.min(dist(st[0], spec.pivot), dist(st[st.length - 1], spec.pivot)) / spec.S;
    const len = dist(st[0], st[st.length - 1]) / spec.S;
    const dur = duration(st);
    const signed = orientDiff(strokeAngle(st), deg(spec.th));
    const metrics = [
      { label: 'Angle', value: `${ang.toFixed(1)}° ${ang < 0.5 ? '' : signed > 0 ? 'clockwise' : 'anticlockwise'}`.trim(), ok: ang <= c.ang },
      { label: 'From the dot', value: pct(start), ok: start <= c.start },
      { label: 'Long enough', value: pct(len), ok: len >= c.minLen },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
    ];
    return { pass: metrics.every(m => m.ok), err: ang, metrics,
      overlay: [{ type: 'line', a: spec.target.a, b: spec.target.b, style: 'target' }] };
  },
};

// ---------------------------------------------------------------------------
export const proportion = {
  id: 'proportion',
  name: 'Proportion',
  verb: 'Mark the lower line where the tick falls on the upper one. Same proportion, different size.',
  multiStroke: false,
  masteryLevel: 7,
  criterion: { r: 0.035, near: 0.08 },
  ladder: 'Simple fractions on equal lines, then any ratio on lines of a different length, then lines that are also rotated.',
  generate(L, W, H) {
    const S = Math.min(W, H), f = L / 10;
    const r = L < 3 ? pick([1 / 2, 1 / 3, 2 / 3, 1 / 4, 3 / 4]) : rand(0.15, 0.85);
    const rl = S * 0.5;
    const ra = { x: W / 2 - rl / 2, y: H * 0.3 }, rb = { x: W / 2 + rl / 2, y: H * 0.3 };
    const tl = L < 2 ? rl : rl * pick([rand(0.55, 0.8), rand(1.2, 1.55)]);
    const rot = L < 5 ? 0 : rad(rand(-1, 1) * lerp(10, 55, (L - 5) / 5));
    const cx = W / 2 + (L < 2 ? 0 : rand(-0.08, 0.08) * W), cy = H * 0.68;
    const ta = { x: cx - Math.cos(rot) * tl / 2, y: cy - Math.sin(rot) * tl / 2 };
    const tb = { x: cx + Math.cos(rot) * tl / 2, y: cy + Math.sin(rot) * tl / 2 };
    const tick = (a, b, u, h) => {
      const vx = b.x - a.x, vy = b.y - a.y, n = Math.hypot(vx, vy);
      const m = { x: a.x + vx * u, y: a.y + vy * u };
      return { a: { x: m.x - (-vy / n) * h, y: m.y - (vx / n) * h }, b: { x: m.x + (-vy / n) * h, y: m.y + (vx / n) * h }, m };
    };
    const rt = tick(ra, rb, r, S * 0.03), tt = tick(ta, tb, r, S * 0.03);
    const guides = [
      { type: 'line', a: ra, b: rb, style: 'ref' }, { type: 'line', a: rt.a, b: rt.b, style: 'ref' },
      { type: 'dot', p: ra, r: 5, style: 'ref' }, { type: 'dot', p: rb, r: 2.5, style: 'ref' },
      { type: 'line', a: ta, b: tb, style: 'ref' },
      { type: 'dot', p: ta, r: 5, style: 'guide' }, { type: 'dot', p: tb, r: 2.5, style: 'guide' },
    ];
    if (L < 1.5) guides.push({ type: 'line', a: tt.a, b: tt.b, style: 'ghost' });
    return { ex: 'proportion', level: L, r, ra, rb, ta, tb, tl, tickAt: tt.m, target: tt, maxDur: lerp(9, 3.5, f), guides,
      hint: 'Measure from the big dot. How many times does the short part fit into the whole?' };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1], c = this.criterion;
    const r16 = resample(st, 16);
    const m = { x: mean(r16.map(p => p.x)), y: mean(r16.map(p => p.y)) };
    const vx = spec.tb.x - spec.ta.x, vy = spec.tb.y - spec.ta.y, L2 = vx * vx + vy * vy;
    const u = ((m.x - spec.ta.x) * vx + (m.y - spec.ta.y) * vy) / L2;
    const off = lineDist(m, spec.ta, spec.tb) / spec.tl;
    const e = Math.abs(u - spec.r), dur = duration(st);
    const metrics = [
      { label: 'Proportion', value: `${(100 * e).toFixed(1)}% ${e < 0.005 ? '' : u > spec.r ? 'too far' : 'too near'}`.trim(), ok: e <= c.r },
      { label: 'On the line', value: pct(off), ok: off <= c.near },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
    ];
    return { pass: metrics.every(x => x.ok), err: e, metrics,
      overlay: [{ type: 'line', a: spec.target.a, b: spec.target.b, style: 'target' }] };
  },
};

// ---------------------------------------------------------------------------
// Shape copy: the atelier block-in. Copy an angular shape at the same size in
// the empty frame, using straight strokes. Scored by overlaying it on the original.
export const shapecopy = {
  id: 'shapecopy',
  name: 'Shape copy',
  verb: 'Copy the shape into the empty frame at the same size and position, with straight strokes. Tap Done.',
  multiStroke: true,
  masteryLevel: 6,
  criterion: { dev: 0.04, gap: 0.085 },
  ladder: 'More corners and less regular shapes; the ghost goes, then the centre cross goes; time shortens.',
  generate(L, W, H) {
    const S = Math.min(W, H), f = L / 10;
    const s = Math.min(S * 0.62, W * 0.4);
    const c1 = { x: W * 0.27, y: H * 0.5 }, c2 = { x: W * 0.73, y: H * 0.5 };
    const n = Math.min(7, 3 + Math.floor(L / 2.5));
    const base = rand(0, 2 * Math.PI);
    const shape = Array.from({ length: n }, (_, i) => {
      const a = base + (i + rand(-0.28, 0.28)) * 2 * Math.PI / n, r = s * rand(L < 3 ? 0.32 : 0.2, 0.46);
      return { u: Math.cos(a) * r, v: Math.sin(a) * r };
    });
    const at = c => shape.map(q => ({ x: c.x + q.u, y: c.y + q.v }));
    const ref = at(c1), target = at(c2);
    const mode = L < 1.5 ? 'ghost' : L < 5 ? 'cross' : 'frame';
    const guides = [{ type: 'polygon', pts: frame(c1.x, c1.y, s), style: 'frame' }, { type: 'polygon', pts: frame(c2.x, c2.y, s), style: 'frame' }];
    if (mode !== 'frame') for (const c of [c1, c2]) {
      guides.push({ type: 'line', a: { x: c.x - s / 2, y: c.y }, b: { x: c.x + s / 2, y: c.y }, style: 'frame' });
      guides.push({ type: 'line', a: { x: c.x, y: c.y - s / 2 }, b: { x: c.x, y: c.y + s / 2 }, style: 'frame' });
    }
    guides.push({ type: 'polygon', pts: ref, style: 'ref' });
    if (mode === 'ghost') guides.push({ type: 'polygon', pts: target, style: 'ghost' });
    return { ex: 'shapecopy', level: L, s, ref, target, mode, timeLimit: lerp(45, 16, f) + n * 2, guides,
      hint: 'Place the corners against the frame first. Look back at the original after every stroke.' };
  },
  score(strokes, spec) {
    const c = this.criterion;
    const sts = strokes.filter(s => s.length > 1 && pathLength(s) > 6);
    const ink = sts.flatMap(s => resample(s, Math.max(8, Math.round(pathLength(s) / 4))));
    const outline = [...spec.target, spec.target[0]];
    const tgt = resample(outline, 160);
    if (!ink.length) return { pass: false, err: 1, metrics: [{ label: 'Nothing drawn', value: '', ok: false }], overlay: [] };
    const d1 = mean(ink.map(p => distToPolyline(p, outline))) / spec.s;
    const near = tgt.map(p => Math.min(...ink.map(q => dist(p, q))));
    const d2 = mean(near) / spec.s;
    const dev = (d1 + d2) / 2;
    const gap = Math.max(...near) / spec.s; // largest stretch of the outline with no ink near it
    const dur = sts.length ? (sts[sts.length - 1].at(-1).t - sts[0][0].t) / 1000 : 0;
    const metrics = [
      { label: 'Overlay error', value: pct(dev), ok: dev <= c.dev },
      { label: 'Worst miss', value: pct(gap), ok: gap <= c.gap },
      { label: 'Time', value: `${dur.toFixed(0)}s / ${Math.round(spec.timeLimit)}s`, ok: dur <= spec.timeLimit },
    ];
    return { pass: metrics.every(m => m.ok), err: dev, metrics, overlay: [{ type: 'polygon', pts: spec.target, style: 'target' }] };
  },
};

// ---------------------------------------------------------------------------
// Converging lines: the core of drawing boxes in perspective. Two edges head for
// a vanishing point; draw a third from the dot that aims at the same point.
export const perspective = {
  id: 'perspective',
  name: 'Converging lines',
  verb: 'The two lines meet at a vanishing point. Draw a line from the dot that aims at the same point.',
  multiStroke: false,
  masteryLevel: 7,
  criterion: { ang: 3, start: 0.05, minLen: 0.22, straight: 0.03 },
  ladder: 'The vanishing point is shown, then hidden, then moves off the page; the given lines get shorter; the dot moves outside the pair.',
  generate(L, W, H) {
    const S = Math.min(W, H), f = L / 10;
    const side = pick([-1, 1]);
    const X = u => (side > 0 ? W * u : W * (1 - u)); // mirror layouts left/right
    const vp = { x: X(L < 3 ? 0.9 : lerp(0.95, 1.5, (L - 3) / 7)), y: H * rand(0.4, 0.6) };
    const xm = X(rand(0.42, 0.52));
    const through = (y, x) => ({ x, y: vp.y + (y - vp.y) * (x - vp.x) / (xm - vp.x) }); // point at x on the ray vp→(xm,y)
    const gl = S * lerp(0.5, 0.2, f);
    const ys = [vp.y - H * rand(0.12, 0.2), vp.y + H * rand(0.12, 0.2)];
    const lines = ys.map(y => {
      const k = Math.hypot(xm - vp.x, y - vp.y), ux = (xm - vp.x) / k, uy = (y - vp.y) / k;
      return { a: { x: xm + ux * gl / 2, y: y + uy * gl / 2 }, b: { x: xm - ux * gl / 2, y: y - uy * gl / 2 } };
    });
    const outside = L >= 5.5;
    const y3 = outside ? vp.y + (vp.y > H / 2 ? -1 : 1) * H * rand(0.24, 0.28) : vp.y + H * rand(-0.08, 0.08);
    const dot = through(y3, outside ? xm - side * W * 0.1 : X(0.14));
    const dir = Math.atan2(vp.y - dot.y, vp.x - dot.x);
    const showVP = L < 3, ghost = L < 1.5;
    const tl = Math.min(dist(dot, vp), S * 0.6);
    const target = { a: dot, b: { x: dot.x + Math.cos(dir) * tl, y: dot.y + Math.sin(dir) * tl } };
    const guides = lines.map(l => ({ type: 'line', a: l.a, b: l.b, style: 'ref' }));
    if (showVP) guides.push({ type: 'dot', p: vp, r: 4, style: 'ref' });
    if (ghost) guides.push({ type: 'line', a: target.a, b: target.b, style: 'ghost' });
    guides.push({ type: 'dot', p: dot, r: 5, style: 'guide' });
    return { ex: 'perspective', level: L, vp, lines, dot, dir, target, S, maxDur: lerp(7, 2.5, f), guides,
      hint: showVP ? 'Aim at the small dot where the lines meet.' : 'Extend both lines in your head. Aim where they cross.' };
  },
  score(strokes, spec) {
    const st = strokes[strokes.length - 1], c = this.criterion;
    const fwd = dist(st[0], spec.dot) <= dist(st[st.length - 1], spec.dot);
    const a = fwd ? st[0] : st[st.length - 1], b = fwd ? st[st.length - 1] : st[0];
    let e = deg(Math.atan2(b.y - a.y, b.x - a.x) - spec.dir);
    e = ((e + 540) % 360) - 180;
    const ang = Math.abs(e);
    const start = dist(a, spec.dot) / spec.S, len = dist(a, b) / spec.S;
    const r = resample(st, 48);
    const straight = Math.sqrt(mean(r.map(p => (lineDist(p, a, b) / (dist(a, b) || 1)) ** 2)));
    const dur = duration(st);
    const metrics = [
      { label: 'Aim', value: `${ang.toFixed(1)}° off`, ok: ang <= c.ang },
      { label: 'From the dot', value: pct(start), ok: start <= c.start },
      { label: 'Long enough', value: pct(len), ok: len >= c.minLen },
      { label: 'Straight', value: pct(straight), ok: straight <= c.straight },
      { label: 'Time', value: `${secs(dur)} / ${secs(spec.maxDur)}`, ok: dur <= spec.maxDur },
    ];
    const overlay = [{ type: 'line', a: spec.dot, b: spec.vp, style: 'target' },
      ...spec.lines.map(l => ({ type: 'line', a: l.a, b: spec.vp, style: 'target' })),
      { type: 'dot', p: spec.vp, r: 4, style: 'target' }];
    return { pass: metrics.every(m => m.ok), err: ang, metrics, overlay };
  },
};

// ---------------------------------------------------------------------------
function hatchStats(sts, angle, spec) {
  const t = rad(angle), nx = Math.sin(t), ny = Math.cos(t);
  const errs = sts.map(s => orientDiff(deg(Math.atan2(-(s[s.length - 1].y - s[0].y), s[s.length - 1].x - s[0].x)), angle));
  const proj = sts.map(s => mean(resample(s, 16).map(p => p.x * nx + p.y * ny))).sort((a, b) => a - b);
  const gaps = proj.slice(1).map((p, i) => p - proj[i]).filter(g => g > 0.5);
  const cp = spec.rect.map(p => p.x * nx + p.y * ny);
  const extent = Math.max(...cp) - Math.min(...cp);
  return {
    n: sts.length, angErr: mean(errs.map(Math.abs)), angSd: sd(errs),
    cv: gaps.length > 1 ? sd(gaps) / mean(gaps) : 1,
    coverage: proj.length > 1 ? (proj[proj.length - 1] - proj[0] + mean(gaps.length ? gaps : [0])) / extent : 0,
  };
}
export const crosshatch = {
  id: 'crosshatch',
  name: 'Cross-hatching',
  verb: 'Hatch the box at the first angle, then cross it with a second layer at the other angle. Tap Done.',
  multiStroke: true,
  masteryLevel: 6,
  criterion: { angErr: 7, angSd: 6, cv: 0.4, inside: 0.9, coverage: 0.75, minStrokes: 5 },
  ladder: 'Tighter spacing, bigger fields, layers at 60° instead of 90°, shorter time.',
  generate(L, W, H, opts = {}) {
    const S = Math.min(W, H), f = L / 10;
    const w = S * lerp(0.36, 0.56, f), h = w * rand(0.7, 0.9);
    const x0 = (W - w) / 2, y0 = (H - h) / 2 + S * 0.02;
    const a1 = L < 3 ? (opts.hand === 'left' ? 135 : 45) : pick([30, 45, 60]);
    const a2 = L < 4 ? a1 + 90 : a1 + pick([60, 90]);
    const spacing = S * lerp(0.04, 0.018, f);
    const timeLimit = Math.max(12, 2 * (w / spacing) * lerp(1.5, 0.6, f));
    const rect = [{ x: x0, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }];
    const guides = [{ type: 'polygon', pts: rect, style: 'guide' }];
    [a1, a2].forEach((a, i) => {
      const t = rad(a), cx = x0 - S * 0.06, cy = y0 + S * 0.03 + i * S * 0.09, l = S * 0.035;
      guides.push({ type: 'line', a: { x: cx - Math.cos(t) * l, y: cy + Math.sin(t) * l }, b: { x: cx + Math.cos(t) * l, y: cy - Math.sin(t) * l }, style: 'guide' });
    });
    return { ex: 'crosshatch', level: L, rect, x0, y0, w, h, angles: [a1, a2 % 180], spacing, timeLimit, guides,
      hint: `${a1}° first, then ${a2 % 180}°. About ${Math.round(spacing)}px apart. ${Math.round(timeLimit)}s.` };
  },
  score(strokes, spec) {
    const c = this.criterion;
    const sts = strokes.filter(s => s.length > 2 && pathLength(s) > spec.spacing * 1.5);
    const ang = s => deg(Math.atan2(-(s[s.length - 1].y - s[0].y), s[s.length - 1].x - s[0].x));
    const groups = [[], []];
    for (const s of sts) groups[Math.abs(orientDiff(ang(s), spec.angles[0])) <= Math.abs(orientDiff(ang(s), spec.angles[1])) ? 0 : 1].push(s);
    const st = groups.map((g, i) => hatchStats(g, spec.angles[i], spec));
    const all = sts.flat(), pad = Math.min(spec.w, spec.h) * 0.04;
    const inside = all.length ? all.filter(p => p.x > spec.x0 - pad && p.x < spec.x0 + spec.w + pad && p.y > spec.y0 - pad && p.y < spec.y0 + spec.h + pad).length / all.length : 0;
    const dur = sts.length ? (sts[sts.length - 1].at(-1).t - sts[0][0].t) / 1000 : 0;
    const worst = k => Math.max(st[0][k], st[1][k]), least = k => Math.min(st[0][k], st[1][k]);
    const metrics = [
      { label: 'Both layers', value: `${st[0].n} + ${st[1].n} strokes`, ok: least('n') >= c.minStrokes },
      { label: 'Angles', value: `${worst('angErr').toFixed(1)}° off`, ok: worst('angErr') <= c.angErr },
      { label: 'Parallel', value: `±${worst('angSd').toFixed(1)}°`, ok: worst('angSd') <= c.angSd },
      { label: 'Even spacing', value: `CV ${worst('cv').toFixed(2)}`, ok: worst('cv') <= c.cv },
      { label: 'Stayed in the box', value: Math.round(inside * 100) + '%', ok: inside >= c.inside },
      { label: 'Filled the box', value: Math.round(Math.min(1, least('coverage')) * 100) + '%', ok: least('coverage') >= c.coverage },
      { label: 'Time', value: `${dur.toFixed(1)}s / ${Math.round(spec.timeLimit)}s`, ok: dur <= spec.timeLimit },
    ];
    return { pass: metrics.every(m => m.ok), err: worst('angSd'), metrics, overlay: [] };
  },
};

// ---------------------------------------------------------------------------
// Notan: the first step from copying to designing. Squint at a scene, decide which
// big shapes belong to the dark mass, and scrub them in flat with a broad brush.
// Scored by overlap with the scene's designed dark mass (Dow's notan exercise).
export function notanLayout(W, H) {
  const gap = W * 0.04;
  const fw = Math.min((W - 3 * gap) / 2, H * 0.8 * ASPECT), fh = fw / ASPECT;
  const y = (H - fh) / 2;
  return {
    ref: { x: W / 2 - gap / 2 - fw, y, w: fw, h: fh },
    tgt: { x: W / 2 + gap / 2, y, w: fw, h: fh },
    brush: fw / 15,
  };
}
const rectPts = r => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
export const notan = {
  id: 'notan',
  name: 'Notan',
  verb: 'Squint at the scene. Scrub in every big shape that is darker than middle grey as flat black. Tap Done.',
  multiStroke: true,
  brush: true,
  masteryLevel: 6,
  criterion: { err: 0.4 },
  ladder: 'More shapes, values that sit closer to middle grey, more texture to look past, less time.',
  generate(L, W, H) {
    const f = L / 10, lay = notanLayout(W, H);
    const scene = makeScene(SCENE_KINDS[Math.floor(Math.random() * SCENE_KINDS.length)], Math.floor(Math.random() * 1e9), L);
    const guides = [
      { type: 'raster', rect: lay.ref, w: GW, h: GH, rgba: greyRGBA(scene.vals) },
      { type: 'polygon', pts: rectPts(lay.ref), style: 'frame' },
      { type: 'polygon', pts: rectPts(lay.tgt), style: 'guide' },
    ];
    if (L < 1.5) guides.push({ type: 'raster', rect: lay.tgt, w: GW, h: GH, rgba: maskRGBA(scene.dark, [35, 33, 29, 34]) });
    return { ex: 'notan', level: L, scene, ...lay, timeLimit: lerp(90, 35, f), guides,
      hint: 'Squint. Two values only: is each big shape darker or lighter than middle grey?' };
  },
  score(strokes, spec) {
    const c = this.criterion, K = 2;
    const tg = coarse(spec.scene.dark, GW, GH, K);
    const r = spec.tgt, rad2 = (spec.brush * 0.5) ** 2;
    const segs = [];
    for (const s of strokes) for (let i = 1; i < s.length; i++) segs.push([s[i - 1], s[i]]);
    for (const s of strokes) if (s.length === 1) segs.push([s[0], s[0]]);
    let tp = 0, fn = 0, fp = 0;
    const user = new Uint8Array(tg.w * tg.h);
    for (let j = 0; j < tg.h; j++) for (let i = 0; i < tg.w; i++) {
      const p = { x: r.x + (i + 0.5) / tg.w * r.w, y: r.y + (j + 0.5) / tg.h * r.h };
      let hit = 0;
      for (const [a, b] of segs) {
        const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
        let u = L2 ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2 : 0;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const dx = p.x - a.x - u * vx, dy = p.y - a.y - u * vy;
        if (dx * dx + dy * dy <= rad2) { hit = 1; break; }
      }
      user[j * tg.w + i] = hit;
      const t = tg.mask[j * tg.w + i];
      if (t && hit) tp++; else if (t) fn++; else if (hit) fp++;
    }
    const nd = Math.max(1, tp + fn);
    const err = (fn + fp) / nd, iou = tp / Math.max(1, tp + fn + fp);
    const t0 = strokes.length ? strokes[0][0].t : 0, t1 = strokes.length ? strokes[strokes.length - 1].at(-1).t : 0;
    const dur = (t1 - t0) / 1000;
    const metrics = [
      { label: 'Shapes matched', value: Math.round(100 * iou) + '%', ok: err <= c.err },
      { label: 'Missed darks', value: Math.round(100 * fn / nd) + '%', ok: true, info: true },
      { label: 'Extra darks', value: Math.round(100 * fp / nd) + '%', ok: true, info: true },
      { label: 'Time', value: `${dur.toFixed(0)}s / ${Math.round(spec.timeLimit)}s`, ok: dur <= spec.timeLimit },
    ];
    // Overlay: blue where a dark was missed, red where light was filled.
    const rgba = new Uint8ClampedArray(tg.w * tg.h * 4);
    for (let i = 0; i < tg.w * tg.h; i++) {
      const t = tg.mask[i], u = user[i];
      if (t && !u) rgba.set([43, 108, 176, 120], 4 * i);
      else if (!t && u) rgba.set([178, 58, 46, 110], 4 * i);
    }
    return { pass: metrics.every(m => m.ok), err, metrics,
      overlay: [{ type: 'raster', rect: r, w: tg.w, h: tg.h, rgba }] };
  },
};

export const EXERCISES = { lines, ellipses, curves, weight, hatching, angles, proportion, shapecopy, perspective, crosshatch, notan };

// Drop-in drills (js/drills/). Core exercises win on an id clash.
import { DRILLS } from '../drills/index.js';
for (const d of DRILLS) if (!EXERCISES[d.exercise.id]) EXERCISES[d.exercise.id] = d.exercise;
