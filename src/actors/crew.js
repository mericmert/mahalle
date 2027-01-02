import { BoxGeometry, Mesh, MeshStandardMaterial, Group, Vector3 } from 'three';
import { Humanoid } from './humanoid.js';
import { nudge } from './staff.js';
import { build } from './treats.js';
import { CREW } from '../data/people.js';
import { cupAt, bowlGeo, FULL } from '../world/service.js';
import { toWorld, floorAt, TILL } from '../world/cafeMap.js';
import { damp, dampAngle, rng } from '../core/mathx.js';

/**
 * THE THREE WHO KEEP THE TABLES CLEAN: Ahmet, Tuğba and Ebru. They carry off empty cups, wipe tables, empty ashtrays and ask the
 * player whether they may take a finished drink. Every job is a generator that gets dt at each `yield`, so it reads from
 * top to bottom like the work itself. What they say: CREW in src/data/people.js.
 */
const W = (x, z) => {
  const [a, b] = toWorld(x, z);
  return { x: a, z: b };
};
const SINK = W(-9.6, -11.3), // behind the counter, at the back bar
  BIN = W(-7.28, 0.42),
  HOMES = [W(-8.4, -6.9), W(-22.6, -11.2), W(-9.6, 4.2)], // where each waits when there is nothing to do
  LOOKS = [{ face: 1 }, { face: 5, woman: true, scale: 0.95 }, { face: 4, woman: true, scale: 0.97 }],
  REPLY = 14; // seconds they wait for an answer
const a = new Vector3();

