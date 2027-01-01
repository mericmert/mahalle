import * as THREE from 'three';
import { mesh, smin, smax, limb, ellipsoid } from '../core/sdf.js';
import { part, fuse, ball } from '../core/geo.js';
import { damp, dampAngle, clamp, wrapAngle } from '../core/mathx.js';
import { poodle, curl } from './poodle.js';

/** Coats: back, flank, legs, head, ear, muzzle. leg: length of the legs; ears up or hanging. Names and breeds are invented. */
const COATS = {
  golden: { c: [0xb5793a, 0xc98f4e, 0xd6a566, 0xc48a49, 0xa86e33, 0xd9ad72], s: 1.08, leg: 1, ears: 'down' },
  black: { c: [0x1d1c1c, 0x232121, 0x1d1c1c, 0x201f1f, 0x181717, 0x2a2726], s: 1.06, leg: 1.02, ears: 'down' },
  beagle: { c: [0x2a2422, 0xa8683a, 0xeee8dc, 0xa8683a, 0x8c5129, 0xf0ebe0], s: 0.74, leg: 0.84, ears: 'down' },
  corgi: { c: [0xc0783a, 0xca8748, 0xf0eadf, 0xc27d40, 0xb06c32, 0xf3eee4], s: 0.8, leg: 0.52, ears: 'up' },
  terrier: { c: [0xe9e3d6, 0xf1ece1, 0xf1ece1, 0xefe9dd, 0xa9713f, 0xf3eee4], s: 0.62, leg: 0.84, ears: 'up' },
  poodle: { c: [0xf0e2ca, 0xf5ead6, 0xf5ead6, 0xf4e6cf, 0xd8a873, 0xecd0a8], s: 0.64, leg: 0.86, ears: 'down', curly: true },
  husky: { c: [0x565b61, 0xb9bcbe, 0xe9e7e2, 0x6a6f75, 0x4b5056, 0xf0eeea], s: 1.04, leg: 1, ears: 'up' },
};
const HIP = [0.4, -0.22], // height and place of the hind legs, in the dog's own metres
  SHOULDER = 0.17,
  NECK = [0, 0.62, 0.33];
const ss = (a, b, v) => clamp((v - a) / (b - a), 0, 1);

