// Runs any drop-in piano drill (drops/README.md): shows the keys, counts in on the audio
// clock, records MIDI, scores with the drill's own score(), and moves its staircase.
import { h, Keyboard, COLORS } from './ui.js';
import * as store from './store.js';
import { timedRun, abortRun } from './runner.js';
import { setPrimary, trackKeyboard, countdown, stat, startButton, moveText } from './drills.js';

export const dropStairId = id => `drop:${id}`;
export function dropStair(ex) { const s = ex.stair || {}; return store.stair(dropStairId(ex.id), { v: s.v ?? 1, min: s.min ?? 1, max: s.max ?? 12, discrete: s.discrete ?? true, step: s.step }); }

export class GenericDrill {
  constructor(el, { drop, attempts = 6, onDone, focus = '' }) {
    Object.assign(this, { el, drop, ex: drop.exercise, attempts, onDone, focus });
    this.done = 0; this.results = [];
    this.render();
  }
  get stair() { return dropStair(this.ex); }
  unit(v) { const u = this.ex.stair?.unit || 'level'; return u === 'level' ? `level ${Math.round(v)}` : `${v.toFixed(1)} ${u}`; }
  render() {
    const { el, ex } = this, s = this.stair;
    el.innerHTML = '';
    this.spec = ex.generate(s.v, { sub: store.db().settings.subdivision || 2 });
    const thr = store.threshold(s);
    const pitches = this.spec.events.map(e => e.p);
    this.kb = new Keyboard();
    this.kb.fitTo(this.spec.keys || pitches, 3);
    this.kb.setMarks(new Map(this.spec.events.map(e => [e.p, { label: '', color: e.hand === 'L' ? COLORS.L : COLORS.R }])));
    const set = new Set(pitches);
    if (this.off) this.off();
    this.off = trackKeyboard(this.kb, n => set.has(n) ? '#9fd3b0' : '#f2a7a0');
    this.cd = countdown();
    this.go = startButton('Start', () => this.start());
    el.append(
      h('div', { class: 'drill-head' }, h('h3', {}, ex.name, h('span', { class: 'trial-tag' }, 'trial')),
        h('div', { class: 'sub' }, `${ex.verb} Now at ${this.unit(s.v)}. `, thr ? h('b', {}, `Threshold ${this.unit(thr)}.`) : ''),
        this.spec.hint ? h('div', { class: 'muted small' }, this.spec.hint) : null,
        this.focus ? h('div', { class: 'focusline' }, 'Focus: ' + this.focus) : null),
      h('div', { class: 'row' }, this.go, h('span', { class: 'muted' }, this.attempts ? `Attempt ${Math.min(this.done + 1, this.attempts)} of ${this.attempts}` : '')),
      h('div', { class: 'stage' }, this.cd.el, this.kb.canvas),
      this.result = h('div', { class: 'result' }, this.lastResult || ''));
    this.kb.draw();
    setPrimary(() => this.start());
  }
  async start() {
    if (this.running) return;
    this.running = true; this.go.disabled = true;
    const sp = this.spec, t0 = performance.now();
    const r = await timedRun({ events: sp.events, bpm: sp.bpm, bar: sp.bar || 4, lengthBeats: sp.lengthBeats, onTick: b => this.cd.tick(b) });
    this.cd.clear(); this.running = false; this.go.disabled = false;
    if (r.aborted) { this.result.textContent = 'Stopped.'; return; }
    if (!r.played.length) { this.result.textContent = 'Nothing came in from the keyboard. Check the MIDI light at the top.'; return; }
    const sc = this.ex.score(r.played, { ...sp, expected: r.expected });
    const before = this.stair.v, mv = store.stairUpdate(this.stair, sc.pass);
    store.addPractice((performance.now() - t0) / 1000);
    store.logAttempt({ m: 'drop', id: this.ex.id, level: before, pass: sc.pass, err: sc.err });
    this.done++; this.results.push({ pass: sc.pass, level: before });
    this.lastResult = h('div', {},
      h('div', { class: 'verdict ' + (sc.pass ? 'pass' : 'fail') }, sc.pass ? '✓ Clean' : '✗ Not yet', h('span', {}, ` at ${this.unit(before)}. ${moveText(mv, v => this.unit(v))}`)),
      sc.diag ? h('p', { class: 'diag' }, sc.diag) : null,
      h('div', { class: 'stats' }, (sc.metrics || []).map(m => stat(m.label, m.value, m.ok === false ? 'off' : null))));
    this.render();
    if (this.attempts && this.done >= this.attempts && this.onDone) this.onDone(this.summary());
  }
  summary() { return { id: this.ex.id, name: this.ex.name, attempts: this.results.length, passes: this.results.filter(r => r.pass).length, threshold: store.threshold(this.stair), level: this.stair.v }; }
  destroy() { abortRun(); if (this.off) this.off(); }
}
