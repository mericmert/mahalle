import * as THREE from 'three';
import { part, fuse, soft as box, cyl, ball, pill } from '../core/geo.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/mathx.js';
import { ROBOTS, SAFEHOUSE } from '../data/takeover.js';
import { sight, isTurned, allyReach } from '../game/hack.js';
import { noticeRate } from '../game/powers.js';

export const HOSTILE = 0xff3d2e,
  WARY = 0xffb02e,
  OURS = 0x25e0bd,
  OFF = 0x46505a;
const CFG = {
  warden: { h: 1.75, speed: 1.5, chase: 4.9, range: 15, half: 0.58, eye: 1.5 },
  watcher: { h: 5.2, speed: 2.6, chase: 6, spot: 3.3, eye: 5 },
  courier: { h: 0.75, speed: 1.2, chase: 0, eye: 0.6 },
};
const RAYS = 22;
/** Extra robots that only come out for a daily operation, in the order they wake up. */
const RESERVE = ['warden', 'warden', 'watcher', 'warden', 'warden', 'watcher'];

const wardenBody = () =>
  fuse([
    part(pill(0.27, 0.42, 40), 0xe9ecee, { p: [0, 1.02, 0], s: [1, 1, 0.86], bottom: 0.72 }),
    part(cyl(0.285, 0.285, 0.07, 44), 0x2a3036, { p: [0, 0.86, 0], s: [1, 1, 0.88] }),
    part(ball(0.215, 36), 0xf4f6f7, { p: [0, 1.56, 0], s: [1.12, 0.86, 1] }),
    part(box(0.38, 0.15, 0.1), 0x14181c, { p: [0, 1.56, 0.165] }),
    part(cyl(0.07, 0.09, 0.14, 44), 0x2a3036, { p: [0, 1.38, 0] }),
    ...[-1, 1].flatMap((s) => [
      part(pill(0.06, 0.4, 24), 0xcfd4d8, { p: [s * 0.35, 0.98, 0.02], r: [0, 0, s * 0.1] }),
      part(ball(0.085, 36), 0x2a3036, { p: [s * 0.31, 1.24, 0] }),
      part(ball(0.065, 36), 0x2a3036, { p: [s * 0.385, 0.7, 0.03] }),
      part(cyl(0.25, 0.25, 0.1, 44), 0x191d21, { p: [s * 0.21, 0.27, 0], r: [0, 0, Math.PI / 2] }),
      part(cyl(0.12, 0.12, 0.115, 44), 0xb9c0c5, { p: [s * 0.21, 0.27, 0], r: [0, 0, Math.PI / 2] }),
    ]),
    part(box(0.3, 0.32, 0.24), 0x2a3036, { p: [0, 0.48, 0] }),
    part(box(0.24, 0.2, 0.03), 0xd7dbde, { p: [0, 1.11, 0.236] }),
    ...[0, 1, 2].map((i) => part(box(0.15, 0.012, 0.012), 0x14181c, { p: [0, 1.165 - i * 0.032, 0.252] })),
    part(box(0.34, 0.36, 0.1), 0x3a4248, { p: [0, 1.1, -0.235] }),
    ...[0, 1, 2, 3].map((i) => part(box(0.24, 0.014, 0.02), 0x14181c, { p: [0, 1.2 - i * 0.045, -0.284] })),
    ...[-1, 1].flatMap((s) =>
      [0, 1, 2].map((i) => part(pill(0.014, 0.05, 12), 0x1c2024, { p: [s * 0.385 + (i - 1) * 0.028, 0.625, 0.045] })),
    ),
    part(cyl(0.012, 0.012, 0.34, 6), 0x2a3036, { p: [0.12, 1.86, -0.05] }),
  ]);
