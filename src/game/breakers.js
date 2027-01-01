import { clamp, wrapAngle } from '../core/mathx.js';

/**
 * Three ways to break in, besides the wave of TuneGame in hack.js. All share its shape: `layers` to solve before `time` runs
 * out, update(dt, input) returning 'lock' (a layer solved), 'miss' or null, then `done` and `won`.
 * input: { x, y } keys, -1..1 with y up; `press` true on the step a button goes down; `to` { u, v } where the mouse points, 0..1 from the top left.
 */
class Breaker {
  constructor(layers, time, { rand = Math.random } = {}) {
    Object.assign(this, { layers, time, rand });
    this.layer = 0;
    this.t = 0;
    this.flash = 0; // seconds left of the red flash after a mistake
    this.done = false;
    this.won = false;
    this.was = { x: 0, y: 0 };
  }
  get left() {
    return clamp(1 - this.t / this.time, 0, 1);
  }
  /** A direction that was just pressed: 0 up, 1 right, 2 down, 3 left, or null. */
  edge({ x = 0, y = 0 }) {
    const { was } = this;
    this.was = { x, y };
    if (y > 0 && was.y <= 0) return 0;
    if (x > 0 && was.x <= 0) return 1;
    if (y < 0 && was.y >= 0) return 2;
    if (x < 0 && was.x >= 0) return 3;
    return null;
  }
  miss(cost) {
    this.t += cost;
    this.flash = 0.35;
    return 'miss';
  }
  lock() {
    this.layer++;
    if (this.layer >= this.layers) this.done = this.won = true;
    else this.next();
    return 'lock';
  }
  update(dt, input = {}) {
    if (this.done) return null;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    const out = this.play(dt, input);
    if (!this.done && this.t >= this.time) this.done = true;
    return out;
  }
}

/** Doors and cars: a light runs round a ring; press when it is inside the gap. */
export class RingGame extends Breaker {
  constructor(...a) {
    super(...a);
    this.angle = 0;
    this.dir = -1;
    this.next();
  }
  next() {
    this.dir *= -1;
    this.half = Math.max(0.2, 0.42 - this.layer * 0.05);
    this.speed = 2.1 + this.layer * 0.45;
    this.gap = wrapAngle(this.angle + this.dir * (1.6 + this.rand() * 3));
  }
  get inside() {
    return Math.abs(wrapAngle(this.angle - this.gap)) < this.half;
  }
  play(dt, { press }) {
    this.angle = wrapAngle(this.angle + this.dir * this.speed * dt);
    if (!press) return null;
    return this.inside ? this.lock() : this.miss(1.2);
  }
}

/** Cameras: watch the arrows light up, then repeat them. Every round is one longer. */
export class EchoGame extends Breaker {
  static BEAT = 0.5;
  constructor(...a) {
    super(...a);
    this.next();
  }
  next() {
    this.list = Array.from({ length: 3 + this.layer }, () => Math.floor(this.rand() * 4));
    this.replay();
  }
  replay() {
    this.show = -0.5; // seconds into the demonstration
    this.at = 0;
  }
  get showing() {
    return this.show < this.list.length * EchoGame.BEAT;
  }
  /** The arrow lit now, or null. */
  get lit() {
    if (!this.showing) return this.tapped > 0 ? this.last : null;
    const k = this.show / EchoGame.BEAT;
    return k >= 0 && k % 1 < 0.72 ? this.list[Math.floor(k)] : null;
  }
  play(dt, input) {
    let d = this.edge(input);
    if (this.showing) {
      this.show += dt;
      return null;
    }
    this.tapped = Math.max(0, (this.tapped ?? 0) - dt);
    if (input.press && input.to) {
      const x = input.to.u - 0.5,
        y = input.to.v - 0.5;
      if (Math.hypot(x, y) > 0.08) d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
    }
    if (d === null) return null;
    this.last = d;
    this.tapped = 0.18;
    if (d !== this.list[this.at]) {
      this.replay();
      return this.miss(1);
    }
    return ++this.at >= this.list.length ? this.lock() : null;
  }
}

