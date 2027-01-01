import { SITES, RULES, NODES, TRIALS, MEDAL_DATA, SHOP, PLANTERS, DEPOT_DATA } from '../data/operations.js';
import { rng } from '../core/mathx.js';
import { zoneOf, isFreed } from './hack.js';

// Rules of the daily operation, the time trials, the shop and the devices in the street. No rendering, so they can be tested.

const number = (day) => Math.round(Date.parse(`${day}T12:00:00Z`) / 864e5);
/** Today's plan: the same all day, a different place from yesterday, a different rule too. */
export function planFor(day) {
  const n = number(day),
    site = SITES[(((n * 5) % SITES.length) + SITES.length) % SITES.length],
    rule = RULES[(((n * 2) % RULES.length) + RULES.length) % RULES.length];
  return { day, site, rule, name: `${site.name}: ${rule.name}`, seed: n * 97 };
}
/** Kinds of real habits ticked today. Each one is an advantage in today's operation. */
export const perksToday = (s, today) => [...new Set(s.deeds.filter((d) => d.day === today).map((d) => d.kind))];
export const worth = (plan, i) => Math.round(NODES[i] * plan.rule.loot);
export const fullBag = (plan) => NODES.reduce((a, _, i) => a + worth(plan, i), 0);

/** One attempt. `bag` is lost when you are caught; only `leave()` makes it yours. */
export class Run {
  constructor(plan, perks = []) {
    Object.assign(this, { plan, perks });
    this.taken = 0; // nodes emptied
    this.bag = 0;
    this.t = 0;
    this.alarm = 0;
    this.over = null; // 'banked', 'caught', 'late'
  }
  has(perk) {
    return this.perks.includes(perk);
  }
  /** What the next node holds, or 0 when all are empty. */
  get next() {
    return this.taken < NODES.length ? worth(this.plan, this.taken) : 0;
  }
  /** Steps to solve at the next node. */
  get layers() {
    return Math.max(1, 2 + Math.floor(this.taken / 3) - (this.has('learn') ? 1 : 0));
  }
  /** Robots awake now. */
  get guards() {
    return Math.min(6, 2 + Math.floor(this.alarm) + (this.plan.rule.extra ?? 0));
  }
  get speed() {
    return (this.plan.rule.speed ?? 1) * (1 + this.alarm * 0.05);
  }
  get left() {
    return this.plan.rule.limit ? Math.max(0, this.plan.rule.limit - this.t) : null;
  }
  take() {
    const v = this.next;
    this.bag += v;
    this.taken++;
    this.alarm += this.has('rest') ? 0.5 : 1;
    return v;
  }
  /** Returns 'late' once, when the time of a timed operation is up. */
  tick(dt) {
    this.t += dt;
    if (this.over || this.left !== 0) return null;
    this.over = 'late';
    this.bag = 0;
    return 'late';
  }
  caught() {
    this.over = 'caught';
    this.bag = this.has('people') ? Math.floor(this.bag / 2) : 0;
    return this.bag;
  }
}
/** Put a bag away. Playing again the same day pays only what goes beyond today's best, so there is no reason to grind. */
export function bank(s, amount, today) {
  if (s.opDay !== today) {
    s.opDay = today;
    s.opBest = 0;
  }
  const pays = Math.max(0, amount - s.opBest),
    record = amount > s.opRecord;
  s.opBest = Math.max(s.opBest, amount);
  s.opRecord = Math.max(s.opRecord, amount);
  s.opRuns++;
  s.data += pays;
  return { pays, record };
}
export const bestToday = (s, today) => (s.opDay === today ? s.opBest : 0);

// ---- Time trials ----
export const trialOf = (id) => TRIALS.find((t) => t.id === id);
/** 0 none, 1 bronze, 2 silver, 3 gold */
export const medalFor = (t, score) => t.medals.filter((m) => (t.best === 'high' ? score >= m : score <= m)).length;
/** Save a result. Every medal pays once; beating yourself after that is for the record. */
export function finishTrial(s, id, score) {
  const t = trialOf(id),
    old = s.records[id],
    was = old === undefined ? 0 : medalFor(t, old),
    record = old === undefined || (t.best === 'high' ? score > old : score < old);
  if (record) s.records[id] = score;
  const medal = medalFor(t, score);
  let data = 0;
  for (let m = was; m < medal; m++) data += MEDAL_DATA[m];
  s.data += data;
  return { record, old, medal, up: medal > was, data };
}
/** Points for sliding: metres, more for a wide angle. */
export const driftPoints = (m, deg) => Math.round(m * (1 + Math.min(1, Math.max(0, deg - 15) / 45)));

