import * as THREE from 'three';
import { box, soft, cyl } from '../core/geo.js';
import { Kit } from '../core/kit.js';
import { draw } from './signs.js';
import { rng } from '../core/mathx.js';

/**
 * The two tennis courts inside Brandium. Court and net sizes are the ITF ones.
 * ESTIMATED: exact position and angle. INVENTED: fence, gates, benches, lamps, colours.
 *
 * Local frame: +z along the courts, +x across them, origin between the two.
 */
const AT = [34, -74],
  YAW = -0.2;
const HALF_W = 8.65,
  HALF_L = 16; // half of one court's fenced share
const DOUBLES = 10.97 / 2,
  SINGLES = 8.23 / 2,
  BASE = 23.77 / 2,
  SERVICE = 6.4;
const TOP = 0.1,
  FENCE = 3.6,
  GATE = 1.5;
const C = Math.cos(YAW),
  S = Math.sin(YAW);
const toWorld = (x, z) => [AT[0] + x * C + z * S, AT[1] - x * S + z * C];

/** One quarter of a court; the texture is mirrored to make the rest, so lines stay sharp at little cost. */
function surface() {
  const k = 112,
    w = Math.round(HALF_W * k),
    h = HALF_L * k;
  const t = draw(w, h, (g) => {
    const r = rng(77);
    g.fillStyle = '#3d6f4e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a6390';
    g.fillRect(0, 0, DOUBLES * k, BASE * k);
    for (let i = 0; i < 26000; i++) {
      const d = r() < 0.5;
      g.fillStyle = d ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.055)';
      g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * SINGLES * k,
        y = (BASE - 0.4 + r() * 1.2) * k,
        R = 30 + r() * 60,
        f = g.createRadialGradient(x, y, 0, x, y, R);
      f.addColorStop(0, 'rgba(222,216,196,.10)');
      f.addColorStop(1, 'rgba(222,216,196,0)');
      g.fillStyle = f;
      g.fillRect(x - R, y - R, R * 2, R * 2);
    } // worn where players stand
    g.fillStyle = '#eef0ea';
    const across = (y, to, wide = 0.05) => g.fillRect(0, (y - wide) * k, to * k, wide * k),
      along = (x, to, wide = 0.05) => g.fillRect((x - wide) * k, 0, wide * k, to * k);
    across(BASE, DOUBLES, 0.1);
    across(SERVICE, SINGLES);
    along(DOUBLES, BASE);
    along(SINGLES, BASE);
    g.fillRect(0, 0, 0.025 * k, SERVICE * k); // centre service line; its other half is the mirror image
    g.fillRect(0, (BASE - 0.1) * k, 0.025 * k, 0.1 * k);
  });
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.anisotropy = 16;
  return t;
}
/** Wire mesh: `cell` in pixels of a 128 px tile, turned 45 degrees for chain link. */
const wire = (color, cell, width, diagonal) =>
  draw(
    128,
    128,
    (g) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let i = -128; i <= 256; i += cell) {
        if (diagonal) {
          g.moveTo(i, 0);
          g.lineTo(i + 128, 128);
          g.moveTo(i + 128, 0);
          g.lineTo(i, 128);
        } else {
          g.moveTo(i, 0);
          g.lineTo(i, 128);
          g.moveTo(0, i);
          g.lineTo(128, i);
        }
      }
      g.stroke();
    },
    { repeat: true },
  );