const watcherBody = () =>
  fuse([
    part(ball(0.3, 36), 0xe9ecee, { s: [1.15, 0.62, 1.15] }),
    part(cyl(0.2, 0.14, 0.14, 44), 0x14181c, { p: [0, -0.18, 0] }),
    ...[0, 1, 2, 3].flatMap((i) => {
      const a = (i * Math.PI) / 2 + Math.PI / 4,
        x = Math.cos(a),
        z = Math.sin(a);
      return [
        part(box(0.55, 0.05, 0.07), 0x2a3036, { p: [x * 0.45, 0.03, z * 0.45], r: [0, -a, 0] }),
        part(new THREE.TorusGeometry(0.27, 0.025, 12, 48), 0xcfd4d8, { p: [x * 0.78, 0.06, z * 0.78], r: [Math.PI / 2, 0, 0] }),
      ];
    }),
  ]);
const courierBody = () =>
  fuse([
    part(box(0.56, 0.42, 0.78), 0xf4f1e8, { p: [0, 0.46, 0], bottom: 0.8 }),
    part(box(0.58, 0.05, 0.8), 0x2a3036, { p: [0, 0.69, 0] }),
    part(box(0.44, 0.13, 0.04), 0x14181c, { p: [0, 0.54, 0.4] }),
    ...[-1, 1].flatMap((s) =>
      [-0.27, 0, 0.27].map((z) => part(cyl(0.13, 0.13, 0.09, 44), 0x191d21, { p: [s * 0.29, 0.14, z], r: [0, 0, Math.PI / 2] })),
    ),
    part(cyl(0.01, 0.01, 0.6, 5), 0x2a3036, { p: [-0.22, 1, -0.32] }),
    part(box(0.17, 0.1, 0.01), 0xf2a541, { p: [-0.13, 1.24, -0.32] }),
  ]);
const GEO = {},
  LIGHT = {
    warden: () =>
      fuse([
        part(box(0.32, 0.055, 0.03), 0xffffff, { p: [0, 1.57, 0.212] }),
        part(ball(0.03, 8), 0xffffff, { p: [0.12, 2.04, -0.05] }),
        part(cyl(0.289, 0.289, 0.018, 44), 0xffffff, { p: [0, 0.86, 0], s: [1, 1, 0.88] }),
      ]),
    watcher: () =>
      fuse([
        part(ball(0.13, 14), 0xffffff, { p: [0, -0.23, 0], s: [1, 0.6, 1] }),
        part(new THREE.TorusGeometry(0.345, 0.016, 10, 64), 0xffffff, { r: [Math.PI / 2, 0, 0] }),
      ]),
    courier: () =>
      fuse([
        ...[-0.11, 0.11].map((x) => part(ball(0.04, 10), 0xffffff, { p: [x, 0.54, 0.415], s: [1, 1.2, 0.5] })),
        part(box(0.585, 0.022, 0.805), 0xffffff, { p: [0, 0.66, 0] }),
      ]),
  };
const bodyMat = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  roughness: 0.42,
  metalness: 0.1,
  clearcoat: 0.9,
  clearcoatRoughness: 0.12,
});

