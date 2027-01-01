import * as THREE from 'three';
import { box, cyl, ball, soft, part, fuse, instances } from '../core/geo.js';
import { Kit } from '../core/kit.js';
import { rng } from '../core/mathx.js';
import {
  STOREY,
  CLEAR,
  HALL,
  DEEP,
  DEEP_END,
  LANE,
  BELT,
  LIFT,
  TOP,
  EAST,
  TABLES,
  BENCHES,
  COLUMNS,
  westHole,
  rails,
  open,
} from './mallPlan.js';

const { PI } = Math,
  X = HALL.x + DEEP_END,
  Z = HALL.z + DEEP,
  STEEL = 0xc5cacc,
  DARK = 0x24282b;

/** One kit whose coloured pieces use the mall's own lit material. */
export function finish(kit, mat, cast = true) {
  const g = kit.build();
  if (kit.tint.length) {
    g.children[0].material.dispose();
    g.children[0].material = mat;
  }
  g.traverse((o) => {
    if (o.isMesh && !cast) o.castShadow = false;
  });
  return g;
}
const shapeOf = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
/** A flat sheet with openings, its texture in metres. */
function sheet(outline, holes, y, tile, down = false) {
  const s = shapeOf(outline);
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(s),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
  g.rotateX(down ? PI / 2 : -PI / 2);
  if (down) g.scale(1, 1, -1); // turned over, but in the same place
  if (down) {
    const q = g.index.array;
    for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]];
    g.computeVertexNormals();
  }
  return g.translate(0, y, 0);
}
/** An upright band that follows a closed outline and looks into the opening. */
function ribbon(pts, y0, y1, out = 0, tile = 1) {
  const P = [],
    U = [],
    I = [];
  const c = pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length], [0, 0]),
    at = pts.map(([x, z]) => [x + Math.sign(c[0] - x) * out, z + Math.sign(c[1] - z) * out]);
  let u = 0;
  for (let i = 0; i < at.length; i++) {
    const a = at[i],
      b = at[(i + 1) % at.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      o = P.length / 3;
    P.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
    U.push(u / tile, 0, (u + l) / tile, 0, (u + l) / tile, 1, u / tile, 1);
    u += l;
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
const along = ([a, b]) => ({
  l: Math.hypot(b[0] - a[0], b[1] - a[1]),
  c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
});

/** Floors, ceilings, railings, columns, glass vault, escalators, lift, benches, tables. hit: see Mall. Returns the moving parts. */
export function buildHall(root, M, hit) {
  const outline = [
      [-X, -Z],
      [X, -Z],
      [X, Z],
      [-X, Z],
    ],
    add = (geo, mat, { cast = false, receive = true } = {}) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = cast;
      m.receiveShadow = receive;
      root.add(m);
      return m;
    };
  const spots = [];
  M.led.map.repeat.set(1, 1);
  for (let f = -1; f <= TOP; f++) {
    const y = f * STOREY,
      holes = f < 0 ? [] : [westHole(f), EAST],
      k = new Kit();
    add(sheet(outline, holes, y, 6), M.floor, { cast: f >= 0 });
    // the ceiling of this floor has the openings of the one above
    const above =
      f < TOP
        ? [westHole(f + 1), EAST]
        : [
            [
              [-20.5, 8.2],
              [-20.5, -8.2],
              [24.5, -8.2],
              [24.5, 8.2],
            ],
          ];
    add(sheet(outline, above, y + CLEAR, 4, true), M.ceiling, { cast: f === TOP });
    for (let x = -34.6; x <= 35; x += 2.32)
      for (const z of [-12.8, -10.2, -6.4, -3.2, 0, 3.2, 6.4, 10.2, 12.8])
        if (
          f === TOP
            ? !(Math.abs(z) < 8.4 && x > -21 && x < 25)
            : !open(f + 1, x, z) && !open(f + 1, x - 0.4, z) && !open(f + 1, x + 0.4, z)
        )
          spots.push({ x, y: y + CLEAR - 0.012, z });
    if (f >= 0) {
      for (const pts of holes) {
        k.add(M.ceiling, ribbon(pts, y - STOREY + CLEAR, y - 0.17, 0.02));
        k.add(M.gold, ribbon(pts, y - 0.17, y + 0.06, 0.05, 0.9));
        k.add(M.cove, ribbon(pts, y - STOREY + CLEAR - 0.005, y - STOREY + CLEAR + 0.06, 0.06));
        if (f === 0) k.add(M.led, ribbon(pts, y - 0.58, y - 0.19, 0.08, 9));
      }
      for (const seg of rails(f)) {
        const { l, c, yaw } = along(seg);
        k.add(M.glass, box(l, 0.96, 0.016), [c[0], y + 0.56, c[1]], [0, yaw, 0]);
        k.c(cyl(0.028, 0.028, l + 0.03, 14).rotateZ(PI / 2), STEEL, [c[0], y + 1.07, c[1]], [0, yaw, 0]);
        k.c(box(l, 0.1, 0.05), 0x8f9496, [c[0], y + 0.07, c[1]], [0, yaw, 0]);
        for (let i = 0; i <= Math.floor(l / 1.5); i++) {
          const t = l < 1.5 ? 0 : (i + 0.5) / (Math.floor(l / 1.5) + 1) - 0.5;
          k.c(box(0.03, 1.02, 0.03), STEEL, [c[0] + Math.cos(yaw) * t * l, y + 0.55, c[1] - Math.sin(yaw) * t * l], [0, yaw, 0]);
        }
        hit(c[0], c[1], l + 0.08, 0.12, yaw, f, 1.75, { clear: true });
      }
    }
    for (const [x, z] of COLUMNS) {
      k.add(M.column, cyl(0.4, 0.4, CLEAR - 0.3, 40), [x, y + CLEAR / 2 + 0.05, z]);
      k.c(cyl(0.5, 0.5, 0.22, 40), 0xb9ab92, [x, y + 0.11, z]);
      k.c(cyl(0.48, 0.44, 0.16, 40), 0xf3efe6, [x, y + CLEAR - 0.08, z]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 2 * PI;
        k.c(
          box(0.035, CLEAR - 0.3, 0.02),
          0xd9cdb4,
          [x + Math.sin(a) * 0.405, y + CLEAR / 2 + 0.05, z + Math.cos(a) * 0.405],
          [0, a, 0],
        );
      }
    }
    root.add(finish(k, M.tint));
  }
  for (const [x, z] of COLUMNS) hit.round(x, z, 0.5);
  root.add(instances(new THREE.CircleGeometry(0.075, 16).rotateX(PI / 2), M.lamp, spots, { cast: false, receive: false }));
  root.add(
    instances(
      new THREE.RingGeometry(0.075, 0.105, 18).rotateX(PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.5 }),
      spots.map((q) => ({ ...q, y: q.y - 0.002 })),
      { cast: false },
    ),
  );

  vault(root, M);
  chandeliers(root, M);
  const belts = escalators(root, M, hit),
    lift = tower(root, M, hit);
  seats(root, M, hit);
  return {
    lift,
    /** t: seconds; pos: the player, local. */
    update(t) {
      belts(t);
      M.led.map.offset.x = -t * 0.035;
    },
  };
}

