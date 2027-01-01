import { clamp } from '../core/mathx.js';
import { ZONES, ROBOTS, UPGRADES, COST } from '../data/takeover.js';
import { levelInfo } from './state.js';
import { codeBonus } from './code.js';
import { hackBonus, costFactor, helpReach } from './powers.js';

// Rules of the takeover, free of rendering so they can be tested.
export const has = (s, id) => s.upgrades.includes(id);
export const hackRange = (s) => (has(s, 'range') ? 16 : 9);
/** Energy price of a deck tool, and how far away your robots come to help. */
export const toolCost = (s, tool) => Math.round(COST[tool] * costFactor(s));
export const allyReach = (s) => (has(s, 'swarm') ? 45 : 18) + helpReach(s);
export const zoneOf = (id) => ZONES.find((z) => z.id === id);
export const isFreed = (s, id) => s.freed.includes(id);
export const isTurned = (s, r) => !!r.mine || s.turned.includes(r.id) || (r.zone ? isFreed(s, r.zone) : false);
export const keysHeld = (s, zone) => ROBOTS.filter((r) => r.zone === zone && s.turned.includes(r.id)).length;
export const relayOpen = (s, zone) => !isFreed(s, zone) && keysHeld(s, zone) >= zoneOf(zone).need;
export const allFreed = (s) => ZONES.every((z) => isFreed(s, z.id));

export function buyUpgrade(s, id) {
  const u = UPGRADES.find((q) => q.id === id);
  if (!u || has(s, id) || s.sparks < u.cost) return false;
  s.sparks -= u.cost;
  s.upgrades.push(id);
  return true;
}
export function freeZone(s, id) {
  if (isFreed(s, id)) return false;
  s.freed.push(id);
  return true;
}

/**
 * Once per real day ZİFİR takes back one zone, so there is always something to do.
 * Missing days never costs more than one zone, and one zone always stays yours.
 */
export function dailyRaid(s, today, pick = Math.random) {
  if (s.raidDay === null) {
    s.raidDay = today;
    return null;
  }
  if (s.raidDay === today) return null;
  s.raidDay = today;
  if (s.freed.length < 2) return null;
  const zone = s.freed[Math.floor(pick() * s.freed.length)];
  s.freed = s.freed.filter((z) => z !== zone);
  s.turned = s.turned.filter((id) => ROBOTS.find((r) => r.id === id)?.zone !== zone);
  s.coreDown = false;
  return zone;
}

/** How fast a robot becomes sure of what it sees, per second. 0 means unseen. */
export function sight({
  dist,
  angle = 0,
  los = true,
  range = 15,
  half = 0.58,
  sneak = false,
  run = false,
  night = 0,
  trace = 0,
}) {
  if (!los) return 0;
  if (dist < 2.1 && !sneak) return 2.5; // brushing past one is noticed from any side
  const R = range * (sneak ? 0.6 : 1) * (run ? 1.2 : 1) * (1 - 0.22 * night) * (1 + (0.4 * trace) / 100);
  if (dist > R || Math.abs(angle) > half) return 0;
  return 0.45 + 1.9 * (1 - dist / R);
}

/** Seconds allowed for a hack. Levels, cats, learning habits and coding skill help. */
export const hackTime = (s, layers) =>
  9 + layers * 6 + (levelInfo(s.xp).level - 1) * 0.5 + s.cats.length + (has(s, 'quiet') ? 6 : 0) + hackBonus(s) + codeBonus(s);

/**
 * Signal tuning. Shape your wave (pitch x height) to sit on the robot's wave and hold
 * it there to lock a layer. The trace runs the whole time.
 */
export class TuneGame {
  static TOL = 0.075;
  static HOLD = 0.4;
  static SPEED = 0.62;
  constructor(layers, time, { drift = 0, rand = Math.random } = {}) {
    Object.assign(this, { layers, time, drift, rand });
    this.layer = 0;
    this.t = 0;
    this.f = 0.5;
    this.a = 0.5;
    this.hold = 0;
    this.done = false;
    this.won = false;
    this.#next();
  }
  #next() {
    let f, a;
    do {
      f = 0.08 + this.rand() * 0.84;
      a = 0.12 + this.rand() * 0.82;
    } while (Math.hypot(f - this.f, a - this.a) < 0.3);
    this.tf = f;
    this.ta = a;
    this.ph = this.rand() * 6;
    this.hold = 0;
  }
  get target() {
    return { f: clamp(this.tf + Math.sin(this.t * 0.9 + this.ph) * this.drift, 0.04, 0.96), a: this.ta };
  }
  get matched() {
    const q = this.target;
    return Math.abs(q.f - this.f) < TuneGame.TOL && Math.abs(q.a - this.a) < TuneGame.TOL;
  }
  get left() {
    return Math.max(0, 1 - this.t / this.time);
  }
  /** dx: pitch, dy: height, both -1..1; or `to`: {f, a}, where the mouse points. Returns 'lock' when a layer is solved. */
  update(dt, dx, dy, to = null) {
    if (this.done) return null;
    if (to && !dx && !dy) {
      dx = clamp((to.f - this.f) * 9, -1.5, 1.5);
      dy = clamp((to.a - this.a) * 9, -1.5, 1.5);
    }
    this.t += dt;
    const slow = this.matched ? 0.45 : 1; // a little stickiness at the right spot
    this.f = clamp(this.f + dx * TuneGame.SPEED * slow * dt, 0, 1);
    this.a = clamp(this.a + dy * TuneGame.SPEED * slow * dt, 0.05, 1);
    this.hold = this.matched ? this.hold + dt : Math.max(0, this.hold - dt * 2);
    if (this.hold >= TuneGame.HOLD) {
      this.layer++;
      if (this.layer >= this.layers) {
        this.done = this.won = true;
      } else this.#next();
      return 'lock';
    }
    if (this.t >= this.time) this.done = true;
    return null;
  }
}
