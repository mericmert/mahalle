import * as THREE from 'three';
import { mesh, ellipsoid, smin, smax } from '../core/sdf.js';
import { rng } from '../core/mathx.js';

/**
 * Long wavy hair, built from tapered strands over a smooth cap.
 * The cap belongs to the head joint; the lengths hang from the chest joint, so they do not swing through the shoulders.
 */
const SIDES = 6;
/** Collects tubes that follow a path; each gets its own shade, lighter towards the tips. */
class Strands {
  constructor(hair, tips) {
    this.pos = [];
    this.col = [];
    this.idx = [];
    this.hair = new THREE.Color(hair);
    this.tips = new THREE.Color(tips);
  }
  /** path(t) writes a point for t 0..1; r: thickest radius; tone: 0.7 to 1.4; from, to: where on the way to the tips. */
  add(path, r, n, tone, from = 0, to = 1) {
    const P = Array.from({ length: n + 1 }, (_, i) => path(i / n, new THREE.Vector3())),
      base = this.pos.length / 3,
      T = new THREE.Vector3(),
      U = new THREE.Vector3(),
      V = new THREE.Vector3(),
      ref = new THREE.Vector3(0.3, 0.1, 1).normalize(),
      c = new THREE.Color();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      T.subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]).normalize();
      U.crossVectors(T, ref).normalize();
      V.crossVectors(T, U);
      const w = r * Math.min(1, 0.35 + t * 5) * (1 - 0.93 * Math.max(0, (t - 0.55) / 0.45) ** 1.6);
      const k = from + (to - from) * t;
      c.copy(this.hair)
        .lerp(this.tips, Math.min(1, Math.max(0, (k - 0.2) * 1.15)))
        .multiplyScalar(tone);
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        this.pos.push(
          P[i].x + (U.x * Math.cos(a) * 1.35 + V.x * Math.sin(a) * 0.7) * w,
          P[i].y + (U.y * Math.cos(a) * 1.35 + V.y * Math.sin(a) * 0.7) * w,
          P[i].z + (U.z * Math.cos(a) * 1.35 + V.z * Math.sin(a) * 0.7) * w,
        );
        this.col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = base + i * SIDES + j,
          b = base + i * SIDES + ((j + 1) % SIDES);
        this.idx.push(a, b, b + SIDES, a, b + SIDES, a + SIDES);
      }
  }
  build(extra) {
    if (extra) {
      const base = this.pos.length / 3,
        p = extra.attributes.position;
      for (let i = 0; i < p.count; i++) {
        this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
        this.col.push(this.hair.r * 0.8, this.hair.g * 0.8, this.hair.b * 0.8);
      }
      for (const q of extra.index.array) this.idx.push(q + base);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}
const mix = (a, b, t) => a + (b - a) * t;

/**
 * On the head: cap plus strands combed from the parting down past the jaw. Head joint at y 0, faces +z.
 * seed: another head of hair; part: where the parting is, + to her left; calm: how far down the hair stays straight, 0..1.
 */
export function wavyCap(hair, tips, { seed = 91, part: PART = 0.014, calm = 0.3 } = {}) {
  const s = new Strands(hair, tips),
    r = rng(seed),
    C = [0, 0.137, -0.01],
    R = [0.1005, 0.13, 0.11];
  const cap = mesh(
    (x, y, z) => {
      let d = smin(
        ellipsoid(x, y, z, ...C, R[0] - 0.003, R[1] - 0.003, R[2] - 0.003),
        smax(ellipsoid(x, y, z, 0, 0.03, -0.045, 0.1, 0.19, 0.07), -0.1 - y, 0.03),
        0.03,
      );
      d += 0.004 * Math.exp(-(((x - PART) / 0.005) ** 2)) * (y > 0.2 && z > -0.06 ? 1 : 0);
      return smax(d, -ellipsoid(x, y, z, 0, 0.07, 0.11, 0.092 - 0.012 * Math.max(0, (y - 0.12) / 0.08), 0.15, 0.125), 0.012);
    },
    [-0.13, -0.13, -0.15],
    [0.13, 0.28, 0.12],
    0.0095,
  );
  const from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    d = new THREE.Vector3();
  for (const side of [-1, 1])
    for (let i = 0; i < 84; i++) {
      const q = ((i + r() * 0.8) / 84) ** 1.3, // 0 at the forehead, 1 at the back
        turn = mix(1.2, 3.05, q),
        phase = q * 9 + r() * 0.8,
        amp = 0.005 + r() * 0.003,
        out = 1.0 + r() * 0.03;
      from.set(PART * 9 + side * 0.06, 1, mix(1.15, -0.75, q)).normalize();
      to.set(Math.sin(turn) * side, -0.12, Math.cos(turn)).normalize();
      const end = -0.07 - r() * 0.05;
      s.add(
        (t, v) => {
          const k = Math.min(1, t / 0.62);
          d.copy(from)
            .lerp(to, k ** 0.9)
            .normalize();
          v.set(C[0] + d.x * R[0] * out, C[1] + d.y * R[1] * out, C[2] + d.z * R[2] * out);
          if (t > 0.62) {
            const f = (t - 0.62) / 0.38;
            v.y = mix(v.y, end, f);
            v.x *= 1 + 0.06 * Math.sin(f * 3);
            v.z -= 0.02 * f;
          }
          const w = amp * Math.max(0, t - calm);
          v.x += Math.sin(t * 15 + phase) * w * 2;
          v.z += Math.cos(t * 15 + phase) * w * 1.6;
          return v;
        },
        0.0052 + r() * 0.003,
        20,
        0.78 + r() * 0.5,
        0,
        0.35,
      );
    }
  return s.build(cap);
}

/** Each lock in front: at the neck, over the shoulder, half way, tip, strands, spread, thickness. */
const FRONT = [
  [[-0.082, 0.62, -0.02], [-0.128, 0.48, 0.055], [-0.125, 0.32, 0.135], [-0.118, 0.1, 0.145], 44, [0.066, 0.046], 0.0062],
  [[0.084, 0.62, -0.03], [0.132, 0.49, 0.045], [0.135, 0.38, 0.12], [0.128, 0.22, 0.14], 26, [0.052, 0.036], 0.006],
];
/** Below the neck, down to the waist: most of it behind, the rest in front of the shoulders. calm as above. Chest joint at y 0. */
export function wavyLengths(hair, tips, { seed = 17, calm = 0, front = FRONT } = {}) {
  const s = new Strands(hair, tips),
    r = rng(seed),
    wave = (t) => Math.min(1, Math.max(0, t - calm) * 3);
  const lock = (a, b, c, e, n, spread, thick) => {
    // a: at the neck, b: over the shoulder, c: half way, e: tip
    const path = new THREE.CatmullRomCurve3([a, b, c, e].map((q) => new THREE.Vector3(...q)));
    for (let i = 0; i < n; i++) {
      const ox = (r() - 0.5) * spread[0],
        oz = (r() - 0.5) * spread[1],
        phase = a[0] * 30 + ox * 22 + r() * 0.5, // neighbours wave together
        amp = 0.012 + r() * 0.005,
        long = 0.84 + r() * 0.16;
      s.add(
        (t, v) => {
          path.getPoint(t * long, v);
          const fan = 0.35 + 0.65 * Math.min(1, t * 2.4);
          v.x += ox * fan + Math.sin(t * 24 + phase) * amp * wave(t);
          v.z += oz * fan + Math.cos(t * 24 + phase) * amp * 0.55 * wave(t);
          return v;
        },
        thick * (0.8 + r() * 0.5),
        34,
        0.74 + r() * 0.58,
        0.15,
        1,
      );
    }
  };
  for (const x of [-0.11, -0.055, 0, 0.055, 0.105])
    lock(
      [x * 0.62, 0.6, -0.085],
      [x * 1.05, 0.44, -0.135],
      [x * 1.2, 0.28, -0.15],
      [x * 1.05, 0.06 + Math.abs(x) * 0.3, -0.15],
      24,
      [0.062, 0.042],
      0.0062,
    );
  for (const l of front) lock(...l);
  return s.build();
}

/** Short, full hair combed up from the forehead, back and to the left: strands over the shell that heroHead makes. */
export function sweptTop(hair) {
  const s = new Strands(hair, '#3a2b24'),
    r = rng(53),
    C = [0, 0.13, -0.002],
    R = [0.0885, 0.1195, 0.0935],
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    d = new THREE.Vector3();
  for (let i = 0; i < 480; i++) {
    const turn = (r() * 2 - 1) * 2.3, // round the head, 0 at the forehead
      front = Math.max(0, Math.cos(turn)),
      y = 0.56 + 0.44 * r() ** 0.8,
      flat = Math.sqrt(1 - y * y);
    a.set(Math.sin(turn) * flat, y, Math.cos(turn) * flat);
    b.copy(a)
      .add(d.set(0.34 + r() * 0.22, 0.2 * front + (r() - 0.5) * 0.12, -0.62 - r() * 0.25))
      .normalize();
    const high = 0.19 + 0.09 * y * y + 0.14 * front * (1 + a.x * 0.6),
      bend = (r() - 0.5) * 0.07;
    s.add(
      (t, v) => {
        d.copy(a).lerp(b, t).normalize();
        const up =
          1 +
          high * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.9) * Math.PI * 0.5)) +
          0.05 * front * Math.sin(t * Math.PI) -
          0.05 * t * t;
        v.set(C[0] + d.x * R[0] * up + bend * Math.sin(t * 3) * 0.3, C[1] + d.y * R[1] * up, C[2] + d.z * R[2] * up);
        return v;
      },
      0.0042 + r() * 0.0028,
      9,
      0.7 + r() * 0.65,
      0,
      0.6,
    );
  }
  return s.build();
}