/** The glass roof over the middle: white arched ribs, thin bars, glass. */
function vault(root, M) {
  const k = new Kit(),
    y0 = TOP * STOREY + CLEAR,
    W = 8.2,
    RISE = 4.2,
    R = (W * W + RISE * RISE) / (2 * RISE),
    A = Math.asin(W / R),
    x0 = -20.5,
    x1 = 24.5,
    L = x1 - x0,
    cx = (x0 + x1) / 2,
    yc = y0 + RISE - R;
  const arch = (r, tube, n = 40) => new THREE.TorusGeometry(r, tube, 10, n, 2 * A).rotateZ(PI / 2 - A).rotateY(PI / 2);
  for (let i = 0; i <= 15; i++) k.c(arch(R, i % 5 ? 0.06 : 0.13), 0xf4f3ef, [x0 + (i / 15) * L, yc, 0]);
  for (let i = -4; i <= 4; i++) {
    const a = (i / 4) * A * 0.985;
    k.c(box(L, 0.07, 0.07), 0xf4f3ef, [cx, yc + Math.cos(a) * R, Math.sin(a) * R], [a, 0, 0]);
  }
  k.add(
    M.roof,
    new THREE.CylinderGeometry(R + 0.06, R + 0.06, L, 48, 1, true, -A, 2 * A)
      .rotateZ(PI / 2)
      .rotateX(-PI / 2)
      .rotateX(0),
    [cx, yc, 0],
  );
  const end = new THREE.Shape();
  end.moveTo(-W, 0);
  end.lineTo(W, 0);
  end.absarc(0, RISE - R, R, PI / 2 - A, PI / 2 + A, false);
  for (const x of [x0, x1]) {
    k.add(M.roof, new THREE.ShapeGeometry(end, 24).rotateY(PI / 2), [x, y0, 0]);
    for (let i = -3; i <= 3; i++) {
      const z = i * 2.05,
        h = Math.sqrt(R * R - z * z) - R + RISE;
      k.c(box(0.07, h, 0.07), 0xf4f3ef, [x, y0 + h / 2, z]);
    }
  }
  // a cornice with hidden light where the vault meets the ceiling
  for (const s of [-1, 1]) {
    k.c(box(L + 0.4, 0.5, 0.22), 0xf3efe6, [cx, y0 + 0.12, s * (W + 0.05)]);
    k.add(M.cove, box(L, 0.05, 0.05), [cx, y0 + 0.4, s * (W - 0.1)]);
    k.c(box(0.22, 0.5, 2 * W), 0xf3efe6, [s > 0 ? x1 + 0.05 : x0 - 0.05, y0 + 0.12, 0]);
  }
  root.add(finish(k, M.tint));
}

