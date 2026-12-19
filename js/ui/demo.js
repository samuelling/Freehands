// Plays a demo script (core/demos.js) on a canvas at any size, looping.
import { DEMO_W, DEMO_H } from '../core/demos.js';
import { drawPrim, drawStroke } from './pad.js';

const OK = '#3f7a45', BAD = '#b23a2e', INK = '#23211d';
const ease = u => u * u * (3 - 2 * u); // strokes speed up and slow down, like a hand

export class DemoPlayer {
  constructor(canvas, make, opts = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.make = make; this.opts = opts;
    this.raf = 0; this.running = false;
    this._ro = new ResizeObserver(() => this.fit());
    this._ro.observe(canvas);
    this.restart();
    this.fit();
    if (opts.autoplay !== false) this.start();
  }
  fit() {
    const w = this.c.clientWidth, h = this.c.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    this.scale = Math.min(w / DEMO_W, h / DEMO_H);
    this.ox = (w - DEMO_W * this.scale) / 2; this.oy = (h - DEMO_H * this.scale) / 2;
    this.dpr = dpr;
    this.render();
  }
  restart() {
    this.acts = this.make(DEMO_W, DEMO_H);
    this.i = 0; this.t = 0; this.entered = -1;
    this.guides = []; this.overlay = []; this.ink = []; this.cur = null; this.pen = null; this.verdict = null; this.batch = 0;
  }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(n => this.tick(n)); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this._ro.disconnect(); }
  // Advance the clock by ms (also used by tests to step deterministically).
  advance(ms) {
    this.t += ms;
    for (;;) {
      const a = this.acts[this.i];
      if (!a) { if (this.t > 500) { this.restart(); continue; } break; }
      if (this.entered !== this.i) { this.entered = this.i; this.enter(a); }
      const dur = a.ms || 0;
      if (this.t < dur) { this.frac = this.t / dur; break; }
      this.t -= dur; this.leave(a); this.i++;
    }
  }
  tick(now) {
    if (!this.running) return;
    this.advance(Math.min(100, now - this.last) * (this.opts.speed || 1)); this.last = now;
    this.render();
    this.raf = requestAnimationFrame(n => this.tick(n));
  }
  enter(a) {
    switch (a.t) {
      case 'guides': this.guides = a.g; break;
      case 'cap': this.opts.onCaption?.(a.text); break;
      case 'overlay': this.overlay.push(...a.prims); break;
      case 'verdict': this.verdict = a.ok; this.ink.forEach(s => { if (s.batch === this.batch && !s.w) s.tint = a.ok ? OK : BAD; }); this.opts.onVerdict?.(a.ok); break;
      case 'clear': this.ink = []; this.overlay = []; this.verdict = null; this.batch++; this.pen = null; break;
      case 'stroke': case 'hover': this.cur = a; this.frac = 0; break;
    }
  }
  leave(a) {
    if (a.t === 'stroke') { this.ink.push({ pts: a.pts, batch: this.batch, w: a.w }); this.pen = { ...a.pts[a.pts.length - 1], down: false }; this.cur = null; }
    if (a.t === 'hover') { this.pen = { ...a.pts[a.pts.length - 1], down: false }; this.cur = null; }
  }
  render() {
    const ctx = this.ctx, s = this.scale;
    if (!s) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.c.clientWidth, this.c.clientHeight);
    ctx.setTransform(this.dpr * s, 0, 0, this.dpr * s, this.dpr * this.ox, this.dpr * this.oy);
    ctx.lwScale = s < 0.7 ? Math.min(2.4, 1 / Math.pow(s, 0.75)) : 1;
    const k = ctx.lwScale;
    ctx.brushW = null;
    for (const g of this.guides) drawPrim(ctx, g);
    for (const s2 of this.ink) { ctx.brushW = s2.w || null; drawStroke(ctx, s2.pts, null, s2.tint); }
    ctx.brushW = null;
    for (const g of this.overlay) drawPrim(ctx, g);
    let pen = this.pen;
    if (this.cur) {
      const pts = this.cur.pts, n = Math.max(2, Math.ceil(ease(this.frac) * pts.length));
      const part = pts.slice(0, n);
      if (this.cur.t === 'stroke') { ctx.brushW = this.cur.w || null; drawStroke(ctx, part); ctx.brushW = null; }
      else {
        ctx.save(); ctx.strokeStyle = 'rgba(35,33,29,0.28)'; ctx.lineWidth = 1.4 * k; ctx.setLineDash([2 * k, 6 * k]); ctx.lineCap = 'round';
        ctx.beginPath(); part.slice(-40).forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.restore();
      }
      pen = { ...part[part.length - 1], down: this.cur.t === 'stroke' };
    }
    if (pen) {
      ctx.save();
      ctx.beginPath(); ctx.arc(pen.x, pen.y, (pen.down ? 5 : 8) * Math.sqrt(k), 0, 2 * Math.PI);
      if (pen.down) { ctx.fillStyle = INK; ctx.fill(); }
      else { ctx.fillStyle = 'rgba(181,83,45,0.14)'; ctx.fill(); ctx.strokeStyle = 'rgba(181,83,45,0.9)'; ctx.lineWidth = 1.6 * k; ctx.stroke(); }
      ctx.restore();
    }
    if (this.verdict !== null) {
      const r = 17 * Math.sqrt(k), x = DEMO_W - 30 - r, y = 26 + r;
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = this.verdict ? OK : BAD; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * Math.sqrt(k); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      if (this.verdict) { ctx.moveTo(x - r * 0.42, y + r * 0.02); ctx.lineTo(x - r * 0.1, y + r * 0.34); ctx.lineTo(x + r * 0.44, y - r * 0.3); }
      else { ctx.moveTo(x - r * 0.32, y - r * 0.32); ctx.lineTo(x + r * 0.32, y + r * 0.32); ctx.moveTo(x + r * 0.32, y - r * 0.32); ctx.lineTo(x - r * 0.32, y + r * 0.32); }
      ctx.stroke(); ctx.restore();
    }
  }
}
