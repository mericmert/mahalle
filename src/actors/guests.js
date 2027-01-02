import { Humanoid } from './humanoid.js';
import { build, underside } from './treats.js';
import { Smoke } from './smoke.js';
import { Laptop } from './laptop.js';
import { Vector3 } from 'three';
import { clamp, damp, dampAngle, rng, wrapAngle } from '../core/mathx.js';
import { toWorld, toLocal, floorAt, deskAt, TILL } from '../world/cafeMap.js';
import { MENU, PEOPLE, YES, CARD, GUEST_CODES } from '../data/dialogue.js';
import { GUESTS, OWNERS, EVRIM, introduce } from '../data/people.js';
import { DOGS } from '../data/places.js';
import { fresh } from '../game/talk.js';

const ease = (k) => {
  k = Math.max(0, Math.min(1, k));
  return k * k * (3 - 2 * k);
};
const TIP = new Vector3();
const W = (x, z) => {
  const [a, b] = toWorld(x, z);
  return { x: a, z: b };
};
/** Places in the queue, from the till back towards the door. */
export const SLOTS = [
  [-14, -7.05],
  [-13.02, -7.05],
  [-12.04, -7.05],
  [-11.06, -7.05],
  [-10.1, -6.95],
  [-9.3, -6.35],
  [-9.0, -5.4],
].map(([x, z]) => W(x, z));
const PICKUP = [
    [-18.3, -7.1],
    [-19.2, -6.75],
    [-17.5, -6.75],
    [-16.7, -7.1],
  ].map(([x, z]) => W(x, z)),
  EXITS = [W(25, 7), W(-29, 8.6)];
const LOOKS = [
  [0, 0x48698c, 0x2c3442],
  [1, 0xb5523b, 0x26272b],
  [1, 0xd8cfbd, 0x5b6c86],
  [0, 0x2f3338, 0x8b7a63],
  [0, 0x5f7a55, 0x2c3442],
  [1, 0x7a4b63, 0x26272b],
  [0, 0xd9d6cf, 0x4b4a47],
  [1, 0x8fa7b3, 0x2c3442],
  [0, 0xcf9a3d, 0x26272b],
  [1, 0x3f5d52, 0x5b6c86],
];

/** The queue itself: who stands where. The player joins it as 'me'. No drawing in here. */
export class Line {
  constructor() {
    this.list = [];
  }
  join(who) {
    if (!this.list.includes(who)) this.list.push(who);
    return this.list.indexOf(who);
  }
  leave(who) {
    const i = this.list.indexOf(who);
    if (i >= 0) this.list.splice(i, 1);
    return i >= 0;
  }
  place(who) {
    return this.list.indexOf(who);
  }
  get first() {
    return this.list[0] ?? null;
  }
}

