import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from '../../vendor/three/utils/BufferGeometryUtils.js';

const c = new THREE.Color();
/** Bake a colour (and transform) into a primitive so many parts can share one material. */
export function part(geo, hex, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], top = 1, bottom = 1 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox,
    n = g.attributes.position.count,
    col = new Float32Array(n * 3);
  c.set(hex);
  for (let i = 0; i < n; i++) {
    const k = max.y > min.y ? (g.attributes.position.getY(i) - min.y) / (max.y - min.y) : 1,
      m = bottom + (top - bottom) * k;
    col[i * 3] = c.r * m;
    col[i * 3 + 1] = c.g * m;
    col[i * 3 + 2] = c.b * m;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
      new THREE.Vector3(...s),
    ),
  );
  return g;
}
export const fuse = (parts) => mergeGeometries(parts, false);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
export const pill = (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 5, n);

/** Box with rounded edges. */
export function soft(w, h, d, r = Math.min(w, h, d) * 0.24) {
  const s = new THREE.Shape(),
    x = w / 2 - r,
    y = h / 2 - r,
    c = Math.min(r * 1.6, x * 0.9, y * 0.9);
  s.moveTo(-x + c, -y);
  s.lineTo(x - c, -y);
  s.quadraticCurveTo(x, -y, x, -y + c);
  s.lineTo(x, y - c);
  s.quadraticCurveTo(x, y, x - c, y);
  s.lineTo(-x + c, y);
  s.quadraticCurveTo(-x, y, -x, y - c);
  s.lineTo(-x, -y + c);
  s.quadraticCurveTo(-x, -y, -x + c, -y);
  return toCreasedNormals(
    new THREE.ExtrudeGeometry(s, {
      depth: Math.max(1e-4, d - 2 * r),
      bevelThickness: r,
      bevelSize: r,
      bevelSegments: 2,
      curveSegments: 3,
    }).translate(0, 0, -d / 2 + r),
    0.8,
  );
}
/** Box with plain bevelled edges, 44 triangles: for things there are thousands of. */
export function bevel(w, h, d, r = Math.min(w, h, d) * 0.24) {
  r = Math.min(r, Math.min(w, h, d) * 0.45);
  const P = [],
    N = [],
    e = [w / 2, h / 2, d / 2],
    push = (n, pts) => {
      // turn each piece so that it faces away from the middle
      const [a, b, q] = pts,
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [q[0] - a[0], q[1] - a[1], q[2] - a[2]],
        k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2],
        l = Math.hypot(...n);
      if (k < 0) pts.reverse();
      for (let i = 1; i < pts.length - 1; i++)
        for (const p of [pts[0], pts[i], pts[i + 1]]) P.push(...p), N.push(n[0] / l, n[1] / l, n[2] / l);
    },
    at = (i, s, a, b) => {
      const p = [0, 0, 0];
      p[i] = s * e[i];
      p[(i + 1) % 3] = a * (e[(i + 1) % 3] - r);
      p[(i + 2) % 3] = b * (e[(i + 2) % 3] - r);
      return p;
    };
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
      const n = [0, 0, 0];
      n[i] = s;
      push(n, [at(i, s, -1, -1), at(i, s, 1, -1), at(i, s, 1, 1), at(i, s, -1, 1)]);
      for (const t of [-1, 1]) {
        const j = (i + 1) % 3,
          m = [0, 0, 0];
        m[i] = s;
        m[j] = t;
        push(m, [at(i, s, t, -1), at(i, s, t, 1), at(j, t, 1, s), at(j, t, -1, s)]);
      }
    }
  for (const x of [-1, 1])
    for (const y of [-1, 1]) for (const z of [-1, 1]) push([x, y, z], [at(0, x, y, z), at(1, y, z, x), at(2, z, x, y)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}
/** A side outline [[z, y]...] given width `w`, with rounded edges. */
export function slab(pts, w, r = 0.05, n = 3) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  return toCreasedNormals(
    new THREE.ExtrudeGeometry(s, { depth: w - 2 * r, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: n })
      .translate(0, 0, -w / 2 + r)
      .rotateY(-Math.PI / 2),
    0.7,
  );
}

/** Growable vertex buffer for hand-built city geometry. */
export class Mesher {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.c = [];
  }
  tri(a, b, d, n, col, ua = [0, 0], ub = [0, 0], ud = [0, 0], ca = 1, cb = 1, cd = 1) {
    this.p.push(...a, ...b, ...d);
    this.n.push(...n, ...n, ...n);
    this.uv.push(...ua, ...ub, ...ud);
    for (const k of [ca, cb, cd]) this.c.push(col.r * k, col.g * k, col.b * k);
  }
  /** Wall from (ax,az) to (bx,bz) seen from its outward side; lower edge may be darkened as cheap AO. */
  wall(a, b, y0, y1, n, col, u0, u1, v0, v1, dark = 1) {
    const A = [a[0], y0, a[1]],
      B = [b[0], y0, b[1]],
      C = [b[0], y1, b[1]],
      D = [a[0], y1, a[1]];
    this.tri(A, B, C, n, col, [u0, v0], [u1, v0], [u1, v1], dark, dark, 1);
    this.tri(A, C, D, n, col, [u0, v0], [u1, v1], [u0, v1], dark, 1, 1);
  }
  get empty() {
    return !this.p.length;
  }
  build() {
    const g = new THREE.BufferGeometry();
    for (const [k, a, s] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['uv', this.uv, 2],
      ['color', this.c, 3],
    ])
      g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    return g;
  }
}

/** Instances from [{x,y,z,yaw,s|[sx,sy,sz],color}] in a single draw call. */
export function instances(geo, mat, list, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length),
    o = new THREE.Object3D();
  list.forEach((it, i) => {
    o.position.set(it.x, it.y ?? 0, it.z);
    o.rotation.set(it.pitch ?? 0, it.yaw ?? 0, 0, 'YXZ');
    Array.isArray(it.s) ? o.scale.set(...it.s) : o.scale.setScalar(it.s ?? 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (it.color !== undefined) m.setColorAt(i, c.set(it.color));
  });
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