class Robot {
  constructor(def, scene) {
    this.def = def;
    this.id = def.id;
    this.type = def.type;
    this.zone = def.zone;
    this.cfg = CFG[def.type];
    this.ours = false;
    const B = { warden: wardenBody, watcher: watcherBody, courier: courierBody }[def.type];
    const g = (GEO[def.type] ??= [B(), LIGHT[def.type]()]);
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const m = new THREE.Mesh(g[0], bodyMat);
    m.castShadow = true;
    m.receiveShadow = true;
    this.glow = new THREE.MeshBasicMaterial({ color: HOSTILE });
    this.body.add(m, new THREE.Mesh(g[1], this.glow));
    scene.add(this.root);
    // Vision: a fan clipped by walls for wardens, a pool of light for watchers.
    this.fanMat = new THREE.MeshBasicMaterial({
      color: HOSTILE,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexColors: true,
      blending: THREE.NormalBlending,
    });
    if (def.type === 'warden') {
      const geo = new THREE.BufferGeometry(),
        idx = [];
      for (let i = 0; i < RAYS; i++) idx.push(0, i + 1, i + 2);
      geo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((RAYS + 2) * 3), 3).setUsage(THREE.DynamicDrawUsage),
      );
      const c = new Float32Array((RAYS + 2) * 4).fill(1);
      for (let i = 1; i < RAYS + 2; i++) c[i * 4 + 3] = 0.42;
      geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
      geo.setIndex(idx);
      this.fan = new THREE.Mesh(geo, this.fanMat);
    }
    if (def.type === 'watcher') {
      const geo = new THREE.CircleGeometry(CFG.watcher.spot, 40).rotateX(-Math.PI / 2),
        c = new Float32Array(geo.attributes.position.count * 4).fill(1);
      geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
      this.fan = new THREE.Mesh(geo, this.fanMat);
      const beam = new THREE.CylinderGeometry(0.12, CFG.watcher.spot, 5, 28, 1, true);
      beam.setAttribute('color', new THREE.BufferAttribute(new Float32Array(beam.attributes.position.count * 4).fill(1), 4));
      this.beamMat = this.fanMat.clone();
      this.beam = new THREE.Mesh(beam, this.beamMat);
      scene.add(this.beam);
    }
    if (this.fan) {
      this.fan.frustumCulled = false;
      this.fan.renderOrder = 22;
      scene.add(this.fan);
    }
    // Marker that shows through walls during a scan.
    this.tag = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2),
      new THREE.MeshBasicMaterial({ color: HOSTILE, depthTest: false, transparent: true, opacity: 0.95, fog: false }),
    );
    this.tag.renderOrder = 60;
    this.tag.visible = false;
    scene.add(this.tag);
    this.home();
  }
  home() {
    const [x, z] = this.def.loop[0];
    this.x = x;
    this.z = z;
    this.seen = { x, z };
    this.i = 0;
    this.yaw = 0;
    this.v = 0;
    this.state = 'patrol';
    this.meter = 0;
    this.timer = 0;
    this.stun = 0;
    this.blind = 0;
    this.held = false;
    this.goal = null;
    this.lost = 0;
    this.stuck = 0;
    this.t = this.id.charCodeAt(3);
  }
  get color() {
    return this.stun > 0
      ? OFF
      : this.ours
        ? OURS
        : this.state === 'chase'
          ? HOSTILE
          : this.meter > 0.05 || this.state === 'look'
            ? WARY
            : HOSTILE;
  }
  get hostile() {
    return !this.ours && this.type !== 'courier';
  }
}

