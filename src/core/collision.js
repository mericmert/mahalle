import { pointInPolygon, closestOnSegment } from './mathx.js';

const CELL = 16;
const STEP = 0.35; // ledges up to this height are climbed automatically
const UNDER = -1.2; // feet lower than this are in the car park below the square
/** item.level: 0 (or none) at street level, -1 below it, 2 on both. */
const here = (it, y) => !(it.from > y + 1.9) && (it.level === 2 || (y < UNDER ? it.level === -1 : it.level !== -1));

/**
 * 2.5D static collision: vertical prisms (polygon + height) and cylinders in a
 * uniform grid. Everything the player can bump into goes through here.
 */
export class CollisionWorld {
  constructor() {
    this.grid = new Map();
    this.count = 0;
    this.terrain = null;
  }
  /** An opening in the ground. People and robots keep out of it; the player and the car may go down. */
  addHole(pts) {
    const it = this.addPolygon(pts, 99);
    it.hole = true;
    return it;
  }
  /** Height of the bare ground: 0, except on the ramp and in the car park. */
  base(x, z, y = 0) {
    return this.terrain?.(x, z, y) ?? 0;
  }

  #insert(item, x0, z0, x1, z1) {
    this.count++;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = `${i},${j}`;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(item);
      }
  }

  #near(x0, z0, x1, z1) {
    const out = new Set();
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++)
        for (const it of this.grid.get(`${i},${j}`) ?? []) out.add(it);
    return out;
  }

  /** `from`: height of its underside, for things that stand on a roof; you can walk below it. Left out, it goes all the way down: the car park lies below 0. */
  addPolygon(pts, h, from = -Infinity) {
    const xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1]);
    const item = { pts, h, from };
    this.#insert(item, Math.min(...xs) - 1, Math.min(...zs) - 1, Math.max(...xs) + 1, Math.max(...zs) + 1);
    return item;
  }

  /** Oriented box; `yaw` follows the game convention (0 faces +z). */
  addBox(x, z, w, d, yaw, h) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    return this.addPolygon(
      [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [w / 2, d / 2],
        [-w / 2, d / 2],
      ].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]),
      h,
    );
  }

  /** Take something away again that an add… method returned. */
  remove(it) {
    for (const list of this.grid.values()) {
      const i = list.indexOf(it);
      if (i >= 0) list.splice(i, 1);
    }
    this.count--;
  }

  addCircle(x, z, r, h) {
    const it = { x, z, r, h };
    this.#insert(it, x - r - 1, z - r - 1, x + r + 1, z + r + 1);
    return it;
  }

  /** Push a circle of radius r (feet at height y) out of everything solid. Mutates pos. Leave y out for anyone who must stay at street level. */
  resolve(pos, r, y) {
    let hit = false;
    const walker = y === undefined;
    if (walker) y = 0;
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const it of this.#near(pos.x - r, pos.z - r, pos.x + r, pos.z + r)) {
        if (y >= it.h - STEP || !here(it, y) || (it.hole && !walker)) continue;
        if (it.pts) {
          let best = null;
          for (let i = 0; i < it.pts.length; i++) {
            const a = it.pts[i],
              b = it.pts[(i + 1) % it.pts.length];
            const c = closestOnSegment(pos.x, pos.z, a[0], a[1], b[0], b[1]);
            if (!best || c.d < best.d) best = { ...c, a, b };
          }
          const inside = pointInPolygon(pos.x, pos.z, it.pts);
          if (!inside && best.d >= r) continue;
          let nx = pos.x - best.x,
            nz = pos.z - best.z;
          if (best.d < 1e-6) {
            // exactly on the edge: use the edge normal, tested for outwardness
            const l = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]) || 1;
            nx = (best.b[1] - best.a[1]) / l;
            nz = -(best.b[0] - best.a[0]) / l;
            if (pointInPolygon(best.x + nx * 0.01, best.z + nz * 0.01, it.pts)) {
              nx = -nx;
              nz = -nz;
            }
          } else {
            const s = (inside ? -1 : 1) / best.d;
            nx *= s;
            nz *= s;
          }
          pos.x = best.x + nx * (r + 1e-4);
          pos.z = best.z + nz * (r + 1e-4);
          moved = true;
        } else {
          const dx = pos.x - it.x,
            dz = pos.z - it.z,
            d = Math.hypot(dx, dz),
            min = r + it.r;
          if (d >= min) continue;
          const nx = d > 1e-6 ? dx / d : 1,
            nz = d > 1e-6 ? dz / d : 0;
          pos.x = it.x + nx * (min + 1e-4);
          pos.z = it.z + nz * (min + 1e-4);
          moved = true;
        }
      }
      if (!moved) break;
      hit = true;
    }
    return hit;
  }

  /** Height of the walkable surface under a point, for feet currently at y. */
  groundAt(x, z, y) {
    let g = this.base(x, z, y);
    for (const it of this.#near(x, z, x, z)) {
      if (it.h > y + STEP || it.h <= g || it.hole || !here(it, y)) continue;
      if (it.pts ? pointInPolygon(x, z, it.pts) : Math.hypot(x - it.x, z - it.z) < it.r) g = it.h;
    }
    return g;
  }

  /** Is anything taller than minH within r of this point? */
  blocked(x, z, r = 0, minH = 0) {
    for (const it of this.#near(x - r, z - r, x + r, z + r)) {
      if (it.h <= minH || it.level === -1 || it.from > minH + 1.9) continue;
      if (it.pts) {
        if (pointInPolygon(x, z, it.pts)) return true;
        if (r)
          for (let i = 0; i < it.pts.length; i++) {
            const a = it.pts[i],
              b = it.pts[(i + 1) % it.pts.length];
            if (closestOnSegment(x, z, a[0], a[1], b[0], b[1]).d < r) return true;
          }
      } else if (Math.hypot(x - it.x, z - it.z) < it.r + r) return true;
    }
    return false;
  }

  /** Distance along a horizontal unit ray to the first prism taller than y. Looks through anything marked `clear` (glass railings). */
  raycast(ox, oz, dx, dz, max, y, feet = 0) {
    const ex = ox + dx * max,
      ez = oz + dz * max;
    let best = max;
    for (const it of this.#near(Math.min(ox, ex), Math.min(oz, ez), Math.max(ox, ex), Math.max(oz, ez))) {
      if (!it.pts || it.clear || it.h < y || it.from > y || it.hole || !here(it, feet)) continue;
      for (let i = 0; i < it.pts.length; i++) {
        const a = it.pts[i],
          b = it.pts[(i + 1) % it.pts.length];
        const sx = b[0] - a[0],
          sz = b[1] - a[1],
          den = dx * sz - dz * sx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((a[0] - ox) * sz - (a[1] - oz) * sx) / den;
        const u = ((a[0] - ox) * dz - (a[1] - oz) * dx) / den;
        if (t >= 0 && t < best && u >= 0 && u <= 1) best = t;
      }
    }
    return best;
  }
}
