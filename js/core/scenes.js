// Procedural reference scenes for value-design (notan) work. Pure data, no DOM.
// A scene is a stack of flat-valued shapes painted back to front on a GW × GH grid.
// Each shape is designed as part of the light or the dark mass; how far its value
// sits from middle grey is what makes the judgment easy or hard.

export const GW = 96, GH = 60, ASPECT = GW / GH; // 1.6

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Shape tests in unit coordinates: x, y in 0..1, y down; circles corrected for aspect.
const below = f => (x, y) => y > f(x);
const ridge = (R, base, amp) => {
  const p = [R() * 6.28, R() * 6.28], k = [2 + R() * 3, 5 + R() * 5];
  return x => base + amp * (0.65 * Math.sin(k[0] * x + p[0]) + 0.35 * Math.sin(k[1] * x + p[1]));
};
const disc = (cx, cy, r) => (x, y) => ((x - cx) * ASPECT) ** 2 + (y - cy) ** 2 < r * r;
const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const box = (x0, y0, x1, y1) => (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
const any = (...fs) => (x, y) => fs.some(f => f(x, y));
const tri = (ax, ay, bx, by, cx, cy) => (x, y) => {
  const s = (px, py, qx, qy) => (x - qx) * (py - qy) - (px - qx) * (y - qy);
  const d1 = s(ax, ay, bx, by), d2 = s(bx, by, cx, cy), d3 = s(cx, cy, ax, ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const tree = (R, x, ground, h) => {
  const w = h * 0.36, parts = [box(x - h * 0.02, ground - h * 0.42, x + h * 0.02, ground + 0.02)];
  for (let i = 0; i < 6; i++) parts.push(disc(x + (R() - 0.5) * w * 0.9 / ASPECT * 1.6, ground - h * (0.5 + R() * 0.38), h * (0.16 + R() * 0.1)));
  return any(...parts);
};

// Each kind returns layers {role:'L'|'D', test, opt}; opt layers appear more at higher levels.
const KINDS = {
  hills(R) {
    const far = ridge(R, 0.38, 0.06), mid = ridge(R, 0.55, 0.05), near = ridge(R, 0.72, 0.04);
    const tx = 0.2 + R() * 0.6;
    return [
      { role: 'L', test: () => true },
      { role: 'L', test: below(far) },
      { role: 'D', test: below(mid) },
      { role: 'L', test: below(near), opt: true },
      { role: 'D', test: tree(R, tx, near(tx), 0.42) },
      { role: 'D', test: tree(R, tx + 0.09, near(tx + 0.09), 0.26), opt: true },
    ];
  },
  lake(R) {
    const px = 0.3 + R() * 0.4, ph = 0.18 + R() * 0.1, shore = 0.6;
    const mtn = (x, y) => y < shore && y > ph + Math.abs(x - px) * 1.15 * (0.85 + 0.3 * Math.sin(x * 23));
    const refl = (x, y) => y > shore && mtn(x, 2 * shore - y);
    const bank = ridge(R, 0.86, 0.035);
    return [
      { role: 'L', test: () => true },
      { role: 'D', test: mtn },
      { role: 'L', test: (x, y) => mtn(x, y) && y < ph + 0.08 + Math.abs(x - px) * 0.3, opt: true },
      { role: 'L', test: (x, y) => y > shore },
      { role: 'D', test: refl, opt: true },
      { role: 'D', test: below(bank) },
    ];
  },
  barn(R) {
    const bx = 0.16 + R() * 0.38, bw = 0.3, eave = 0.4, base = 0.7;
    const tx = bx > 0.45 ? 0.2 : 0.78;
    return [
      { role: 'L', test: () => true },
      { role: 'L', test: (x, y) => y > 0.6 },
      { role: 'D', test: box(bx, eave, bx + bw, base) },
      { role: 'D', test: tri(bx - 0.02, eave, bx + bw / 2, eave - 0.18, bx + bw + 0.02, eave) },
      { role: 'L', test: box(bx + bw * 0.4, base - 0.12, bx + bw * 0.6, base), opt: true },
      { role: 'D', test: tree(R, tx, 0.64, 0.4), opt: true },
      { role: 'D', test: (x, y) => y > 0.86 + 0.02 * Math.sin(x * 9), opt: true },
    ];
  },
  still(R) {
    const vx = 0.3 + R() * 0.15, table = 0.64;
    return [
      { role: 'L', test: () => true },
      { role: 'D', test: (x, y) => y > table },
      { role: 'L', test: (x, y) => y > table && y < table + 0.05, opt: true },
      { role: 'D', test: any(oval(vx, table - 0.12, 0.08, 0.16), box(vx - 0.025, table - 0.42, vx + 0.025, table - 0.2)) },
      { role: 'L', test: oval(vx + 0.27, table - 0.04, 0.07, 0.11) },
      { role: 'L', test: oval(vx + 0.4, table - 0.03, 0.05, 0.08), opt: true },
      { role: 'D', test: oval(vx + 0.33, table + 0.07, 0.12, 0.03), opt: true },
    ];
  },
  shore(R) {
    const fx = 0.25 + R() * 0.5, sea = 0.4 + R() * 0.06, sand = sea + 0.2;
    return [
      { role: 'L', test: () => true },
      { role: 'D', test: (x, y) => y > sea },
      { role: 'L', test: (x, y) => y > sand + 0.03 * Math.sin(x * 7) },
      { role: 'D', test: any(disc(fx, sand - 0.02, 0.06), oval(fx, sand + 0.16, 0.065, 0.16), box(fx - 0.045, sand + 0.24, fx + 0.045, sand + 0.36)) },
      { role: 'D', test: oval(fx + 0.15, sand + 0.36, 0.14, 0.03), opt: true },
      { role: 'L', test: oval(0.75, 0.2, 0.14, 0.05), opt: true },
    ];
  },
};
export const SCENE_KINDS = Object.keys(KINDS);

// level 0..10 → how many optional shapes appear, how close values sit to middle grey,
// how much texture noise hides the flat shapes.
export function makeScene(kind, seed, level) {
  const R = rng(seed), f = Math.max(0, Math.min(1, level / 10));
  const layers = KINDS[kind](R).filter(l => !l.opt || R() < 0.2 + 0.8 * f);
  layers.forEach(l => {
    const margin = Math.max(0.1, 0.42 - f * (0.16 + 0.2 * R())); // distance from middle grey
    l.v = l.role === 'L' ? 0.5 + margin : 0.5 - margin;
  });
  // make neighbouring same-role layers differ a little, so they read as separate shapes
  layers.forEach((l, i) => { if (i) l.v += (R() - 0.5) * 0.08; l.v = Math.max(0.04, Math.min(0.96, l.v)); });
  const vals = new Float32Array(GW * GH), dark = new Uint8Array(GW * GH);
  const noise = 0.015 + 0.06 * f, ph = [R() * 9, R() * 9, R() * 9];
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + 0.5) / GW, y = (j + 0.5) / GH;
    let top = layers[0];
    for (const l of layers) if (l.test(x, y)) top = l;
    const n = noise * (Math.sin(x * 31 + ph[0]) * Math.sin(y * 27 + ph[1]) + 0.5 * Math.sin((x + y) * 71 + ph[2]));
    vals[j * GW + i] = Math.max(0, Math.min(1, top.v + n));
    dark[j * GW + i] = top.role === 'D' ? 1 : 0;
  }
  return { kind, seed, level, vals, dark, w: GW, h: GH };
}

// RGBA for a grey-value grid (for raster guide prims).
export function greyRGBA(vals) {
  const out = new Uint8ClampedArray(vals.length * 4);
  for (let i = 0; i < vals.length; i++) {
    const g = Math.round(28 + 222 * vals[i]); // ink to paper, not pure black/white
    out[4 * i] = g; out[4 * i + 1] = Math.round(g * 0.985); out[4 * i + 2] = Math.round(g * 0.95); out[4 * i + 3] = 255;
  }
  return out;
}
export function maskRGBA(mask, rgba) {
  const out = new Uint8ClampedArray(mask.length * 4);
  for (let i = 0; i < mask.length; i++) if (mask[i]) out.set(rgba, 4 * i);
  return out;
}

// Downsample a fine mask to a coarse one by majority.
export function coarse(mask, w, h, k) {
  const cw = Math.floor(w / k), ch = Math.floor(h / k), out = new Uint8Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    let s = 0;
    for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += mask[(j * k + b) * w + i * k + a];
    out[j * cw + i] = s * 2 >= k * k ? 1 : 0;
  }
  return { mask: out, w: cw, h: ch };
}

// Scribble strokes (boustrophedon rows) that fill a mask inside rect, for demos and tests.
export function scribble(mask, w, h, rect, brush) {
  const rows = Math.max(1, Math.round(rect.h / (brush * 0.8)));
  const strokes = [];
  for (let r = 0; r < rows; r++) {
    const yy = (r + 0.5) / rows, j = Math.min(h - 1, Math.floor(yy * h));
    let i = 0;
    while (i < w) {
      while (i < w && !mask[j * w + i]) i++;
      const s = i;
      while (i < w && mask[j * w + i]) i++;
      if (i > s) strokes.push({ r, a: { x: rect.x + (s / w) * rect.w + brush * 0.3, y: rect.y + yy * rect.h }, b: { x: rect.x + (i / w) * rect.w - brush * 0.3, y: rect.y + yy * rect.h } });
    }
  }
  return strokes;
}
