// Drawing surface: captures Apple Pencil / pen / mouse / touch strokes with
// pressure, tilt and timestamps (the same fields PencilKit records), and draws
// guides, ink and feedback. Coordinates are CSS pixels of the canvas.

const INK = '#23211d';
const STYLE = {
  ghost: { stroke: 'rgba(35,33,29,0.13)', width: 2, fill: 'rgba(35,33,29,0.07)' },
  guide: { stroke: 'rgba(181,83,45,0.75)', width: 1.5, fill: 'rgba(181,83,45,0.85)' },
  target: { stroke: 'rgba(43,108,176,0.85)', width: 2, fill: 'rgba(43,108,176,0.18)', dash: [6, 5] },
  ref: { stroke: 'rgba(35,33,29,0.82)', width: 2.2, fill: 'rgba(35,33,29,0.82)' },
  frame: { stroke: 'rgba(35,33,29,0.2)', width: 1.2, fill: 'rgba(35,33,29,0.2)' },
  thumb: { stroke: 'rgba(35,33,29,0.75)', width: 1.1, fill: 'rgba(35,33,29,0.75)' },
};

export class Pad {
  constructor(canvas, opts = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts;
    this.strokes = [];
    this.active = null;
    this.guides = [];
    this.feedback = null; // {overlay, pointDev}
    this.enabled = true;
    this.brush = null; // broad-brush width for mass drawing (notan), else null
    this.penSeen = !!opts.penSeen;
    this._raf = 0;
    this._bind();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement || canvas);
  }

  get W() { return this.c.clientWidth; }
  get H() { return this.c.clientHeight; }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.c.clientWidth, h = this.c.clientHeight;
    if (!w || !h) return;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  _pt(e, r) {
    const isPen = e.pointerType === 'pen';
    return {
      x: e.clientX - r.left, y: e.clientY - r.top,
      p: isPen ? (e.pressure || 0.01) : 0.5,
      tx: e.tiltX || 0, ty: e.tiltY || 0,
      t: e.timeStamp, type: e.pointerType,
    };
  }

  _bind() {
    const c = this.c;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => {
      if (!this.enabled) { this.opts.onTapWhileDisabled?.(); return; }
      if (e.pointerType === 'pen' && !this.penSeen) { this.penSeen = true; this.opts.onPen?.(); }
      if (e.pointerType === 'touch' && this.penSeen) return; // palm rejection once a pen is in use
      if (this.active && e.pointerId !== this._pid) return; // a second contact never interrupts a stroke
      if (e.button > 0) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ }
      const r = c.getBoundingClientRect();
      this.active = [this._pt(e, r)];
      this._pid = e.pointerId;
      this.opts.onStrokeStart?.();
      this.request();
    });
    c.addEventListener('pointermove', e => {
      if (!this.active || e.pointerId !== this._pid) return;
      const r = c.getBoundingClientRect();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) this.active.push(this._pt(ev, r));
      this.request();
    });
    const end = e => {
      if (!this.active || e.pointerId !== this._pid) return;
      const s = this.active; this.active = null;
      if (s.length >= 2) { this.strokes.push(s); this.opts.onStrokeEnd?.(s); }
      this.request();
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    c.addEventListener('contextmenu', e => e.preventDefault());
  }

  clear() { this.strokes = []; this.active = null; this.feedback = null; this.draw(); }
  undo() { this.strokes.pop(); this.draw(); }
  setGuides(g) { this.guides = g || []; this.draw(); }
  setFeedback(f) { this.feedback = f; this.draw(); }

  request() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this.draw(); });
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.brushW = null;
    for (const g of this.guides) drawPrim(ctx, g);
    if (this.feedback) for (const g of this.feedback.overlay || []) if (g.type !== 'raster') drawPrim(ctx, g);
    const fbLast = this.feedback?.pointDev ? this.strokes.length - 1 : -1;
    ctx.brushW = this.brush;
    this.strokes.forEach((s, i) => drawStroke(ctx, s, i === fbLast ? this.feedback.pointDev : null));
    if (this.active) drawStroke(ctx, this.active, null);
    ctx.brushW = null;
    // feedback rasters go over the ink so you can see what you missed
    if (this.feedback) for (const g of this.feedback.overlay || []) if (g.type === 'raster') drawPrim(ctx, g);
  }

  // Render all strokes onto a small JPEG for the sketchbook.
  thumbnail(maxW = 360, prims = []) {
    const k = maxW / this.W;
    const off = document.createElement('canvas');
    off.width = maxW; off.height = Math.round(this.H * k);
    const o = off.getContext('2d');
    o.fillStyle = '#fbf8f1'; o.fillRect(0, 0, off.width, off.height);
    o.scale(k, k);
    o.brushW = this.brush;
    for (const s of this.strokes) drawStroke(o, s, null);
    o.brushW = null;
    for (const g of prims) drawPrim(o, g);
    return off.toDataURL('image/jpeg', 0.78);
  }
}

