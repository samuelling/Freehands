// Animated demonstrations, as data. Each demo is a list of "acts" that a player
// draws over time: the pen hovering (ghosting), ink going down stroke by stroke,
// a verdict, a caption. No DOM here, so the iPad port can replay the same scripts.
//
// Why animate instead of showing a finished picture: watching the movement being
// made is what transfers (Friedman & Korman 2019; Fan et al. 2016), and it mostly
// teaches the form of the movement, its tempo and rhythm (Ashford et al. 2006).
// So demos run at the tempo you should draw at, and show the common mistake too.
//
// Acts: {t:'guides',g} {t:'cap',text} {t:'hover',pts,ms} {t:'stroke',pts,ms}
//       {t:'overlay',prims} {t:'verdict',ok} {t:'wait',ms} {t:'clear'}

import { catmullRom, resample, pathLength, ellipsePoint } from './geometry.js';
import { makeScene, greyRGBA, maskRGBA, scribble, GW, GH } from './scenes.js';
import { notanLayout } from './exercises.js';

export const DEMO_W = 640, DEMO_H = 400;

const taper = u => 0.3 + 0.45 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.55);
const rad = d => d * Math.PI / 180;

// Turn a polyline into pen ink: evenly resampled, tapered pressure, optional wobble.
function ink(pts, { wob = 0, p = taper, n } = {}) {
  const L = pathLength(pts), N = n || Math.max(12, Math.round(L / 3));
  const r = resample(pts.map(q => ({ x: q.x, y: q.y })), N);
  const ph = [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28];
  return r.map((q, i) => {
    const u = i / (N - 1);
    let ox = 0, oy = 0;
    if (wob) {
      const a = r[Math.max(0, i - 1)], b = r[Math.min(N - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const w = wob * L * (Math.sin(u * 9 + ph[0]) + 0.6 * Math.sin(u * 23 + ph[1]) + 0.35 * Math.sin(u * 47 + ph[2])) / 1.6;
      ox = -dy / d * w; oy = dx / d * w;
    }
    return { x: q.x + ox, y: q.y + oy, p: typeof p === 'function' ? p(u) : p, type: 'pen' };
  });
}
const G = g => ({ t: 'guides', g });
const Cap = text => ({ t: 'cap', text });
const Hv = (pts, ms) => ({ t: 'hover', pts: resample(pts, 80), ms });
const K = (pts, ms, o) => ({ t: 'stroke', pts: ink(pts, o), ms, w: o?.w });
const O = prims => ({ t: 'overlay', prims });
const V = ok => ({ t: 'verdict', ok });
const Wt = ms => ({ t: 'wait', ms });
const C = () => ({ t: 'clear' });
const dot = (p, r = 6, style = 'guide') => ({ type: 'dot', p, r, style });
const ln = (a, b, style) => ({ type: 'line', a, b, style });
const poly = (pts, style) => ({ type: 'polygon', pts, style });
const rect = (cx, cy, w, h) => [{ x: cx - w / 2, y: cy - h / 2 }, { x: cx + w / 2, y: cy - h / 2 }, { x: cx + w / 2, y: cy + h / 2 }, { x: cx - w / 2, y: cy + h / 2 }];
const mix = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
const ell = (e, from, to, n = 90, k = 1) => Array.from({ length: n }, (_, i) => ellipsePoint({ ...e, a: e.a * k, b: e.b * k }, from + (to - from) * i / (n - 1)));

// ---------------------------------------------------------------- exercises
function lines(W, H) {
  const a = { x: W * 0.2, y: H * 0.64 }, b = { x: W * 0.8, y: H * 0.36 };
  return [G([dot(a), dot(b)]), Cap('Ghost the motion. Then one confident stroke.'),
    Hv([a, b, a, b, a], 1700), K([a, b], 420, { wob: 0.003 }), V(true), Wt(1100), C(),
    Cap('Slow and careful makes it wobble.'), K([a, b], 2600, { wob: 0.014, p: 0.5 }), V(false), Wt(1100)];
}

function ellipses(W, H) {
  const e = { cx: W / 2, cy: H / 2, a: W * 0.26, b: H * 0.24, rot: -0.3 };
  const c = Math.cos(e.rot), s = Math.sin(e.rot);
  const box = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => ({ x: e.cx + u * e.a * c - v * e.b * s, y: e.cy + u * e.a * s + v * e.b * c }));
  const lumpy = Array.from({ length: 90 }, (_, i) => { const th = -1.4 + 6.4 * i / 89, k = 1 + 0.13 * Math.sin(3 * th + 1) - 0.05; return ellipsePoint({ ...e, a: e.a * k, b: e.b * k }, th); });
  return [G([poly(box, 'guide')]), Cap('Touch all four sides. Go round twice, fast and light.'),
    Hv(ell(e, -1.4, -1.4 + 4 * Math.PI, 160, 1.06), 1800),
    K([...ell(e, -1.4, -1.4 + 2 * Math.PI), ...ell(e, -1.4, -1.4 + 2.1 * Math.PI, 90, 1.025)], 1250, { p: u => 0.22 + 0.3 * Math.sin(Math.PI * u) }), V(true), Wt(1100), C(),
    Cap('Creeping round makes lumps and flat spots.'), K(lumpy, 3000, { wob: 0.004, p: 0.5 }), V(false), Wt(1100)];
}

function curves(W, H) {
  const ctrl = [{ x: W * 0.16, y: H * 0.62 }, { x: W * 0.38, y: H * 0.26 }, { x: W * 0.62, y: H * 0.74 }, { x: W * 0.84, y: H * 0.38 }];
  const path = catmullRom(ctrl, 40);
  const seg = ctrl.slice(1).flatMap((p, i) => [ctrl[i], mix(ctrl[i], p, 0.5), p]);
  return [G(ctrl.map(p => dot(p, 5))), Cap('See the whole curve first. One sweep through every dot.'),
    Hv([...path, ...path.slice().reverse(), ...path], 2100), K(path, 620, { wob: 0.002 }), V(true), Wt(1100), C(),
    Cap('Not dot to dot.'), K(seg, 2400, { wob: 0.006, p: 0.5 }), V(false), Wt(1100)];
}

// Width of the guide band for a target pressure: a little wider than the ink that pressure makes.
export const bandWidth = p => 3 + 2.2 * (0.6 + 4.2 * Math.pow(p, 1.2));

function weight(W, H) {
  const a = { x: W * 0.16, y: H * 0.56 }, b = { x: W * 0.84, y: H * 0.44 };
  const prof = u => 0.2 + 0.6 * Math.sin(Math.PI * u);
  const pts = [], widths = [];
  for (let i = 0; i <= 40; i++) { pts.push(mix(a, b, i / 40)); widths.push(bandWidth(prof(i / 40))); }
  return [G([{ type: 'band', pts, widths, style: 'ghost' }, dot(a, 4)]), Cap('Press where the band is wide. Lift where it is thin.'),
    Hv([a, b, a], 1300), K([a, b], 1200, { p: prof }), V(true), Wt(1200), C(),
    Cap('One pressure all the way is a dead line.'), K([a, b], 1100, { p: 0.5 }), V(false), Wt(1100)];
}

function hatchStrokes(r, angle, gap, { jitter = 0, fan = 0 } = {}) {
  const t = rad(angle), d = { x: Math.cos(t), y: -Math.sin(t) }, n = { x: Math.sin(t), y: Math.cos(t) };
  const cx = (r[0].x + r[2].x) / 2, cy = (r[0].y + r[2].y) / 2, half = Math.hypot(r[2].x - r[0].x, r[2].y - r[0].y) / 2;
  const out = [];
  for (let k = -half, i = 0; k <= half; k += gap * (1 + (jitter ? (Math.random() - 0.3) * jitter : 0)), i++) {
    const tt = t + rad(fan * (k / half)), dd = fan ? { x: Math.cos(tt), y: -Math.sin(tt) } : d;
    const pts = [];
    for (let u = -half; u <= half; u += 4) { const q = { x: cx + n.x * k + dd.x * u, y: cy + n.y * k + dd.y * u }; if (q.x > r[0].x && q.x < r[2].x && q.y > r[0].y && q.y < r[2].y) pts.push(q); }
    if (pts.length > 4) out.push([pts[0], pts[pts.length - 1]]);
  }
  return out;
}
function hatching(W, H) {
  const r = rect(W / 2, H / 2, W * 0.42, H * 0.5);
  const good = hatchStrokes(r, 45, 17), bad = hatchStrokes(r, 45, 21, { jitter: 1.6, fan: 24 });
  return [G([poly(r, 'guide')]), Cap('Same angle, same gap, edge to edge. Find a rhythm.'),
    ...good.flatMap(s => [K(s, 150, { wob: 0.004 }), Wt(70)]), V(true), Wt(1100), C(),
    Cap('Watch for fanning and bunching.'), ...bad.flatMap(s => [K(s, 240, { wob: 0.004 }), Wt(110)]), V(false), Wt(1100)];
}

function crosshatch(W, H) {
  const r = rect(W / 2, H / 2, W * 0.4, H * 0.5);
  const l1 = hatchStrokes(r, 45, 20), l2 = hatchStrokes(r, 135, 20);
  return [G([poly(r, 'guide')]), Cap('Finish one even layer.'),
    ...l1.flatMap(s => [K(s, 130, { wob: 0.004, p: u => 0.6 * taper(u) }), Wt(50)]), Wt(350),
    Cap('Then cross it. Two layers make a darker tone.'),
    ...l2.flatMap(s => [K(s, 130, { wob: 0.004, p: u => 0.6 * taper(u) }), Wt(50)]), V(true), Wt(1400)];
}

function angles(W, H) {
  const fs = H * 0.62, c1 = { x: W * 0.27, y: H / 2 }, c2 = { x: W * 0.73, y: H / 2 };
  const th = rad(-56), len = H * 0.42, d = { x: Math.cos(th) * len / 2, y: Math.sin(th) * len / 2 };
  const ra = { x: c1.x - d.x, y: c1.y - d.y }, rb = { x: c1.x + d.x, y: c1.y + d.y };
  const pv = { x: c2.x - d.x, y: c2.y - d.y }, tb = { x: c2.x + d.x, y: c2.y + d.y };
  const off = (g) => { const t2 = th + rad(g); return { x: pv.x + Math.cos(t2) * len, y: pv.y + Math.sin(t2) * len }; };
  const vert = [{ x: pv.x, y: pv.y }, { x: pv.x, y: pv.y - len * 0.8 }];
  return [G([poly(rect(c1.x, c1.y, fs, fs), 'frame'), poly(rect(c2.x, c2.y, fs, fs), 'frame'), ln(ra, rb, 'ref'), dot(pv, 5)]),
    Cap('Read the angle against vertical. Carry it across.'),
    Hv([ra, rb, ra, { x: ra.x, y: ra.y - len * 0.8 }, ra], 1700), Hv([ra, pv, ...vert, pv, off(0), pv], 1900),
    K([pv, off(1.2)], 520, { wob: 0.003 }), O([ln(pv, tb, 'target')]), V(true), Wt(1300), C(),
    Cap('A guess is usually off. Measure, then draw.'), K([pv, off(12)], 520, { wob: 0.003 }), O([ln(pv, tb, 'target')]), V(false), Wt(1300)];
}

function proportion(W, H) {
  const ra = { x: W * 0.28, y: H * 0.3 }, rb = { x: W * 0.72, y: H * 0.3 };
  const ta = { x: W * 0.14, y: H * 0.74 }, tb = { x: W * 0.86, y: H * 0.62 };
  const r = 1 / 3, tk = (a, b, u, h = 13) => { const m = mix(a, b, u), vx = b.x - a.x, vy = b.y - a.y, n = Math.hypot(vx, vy); return [{ x: m.x + vy / n * h, y: m.y - vx / n * h }, { x: m.x - vy / n * h, y: m.y + vx / n * h }]; };
  const rt = tk(ra, rb, r), tt = tk(ta, tb, r), hop = (a, b) => [0, 1, 2, 3].map(i => mix(a, b, i / 3)).flatMap((p, i, arr) => i ? [{ x: (arr[i - 1].x + p.x) / 2, y: (arr[i - 1].y + p.y) / 2 - 22 }, p] : [p]);
  return [G([ln(ra, rb, 'ref'), ln(rt[0], rt[1], 'ref'), dot(ra, 5, 'ref'), ln(ta, tb, 'ref'), dot(ta, 5)]),
    Cap('How many times does the short part fit? Here, three.'),
    Hv(catmullRom(hop(ra, rb), 12), 1700), Hv([rb, ta], 500), Hv(catmullRom(hop(ta, tb), 12), 1700), Hv([tb, tt[0]], 500),
    K(tt, 260), O([ln(tt[0], tt[1], 'target')]), V(true), Wt(1400), C(),
    Cap('Same proportion, not the same distance.'), K(tk(ta, tb, r * (rb.x - ra.x) / Math.hypot(tb.x - ta.x, tb.y - ta.y)), 260), O([ln(tt[0], tt[1], 'target')]), V(false), Wt(1300)];
}

function shapecopy(W, H) {
  const s = H * 0.66, c1 = { x: W * 0.27, y: H / 2 }, c2 = { x: W * 0.73, y: H / 2 };
  const sh = [[-0.34, -0.2], [0.05, -0.42], [0.4, -0.08], [0.22, 0.38], [-0.3, 0.3]];
  const at = c => sh.map(([u, v]) => ({ x: c.x + u * s, y: c.y + v * s }));
  const ref = at(c1), tg = at(c2), cross = c => [ln({ x: c.x - s / 2, y: c.y }, { x: c.x + s / 2, y: c.y }, 'frame'), ln({ x: c.x, y: c.y - s / 2 }, { x: c.x, y: c.y + s / 2 }, 'frame')];
  const acts = [G([poly(rect(c1.x, c1.y, s, s), 'frame'), poly(rect(c2.x, c2.y, s, s), 'frame'), ...cross(c1), ...cross(c2), poly(ref, 'ref')]),
    Cap('Look, then draw. One straight side at a time.')];
  tg.forEach((p, i) => {
    const q = tg[(i + 1) % tg.length], jit = () => (Math.random() - 0.5) * 7;
    acts.push(Hv([i ? tg[i] : ref[0], ref[i], ref[(i + 1) % ref.length]], 620), Hv([ref[(i + 1) % ref.length], p], 380),
      K([{ x: p.x + jit(), y: p.y + jit() }, { x: q.x + jit(), y: q.y + jit() }], 330, { wob: 0.004 }));
  });
  acts.push(Cap('Then check it against the original.'), O([poly(tg, 'target')]), V(true), Wt(1700));
  return acts;
}

function perspective(W, H) {
  const vp = { x: W * 0.88, y: H * 0.46 }, xm = W * 0.42;
  const thr = (y, x) => ({ x, y: vp.y + (y - vp.y) * (x - vp.x) / (xm - vp.x) });
  const l1 = [thr(H * 0.24, W * 0.2), thr(H * 0.24, W * 0.5)], l2 = [thr(H * 0.7, W * 0.2), thr(H * 0.7, W * 0.5)];
  const d = thr(H * 0.5, W * 0.12), end = mix(d, vp, 0.62);
  const par = { x: d.x + (l1[1].x - l1[0].x) * 1.5, y: d.y + (l1[1].y - l1[0].y) * 1.5 };
  const ext = [ln(l1[1], vp, 'target'), ln(l2[1], vp, 'target'), dot(vp, 4, 'target')];
  return [G([ln(l1[0], l1[1], 'ref'), ln(l2[0], l2[1], 'ref'), dot(d, 5)]), Cap('Edges that are parallel in space aim at one point.'),
    Hv([l1[0], vp], 900), Hv([vp, l2[0], vp], 1300), O(ext), Hv([vp, d, end, d], 1500),
    K([d, end], 560, { wob: 0.002 }), O([ln(end, vp, 'target')]), V(true), Wt(1400), C(),
    Cap('Parallel on the page looks wrong in depth.'), K([d, par], 560, { wob: 0.002 }), O([...ext, ln(d, vp, 'target')]), V(false), Wt(1400)];
}

function notan(W, H) {
  const lay = notanLayout(W, H), sc = makeScene('hills', 20261218, 5);
  const r = lay.ref, t = lay.tgt, frame = q => poly([{ x: q.x, y: q.y }, { x: q.x + q.w, y: q.y }, { x: q.x + q.w, y: q.y + q.h }, { x: q.x, y: q.y + q.h }], 'guide');
  const ref = { type: 'raster', rect: r, w: GW, h: GH, rgba: greyRGBA(sc.vals) };
  const scrub = mask => scribble(mask, GW, GH, t, lay.brush).map(q => K([q.a, q.b], 55, { p: 0.85, w: lay.brush }));
  // the common mistake: copying every value step as dark, so the design turns to mud
  const mud = new Uint8Array(GW * GH); sc.vals.forEach((v, i) => { mud[i] = v < 0.75 ? 1 : 0; });
  const truth = { type: 'raster', rect: t, w: GW, h: GH, rgba: maskRGBA(sc.dark, [43, 108, 176, 70]) };
  return [G([ref, frame(r), frame(t)]), Cap('Squint until the detail goes. Which big shapes are darker than middle grey?'),
    Hv([{ x: r.x + r.w * 0.1, y: r.y + r.h * 0.62 }, { x: r.x + r.w * 0.9, y: r.y + r.h * 0.58 }, { x: r.x + r.w * 0.5, y: r.y + r.h * 0.3 }], 1800),
    Cap('Scrub them in flat. Two values only.'), ...scrub(sc.dark), O([truth]), V(true), Wt(1500), C(),
    Cap('Making the middle greys dark too turns the design to mud.'), ...scrub(mud), O([truth]), V(false), Wt(1500)];
}

export const DEMOS = { notan, lines, ellipses, curves, weight, hatching, crosshatch, angles, proportion, shapecopy, perspective };

// Drop-in drills get the same building blocks for their demos.
import { DRILLS } from '../drills/index.js';
export const KIT = { G, Cap, Hv, K, O, V, Wt, C, dot, ln, poly, rect, mix, ink, taper, rad, ell };
for (const d of DRILLS) if (!DEMOS[d.exercise.id] && d.demo) DEMOS[d.exercise.id] = (W, H) => d.demo(W, H, KIT);

// ---------------------------------------------------------------- free-study demos
// Authored on a 100 × 62.5 grid. Each shows the order of construction: big shapes
// first, then what sits on them (artists start global; beginners start with details).
function scene(W, H) {
  const P = (x, y) => ({ x: x * W / 100, y: y * H / 62.5 });
  const cv = (...c) => catmullRom(c.map(([x, y]) => P(x, y)), 14);
  const pl = (...c) => c.map(([x, y]) => P(x, y));
  const oval = (cx, cy, a, b, rot = 0, laps = 1.08) => ell({ cx: cx * W / 100, cy: cy * H / 62.5, a: a * W / 100, b: b * H / 62.5, rot }, -2, -2 + laps * 2 * Math.PI, 70);
  return { P, cv, pl, oval };
}
const light = u => 0.4 * taper(u), heavy = u => 0.45 + 0.5 * taper(u);

const PROMPT_DEMOS = {
  figure(W, H) {
    const { cv, pl, oval } = scene(W, H);
    return [Cap('Line of action first: one curve from head to hip.'), K(cv([53, 13], [48, 22], [52, 30], [49, 37]), 600), Wt(250),
      Cap('Shoulders and hips tilt against each other.'), K(pl([40, 20], [58, 16]), 300), K(pl([43, 35], [56, 38]), 300), Wt(250),
      Cap('Then the legs. Only then a head.'), K(cv([45, 36], [41, 46], [43, 57]), 450), K(cv([55, 38], [60, 47], [58, 57]), 450),
      K(oval(54, 9, 3, 3.8, 0.2), 500, { p: light }), Wt(1800)];
  },
  bird(W, H) {
    const { cv, pl, oval } = scene(W, H);
    return [Cap('An egg for the body.'), K(oval(46, 33, 16, 10.5, -0.45), 800, { p: light }), Wt(200),
      Cap('A ball for the head.'), K(oval(65, 18, 6, 5.8, 0), 550, { p: light }), Wt(200),
      Cap('Join them. Then beak, tail, legs.'), K(cv([60, 15], [56, 20], [52, 24]), 300), K(cv([67, 23], [63, 28], [58, 33]), 300),
      K(pl([70.5, 17], [77, 19.5], [70.5, 21]), 300), K(cv([33, 38], [25, 44], [17, 47]), 300), K(cv([34, 41], [27, 47], [21, 51]), 300),
      K(pl([44, 43], [44, 50]), 160), K(pl([50, 43], [50, 50]), 160), K(cv([10, 52], [40, 50], [70, 51], [92, 49]), 500, { p: heavy }),
      K(oval(66.5, 17, 0.5, 0.5, 0, 1.6), 140, { p: 0.9 }), Wt(1800)];
  },
  hills(W, H) {
    const { cv, pl } = scene(W, H);
    return [Cap('Far away: pale, plain.'), K(cv([2, 22], [20, 16], [40, 20], [62, 14], [80, 19], [98, 17]), 800, { p: 0.12 }), Wt(250),
      Cap('Middle: a little darker.'), K(cv([2, 33], [18, 27], [36, 32], [58, 26], [78, 33], [98, 29]), 800, { p: 0.42 }), Wt(250),
      Cap('Near: dark, and the only place for detail.'), K(cv([2, 48], [22, 40], [44, 46], [66, 41], [98, 50]), 800, { p: 0.92 }),
      ...[[12, 46], [16, 45], [20, 44], [50, 47], [54, 46.5], [58, 46], [80, 47], [84, 48]].map(([x, y]) => K(pl([x, y], [x - 2, y + 7]), 110, { p: 0.7 })), Wt(1800)];
  },
  fish(W, H) {
    const { cv } = scene(W, H);
    return [Cap('One line. Do not lift the pen.'),
      K(cv([18, 18], [24, 26], [31, 31], [44, 22], [60, 20], [74, 26], [80, 31], [74, 37], [60, 42], [44, 40], [31, 31], [24, 37], [18, 45], [19, 31], [18, 18]), 2600, { p: u => 0.35 + 0.3 * Math.sin(u * 9) ** 2 }), Wt(1800)];
  },
  leaf(W, H) {
    const { cv, P } = scene(W, H);
    const mid = t => { const x = 20 + 62 * t, y = 50 - 34 * t + 3 * Math.sin(Math.PI * t); return [x, y]; };
    const veins = [0.22, 0.38, 0.54, 0.7].flatMap(t => { const [x, y] = mid(t), k = 1 - t * 0.5; return [[[x, y], [x + 5 * k, y - 8 * k], [x + 12 * k, y - 12 * k]], [[x, y], [x + 8 * k, y + 1 * k], [x + 15 * k, y + 5 * k]]]; });
    return [Cap('The outline, lightly.'), K(cv([20, 50], [34, 26], [58, 12], [82, 16]), 600, { p: light }), K(cv([20, 50], [44, 50], [70, 36], [82, 16]), 600, { p: light }), Wt(200),
      Cap('Veins: thick at the stem, thin at the tip.'), K(cv(mid(0), mid(0.33), mid(0.66), mid(1)), 600, { p: u => 0.95 - 0.8 * u }),
      ...veins.map(v => K(cv(...v), 220, { p: u => 0.6 - 0.5 * u })), Wt(1800)];
  },
  head(W, H) {
    const { cv, oval } = scene(W, H);
    return [Cap('A ball.'), K(oval(47, 25, 17, 17, 0), 900, { p: light }), Wt(200),
      Cap('Slice the side off.'), K(oval(37, 26, 6.5, 11, 0.12), 600, { p: light }), Wt(200),
      Cap('Brow line and centre line wrap around it.'), K(cv([37, 21], [48, 23], [58, 22], [63.5, 19]), 420), K(cv([55, 9], [59, 18], [60, 30], [58, 41]), 420), Wt(200),
      Cap('Drop the jaw from the slice to the chin.'), K(cv([38, 37], [42, 47], [52, 55], [58, 54]), 450), K(cv([58, 54], [62, 48], [63, 40], [62.5, 30]), 400), Wt(1800)];
  },
  cat(W, H) {
    const { cv, pl, oval } = scene(W, H);
    return [Cap('One curve runs through the whole body.'), K(cv([28, 40], [36, 24], [56, 19], [74, 28], [80, 42]), 800, { p: heavy }), Wt(250),
      Cap('Hang the rest on it. Stop at ten strokes.'), K(oval(27, 41, 7.5, 6.5, 0.1), 520), K(pl([21.5, 35.5], [22, 28], [26, 34]), 200), K(pl([28.5, 34], [32, 28], [33, 35.5]), 200),
      K(cv([80, 42], [78, 50], [62, 52], [42, 50], [36, 47]), 650), K(cv([34, 49], [52, 50.5], [74, 49]), 420, { p: light }),
      K(cv([23, 41], [25, 42.5], [27, 41]), 130), K(cv([29, 41], [31, 42.5], [33, 41]), 130), Wt(1800)];
  },
  mug(W, H) {
    const { cv } = scene(W, H);
    return [Cap('One continuous line. Let it wander, do not correct it.'),
      K(cv([30, 16], [46, 11], [62, 16], [46, 21], [30, 16], [31, 34], [33, 48], [46, 52], [59, 48], [61, 34], [62, 22], [70, 20], [76, 30], [72, 41], [61, 40]), 3000, { p: u => 0.35 + 0.28 * Math.sin(u * 11) ** 2, wob: 0.003 }), Wt(1800)];
  },
  rock(W, H) {
    const { pl } = scene(W, H);
    const hatch = [[54, 30, 60, 22], [56, 35, 66, 22], [58, 40, 71, 25], [60, 45, 74, 29], [63, 48, 76, 34], [67, 49, 76, 40]];
    return [Cap('Flat planes, as if it were carved.'), K(pl([24, 49], [29, 28], [45, 15], [64, 19], [77, 36], [73, 50], [24, 49]), 1500), Wt(200),
      K(pl([45, 15], [51, 33]), 260), K(pl([51, 33], [29, 28]), 260), K(pl([51, 33], [58, 50]), 260), Wt(200),
      Cap('Shade only the planes that face away from the light.'), ...hatch.map(([a, b, c, d]) => K(pl([a, b], [c, d]), 130, { p: 0.5 })), Wt(1800)];
  },
  tree(W, H) {
    const { P, pl } = scene(W, H);
    const rows = [];
    for (let y = 9, i = 0; y <= 37; y += 1.4, i++) {
      const u = (y - 23) / 14, half = 21 * Math.sqrt(Math.max(0.05, 1 - u * u)) * (1 + 0.14 * Math.sin(y * 1.7));
      const cx = 50 + 3 * Math.sin(y * 0.6);
      rows.push(i % 2 ? [cx + half, y] : [cx - half, y], i % 2 ? [cx - half, y + 0.7] : [cx + half, y + 0.7]);
    }
    return [Cap('No outline. Scrub in the whole shape as one dark mass.'), K(rows.map(([x, y]) => P(x, y)), 2800, { p: 0.95, wob: 0.0008 }), Wt(200),
      K(pl([48, 36], [47.5, 56]), 220, { p: 1 }), K(pl([50, 36], [50, 56]), 220, { p: 1 }), K(pl([52, 36], [52.5, 56]), 220, { p: 1 }),
      Cap('Squint: if the silhouette reads, the tree reads.'), K(pl([30, 56.5], [72, 56]), 300, { p: 0.4 }), Wt(1900)];
  },
};
export function promptDemo(id) { return PROMPT_DEMOS[id] || null; }
