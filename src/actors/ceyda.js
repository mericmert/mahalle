import { ceydaLook } from './ceydaLook.js';
import { nudge } from './staff.js';
import { HOST, FLOOR, floorAt } from '../world/cafeMap.js';
import { CEYDA, ROUNDS, VISITS, named } from '../data/dialogue.js';
import { clamp, damp, dampAngle, rng, wrapAngle } from '../core/mathx.js';

/**
 * CEYDA, who runs Kaffee Schütz in the game; her looks are in ceydaLook.js. That she owns the café is part of the story.
 * She stands beside the pastry cabinet, makes rounds of the tables, asks the guests how they are, says goodbye to those who
 * leave, and now and then comes to the player for a chat. Like the workers in crew.js she does one job at a time, a generator
 * that gets dt at each `yield`. Her lines: PEOPLE.ceyda, PEOPLE.visit, ROUNDS and VISITS in src/data/dialogue.js.
 */
const REPLY = 14, // seconds she waits for the player's answer
  AGAIN = 170, // seconds until she comes to the player again
  GUEST_AGAIN = 240; // and to the same guest
const secs = (text) => 1.3 + text.length * 0.062;

function* wait(s) {
  while (s > 0) s -= yield;
}

export class Ceyda {
  constructor(scene, world) {
    Object.assign(this, { x: HOST.x, z: HOST.z, yaw: HOST.yaw, v: 0, look: 0, hold: 0, i: 9, job: null, t: 10 });
    Object.assign(this, { face: null, ask: null, clock: 0, next: 35, byeT: 0, glance: null });
    this.r = rng(61);
    this.last = new Map(); // who was visited, and when
    this.bid = new WeakSet(); // guests on their way out who have had their goodbye
    this.turns = {};
    /** Set by the director: the player if they are in the café with time to talk, { x, z, drink }, or null. */
    this.guest = () => null;
    this.handle = () => '';
    this.world = world;
    this.h = ceydaLook();
    this.h.root.position.set(this.x, FLOOR, this.z);
    this.h.root.rotation.y = this.yaw;
    scene.add(this.h.root);
    this.place = world.addCircle(this.x, this.z, 0.3, 1.7);
  }
  /**
   * Called once the guests have planned their ways round her place: from now on she walks, so the fixed obstacle goes.
   * crew: lends its way of walking; regulars: guests who never leave.
   */
  join(cafe, crew, regulars) {
    Object.assign(this, { cafe, crew, regulars });
    this.world.remove(this.place);
  }

  // ---- What she says ---------------------------------------------------------
  /** The next line of a list, so that none comes back before all have been said. */
  turn(key, list) {
    const n = (this.turns[key] = (this.turns[key] ?? Math.floor(this.r() * list.length)) + 1);
    return list[n % list.length];
  }
  say(text) {
    this.h.talk = secs(text) - 0.6;
    this.cafe.speak('ceyda', text, this, CEYDA, this.player, secs(text) + 0.6, true);
    return secs(text);
  }