function devColor(d) {
  // 0 = on target (green) → 1 = 3× criterion (red)
  const x = Math.max(0, Math.min(1, d));
  const h = 120 - 115 * x;
  return `hsl(${h},55%,${38 + 6 * x}%)`;
}

export function drawStroke(ctx, s, pointDev, color) {
  const k = ctx.lwScale || 1;
  if (s.length < 2) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const pen = s[0].type === 'pen';
  let cum = [0];
  if (pointDev) {
    for (let i = 1; i < s.length; i++) cum.push(cum[i - 1] + Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y));
  }
  const total = cum[cum.length - 1] || 1;
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1], b = s[i];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = ctx.brushW ? ctx.brushW * (pen ? 0.75 + 0.4 * b.p : 1) : (pen ? 0.6 + 4.2 * Math.pow(b.p, 1.2) : 2.4) * k;
    if (pointDev) {
      const k = Math.round((cum[i] / total) * (pointDev.length - 1));
      ctx.strokeStyle = devColor(pointDev[k]);
      ctx.lineWidth += 1;
    } else ctx.strokeStyle = color || INK;
    ctx.stroke();
  }
}

export function drawPrim(ctx, g) {
  const st = STYLE[g.style] || STYLE.guide;
  ctx.save();
  const k = ctx.lwScale || 1;
  ctx.strokeStyle = st.stroke; ctx.lineWidth = st.width * k; ctx.fillStyle = st.fill;
  ctx.setLineDash((st.dash || []).map(d => d * k));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (g.type) {
    case 'line':
      ctx.beginPath(); ctx.moveTo(g.a.x, g.a.y); ctx.lineTo(g.b.x, g.b.y); ctx.stroke(); break;
    case 'dot':
      ctx.beginPath(); ctx.arc(g.p.x, g.p.y, (g.r || 5) * Math.sqrt(k), 0, 2 * Math.PI); ctx.fillStyle = st.stroke; ctx.fill(); break;
    case 'ellipse':
      ctx.beginPath(); ctx.ellipse(g.e.cx, g.e.cy, g.e.a, g.e.b, g.e.rot, 0, 2 * Math.PI); ctx.stroke(); break;
    case 'polyline':
    case 'polygon':
      ctx.beginPath(); g.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      if (g.type === 'polygon') ctx.closePath();
      ctx.stroke(); break;
    case 'raster': {
      if (!g._cv) {
        g._cv = document.createElement('canvas'); g._cv.width = g.w; g._cv.height = g.h;
        g._cv.getContext('2d').putImageData(new ImageData(g.rgba, g.w, g.h), 0, 0);
      }
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(g._cv, g.rect.x, g.rect.y, g.rect.w, g.rect.h);
      break;
    }
    case 'band': {
      const { pts, widths } = g, L = [], R = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
        const nx = -dy / n, ny = dx / n, w = widths[i] / 2;
        L.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w });
        R.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
      }
      ctx.beginPath();
      [...L, ...R.reverse()].forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath(); ctx.fill();
      if (g.style === 'target') ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
