import { Humanoid } from './humanoid.js';
import { PASSERS, OWNERS, introduce } from '../data/people.js';
import { PED_LOOPS, DOGS } from '../data/places.js';
import { rng, dampAngle, damp } from '../core/mathx.js';
import { sampleLine } from '../world/roadNet.js';
import * as THREE from 'three';

const TOP = [0xb5523b, 0x48698c, 0xd8cfbd, 0x5f7a55, 0x7a4b63, 0x2f3338, 0xcf9a3d, 0x8fa7b3],
  BOT = [0x2c3442, 0x4b4a47, 0x5b6c86, 0x26272b, 0x8b7a63];

/** Pedestrians on hand-placed loops and on the pavements of real streets. */
export class Crowd {
  constructor(net, world, count = 24) {
    this.root = new THREE.Group();
    this.people = [];
    const r = rng(404),
      pick = (a) => a[Math.floor(r() * a.length)],
      routes = PED_LOOPS.flatMap((l) => [
        [...l, l[0]],
        [...l, l[0]],
        [...l, l[0]],
      ]);
    for (const road of net.roads)
      for (const sd of [-1, 1]) {
        const off = (road.w / 2 + 1.3) * sd,
          run = [];
        let best = [];
        for (const s of sampleLine(road.pts, 3)) {
          const x = s.x - s.dz * off,
            z = s.z + s.dx * off;
          if (Math.hypot(x, z) < 290 && !net.onRoad(x, z, 0.3) && !world.blocked(x, z, 0.5)) {
            run.push([x, z]);
            if (run.length > best.length) best = [...run];
          } else run.length = 0;
        }
        if (best.length > 14) routes.push(best);
      }
    /** Walks along the pavements of real streets; taxis let people out there. */
    this.streets = routes.splice(PED_LOOPS.length * 3);
    const walked = [...this.streets].sort((a, b) => Math.hypot(...a[0]) - Math.hypot(...b[0])).filter((_, i) => i % 2 === 0);
    routes.push(...walked);
    for (let i = 0; i < Math.min(count, routes.length); i++) {
      const scarf = r() < 0.16 ? pick([0x7d9aa8, 0xb98a94, 0xd9c6a3]) : null,
        woman = r() < 0.5,
        h = new Humanoid({
          woman,
          tee: !scarf && r() < 0.35,
          denim: r() < 0.7,
          top: pick(TOP),
          bottom: pick(BOT),
          accent: pick(TOP),
          shoes: pick([0xeeeae2, 0x2b2b2d, 0x7a5638]),
          scarf,
          skirt: !!scarf,
          pack: r() < 0.2,
          scale: 0.92 + r() * 0.12,
        });
      const loop = i < PED_LOOPS.length * 3,
        pts = routes[i],
        seg = Math.floor(r() * (pts.length - 1));
      this.root.add(h.root);
      this.people.push({
        h,
        woman: woman || !!scarf,
        hold: 0,
        pts,
        loop,
        i: seg,
        dir: 1,
        x: pts[seg][0],
        z: pts[seg][1],
        yaw: 0,
        v: 1.1 + r() * 0.5,
        cur: 0,
      });
    }
    for (const q of DOGS) if (q.guest === undefined) this.people[q.loop * 3 + q.n].who = OWNERS[q.name];
    introduce(this.people, PASSERS);
  }
  /** out: 0..1, how much of the neighbourhood dares to go outside. */
  update(dt, player, out = 1) {
    this.people.forEach((p, i) => {
      const h = !p.dog && !p.ride && ((i * 7) % 20) / 20 >= out; // dogs have to go out, robots or not
      if (h !== p.home && (p.home === undefined || Math.hypot(p.x - player.x, p.z - player.z) > 30)) p.home = h;
    });
    for (const p of this.people) {
      if (p.ride) continue; // taxis.js moves them
      if (p.home) {
        p.h.root.visible = false;
        continue;
      }
      if (p.hold > 0) {
        p.hold -= dt;
        p.cur = damp(p.cur, 0, 9, dt);
        p.yaw = dampAngle(p.yaw, Math.atan2(player.x - p.x, player.z - p.z), 7, dt);
        p.h.root.visible = true;
        p.h.root.position.set(p.x, 0.05, p.z);
        p.h.root.rotation.y = p.yaw;
        p.h.animate(dt, p.cur);
        continue;
      }
      const next = p.pts[p.i + p.dir];
      if (!next) {
        if (p.loop) {
          p.i = 0;
        } else p.dir *= -1;
        continue;
      }
      const dx = next[0] - p.x,
        dz = next[1] - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.4) {
        p.i += p.dir;
        continue;
      }
      const px = player.x - p.x,
        pz = player.z - p.z,
        pd = Math.hypot(px, pz),
        block = pd < 1.3 && px * dx + pz * dz > 0;
      p.cur = damp(p.cur, block ? 0 : p.v, 6, dt);
      p.x += (dx / d) * p.cur * dt;
      p.z += (dz / d) * p.cur * dt;
      p.yaw = dampAngle(p.yaw, block ? Math.atan2(px, pz) : Math.atan2(dx, dz), 7, dt);
      p.h.root.visible = pd < 95;
      if (!p.h.root.visible) continue;
      const near = pd < 45;
      if (near !== p.near) {
        p.near = near;
        p.h.root.traverse((o) => {
          if (o.isMesh) o.castShadow = near;
        });
      }
      p.h.root.position.set(p.x, 0.05, p.z);
      p.h.root.rotation.y = p.yaw;
      p.h.animate(dt, p.cur);
    }
  }
  /** Someone within reach to talk to. */
  closest(x, z, reach) {
    let top = null,
      n = reach;
    for (const p of this.people) {
      if (p.home || p.ride) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < n) {
        n = d;
        top = p;
      }
    }
    return top;
  }
  /** People step out of the way of a moving car. */
  dodge(pos, r) {
    for (const p of this.people) {
      if (p.home || p.ride) continue;
      const dx = p.x - pos.x,
        dz = p.z - pos.z,
        d = Math.hypot(dx, dz),
        m = r + 0.55;
      if (d < m && d > 1e-4) {
        p.x += (dx / d) * (m - d);
        p.z += (dz / d) * (m - d);
      }
    }
  }
  push(pos, r) {
    for (const p of this.people) {
      if (p.home || p.ride) continue;
      const dx = pos.x - p.x,
        dz = pos.z - p.z,
        d = Math.hypot(dx, dz),
        m = r + 0.28;
      if (d < m && d > 1e-4) {
        pos.x += (dx / d) * (m - d);
        pos.z += (dz / d) * (m - d);
      }
    }
  }
}