/** Drones and nodes: steer through the maze to the right edge; sweeping guards send you back to the start. */
export class RouteGame extends Breaker {
  static N = 7;
  static STEP = 0.5;
  static GUARDS = [2, 4];
  constructor(...a) {
    super(...a);
    this.next();
  }
  next() {
    const N = RouteGame.N,
      mid = (N - 1) / 2;
    do {
      this.walls = Array.from({ length: N }, (_, x) =>
        Array.from({ length: N }, () => x > 0 && x < N - 1 && !RouteGame.GUARDS.includes(x) && this.rand() < 0.5),
      );
      this.goal = { x: N - 1, y: Math.floor(this.rand() * N) };
    } while (!this.path({ x: 0, y: mid }));
    this.guards = RouteGame.GUARDS.map((x) => ({
      x,
      y: Math.floor(this.rand() * N),
      d: this.rand() < 0.5 ? 1 : -1,
      t: this.rand() * 0.5,
    }));
    this.home();
  }
  home() {
    this.x = 0;
    this.y = (RouteGame.N - 1) / 2;
    this.held = 0;
  }
  open(x, y) {
    const N = RouteGame.N;
    return x >= 0 && y >= 0 && x < N && y < N && !this.walls[x][y];
  }
  /** Shortest way from a cell to the goal, as cells; null if there is none. */
  path(from) {
    const N = RouteGame.N,
      prev = new Map([[from.x * N + from.y, null]]),
      q = [from];
    for (const c of q) {
      if (c.x === this.goal.x && c.y === this.goal.y) {
        const out = [];
        for (let k = c; k; k = prev.get(k.x * N + k.y)) out.unshift(k);
        return out;
      }
      for (const [a, b] of [
        [1, 0],
        [0, 1],
        [0, -1],
        [-1, 0],
      ]) {
        const n = { x: c.x + a, y: c.y + b };
        if (!this.open(n.x, n.y) || prev.has(n.x * N + n.y)) continue;
        prev.set(n.x * N + n.y, c);
        q.push(n);
      }
    }
    return null;
  }
  /** Which cell the mouse points at; the grid fills the middle 88% of the picture. */
  static cell({ u, v }) {
    const k = (q) => Math.floor(((q - 0.06) / 0.88) * RouteGame.N);
    return { x: k(u), y: k(v) };
  }
  play(dt, input) {
    const N = RouteGame.N;
    for (const g of this.guards)
      if ((g.t += dt) > RouteGame.STEP) {
        g.t = 0;
        if (g.y + g.d < 0 || g.y + g.d >= N) g.d *= -1;
        g.y += g.d;
      }
    let d = this.edge(input);
    // A held key repeats
    this.held = input.x || input.y ? this.held + dt : 0;
    if (this.held > 0.22) {
      this.held -= 0.15;
      d = input.y > 0 ? 0 : input.x > 0 ? 1 : input.y < 0 ? 2 : 3;
    }
    if (input.press && input.to) {
      const c = RouteGame.cell(input.to),
        a = c.x - this.x,
        b = c.y - this.y;
      if (a || b) d = Math.abs(a) >= Math.abs(b) ? (a > 0 ? 1 : 3) : b > 0 ? 2 : 0;
    }
    if (d !== null) {
      const x = this.x + [0, 1, 0, -1][d],
        y = this.y + [-1, 0, 1, 0][d];
      if (this.open(x, y)) Object.assign(this, { x, y });
    }
    if (this.guards.some((g) => g.x === this.x && g.y === this.y)) {
      this.home();
      return this.miss(0.6);
    }
    return this.x === this.goal.x && this.y === this.goal.y ? this.lock() : null;
  }
}
export const BREAKERS = { ring: RingGame, echo: EchoGame, route: RouteGame };