/** White rings with warm bulbs, hanging from the vault on thin cables. */
function chandeliers(root, M) {
  const k = new Kit(),
    bulbs = [];
  for (const [x, y, z, R] of [
    [14, 10.4, 0, 3.4],
    [14, 12.2, 0, 2],
    [-10.5, 13.2, 3.9, 1.7],
    [20, 12.8, 3.6, 1.2],
  ]) {
    k.c(new THREE.TorusGeometry(R, 0.1, 14, 90).rotateX(PI / 2), 0xf7f5ef, [x, y, z], [0, 0, 0], { s: [1, 1.9, 1] });
    k.add(M.cove, new THREE.TorusGeometry(R - 0.085, 0.045, 10, 90).rotateX(PI / 2), [x, y, z]);
    const n = Math.round(R * 11);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI;
      bulbs.push({ x: x + Math.cos(a) * R, y: y - 0.23, z: z + Math.sin(a) * R });
    }
    for (const a of [0.5, 2.6, 4.7])
      k.c(cyl(0.008, 0.008, 18 - y, 6), 0xd9dadb, [x + Math.cos(a) * R, y + (18 - y) / 2, z + Math.sin(a) * R]);
  }
  root.add(finish(k, M.tint), instances(ball(0.05, 12), M.lamp, bulbs, { cast: false, receive: false }));
}