let shapes;
/** Smooth solids shared by all dogs: body, head, ears hanging or up, front leg, hind leg, tail. */
function solids() {
  return (shapes ??= {
    body: mesh(
      (x, y, z) => {
        let d = smin(
          ellipsoid(x, y, z, 0, 0.42, 0.13, 0.112, 0.14, 0.17),
          ellipsoid(x, y, z, 0, 0.44, -0.06, 0.096, 0.108, 0.2),
          0.08,
        );
        d = smin(d, ellipsoid(x, y, z, 0, 0.43, -0.22, 0.104, 0.12, 0.125), 0.07);
        return smin(d, limb(x, y, z, [0, 0.47, 0.2], [0, 0.63, 0.33], 0.088, 0.064), 0.07);
      },
      [-0.15, 0.24, -0.38],
      [0.15, 0.73, 0.43],
      0.0135,
    ),
    head: mesh(
      (x, y, z) => {
        const ax = Math.abs(x);
        let d = smin(
          ellipsoid(x, y, z, 0, 0.045, 0.03, 0.071, 0.067, 0.082),
          limb(x, y, z, [0, 0.026, 0.07], [0, 0.01, 0.165], 0.042, 0.03),
          0.035,
        );
        d = smin(d, ellipsoid(ax, y, z, 0.022, 0.006, 0.14, 0.024, 0.021, 0.032), 0.015);
        return smax(d, -ellipsoid(ax, y, z, 0.037, 0.062, 0.102, 0.013, 0.01, 0.012), 0.01);
      },
      [-0.1, -0.05, -0.08],
      [0.1, 0.13, 0.22],
      0.0078,
    ),
    down: mesh(
      (x, y, z) => limb(x, y, z * 0.62, [0.058, 0.083, 0.005], [0.094, -0.022, 0.016], 0.02, 0.027, 1) * 0.9,
      [0.02, -0.07, -0.07],
      [0.14, 0.13, 0.11],
      0.0075,
    ),
    up: mesh(
      (x, y, z) =>
        smax(
          limb(x, y, z, [0.043, 0.085, 0], [0.058, 0.168, -0.006], 0.034, 0.006, 0.6),
          -ellipsoid(x, y, z, 0.053, 0.125, 0.021, 0.015, 0.032, 0.014),
          0.005,
        ),
      [0, 0.04, -0.05],
      [0.1, 0.19, 0.05],
      0.0065,
    ),
    front: mesh(
      (x, y, z) =>
        smax(
          smin(
            limb(x, y, z, [0, 0.01, 0], [0, -0.36, 0], 0.045, 0.024),
            ellipsoid(x, y, z, 0, -0.38, 0.02, 0.032, 0.024, 0.044),
            0.02,
          ),
          -y - 0.4,
          0.005,
        ),
      [-0.06, -0.42, -0.06],
      [0.06, 0.07, 0.08],
      0.0105,
    ),
    hind: mesh(
      (x, y, z) => {
        let d = smin(
          limb(x, y, z, [0, 0.01, 0.01], [0, -0.17, 0.055], 0.072, 0.036),
          limb(x, y, z, [0, -0.17, 0.055], [0, -0.27, -0.045], 0.036, 0.023),
          0.03,
        );
        d = smin(d, limb(x, y, z, [0, -0.27, -0.045], [0, -0.37, -0.025], 0.023, 0.021), 0.02);
        return smax(smin(d, ellipsoid(x, y, z, 0, -0.38, 0, 0.031, 0.024, 0.043), 0.02), -y - 0.4, 0.005);
      },
      [-0.09, -0.42, -0.1],
      [0.09, 0.1, 0.12],
      0.0115,
    ),
    // the hind leg folded under a sitting dog: thigh forward, shin back, foot flat on the ground 0.12 below the hip
    fold: mesh(
      (x, y, z) => {
        let d = smin(
          limb(x, y, z, [0, 0, 0.01], [0, 0.015, 0.13], 0.082, 0.046),
          limb(x, y, z, [0, 0.015, 0.14], [0, -0.085, 0.035], 0.04, 0.024),
          0.03,
        );
        d = smin(d, limb(x, y, z, [0, -0.096, 0.03], [0, -0.1, 0.17], 0.024, 0.023), 0.02);
        return smax(smin(d, ellipsoid(x, y, z, 0, -0.1, 0.185, 0.031, 0.024, 0.043), 0.02), -y - 0.12, 0.005);
      },
      [-0.1, -0.14, -0.09],
      [0.1, 0.11, 0.25],
      0.0115,
    ),
    tail: mesh(
      (x, y, z) =>
        smin(
          limb(x, y, z, [0, 0, 0], [0, 0.09, -0.11], 0.03, 0.026),
          limb(x, y, z, [0, 0.09, -0.11], [0, 0.22, -0.13], 0.026, 0.01),
          0.02,
        ),
      [-0.05, -0.05, -0.18],
      [0.05, 0.25, 0.05],
      0.01,
    ),
  });
}
const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
  wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14 }),
  webbing = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });

