import * as THREE from 'three';
import { box, cyl, soft, ball, part, fuse, instances } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { rng, pointInPolygon } from '../core/mathx.js';
import { grow, sides } from '../core/outline.js';
import {
  DECK,
  POOL,
  KIDS,
  BAR,
  LOWER,
  HALL,
  STAIRS,
  PLAY,
  GAZEBOS,
  LOUNGERS,
  BENCHES,
  HEDGES,
  BEDS,
  SIGNPOSTS,
  WAYS,
} from '../data/grounds.js';
import { Flat } from './flatShapes.js';
import { groundMat } from './surfaces.js';
import { surface, tone } from './photos.js';
import { cladding } from './textures.js';
import { hedgeMesh, crown } from './plants.js';
import { benchGeo } from './props.js';
import * as S from './signs.js';

const H = DECK.h,
  STEPS = 5,
  TREAD = 0.36;
const ring = (x, z, r, n = 48) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]);
const std = (o) => new THREE.MeshStandardMaterial(o);

/** Small blue tiles; with `bands` the pool floor in three blues, as in the letting photos. */
const mosaic = (a, b) =>
  S.draw(
    256,
    256,
    (g) => {
      const r = rng(a);
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 16; i++) {
          g.fillStyle = `hsl(${b + (r() - 0.5) * 9} ${46 + r() * 14}% ${43 + r() * 13}%)`;
          g.fillRect(i * 16, j * 16, 16, 16);
          g.strokeStyle = 'rgba(232,244,246,.35)';
          g.strokeRect(i * 16 + 0.5, j * 16 + 0.5, 15, 15);
        }
    },
    { repeat: true },
  );
/** Small waves that repeat, as a normal map. */
function ripples() {
  const n = 256,
    d = new Uint8Array(n * n * 4),
    r = rng(9),
    w = Array.from({ length: 22 }, () => [
      Math.round((r() - 0.5) * 18),
      Math.round((r() - 0.5) * 18),
      r() * 6.28,
      0.4 + r() * 0.6,
    ]);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let gx = 0,
        gy = 0;
      for (const [a, b, p, k] of w) {
        const c = (Math.cos(((a * x + b * y) / n) * Math.PI * 2 + p) * k) / Math.max(3, Math.hypot(a, b));
        gx += a * c;
        gy += b * c;
      }
      const i = (y * n + x) * 4,
        l = Math.hypot(gx * 0.09, gy * 0.09, 1);
      d[i] = 127 + (gx * 0.09 * 127) / l;
      d[i + 1] = 127 + (gy * 0.09 * 127) / l;
      d[i + 2] = 127 + 127 / l;
      d[i + 3] = 255;
    }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** The garden of Brandium Residence. Layout and what is real about it: data/grounds.js. */
