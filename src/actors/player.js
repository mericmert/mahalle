import * as THREE from 'three';
import { heroLook } from './heroLook.js';
import { scooterGeo } from '../world/props.js';
import { clamp, damp, dampAngle } from '../core/mathx.js';
import { WORLD_RADIUS } from '../data/places.js';

export const SNEAK = 1.75,
  WALK = 3.1,
  RUN = 6.4,
  RIDE = 11;
const GRAV = 19,
  JUMP = 6.2;

const lookId = (q) => `${!!q?.woman}|${!!q?.blonde}`;

/** Movement on foot and on the e-scooter. Knows nothing about quests or UI. */
export class Player {
  constructor(world, hero) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.v = 0;
    this.vy = 0;
    this.grounded = true;
    this.riding = false;
    this.mode = 'walk';
    this.lean = 0;
    this.steps = 0;
    this.edge = false;
    this.bump = 0;
    this.sneak = false;
    this.boost = 1;
    this.driving = null;
    this.cars = []; // parked ones are solid
    this.chair = null;
    this.inside = false; // in the mall: another `world`, far outside the map
    this.typing = null; // running speed, from movement habits
    this.h = heroLook(hero);
    this.looks = new Map([[lookId(hero), this.h]]);
    this.root = new THREE.Group();
    this.root.add(this.h.root);
    this.scooter = new THREE.Mesh(scooterGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    this.scooter.castShadow = true;
    this.scooterYaw = 0;
    this.bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.3, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xc9a271, roughness: 0.95 }),
    );
    this.bag.position.set(0, -0.36, 0.05);
    this.bag.visible = false;
    this.h.L.fore.add(this.bag);
  }
  /** Change into another of the four characters; what the old one carried goes along. */
  become(hero) {
    const id = lookId(hero),
      old = this.h;
    if (!this.looks.has(id)) this.looks.set(id, heroLook(hero));
    const h = this.looks.get(id);
    if (h === old) return h;
    for (const k of ['L', 'R']) {
      const { item } = old[k];
      old.take(k, null);
      h.take(k, item);
    }
    (this.bag.parent === old.hips ? h.hips : h.L.fore).add(this.bag);
    h.root.position.copy(old.root.position);
    h.root.rotation.copy(old.root.rotation);
    if (h.pack && old.pack) h.pack.visible = old.pack.visible;
    this.root.remove(old.root);
    this.root.add(h.root);
    return (this.h = h);
  }
  /** The errand bag hangs at the hip while the left hand is full. */
  stow(on) {
    if (on) {
      this.h.hips.add(this.bag);
      this.bag.position.set(0.25, -0.12, 0.02);
    } else {
      this.h.L.fore.add(this.bag);
      this.bag.position.set(0, -0.36, 0.05);
    }
  }
  get radius() {
    return this.driving ? 0.9 : this.riding ? 0.5 : 0.34;
  }
  /** On the scooter or behind the wheel. */
  get aboard() {
    return this.riding || !!this.driving;
  }
  enter(car) {
    this.driving = car;
    car.occupied = true;
    this.sneak = false;
    this.v = 0;
    this.yaw = car.yaw;
    if (this.h.pack) this.h.pack.visible = false;
    this.h.w.sit = 1; // at once, or the legs would hang through the floor for a moment
    this.grounded = true;
  }
  leave() {
    const c = this.driving;
    this.driving = null;
    c.occupied = false;
    c.halt();
    this.v = this.vy = 0;
    if (this.h.pack) this.h.pack.visible = true;
    this.yaw = c.yaw;
    this.h.root.position.set(0, 0, 0);
    this.h.root.rotation.set(0, 0, 0);
    for (const [x, z] of [
      [1.4, 0.2],
      [-1.4, 0.2],
      [1.4, -1.6],
      [-1.4, -1.6],
      [0, -2.9],
      [0, 2.9],
    ]) {
      const q = c.local(x, z),
        t = { ...q };
      if (!this.world.resolve(t, 0.34, c.floor)) {
        this.pos.set(q.x, c.floor, q.z);
        return;
      }
    }
    const q = c.local(1.4, 0.2);
    this.pos.set(q.x, c.floor, q.z);
    this.world.resolve(this.pos, 0.34, c.floor);
  }
  teleport(x, z, yaw = this.yaw) {
    this.pos.set(x, 0, z);
    this.yaw = yaw;
    this.v = this.vy = 0;
  }
  /** Sit on a chair from cafeMap.js; stays until the mode changes. */
  sitOn(c) {
    this.chair = c;
    this.mode = 'sit';
    this.sneak = false;
    this.teleport(c.x, c.z, c.yaw);
    this.pos.y = c.floor;
  }
  parkScooter(x, z, yaw) {
    this.scooter.position.set(x, 0.08, z);
    this.scooterYaw = yaw;
    this.scooter.rotation.set(0, yaw, 0);
  }
  mount() {
    this.riding = true;
    this.sneak = false;
    this.pos.x = this.scooter.position.x;
    this.pos.z = this.scooter.position.z;
    this.yaw = this.scooterYaw;
    this.v = 0;
  }
  dismount() {
    this.riding = false;
    this.parkScooter(this.pos.x, this.pos.z, this.yaw);
    this.v = 0;
    this.pos.x += Math.cos(this.yaw) * 0.6;
    this.pos.z -= Math.sin(this.yaw) * 0.6;
    this.world.resolve(this.pos, this.radius, this.pos.y);
  }

  /** input: {x: right, z: forward, run, jump}; camYaw: direction the camera looks */
  update(dt, input, camYaw, canRun, traffic, crowd, robots) {
    if (this.driving) {
      const c = this.driving,
        x0 = c.pos.x,
        z0 = c.pos.z;
      c.drive(dt, input, { traffic, crowd, robots });
      if (c.bump) {
        this.bump = c.bump;
        c.bump = 0;
      }
      this.pos.set(c.pos.x, c.floor, c.pos.z);
      this.yaw = c.yaw;
      this.v = c.v;
      this.edge = c.edge;
      this.lean = 0;
      this.h.sneak = false;
      this.h.animate(dt, 0, 'drive', false, 0);
      c.place(); // or the hands would reach for where the wheel was a frame ago: 20 cm off at speed
      this.root.position.set(c.pos.x, c.pos.y, c.pos.z);
      this.root.rotation.copy(c.root.rotation);
      this.h.root.position.set(0.36, 0.02, -0.25);
      this.h.root.rotation.x = 0;
      this.h.hold(c.m.wheelRim, c.m.wheelRim.rotation.z);
      return { foot: false, moved: Math.hypot(c.pos.x - x0, c.pos.z - z0) };
    }
    const p = this.pos,
      frozen = this.mode === 'sit' || this.mode === 'crouch';
    let dirYaw = this.yaw;
    if (frozen) this.v = 0;
    else if (this.riding) {
      const target =
        input.z > 0 ? RIDE * (canRun ? 1 : 0.7) * (input.run ? 1 : 0.8) : input.z < 0 ? (this.v > 0.5 ? 0 : -1.8) : 0;
      this.v = damp(this.v, target, input.z < 0 && this.v > 0.5 ? 3.4 : input.z ? 0.95 : 0.7, dt);
      if (Math.abs(this.v) < 0.03) this.v = 0;
      const turn = -input.x * clamp(Math.abs(this.v) / 2.5, 0, 1) * (2.3 - Math.abs(this.v) * 0.085) * Math.sign(this.v || 1);
      this.yaw += turn * dt;
      dirYaw = this.yaw;
      this.lean = damp(this.lean, -turn * Math.abs(this.v) * 0.014, 8, dt);
    } else {
      const m = Math.hypot(input.x, input.z),
        want = m ? (this.sneak ? SNEAK : input.run && canRun ? RUN * this.boost : WALK) : 0;
      this.v = damp(this.v, want, m ? 9 : 13, dt);
      if (!m && this.v < 0.05) this.v = 0;
      const was = this.yaw;
      if (m) this.yaw = dampAngle(this.yaw, camYaw + Math.atan2(-input.x, input.z), 13, dt);
      dirYaw = this.yaw;
      const turned = dt ? Math.atan2(Math.sin(this.yaw - was), Math.cos(this.yaw - was)) / dt : 0;
      this.lean = damp(this.lean, clamp(-turned * Math.max(0, this.v - 2.5) * 0.012, -0.17, 0.17), 8, dt); // into the bend
      if (input.jump && this.grounded) {
        this.sneak = false;
        this.vy = JUMP;
        this.grounded = false;
      }
    }
    const x0 = p.x,
      z0 = p.z,
      dist = this.v * dt,
      n = Math.max(1, Math.ceil(Math.abs(dist) / 0.2));
    let hit = false;
    for (let i = 0; i < n && !frozen; i++) {
      p.x += (Math.sin(dirYaw) * dist) / n;
      p.z += (Math.cos(dirYaw) * dist) / n;
      hit = this.world.resolve(p, this.radius, p.y) || hit;
    }
    const car = frozen ? null : traffic?.push(p, this.radius);
    if (!frozen) crowd?.push(p, this.radius);
    if (!frozen) {
      for (const c of this.cars) c.push(p, this.radius);
      for (const q of this.staff ?? []) q.push(p, this.radius);
    }
    if (car) this.world.resolve(p, this.radius, p.y);
    const R = Math.hypot(p.x, p.z);
    this.edge = !this.inside && R > WORLD_RADIUS - 4;
    if (!this.inside && R > WORLD_RADIUS) {
      p.x *= WORLD_RADIUS / R;
      p.z *= WORLD_RADIUS / R;
    }
    const moved = Math.hypot(p.x - x0, p.z - z0);
    if (this.riding && (hit || car) && moved < Math.abs(dist) * 0.7) {
      if (Math.abs(this.v) > 4) this.bump = Math.abs(this.v);
      this.v *= 0.25;
    }
    // Vertical
    const g = this.world.groundAt(p.x, p.z, p.y);
    if (this.grounded && p.y - g < 0.36) p.y = damp(p.y, g, 22, dt);
    else {
      this.grounded = false;
      this.vy -= GRAV * dt;
      p.y += this.vy * dt;
      if (p.y <= g && this.vy <= 0) {
        p.y = g;
        this.vy = 0;
        this.grounded = true;
      }
    }
    const real = dt ? moved / dt : 0,
      foot = ((this.h.sneak = this.sneak), this.h).animate(
        dt,
        this.riding ? 0 : Math.min(real, RUN * this.boost),
        this.riding ? 'ride' : this.mode,
        !this.grounded,
        this.lean,
      );
    if (foot && this.grounded) this.steps++;
    this.lift = damp(this.lift ?? 0.02, p.y < -0.05 ? 0.01 : (this.floor?.(p.x, p.z) ?? 0.02), 16, dt);
    this.root.position.copy(p);
    this.root.position.y += this.lift;
    if (this.chair) this.root.position.y = this.chair.sit;
    this.root.rotation.set(0, this.yaw, 0, 'YXZ');
    if (this.typing) this.h.type(this.typing.root);
    if (this.riding) {
      this.h.root.position.z = -0.08;
      this.scooter.position.set(p.x, p.y + 0.08, p.z);
      this.scooterYaw = this.yaw;
      this.scooter.rotation.set(0, this.yaw, this.lean, 'YXZ');
    } else this.h.root.position.z = 0;
    return { foot, moved };
  }
}
