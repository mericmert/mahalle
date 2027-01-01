import * as THREE from 'three';
import { mesh, smin, smax, limb, ellipsoid } from '../core/sdf.js';
import { dampAngle } from '../core/mathx.js';

const eyeG = new THREE.SphereGeometry(0.0125, 24, 18),
  eyeM = new THREE.MeshStandardMaterial({ color: 0x8a8f34, roughness: 0.12 }),
  pupilM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.05 }),
  noseM = new THREE.MeshStandardMaterial({ color: 0xc07a74, roughness: 0.5 }),
  whiskG = new THREE.CylinderGeometry(0.0004, 0.0007, 0.075, 4).rotateZ(-Math.PI / 2).translate(0.0375, 0, 0),
  whiskM = new THREE.MeshStandardMaterial({ color: 0xf2efe8 });
let geo; /** Sitting body and head as smooth solids with a little fur texture. */
function catGeo() {
  const fur = () => 0;
  return (geo ??= [
    mesh(
      (x, y, z) => {
        const ax = Math.abs(x);
        let d = smin(
          ellipsoid(x, y, z, 0, 0.125, -0.07, 0.108, 0.12, 0.125),
          limb(x, y, z, [0, 0.16, -0.03], [0, 0.325, 0.065], 0.095, 0.058),
          0.06,
        );
        d = smin(d, ellipsoid(ax, y, z, 0.082, 0.085, -0.035, 0.042, 0.08, 0.088), 0.03);
        d = smin(d, limb(ax, y, z, [0.04, 0.24, 0.075], [0.038, 0.03, 0.115], 0.034, 0.0185), 0.03);
        d = smin(d, ellipsoid(ax, y, z, 0.038, 0.016, 0.13, 0.022, 0.017, 0.032), 0.014);
        d = smin(d, ellipsoid(ax, y, z, 0.09, 0.016, 0.04, 0.023, 0.017, 0.045), 0.016);
        d = smin(d, limb(x, y, z, [0, 0.3, 0.055], [0, 0.395, 0.08], 0.064, 0.06), 0.035);
        return smax(d, -y, 0.006) + fur(x, y, z);
      },
      [-0.16, -0.02, -0.24],
      [0.16, 0.44, 0.2],
      0.0095,
    ),
    mesh(
      (x, y, z) => {
        const ax = Math.abs(x);
        let d = smin(
          ellipsoid(x, y, z, 0, 0.008, 0, 0.076, 0.066, 0.072),
          ellipsoid(ax, y, z, 0.018, -0.02, 0.068, 0.025, 0.02, 0.026),
          0.022,
        );
        d = smin(d, limb(x, y, z, [0, 0.03, 0.06], [0, -0.006, 0.09], 0.015, 0.0095), 0.016);
        d = smin(
          d,
          smax(
            limb(ax, y, z, [0.042, 0.04, -0.006], [0.058, 0.098, -0.008], 0.034, 0.005, 0.6),
            -ellipsoid(ax, y, z, 0.056, 0.076, 0.016, 0.015, 0.03, 0.013),
            0.004,
          ),
          0.014,
        );
        d = smax(d, -ellipsoid(ax, y, z, 0.034, 0.016, 0.071, 0.012, 0.0085, 0.01), 0.008);
        return d + fur(x, y, z);
      },
      [-0.11, -0.08, -0.1],
      [0.11, 0.13, 0.12],
      0.0062,
    ),
    mesh(
      (x, y, z) => {
        const P = [
          [0, 0.01, 0.03],
          [0.02, 0, -0.05],
          [0.08, 0, -0.1],
          [0.15, 0.005, -0.085],
          [0.2, 0.01, -0.02],
          [0.215, 0.012, 0.05],
        ];
        let d = 9;
        for (let i = 1; i < 6; i++) d = smin(d, limb(x, y, z, P[i - 1], P[i], 0.0235 - i * 0.0015, 0.022 - i * 0.0015), 0.006);
        return d;
      },
      [-0.05, -0.05, -0.15],
      [0.26, 0.06, 0.09],
      0.008,
    ),
  ]);
}

