import { closestOnSegment } from '../core/mathx.js';

const CELL = 32;
/** Carriageway width in metres. Estimated from road class / lane count: the map has no widths. */
export function roadWidth(r) {
  if (r.cls === 'primary') return r.lanes >= 5 ? 16 : r.lanes === 2 ? 7 : 10;
  if (r.cls === 'primary_link' || r.cls === 'tertiary_link') return r.lanes >= 2 ? 6.5 : 4.6;
  if (r.cls === 'tertiary') return r.oneway ? 6.6 : 7.6;
  if (r.cls === 'residential') return r.oneway ? 6 : 7;
  return 5.6;
}

export class RoadNet {
  constructor(roads) {
    this.roads = roads.map((r) => ({ ...r, w: roadWidth(r) }));
    this.grid = new Map();
    for (const r of this.roads)
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, az] = r.pts[i],
          [bx, bz] = r.pts[i + 1],
          s = { r, i, ax, az, bx, bz };
        for (let a = Math.floor((Math.min(ax, bx) - 12) / CELL); a <= Math.floor((Math.max(ax, bx) + 12) / CELL); a++)
          for (let b = Math.floor((Math.min(az, bz) - 12) / CELL); b <= Math.floor((Math.max(az, bz) + 12) / CELL); b++) {
            const k = `${a},${b}`;
            if (!this.grid.has(k)) this.grid.set(k, []);
            this.grid.get(k).push(s);
          }
      }
  }

  /** Nearest road segment within ~2 cells; filter receives the road. */
  nearest(x, z, filter = null, reach = 1) {
    let best = null;
    const ci = Math.floor(x / CELL),
      cj = Math.floor(z / CELL);
    for (let i = ci - reach; i <= ci + reach; i++)
      for (let j = cj - reach; j <= cj + reach; j++)
        for (const s of this.grid.get(`${i},${j}`) ?? []) {
          if (filter && !filter(s.r)) continue;
          const c = closestOnSegment(x, z, s.ax, s.az, s.bx, s.bz);
          if (!best || c.d < best.d) best = { ...c, road: s.r, seg: s };
        }
    return best;
  }

  /** How high the street layers lie above the ground plane here: road, pavement or anything else. */
  surface(x, z) {
    const n = this.nearest(x, z);
    if (!n) return 0.018;
    const half = n.road.w / 2;
    if (n.d < half) return 0.075;
    return n.d < half + (n.road.cls === 'living_street' ? 1.6 : 2.6) ? 0.052 : 0.018;
  }

  /** True when (x,z) is on asphalt, grown by margin. */
  onRoad(x, z, margin = 0, ignoreId = null) {
    for (const s of this.grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      if (s.r.id === ignoreId) continue;
      if (closestOnSegment(x, z, s.ax, s.az, s.bx, s.bz).d < s.r.w / 2 + margin) return true;
    }
    return false;
  }

  /** Directed drivable graph: node key -> [{to, road}] honouring one-way streets. */
  graph(maxR = 520) {
    const nodes = new Map(),
      key = (p) => `${p[0]},${p[1]}`;
    const link = (a, b, road, dir) => {
      if (Math.hypot(...a) > maxR || Math.hypot(...b) > maxR) return;
      for (const p of [a, b]) if (!nodes.has(key(p))) nodes.set(key(p), { p, out: [] });
      nodes.get(key(a)).out.push({ to: key(b), road, dir });
    };
    for (const r of this.roads) {
      if (r.cls === 'living_street') continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        link(r.pts[i], r.pts[i + 1], r, 1);
        if (!r.oneway) link(r.pts[i + 1], r.pts[i], r, -1);
      }
    }
    return nodes;
  }
}

/** Evenly spaced samples along a polyline: {x,z,dx,dz,s}. */
export function sampleLine(pts, step, start = 0) {
  const out = [];
  let next = start,
    acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[i + 1],
      l = Math.hypot(bx - ax, bz - az);
    if (!l) continue;
    const dx = (bx - ax) / l,
      dz = (bz - az) / l;
    while (next <= acc + l) {
      const t = next - acc;
      out.push({ x: ax + dx * t, z: az + dz * t, dx, dz, s: next });
      next += step;
    }
    acc += l;
  }
  return out;
}

/** Kerbside place for a shelter: beside the nearest road or, where roads meet, the closest spot that no carriageway touches. */
export function stopSpot(net, world, x, z) {
  const fits = (q) =>
    [-2.5, -1.2, 0, 1.2, 2.5].every((a) =>
      [-0.8, 0, 0.8].every(
        (b) =>
          !net.onRoad(q.x + a * Math.cos(q.yaw) + b * Math.sin(q.yaw), q.z - a * Math.sin(q.yaw) + b * Math.cos(q.yaw), 0.35),
      ),
    ) && !world.blocked(q.x, q.z, 1.2);
  const n = net.nearest(x, z);
  if (!n) return null;
  const beside = (r, cx, cz, nx, nz) => ({
      x: cx + nx * (r.w / 2 + 2.4),
      z: cz + nz * (r.w / 2 + 2.4),
      yaw: Math.atan2(-nx, -nz),
    }),
    l = Math.hypot(x - n.x, z - n.z) || 1,
    first = beside(n.road, n.x, n.z, (x - n.x) / l, (z - n.z) / l);
  if (fits(first)) return first;
  let best = null,
    far = 45;
  for (const r of net.roads)
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1],
        [bx, bz] = r.pts[i],
        L = Math.hypot(bx - ax, bz - az);
      if (!L) continue;
      const ux = (bx - ax) / L,
        uz = (bz - az) / L;
      for (let t = 0; t <= L; t += 1.5)
        for (const k of [-1, 1]) {
          const q = beside(r, ax + ux * t, az + uz * t, -uz * k, ux * k),
            d = Math.hypot(q.x - x, q.z - z);
          if (d < far && fits(q)) {
            far = d;
            best = q;
          }
        }
    }
  return best;
}