/** Three pairs of escalators one above the other. Returns update(t). */
function escalators(root, M, hit) {
  const run = LANE.x1 - LANE.x0,
    a = Math.atan2(STOREY, run),
    L = Math.hypot(run, STOREY),
    STEP = 0.4,
    n = Math.ceil(run / STEP),
    k = new Kit();
  for (let f = -1; f < TOP; f++) {
    const y = f * STOREY,
      mid = [(LANE.x0 + LANE.x1) / 2, y + STOREY / 2];
    k.c(box(L + 0.3, 0.62, 2.86), 0xd3d6d7, [mid[0] + 0.16, mid[1] - 0.5, 0], [0, 0, a]);
    for (const z of [-1.4, 0, 1.4]) {
      const at = (up) => [mid[0] - Math.sin(a) * up, mid[1] + Math.cos(a) * up, z];
      k.c(box(L + 0.1, 0.34, 0.14), 0x8d9396, at(-0.02), [0, 0, a]);
      k.add(M.glass, box(L, 0.72, 0.02), at(0.5), [0, 0, a]);
      k.c(box(L + 0.5, 0.055, 0.09), 0x131415, at(0.89), [0, 0, a]);
      k.c(box(L, 0.03, 0.05), STEEL, at(0.85), [0, 0, a]);
      for (const [x, yy, s] of [
        [LANE.x0, y, -1],
        [LANE.x1, y + STOREY, 1],
      ]) {
        // the rail turns round at both ends
        k.c(
          new THREE.TorusGeometry(0.4, 0.042, 10, 26, PI),
          0x131415,
          [x + s * 0.28, yy + 0.52, z],
          [0, 0, s > 0 ? -PI / 2 : PI / 2],
        );
        k.add(M.glass, box(0.62, 0.74, 0.02), [x + s * 0.05, yy + 0.5, z]);
        k.c(box(0.85, 0.2, 0.14), 0x8d9396, [x + s * 0.12, yy + 0.1, z]);
      }
      hit((LANE.x0 + LANE.x1) / 2, z, run, 0.08, 0, f, STOREY + 1.75, { clear: true });
    }
    for (const [x, yy] of [
      [LANE.x0 - 0.3, y],
      [LANE.x1 + 0.3, y + STOREY],
    ])
      for (const z of [-0.7, 0.7]) k.c(box(0.72, 0.014, 1.14), 0x9aa0a3, [x, yy + 0.008, z]);
  }
  // the lowest pair closes off the space below it
  hit(LANE.x1 + 0.05, 0, 0.3, 2.9, 0, -1, CLEAR - 0.4);
  root.add(finish(k, M.tint));
  const tread = fuse([
      part(box(STEP - 0.01, 0.2, 1.1), 0x3d4245, { p: [0, -0.1, 0] }),
      part(box(0.03, 0.012, 1.1), 0xe2b53a, { p: [-STEP / 2 + 0.02, 0.002, 0] }),
      ...Array.from({ length: 8 }, (_, i) => part(box(0.018, 0.012, 1.08), 0x8b9194, { p: [-0.14 + i * 0.045, 0.002, 0] })),
    ]),
    steps = new THREE.InstancedMesh(tread, M.gloss, n * 6),
    o = new THREE.Object3D();
  steps.frustumCulled = false;
  steps.receiveShadow = true;
  steps.userData.keep = true;
  root.add(steps);
  return (t) => {
    let i = 0;
    for (let f = -1; f < TOP; f++)
      for (const s of [1, -1])
        for (let j = 0; j < n; j++) {
          const d = (((j * STEP + s * t * BELT) % run) + run) % run;
          o.position.set(LANE.x0 + d, (f + d / run) * STOREY - 0.02, s * 0.7);
          o.updateMatrix();
          steps.setMatrixAt(i++, o.matrix);
        }
    steps.instanceMatrix.needsUpdate = true;
  };
}

/** The free-standing lift: grey stone frame, glass sides, a cabin with blue light. Returns the cabin. */
function tower(root, M, hit) {
  const k = new Kit(),
    { x0, x1, z } = LIFT,
    cx = (x0 + x1) / 2,
    w = x1 - x0,
    y0 = -STOREY,
    y1 = TOP * STOREY + 4.9,
    h = y1 - y0;
  for (const x of [x0 + 0.15, x1 - 0.15])
    for (const s of [-1, 1]) k.c(box(0.3, h, 0.3), 0x6f7274, [x, (y0 + y1) / 2, s * (z - 0.15)]);
  for (const s of [-1, 1]) k.add(M.glass, box(w - 0.6, h, 0.03), [cx, (y0 + y1) / 2, s * (z - 0.1)]);
  k.add(M.glass, box(0.03, h, 2 * z - 0.6), [x1 - 0.1, (y0 + y1) / 2, 0]);
  k.c(box(w + 0.1, 0.4, 2 * z + 0.1), 0x5d6062, [cx, y1 + 0.1, 0]);
  for (let f = -1; f <= TOP; f++) {
    const y = f * STOREY;
    for (const s of [-1, 1]) k.c(box(w, 0.35, 0.32), 0x7d8082, [cx, y - 0.2, s * (z - 0.15)]);
    k.c(box(0.32, 0.35, 2 * z), 0x7d8082, [x1 - 0.15, y - 0.2, 0]);
    // the landing door: steel frame, two leaves, call button, floor number
    k.c(box(0.2, 1.9, 2 * z), 0x6f7274, [x0 + 0.1, y + 3.15, 0]);
    k.c(box(0.24, 2.24, 0.1), STEEL, [x0 + 0.05, y + 1.12, -0.6]);
    k.c(box(0.24, 2.24, 0.1), STEEL, [x0 + 0.05, y + 1.12, 0.6]);
    k.c(box(0.24, 0.1, 1.3), STEEL, [x0 + 0.05, y + 2.25, 0]);
    for (const s of [-1, 1]) {
      k.c(box(0.04, 2.18, 0.54), 0xaeb4b7, [x0 + 0.1, y + 1.1, s * 0.275]);
      k.c(box(0.2, 2.2, 0.35), 0x6f7274, [x0 + 0.1, y + 1.1, s * 0.83]);
    }
    k.c(box(0.03, 0.3, 0.13), DARK, [x0 - 0.02, y + 1.15, 0.8]);
    k.add(M.cove, cyl(0.025, 0.025, 0.02, 16).rotateZ(PI / 2), [x0 - 0.04, y + 1.2, 0.8]);
  }
  root.add(finish(k, M.tint));
  hit(cx, 0, w, 2 * z, 0, -1, h + 2);
  const cabin = new THREE.Group(),
    c = new Kit();
  c.c(box(1.7, 0.12, 1.9), 0x2b2f33, [0, 0.06, 0]);
  c.c(box(1.7, 0.12, 1.9), 0x2b2f33, [0, 2.45, 0]);
  c.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(0x59a8ff).multiplyScalar(1.6) }), box(1.4, 0.04, 1.6), [0, 2.37, 0]);
  for (const x of [-0.8, 0.8]) for (const s of [-0.9, 0.9]) c.c(box(0.06, 2.4, 0.06), STEEL, [x, 1.25, s]);
  c.c(cyl(0.02, 0.02, 1.7, 12).rotateX(PI / 2), STEEL, [0.78, 1, 0]);
  cabin.add(finish(c, M.tint));
  cabin.position.set(cx, 0, 0);
  root.add(cabin);
  return cabin;
}