/** Ways through the café on a 40 cm grid: round tables and counters, and past chairs only when there is no other way. */
class Paths {
  constructor(world, chairs) {
    this.q = 0.4;
    this.x0 = -31;
    this.z0 = -27.2;
    this.w = 146;
    this.h = 96;
    this.cost = new Float32Array(this.w * this.h);
    for (let j = 0; j < this.h; j++)
      for (let i = 0; i < this.w; i++) {
        const x = this.x0 + i * this.q,
          z = this.z0 + j * this.q,
          p = W(x, z);
        let c = world.blocked(p.x, p.z, 0.24, 0.3) ? 0 : 1;
        if (c)
          for (const s of chairs)
            if (Math.hypot(s.lx - x, s.lz - z) < 0.42) {
              c = 7;
              break;
            }
        this.cost[j * this.w + i] = c;
      }
  }
  cell(p) {
    const [x, z] = toLocal(p.x, p.z);
    return [Math.round((x - this.x0) / this.q), Math.round((z - this.z0) / this.q)];
  }
  at(i, j) {
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.cost[j * this.w + i];
  }
  /** Where a cell is in the world. */
  point(i, j) {
    return W(this.x0 + i * this.q, this.z0 + j * this.q);
  }
  /** The nearest cell one can stand on. */
  snap([i, j]) {
    for (let r = 0; r < 9; r++)
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++)
          if (Math.max(Math.abs(a), Math.abs(b)) === r && this.at(i + a, j + b)) return [i + a, j + b];
    return null;
  }
  find(from, to) {
    const s = this.snap(this.cell(from)),
      e = this.snap(this.cell(to));
    if (!s || !e) return [to];
    const n = this.w * this.h,
      g = new Float32Array(n).fill(1e9),
      back = new Int32Array(n).fill(-1),
      S = s[1] * this.w + s[0],
      E = e[1] * this.w + e[0],
      buckets = [[S]];
    g[S] = 0;
    for (let f = 0; f < buckets.length && f < 4000; f++)
      for (const k of buckets[f] ?? []) {
        // distances in tenths of a cell, so plain buckets keep the order
        if (Math.round(g[k] * 10) !== f) continue;
        if (k === E) {
          f = 1e9;
          break;
        }
        const i = k % this.w,
          j = (k - i) / this.w;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ]) {
          const c = this.at(i + a, j + b);
          if (!c || (a && b && (!this.at(i + a, j) || !this.at(i, j + b)))) continue;
          const m = k + a + b * this.w,
            v = g[k] + c * (a && b ? 1.4 : 1);
          if (v < g[m] - 1e-3) {
            g[m] = v;
            back[m] = k;
            (buckets[Math.round(v * 10)] ??= []).push(m);
          }
        }
      }
    if (back[E] < 0) return [to];
    const cells = [];
    for (let k = E; k >= 0; k = back[k]) cells.push([k % this.w, Math.floor(k / this.w)]);
    cells.reverse();
    const out = [];
    let i = 0;
    while (i < cells.length - 1) {
      let j = Math.min(cells.length - 1, i + 24);
      while (j > i + 1 && !this.clear(cells[i], cells[j])) j--;
      out.push(W(this.x0 + cells[j][0] * this.q, this.z0 + cells[j][1] * this.q));
      i = j;
    }
    out.push(to);
    return out;
  }
  clear(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
    for (let i = 1; i < n; i++)
      if (this.at(Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n)) !== 1) return false;
    return true;
  }
}

