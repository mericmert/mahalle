import { Vector3 } from 'three';
import { grip } from './body.js';
import { HEATING } from '../data/dialogue.js';
import { fresh } from '../game/talk.js';
import { buildRemote, buildStick } from '../world/heaters.js';
import { onTerrace, toWorld } from '../world/cafeMap.js';
import { clamp } from '../core/mathx.js';

/**
 * COLD ON THE TERRACE, a little scene of its own. When the player is out there, guests say that they are cold; Ebru comes with the
 * remote control, which does nothing, fetches a stick and pokes the button on the end of each of the four heaters. They stay on
 * for a while. Her part is one job in the manner of crew.js; the lines are HEATING in src/data/dialogue.js.
 */
const ON = 600, // seconds until they switch themselves off
  NEAR = 11, // how far away the scene is heard and its words are shown
  GIVE_UP = 30; // from this distance the guests stop complaining
const [MX, MZ] = toWorld(-10, 3);
const secs = (text) => 1.2 + text.length * 0.06,
  mix = (a, b, k) => a + (b - a) * k,
  ease = (k) => k * k * (3 - 2 * k);
const LOW = [0.2, 0.05, 0.28], // where a hand carries something, and where it holds the remote and the stick up
  POINT = [0.1, 0.44, 0.44],
  PUSH = [0, 0.4, 0.34],
  CARRY = 0.72; // how much of the stick is above the hand while walking
const v = new Vector3();

function* wait(s) {
  while (s > 0) s -= yield;
}

export class Warmth {
  constructor(cafe, heaters) {
    Object.assign(this, { cafe, heaters, here: 0, said: 0, t: 0, since: 0, left: 0, running: false });
    this.remote = buildRemote();
    this.stick = buildStick();
    this.stick.slide(CARRY);
    this.cold = new Set(); // guests who have complained
  }
  /** Time for Ebru to do something about it. */
  get due() {
    return !this.running && (this.said > 1 || (this.said > 0 && this.since > 7));
  }
  /** Guests are complaining: Ebru takes on nothing else. */
  get called() {
    return this.said > 0;
  }

  update(dt, player) {
    this.player = player;
    this.heaters.update(dt);
    if (this.running) return;
    if (this.heaters.lit) {
      if ((this.left -= dt) < 0) for (const u of this.heaters.units) this.heaters.switch(u, false);
      return;
    }
    const far = Math.hypot(player.x - MX, player.z - MZ) > GIVE_UP;
    if (far) return this.calm();
    this.here = onTerrace(player.x, player.z) ? this.here + dt : 0;
    if (this.said) this.since += dt;
    if (this.cafe.quiet || (this.here < 2 && !this.said) || (this.t -= dt) > 0) return;
    const g = this.guest((q) => !this.cold.has(q));
    this.t = 1;
    if (!g || !this.free) return;
    this.speak(g, fresh(HEATING.cold[g.who.voice]));
    this.cold.add(g);
    g.cold = true; // shivers, see guests.js
    g.t = Math.max(g.t, 75); // and stays to see it get warm
    this.said++;
    this.t = this.said < 3 ? 4.5 : 12;
  }
  calm() {
    for (const g of this.cold) g.cold = false;
    this.cold.clear();
    this.said = this.since = this.here = 0;
  }
  /** Someone at a terrace table, near the player, who has lines for this; rather one of the nearest. */
  guest(test = () => true) {
    const d = (g) => Math.hypot(g.x - this.player.x, g.z - this.player.z),
      list = this.cafe.list
        .filter((g) => g.state === 'sit' && g.seat.smoke && !g.with && HEATING.cold[g.who.voice] && d(g) < NEAR && test(g))
        .sort((a, b) => d(a) - d(b));
    return list[Math.floor(this.cafe.r() * Math.min(3, list.length))] ?? null;
  }