function* wait(s) {
  while (s > 0) s -= yield;
}
/** An ashtray as something to hold (see treats.js). */
function tray() {
  const group = new Group(),
    m = new Mesh(bowlGeo(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
  m.position.y = -0.013;
  m.castShadow = true;
  group.add(m);
  const home = [0.14, 0.2, 0.34],
    axis = new Vector3(1, 0, 0);
  return {
    group,
    set() {},
    mouth: (v) => v.set(0, 0, 0),
    rest: 0,
    eat: 0,
    tip: 0,
    home,
    axis,
    steam: null,
    k: 0,
    sip: 0,
    level: 1,
  };
}

export class Crew {
  /** cafe: for the ways through the room, other people and speech; service: cups and ashtrays. */
  constructor(scene, world, cafe, service) {
    Object.assign(this, { world, cafe, service });
    this.r = rng(212);
    /** Set by the director: what the player at a table has in front of them, { c, tag, model, take() }, or null. */
    this.guest = () => null;
    this.asked = new WeakSet(); // cups the player has already been asked about
    this.still = 0;
    const cloth = new MeshStandardMaterial({ color: 0xd8dfe2, roughness: 0.95 });
    this.list = LOOKS.map((look, i) => {
      const h = new Humanoid({ top: 0x17181a, apron: 0x5a3a2a, bottom: 0x23262b, shoes: 0x1b1b1d, tee: i === 0, ...look }),
        hang = new Mesh(new BoxGeometry(0.1, 0.17, 0.012), cloth),
        flat = new Mesh(new BoxGeometry(0.17, 0.012, 0.13), cloth);
      hang.position.set(0.01, -0.37, 0.02);
      hang.castShadow = flat.receiveShadow = true;
      h.R.fore.add(hang);
      flat.visible = false;
      scene.add(h.root, flat);
      const at = HOMES[i];
      return { i, who: CREW[i], h, hang, flat, x: at.x, z: at.z, yaw: TILL.yaw, v: 0, hold: 0, bend: 0, lean: 0, job: null, t: 2 + i * 3, held: {}, left: null, right: null, ask: null, face: null }; // prettier-ignore
    });
  }

  // ---- What a worker does, step by step ------------------------------------
  /** Walk somewhere. Ends early, with false, when `on()` stops being true. */
  *walk(w, to, on = () => true) {
    const { paths } = this.cafe,
      end = paths.snap(paths.cell(to)),
      path = paths.find(w, end ? paths.point(...end) : to);
    let stuck = 0;
    while (path.length) {
      const dt = yield;
      if (!on()) return false;
      const dx = path[0].x - w.x,
        dz = path[0].z - w.z,
        d = Math.hypot(dx, dz),
        last = path.length === 1,
        free = stuck > 1.6 || !this.blocked(w, dx / (d || 1), dz / (d || 1));
      stuck = free && stuck < 1.6 ? 0 : stuck > 3 ? 0 : stuck + dt;
      w.v = damp(w.v, free ? 1.25 * (last ? Math.min(1, 0.35 + d) : 1) : 0, 7, dt);
      const m = Math.min(d, w.v * dt);
      if (d > 1e-4) {
        w.x += (dx / d) * m;
        w.z += (dz / d) * m;
        this.world.resolve(w, 0.2, 0.1); // round door posts and table corners
      }
      if (d > 0.08) w.yaw = dampAngle(w.yaw, Math.atan2(dx, dz), 8, dt);
      if (d < (last ? 0.1 : 0.14)) path.shift();
    }
    return true;
  }
  /** Someone in the way, in the direction (x, z)? */
  blocked(w, x, z) {
    const near = (q) => {
      const dx = q.x - w.x,
        dz = q.z - w.z,
        d = Math.hypot(dx, dz);
      return d < 0.8 && dx * x + dz * z > 0.35 * d;
    };
    return (
      near(this.player) ||
      this.cafe.list.some((g) => g.state !== 'away' && g.state !== 'sit' && near(g)) ||
      this.list.some((q) => q.i < w.i && near(q))
    );
  }
  /** A free spot from which a hand reaches a point, the nearest to the worker; null if there is none. */
  spot(w, p, r1 = 0.82) {
    const { paths } = this.cafe,
      [ci, cj] = paths.cell(p);
    let best = null;
    // Only points of the walking grid, so that the last steps never cut a corner of the furniture
    for (let i = ci - 3; i <= ci + 3; i++)
      for (let j = cj - 3; j <= cj + 3; j++) {
        if (!paths.at(i, j)) continue;
        const q = paths.point(i, j),
          r = Math.hypot(q.x - p.x, q.z - p.z);
        if (r < 0.42 || r > r1) continue;
        let cost = Math.hypot(q.x - w.x, q.z - w.z) * 0.2 + Math.max(0, r - 0.5) * 6; // close by, so that the arm need not stretch
        for (const c of this.cafe.chairs) {
          const d = Math.hypot(c.x - q.x, c.z - q.z);
          if (d < 0.5) cost += c.by ? 99 : 2 - d;
        }
        for (const o of this.list) if (o !== w && Math.hypot(o.x - q.x, o.z - q.z) < 0.6) cost += 5;
        if (cost < 50 && (!best || cost < best.cost)) best = { ...q, cost };
      }
    return best;
  }
  /** Turn to a point and lean over it. */
  *lean(w, p, top) {
    w.face = p;
    w.bend = top > 1 ? 0.55 : 1;
    yield* wait(0.45);
  }
  *up(w) {
    w.left = w.right = w.face = null;
    w.flat.visible = false;
    w.bend = 0;
    yield* wait(0.3);
  }
  *wipe(w, p, secs) {
    const d = Math.hypot(p.x - w.x, p.z - w.z),
      k = Math.min(1, 0.6 / d), // no further than the hand gets
      x = w.x + (p.x - w.x) * k,
      z = w.z + (p.z - w.z) * k;
    for (let t = 0; t < secs; ) {
      t += yield;
      const q = t * 5.5;
      w.right = (w.hand ??= new Vector3()).set(x + Math.cos(q) * 0.1, p.y + 0.05, z + Math.sin(q) * 0.07);
      w.flat.position.set(w.right.x, p.y + 0.007, w.right.z);
      w.flat.rotation.y = w.yaw;
      w.flat.visible = true;
    }
    w.right = null;
    w.flat.visible = false;
  }
  /** Take a cup from the table or out of the player's hand, wipe, and carry it to the back bar. */
  *collect(w, c, model, take) {
    const p = cupAt(c);
    yield* this.lean(w, p, c.top);
    w.left = new Vector3(p.x, p.y + 0.06, p.z);
    yield* wait(0.5);
    take();
    w.left = null;
    const it = (w.held[model] ??= build(model));
    it.set((it.level = 0));
    w.h.take('L', it);
    yield* this.wipe(w, p, 2.2);
    yield* this.up(w);
    yield* this.walk(w, SINK);
    yield* wait(0.5);
    w.h.take('L', null);
  }
  *clear(w, c) {
    const at = this.spot(w, cupAt(c));
    c.crew = w;
    if (at && (yield* this.walk(w, at, () => !c.by && c.cup)) && !c.by)
      yield* this.collect(w, c, c.cup, () => this.service.take(c));
    else if (!at) c.skip = 30; // somebody sits too close: try again later
  }
  *polish(w, c) {
    const p = cupAt(c),
      at = this.spot(w, p);
    c.crew = w;
    if (!at || !(yield* this.walk(w, at, () => !c.by)) || c.by) return;
    yield* this.lean(w, p, c.top);
    yield* this.wipe(w, p, 3);
    yield* this.up(w);
  }
  *ashes(w, t) {
    t.by = w;
    const at = this.spot(w, t);
    if (!at || !(yield* this.walk(w, at))) return;
    this.cafe.speak(w.who.voice, w.who.ash, w, w.who.name, this.player, 5);
    yield* this.lean(w, t, t.y);
    w.left = new Vector3(t.x, t.y + 0.05, t.z);
    yield* wait(0.5);
    t.out = true;
    this.service.showTray(t);
    w.left = null;
    const it = (w.held.tray ??= tray());
    it.rest = 0;
    w.h.take('L', it);
    yield* this.wipe(w, t, 1.4);
    yield* this.up(w);
    const bin = this.spot(w, BIN, 0.9);
    if (bin) yield* this.walk(w, bin);
    w.face = BIN;
    for (let k = 0; k < 1.5; ) {
      k += yield;
      it.rest = -2.1 * Math.sin(Math.min(1, k / 1.5) * Math.PI); // tip it over the bin, and back
    }
    it.rest = 0;
    t.butts = 0;
    w.face = null;
    yield* this.walk(w, this.spot(w, t) ?? at);
    yield* this.lean(w, t, t.y);
    w.h.take('L', null);
    t.out = false;
    this.service.showTray(t);
    yield* this.up(w);
  }
  /** Ask the player. The director shows the prompt while w.ask is set, and the talk sets ask.answer to 'take' or 'keep'. */
  *offer(w, g) {
    this.asked.add(g.tag);
    const same = () => this.guest()?.tag === g.tag,
      at = this.spot(w, cupAt(g.c), 1.05);
    if (!at || !(yield* this.walk(w, at, same))) {
      this.asked.delete(g.tag); // no way to the table just now: try again in a while
      this.still = 0;
      return;
    }
    w.face = this.player;
    yield* wait(0.3);
    const { cup } = w.who;
    w.h.talk = 2;
    this.cafe.speak(cup.voice, cup.hello, w, cup.name, this.player, 6, true);
    w.ask = { t: REPLY, open: false, answer: null };
    while (w.ask.t > 0 && !w.ask.answer && (w.ask.open || same())) {
      const dt = yield;
      if (!w.ask.open) w.ask.t -= dt;
    }
    const yes = w.ask.answer === 'take';
    w.ask = w.face = null;
    if (yes && same()) yield* this.collect(w, g.c, g.model, g.take);
  }
  *home(w) {
    yield* this.walk(w, HOMES[w.i]);
    w.v = 0;
  }

  /** The next thing to do, or nothing. */
  next(w) {
    if (w.i === 2 && this.warmth.due) return this.warmth.job(w, this); // the cold terrace is Ebru's (warmth.js)
    if (w.i === 2 && this.warmth.called) return null;
    const g = this.guest();
    if (g && !this.asked.has(g.tag) && this.still > 5 && !this.list.some((q) => q !== w && !q.job && this.nearer(q, w, g.c)))
      return this.offer(w, g);
    const pick = (list) => list[Math.floor(this.r() * list.length)],
      full = this.service.trays.filter((t) => t.butts >= FULL && !t.by);
    if (full.length && (w.i === 2 || this.r() < 0.2)) return this.ashes(w, pick(full));
    const open = this.cafe.chairs.filter((c) => !c.by && !c.crew && !(c.skip > 0)),
      dirty = open.filter((c) => c.cup).sort((p, q) => Math.hypot(p.x - w.x, p.z - w.z) - Math.hypot(q.x - w.x, q.z - w.z));
    if (dirty.length) return this.clear(w, dirty[0]);
    if (this.r() < 0.45 && open.length) return this.polish(w, pick(open));
    return Math.hypot(w.x - HOMES[w.i].x, w.z - HOMES[w.i].z) > 0.5 ? this.home(w) : null;
  }
  nearer(q, w, c) {
    return Math.hypot(q.x - c.x, q.z - c.z) < Math.hypot(w.x - c.x, w.z - c.z);
  }
  /** Whoever waits for the player's answer. */
  get asking() {
    return this.list.find((w) => w.ask && !w.ask.open) ?? null;
  }

  update(dt, player) {
    this.player = player;
    const shown = Math.hypot(player.x - TILL.x, player.z - TILL.z) < 75;
    this.service.root.visible = shown;
    for (const w of this.list) w.h.root.visible = shown;
    if (!shown || !dt) return;
    const g = this.guest();
    this.still = g && g.tag === this.seen ? this.still + dt : 0;
    this.seen = g?.tag;
    for (const c of this.cafe.chairs) if (c.skip > 0) c.skip -= dt;
    for (const w of this.list) {
      if (w.hold > 0) {
        w.hold -= dt; // someone is talking to them
        w.v = damp(w.v, 0, 9, dt);
        w.yaw = dampAngle(w.yaw, Math.atan2(player.x - w.x, player.z - w.z), 7, dt);
      } else if (w.job) {
        if (w.job.next(dt).done) this.finish(w);
      } else if ((w.t -= dt) < 0) {
        w.job = this.next(w);
        w.job ? w.job.next(dt) : (w.t = this.warmth.called ? 0.5 : 3 + this.r() * 4);
      }
      this.draw(w, dt);
    }
  }
  finish(w) {
    for (const c of this.cafe.chairs) if (c.crew === w) c.crew = null;
    for (const t of this.service.trays) if (t.by === w) t.by = null;
    w.job = w.face = w.left = w.right = w.ask = null;
    w.bend = 0;
    w.t = 0.6 + this.r() * 2.5;
  }
  draw(w, dt) {
    const { h } = w;
    if (!w.job || w.face) w.v = damp(w.v, 0, 9, dt);
    if (w.face && !(w.hold > 0)) w.yaw = dampAngle(w.yaw, Math.atan2(w.face.x - w.x, w.face.z - w.z), 8, dt);
    h.root.position.set(w.x, floorAt(w.x, w.z), w.z);
    h.root.rotation.y = w.yaw;
    h.sneak = w.bend > 0.8;
    h.animate(dt, w.v);
    w.lean = damp(w.lean, w.bend * 0.45, 8, dt);
    h.chest.rotation.x += w.lean;
    h.head.rotation.x += w.lean * 0.2;
    if (w.left) h.touch('L', a.copy(w.left));
    if (w.right) h.touch('R', a.copy(w.right));
    w.hang.visible = !w.flat.visible && !h.R.item;
  }
  closest(x, z, reach) {
    let best = null;
    for (const w of this.list) {
      const d = Math.hypot(w.x - x, w.z - z);
      if (d < reach && !w.ask && !w.busy) [best, reach] = [w, d];
    }
    return best;
  }
  /** Keeps the player from walking through them. */
  push(pos, r) {
    for (const w of this.list) if (w.h.root.visible) nudge(w, pos, r);
  }
}