/** All robots: patrols, senses, chases, and the ones that work for you. */
export class Robots {
  constructor(world, state, scene, audio) {
    this.world = world;
    this.s = state;
    this.audio = audio;
    this.all = [
      ...ROBOTS,
      ...RESERVE.map((type, i) => ({ id: `${type === 'watcher' ? 'X' : 'N'}-0${i + 1}`, type, zone: null, loop: [[0, -400]] })),
    ].map((d) => new Robot(d, scene));
    this.reserve = this.all.slice(ROBOTS.length);
    this.list = this.all.slice(0, ROBOTS.length); // the ones that are out on the street
    for (const r of this.reserve) this.hide(r);
    this.sync();
    this.scan = 0;
    this.chasers = 0;
    this.meter = 0;
    this.time = 0;
    this.col = new THREE.Color();
  }
  sync() {
    for (const r of this.list) {
      const o = isTurned(this.s, r);
      if (o !== r.ours) {
        r.ours = o;
        r.meter = 0;
        r.state = r.state === 'chase' ? 'return' : r.state;
        if (!o) r.home();
      }
    }
  }
  hide(r) {
    r.root.visible = r.tag.visible = false;
    if (r.fan) r.fan.visible = false;
    if (r.beam) r.beam.visible = false;
  }
  /** Bring n reserve robots out on these loops, starting away from p. Returns the new ones. pace, far: speed and sight. */
  standUp(n, loops, p, { pace = 1, far = 1 } = {}) {
    const fresh = [];
    this.reserve.forEach((r, i) => {
      r.pace = pace;
      r.far = far;
      if (i >= n || this.list.includes(r)) return;
      const loop = loops[i],
        away = ([x, z]) => Math.hypot(x - p.x, z - p.z),
        k = loop.reduce((b, q, j) => (away(q) > away(loop[b]) ? j : b), 0);
      r.def.loop = [...loop.slice(k), ...loop.slice(0, k)];
      r.mine = r.ours = false;
      r.home();
      r.dist = 0;
      this.list.push(r);
      fresh.push(r);
    });
    return fresh;
  }
  /** Send the reserve away again. */
  standDown() {
    this.list = this.list.filter((r) => !this.reserve.includes(r));
    for (const r of this.reserve) {
      r.mine = r.ours = false;
      r.home();
      this.hide(r);
    }
  }
  get(id) {
    return this.list.find((r) => r.id === id);
  }
  /** Metres to the nearest robot that is not yours. */
  nearest(x, z) {
    let n = Infinity;
    for (const r of this.list) if (!r.ours) n = Math.min(n, Math.hypot(r.x - x, r.z - z));
    return n;
  }
  reset() {
    for (const r of this.list) if (!r.ours) r.home();
  }
  sees(ax, az, bx, bz, y = 1.2) {
    const d = Math.hypot(bx - ax, bz - az);
    return d < 0.1 || this.world.raycast(ax, az, (bx - ax) / d, (bz - az) / d, d, y) > d - 0.05;
  }

  /** Send nearby wardens to look at a point. */
  noise(x, z, radius) {
    let n = 0;
    for (const r of this.list)
      if (r.hostile && r.type === 'warden' && r.state !== 'chase' && r.stun <= 0 && Math.hypot(r.x - x, r.z - z) < radius) {
        r.state = 'look';
        r.goal = { x, z };
        r.timer = 5;
        r.stuck = 0;
        n++;
      }
    return n;
  }