/** A copy of a solid with a colour for each point: pick(x, y, z) gives a colour, or two and how much of the second. */
function paint(geo, pick) {
  const g = geo.clone(),
    P = g.attributes.position,
    a = new Float32Array(P.count * 3),
    c = new THREE.Color(),
    q = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const [x, y, t] = pick(P.getX(i), P.getY(i), P.getZ(i));
    c.set(x)
      .lerp(q.set(y), t)
      .multiplyScalar(0.9 + 0.2 * Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1));
    c.toArray(a, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

const LINKS = 9,
  tmp = new THREE.Vector3(),
  hand = new THREE.Vector3(),
  neck = new THREE.Vector3();

/**
 * A dog on a lead. It walks beside its owner, sits down when the owner stops, and likes to be petted.
 * lap: it sits on the owner's lap and stays there.
 * owner: a walker of Crowd or a guest of the café: { h (Humanoid), hold }. trail: follow in the owner's footsteps, for narrow rooms.
 */
export class Dog {
  constructor({ name, coat, collar = 0xb3262a }, owner, { trail = false, lap = false, world }) {
    Object.assign(this, { name, owner, trail, lap, world });
    owner.dog = this;
    const q = COATS[coat],
      [back, flank, legs, head, ear, muzzle] = q.c,
      g = q.curly ? poodle() : solids(),
      deep = (x, y, z) => (q.curly ? 0.55 * ss(0.1, -0.9, curl(x, y, z)) : 0), // darker between the curls
      M = (geo, mat = fur) => {
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = m.receiveShadow = true;
        return m;
      };
    this.size = q.s;
    this.leg = q.leg;
    this.root = new THREE.Group();
    this.root.scale.setScalar(q.s);
    this.root.visible = false;
    // everything in front of the hips turns about them when the dog sits down
    this.body = new THREE.Group();
    this.body.position.set(0, HIP[0] * q.leg, HIP[1]);
    this.root.add(this.body);
    const chest = (x, y, z) => ss(0.16, 0.3, z) * ss(0.56, 0.44, y);
    this.body.add(
      M(
        paint(g.body, (x, y, z) =>
          q.curly
            ? [flank, ear, deep(x, y, z)]
            : chest(x, y, z) > 0.5
              ? [flank, legs, chest(x, y, z)]
              : [back, flank, Math.max(ss(0.49, 0.43, y), ss(0.24, 0.3, z) * 0.8)],
        ).translate(0, -HIP[0], -HIP[1]),
      ),
    );
    if (!q.curly)
      this.body.add(
        M(
          fuse([
            part(new THREE.TorusGeometry(0.078, 0.012, 10, 36), collar, {
              p: [0, 0.565 - HIP[0], 0.276 - HIP[1]],
              r: [-0.89, 0, 0],
            }),
            part(ball(0.014, 12), 0xd9b44a, { p: [0, 0.505 - HIP[0], 0.342 - HIP[1]] }),
          ]),
          webbing,
        ),
      );
    this.head = new THREE.Group();
    this.head.position.set(NECK[0], NECK[1] - HIP[0], NECK[2] - HIP[1]);
    this.body.add(this.head);
    const face = paint(g.head, (x, y, z) => [
      head,
      muzzle,
      deep(x, y, z) + Math.max(ss(0.085, 0.12, z), ss(0.016, 0.006, Math.abs(x)) * ss(0.03, 0.07, z) * 0.8),
    ]);
    const earR = paint(g[q.ears], (x, y, z) => [ear, flank, q.curly ? 0.3 - deep(x, y, z) * 0.5 : 0]),
      earL = earR.clone().scale(-1, 1, 1);
    // mirrored: turn the triangles round again
    const idx = earL.index.array;
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
    this.head.add(M(face), M(earR), M(earL));
    this.head.add(
      M(
        fuse([
          ...[-1, 1].map((s) => part(ball(q.curly ? 0.0145 : 0.0115, 16), 0x1b110b, { p: [s * 0.035, 0.062, 0.098] })),
          part(ball(0.0155, 16), 0x0d0c0c, { p: [0, 0.027, 0.192], s: [1.1, 0.8, 0.8] }),
        ]),
        wet,
      ),
    );
    this.tongue = M(fuse([part(ball(0.02, 14), 0xd9707a, { p: [0, -0.03, 0.165], s: [0.8, 1.5, 0.45] })]), wet);
    this.head.add(this.tongue);
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.09, -0.1);
    this.body.add(this.tail);
    this.tail.add(M(paint(g.tail, (x, y, z) => (q.curly ? [flank, ear, deep(x, y, z)] : [back, legs, ss(0.14, 0.2, y)]))));
    const sock = (top, low) => (x, y, z) => (q.curly ? [flank, ear, deep(x, y, z)] : [top, low, ss(-0.02, -0.16, y)]),
      F = paint(g.front, sock(flank, legs)),
      B = paint(g.hind, sock(flank, legs)),
      S = paint(g.fold, (x, y, z) => (q.curly ? [flank, ear, deep(x, y, z)] : [flank, legs, ss(-0.02, -0.08, y)]));
    this.legs = [
      [1, F],
      [-1, F],
      [1, B],
      [-1, B],
    ].map(([s, geo], i) => {
      const j = new THREE.Group(),
        front = i < 2;
      j.add(M(geo));
      j.scale.y = q.leg;
      if (front) {
        j.position.set(s * 0.066, 0, SHOULDER - HIP[1]);
        this.body.add(j);
      } else {
        j.position.set(s * 0.066, HIP[0] * q.leg, HIP[1]);
        this.root.add(j);
        j.fold = M(S);
        j.add(j.fold);
      }
      return j;
    });
    // The lead: short pieces between collar and hand, hanging a little
    this.lead = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 1, 6).rotateX(Math.PI / 2),
      webbing.clone(),
      LINKS,
    );
    this.lead.material.vertexColors = false;
    this.lead.material.color.set(collar);
    this.lead.frustumCulled = false;
    this.lead.visible = false;
    this.x = this.z = this.yaw = this.v = this.happy = this.down = this.still = this.phase = 0;
    this.t = name.length;
    this.path = [];
    this.fresh = true;
  }
  /** Beside the owner, on the first side where there is room. */
  #beside(o) {
    for (const a of [1.2, -1.2, 2.2, -2.2, 3.1, 0.3]) {
      const x = o.position.x + Math.sin(o.rotation.y + a) * 0.75,
        z = o.position.z + Math.cos(o.rotation.y + a) * 0.75;
      if (!this.world.blocked(x, z, 0.16, o.position.y + 0.3)) return [x, z];
    }
    return [o.position.x, o.position.z];
  }
  nearerThanOwner(p) {
    const o = this.owner.h.root.position,
      d = Math.hypot(this.x - p.x, this.z - p.z);
    if (this.lap) return d < 1.1 && d < Math.hypot(o.x - p.x, o.z - p.z); // a step further off you talk to the owner
    return d < Math.hypot(o.x - p.x, o.z - p.z) + 0.15;
  }
  update(dt, player) {
    const o = this.owner.h.root,
      far = Math.hypot(o.position.x - player.x, o.position.z - player.z),
      shown = o.visible && far < 70;
    this.root.visible = shown;
    this.lead.visible = shown && far < 30 && !this.lap;
    if (shown && this.lap) return this.#sitOnLap(dt, player);
    if (!shown) {
      this.fresh = true;
      return;
    }
    const ox = o.position.x,
      oz = o.position.z,
      yaw = o.rotation.y;
    if (this.fresh || Math.hypot(this.x - ox, this.z - oz) > 5) {
      [this.x, this.z] = this.#beside(o);
      this.yaw = yaw;
      this.path = [];
      this.fresh = false;
    }
    this.t += dt;
    this.happy = Math.max(0, this.happy - dt);
    // Where to go
    let tx = this.x,
      tz = this.z;
    const last = this.path.at(-1),
      moved = last ? Math.hypot(ox - last[0], oz - last[1]) : 9;
    if (moved > 0.12) {
      this.path.push([ox, oz]);
      if (this.path.length > 9) this.path.shift();
      if (last) this.still = 0;
    } else this.still += dt;
    if (!this.happy && this.still < 0.5) {
      if (this.trail) {
        if (this.path.length > 7) [tx, tz] = this.path[0];
      } else {
        tx = ox + Math.cos(yaw) * 0.52 + Math.sin(yaw) * (0.35 + Math.sin(this.t * 0.5) * 0.25);
        tz = oz - Math.sin(yaw) * 0.52 + Math.cos(yaw) * (0.35 + Math.sin(this.t * 0.5) * 0.25);
      }
    }
    const dx = tx - this.x,
      dz = tz - this.z,
      d = Math.hypot(dx, dz);
    this.v = damp(this.v, d < 0.08 ? 0 : Math.min(2.8, d * 3.2), 8, dt);
    if (d > 0.02) {
      const k = Math.min(d, this.v * dt) / d;
      this.x += dx * k;
      this.z += dz * k;
    }
    const near = Math.hypot(player.x - this.x, player.z - this.z) < 3.2;
    if (this.v > 0.25) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 7, dt);
    else if (near || this.happy) this.yaw = dampAngle(this.yaw, Math.atan2(player.x - this.x, player.z - this.z), 3.5, dt);

    this.#pose(dt, o.position.y, near);
  }
  /** Across the owner's thighs, turned towards their right; only the head follows you. */
  #sitOnLap(dt, player) {
    const { h } = this.owner,
      o = h.root,
      k = o.scale.y,
      a = o.rotation.y,
      [side, ahead, up] = [-0.02, 0.2, 0.585];
    this.x = o.position.x + (Math.cos(a) * side + Math.sin(a) * ahead) * k;
    this.z = o.position.z + (-Math.sin(a) * side + Math.cos(a) * ahead) * k;
    this.yaw = a - 0.55;
    this.t += dt;
    this.happy = Math.max(0, this.happy - dt);
    this.still = 9;
    this.v = 0;
    const near = Math.hypot(player.x - this.x, player.z - this.z) < 3.2,
      to = wrapAngle(Math.atan2(player.x - this.x, player.z - this.z) - this.yaw);
    this.#pose(dt, o.position.y + up * k, near);
    this.turn = damp(this.turn ?? 0, near && Math.abs(to) < 2.2 ? clamp(to, -1, 1) : Math.sin(this.t * 0.31) * 0.4, 4, dt);
    this.head.rotation.y = this.turn;
  }
  #pose(dt, ground, near) {
    const walk = clamp(this.v / 1.1, 0, 1),
      sit = (this.down = damp(this.down, this.v < 0.15 && this.still > 1.2 ? 1 : 0, 4, dt)),
      swing = 0.5 * walk;
    this.phase += (this.v * dt * 7.5) / (this.size * this.leg);
    this.root.position.set(this.x, ground, this.z);
    this.root.rotation.y = this.yaw;
    const L = this.leg * HIP[0];
    this.body.position.y = L - sit * 0.7 * L + Math.abs(Math.sin(this.phase)) * 0.012 * walk;
    const lift = Math.asin(clamp((0.7 * L) / (SHOULDER - HIP[1]), 0, 0.9)) * sit;
    this.body.rotation.x = -lift;
    this.legs.forEach((j, i) => {
      const s = Math.sin(this.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * swing;
      if (i < 2) j.rotation.x = s + lift;
      else {
        const folded = (j.fold.visible = sit > 0.6);
        j.children[0].visible = !folded;
        j.rotation.x = folded ? 0 : s - sit * 1.33;
        j.position.y = this.body.position.y;
      }
    });
    const joy = this.happy ? 1 : near ? 0.6 : 0.25;
    this.tail.rotation.z = Math.sin(this.t * (this.happy ? 17 : near ? 11 : 5)) * 0.75 * joy;
    this.tail.rotation.x = -0.35 + 0.35 * joy;
    this.head.rotation.x = lift * 0.8 + (near ? -0.3 : 0.06 + Math.sin(this.phase) * 0.05) + (this.happy ? -0.12 : 0);
    this.head.rotation.z = this.happy ? Math.sin(this.t * 3.1) * 0.2 : Math.sin(this.t * 0.5) * 0.06;
    this.head.rotation.y = near ? 0 : Math.sin(this.t * 0.37) * 0.35;
    this.tongue.visible = this.happy > 0 || this.v > 0.8 || this.down > 0.8;
    this.tongue.position.y = Math.sin(this.t * 13) * 0.003;
    if (this.lead.visible) this.#hang();
  }
  #hang() {
    this.owner.h.root.updateWorldMatrix(false, true);
    this.owner.h.L.fore.localToWorld(hand.set(0, -0.27, 0.02));
    this.root.updateWorldMatrix(false, true);
    this.body.localToWorld(neck.set(0, 0.6 - HIP[0], 0.22 - HIP[1]));
    const sag = clamp(1.5 - hand.distanceTo(neck), 0.04, 0.6) * 0.45,
      at = (t, v) => v.lerpVectors(neck, hand, t).setY(neck.y + (hand.y - neck.y) * t - Math.sin(t * Math.PI) * sag),
      a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      o = new THREE.Object3D();
    for (let i = 0; i < LINKS; i++) {
      at(i / LINKS, a);
      at((i + 1) / LINKS, b);
      o.position.copy(tmp.addVectors(a, b).multiplyScalar(0.5));
      o.scale.set(1, 1, a.distanceTo(b) * 1.04);
      o.lookAt(b);
      o.updateMatrix();
      this.lead.setMatrixAt(i, o.matrix);
    }
    this.lead.instanceMatrix.needsUpdate = true;
  }
}
