import { rng, damp, dampAngle, wrapAngle } from '../core/mathx.js';
import { eye } from '../core/lod.js';

const DOOR = { side: 1.25, back: 0.75 }, // where someone stands to get in: metres right of and behind the middle of the car
  NEAR = [14, 40], // how far ahead a taxi notices someone who wants a ride
  SIDE = [1.2, 7]; // how far to the right of the taxi the pavement may be

/**
 * Passers-by who take a taxi: one raises an arm, the taxi pulls up, they get in at the right rear door, ride for
 * a while and get out beside another pavement, where they walk on. Uses the people of Crowd and the yellow cars of Traffic.
 * A fare is { p, step: 'come' | 'walk' | 'ride' | 'drop' | 'out', t }: it hangs on the car (c.fare) and on the person (p.ride).
 */
export class Taxis {
  constructor(crowd, traffic, audio) {
    Object.assign(this, { crowd, traffic, audio });
    this.r = rng(2024);
    this.cars = traffic.cars.filter((c) => c.taxi);
    for (const c of this.cars) c.cool = this.r() * 12;
    /** Rides begun and finished, for the tests. */
    this.count = { in: 0, out: 0 };
  }
  /** A point seen from a car: metres ahead and to the right. */
  seen(c, x, z) {
    const dx = x - c.x,
      dz = z - c.z,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw);
    return { ahead: dx * s + dz * k, right: -dx * k + dz * s };
  }
  /** Can the taxi stop beside this point without braking hard, turning or blocking a traffic light? */
  reach(c, x, z) {
    const q = this.seen(c, x, z);
    if (q.ahead < NEAR[0] || q.ahead > NEAR[1] || q.right < SIDE[0] || q.right > SIDE[1]) return false;
    const end = this.traffic.point(c, c.s + q.ahead);
    if (Math.abs(wrapAngle(Math.atan2(end.dx, end.dz) - c.yaw)) > 0.12) return false;
    return !(this.traffic.signals?.stop(c.x, c.z, c.yaw, c.v) < q.ahead + 14);
  }
  doorOf(c) {
    const s = Math.sin(c.yaw),
      k = Math.cos(c.yaw);
    return { x: c.x - k * DOOR.side - s * DOOR.back, z: c.z + s * DOOR.side - k * DOOR.back };
  }
  hail(c, player) {
    let best = null;
    for (const p of this.crowd.people) {
      if (p.home || p.ride || p.dog || p.hold > 0 || !this.reach(c, p.x, p.z)) continue;
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (!best || d < best.d) best = { p, d };
    }
    if (!best) return;
    c.fare = best.p.ride = { p: best.p, step: 'come', t: 0, arm: 0 };
  }
  /** Nobody wanted a ride for a while: somebody far away is put on the pavement ahead of a taxi near the player, out of sight. */
  send(c, player) {
    if (Math.hypot(c.x - player.x, c.z - player.z) > 120) return;
    const to = this.kerb(c);
    if (!to) return;
    const [x, z] = to.pts[to.i],
      d = Math.hypot(x - player.x, z - player.z);
    if (d < 20 || (d < 95 && eye.sees(x, 1, z, 1.5))) return;
    const p = this.crowd.people.find(
      (q) => !q.home && !q.ride && !q.dog && !(q.hold > 0) && Math.hypot(q.x - player.x, q.z - player.z) > 110,
    );
    if (!p) return;
    Object.assign(p, { x, z, pts: to.pts, i: to.i, dir: 1, loop: false, cur: 0 });
    c.fare = p.ride = { p, step: 'come', t: 0, arm: 0 };
  }
  /** Somewhere on a pavement the taxi is about to pass: { pts, i }. */
  kerb(c) {
    for (const pts of this.crowd.streets)
      for (let i = 1; i < pts.length - 1; i++) if (this.reach(c, ...pts[i])) return { pts, i };
    return null;
  }
  /** Back to walking: on the same route, or on the one where they got out. */
  free(c, to = null) {
    const { p } = c.fare;
    if (to) Object.assign(p, { pts: to.pts, i: to.i, dir: this.r() < 0.5 ? 1 : -1, loop: false });
    p.ride = null;
    c.fare = null;
    c.rider = false;
    c.berth = undefined;
    c.cool = 8 + this.r() * 22;
  }
  /** The car was sent elsewhere with someone in it: let them walk somewhere out of sight. */
  lose(c, player) {
    const { p } = c.fare,
      list = this.crowd.streets.filter((pts) => Math.hypot(pts[1][0] - player.x, pts[1][1] - player.z) > 100),
      pts = list[Math.floor(this.r() * list.length)];
    if (c.rider && pts) {
      [p.x, p.z] = pts[1];
      this.free(c, { pts, i: 1 });
    } else this.free(c);
  }
  walk(p, x, z, dt) {
    const dx = x - p.x,
      dz = z - p.z,
      d = Math.hypot(dx, dz);
    p.cur = damp(p.cur, Math.min(1.5, d * 3), 8, dt);
    if (d > 0.01) {
      const m = Math.min(d, p.cur * dt);
      p.x += (dx / d) * m;
      p.z += (dz / d) * m;
      p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 9, dt);
    }
    return d < 0.16;
  }
  show(p, dt, far) {
    const { root } = p.h;
    root.visible = far < 95;
    if (!root.visible) return;
    root.position.set(p.x, 0.05, p.z);
    root.rotation.y = p.yaw;
    p.h.animate(dt, p.cur);
    const { arm } = p.ride;
    if (arm > 0.01) {
      const { R } = p.h,
        wave = Math.sin(p.ride.t * 7) * 0.16;
      R.arm.rotation.set(R.arm.rotation.x * (1 - arm) - 2.75 * arm, 0, R.arm.rotation.z * (1 - arm) + (-0.2 + wave) * arm);
      R.fore.rotation.x = R.fore.rotation.x * (1 - arm) - 0.25 * arm;
    }
  }
  door(far) {
    if (far < 22) this.audio.door();
  }
  update(dt, player) {
    for (const c of this.cars) {
      const jumped = Math.hypot(c.x - (c.px ?? c.x), c.z - (c.pz ?? c.z)) > 6;
      c.px = c.x;
      c.pz = c.z;
      const f = c.fare;
      if (f && (c.dead || jumped)) {
        this.lose(c, player);
        continue;
      }
      if (c.dead) continue;
      if (!f) {
        if ((c.cool -= dt) < 0 && c.v > 2) {
          c.cool = 0.3;
          this.hail(c, player);
          c.idle = (c.idle ?? 0) + 0.3;
          if (c.fare) c.idle = 0;
          else if (c.idle > 6) this.send(c, player);
        }
        continue;
      }
      const { p } = f,
        far = Math.hypot(p.x - player.x, p.z - player.z);
      f.t += dt;
      if (f.step === 'come') {
        const { ahead } = this.seen(c, p.x, p.z);
        c.berth = ahead + DOOR.back;
        p.cur = damp(p.cur, 0, 8, dt);
        p.yaw = dampAngle(p.yaw, Math.atan2(c.x - p.x, c.z - p.z), 6, dt);
        f.arm = damp(f.arm, ahead > 7 ? 1 : 0, 7, dt);
        if (c.berth < -2.5 || f.t > 25) {
          this.free(c);
          continue;
        }
        if (c.v < 0.2 && c.berth < 0.9) Object.assign(f, { step: 'walk', t: 0 });
      } else if (f.step === 'walk') {
        c.berth = 0;
        f.arm = damp(f.arm, 0, 9, dt);
        const q = this.doorOf(c);
        if (this.walk(p, q.x, q.z, dt) || f.t > 8) {
          Object.assign(f, { step: 'ride', t: -7 - this.r() * 14, wait: 1.4 });
          c.rider = true;
          this.count.in++;
          this.door(far);
        }
      } else if (f.step === 'ride') {
        f.wait -= dt;
        c.berth = f.wait > 0 ? 0 : undefined;
        p.x = c.x;
        p.z = c.z;
        p.h.root.visible = false;
        if (f.t > 0 && c.v > 2) {
          f.t = -0.4; // look again a moment later
          const to = this.kerb(c);
          if (to) Object.assign(f, { step: 'drop', t: 0, to });
        }
        continue;
      } else if (f.step === 'drop') {
        p.x = c.x;
        p.z = c.z;
        c.berth = this.seen(c, ...f.to.pts[f.to.i]).ahead + DOOR.back;
        if (c.berth < -2.5 || f.t > 25) {
          Object.assign(f, { step: 'ride', t: -4, wait: 0 });
          continue;
        }
        if (c.v < 0.2 && c.berth < 0.9) {
          Object.assign(f, { step: 'out', t: 0 });
          Object.assign(p, this.doorOf(c), { yaw: c.yaw - Math.PI / 2, cur: 0 });
          c.rider = false;
          this.count.out++;
          this.door(far);
        } else continue;
      } else {
        // getting out: the taxi waits until the person has stepped away from it
        c.berth = f.t < 1.6 ? 0 : undefined;
        if (this.walk(p, ...f.to.pts[f.to.i], dt) || f.t > 8) {
          this.free(c, f.to);
          continue;
        }
      }
      this.show(p, dt, far);
    }
  }
}
