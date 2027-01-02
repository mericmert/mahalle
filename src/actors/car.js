import * as THREE from 'three';
import { clamp, damp } from '../core/mathx.js';
import { WORLD_RADIUS, MY_CARS } from '../data/places.js';
import { buildCar } from '../world/cars.js';
import { stepCar } from '../core/tyres.js';

export const CRUISE = 17,
  FAST = 25; // m/s: 61 and 90 km/h
const NOSE = [1.3, 0, -1.3],
  R = 0.9;
export const TANK = 40; // litres, like the real car
const BURN = 0.004,
  LIMP = 4.2; // litres per metre: far thirstier than real, or the tank would never empty here

/** Player-driven car. Tyres are in core/tyres.js; here are collisions, the ramp, body roll and lights. */
export class Car {
  /** type: 'polo' or 'merc'; its name and texts are in MY_CARS. */
  constructor(world, at, type = 'polo') {
    this.world = world;
    Object.assign(this, MY_CARS[type]);
    this.m = buildCar(type);
    this.root = this.m.root;
    this.pos = new THREE.Vector3(at.x, 0.07, at.z);
    this.yaw = at.yaw;
    this.v = 0;
    this.motion = { u: 0, w: 0, r: 0, steer: 0 };
    this.steer = 0;
    this.slip = 0;
    this.skid = 0;
    this.hand = false;
    this.drift = { m: 0, deg: 0, rest: 0 };
    this.drifted = null;
    this.floor = 0;
    this.slope = 0;
    this.spin = 0;
    this.spinR = 0;
    this.roll = 0;
    this.pitch = 0;
    this.heave = 0;
    this.bump = 0;
    this.throttle = 0;
    this.braking = false;
    this.occupied = false;
    this.night = 0;
    this.fuel = TANK;
    this.blink = 0;
    this.home = { ...at };
    this.place();
  }
  /** Repaint: colours of the body and the rims. */
  dress(paint, rims) {
    for (const c of this.m.work) c.set(paint);
    this.m.rims.set(rims);
  }
  /** On display somewhere, not to be driven. */
  show({ x, y, z, yaw }) {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.place();
  }
  put({ x, z, yaw, y = 0 }) {
    this.pos.set(x, 0.07, z);
    this.yaw = yaw;
    this.v = this.steer = this.slip = this.skid = 0;
    this.motion = { u: 0, w: 0, r: 0, steer: 0 };
    this.drift = { m: 0, deg: 0, rest: 0 };
    this.floor = y;
    this.#stand(0);
    this.place();
  }
  local(x, z) {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    return { x: this.pos.x + c * x + s * z, z: this.pos.z - s * x + c * z };
  }
  /** Nearest distance from a point to the car's outline, roughly. */
  dist(x, z) {
    const dx = x - this.pos.x,
      dz = z - this.pos.z,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      a = Math.abs(dx * c - dz * s) - 0.88,
      b = Math.abs(dx * s + dz * c) - 2.04;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0));
  }

  drive(dt, input, { traffic, crowd, robots } = {}) {
    const top = this.fuel <= 0 ? LIMP : (input.run ? FAST : CRUISE) * this.pace,
      v0 = this.v,
      m = this.motion;
    this.throttle = Math.max(0, input.z);
    this.braking = (input.z < 0 && m.u > 0.4) || input.jump;
    this.hand = !!input.jump;
    this.skid = stepCar(m, { turn: -input.x, gas: Math.max(0, input.z), brake: input.z < 0 ? 1 : 0, hand: this.hand, top }, dt);
    m.u += Math.sin(this.slope) * 6 * dt * (input.z || m.u > 0.3 ? 1 : 0);
    const yaw0 = this.yaw;
    this.yaw += m.r * dt;
    const mid = (yaw0 + this.yaw) / 2,
      s = Math.sin(mid),
      c = Math.cos(mid);
    let vx = s * m.u + c * m.w,
      vz = c * m.u - s * m.w;
    const fast = Math.hypot(vx, vz),
      n = Math.max(1, Math.ceil((fast * dt) / 0.25));
    let hit = 0;
    // Walls take away the speed that goes into them, and a little of the rest.
    const shove = (fn) => {
      const x = this.pos.x,
        z = this.pos.z,
        d = this.settle(fn);
      if (!d) return;
      const nx = this.pos.x - x,
        nz = this.pos.z - z,
        l = Math.hypot(nx, nz);
      if (l < 1e-5) return;
      const into = -(vx * nx + vz * nz) / l;
      if (into > 0) {
        vx += (nx / l) * into;
        vz += (nz / l) * into;
        const rub = 1 - Math.min(0.5, into * 0.03);
        vx *= rub;
        vz *= rub;
        m.r *= 0.7;
        hit = Math.max(hit, into);
      }
    };
    for (let i = 0; i < n; i++) {
      this.pos.x += (vx * dt) / n;
      this.pos.z += (vz * dt) / n;
      shove((q) => this.world.resolve(q, R, this.floor));
    }
    if (this.floor > -1) shove((q) => traffic?.push(q, R));
    for (const k of NOSE) {
      const q = this.local(0, k);
      crowd?.dodge(q, R);
    }
    const d = Math.hypot(this.pos.x, this.pos.z);
    this.edge = d > WORLD_RADIUS - 4;
    if (d > WORLD_RADIUS) {
      this.pos.x *= WORLD_RADIUS / d;
      this.pos.z *= WORLD_RADIUS / d;
      vx *= 0.3;
      vz *= 0.3;
      hit = 1;
    }
    if (hit) {
      const a = Math.sin(this.yaw),
        b = Math.cos(this.yaw);
      m.u = a * vx + b * vz;
      m.w = b * vx - a * vz;
      if (hit > 2.5) this.bump = hit;
    }
    this.struck = null;
    if (robots && Math.abs(m.u) > 4 && this.floor > -1)
      for (const r of robots.list)
        if (!r.ours && r.type !== 'watcher' && r.stun <= 0 && this.dist(r.x, r.z) < 0.45) {
          r.stun = 12;
          r.meter = 0;
          r.state = 'return';
          m.u *= 0.72;
          m.w *= 0.72;
          this.bump = 4;
          this.struck = r;
        }
    this.v = m.u;
    this.steer = m.steer;
    this.slip = fast > 3 ? Math.atan2(m.w, Math.abs(m.u)) : 0;
    this.#stand(dt);
    // A drift counts from the moment the car is clearly sideways until it grips again.
    if (Math.abs(this.slip) > 0.2 && this.skid > 0.25) {
      this.drift.m += fast * dt;
      this.drift.deg = Math.max(this.drift.deg, Math.abs(this.slip) * 57.3);
      this.drift.rest = 0;
    } else if (this.drift.m && (this.drift.rest += dt) > 0.5) {
      this.drifted = this.drift.m > 7 && !hit ? { m: Math.round(this.drift.m), deg: Math.round(this.drift.deg) } : null;
      this.drift = { m: 0, deg: 0, rest: 0 };
    }
    const acc = (this.v - v0) / Math.max(dt, 1e-3),
      av = Math.abs(this.v);
    this.roll = damp(this.roll, clamp(m.r * this.v * 0.0066, -0.085, 0.085), 6, dt);
    this.pitch = damp(this.pitch, clamp(-acc * 0.0042, -0.035, 0.04), 6, dt);
    this.spin += (this.v * dt) / 0.311;
    if (!this.hand) this.spinR += ((this.v * dt) / 0.311) * (1 + this.skid * this.throttle * 0.7);
    this.fuel = Math.max(0, this.fuel - fast * dt * BURN);
    this.heave = Math.sin(this.spin * 0.9) * 0.002 * Math.min(1, av / 6);
  }
  /** Follow the ground under both axles: flat in the street, sloping on the car park ramp. */
  #stand(dt) {
    const a = this.local(0, 1.3),
      b = this.local(0, -1.3),
      y = this.floor,
      f = this.world.base(a.x, a.z, y),
      r = this.world.base(b.x, b.z, y);
    this.floor = (f + r) / 2;
    this.slope = damp(this.slope, Math.atan2(r - f, 2.6), dt ? 14 : 1e6, dt || 1);
    this.pos.y = this.floor + 0.07 * (this.floor < -0.4 ? 0.3 : 1);
  }
  /** Push each circle clear; a hit away from the middle also turns the car. */
  settle(fn) {
    let hit = 0;
    for (const k of NOSE) {
      const c = this.local(0, k),
        q = { x: c.x, z: c.z };
      if (!fn(q)) continue;
      const dx = q.x - c.x,
        dz = q.z - c.z;
      this.pos.x += dx;
      this.pos.z += dz;
      const side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
      this.yaw += clamp(side * k * 0.16, -0.05, 0.05);
      hit = Math.max(hit, Math.hypot(dx, dz));
    }
    return hit;
  }
  /** On-foot collision with the parked car. */
  push(pos, r) {
    for (const k of NOSE) {
      const c = this.local(0, k),
        dx = pos.x - c.x,
        dz = pos.z - c.z,
        d = Math.hypot(dx, dz),
        m = R + r;
      if (d < m && d > 1e-4) {
        pos.x += (dx / d) * (m - d);
        pos.z += (dz / d) * (m - d);
      }
    }
  }
  /** Stop dead, for a talk at the pump. */
  halt() {
    this.v = 0;
    Object.assign(this.motion, { u: 0, w: 0, r: 0 });
  }
  idle(dt) {
    this.v = 0;
    this.skid = 0;
    this.hand = false;
    Object.assign(this.motion, { u: 0, w: 0, r: 0 });
    this.throttle = 0;
    this.braking = false;
    this.steer = this.motion.steer = damp(this.steer, 0, 3, dt);
    this.roll = damp(this.roll, 0, 5, dt);
    this.pitch = damp(this.pitch, 0, 5, dt);
  }
  place() {
    const m = this.m;
    this.root.position.copy(this.pos);
    this.root.rotation.set(this.slope, this.yaw, 0, 'YXZ');
    m.body.rotation.set(this.pitch, 0, this.roll);
    m.body.position.y = this.heave;
    for (const w of m.wheels) {
      if (w.front) w.steer.rotation.y = this.steer;
      w.spin.rotation.x = (w.front ? this.spin : this.spinR) * Math.sign(w.spin.scale.x);
    }
    m.wheelRim.rotation.z = -this.steer * 5;
    if (this.lit !== this.night) m.glow((this.lit = this.night));
    const on = this.occupied ? 1 : 0;
    m.u.lampF.value = on * (0.9 + 5 * this.night);
    m.u.lampR.value = on * this.night * 1.5 + (this.braking && on ? 2.4 : 0);
    if (this.blink > 0) {
      const f = Math.sin(this.blink * 9) > 0 ? 1 : 0;
      m.u.lampR.value += f * 3;
      m.u.lampF.value += f * 4;
    }
    if (m.beams[0]) m.beams[0].intensity = on * this.night * 620;
  }
}
