// Pure geometry helpers. No DOM. Points are {x, y, p, t, ...}.

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function pathLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
  return L;
}

// Resample a polyline to n points evenly spaced by arc length (keeps p and t, interpolated).
export function resample(pts, n) {
  if (pts.length === 0) return [];
  if (pts.length === 1 || n < 2) return Array.from({ length: Math.max(n, 1) }, () => ({ ...pts[0] }));
  const L = pathLength(pts);
  if (L === 0) return Array.from({ length: n }, () => ({ ...pts[0] }));
  const step = L / (n - 1);
  const out = [{ ...pts[0] }];
  let acc = 0, i = 1, prev = pts[0];
  let target = step;
  while (out.length < n - 1 && i < pts.length) {
    const cur = pts[i];
    const d = dist(prev, cur);
    if (acc + d >= target && d > 0) {
      const f = (target - acc) / d;
      const q = {
        x: prev.x + f * (cur.x - prev.x),
        y: prev.y + f * (cur.y - prev.y),
        p: (prev.p ?? 0.5) + f * ((cur.p ?? 0.5) - (prev.p ?? 0.5)),
        t: (prev.t ?? 0) + f * ((cur.t ?? 0) - (prev.t ?? 0)),
      };
      out.push(q);
      // continue from the interpolated point on the same segment
      acc = 0; prev = q; target = step;
    } else {
      acc += d; prev = cur; i++;
    }
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out;
}

export function pointSegDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const L2 = vx * vx + vy * vy;
  let u = L2 ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2 : 0;
  u = Math.max(0, Math.min(1, u));
  return Math.hypot(p.x - (a.x + u * vx), p.y - (a.y + u * vy));
}

export function distToPolyline(p, poly) {
  let best = Infinity;
  for (let i = 1; i < poly.length; i++) {
    const d = pointSegDist(p, poly[i - 1], poly[i]);
    if (d < best) best = d;
  }
  return best;
}

// Perpendicular distance to the infinite line through a, b.
export function lineDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const L = Math.hypot(vx, vy) || 1;
  return Math.abs(vx * (p.y - a.y) - vy * (p.x - a.x)) / L;
}

// Moving-average smoothing over a resampled stroke.
export function smooth(pts, k = 3) {
  return pts.map((_, i) => {
    let sx = 0, sy = 0, c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(pts.length - 1, i + k); j++) {
      sx += pts[j].x; sy += pts[j].y; c++;
    }
    return { x: sx / c, y: sy / c };
  });
}

// High-frequency wobble: RMS distance between a stroke and its smoothed self,
// as a fraction of stroke length. Independent of the target, so it measures
// line quality (confidence) rather than accuracy.
export function wobble(pts) {
  const r = resample(pts, 96);
  const s = smooth(r, 4);
  let ss = 0;
  for (let i = 4; i < r.length - 4; i++) ss += (r[i].x - s[i].x) ** 2 + (r[i].y - s[i].y) ** 2;
  const rms = Math.sqrt(ss / Math.max(1, r.length - 8));
  return rms / (pathLength(pts) || 1);
}

export function duration(pts) {
  if (pts.length < 2) return 0;
  return (pts[pts.length - 1].t - pts[0].t) / 1000; // seconds
}

// Catmull-Rom spline through control points, `per` samples per segment.
export function catmullRom(ctrl, per = 40) {
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push({ ...ctrl[ctrl.length - 1] });
  return out;
}

// Ellipse e = {cx, cy, a, b, rot}. Returns point in the ellipse's normalized frame.
export function ellipseFrame(p, e) {
  const dx = p.x - e.cx, dy = p.y - e.cy;
  const c = Math.cos(e.rot), s = Math.sin(e.rot);
  return { u: (dx * c + dy * s) / e.a, v: (-dx * s + dy * c) / e.b };
}

// Normalized radius (1 = on the ellipse).
export function ellipseRadial(p, e) {
  const { u, v } = ellipseFrame(p, e);
  return Math.hypot(u, v);
}

export function ellipsePoint(e, th) {
  const c = Math.cos(e.rot), s = Math.sin(e.rot);
  const x = e.a * Math.cos(th), y = e.b * Math.sin(th);
  return { x: e.cx + x * c - y * s, y: e.cy + x * s + y * c };
}

// Total angular sweep (radians) of a stroke around the ellipse centre, unwrapped.
export function ellipseSweep(pts, e) {
  let total = 0, prev = null;
  for (const p of pts) {
    const { u, v } = ellipseFrame(p, e);
    const th = Math.atan2(v, u);
    if (prev !== null) {
      let d = th - prev;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      total += d;
    }
    prev = th;
  }
  return Math.abs(total);
}

export function mean(a) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; }
export function sd(a) {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}

// Smallest signed difference between two line orientations (mod 180°), in degrees.
export function orientDiff(a, b) {
  let d = ((a - b) % 180 + 180) % 180;
  if (d > 90) d -= 180;
  return d;
}

export const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));
