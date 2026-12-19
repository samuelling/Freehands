// Weighted up-down staircase (Kaernbach 1991 style) on a continuous difficulty level.
// Success raises the level by `step`; failure lowers it by step * target / (1 - target),
// so the track converges where P(success) = target (0.8 → 1 fail per 4 passes).
// The level is a continuous position on each exercise's difficulty ladder.

export class Staircase {
  constructor(o = {}) {
    this.target = o.target ?? 0.8;
    this.step = o.step ?? 0.25;
    this.min = o.min ?? 0;
    this.max = o.max ?? 12;
    this.level = o.level ?? 0;
    this.trials = o.trials ?? [];     // {t, level, pass, err, session}
    this.reversals = o.reversals ?? []; // levels at which direction flipped
    this.lastDir = o.lastDir ?? 0;
    this.coarse = o.coarse ?? [4, 2];   // step multipliers before the 1st and 2nd reversal
  }

  // A fresh staircase moves in big steps until it finds your range (first reversals),
  // then settles to the fine step. Otherwise a capable beginner would spend
  // several sessions climbing from level 0.
  get curStep() {
    const n = this.reversals.length;
    return this.step * (n === 0 ? this.coarse[0] : n === 1 ? this.coarse[1] : 1);
  }
  get downStep() { return this.curStep * this.target / (1 - this.target); }

  update(pass, extra = {}) {
    const before = this.level;
    const up = this.curStep, down = this.downStep;
    this.trials.push({ t: Date.now(), level: +before.toFixed(3), pass, ...extra });
    if (this.trials.length > 2000) this.trials.splice(0, this.trials.length - 2000);
    const dir = pass ? 1 : -1;
    if (this.lastDir && dir !== this.lastDir) {
      this.reversals.push(+before.toFixed(3));
      if (this.reversals.length > 200) this.reversals.shift();
    }
    this.lastDir = dir;
    this.level = Math.max(this.min, Math.min(this.max, before + (pass ? up : -down)));
    return this.level;
  }

  // Threshold = mean level at the last k reversals (fallback: mean of recent levels).
  threshold(k = 6) {
    if (this.reversals.length >= 4) {
      const r = this.reversals.slice(-k);
      return r.reduce((s, x) => s + x, 0) / r.length;
    }
    const recent = this.trials.slice(-10).map(t => t.level);
    return recent.length ? recent.reduce((s, x) => s + x, 0) / recent.length : this.level;
  }

  // Threshold over trials of a given session only.
  sessionThreshold(sessionId) {
    const tr = this.trials.filter(t => t.session === sessionId);
    if (!tr.length) return null;
    const revs = [];
    for (let i = 1; i < tr.length; i++) if (tr[i].pass !== tr[i - 1].pass) revs.push(tr[i].level);
    const src = revs.length >= 3 ? revs.slice(-6) : tr.slice(-8).map(t => t.level);
    return src.reduce((s, x) => s + x, 0) / src.length;
  }

  // Warm start for a new session: a little below yesterday's threshold,
  // because the first minutes of any session are worse than the last.
  warmStart(backoff = 1.5) {
    this.level = Math.max(this.min, this.threshold() - backoff);
    this.lastDir = 0;
  }

  toJSON() {
    return {
      target: this.target, step: this.step, min: this.min, max: this.max,
      level: this.level, trials: this.trials, reversals: this.reversals, lastDir: this.lastDir,
      ...(this.coarse[0] === 4 && this.coarse[1] === 2 ? {} : { coarse: this.coarse }),
    };
  }
}