  // ---- What she does, step by step -------------------------------------------
  /** A free spot to talk to someone from: an arm's length away, rather in front of them than behind. */
  spot(p, yaw = null) {
    const { paths, chairs } = this.cafe,
      [ci, cj] = paths.cell(p);
    let best = null;
    for (let i = ci - 4; i <= ci + 4; i++)
      for (let j = cj - 4; j <= cj + 4; j++) {
        if (!paths.at(i, j)) continue;
        const q = paths.point(i, j),
          dx = q.x - p.x,
          dz = q.z - p.z,
          r = Math.hypot(dx, dz);
        if (r < 0.7 || r > 1.45) continue;
        if (chairs.some((c) => c.by && Math.hypot(c.x - q.x, c.z - q.z) < 0.5)) continue;
        if (this.crew.list.some((w) => Math.hypot(w.x - q.x, w.z - q.z) < 0.6)) continue;
        const behind = yaw === null ? 0 : 1 - (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / r,
          cost = Math.hypot(q.x - this.x, q.z - this.z) * 0.15 + Math.abs(r - 1) * 3 + behind * 1.3;
        if (!best || cost < best.cost) best = { ...q, cost };
      }
    return best;
  }
  /** Ask a guest something, hear the answer, say something nice. */
  *visit(g) {
    const here = () => !g.state || (g.state === 'sit' && g.t > 1),
      at = this.spot(g, g.yaw);
    this.last.set(g, this.clock);
    if (!at || !(yield* this.crew.walk(this, at, here))) return;
    g.t = Math.max(g.t ?? 0, 16); // nobody gets up in the middle of a talk
    this.face = g;
    g.with = this;
    yield* wait(0.5);
    const kinds = ['well', 'drink', 'well', 'busy', 'well', 'robots'].filter((k) => g.who[k]),
      kind = this.turn('kind', kinds);
    yield* wait(this.say(this.turn(`ask ${kind}`, ROUNDS[kind].ask)));
    const answer = g.who[kind];
    g.h.talk = secs(answer) - 0.6;
    this.cafe.speak(g.who.voice, answer, g, g.who.name, this.player, secs(answer) + 0.6, true);
    yield* wait(secs(answer) + 0.2);
    yield* wait(this.say(this.turn(`close ${kind}`, ROUNDS[kind].close)));
  }
  /** Come to the player. The director shows the prompt while `asking` is set. */
  *greet(p) {
    const from = { x: p.x, z: p.z },
      still = () => {
        const q = this.guest();
        return !!q && Math.hypot(q.x - from.x, q.z - from.z) < 1.5;
      },
      at = this.spot(p);
    this.next = this.clock + 25; // no way to the player just now: soon again
    if (!at || !(yield* this.crew.walk(this, at, still))) return;
    this.next = this.clock + AGAIN;
    this.face = this.player;
    yield* wait(0.4);
    const list = VISITS.filter((q) => !q.drink || p.drink),
      line = named(this.turn('visit', list).say, this.handle());
    this.say(line);
    const ask = (this.ask = { line, t: REPLY, open: false, done: false });
    while (!ask.done && (ask.open || (ask.t > 0 && still()))) {
      const dt = yield;
      if (!ask.open) ask.t -= dt;
    }
    this.ask = null;
    if (!ask.done && still()) yield* wait(this.say(this.turn('later', ROUNDS.later)));
  }
  *home() {
    yield* this.crew.walk(this, HOST);
    // The last step: her own place is not on the walking grid
    for (let t = 0; t < 3; ) {
      const dt = yield,
        dx = HOST.x - this.x,
        dz = HOST.z - this.z,
        d = Math.hypot(dx, dz),
        m = Math.min(d, 0.8 * dt);
      t += dt;
      if (d < 0.02) break;
      this.v = damp(this.v, d > 0.15 ? 0.8 : 0, 8, dt);
      this.yaw = dampAngle(this.yaw, d > 0.15 ? Math.atan2(dx, dz) : HOST.yaw, 8, dt);
      this.x += (dx / d) * m;
      this.z += (dz / d) * m;
    }
  }
  *round() {
    for (let n = 2 + Math.floor(this.r() * 3); n > 0; n--) {
      const g = this.pick();
      if (!g) break;
      try {
        yield* this.visit(g);
      } finally {
        g.with = this.face = null;
        this.v = 0;
      }
      yield* wait(0.6 + this.r());
      if (this.wanted()) return; // the player comes first, straight from here
    }
    yield* this.home();
  }
  /** The guest whose turn it is: not visited lately, and close by. */
  pick() {
    const open = [...this.cafe.list.filter((g) => g.state === 'sit' && g.t > 20), ...this.regulars].filter(
      (g) => this.clock - (this.last.get(g) ?? -999) > GUEST_AGAIN,
    );
    let best = null;
    for (const g of open) {
      const cost = Math.hypot(g.x - this.x, g.z - this.z) + this.r() * 5;
      if (!best || cost < best.cost) best = { g, cost };
    }
    return best?.g ?? null;
  }
  wanted() {
    return this.clock > this.next ? this.guest() : null;
  }
  /** Waiting for the player's answer. */
  get asking() {
    return this.ask && !this.ask.open ? this.ask : null;
  }
  get atHome() {
    return Math.hypot(this.x - HOST.x, this.z - HOST.z) < 0.1;
  }

  update(dt, player) {
    const d = Math.hypot(player.x - this.x, player.z - this.z);
    if (d > 60 || !dt) return;
    this.player = this.crew.player = player;
    this.clock += dt;
    if (this.hold > 0) {
      this.hold -= dt; // the player is talking to her
      this.v = damp(this.v, 0, 9, dt);
    } else if (this.job) {
      if (this.job.next(dt).done) {
        this.job = this.face = this.ask = null;
        this.t = this.atHome ? 9 + this.r() * 12 : 0.2;
      }
    } else if ((this.t -= dt) < 0) {
      const p = this.wanted();
      this.job = p ? this.greet(p) : this.pick() ? this.round() : this.atHome ? null : this.home();
      this.job?.next(dt);
      this.t = 5;
    }
    this.goodbye(dt);
    this.draw(dt, player, d);
  }
  /** A word to whoever walks out past her. */
  goodbye(dt) {
    this.byeT -= dt;
    if (this.glance && (this.glance.t -= dt) < 0) this.glance = null;
    for (const g of this.cafe.list) {
      if (g.state !== 'leave') this.bid.delete(g);
      else if (this.byeT < 0 && !this.face && !(this.hold > 0) && !this.bid.has(g) && Math.hypot(g.x - this.x, g.z - this.z) < 4.5) {
        this.bid.add(g);
        this.byeT = 7;
        this.glance = { g, t: 2.6 };
        this.say(this.turn('bye', ROUNDS.bye));
      }
    }
  }
  draw(dt, player, d) {
    const { h } = this,
      talked = this.hold > 0,
      idle = !this.job && !talked,
      near = idle && d < 3.6,
      at = talked || near ? player : (this.face ?? this.glance?.g),
      to = at ? Math.atan2(at.x - this.x, at.z - this.z) : HOST.yaw;
    if (talked || this.face || idle) {
      this.v = damp(this.v, 0, 9, dt);
      this.yaw = dampAngle(this.yaw, to, at ? 5 : 1.6, dt);
    }
    h.root.position.set(this.x, floorAt(this.x, this.z), this.z);
    h.root.rotation.y = this.yaw;
    h.animate(dt, this.v);
    this.look = damp(this.look, at ? clamp(wrapAngle(to - this.yaw), -0.8, 0.8) : 0, 5, dt);
    h.head.rotation.y = h.head.rotation.y * (at ? 0.3 : 1) + this.look;
  }
  /** Keeps the player from walking through her. */
  push(pos, r) {
    nudge(this, pos, r);
  }
}