/** Street cats: they sit, watch you, and stand up to be petted. */
export class Cat {
  constructor(def) {
    this.def = def;
    const c = def.coat,
      belly = new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.45).getHex(),
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const M = (g) => {
        const m = new THREE.Mesh(g, mat);
        m.castShadow = m.receiveShadow = true;
        return m;
      },
      q = catGeo(),
      tint = (g, f) => {
        const k = g.clone(),
          P = k.attributes.position,
          a = new Float32Array(P.count * 3),
          base = new THREE.Color(c),
          pale = new THREE.Color(belly),
          t = new THREE.Color();
        for (let i = 0; i < P.count; i++) {
          const [m, d] = f(P.getX(i), P.getY(i), P.getZ(i));
          t.copy(base)
            .multiplyScalar(d * (0.9 + 0.2 * Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1)))
            .lerp(pale, m);
          a.set([t.r, t.g, t.b], i * 3);
        }
        k.setAttribute('color', new THREE.BufferAttribute(a, 3));
        return k;
      },
      band = (v) => 0.72 + 0.28 * Math.min(1, Math.max(0, 0.6 + Math.sin(v) * 1.1)),
      ss = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
    this.root = new THREE.Group();
    this.root.position.set(def.x, def.y ?? 0, def.z);
    this.yaw = Math.random() * 6;
    this.root.add(
      M(
        tint(q[0], (x, y, z) => [
          Math.max(ss(0.055, 0.1, z) * ss(0.16, 0.24, y) * ss(0.07, 0.03, Math.abs(x)), ss(0.045, 0.02, y) * ss(0.05, 0.1, z)),
          band(y * 62 - z * 48 + Math.sin(x * 40)),
        ]),
      ),
    );
    this.head = new THREE.Group();
    this.head.position.set(0, 0.4, 0.09);
    this.root.add(this.head);
    this.head.add(
      M(tint(q[1], (x, y, z) => [ss(0.05, 0.075, z) * ss(0.012, -0.012, y), z > 0 ? band(Math.abs(x) * 190 + 1) : band(z * 90)])),
      ...[-1, 1].flatMap((s) => {
        const e = new THREE.Mesh(eyeG, eyeM),
          p = new THREE.Mesh(eyeG, pupilM);
        e.position.set(s * 0.031, 0.015, 0.0585);
        e.scale.set(1.08, 0.94, 0.8);
        p.position.set(s * 0.0325, 0.015, 0.0662);
        p.scale.set(0.42, 0.74, 0.28);
        return [e, p];
      }),
      (() => {
        const n = new THREE.Mesh(eyeG, noseM);
        n.position.set(0, -0.0085, 0.099);
        n.scale.set(0.5, 0.36, 0.4);
        return n;
      })(),
      ...[-1, 1].flatMap((s) =>
        [0, 1, 2].map((i) => {
          const w = new THREE.Mesh(whiskG, whiskM);
          w.position.set(s * 0.02, -0.018 - i * 0.004, 0.088);
          w.rotation.set(0, s > 0 ? 0.35 : Math.PI - 0.35, (1 - i) * 0.16);
          return w;
        }),
      ),
    );
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.06, -0.19);
    this.root.add(this.tail);
    this.tail.add(M(tint(q[2], (x) => [0, band(x * 70)])));
    this.t = Math.random() * 9;
    this.happy = 0;
  }
  update(dt, player) {
    this.t += dt;
    this.happy = Math.max(0, this.happy - dt);
    const dx = player.x - this.def.x,
      dz = player.z - this.def.z,
      near = Math.hypot(dx, dz) < 7;
    if (near) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 3, dt);
    this.root.rotation.y = this.yaw;
    this.tail.rotation.y = Math.sin(this.t * (this.happy ? 5 : 1.4)) * 0.28;
    this.head.rotation.z = this.happy ? Math.sin(this.t * 4) * 0.22 : Math.sin(this.t * 0.6) * 0.07;
    this.head.rotation.x = near ? -0.28 : Math.sin(this.t * 0.4) * 0.12;
    this.root.scale.setScalar(this.happy ? 1.03 + Math.sin(this.t * 14) * 0.012 : 1);
  }
}
