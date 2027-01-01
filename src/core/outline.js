/** Work on lists of [x, z] points. No drawing in here. */

/** A rounded line through the points (Catmull-Rom), one point about every `step` metres. */
export function rounded(pts, closed = false, step = 1) {
  const n = pts.length,
    at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]),
    out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
      k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      out.push(
        [0, 1].map(
          (q) =>
            0.5 *
            (2 * b[q] +
              (c[q] - a[q]) * t +
              (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
              (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t),
        ),
      );
    }
  }
  if (!closed) out.push([...pts[n - 1]]);
  return out;
}
/** +1 or -1, so that `grow` always grows. */
const turn = (pts) =>
  Math.sign(pts.reduce((s, [x, z], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * z, 0));
/** The closed outline pushed outwards by d metres (inwards if d is negative). */
export function grow(pts, d) {
  const n = pts.length,
    s = turn(pts) * d;
  return pts.map(([x, z], i) => {
    const a = pts[(i + n - 1) % n],
      b = pts[(i + 1) % n],
      ux = x - a[0],
      uz = z - a[1],
      vx = b[0] - x,
      vz = b[1] - z,
      u = Math.hypot(ux, uz) || 1,
      v = Math.hypot(vx, vz) || 1;
    let nx = uz / u + vz / v,
      nz = -ux / u - vx / v;
    const l = Math.hypot(nx, nz) || 1,
      cut = Math.max(0.5, l / 2); // corners: keep the distance to both sides
    nx /= l * cut;
    nz /= l * cut;
    return [x + nx * s, z + nz * s];
  });
}
/** Every side of a closed outline: { a, b, l, x, z (middle), yaw (facing out) }. */
export function sides(pts) {
  const s = turn(pts);
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz);
    return { a, b, l, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yaw: Math.atan2((dz / l) * s, (-dx / l) * s) };
  });
}