/** People who come in, queue, order, collect their drink, sit down with it or take it away. */
export class Cafe {
  /** chairs: every chair in the room; taken: seats that belong to the regulars. */
  constructor(world, scene, chairs, taken, count = 22) {
    this.line = new Line();
    this.r = rng(77);
    this.talkT = 0;
    this.clock = 0;
    this.mine = false;
    this.chairs = chairs.filter((c) => !taken.some((t) => Math.hypot(t.x - c.x, t.z - c.z) < 0.5));
    this.paths = new Paths(world, chairs);
    this.pick = new Array(PICKUP.length).fill(null);
    this.scene = scene;
    this.smoke = new Smoke(scene);
    this.voice = null;
    this.hour = 9;
    this.list = Array.from({ length: count }, (_, i) => {
      const [w, top, bottom] = LOOKS[i % LOOKS.length],
        h = new Humanoid({
          woman: !!w,
          top,
          bottom,
          tee: i % 3 === 0,
          denim: i % 2 === 0,
          shoes: [0xeeeae2, 0x2b2b2d, 0x7a5638][i % 3],
          scale: 0.94 + this.r() * 0.1,
          pack: i === 4,
        });
      scene.add(h.root);
      return { h, woman: !!w, x: 0, z: 0, yaw: 0, v: 0, hold: 0, state: 'away', t: 1 + i * 2, path: [], seat: null, item: null };
    });
    // Characters: dog owners have theirs, the others take turns (see data/people.js)
    for (const q of DOGS) if (q.guest !== undefined) this.list[q.guest].who = OWNERS[q.name];
    this.known = introduce(this.list, GUESTS);
    // Evrim, the second barista, works the machine and brings cups to the pick-up end.
    const h = new Humanoid({ face: 2, top: 0x17181a, apron: 0x5a3a2a, bottom: 0x23262b, shoes: 0x1b1b1d, tee: true });
    scene.add(h.root);
    this.maker = { h, who: EVRIM, hold: 0, ...W(-17.4, -10.35), lx: -17.4, goal: -17.4, v: 0, t: 0, yaw: 0 };
    // Some are already here when the game begins.
    const room = this.chairs.filter((c) => !c.smoke && !c.kept),
      terrace = this.chairs.filter((c) => c.smoke);
    this.list.slice(0, 11).forEach((g, i) => {
      const from = i % 2 ? terrace : room;
      let j = (i * 7 + 3) % from.length;
      while (from[j].by) j = (j + 1) % from.length;
      const c = from[j];
      this.serve(g);
      this.sit(g, c);
      g.t = 10 + i * 13;
    });
    this.list.slice(11, 14).forEach((g, i) => {
      const s = SLOTS[i];
      g.x = s.x;
      g.z = s.z;
      g.yaw = TILL.yaw + Math.PI;
      g.state = 'line';
      this.line.join(g);
      g.order = this.choose(g);
    });
  }
  /** One of their usual orders. */
  choose(g) {
    const { orders } = g.who,
      id = orders[Math.floor(this.r() * orders.length)];
    return MENU.find((m) => m.id === id);
  }
  /** A free chair: as often on the terrace as in all the rooms behind it. */
  free() {
    const out = this.r() < 0.5,
      all = this.chairs.filter((c) => !c.by && !c.crew && !c.kept && c.smoke === out),
      clean = all.filter((c) => !c.cup),
      open = clean.length ? clean : all;
    return open[Math.floor(this.r() * open.length)] ?? null;
  }
  /** Walk to a point. Benches have a `step`: the gap between the tables through which you get in (to) and out (from). */
  go(g, to, then, from = null) {
    const a = from?.step,
      b = to.step;
    g.path = [...(a ? [a] : []), ...this.paths.find(a ?? g, b ?? to), ...(b ? [to] : [])];
    g.then = then;
  }
  /**
   * What is said at the till: [seconds after the line before, who, line, how long it is shown]. Only for a coffee does Melda
   * ask for the code from the app. The last entry has no line: then the next guest steps up, sooner if you are waiting.
   */
  words(g) {
    const m = g.order,
      guest = (wait, line) => [wait, 'guest', line, 2.6],
      melda = (wait, line, secs) => [wait, 'melda', line, secs],
      out = [guest(0.4, m.want)];
    if (m.coffee && GUEST_CODES[g.who.voice]) {
      const { yes, no } = GUEST_CODES[g.who.voice],
        has = this.r() < 0.78;
      out.push(
        melda(2, fresh(CARD.ask), 3.6),
        guest(3.4, has ? fresh(yes) : no),
      );
      // her answer is left out while you wait in the queue, or it takes a minute
      if (!this.mine) out.push(melda(has ? 2.8 : 2, fresh(this.r() < 0.5 ? m.says : has ? CARD.ok : CARD.none), 3.6));
    } else out.push(melda(2.2, fresh(this.r() < 0.6 ? m.says : YES), 4.5));
    out.push([this.mine ? 1.6 : 2.4]);
    return out;
  }
  serve(g) {
    const m = (g.order ??= this.choose(g)),
      it = build(m.model, m.tone);
    g.side = ['cheesecake', 'kruvasan'].includes(m.model) ? 'L' : 'R';
    g.item = it;
    g.left = 6;
    it.level = 1;
    it.set(1);
    g.h.take(g.side, it);
    g.drink = null;
  }
  sit(g, c) {
    c.by = g;
    g.seat = c;
    g.state = 'sit';
    g.x = c.x;
    g.z = c.z;
    g.yaw = c.yaw;
    g.t = 55 + this.r() * 70;
    g.v = 0;
    g.next = 2 + this.r() * 6;
    if (c.work && g.side === 'R' && g.item) this.unpack(g, c);
    if (c.smoke && g.side === 'R' && this.r() < 0.7) this.light(g);
  }
  /** On the terrace: a cigarette in the left hand, the drink in the right. */
  light(g) {
    const it = (g.cigarette ??= build('cigarette'));
    it.k = 0;
    it.level = 1;
    it.set(1);
    it.glow(0);
    g.h.take('L', it);
    g.cig = { it, left: 8, t: 0, next: 1 + this.r() * 7, wisp: this.r(), out: false };
  }
  stub(g) {
    if (!g.cig) return;
    if (g.seat) this.service?.stub(g.seat);
    g.h.take('L', null);
    g.cig = null;
  }
  /** Lift, draw (the tip glows), lower, breathe out. */
  drag(g, dt, near) {
    const c = g.cig;
    if (!c) return;
    const { it } = c;
    if (near && (c.wisp -= dt) < 0) {
      c.wisp = 0.28;
      it.group.localToWorld(TIP.copy(it.ember));
      this.smoke.puff(TIP.x, TIP.y, TIP.z, [0, 0.12, 0], 0.11, 0.2, 2.4);
    }
    if (!c.t) {
      if (g.drink || (c.next -= dt) > 0) return;
      if (!c.left) return this.stub(g);
      c.left--;
      c.out = false;
    }
    c.t += dt;
    const up = ease(c.t / 0.8),
      down = ease((c.t - 2.1) / 0.8);
    it.k = up * (1 - down);
    it.glow(ease((c.t - 0.9) / 0.3) * (1 - ease((c.t - 1.9) / 0.4)));
    if (c.t > 0.9 && c.t < 2) it.set((it.level = Math.max(0.3, it.level - dt * 0.075)));
    if (c.t > 2.9) {
      // out of the mouth, ahead and slightly down
      if (near && (c.exhale = (c.exhale ?? 0) - dt) < 0) {
        c.exhale = 0.07;
        const s = Math.sin(g.yaw),
          q = Math.cos(g.yaw),
          y = g.seat.sit + 1.17 * g.h.root.scale.y,
          j = () => (this.r() - 0.5) * 0.14;
        this.smoke.puff(g.x + s * 0.2, y, g.z + q * 0.2, [s * 0.75 + j(), j() - 0.05, q * 0.75 + j()], 0.42, 0.2, 2.2);
      }
      if (c.t > 3.8) {
        c.t = it.k = 0;
        c.next = 7 + this.r() * 10;
      }
    }
  }
  /** In the work area people open a laptop and put their cup beside it. */
  unpack(g, c) {
    const cup = g.item;
    this.drop(g);
    if (!g.laptop) {
      g.laptop = new Laptop().open(1);
      this.scene.add(g.laptop.root);
    }
    g.laptop.place(deskAt(c), c.yaw);
    g.t += 60;
    const q = deskAt(c, 0.5, 0.27);
    cup.group.position.set(0, 0, 0);
    cup.group.rotation.set(0, 0, 0);
    cup.k = cup.sip = 0;
    cup.group.position.set(q.x, q.y - underside(cup), q.z);
    this.scene.add(cup.group);
    g.cup = cup;
  }
  pack(g) {
    g.laptop?.hide();
    g.cup?.group.removeFromParent();
    g.cup = null;
  }
  drop(g) {
    if (g.item) {
      g.h.take(g.side, null);
      g.item = null;
      g.h.nod = 0;
    }
  }
  away(g) {
    g.state = 'leave';
    g.cold = false;
    // Cups stay on the table for the workers (crew.js); paper cups and food go along
    if (g.seat && g.side === 'R' && g.order?.model !== 'paper') {
      this.drop(g);
      this.service?.put(g.seat, g.order.model);
    }
    this.pack(g);
    this.stub(g);
    const from = g.seat;
    if (g.seat) {
      g.seat.by = null;
      g.seat = null;
    }
    this.go(
      g,
      this.r() < 0.5 ? EXITS[0] : EXITS[1],
      () => {
        g.state = 'away';
        g.t = 3 + this.r() * 8;
        this.drop(g);
        g.order = null;
      },
      from,
    );
  }
  enter(g, player) {
    const e = [...EXITS].sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z))[
      this.r() < 0.75 ? 0 : 1
    ];
    g.x = e.x;
    g.z = e.z;
    g.state = 'come';
    g.order = this.choose(g);
    this.go(g, SLOTS[Math.min(this.line.list.length, SLOTS.length - 1)], () => {
      g.state = 'line';
      this.line.join(g);
    });
  }
  /** Speech nearby: heard at the right loudness, never over a story line. toYou: shown even when there is no sound. reach: how far away it is shown. */
  speak(who, text, at, name, player, secs = 2.6, toYou = false, reach = 6) {
    const d = Math.hypot(at.x - player.x, at.z - player.z);
    if (d > 12 || this.quiet) return;
    const heard = this.voice?.aside(who, text, Math.max(0.1, Math.min(1, 1.25 - d / 11)));
    if ((heard || toYou) && d < reach) this.ui?.say(name, text, secs);
  }

  // ---- The player in the queue --------------------------------------------
  get ahead() {
    const i = this.line.place('me');
    return i < 0 ? this.line.list.length : i;
  }
  joinMe() {
    this.line.join('me');
    this.mine = true;
    this.late = 0;
  }
  leaveMe() {
    this.line.leave('me');
    this.mine = false;
  }
  /** Where a newcomer would stand, or where you stand. */
  get tail() {
    return SLOTS[Math.min(this.mine ? this.line.place('me') : this.line.list.length, SLOTS.length - 1)];
  }
  get slot() {
    return this.mine ? SLOTS[Math.min(this.line.place('me'), SLOTS.length - 1)] : null;
  }

  update(dt, player, { hour, busy, night = 0, pixels = 900 }) {
    const far = Math.hypot(player.x - TILL.x, player.z - TILL.z);
    if (far > 75) {
      if (this.shown !== false) {
        this.shown = false;
        for (const g of this.list) {
          g.h.root.visible = false;
          g.laptop?.hide();
          if (g.cup) g.cup.group.visible = false;
        }
        this.maker.h.root.visible = false;
        this.smoke.points.visible = false;
      }
      return;
    }
    if (this.shown === false)
      for (const g of this.list)
        if (g.cup) {
          g.cup.group.visible = true;
          g.laptop.root.visible = true;
        }
    this.shown = true;
    this.quiet = busy;
    this.hour = hour;
    if (this.served && !busy) {
      this.served = false;
      this.leaveMe();
    }
    this.clock += dt;
    const coming = this.list.filter((g) => g.state === 'come').length;
    let order = null;
    for (const g of this.list) {
      if (g.state === 'away') {
        g.h.root.visible = false;
        if ((g.t -= dt) < 0 && this.line.list.length + coming < 4) this.enter(g, player);
        continue;
      }
      g.h.root.visible = true;
      if (g.hold > 0) {
        g.hold -= dt;
        if (g.state !== 'sit') {
          g.v = damp(g.v, 0, 9, dt);
          g.yaw = dampAngle(g.yaw, Math.atan2(player.x - g.x, player.z - g.z), 7, dt);
          this.draw(g, dt);
          continue;
        }
      }
      const i = g.state === 'line' ? this.line.place(g) : -1;
      if (i >= 0) {
        const s = SLOTS[Math.min(i, SLOTS.length - 1)],
          d = Math.hypot(s.x - g.x, s.z - g.z);
        g.path = d > 0.16 ? [s] : [];
        if (i === 0 && d < 0.3) order = g;
      } else if (g.state === 'wait') {
        if (g.t < 0 && !g.path.length) this.maker.goal = -19.2;
        if (!g.path.length && (g.t -= dt) < 0 && Math.abs(this.maker.lx - this.maker.goal) < 0.3) {
          this.pick[g.slot] = null;
          this.serve(g);
          const c = this.r() < 0.78 ? this.free() : null;
          if (c) {
            c.by = g;
            g.seat = c;
            g.state = 'toSeat';
            this.go(g, c, () => this.sit(g, c));
          } else this.away(g);
        }
      } else if (g.state === 'sit') {
        this.sip(g, dt);
        this.drag(g, dt, Math.hypot(player.x - g.x, player.z - g.z) < 26);
        if ((g.t -= dt) < 0 && !g.drink) this.away(g);
      }
      this.walk(g, dt, player);
      this.draw(g, dt);
    }
    // One order at a time; the till waits while the player is being served.
    if (order) {
      if (this.at !== order) {
        this.at = order;
        this.talkT = 0;
        this.script = this.words(order);
      }
      this.talkT += dt;
      const me = order,
        [wait, who, line, secs] = this.script[0],
        // nobody cuts the other short, unless a recording hangs
        now = this.talkT > wait && (!this.voice?.side || this.talkT > wait + 3);
      if (now && line) {
        this.script.shift();
        this.talkT = 0;
        if (who === 'guest') {
          me.h.talk = 1.8;
          this.speak(me.who.voice, line, me, me.who.name, player, secs);
        } else {
          this.barista.talk = 3;
          this.speak('barista', line, TILL, PEOPLE.barista.name, player, secs);
        }
      } else if (now) {
        // the next one needs a second or two to step up, so Melda can finish
        this.at = null;
        this.line.leave(me);
        const k = Math.max(0, this.pick.indexOf(null));
        this.pick[k] = me;
        me.slot = k;
        me.state = 'wait';
        me.t = 3 + this.r() * 3;
        this.go(me, PICKUP[k], null);
        this.maker.goal = -19.2;
        this.maker.t = 2.5;
      }
    }
    this.make(dt, player);
    this.smoke.update(dt, night, pixels);
    if (!this.mine) return;
    const s = this.slot,
      d = Math.hypot(s.x - player.x, s.z - player.z);
    this.late = d > 3.2 ? this.late + dt : 0;
    if (d > 9 || this.late > 9) {
      this.leaveMe();
      this.lost = true;
    }
  }
  walk(g, dt, player) {
    const p = g.path[0];
    if (!p) {
      g.v = damp(g.v, 0, 10, dt);
      if (g.state === 'line')
        g.yaw = dampAngle(g.yaw, this.line.place(g) === 0 ? TILL.yaw + Math.PI : TILL.yaw - Math.PI / 2, 6, dt);
      else if (g.state === 'wait') g.yaw = dampAngle(g.yaw, TILL.yaw + Math.PI, 6, dt);
      return;
    }
    const dx = p.x - g.x,
      dz = p.z - g.z,
      d = Math.hypot(dx, dz),
      last = g.path.length === 1;
    let block = 0;
    for (const o of this.list) {
      if (o === g || o.state === 'away' || o.state === 'sit') continue;
      const a = o.x - g.x,
        b = o.z - g.z,
        q = Math.hypot(a, b);
      if (q < 0.75 && a * dx + b * dz > 0.3 * q * d && o.v < 0.3 + g.v && this.list.indexOf(o) < this.list.indexOf(g))
        block = Math.max(block, 1 - q / 0.75);
    }
    const pd = Math.hypot(player.x - g.x, player.z - g.z);
    if (pd < 0.8 && (player.x - g.x) * dx + (player.z - g.z) * dz > 0) block = Math.max(block, 0.7);
    g.stuck = block ? (g.stuck ?? 0) + dt : 0;
    if (g.stuck > 1.6) block = 0;
    if (g.stuck > 3) g.stuck = 0;
    g.v = damp(g.v, (g.state === 'line' ? 0.9 : 1.25) * (1 - block) * (last ? Math.min(1, 0.35 + d) : 1), 7, dt);
    const m = Math.min(d, g.v * dt);
    if (d > 1e-4) {
      g.x += (dx / d) * m;
      g.z += (dz / d) * m;
    }
    if (d > 0.08) g.yaw = dampAngle(g.yaw, Math.atan2(dx, dz), 8, dt);
    if (d < (last ? 0.12 : 0.3)) {
      g.path.shift();
      if (!g.path.length) {
        const f = g.then;
        g.then = null;
        f?.();
      }
    }
  }
  /** A seated guest lifts the cup now and then. */
  sip(g, dt) {
    const it = g.item;
    if (!it) return;
    if (!g.drink) {
      if (g.cig?.t || (g.next -= dt) > 0) return;
      if (g.left <= 1) {
        g.next = 99;
        return;
      }
      g.drink = { t: 0, from: g.left / 6 };
      g.left--;
    }
    const a = g.drink;
    a.t += dt;
    const up = ease(a.t / 0.7),
      out = ease((a.t - 1.7) / 0.7),
      p = (a.t - 0.7) / 0.9;
    it.k = up * (1 - out);
    it.sip = g.side === 'R' ? Math.max(0, Math.min(1, p * 2.5)) * (1 - out) : 0;
    g.h.nod = g.side === 'R' ? (it.straw ? 0.14 * it.k : -0.24 * it.sip) : 0.12 * it.k;
    if (p > 0) {
      it.level = a.from - ease(p) / 6;
      it.set(Math.max(0.02, it.level));
    }
    if (out >= 1) {
      it.k = it.sip = 0;
      g.h.nod = 0;
      g.drink = null;
      g.next = 5 + this.r() * 9;
    }
  }
  make(dt, player) {
    const m = this.maker,
      d = m.goal - m.lx;
    if (m.hold > 0) {
      // talking with the player across the counter
      m.hold -= dt;
      m.v = damp(m.v, 0, 9, dt);
      m.yaw = dampAngle(m.yaw, Math.atan2(player.x - m.x, player.z - m.z) - TILL.yaw, 7, dt);
      m.h.root.rotation.y = TILL.yaw + m.yaw;
      m.h.animate(dt, 0);
      return;
    }
    m.t -= dt;
    if (m.t < 0 && Math.abs(d) < 0.1) {
      m.goal = m.goal < -18 ? -16.6 - this.r() : -19.2;
      m.t = 3 + this.r() * 4;
    }
    m.v = damp(m.v, Math.abs(d) > 0.1 ? 1.1 : 0, 8, dt);
    m.lx += Math.sign(d) * Math.min(Math.abs(d), m.v * dt);
    m.yaw = dampAngle(
      m.yaw,
      Math.abs(d) > 0.3 ? (Math.sign(d) * Math.PI) / 2 : m.lx < -18.4 ? 0 : Math.PI * (m.t % 4 < 2 ? 0 : 1),
      7,
      dt,
    );
    const p = W(m.lx, -10.35);
    m.x = p.x;
    m.z = p.z;
    m.h.root.visible = true;
    m.h.root.position.set(p.x, 0.085, p.z);
    m.h.root.rotation.y = TILL.yaw + m.yaw;
    m.h.animate(dt, m.v);
  }
  draw(g, dt) {
    const r = g.h.root;
    r.position.set(g.x, g.state === 'sit' ? g.seat.sit : floorAt(g.x, g.z), g.z);
    r.rotation.y = g.yaw;
    g.h.animate(dt, g.state === 'sit' ? 0 : g.v, g.state === 'sit' ? 'sit' : 'walk');
    // Look at whoever talks to them at the table (ceyda.js)
    const to = g.with && g.state === 'sit' ? wrapAngle(Math.atan2(g.with.x - g.x, g.with.z - g.z) - g.yaw) : 0;
    g.look = damp(g.look ?? 0, clamp(to, -1.05, 1.05), 5, dt);
    if (Math.abs(g.look) > 0.01) g.h.head.rotation.y += g.look;
    if (g.cup) g.h.type(g.laptop.root);
    if (g.cold && g.state === 'sit') {
      // shivering, in bouts (warmth.js)
      const t = g.h.clock,
        k = Math.max(0, Math.sin(t * 1.3) + 0.35);
      g.h.chest.rotation.x += 0.13;
      g.h.chest.rotation.z += Math.sin(t * 52) * 0.014 * k;
      g.h.head.rotation.y += Math.sin(t * 47) * 0.02 * k;
    }
  }
  closest(x, z, reach) {
    let top = null,
      n = reach;
    for (const g of this.list) {
      if (g.state === 'away' || this.at === g) continue;
      const d = Math.hypot(g.x - x, g.z - z);
      if (d < n) {
        n = d;
        top = g;
      }
    }
    return top;
  }
  /** Keeps the player from walking through people. */
  push(pos, r) {
    for (const g of this.list) {
      if (g.state === 'away') continue;
      const dx = pos.x - g.x,
        dz = pos.z - g.z,
        d = Math.hypot(dx, dz),
        m = r + 0.24;
      if (d < m && d > 1e-4) {
        pos.x += (dx / d) * (m - d);
        pos.z += (dz / d) * (m - d);
      }
    }
  }
  get actors() {
    return [...this.list.map((g) => g.h.root), this.maker.h.root];
  }
}