export function buildTennis(world) {
  const k = new Kit(),
    GREEN = 0x2c4a38,
    STEEL = 0x8d9296;
  const M = {
    court: new THREE.MeshStandardMaterial({
      map: surface(),
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -9,
      polygonOffsetUnits: -36,
    }),
    fence: new THREE.MeshStandardMaterial({
      map: wire('#4c6a58', 16, 2.2, true),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.6,
    }),
    net: new THREE.MeshStandardMaterial({
      map: wire('#16181a', 12.8, 2, false),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.9,
    }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xf2f4f0, emissive: 0xfff4dc, emissiveIntensity: 0 }),
  };
  const sheet = (mat, w, h, tile, p, ry = 0) => {
    const g = new THREE.PlaneGeometry(w, h),
      uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
    k.add(mat, g, p, [0, ry, 0]);
    return g;
  };
  const solid = (x, z, w, d, h) => world.addBox(...toWorld(x, z), w, d, YAW, h);

  // Playing surface: texture coordinate 0 is the middle of a court, 1 the edge of its share
  const floor = new THREE.PlaneGeometry(HALF_W * 4, HALF_L * 2).rotateX(-Math.PI / 2),
    uv = floor.attributes.uv,
    pos = floor.attributes.position;
  for (let i = 0; i < 4; i++) uv.setXY(i, (pos.getX(i) + HALF_W) / HALF_W, 1 + pos.getZ(i) / HALF_L);
  k.add(M.court, floor, [0, TOP, 0]);
  for (const s of [-1, 1]) {
    k.c(box(HALF_W * 4 + 0.3, 0.12, 0.15), 0xb5b2a8, [0, 0.055, s * (HALF_L + 0.075)]);
    k.c(box(0.15, 0.12, HALF_L * 2), 0xb5b2a8, [s * (HALF_W * 2 + 0.075), 0.055, 0]);
  }
  solid(0, 0, HALF_W * 4, HALF_L * 2, TOP);

  // Nets: 1.07 m at the posts, 0.914 m in the middle
  for (const s of [-1, 1]) {
    const x = s * HALF_W,
      half = DOUBLES + 0.914,
      n = 14,
      high = (u) => 0.914 + (1.07 - 0.914) * Math.abs(u / half) ** 1.4;
    for (const q of [-1, 1]) {
      k.c(cyl(0.04, 0.045, 1.09, 16), GREEN, [x + q * half, TOP + 0.545, 0]);
      k.c(cyl(0.05, 0.05, 0.02, 16), 0x1a1c1d, [x + q * half, TOP + 1.1, 0]);
    }
    for (let i = 0; i < n; i++) {
      const a = -half + (2 * half * i) / n,
        b = a + (2 * half) / n,
        ya = high(a),
        yb = high(b),
        m = (a + b) / 2;
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute([a, 0.05, 0, b, 0.05, 0, b, yb, 0, a, 0.05, 0, b, yb, 0, a, ya, 0], 3),
      );
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 0, 1]).flat(), 3));
      g.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(
          [a, 0.05, b, 0.05, b, yb, a, 0.05, b, yb, a, ya].map((v) => v / 0.45),
          2,
        ),
      );
      k.add(M.net, g, [x, TOP, 0]);
      k.c(
        box(Math.hypot(b - a, yb - ya) + 0.004, 0.06, 0.024),
        0xf1f1ec,
        [x + m, TOP + (ya + yb) / 2 - 0.03, 0],
        [0, 0, Math.atan2(yb - ya, b - a)],
      );
    }
    k.c(box(0.05, 0.9, 0.028), 0xf1f1ec, [x, TOP + 0.45, 0]);
    solid(x, 0, half * 2, 0.1, 1.05);
  }

  // Fence with a gate in the middle of both short sides
  const run = (x0, z0, x1, z1) => {
    const l = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(-(z1 - z0), x1 - x0),
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      n = Math.max(1, Math.round(l / 2.9));
    sheet(M.fence, l, FENCE, 0.5, [cx, TOP + FENCE / 2, cz], a);
    for (const y of [0.08, FENCE / 2, FENCE]) k.c(box(l, 0.045, 0.045), GREEN, [cx, TOP + y, cz], [0, a, 0]);
    for (let i = 0; i <= n; i++)
      k.c(cyl(0.035, 0.035, FENCE + 0.05, 10), GREEN, [x0 + ((x1 - x0) * i) / n, TOP + FENCE / 2, z0 + ((z1 - z0) * i) / n]);
    world.addBox(...toWorld(cx, cz), l, 0.12, YAW + a, FENCE);
  };
  const X = HALF_W * 2,
    Z = HALF_L;
  for (const s of [-1, 1]) {
    run(s * X, -Z, s * X, Z);
    run(-X, s * Z, -GATE / 2, s * Z);
    run(GATE / 2, s * Z, X, s * Z);
    k.c(box(GATE, 0.05, 0.05), GREEN, [0, TOP + 2.2, s * Z]);
    sheet(M.fence, GATE, FENCE - 2.2, 0.5, [0, TOP + 2.2 + (FENCE - 2.2) / 2, s * Z]);
  }

  // Between the courts: benches and umpire chairs
  for (const z of [-3.2, 3.2]) {
    for (const y of [0.44, 0.78])
      k.c(soft(0.34, 0.04, 1.7, 0.012), 0xb98d5a, [y > 0.5 ? 0.17 : 0, TOP + y, z], [0, 0, y > 0.5 ? -1.35 : 0]);
    for (const q of [-0.7, 0.7]) {
      k.c(box(0.34, 0.03, 0.05), STEEL, [0, TOP + 0.41, z + q]);
      for (const u of [-0.14, 0.14]) k.c(box(0.035, 0.42, 0.05), STEEL, [u, TOP + 0.21, z + q]);
      k.c(box(0.03, 0.4, 0.05), STEEL, [0.17, TOP + 0.6, z + q]);
    }
    solid(0, z, 0.5, 1.8, 0.8);
  }
  for (const s of [-1, 1]) {
    const x = s * 1.3;
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        k.c(cyl(0.02, 0.02, 1.75, 8), GREEN, [x + a * 0.27, TOP + 0.86, b * 0.27], [b * 0.07, 0, -a * 0.07]);
    for (const y of [0.35, 0.7, 1.05, 1.4]) k.c(box(0.5, 0.03, 0.05), GREEN, [x, TOP + y, 0.3 - y * 0.06]);
    k.c(soft(0.48, 0.04, 0.44, 0.012), GREEN, [x, TOP + 1.74, 0]);
    k.c(soft(0.04, 0.5, 0.44, 0.012), GREEN, [x - s * 0.24, TOP + 2.0, 0]);
    solid(x, 0, 0.7, 0.7, 1.9);
  }
  // Floodlights
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = a * (X + 0.5),
        z = b * 8;
      k.c(cyl(0.06, 0.09, 8, 14), STEEL, [x, 4, z]);
      k.c(box(0.08, 0.08, 1.5), STEEL, [x, 7.95, z]);
      for (const q of [-0.5, 0.5]) {
        k.c(box(0.42, 0.1, 0.5), 0x35393c, [x - a * 0.2, 7.9, z + q], [0, 0, a * 0.3]);
        k.add(M.lamp, box(0.36, 0.02, 0.42), [x - a * 0.22, 7.845, z + q], [0, 0, a * 0.3]);
      }
      world.addCircle(...toWorld(x, z), 0.12, 8);
    }

  const root = k.build();
  root.position.set(AT[0], 0, AT[1]);
  root.rotation.y = YAW;
  const edge = [
    [-X - 2, -Z - 2],
    [X + 2, -Z - 2],
    [X + 2, Z + 2],
    [-X - 2, Z + 2],
  ].map(([x, z]) => toWorld(x, z));
  return { root, glow: [M.lamp, 0, 2.2], outline: edge };
}