/** Benches in the halls, tables and chairs on the food floor. */
function seats(root, M, hit) {
  const bench = fuse([
      part(soft(2.6, 0.12, 0.62, 0.04), 0x8a5a3a, { p: [0, 0.43, 0] }),
      part(soft(2.4, 0.3, 0.46, 0.03), 0xd8d2c6, { p: [0, 0.2, 0] }),
    ]),
    top = fuse([
      part(soft(1.5, 0.045, 0.82, 0.015), 0xefebe2, { p: [0, 0.745, 0] }),
      part(soft(1.44, 0.02, 0.78, 0.008), 0xb08a5c, { p: [0, 0.715, 0] }),
      ...[-0.45, 0.45].flatMap((x) => [
        part(cyl(0.035, 0.035, 0.68, 16), 0x35393c, { p: [x, 0.37, 0] }),
        part(soft(0.09, 0.03, 0.62, 0.01), 0x35393c, { p: [x, 0.02, 0] }),
      ]),
    ]),
    chair = fuse([
      part(soft(0.43, 0.045, 0.42, 0.018), 0xffffff, { p: [0, 0.45, 0] }),
      part(soft(0.42, 0.36, 0.035, 0.015), 0xffffff, { p: [0, 0.72, -0.2], r: [-0.14, 0, 0] }),
      ...[-0.17, 0.17].flatMap((x) => [
        part(cyl(0.014, 0.014, 0.46, 10), 0x3a3d40, { p: [x, 0.22, 0.17], r: [-0.06, 0, 0] }),
        part(cyl(0.014, 0.014, 0.66, 10), 0x3a3d40, { p: [x, 0.32, -0.19], r: [0.06, 0, 0] }),
      ]),
    ]),
    r = rng(9),
    y = TOP * STOREY;
  root.add(
    instances(
      bench,
      M.tint,
      BENCHES.map((b) => ({ x: b.x, y: b.f * STOREY, z: b.z })),
    ),
  );
  for (const b of BENCHES) hit(b.x, b.z, 2.6, 0.62, 0, b.f, 0.5);
  root.add(
    instances(
      top,
      M.tint,
      TABLES.map((t) => ({ ...t, y })),
    ),
  );
  const tones = [0xa8201c, 0x1d1f21, 0xf1eee7, 0xa8201c];
  root.add(
    instances(
      chair,
      M.tint,
      TABLES.flatMap((t) =>
        [
          [-0.42, 0.72, PI],
          [0.42, 0.72, PI],
          [-0.42, -0.72, 0],
          [0.42, -0.72, 0],
        ].map(([x, z, yaw]) => ({
          x: t.x + x + (r() - 0.5) * 0.05,
          y,
          z: t.z + z + (r() - 0.5) * 0.06,
          yaw: yaw + (r() - 0.5) * 0.24,
          color: tones[Math.floor(r() * 4)],
        })),
      ),
    ),
  );
  for (const t of TABLES) hit(t.x, t.z, 1.4, 0.7, 0, TOP, 0.76);
}
