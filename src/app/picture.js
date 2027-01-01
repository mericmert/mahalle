import { HANDHELD } from '../core/device.js';

const LEVELS = [
  // [share of full resolution, edge smoothing samples]
  [1, 4],
  [1, 2],
  [0.87, 2],
  [0.74, 2],
  [0.62, 2],
];
const BUDGET = 2.1e6; // pixels drawn per frame at full quality
const CHOICES = ['auto', 'fast', 'best'];
const KEY = 'mahalle.picture';

/** Canvas size and picture quality. In 'auto' it lowers the resolution when the frame rate drops and raises it again later. */
export class Picture {
  constructor({ renderer, camera, post }) {
    Object.assign(this, { renderer, camera, post });
    this.level = 0;
    this.scale = 1;
    this.dpr = 1;
    this.slow = this.good = 0; // seconds in a row
    this.trial = null; // where stepping down began, to take it back if it brought nothing
    this.settled = false;
    this.wait = 0;
    this.choice = 'auto';
    try {
      this.choice = CHOICES.find((p) => p === localStorage.getItem(KEY)) ?? 'auto';
    } catch {
      /* private window */
    }
    addEventListener('resize', () => this.resize());
    if (this.choice !== 'auto') this.apply();
    else if (HANDHELD)
      this.set(2); // it may climb from there
    else this.resize();
  }
  resize() {
    const { renderer, camera, post } = this;
    this.dpr = Math.min(devicePixelRatio, 1.75, Math.sqrt(BUDGET / Math.max(1, innerWidth * innerHeight))) * this.scale;
    renderer.setPixelRatio(this.dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    post.resize();
    camera.aspect = innerWidth / Math.max(1, innerHeight);
    camera.updateProjectionMatrix();
  }
  set(level) {
    this.level = level;
    this.scale = LEVELS[level][0];
    this.post.smooth(LEVELS[level][1]);
    this.resize();
  }
  apply() {
    this.settled = this.choice !== 'auto';
    this.slow = this.good = 0;
    this.trial = null;
    this.set(this.choice === 'fast' ? 3 : 0);
  }
  /** Next choice in the menu; returns it. */
  cycle() {
    this.choice = CHOICES[(CHOICES.indexOf(this.choice) + 1) % CHOICES.length];
    this.apply();
    try {
      localStorage.setItem(KEY, this.choice);
    } catch {
      /* private window */
    }
    return this.choice;
  }
  /** For tests: a fixed resolution. */
  hold(scale) {
    this.scale = scale;
    this.settled = true;
    this.post.smooth(4);
    this.resize();
  }
  /**
   * Call once a second. Steps down only while it helps: a browser may cap the frame rate (background tab, energy
   * saver) whatever we draw, so if a step brings nothing it is taken back and we stop trying.
   */
  tune(fps) {
    if (this.settled || document.visibilityState !== 'visible') return;
    this.good = fps > 57 ? this.good + 1 : 0;
    if (this.good > 25 && this.level > 0 && performance.now() > this.wait) {
      this.good = 0;
      this.trial = null;
      this.wait = performance.now() + 120e3;
      return this.set(this.level - 1);
    }
    this.slow = fps < 52 ? this.slow + 1 : 0;
    if (this.slow < 2) {
      if (!this.slow) this.trial = null;
      return;
    }
    this.slow = 0;
    if (this.trial && fps < this.trial.fps * 1.05 && this.trial.level - this.level < -1) {
      this.settled = true;
      return this.set(this.trial.level);
    }
    if (this.level < LEVELS.length - 1) {
      this.trial ??= { fps, level: this.level };
      this.set(this.level + 1);
    }
  }
}