  // ---- Words and noises ----------------------------------------------------
  /** Nobody is talking just now. */
  get free() {
    const { voice, ui } = this.cafe;
    return !voice?.saying && !voice?.side && ui?.kind !== 'talk';
  }
  speak(g, text) {
    g.h.talk = secs(text) - 0.6;
    this.cafe.speak(g.who.voice, text, g, g.who.name, this.player, secs(text) + 0.6, true, NEAR);
    return secs(text);
  }
  *say(g, text) {
    for (let t = 0; t < 6 && !this.free; ) t += yield;
    yield* wait(this.speak(g, text));
  }
  *guestSays(kind) {
    const g = this.guest((q) => HEATING[kind][q.who.voice]);
    if (g) yield* this.say(g, HEATING[kind][g.who.voice]);
  }
  sound(at, play) {
    const { audio } = this.cafe.voice ?? {};
    if (audio && Math.hypot(at.x - this.player.x, at.z - this.player.z) < NEAR) play(audio);
  }

  // ---- What Ebru does --------------------------------------------------------
  /** Beside the button end of a heater, never under it: from there the stick goes up at a slant. */
  stand(w, u) {
    const { paths, chairs } = this.cafe,
      [x, z] = toWorld(u.lx + u.side * 1.42, u.lz),
      [ci, cj] = paths.cell({ x, z });
    let best = null;
    for (let i = ci - 3; i <= ci + 3; i++)
      for (let j = cj - 3; j <= cj + 3; j++) {
        if (!paths.at(i, j)) continue;
        const q = paths.point(i, j),
          r = Math.hypot(q.x - u.x, q.z - u.z);
        if (r < 0.45 || r > 1.15) continue;
        let cost = Math.hypot(q.x - x, q.z - z);
        for (const c of chairs) if (Math.hypot(c.x - q.x, c.z - q.z) < 0.5) cost += c.by ? 9 : 0.4;
        if (!best || cost < best.cost) best = { ...q, cost };
      }
    return best ?? { x, z };
  }
  /** Bring the thing in her hand from `from` to `to` (0 down, 1 up) while `pose` places it. */
  *move(from, to, time, pose) {
    for (let t = 0; t < time; ) {
      t += yield;
      pose(mix(from, to, ease(clamp(t / time, 0, 1))));
    }
  }
  /** The remote, held out at a heater. shake: how hard she shakes it. */
  point(w, k, shake = 0) {
    const s = Math.sin((this.shakeT = (this.shakeT ?? 0) + 0.45)) * shake,
      it = this.remote;
    for (let i = 0; i < 3; i++) it.home[i] = mix(LOW[i], POINT[i], k) + (i === 1 ? s * 0.035 : 0);
    it.rest = mix(0.4, 0.75, k) + s * 0.3;
    w.h.nod = -0.22 * k * (1 - shake);
  }
  /** The stick, with its tip at the button. in: 0 just before it, 1 pressing. off: how far beside it (a miss). */
  aim(w, u, k, push = 0, off = 0) {
    const { h } = w,
      it = this.stick;
    for (let i = 0; i < 3; i++) it.home[i] = mix(LOW[i], PUSH[i], k);
    h.chest.updateWorldMatrix(true, false);
    h.chest.worldToLocal(v.set(u.x, u.y + off, u.z));
    const y = v.y - it.home[1],
      z = v.z - it.home[2];
    it.rest = k * Math.atan2(z, y) + h.chest.rotation.x;
    it.slide(mix(CARRY, Math.hypot(y, z) - 0.09 * (1 - push), k));
    h.nod = -0.5 * k;
    // the other hand further up the stick
    w.left = k > 0.55 ? it.group.localToWorld((w.pole ??= new Vector3()).set(0, 0.25, 0)) : null;
    const { L } = h;
    L.open ??= L.hand.geometry;
    L.hand.geometry = w.left ? grip() : L.open;
  }
  *poke(w, u, off = 0) {
    const up = (q) => this.aim(w, u, 1, q, off);
    yield* this.move(0, 1, 0.22, up);
    if (off) this.sound(u, (a) => a.hiss(900, 0.05, 0.4));
    else {
      this.sound(u, (a) => a.heater());
      this.heaters.switch(u, true);
    }
    yield* this.move(1, 0, 0.3, up);
  }
  *press(w, u) {
    for (let n = 0; n < 3; n++) {
      this.sound(w, (a) => a.click());
      yield* this.move(0, Math.PI, 0.32, (q) => this.point(w, 1 - Math.sin(q) * 0.06));
    }
    yield* wait(0.5);
  }
  *job(w, crew) {
    const { ebru } = HEATING,
      { heaters, remote, stick } = this,
      d = (p, q) => Math.hypot(p.x - q.x, p.z - q.z),
      order = [];
    // Begin over the player's head, then always the nearest one
    for (const rest = [...heaters.units]; rest.length; ) {
      const from = order.at(-1) ?? this.player;
      rest.sort((a, b) => d(a, from) - d(b, from));
      order.push(rest.shift());
    }
    this.running = true;
    try {
      yield* crew.walk(w, this.stand(w, order[0]));
      w.face = this.player;
      yield* this.say(w, fresh(ebru.go));
      // The remote control
      w.busy = true;
      w.h.take('R', remote);
      w.face = order[0];
      yield* this.move(0, 1, 0.5, (k) => this.point(w, k));
      yield* this.press(w, order[0]);
      yield* this.say(w, fresh(ebru.dead));
      yield* this.guestSays('tip');
      yield* this.move(0, 1, 1.3, () => this.point(w, 0.7, 1));
      w.face = order[1];
      yield* this.move(0.7, 1, 0.3, (k) => this.point(w, k));
      yield* this.press(w, order[1]);
      yield* this.say(w, fresh(ebru.again));
      yield* this.move(1, 0, 0.4, (k) => this.point(w, k));
      w.h.take('R', null);
      w.face = this.player;
      yield* this.say(w, fresh(ebru.plan));
      w.busy = false;
      w.face = null;
      // The stick
      const [x, z] = toWorld(-6.52, 0.6),
        place = crew.spot(w, { x, z }, 1) ?? { x, z };
      yield* crew.walk(w, place);
      w.face = { x, z };
      yield* wait(0.5);
      heaters.stick.visible = false;
      w.h.take('R', stick);
      w.face = null;
      for (const [n, u] of order.entries()) {
        const at = this.stand(w, u);
        if (d(w, at) > 0.15) yield* crew.walk(w, at);
        w.face = u;
        w.busy = true;
        yield* wait(0.45);
        yield* this.move(0, 1, 0.7, (k) => this.aim(w, u, k));
        if (!n) yield* this.holdUp(w, u, this.speak(w, fresh(ebru.poke)));
        if (n === 1) {
          yield* this.poke(w, u, 0.11);
          yield* this.holdUp(w, u, this.speak(w, fresh(ebru.miss)) * 0.8);
        }
        yield* this.poke(w, u);
        yield* this.holdUp(w, u, 0.5);
        yield* this.move(1, 0, 0.5, (k) => this.aim(w, u, k));
        w.busy = false;
        w.h.nod = 0;
        if (!n) yield* this.say(w, fresh(ebru.one));
        w.face = null;
      }
      this.left = ON;
      w.face = this.player;
      yield* this.say(w, fresh(ebru.done));
      w.face = null;
      for (const g of this.cold) g.cold = false;
      yield* this.guestSays('warm');
      yield* crew.walk(w, place);
      w.face = { x, z };
      yield* wait(0.5);
    } finally {
      w.h.take('R', null);
      w.h.nod = 0;
      const { L } = w.h;
      if (L.open && !L.item) L.hand.geometry = L.open;
      heaters.stick.visible = true;
      w.busy = false;
      this.running = false;
      this.calm();
    }
  }
  /** Keep the stick where it is for some seconds. */
  *holdUp(w, u, time) {
    yield* this.move(0, 0, time, () => this.aim(w, u, 1));
  }
}