export function buildGrounds(world) {
  const root = new THREE.Group(),
    glows = [],
    noPlant = [DECK.pts, ring(BAR.x, BAR.z, BAR.r + 1), ...LOWER.map((q) => grow(q.pts, 1)), grow(HALL.pts, 1.5)],
    k = new Kit(),
    clear = std({ color: 0x9fc4c2, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.34, depthWrite: false }),
    steel = 0x3a3f42,
    stone = std({ map: S.stoneWall(), roughness: 0.95, side: THREE.DoubleSide }),
    tiles = std({ map: mosaic(3, 192), roughness: 0.25, side: THREE.DoubleSide });
  const add = (o) => {
    root.add(o);
    return o;
  };
  /** Upright faces along a closed outline. */
  const wall = (pts, y0, y1, mat, tile = 2) => {
    const p = [],
      uv = [],
      n = [];
    let u = 0;
    for (const { a, b, l, yaw } of sides(pts)) {
      const A = [a[0], y0, a[1]],
        B = [b[0], y0, b[1]],
        C = [b[0], y1, b[1]],
        D = [a[0], y1, a[1]];
      for (const [v, s, t] of [
        [A, u, y0],
        [B, u + l, y0],
        [C, u + l, y1],
        [A, u, y0],
        [C, u + l, y1],
        [D, u, y1],
      ]) {
        p.push(...v);
        uv.push(s / tile, t / tile);
        n.push(Math.sin(yaw), 0, Math.cos(yaw));
      }
      u += l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = add(new THREE.Mesh(g, mat));
    m.castShadow = m.receiveShadow = true;
  };
  const flat = (y, scale, outlines, mat, order = 1) => {
    const f = new Flat(y, scale);
    for (const [pts, holes] of outlines) f.poly(pts, holes);
    return add(f.mesh(mat, order));
  };

  // ---- The deck, its pools and the bar's terrace ----
  const kids = ring(KIDS.x, KIDS.z, KIDS.r),
    terrace = ring(BAR.x, BAR.z, BAR.r, 56),
    edge = 0.55;
  flat(
    H,
    2.5,
    [[DECK.pts, [grow(POOL, edge), grow(kids, edge)]]],
    groundMat(surface('wood'), { seam: 0, sheen: 0.35, color: tone('wood', [0.17, 0.115, 0.082], 0.45) }),
  );
  flat(H - 0.004, 2.5, [[terrace]], groundMat(surface('plaza'), { seam: 0, color: tone('plaza', [0.42, 0.4, 0.36], 0.35) }), 0.5);
  const coping = std({ color: 0xded9cb, roughness: 0.7 });
  flat(
    H + 0.005,
    1,
    [
      [grow(POOL, edge), [POOL]],
      [grow(kids, edge), [kids]],
    ],
    coping,
    2,
  );
  wall(DECK.pts, 0, H, stone, 2.4);
  wall(terrace, 0, H, stone, 2.4);
  wall(grow(terrace, 0.06), H - 0.16, H + 0.06, std({ color: 0xe9e6dd, roughness: 0.6, side: THREE.DoubleSide }));
  for (const q of [POOL, kids]) wall(q, H - 0.5, H, tiles, 1);
  world.addPolygon(DECK.pts, H);
  world.addPolygon(terrace, H);
  for (const q of [POOL, kids]) world.addPolygon(grow(q, 0.15), H + 1.5); // nobody swims yet

  const normalMap = ripples(),
    water = (deep, mid, pale, glow) => {
      // one picture over the whole pool: pale at one end, a dark bay at the other, tile joints, light nets
      const m = std({ roughness: 0.05, metalness: 0, normalMap, normalScale: new THREE.Vector2(0.55, 0.55), emissive: 0xffffff });
      m.userData.own = true;
      m.map = m.emissiveMap = S.draw(1024, 1024, (g) => {
        const r = rng(31);
        g.fillStyle = mid;
        g.fillRect(0, 0, 1024, 1024);
        g.fillStyle = pale;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(560, 0);
        g.quadraticCurveTo(240, 420, 760, 1024);
        g.lineTo(0, 1024);
        g.fill();
        g.fillStyle = deep;
        g.beginPath();
        g.moveTo(820, 120);
        g.quadraticCurveTo(470, 470, 900, 900);
        g.lineTo(1024, 900);
        g.lineTo(1024, 120);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.07)';
        for (let i = 0; i < 1024; i += 9) {
          g.strokeRect(i, -2, 9, 1030);
          g.strokeRect(-2, i, 1030, 9);
        }
        g.strokeStyle = 'rgba(214,250,255,.16)';
        g.lineWidth = 3;
        for (let i = 0; i < 420; i++) {
          const x = r() * 1024,
            y = r() * 1024,
            a = 14 + r() * 26;
          g.beginPath();
          g.ellipse(x, y, a, a * (0.5 + r() * 0.5), r() * 3, 0, 4 + r() * 2);
          g.stroke();
        }
      });
      m.emissiveIntensity = 0;
      glows.push([m, 0, glow]);
      return m;
    };
  /** Pool surface with the picture stretched once over its outline and waves at a fixed size. */
  const surfaceOf = (pts, y, mat) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox,
      uv = g.attributes.uv,
      P = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (P.getX(i) - min.x) / (max.x - min.x), (P.getZ(i) - min.z) / (max.z - min.z));
    const m = add(new THREE.Mesh(g, mat));
    m.position.y = y;
    m.receiveShadow = true;
  };
  normalMap.repeat.set(5, 9);
  const sea = water('#0b3f9a', '#1f7fd0', '#49b4ea', 0.5);
  surfaceOf(POOL, H - 0.13, sea);
  surfaceOf(kids, H - 0.13, sea);

  // ---- Lower pools with water falling from one into the next ----
  const low = water('#237f96', '#3a9fb4', '#67c3cf', 0.45);
  for (const { water: y, pts } of LOWER) {
    wall(grow(pts, 0.28), 0, y + 0.1, tiles, 1.6);
    wall(pts, y - 0.3, y + 0.1, tiles, 1.6);
    flat(y + 0.1, 1, [[grow(pts, 0.28), [pts]]], coping, 2);
    surfaceOf(pts, y, low);
    world.addPolygon(grow(pts, 0.3), 1.8);
  }
  const streaks = S.draw(
      256,
      256,
      (g) => {
        const r = rng(4);
        for (let i = 0; i < 150; i++) {
          const x = r() * 256,
            y = r() * 256,
            l = 40 + r() * 150;
          g.fillStyle = `rgba(240,252,255,${0.06 + r() * 0.3})`;
          for (const o of [0, -256]) g.fillRect(x, y + o, 1 + r() * 3, l);
        }
      },
      { repeat: true },
    ),
    fall = new THREE.MeshStandardMaterial({
      map: streaks,
      transparent: true,
      roughness: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  for (const [x, z, yaw, w, y0, y1] of [
    [-73.25, -12, -Math.PI / 2, 7, 0.5, H],
    [-83.4, -6.55, 0, 5, 0.62, 1.1],
    [-81, 3.0, 0, 7.4, 0.28, 0.74],
    [-73.25, 0, -Math.PI / 2, 5.5, 0.5, H],
  ]) {
    const g = new THREE.PlaneGeometry(w, y1 - y0),
      m = add(new THREE.Mesh(g, fall));
    for (let i = 0; i < 4; i++) g.attributes.uv.setX(i, g.attributes.uv.getX(i) * (w / 2));
    m.position.set(x + Math.sin(yaw) * 0.34, (y0 + y1) / 2, z + Math.cos(yaw) * 0.34);
    m.rotation.y = yaw;
    m.renderOrder = 13;
  }

  // ---- Steps up, and the glass balustrade between them ----
  const ways = STAIRS.map((q) => {
    const e = sides(DECK.pts).reduce((a, b) => (Math.hypot(b.x - q.x, b.z - q.z) < Math.hypot(a.x - q.x, a.z - q.z) ? b : a)),
      n = [Math.sin(e.yaw), Math.cos(e.yaw)],
      t = [Math.cos(e.yaw), -Math.sin(e.yaw)],
      along = (q.x - e.x) * t[0] + (q.z - e.z) * t[1],
      x = e.x + t[0] * along,
      z = e.z + t[1] * along;
    for (let i = 1; i < STEPS; i++) {
      const o = (i - 0.5) * TREAD - 0.1,
        h = H - (i * H) / STEPS;
      k.c(box(q.w, h, TREAD + 0.04), i % 2 ? 0xc9c4b8 : 0xbfbaae, [x + n[0] * o, h / 2, z + n[1] * o], [0, e.yaw, 0]);
      world.addBox(x + n[0] * o, z + n[1] * o, q.w, TREAD + 0.06, e.yaw, h);
    }
    const run = STEPS * TREAD;
    for (const s of [-1, 1]) {
      const px = x + (t[0] * s * q.w) / 2,
        pz = z + (t[1] * s * q.w) / 2;
      for (const [o, h] of [
        [0, H],
        [run - TREAD, 0.1],
      ])
        k.c(cyl(0.03, 0.03, 1, 12), 0xb9bec0, [px + n[0] * o, h + 0.5, pz + n[1] * o]);
      k.c(
        cyl(0.03, 0.03, Math.hypot(run - TREAD, H - 0.1), 12).rotateX(Math.PI / 2),
        0xb9bec0,
        [px + (n[0] * (run - TREAD)) / 2, (H + 0.1) / 2 + 1, pz + (n[1] * (run - TREAD)) / 2],
        [Math.atan2(H - 0.1, run - TREAD), e.yaw, 0],
      );
    }
    noPlant.push(ring(x + n[0] * 2.5, z + n[1] * 2.5, 2.6, 10));
    return { x, z, w: q.w };
  });
  const rail = (pts, skip) => {
    for (const e of sides(pts)) {
      if (skip(e)) continue;
      const x = e.x - Math.sin(e.yaw) * 0.14,
        z = e.z - Math.cos(e.yaw) * 0.14;
      k.add(clear, box(e.l - 0.1, 0.92, 0.02), [x, H + 0.56, z], [0, e.yaw, 0]);
      k.c(box(e.l + 0.02, 0.05, 0.07), 0x8f9698, [x, H + 1.06, z], [0, e.yaw, 0]);
      k.c(box(0.06, 1.05, 0.06), steel, [x + Math.cos(e.yaw) * (e.l / 2), H + 0.52, z - Math.sin(e.yaw) * (e.l / 2)]);
      world.addBox(x, z, e.l + 0.1, 0.16, e.yaw, H + 1.45);
    }
  };
  rail(
    DECK.pts,
    (e) =>
      Math.hypot(e.x - BAR.x, e.z - BAR.z) < BAR.r + 1.9 ||
      ways.some((q) => Math.hypot(q.x - e.x, q.z - e.z) < q.w / 2 + e.l / 2 + 0.05),
  );
  rail(terrace, (e) => e.x > BAR.x + 3.6 && Math.abs(e.z - BAR.z) < 4.9);
  // A floor between terrace and deck, where the circle leaves a gap
  const bridge = [
    [-75.6, -28.2],
    [-71.6, -28.4],
    [-72.6, -19],
    [-75.8, -19.4],
  ];
  flat(H - 0.002, 2.5, [[bridge]], coping, 0.8);
  wall(bridge, 0, H - 0.01, stone, 2.4);
  world.addPolygon(bridge, H);
  for (const [a, b] of [
    [bridge[0], [-72.1, -28.5]],
    [[-73.5, -19.05], bridge[3]],
  ]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
      x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2;
    k.add(clear, box(l, 0.92, 0.02), [x, H + 0.56, z], [0, yaw, 0]);
    k.c(box(l, 0.05, 0.07), 0x8f9698, [x, H + 1.06, z], [0, yaw, 0]);
    world.addBox(x, z, l, 0.16, yaw, H + 1.45);
  }

  const lamp = std({ color: 0xfff1d6, emissive: 0xffcf8a, emissiveIntensity: 0 });
  glows.push([lamp, 0, 3.2]);
  poolBar();
  deckThings();
  hall();
  play();
  garden();

  function poolBar() {
    const b = new Kit(),
      orange = std({ color: 0xc9492a, roughness: 0.9, side: THREE.DoubleSide }),
      warm = std({ color: 0x38474a, roughness: 0.1, metalness: 0.3, emissive: 0xffb870, emissiveIntensity: 0.05 }),
      W = 7.4,
      D = 6.6;
    glows.push([warm, 0.05, 0.6]);
    // Ground floor of glass under two thin roofs, roof terrace with curved steel ribs and orange cloth
    b.c(box(W - 0.8, 2.7, D - 0.8), 0xd9d3c4, [0, 1.35, -0.2]);
    b.add(warm, box(W - 0.7, 2, D - 1.6), [0, 1.45, -0.2]);
    for (let i = 0; i <= 6; i++)
      for (const s of [-1, 1])
        b.c(box(0.08, 2.7, 0.08), 0x3b3530, [-W / 2 + 0.4 + (i * (W - 0.8)) / 6, 1.35, s * (D / 2 - 0.45) - 0.2]);
    b.c(box(W + 1, 0.26, D + 1), 0xb9b3a5, [0, 2.84, 0]);
    b.c(box(W + 0.4, 0.2, D + 0.4), 0x7a5a40, [0, 3.1, 0]);
    b.c(box(2.4, 2.1, 2.4), 0xcfc8b8, [-1.8, 4.2, -1]);
    for (const [x, z, l, yaw] of [
      [0, D / 2, W, 0],
      [0, -D / 2, W, 0],
      [W / 2, 0, D, Math.PI / 2],
      [-W / 2, 0, D, Math.PI / 2],
    ]) {
      b.add(clear, box(l, 0.95, 0.02), [x, 3.7, z], [0, yaw, 0]);
      b.c(box(l, 0.05, 0.06), 0x8f9698, [x, 4.2, z], [0, yaw, 0]);
    }
    for (let i = 0; i < 6; i++)
      b.c(new THREE.TorusGeometry(2.7, 0.07, 8, 40, Math.PI * 0.72), 0x5a3322, [0.9, 3.25, -2.4 + i * 0.96], [0, 0, 0.35]);
    for (let j = 0; j < 7; j++) {
      const a = 0.35 + (j / 6) * Math.PI * 0.72;
      b.c(cyl(0.035, 0.035, 5, 10).rotateX(Math.PI / 2), 0x5a3322, [0.9 + Math.cos(a) * 2.7, 3.25 + Math.sin(a) * 2.7, 0]);
    }
    b.add(
      orange,
      new THREE.CylinderGeometry(2.72, 2.72, 2.9, 24, 1, true, 0.2, 1.1).rotateX(Math.PI / 2),
      [0.9, 3.25, 0.9],
      [0, 0, 1.2],
    );
    // Counter towards the pool, with stools, under an awning
    b.c(box(0.7, 1.08, 4.2), 0x6b4a33, [W / 2 + 0.55, 0.54, 0]);
    b.c(box(0.86, 0.06, 4.4), 0xe5dfd2, [W / 2 + 0.55, 1.1, 0]);
    for (let i = 0; i < 4; i++) {
      b.c(cyl(0.17, 0.17, 0.06, 20), 0xc9492a, [W / 2 + 1.35, 0.76, -1.6 + i * 1.07]);
      b.c(cyl(0.025, 0.025, 0.74, 10), 0x9aa0a2, [W / 2 + 1.35, 0.38, -1.6 + i * 1.07]);
      b.c(cyl(0.16, 0.18, 0.03, 20), 0x9aa0a2, [W / 2 + 1.35, 0.03, -1.6 + i * 1.07]);
    }
    [0xe8b23a, 0xd7492e, 0x58a04a, 0xf1ead8, 0x7fc4d6].forEach((c, i) =>
      b.c(cyl(0.035, 0.045, 0.26, 14), c, [W / 2 + 0.5, 1.26, -1.5 + i * 0.2]),
    );
    b.add(orange, box(1.9, 0.04, 5), [W / 2 + 0.9, 2.5, 0], [0, 0, -0.16]);
    for (const z of [-1.9, 0, 1.9]) b.add(lamp, ball(0.08, 12), [W / 2 + 0.5, 2.3, z]);
    b.add(
      std({ map: S.lettering('HAVUZ BAR', '#ffffff', { w: 700, h: 130, size: 104, bg: '#c9492a' }), roughness: 0.6 }),
      new THREE.PlaneGeometry(2.8, 0.52),
      [W / 2 + 1.87, 2.28, 0],
      [0, Math.PI / 2, 0],
    );
    const g = b.build(),
      at = (x, z) => [
        BAR.x + Math.cos(BAR.yaw) * x + Math.sin(BAR.yaw) * z,
        BAR.z - Math.sin(BAR.yaw) * x + Math.cos(BAR.yaw) * z,
      ];
    g.position.set(BAR.x, H, BAR.z);
    g.rotation.y = BAR.yaw;
    // the bar itself stands back from the terrace's middle, to leave room for guests
    const [ox, oz] = at(-2.1, 0);
    g.position.x = ox;
    g.position.z = oz;
    add(g);
    world.addBox(...at(-2.1, -0.2), W - 0.6, D - 0.6, BAR.yaw, H + 3.2);
    world.addBox(...at(-2.1 + W / 2 + 0.55, 0), 0.8, 4.3, BAR.yaw, H + 1.5);
  }

  function deckThings() {
    // Loungers, parasols, little tables
    const frame = [],
      pad = [],
      shade = [],
      pole = [];
    LOUNGERS.forEach((q, i) => {
      frame.push({ x: q.x, y: H, z: q.z, yaw: q.yaw });
      pad.push({ x: q.x, y: H, z: q.z, yaw: q.yaw, color: 0xf2eee4 });
      world.addBox(q.x, q.z, 0.66, 1.9, q.yaw, H + 0.36);
      if (i % 2) return;
      const s = { x: q.x - Math.cos(q.yaw) * 1.2, y: H, z: q.z + Math.sin(q.yaw) * 1.2 };
      shade.push({ ...s, color: i % 4 ? 0xefe6d2 : 0xc9492a });
      pole.push(s);
      world.addCircle(s.x, s.z, 0.14, H + 2);
    });
    const wood = std({ vertexColors: true, roughness: 0.75 });
    add(
      instances(
        fuse([
          part(box(0.64, 0.05, 1.25), 0x4b3a2e, { p: [0, 0.28, 0.32] }),
          part(box(0.64, 0.05, 0.78), 0x4b3a2e, { p: [0, 0.48, -0.62], r: [0.6, 0, 0] }),
          ...[-0.28, 0.28].flatMap((x) => [0.85, -0.3].map((z) => part(box(0.05, 0.28, 0.05), 0x3a2d24, { p: [x, 0.14, z] }))),
        ]),
        wood,
        frame,
      ),
    );
    add(
      instances(
        fuse([
          part(soft(0.6, 0.08, 1.24, 0.03), 0xffffff, { p: [0, 0.34, 0.32] }),
          part(soft(0.6, 0.08, 0.8, 0.03), 0xffffff, { p: [0, 0.55, -0.6], r: [0.6, 0, 0] }),
        ]),
        std({ vertexColors: true, roughness: 0.95 }),
        pad,
      ),
    );
    add(
      instances(
        fuse([part(new THREE.ConeGeometry(1.35, 0.5, 8, 1, true), 0xffffff, { p: [0, 2.35, 0] })]),
        std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
        shade,
      ),
    );
    add(
      instances(
        fuse([
          part(cyl(0.025, 0.025, 2.5, 12), 0xd9d4c8, { p: [0, 1.25, 0] }),
          part(cyl(0.26, 0.3, 0.1, 20), 0x8f8b82, { p: [0, 0.05, 0] }),
          part(cyl(0.2, 0.2, 0.03, 20), 0xe5dfd2, { p: [0, 0.5, 0] }),
        ]),
        wood,
        pole,
      ),
    );
    // Steel pergolas with slats along the east side
    const list = [];
    for (let i = 0; i < 9; i++) {
      const z = -30 + i * 4;
      if (Math.abs(z + 21) < 2.4) continue;
      const e = sides(DECK.pts)
          .filter((q) => q.x > -56 && q.z < 8)
          .reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a)),
        x = e.x - Math.sin(e.yaw) * 1.35,
        zz = e.z - Math.cos(e.yaw) * 1.35;
      if (pointInPolygon(x - Math.sin(e.yaw) * 1.3, zz - Math.cos(e.yaw) * 1.3, grow(POOL, 0.4))) continue;
      list.push({ x, y: H, z: zz, yaw: e.yaw });
      for (const [a, b] of [
        [-1.5, 0.9],
        [1.5, 0.9],
      ])
        world.addCircle(
          x + Math.cos(e.yaw) * a + Math.sin(e.yaw) * b,
          zz - Math.sin(e.yaw) * a + Math.cos(e.yaw) * b,
          0.08,
          H + 3,
        );
    }
    add(
      instances(
        fuse([
          ...[-1.5, 1.5].flatMap((x) => [
            part(box(0.1, 2.6, 0.1), steel, { p: [x, 1.3, 0.9] }),
            part(box(0.1, 0.14, 2.5), steel, { p: [x, 2.6, 0] }),
          ]),
          ...Array.from({ length: 11 }, (_, i) => part(box(3.3, 0.1, 0.05), 0x8a6242, { p: [0, 2.72, -1.15 + i * 0.23] })),
          part(soft(2.6, 0.1, 0.55, 0.03), 0x9c6b41, { p: [0, 0.42, 0.75] }),
          part(box(2.5, 0.36, 0.45), 0xcfcabe, { p: [0, 0.18, 0.75] }),
        ]),
        wood,
        list,
      ),
    );
    // Brown sun roofs in an arc behind the children's pool, the orange awning beside the bar
    for (let i = 0; i < 4; i++) {
      const a = Math.PI + 0.32 + i * 0.47,
        R = 5.5,
        x = KIDS.x + Math.cos(a) * R,
        z = KIDS.z + Math.sin(a) * R;
      if (!pointInPolygon(x, z, grow(DECK.pts, -0.8))) continue;
      const yaw = Math.atan2(KIDS.x - x, KIDS.z - z),
        p = (u, v) => [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v];
      for (const u of [-1.15, 1.15])
        for (const [v, h] of [
          [-0.9, 2.2],
          [0.9, 2.7],
        ]) {
          const [X, Z] = p(u, v);
          k.c(cyl(0.04, 0.04, h, 12), steel, [X, H + h / 2, Z]);
          world.addCircle(X, Z, 0.07, H + 2.5);
        }
      k.c(box(2.7, 0.05, 2.3), 0x8a5a3c, [x, H + 2.47, z], [-0.26, yaw, 0], {});
      k.c(soft(1.9, 0.38, 0.7, 0.08), 0xefe6d6, [p(0, -0.3)[0], H + 0.2, p(0, -0.3)[1]], [0, yaw, 0]);
    }
    for (const z of [-15.2, -5.8]) {
      const x = -72.1;
      k.c(box(1.9, 0.05, 4.6), 0xc9492a, [x + 0.35, H + 2.55, z], [0, 0, -0.12]);
      for (const s of [-1, 1]) {
        k.c(cyl(0.035, 0.035, 2.5, 12), steel, [x + 1.2, H + 1.25, z + s * 2.1]);
        world.addCircle(x + 1.2, z + s * 2.1, 0.06, H + 2.5);
      }
    }
    // Ladders and a shower by the pool
    for (const [x, z, yaw] of [
      [-66.9, -9, Math.PI / 2],
      [-51.3, -11, -Math.PI / 2],
    ])
      for (const s of [-0.24, 0.24])
        k.c(
          new THREE.TorusGeometry(0.34, 0.022, 10, 24, Math.PI),
          0xd6dadb,
          [x + s * Math.cos(yaw), H + 0.35, z - s * Math.sin(yaw)],
          [0, yaw + Math.PI / 2, 0],
        );
    k.c(cyl(0.05, 0.05, 2.3, 14), 0xd6dadb, [-49.2, H + 1.15, 5.6]);
    k.c(cyl(0.13, 0.13, 0.03, 20), 0xd6dadb, [-49.45, H + 2.25, 5.6]);
    k.c(box(0.3, 0.04, 0.04), 0xd6dadb, [-49.3, H + 2.28, 5.6]);
    world.addCircle(-49.2, 5.6, 0.1, H + 2.5);
  }

  function hall() {
    const b = new Kit(),
      beige = std({ map: cladding(17), color: 0xcfc4b0, roughness: 0.75 }),
      pane = std({ color: 0x2c3d44, roughness: 0.09, metalness: 0.3, emissive: 0xffd9a4, emissiveIntensity: 0.03 });
    glows.push([pane, 0.03, 0.55]);
    for (const e of sides(HALL.pts)) {
      const at = (u, o) => [e.x + Math.cos(e.yaw) * u + Math.sin(e.yaw) * o, e.z - Math.sin(e.yaw) * u + Math.cos(e.yaw) * o],
        put = (mat, geo, u, y, o) => {
          const [x, z] = at(u, o);
          mat.isMaterial ? b.add(mat, geo, [x, y, z], [0, e.yaw, 0]) : b.c(geo, mat, [x, y, z], [0, e.yaw, 0]);
        };
      put(beige, skin(e.l, HALL.h, 0.4, 2.4, 2.8), 0, HALL.h / 2, -0.2);
      const n = Math.floor(e.l / 3.3);
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * 3.3;
        put(pane, box(2.7, 2.5, 0.06), u, 2.35, 0.02);
        put(0x3a4044, box(2.8, 0.08, 0.14), u, 3.64, 0.04);
        put(0x3a4044, box(0.06, 2.5, 0.12), u, 2.35, 0.04);
        put(0x8a8478, box(2.9, 0.14, 0.26), u, 1.04, 0.1);
      }
      put(0x7c2f2a, box(e.l + 0.3, 0.5, 0.5), 0, HALL.h - 0.05, 0);
      for (let i = 0; i < 3; i++) put(lamp, box(0.16, 0.26, 0.1), (i - 1) * e.l * 0.33, 4.3, 0.08);
    }
    b.add(std({ map: S.macOne(), roughness: 0.5 }), new THREE.PlaneGeometry(4, 2), [-38.1 - 0.26, 4.6, -0.6], [0, -1.754, 0]);
    const roof = new Flat(HALL.h + 0.12, 4);
    roof.poly(HALL.pts);
    add(roof.mesh(std({ color: 0x8e4a44, roughness: 0.9 }), 1));
    const q = sides(HALL.pts)[0].yaw + Math.PI;
    for (let i = 0; i < 3; i++) {
      const c = [-30 + 1.1 * i * -1, -5 + i * 5];
      b.c(box(8.4, 0.5, 1.9), 0xd9d6cc, [c[0], HALL.h + 0.3, c[1]], [0, q, 0]);
      for (let j = 0; j < 9; j++)
        b.c(
          box(0.78, 0.06, 1.6),
          0x8fb0b8,
          [c[0] + Math.cos(q) * (j - 4) * 0.92, HALL.h + 0.57, c[1] - Math.sin(q) * (j - 4) * 0.92],
          [0, q, 0],
        );
    }
    for (const [x, z, w, d, h] of [
      [-20, -2, 3, 2, 1.4],
      [-20.5, 3, 2, 3.4, 1.1],
      [-21.5, 9, 3.6, 2, 1.6],
    ])
      b.c(box(w, h, d), 0xb5b7b4, [x, HALL.h + h / 2 + 0.1, z], [0, q, 0]);
    add(b.build());
    world.addPolygon(HALL.pts, HALL.h);
  }

  function play() {
    const { x: X, z: Z, w, d } = PLAY,
      at = (x, z) => [X + x, Z + z],
      rubber = (a, b, c) =>
        S.draw(512, 512, (g) => {
          const r = rng(8);
          g.fillStyle = a;
          g.fillRect(0, 0, 512, 512);
          g.fillStyle = b;
          for (const [x, y, q] of [
            [110, 250, 120],
            [300, 380, 100],
            [420, 130, 90],
          ]) {
            g.beginPath();
            g.arc(x, y, q, 0, 7);
            g.fill();
          }
          g.fillStyle = c;
          g.beginPath();
          g.arc(290, 130, 62, 0, 7);
          g.fill();
          for (let i = 0; i < 9000; i++) {
            g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.1)';
            g.fillRect(r() * 512, r() * 512, 2, 2);
          }
        });
    const floor = add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
        std({ map: rubber('#3f7f86', '#c96a3c', '#e3b94d'), roughness: 0.95 }),
      ),
    );
    floor.position.set(X, 0.07, Z);
    floor.receiveShadow = true;
    for (const [x, z, a, b] of [
      [0, d / 2, w + 0.3, 0.16],
      [0, -d / 2, w + 0.3, 0.16],
      [w / 2, 0, 0.16, d],
      [-w / 2, 0, 0.16, d],
    ])
      k.c(box(a, 0.12, b), 0xb7b2a6, [X + x, 0.06, Z + z]);
    noPlant.push([at(-w / 2 - 1, -d / 2 - 1), at(w / 2 + 1, -d / 2 - 1), at(w / 2 + 1, d / 2 + 1), at(-w / 2 - 1, d / 2 + 1)]);
    const red = 0xc8402f,
      green = 0x3f8f58,
      yellow = 0xe3b23c,
      wood = 0xa9774a;
    // Tower with two roofs, a bridge, a slide and a net
    for (const x of [-6.2, -2.6]) {
      for (const a of [-0.7, 0.7])
        for (const b of [-0.7, 0.7]) {
          k.c(cyl(0.06, 0.06, 2.9, 14), wood, [X + x + a, 1.45, Z + b]);
          world.addCircle(X + x + a, Z + b, 0.08, 3);
        }
      k.c(box(1.6, 0.1, 1.6), wood, [X + x, 1.3, Z]);
      k.c(new THREE.ConeGeometry(1.35, 0.95, 4).rotateY(Math.PI / 4), x < -4 ? green : red, [X + x, 3.3, Z]);
      for (const b of [-0.72, 0.72]) k.c(box(1.4, 0.5, 0.05), x < -4 ? yellow : green, [X + x, 1.65, Z + b]);
      world.addBox(X + x, Z, 1.3, 1.3, 0, 1.35);
    }
    for (let i = 0; i < 8; i++) k.c(box(0.24, 0.05, 1), wood, [X - 5.2 + i * 0.27, 1.28 - Math.sin((i / 7) * Math.PI) * 0.12, Z]);
    for (const b of [-0.5, 0.5]) k.c(cyl(0.02, 0.02, 2.1, 8).rotateZ(Math.PI / 2), 0x2b3134, [X - 4.4, 1.95, Z + b]);
    const slide = (o, h, t) => k.c(box(2.9, h, t), yellow, [X - 0.55, 0.78 + (h > 0.1 ? 0.1 : 0), Z + o], [0, 0, -0.44]);
    slide(0, 0.05, 0.62);
    slide(-0.32, 0.24, 0.05);
    slide(0.32, 0.24, 0.05);
    k.c(box(0.6, 0.05, 0.62), yellow, [X + 1, 0.2, Z]);
    world.addBox(X - 0.5, Z, 2.6, 0.7, 0, 0.9);
    for (let i = 0; i < 5; i++)
      k.c(cyl(0.02, 0.02, 1.4, 8).rotateZ(Math.PI / 2), 0xd9d2bf, [X - 6.2, 0.25 + i * 0.25, Z + 0.78 + (4 - i) * 0.12]);
    // Double swing: a plain seat and the green net nest from the visitor's photo
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        k.c(cyl(0.05, 0.05, 2.7, 14), red, [X + 5 + s * 2, 1.25, Z + t * 0.55], [t * -0.42, 0, 0]);
        world.addCircle(X + 5 + s * 2, Z + t * 0.9, 0.1, 2.4);
      }
    k.c(cyl(0.05, 0.05, 4.1, 14).rotateZ(Math.PI / 2), red, [X + 5, 2.47, Z]);
    for (const x of [4.05, 4.45]) k.c(cyl(0.008, 0.008, 1.95, 6), 0x8d9496, [X + x, 1.5, Z]);
    k.c(soft(0.5, 0.05, 0.22, 0.02), 0x23282b, [X + 4.25, 0.52, Z]);
    k.c(new THREE.TorusGeometry(0.5, 0.06, 12, 36).rotateX(Math.PI / 2), 0x9fd9b8, [X + 5.9, 0.55, Z]);
    for (let i = 0; i < 6; i++) {
      const o = -0.4 + i * 0.16,
        l = Math.sqrt(0.25 - o * o) * 2;
      k.c(box(l, 0.012, 0.012), 0x3a3f42, [X + 5.9, 0.54, Z + o]);
      k.c(box(0.012, 0.012, l), 0x3a3f42, [X + 5.9 + o, 0.54, Z]);
    }
    for (const [a, b] of [
      [-0.45, -0.2],
      [0.45, -0.2],
      [-0.45, 0.2],
      [0.45, 0.2],
    ])
      k.c(cyl(0.008, 0.008, 1.95, 6), 0x8d9496, [X + 5.9 + a * 0.75, 1.5, Z + b * 0.7], [b * 0.35, 0, a * 0.3]);
    world.addBox(X + 5.9, Z, 1.1, 1.1, 0, 0.7);
    // Seesaw and two spring animals
    k.c(box(2.6, 0.07, 0.24), green, [X + 1.6, 0.56, Z - 2.9], [0, 0.2, 0.14]);
    k.c(cyl(0.1, 0.16, 0.5, 14), 0x6d757a, [X + 1.6, 0.3, Z - 2.9]);
    world.addBox(X + 1.6, Z - 2.9, 2.6, 0.3, 0.2, 0.8);
    for (const [x, c] of [
      [-1.6, yellow],
      [-3.4, red],
    ]) {
      k.c(cyl(0.09, 0.09, 0.36, 12), 0x8d9496, [X + x, 0.25, Z + 3]);
      k.c(soft(0.3, 0.34, 0.8, 0.12), c, [X + x, 0.58, Z + 3]);
      k.c(ball(0.2, 18), c, [X + x, 0.9, Z + 3.35]);
      k.c(cyl(0.02, 0.02, 0.5, 8).rotateZ(Math.PI / 2), 0x23282b, [X + x, 0.92, Z + 3.1]);
      world.addCircle(X + x, Z + 3.1, 0.4, 1);
    }
  }

  function garden() {
    const r = rng(53),
      wood = std({ vertexColors: true, roughness: 0.75 });
    add(instances(benchGeo(), wood, BENCHES));
    BENCHES.forEach((b) => world.addBox(b.x, b.z, 1.7, 0.5, b.yaw, 0.48));
    const kinds = new Map();
    for (const [x, z, l, yaw] of HEDGES) {
      if (!kinds.has(l)) kinds.set(l, hedgeMesh(l, 0.95, 0.9, { density: 36, size: 0.28, seed: l }));
      const g = kinds.get(l).clone();
      g.position.set(x, 0, z);
      g.rotation.y = yaw;
      add(g);
      world.addBox(x, z, l, 0.85, yaw, 1.3);
    }
    // Clipped balls beside the steps and doors
    for (const [x, z] of [
      [-62.6, 11],
      [-57.4, 11],
      [-44.6, -24],
      [-76.6, -35.8],
      [-42, 57.4],
      [-35.2, 60.9],
    ]) {
      const c = crown(0.5, x);
      c.position.set(x, 0.85, z);
      add(c);
      k.c(box(0.72, 0.5, 0.72), 0x6c675e, [x, 0.25, z]);
      world.addBox(x, z, 0.75, 0.75, 0, 1.3);
    }
    // Lamps along the paved ways, low enough to walk under trees
    const posts = [];
    for (const [half, pts] of WAYS) {
      let run = 6;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i][0] - pts[i - 1][0],
          dz = pts[i][1] - pts[i - 1][1],
          l = Math.hypot(dx, dz);
        if ((run += l) < 13 || l < 0.1) continue;
        const s = posts.length % 2 ? 1 : -1,
          x = pts[i][0] + (-dz / l) * (half + 0.5) * s,
          z = pts[i][1] + (dx / l) * (half + 0.5) * s;
        if (world.blocked(x, z, 0.5) || WAYS.some(([h, p]) => p.some((q) => Math.hypot(q[0] - x, q[1] - z) < h * 0.9))) continue;
        run = 0;
        posts.push({ x, z });
        world.addCircle(x, z, 0.1, 3.4);
      }
    }
    add(
      instances(
        fuse([
          part(cyl(0.045, 0.06, 3.1, 14), 0x2f3538, { p: [0, 1.55, 0] }),
          part(cyl(0.1, 0.12, 0.2, 14), 0x2f3538, { p: [0, 0.1, 0] }),
          part(cyl(0.24, 0.2, 0.05, 24), 0x2f3538, { p: [0, 3.42, 0] }),
        ]),
        wood,
        posts,
      ),
    );
    add(instances(cyl(0.16, 0.12, 0.3, 24).translate(0, 3.25, 0), lamp, posts, { cast: false }));
    // Beds of flowers
    const leaf = [],
      bloom = [],
      HUES = [0xd8433b, 0xf2c14e, 0xe78bb0, 0xf6f0e2, 0x8a6fd1, 0xf08a3c];
    BEDS.forEach(([x, z, a, b], i) => {
      k.c(cyl(1, 1, 0.14, 36), 0xa9a498, [x, 0.07, z], [0, 0, 0], { s: [a + 0.14, 1, b + 0.14] });
      k.c(cyl(1, 1, 0.06, 36), 0x3b2c20, [x, 0.15, z], [0, 0, 0], { s: [a, 1, b] });
      for (let j = 0, n = Math.round(a * b * 46); j < n; j++) {
        const t = j * 2.39996,
          q = Math.sqrt((j + 0.5) / n) * 0.94,
          h = 0.7 + r() * 0.6,
          p = { x: x + Math.cos(t) * q * a, z: z + Math.sin(t) * q * b, yaw: r() * 6, s: h };
        leaf.push({ ...p, y: 0.16, color: r() < 0.5 ? 0x4f7f3c : 0x3c6b38 });
        if (r() < 0.8) bloom.push({ ...p, y: 0.16, color: HUES[(i + (q > 0.6 ? 2 : 0)) % 6] });
      }
      noPlant.push(ring(x, z, Math.max(a, b) + 1, 12));
    });
    const green = std({ vertexColors: true, roughness: 0.9 });
    add(
      instances(
        fuse(
          [0, 1, 2, 3].map((i) =>
            part(new THREE.ConeGeometry(0.05, 0.26, 5), 0xffffff, {
              p: [Math.sin(i * 1.57) * 0.05, 0.12, Math.cos(i * 1.57) * 0.05],
              r: [Math.cos(i * 1.57) * 0.4, 0, -Math.sin(i * 1.57) * 0.4],
            }),
          ),
        ),
        green,
        leaf,
        { cast: false },
      ),
    );
    add(
      instances(
        fuse([
          ...[0, 1, 2, 3, 4].map((i) =>
            part(ball(0.032, 8), 0xffffff, {
              p: [Math.sin(i * 1.257) * 0.034, 0.29, Math.cos(i * 1.257) * 0.034],
              s: [1, 0.5, 1],
            }),
          ),
          part(ball(0.02, 8), 0xf7e39a, { p: [0, 0.305, 0] }),
        ]),
        std({ vertexColors: true, roughness: 0.8 }),
        bloom,
        { cast: false },
      ),
    );
    // Gazebos
    for (const q of GAZEBOS) {
      const g = new Kit();
      g.c(cyl(2.5, 2.6, 0.12, 6), 0xa9a498, [0, 0.07, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        g.c(box(0.14, 2.5, 0.14), 0x7a5236, [Math.sin(a) * 2.1, 1.3, Math.cos(a) * 2.1], [0, a, 0]);
        if (i === 0) continue;
        const b = a - Math.PI / 6;
        g.c(box(1.9, 0.06, 0.42), 0x9c6b41, [Math.sin(b) * 1.62, 0.5, Math.cos(b) * 1.62], [0, b, 0]);
        g.c(box(2.1, 0.5, 0.05), 0x8a5a3a, [Math.sin(b) * 1.84, 0.85, Math.cos(b) * 1.84], [0, b, 0]);
      }
      g.c(new THREE.ConeGeometry(2.9, 1.2, 6).rotateY(Math.PI / 6), 0x6e3d2c, [0, 3.1, 0]);
      g.c(ball(0.12, 14), 0x6e3d2c, [0, 3.72, 0]);
      g.c(cyl(0.5, 0.5, 0.06, 28), 0x9c6b41, [0, 0.78, 0]);
      g.c(cyl(0.06, 0.09, 0.7, 14), 0x4b3a2e, [0, 0.43, 0]);
      const m = add(g.build());
      m.position.set(q.x, 0, q.z);
      m.rotation.y = q.yaw;
      world.addCircle(q.x, q.z, 0.5, 1);
      for (let i = 1; i < 6; i++) {
        const b = (i / 6) * Math.PI * 2 + q.yaw;
        world.addBox(q.x + Math.sin(b) * 1.75, q.z + Math.cos(b) * 1.75, 2.1, 0.55, b, 1.3);
      }
      noPlant.push(ring(q.x, q.z, 3.4, 12));
    }
    // Finger posts
    for (const q of SIGNPOSTS) {
      k.c(cyl(0.05, 0.05, 2.5, 14), 0x2f3538, [q.x, 1.25, q.z]);
      k.c(ball(0.07, 14), 0x2f3538, [q.x, 2.54, q.z]);
      world.addCircle(q.x, q.z, 0.08, 2.6);
      q.arms.forEach(([t, x, z], i) => {
        const a = Math.atan2(x - q.x, z - q.z),
          y = 2.3 - i * 0.3,
          sign = std({
            map: S.lettering(t, '#ffffff', { w: 520, h: 130, size: 92, bg: '#23564c', font: S.SANS, spacing: '0px' }),
            roughness: 0.5,
          });
        k.c(box(0.03, 0.25, 1), 0x23564c, [q.x + Math.sin(a) * 0.55, y, q.z + Math.cos(a) * 0.55], [0, a, 0]);
        for (const s of [-1, 1])
          k.add(
            sign,
            new THREE.PlaneGeometry(0.94, 0.22),
            [q.x + Math.sin(a) * 0.55 + Math.cos(a) * 0.018 * s, y, q.z + Math.cos(a) * 0.55 - Math.sin(a) * 0.018 * s],
            [0, a + (s * Math.PI) / 2, 0],
          );
      });
    }
    // Bins, and a rack with bicycles by the door of R1
    for (const [x, z] of [
      [-52, 17.8],
      [-100, -8.8],
      [-27.4, -57.9],
      [20.8, -30.2],
      [-36.4, 61.6],
    ]) {
      k.c(cyl(0.22, 0.19, 0.75, 20), 0x3f5a46, [x, 0.42, z]);
      k.c(cyl(0.24, 0.24, 0.06, 20), 0x2c3b31, [x, 0.82, z]);
      world.addCircle(x, z, 0.24, 1);
    }
    [0xb3262a, 0x1f5f6b, 0xe0a63a, 0x2c2f33].forEach((c, i) => {
      const x = -31.6 + i * 0.75,
        z = 56.6 + i * 0.32;
      k.c(new THREE.TorusGeometry(0.34, 0.03, 8, 30).rotateY(Math.PI / 2), 0x8d9496, [x + 0.3, 0.3, z]);
      for (const o of [-0.5, 0.5])
        k.c(new THREE.TorusGeometry(0.32, 0.022, 10, 36).rotateY(Math.PI / 2), 0x17191b, [x, 0.36, z + o]);
      for (const [a, b, d, e] of [
        [0.36, -0.5, 0.78, -0.18],
        [0.78, -0.18, 0.8, 0.36],
        [0.78, -0.18, 0.34, 0],
        [0.34, 0, 0.8, 0.36],
        [0.8, 0.36, 0.36, 0.5],
        [0.34, 0, 0.36, -0.5],
      ]) {
        const l = Math.hypot(d - a, e - b);
        k.c(
          cyl(0.016, 0.016, l, 8).rotateX(Math.PI / 2),
          c,
          [x, (a + d) / 2, z + (b + e) / 2],
          [-Math.atan2(d - a, e - b), 0, 0],
        );
      }
      k.c(soft(0.14, 0.05, 0.24, 0.02), 0x17191b, [x, 0.9, z - 0.22]);
      k.c(cyl(0.014, 0.014, 0.5, 8).rotateZ(Math.PI / 2), 0x17191b, [x, 1, z + 0.38]);
    });
    world.addBox(-30.5, 57.1, 3, 1.5, -0.4, 1);
  }

  add(k.build());
  return {
    root,
    glows,
    noPlant,
    /** Waves and falling water. */
    update(t) {
      normalMap.offset.set(t * 0.045, t * 0.03);
      streaks.offset.y = (t * 1.3) % 1;
    },
  };
}