  #go(r, x, z, speed, dt, solid) {
    const dx = x - r.x,
      dz = z - r.z,
      d = Math.hypot(dx, dz);
    if (d < 0.25) {
      r.v = damp(r.v, 0, 8, dt);
      return true;
    }
    r.v = damp(r.v, speed, 4, dt);
    const want = Math.atan2(dx, dz);
    r.yaw = dampAngle(r.yaw, want, speed > 3 ? 7 : 3.4, dt);
    const turn = Math.max(0.15, Math.cos(wrapAngle(want - r.yaw))),
      k = Math.min(d, r.v * turn * dt),
      x0 = r.x,
      z0 = r.z;
    r.x += (dx / d) * k;
    r.z += (dz / d) * k;
    if (solid && r.type !== 'watcher') {
      this.world.resolve(r, 0.4);
      r.stuck = Math.hypot(r.x - x0, r.z - z0) < k * 0.3 ? r.stuck + dt : Math.max(0, r.stuck - dt);
    }
    return false;
  }

  /** p: {x, z, hidden, sneak, run, night}. Returns the robot that caught the player, if any. */
  update(dt, p) {
    this.time += dt;
    this.scan = Math.max(0, this.scan - dt);
    this.chasers = 0;
    this.meter = 0;
    let caught = null;
    const safe = Math.hypot(p.x - SAFEHOUSE.x, p.z - SAFEHOUSE.z) < SAFEHOUSE.r,
      hidden = p.hidden || safe,
      notice = noticeRate(this.s);
    for (const r of this.list) {
      const c = r.cfg;
      r.t += dt;
      r.blind = Math.max(0, r.blind - dt);
      r.dist = Math.hypot(p.x - r.x, p.z - r.z);
      if (r.held) {
        r.v = 0;
        this.draw(r, dt);
        continue;
      }
      if (r.stun > 0) {
        r.stun -= dt;
        r.v = 0;
        r.meter = 0;
        if (r.stun <= 0) r.state = 'return';
        this.draw(r, dt);
        continue;
      }
      // --- senses
      if (r.hostile) {
        let rate = 0;
        const dy = Math.atan2(p.x - r.x, p.z - r.z),
          angle = wrapAngle(dy - r.yaw);
        if (!hidden && r.blind <= 0) {
          if (r.type === 'watcher') rate = r.dist < c.spot * (p.sneak ? 0.8 : 1) ? 1.5 : 0;
          else if (r.dist < 28)
            rate = sight({
              dist: r.dist,
              angle,
              los: this.sees(r.x, r.z, p.x, p.z),
              range: c.range * (r.far ?? 1),
              half: r.state === 'chase' ? 1.2 : c.half,
              sneak: p.sneak,
              run: p.run,
              night: p.night,
              trace: this.s.trace,
            });
        }
        rate *= notice;
        const was = r.meter;
        r.meter = clamp(r.meter + (rate ? rate : r.state === 'chase' ? 0 : -0.35) * dt, 0, 1);
        this.meter = Math.max(this.meter, r.state === 'chase' ? 1 : r.meter);
        if (rate) {
          r.seen = { x: p.x, z: p.z };
          r.lost = 0;
        } else r.lost += dt;
        if (was < 0.35 && r.meter >= 0.35 && r.state === 'patrol' && r.type === 'warden') {
          r.state = 'look';
          r.goal = { ...r.seen };
          r.timer = 2.5;
          this.audio.tone(420, 520, 0.12, 0.05, 'square');
        }
        if (r.meter >= 1 && r.state !== 'chase') {
          r.state = 'chase';
          r.stuck = 0;
          this.audio.alarm();
          for (const q of this.list)
            if (
              q !== r &&
              q.hostile &&
              q.type === 'warden' &&
              q.state !== 'chase' &&
              q.stun <= 0 &&
              Math.hypot(q.x - r.x, q.z - r.z) < (r.type === 'watcher' ? 45 : 18)
            ) {
              q.state = 'look';
              q.goal = { x: p.x, z: p.z };
              q.timer = 4;
              q.stuck = 0;
            }
        }
      }
      // --- behaviour
      const loop = r.def.loop;
      if (r.state === 'chase') {
        this.chasers++;
        const [hx, hz] = loop[0],
          far = Math.hypot(r.x - hx, r.z - hz) > 95;
        this.#go(r, r.seen.x, r.seen.z, (r.type === 'watcher' ? c.chase * 0.8 : c.chase) * Math.min(1.08, r.pace ?? 1), dt, true);
        if (r.type === 'warden' && r.dist < 1.25 && !hidden && Math.abs(p.y ?? 0) < 1) caught = r;
        if (hidden || r.lost > 5.5 || far || r.stuck > 3) {
          r.state = 'return';
          r.meter = 0;
          r.stuck = 0;
        }
      } else if (r.state === 'look') {
        const there = this.#go(r, r.goal.x, r.goal.z, 2.3, dt, true);
        if (there || r.stuck > 1.5) {
          r.timer -= dt;
          r.yaw += Math.sin(r.t * 1.8) * 1.1 * dt;
          if (r.timer <= 0) {
            r.state = 'return';
            r.stuck = 0;
          }
        }
      } else if (r.state === 'help') {
        // one of ours pins a chaser
        const q = r.goal;
        if (!q || q.stun > 0 || q.ours || q.state !== 'chase') {
          r.state = 'return';
          r.goal = null;
        } else {
          this.#go(r, q.x, q.z, 6, dt, true);
          if (Math.hypot(q.x - r.x, q.z - r.z) < 1.1 + (r.type === 'watcher' ? 1 : 0)) {
            q.stun = 14;
            q.state = 'return';
            r.stun = 6;
            this.audio.zap();
          } else if (r.stuck > 4) {
            r.state = 'return';
            r.stuck = 0;
          }
        }
      } else if (r.state === 'return') {
        let best = 0,
          bd = 1e9;
        loop.forEach(([x, z], i) => {
          const d = Math.hypot(x - r.x, z - r.z);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        if (this.#go(r, ...loop[best], 1.9, dt, r.stuck < 4)) {
          r.state = 'patrol';
          r.i = best;
          r.stuck = 0;
        }
      } else if (this.#go(r, ...loop[(r.i + 1) % loop.length], c.speed * (r.pace ?? 1) * (1 + this.s.trace / 300), dt, false))
        r.i = (r.i + 1) % loop.length;
      this.draw(r, dt);
    }
    const reach = allyReach(this.s);
    for (const q of this.list)
      if (q.state === 'chase' && q.type === 'warden' && !this.list.some((r) => r.state === 'help' && r.goal === q)) {
        const f = this.list
          .filter(
            (r) =>
              r.ours && r.type !== 'courier' && r.stun <= 0 && r.state !== 'help' && Math.hypot(r.x - p.x, r.z - p.z) < reach,
          )
          .sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0];
        if (f) {
          f.state = 'help';
          f.goal = q;
          f.stuck = 0;
        }
      }
    return caught;
  }

  draw(r, dt) {
    const near = r.dist < 170,
      col = r.color;
    r.root.visible = near;
    r.tag.visible = this.scan > 0 && r.dist < 140;
    if (r.tag.visible) {
      r.tag.position.set(r.x, r.cfg.h + 0.9, r.z);
      r.tag.material.color.set(r.type === 'courier' && !r.ours ? WARY : col);
      r.tag.rotation.y = this.time * 3;
    }
    const show = near && r.hostile && r.stun <= 0 && r.blind <= 0;
    if (r.fan) r.fan.visible = show;
    if (r.beam) r.beam.visible = near && r.stun <= 0 && r.blind <= 0;
    if (!near) return;
    const air = r.type === 'watcher',
      hum = Math.sin(this.time * 2 + r.t);
    r.drop = damp(r.drop ?? 0, r.stun > 0 ? 1 : 0, 5, dt);
    r.root.position.set(r.x, air ? r.cfg.h + hum * 0.12 - r.drop * 4.6 : 0.06, r.z);
    r.root.rotation.y = r.yaw;
    r.body.rotation.x = air ? r.v * 0.05 : r.v * 0.035 + r.drop * 0.32;
    r.body.rotation.z = r.drop * 0.12 + (r.held ? Math.sin(this.time * 38) * 0.02 : 0);
    r.glow.color
      .set(r.held ? OURS : col)
      .multiplyScalar(r.held || r.state === 'chase' ? 0.75 + 0.45 * Math.sin(this.time * 14) ** 2 : 1);
    if (!r.fan) return;
    const a = r.state === 'chase' ? 0.6 : 0.46 + r.meter * 0.16;
    r.fanMat.color.set(col);
    r.fanMat.opacity = a;
    if (air) {
      r.fan.position.set(r.x, 0.13, r.z);
      r.beam.position.set(r.x, r.cfg.h - 2.6, r.z);
      r.beamMat.color.set(col);
      r.beamMat.opacity = r.ours ? 0.05 : 0.15;
    } else if (show && r.dist < 75) {
      const pos = r.fan.geometry.attributes.position,
        half = r.state === 'chase' ? 0.8 : r.cfg.half,
        R = (this.viewRange ?? r.cfg.range) * (r.far ?? 1);
      pos.setXYZ(0, r.x, 0.14, r.z);
      for (let i = 0; i <= RAYS; i++) {
        const t = r.yaw - half + (2 * half * i) / RAYS,
          dx = Math.sin(t),
          dz = Math.cos(t),
          d = this.world.raycast(r.x, r.z, dx, dz, R, 1.2);
        pos.setXYZ(i + 1, r.x + dx * d, 0.14, r.z + dz * d);
      }
      pos.needsUpdate = true;
    }
  }
}