// ---- Shop ----
const DEFAULT = { paint: 'paint-white', rim: 'rim-silver' };
export const itemOf = (id) => SHOP.find((q) => q.id === id);
export const owns = (s, id) => s.owned.includes(id) || itemOf(id)?.data + itemOf(id)?.sparks === 0;
export const wearing = (s, group) => itemOf(s.look[group]) ?? itemOf(DEFAULT[group]);
export const canBuy = (s, q) => !owns(s, q.id) && s.data >= q.data && s.sparks >= q.sparks;
export function buy(s, id) {
  const q = itemOf(id);
  if (!q || !canBuy(s, q)) return false;
  s.data -= q.data;
  s.sparks -= q.sparks;
  s.owned.push(id);
  if (DEFAULT[q.group]) s.look[q.group] = id;
  return true;
}
export function wear(s, id) {
  const q = itemOf(id);
  if (!q || !DEFAULT[q.group] || !owns(s, id)) return false;
  s.look[q.group] = id;
  return true;
}
/** One spark plants one flower box in the street, for good. */
export function plant(s) {
  if (s.planted >= PLANTERS || s.sparks < 1) return false;
  s.sparks--;
  s.planted++;
  return true;
}

// ---- Cameras and depots ----
export const tapped = (s, id, today) => s.tapDay === today && s.tapped.includes(id);
/** A camera works for you once hacked, or once its whole zone is free. */
export const cameraOurs = (s, c, today) => tapped(s, c.id, today) || (!!zoneOf(c.zone) && isFreed(s, c.zone));
export function tap(s, id, today) {
  if (s.tapDay !== today) {
    s.tapDay = today;
    s.tapped = [];
  }
  if (s.tapped.includes(id)) return false;
  s.tapped.push(id);
  return true;
}
export function openDepot(s, id, today) {
  if (!tap(s, id, today)) return 0;
  s.data += DEPOT_DATA;
  return DEPOT_DATA;
}

// ---- Places for an operation ----
/**
 * Ground that can be reached on foot from the middle of a site, as a list of [x, z] two metres apart.
 * free(x, z): may a robot or the player stand here?
 */
export function reachable(site, free) {
  const step = 2,
    seen = new Map(),
    key = (a, b) => a * 1000 + b;
  let start = null;
  for (let r = 0; r < 12 && !start; r++)
    for (let a = -r; a <= r && !start; a++)
      for (let b = -r; b <= r && !start; b++)
        if (Math.max(Math.abs(a), Math.abs(b)) === r && free(site.x + a * step, site.z + b * step)) start = [a, b];
  if (!start) return [];
  const todo = [start];
  seen.set(key(...start), start);
  while (todo.length) {
    const [a, b] = todo.pop();
    for (const [i, j] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = [a + i, b + j];
      if (seen.has(key(...n)) || Math.hypot(n[0] * step, n[1] * step) > site.R - 3) continue;
      if (!free(site.x + n[0] * step, site.z + n[1] * step) || !free(site.x + (a + i / 2) * step, site.z + (b + j / 2) * step))
        continue;
      seen.set(key(...n), n);
      todo.push(n);
    }
  }
  return [...seen.values()].map(([a, b]) => [site.x + a * step, site.z + b * step]);
}
/** Where the nodes stand (well apart) and what the robots walk. clear(a, b): can one walk straight from a to b? */
export function layout(plan, ground, clear) {
  const r = rng(plan.seed),
    nodes = [],
    far = (p, list) => Math.min(...list.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])), 1e9);
  while (nodes.length < NODES.length && ground.length) {
    let best = null;
    for (let i = 0; i < 24; i++) {
      const p = ground[Math.floor(r() * ground.length)],
        d = Math.min(far(p, nodes), 30) + r() * 4;
      if (!best || d > best.d) best = { p, d };
    }
    nodes.push(best.p);
  }
  const walk = (start) => {
    const loop = [start];
    for (let i = 0; i < 60 && loop.length < 4; i++) {
      const p = ground[Math.floor(r() * ground.length)],
        d = far(p, [loop.at(-1)]);
      if (d > 7 && d < 22 && clear(loop.at(-1), p) && (loop.length < 3 || clear(p, loop[0]))) loop.push(p);
    }
    return loop.length > 3 && clear(loop.at(-1), loop[0]) ? loop : [...loop, ...loop.slice(1, -1).reverse()];
  };
  const loops = Array.from({ length: 6 }, (_, k) => {
    // A node in a tight corner may have no straight way out: then start at the next one
    for (let i = 0; i < nodes.length; i++) {
      const loop = walk(nodes[(k * 3 + 1 + i) % nodes.length]);
      if (loop.length > 2) return loop;
    }
    return walk(nodes[k % nodes.length]);
  });
  return { nodes, loops };
}
