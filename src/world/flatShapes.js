import * as THREE from 'three';

/** Collects flat ground shapes at one height into one mesh. Texture coordinates are metres / scale. */
export class Flat {
  constructor(y, scale) {
    this.y = y;
    this.k = 1 / scale;
    this.p = [];
    this.uv = [];
    this.idx = [];
  }
  v(x, z) {
    this.p.push(x, this.y, z);
    this.uv.push(x * this.k, z * this.k);
    return this.p.length / 3 - 1;
  }
  // Corner order is normalised so every face points up.
  tri(a, b, c) {
    const P = this.p,
      q = (i) => [P[i * 3], P[i * 3 + 2]],
      [ax, az] = q(a),
      [bx, bz] = q(b),
      [cx, cz] = q(c);
    (bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0 ? this.idx.push(a, c, b) : this.idx.push(a, b, c);
  }
  quad(x, z, dx, dz, len, wid) {
    // centred, long side along (dx,dz)
    const hx = (dx * len) / 2,
      hz = (dz * len) / 2,
      sx = (-dz * wid) / 2,
      sz = (dx * wid) / 2;
    const a = this.v(x - hx - sx, z - hz - sz),
      b = this.v(x + hx - sx, z + hz - sz),
      c = this.v(x + hx + sx, z + hz + sz),
      d = this.v(x - hx + sx, z - hz + sz);
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  disc(x, z, r, n = 14) {
    const c = this.v(x, z);
    let prev = this.v(x + r, z);
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * Math.PI * 2,
        q = this.v(x + Math.cos(t) * r, z + Math.sin(t) * r);
      this.tri(c, prev, q);
      prev = q;
    }
  }
  ribbon(pts, half) {
    for (let i = 0; i < pts.length; i++) {
      this.disc(...pts[i], half);
      if (i + 1 === pts.length) break;
      const [ax, az] = pts[i],
        [bx, bz] = pts[i + 1],
        l = Math.hypot(bx - ax, bz - az);
      if (l) this.quad((ax + bx) / 2, (az + bz) / 2, (bx - ax) / l, (bz - az) / l, l, half * 2);
    }
  }
  poly(pts, holes = []) {
    const base = this.p.length / 3,
      flat = (l) => l.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [x, z] of [...pts, ...holes.flat()]) this.v(x, z);
    for (const f of THREE.ShapeUtils.triangulateShape(flat(pts), holes.map(flat))) this.tri(...f.map((i) => i + base));
  }
  mesh(mat, order) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const n = new Float32Array(this.p.length);
    for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setIndex(this.idx);
    Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 4 });
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    /* Solid layers: after everything standing on them and the top one first, so hidden layers are never painted. */ m.renderOrder =
      mat.transparent ? order : 100 - order;
    if (!mat.transparent) mat.depthFunc = THREE.LessDepth;
    return m;
  }
}
