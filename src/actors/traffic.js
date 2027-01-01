import * as THREE from 'three';
import { rng, clamp, damp, wrapAngle } from '../core/mathx.js';
import { CarFleet, CAR_COLORS } from '../world/cars.js';
import { buildService } from '../world/serviceCars.js';

/** Emergency and recovery vehicles on the road, besides the ordinary cars. */
const FLEET = ['police', 'ambulance', 'tow', 'fire', 'police', 'ambulance'];
const CALL = 24,
  REST = 46; // seconds with and without the siren

/** Cars that follow the real one-way network, queue behind each other and stop for the player. */
export class Traffic {
  /** signals: the traffic lights, see world/signals.js */
  constructor(net, parked, signals, count = 24) {
    this.signals = signals;
    this.time = 0;
    this.dark = 0;
    this.graph = net.graph();
    this.keys = [...this.graph.keys()].filter((k) => this.graph.get(k).out.length);
    this.r = rng(77);
    this.root = new THREE.Group();
    this.cars = [];
    this.parked = parked;
    this.o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const van = i % 6 === 5,
        taxi = !van && i % 3 === 1;
      const c = {
        type: van ? 'van' : 'car',
        taxi,
        color: taxi
          ? 0xf5b916
          : van
            ? [0xf2f3f2, 0x8fc4dc, 0x2b2e33][i % 3]
            : CAR_COLORS[Math.floor(this.r() * CAR_COLORS.length)],
        v: 0,
        cruise: 7.5 + this.r() * 4,
        seed: i,
      };
      this.spawn(c, null);
      this.cars.push(c);
    }
    FLEET.forEach((type, i) => {
      const m = buildService(type),
        c = { type, m, half: m.spec.L / 2, v: 0, cruise: m.spec.cruise, seed: count + i, clock: i * 17 };
      this.spawn(c, null);
      this.cars.push(c);
      this.root.add(m.root);
    });
    this.fleet = new CarFleet([...this.cars.filter((c) => !c.m), ...parked.map((p) => ({ type: 'car', ...p, still: true }))]);
    this.root.add(this.fleet.root);
  }
  set night(n) {
    this.dark = n;
    this.fleet.night(n);
  }

  spawn(c, avoid) {
    for (let tries = 0; tries < 60; tries++) {
      const k = this.keys[Math.floor(this.r() * this.keys.length)],
        p = this.graph.get(k).p;
      if (avoid && Math.hypot(p[0] - avoid.x, p[1] - avoid.z) < 170) continue;
      if (this.cars.some((o) => o !== c && Math.hypot(o.x - p[0], o.z - p[1]) < 16)) continue;
      c.pts = [p];
      c.node = k;
      c.s = 0;
      c.dead = false;
      c.lane = c.taxi ? 0.99 : this.r(); // taxis keep to the pavement side
      if (!this.extend(c)) continue;
      this.pose(c);
      c.yaw = c.want;
      return;
    }
    c.dead = true;
    c.x = c.z = 9999;
    c.yaw = 0;
  }
  extend(c) {
    const n = this.graph.get(c.node),
      prev = c.pts.at(-2);
    let opts = n?.out ?? [];
    if (prev)
      opts = opts
        .map((o) => {
          const q = this.graph.get(o.to).p;
          return {
            o,
            turn: Math.abs(wrapAngle(Math.atan2(q[0] - n.p[0], q[1] - n.p[1]) - Math.atan2(n.p[0] - prev[0], n.p[1] - prev[1]))),
          };
        })
        .filter((q) => q.turn < 1.9)
        .sort((a, b) => a.turn - b.turn)
        .map((q) => q.o);
    if (!opts.length) return false;
    const pick = opts[this.r() < 0.68 ? 0 : Math.floor(this.r() * opts.length)],
      { road } = pick,
      lanes = Math.max(1, Math.floor(road.w / 3.2));
    // Right-hand traffic. Offsets are metres to the right of the direction of travel.
    const off = road.oneway ? (Math.floor(c.lane * lanes) - (lanes - 1) / 2) * 3.1 : road.w / 4;
    c.node = pick.to;
    const q = [...this.graph.get(pick.to).p];
    q.off = off;
    c.pts.push(q);
    return true;
  }
  point(c, s) {
    let i = 1,
      acc = 0,
      l = 0;
    for (; i < c.pts.length; i++) {
      l = Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]);
      if (s <= acc + l || i === c.pts.length - 1) break;
      acc += l;
    }
    const a = c.pts[i - 1],
      b = c.pts[i],
      t = l ? clamp((s - acc) / l, 0, 1) : 0;
    return {
      x: a[0] + (b[0] - a[0]) * t,
      z: a[1] + (b[1] - a[1]) * t,
      dx: l ? (b[0] - a[0]) / l : 0,
      dz: l ? (b[1] - a[1]) / l : 1,
      off: b.off ?? 0,
    };
  }
  pose(c) {
    // Average a short window so corners and lane offsets blend instead of snapping.
    let x = 0,
      z = 0,
      dx = 0,
      dz = 0,
      off = 0;
    for (const k of [-3, -1, 1, 3]) {
      const p = this.point(c, Math.max(0, c.s + k));
      x += p.x / 4;
      z += p.z / 4;
      dx += p.dx;
      dz += p.dz;
      off += p.off / 4;
    }
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    c.x = x - dz * off;
    c.z = z + dx * off;
    c.want = Math.atan2(dx, dz);
  }
  /** player: {x, z}; blocks: other things standing in the road, such as the player's car. */
  update(dt, player, playerR, blocks = []) {
    this.time += dt;
    for (const c of this.cars) {
      if (c.dead) {
        this.spawn(c, player);
        continue;
      }
      let total = 0;
      for (let i = 1; i < c.pts.length; i++) total += Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]);
      while (total < c.s + 24) {
        if (!this.extend(c)) {
          c.ending = true;
          break;
        }
        const n = c.pts.length;
        total += Math.hypot(c.pts[n - 1][0] - c.pts[n - 2][0], c.pts[n - 1][1] - c.pts[n - 2][1]);
      }
      while (c.pts.length > 3) {
        const l = Math.hypot(c.pts[1][0] - c.pts[0][0], c.pts[1][1] - c.pts[0][1]);
        if (c.s < l + 6) break;
        c.s -= l;
        total -= l;
        c.pts.shift();
      }
      const fx = Math.sin(c.yaw),
        fz = Math.cos(c.yaw),
        a = this.point(c, c.s + 14),
        bend = Math.abs(wrapAngle(Math.atan2(a.dx, a.dz) - c.yaw));
      c.call = !!c.m?.spec.siren && (c.clock = (c.clock + dt) % (CALL + REST)) < CALL;
      const long = c.half ? c.half - 2.25 : 0; // how much further the nose reaches than an ordinary car's
      let target = (c.call ? 13 : c.cruise) * (1 - clamp(bend / 1.8, 0, 0.62));
      // Traffic lights. With the siren on, slow down and go through.
      const line = this.signals ? this.signals.stop(c.x, c.z, c.yaw, c.v) - 2.9 - long : Infinity;
      if (c.call) target = line < 12 ? Math.min(target, 6) : target;
      else if (line < 30) target = Math.min(target, Math.max(0, line * 0.75));
      if (c.berth !== undefined) target = Math.min(target, Math.max(0, c.berth * 0.75)); // a taxi pulling up, see taxis.js
      if (c.halt > 0) {
        c.halt -= dt;
        target = 0;
      }
      const see = (x, z, lat, reach, gap) => {
        const rx = x - c.x,
          rz = z - c.z,
          f = rx * fx + rz * fz,
          s = Math.abs(rx * fz - rz * fx);
        if (f > 0 && f < reach + long && s < lat) target = Math.min(target, Math.max(0, (f - gap - long) * 0.9));
      };
      see(player.x, player.z, 1.5 + playerR, 16, 4.6 + playerR * 2.2);
      for (const b of blocks) see(b.x, b.z, 2, 17, 6.8);
      for (const o of this.cars) {
        if (o === c || o.dead) continue;
        const same = Math.cos(o.yaw - c.yaw) > 0.5;
        if (same) see(o.x, o.z, 1.7, 17, 6.6 + (o.half ? o.half - 2.25 : 0));
        else if (o.seed < c.seed) see(o.x, o.z, 2.1, 10, 6);
      }
      // Give up a permanent deadlock out of sight of the player.
      c.stuck = c.v < 0.2 && line > 30 ? (c.stuck ?? 0) + dt : 0;
      const far = Math.hypot(c.x - player.x, c.z - player.z);
      if ((c.stuck > 14 && far > 70) || c.s >= total - 1) {
        if (far > 90) {
          c.ending = false;
          this.spawn(c, player);
          c.v = 0;
          continue;
        }
        target = 0;
      }
      c.v = damp(c.v, target, target < c.v ? 5 : 1.1, dt);
      c.s += c.v * dt;
      this.pose(c);
      c.yaw += wrapAngle(c.want - c.yaw) * (1 - Math.exp(-9 * dt));
    }
    for (const c of this.cars) c.spin = ((c.spin ?? 0) + (c.v * dt) / 0.32) % 6.2831853;
    for (const c of this.cars) {
      if (!c.m) continue;
      c.m.root.position.set(c.x, 0.07, c.z);
      c.m.root.rotation.y = c.yaw;
      c.m.roll(c.spin * (0.32 / c.m.R));
      c.m.light(c.call || c.type === 'tow', this.time + c.seed, this.dark);
    }
    this.fleet.update(player);
  }
  /** The loudest siren from here: { k: 0..1, t }, or null. */
  siren(p) {
    let best = null;
    for (const c of this.cars) {
      if (!c.call || c.dead) continue;
      const k = 1 - Math.hypot(c.x - p.x, c.z - p.z) / 110;
      if (k > (best?.k ?? 0)) best = { k: k * k, t: this.time, low: c.type === 'fire' };
    }
    return best;
  }
  /** Moving cars are solid too: circles down each car's length. */
  push(pos, r) {
    let hit = null;
    for (const c of this.cars) {
      if (Math.abs(c.x - pos.x) > 7 || Math.abs(c.z - pos.z) > 7) continue;
      for (const k of c.half ? [-1, -0.5, 0, 0.5, 1].map((q) => q * (c.half - 1)) : [-1.35, 0, 1.35]) {
        const dx = pos.x - (c.x + Math.sin(c.yaw) * k),
          dz = pos.z - (c.z + Math.cos(c.yaw) * k),
          d = Math.hypot(dx, dz),
          m = (c.half > 3 ? 1.2 : 0.95) + r;
        if (d < m && d > 1e-4) {
          pos.x += (dx / d) * (m - d);
          pos.z += (dz / d) * (m - d);
          hit = c;
        }
      }
    }
    return hit;
  }
}
