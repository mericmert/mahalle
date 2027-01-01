import { clamp } from '../core/mathx.js';

/** Pour a glass of çay: strong brew (dem) to the first band, then water to the second. */
export class PourGame {
  constructor() {
    this.level = 0;
    this.rate = 0;
    this.stage = 0;
    this.pouring = false;
    this.scores = [];
    this.done = false;
    this.bands = [
      { lo: 0.27, hi: 0.36, name: 'dem' },
      { lo: 0.82, hi: 0.9, name: 'su' },
    ];
  }
  get band() {
    return this.bands[Math.min(this.stage, 1)];
  }
  update(dt, held) {
    if (this.done) return;
    if (held) {
      this.pouring = true;
      this.rate = Math.min(0.42, this.rate + dt * 0.5);
      this.level = Math.min(1, this.level + this.rate * dt);
    }
    if (this.pouring && (!held || this.level >= 1)) {
      const { lo, hi } = this.band,
        mid = (lo + hi) / 2,
        half = (hi - lo) / 2;
      const off = Math.max(0, Math.abs(this.level - mid) - half);
      this.scores.push(clamp(1 - off / 0.2, 0, 1));
      this.dem ??= this.level;
      this.pouring = false;
      this.rate = 0;
      this.stage++;
      if (this.stage > 1 || this.level >= 1) this.done = true;
    }
  }
  /** Overflowing on the first pour counts the missing second stage as zero. */
  get score() {
    return Math.round((this.scores.reduce((a, b) => a + b, 0) / 2) * 100);
  }
}

/** Breathe with the ring: hold while it grows, let go while it shrinks. */
export class BreathGame {
  static PHASES = [
    { name: 'in', t: 4, hold: true },
    { name: 'pause', t: 2, hold: null },
    { name: 'out', t: 4, hold: false },
  ];
  constructor(rounds = 3) {
    this.rounds = rounds;
    this.t = 0;
    this.good = 0;
    this.judged = 0;
    this.length = 10 * rounds;
    this.done = false;
    this.touched = false;
  }
  phase() {
    let t = this.t % 10;
    for (const p of BreathGame.PHASES) {
      if (t < p.t) return { ...p, k: t / p.t };
      t -= p.t;
    }
    return { ...BreathGame.PHASES[2], k: 1 };
  }
  get size() {
    const p = this.phase();
    return p.name === 'in' ? p.k : p.name === 'pause' ? 1 : 1 - p.k;
  }
  update(dt, held) {
    if (this.done) return;
    if (held) this.touched = true;
    const p = this.phase();
    // 0.35 s of grace after each change so human reaction time is not punished.
    if (p.hold !== null && p.k * p.t > 0.35) {
      this.judged += dt;
      if (held === p.hold) this.good += dt;
    }
    this.t += dt;
    if (this.t >= this.length) this.done = true;
  }
  get score() {
    return this.touched && this.judged ? Math.round((this.good / this.judged) * 100) : 0;
  }
}

/** A real-world timer. Uses the wall clock so it stays right if the tab sleeps. */
export class FocusTimer {
  constructor(minutes, now = Date.now()) {
    this.minutes = minutes;
    this.end = now + minutes * 60000;
  }
  remaining(now = Date.now()) {
    return Math.max(0, this.end - now);
  }
  done(now = Date.now()) {
    return this.remaining(now) === 0;
  }
}
