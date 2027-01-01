import * as THREE from 'three';

// Smooth solids from distance functions. A shape is f(x, y, z) < 0; `mesh` turns it into a
// rounded, evenly tessellated surface with exact normals, so nothing looks faceted.
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sphere = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const ellipsoid = (x, y, z, cx, cy, cz, a, b, c) => {
  const px = (x - cx) / a,
    py = (y - cy) / b,
    pz = (z - cz) / c,
    k0 = Math.hypot(px, py, pz),
    k1 = Math.hypot(px / a, py / b, pz / c);
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b, c);
};
/** Capsule from a to b whose radius goes from ra to rb; sz flattens it front to back. */
export function limb(x, y, z, a, b, ra, rb, sz = 1) {
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = (b[2] - a[2]) / sz,
    px = x - a[0],
    py = y - a[1],
    pz = (z - a[2]) / sz;
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return (Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t)) * Math.min(1, sz);
}
export const rbox = (x, y, z, cx, cy, cz, hx, hy, hz, r) => {
  const qx = Math.abs(x - cx) - hx + r,
    qy = Math.abs(y - cy) - hy + r,
    qz = Math.abs(z - cz) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

/** Piecewise curve through [t, v] points, smooth and without overshoot. */
export function curve(pts) {
  const n = pts.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++)
    m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    if (t >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (t > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0],
      u = (t - pts[i][0]) / h,
      a = u * u,
      b = a * u;
    return (
      (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + u) * h * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h * m[i + 1]
    );
  };
}

/** Surface nets. Vertices are then walked onto the true surface along the gradient. */
export function mesh(f, [x0, y0, z0], [x1, y1, z1], h, { walk = 3 } = {}) {
  const nx = Math.ceil((x1 - x0) / h) + 1,
    ny = Math.ceil((y1 - y0) / h) + 1,
    nz = Math.ceil((z1 - z0) / h) + 1,
    v = new Float32Array(nx * ny * nz),
    id = new Int32Array(nx * ny * nz).fill(-1),
    at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const pos = [],
    index = [],
    C = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ],
    E = [];
  for (let a = 0; a < 8; a++)
    for (let b = a + 1; b < 8; b++) if (C[a].reduce((s, q, i) => s + Math.abs(q - C[b][i]), 0) === 1) E.push([a, b]);
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let m = 0;
        for (let c = 0; c < 8; c++) {
          cv[c] = v[at(i + C[c][0], j + C[c][1], k + C[c][2])];
          if (cv[c] < 0) m++;
        }
        if (m === 0 || m === 8) continue;
        let sx = 0,
          sy = 0,
          sz = 0,
          n = 0;
        for (const [a, b] of E) {
          if (cv[a] < 0 === cv[b] < 0) continue;
          const t = cv[a] / (cv[a] - cv[b]);
          sx += C[a][0] + (C[b][0] - C[a][0]) * t;
          sy += C[a][1] + (C[b][1] - C[a][1]) * t;
          sz += C[a][2] + (C[b][2] - C[a][2]) * t;
          n++;
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
      }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = v[at(i, j, k)] < 0;
        if (s !== v[at(i + 1, j, k)] < 0)
          quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
        if (s !== v[at(i, j + 1, k)] < 0)
          quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
        if (s !== v[at(i, j, k + 1)] < 0)
          quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
      }
  const nor = new Float32Array(pos.length),
    e = h * 0.12;
  for (let p = 0; p < pos.length; p += 3) {
    let gx, gy, gz;
    for (let w = 0; w <= walk; w++) {
      const x = pos[p],
        y = pos[p + 1],
        z = pos[p + 2];
      gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e);
      gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e);
      gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
      const g = Math.hypot(gx, gy, gz) || 1;
      if (w < walk) {
        const s = Math.max(-h * 0.5, Math.min(h * 0.5, f(x, y, z) / g)) / g;
        pos[p] -= gx * s;
        pos[p + 1] -= gy * s;
        pos[p + 2] -= gz * s;
      } else {
        nor[p] = gx / g;
        nor[p + 1] = gy / g;
        nor[p + 2] = gz / g;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(index);
  return g;
}
