import * as THREE from 'three';
import { box, soft, cyl, ball } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { rng } from '../core/mathx.js';
import { toWorld, LOCAL, FOOTPRINT, YAW, CEILING, OPENING, TABLES, DEPTH } from './cafeMap.js';
import { buildTerrace } from './terrace.js';
import { buildWorkInn } from './workinn.js';
import * as S from './signs.js';
import * as Art from './cafeSigns.js';
import { hedgeMesh } from './plants.js';

/**
 * Kaffee Schütz, Brandium AVM. Modelled from public photos:
 *   outside: visitor photo Feb 2026, night photo Apr 2025, Street View Feb 2026
 *   inside:  visitor photos Jan 2026 (lounge, AUSGABE pillar) and Oct 2026 (counter); undated ones for the bar
 *            along the glass, the blue wall with the neon script, and the hose cabinet
 * The outline comes from the gap between two mapped buildings; room depth and the
 * places of single tables are ESTIMATES.
 * Layout (outline, seats, till) is in cafeMap.js; the smoking terrace you enter through in terrace.js;
 * the work area behind in workinn.js.
 */
const OAK = 0xc79f6b,
  CHAR = 0x4a4e55,
  BLACK = 0x17181a,
  GREEN = 0x2c4038,
  BROWN = 0x4a2a22;

export function buildSchutz(world) {
  const root = new THREE.Group();
  root.position.set(toWorld(0, 0)[0], 0, toWorld(0, 0)[1]);
  root.rotation.y = YAW;
  const k = new Kit(),
    r = rng(77),
    lit = [];
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, ...o });
  // Things that shine on their own: screens, signs, lamps. `glowing` get brighter at night.
  const shine = (map, day = 0.35, o = {}) => {
    const m = new THREE.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: day,
      roughness: 0.5,
      ...o,
    });
    lit.push([m, day, 1.5]);
    return m;
  };
  const M = {
    slat: std(Art.slats()),
    pale: std(Art.slats(5, [206, 190, 164])),
    floor: std(Art.planks(), { roughness: 0.42 }),
    cement: std(Art.cement(), { roughness: 0.5 }),
    tile: std(Art.greenTile(), { roughness: 0.18, metalness: 0.15 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xc6c8ca, roughness: 0.95, emissive: 0xb9b2a6, emissiveIntensity: 0.3 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x4a5464, roughness: 0.9, emissive: 0x3a4352, emissiveIntensity: 0.35 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x8fa3a8,
      roughness: 0.04,
      metalness: 0.5,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    warm: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd493, emissiveIntensity: 1.8 }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xc9952f,
      roughness: 0.35,
      metalness: 0.6,
      emissive: 0xd99a2c,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    }),
    case: new THREE.MeshStandardMaterial({
      color: 0xdfeef0,
      roughness: 0.05,
      metalness: 0.3,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
    emblem: shine(S.emblem(), 0.12),
    white: shine(S.emblem(null, '#fff', false), 0.5, { transparent: true }),
    name: shine(S.lettering('KAFFEE SCHÜTZ', '#fff'), 0.4, { transparent: true }),
    nameShade: std(S.lettering('KAFFEE SCHÜTZ', '#5a2f22'), { transparent: true }),
    film: std(S.lettering('KAFFEE SCHÜTZ', 'rgba(255,255,255,.75)'), { transparent: true, side: THREE.DoubleSide }),
    autumn: std(Art.autumn(), { transparent: true, side: THREE.DoubleSide }),
    espresso: std(S.lettering('ESPRESSO', 'rgba(255,255,255,.85)'), { transparent: true, side: THREE.DoubleSide }),
    genuss: shine(Art.genuss(), 0.8, { transparent: true }),
    back: std(S.lettering('KAFFEE SCHÜTZ', '#9fa4a8'), { transparent: true, side: THREE.DoubleSide }),
    ausgabe: shine(S.lettering('AUSGABE', '#1f5f8c', { bg: '#eef4f7', w: 512, h: 220, size: 170 }), 0.35),
    kasse: shine(S.lettering('KASSE', '#ffffff', { bg: '#49a3c4', w: 384, h: 200, size: 150 }), 0.7),
    script: std(
      S.lettering('Lieblings Kaffee', '#17130f', { font: '"Snell Roundhand","Savoye LET",cursive', size: 130, spacing: '0px' }),
      { transparent: true },
    ),
    map: std(Art.woodMap(), { transparent: true }),
    town: std(Art.townPainting()),
    board: std(Art.kebabBoard()),
    ad: shine(Art.phoneAd(), 0.6),
    box: shine(S.emblem('#101113', '#fff', false), 0.8),
  };
  const plane = (mat, w, h, x, y, z, ry = 0, rx = 0) => k.add(mat, new THREE.PlaneGeometry(w, h), [x, y, z], [rx, ry, 0]);
  const solid = (x, z, w, d, h, a = 0) => {
    const [wx, wz] = toWorld(x, z);
    world.addBox(wx, wz, w, d, YAW + a, h);
  };
  const shape = new THREE.Shape(LOCAL.map(([x, z]) => new THREE.Vector2(x, -z))),
    flat = (y, t, grow = 0) => {
      const g = new THREE.ExtrudeGeometry(
        grow
          ? new THREE.Shape(LOCAL.map(([x, z]) => new THREE.Vector2(x + (x < -13 ? -grow : 0), -z - (z > -9 ? grow : 0))))
          : shape,
        { depth: t, bevelEnabled: false },
      );
      return g.rotateX(-Math.PI / 2).translate(0, y, 0);
    };

  // ---- Shell: floor, ceiling, roof ----
  const floor = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
    fu = floor.attributes.uv;
  for (let i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) / 2.4, fu.getY(i) / 2.4);
  k.add(M.floor, floor, [0, 0.085, 0]);
  world.addPolygon(FOOTPRINT, 0.085);
  k.add(M.ceiling, flat(CEILING, 0.12));
  k.c(flat(4.42, 0.12, 0.3), 0x6f7073);
  for (const [x, z, w, d] of [
    [-16.5, -5, 9.6, 3.2],
    [-3.2, -5.5, 4.6, 5.6],
    [-24, -9.4, 4.6, 3.4],
  ])
    plane(M.cement, w, d, x, 0.095, z, 0, -Math.PI / 2);
  // cement tiles need a metre scale, not one stretched tile
  {
    const g = M.cement.map;
    g.repeat.set(1, 1);
    const list = k.maps.get(M.cement);
    [
      [9.6, 3.2],
      [4.6, 5.6],
      [4.6, 3.4],
    ].forEach(([w, d], i) => {
      const uv = list[i].attributes.uv;
      for (let q = 0; q < uv.count; q++) uv.setXY(q, (uv.getX(q) * w) / 0.9, (uv.getY(q) * d) / 0.9);
    });
  }

  const hedges = [];
  // ---- Shopfront ----
  // [x0,z0,x1,z1,kind]; seen from outside each run goes right to left.
  const front = (x0, z0, x1, z1, { open = 0, film = null, planter = true, mull = 2 } = {}) => {
    const l = Math.hypot(x1 - x0, z1 - z0),
      ux = (x0 - x1) / l,
      uz = (z0 - z1) / l,
      a = Math.atan2(-uz, ux),
      mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2,
      nx = Math.sin(a),
      nz = Math.cos(a),
      P = (s, y, o) => [mx + ux * s + nx * o, y, mz + uz * s + nz * o];
    k.c(box(l + 0.1, 1.32, 0.5), CHAR, P(0, 3.76, 0.12), [0, a, 0]);
    k.c(box(l + 0.16, 0.08, 0.62), 0x25272b, P(0, 4.45, 0.14), [0, a, 0]);
    for (const s of [-l / 2, l / 2]) k.c(box(0.34, 3.2, 0.34), CHAR, P(s, 1.6, 0), [0, a, 0]);
    if (open) return { P, a, l };
    k.c(box(l, 0.5, 0.2), CHAR, P(0, 0.25, 0), [0, a, 0]);
    k.c(box(l, 0.07, 0.12), BLACK, P(0, 2.35, 0), [0, a, 0]);
    k.add(M.glass, box(l, 2.62, 0.03), P(0, 1.8, 0), [0, a, 0]);
    for (let i = 1; i < mull; i++) k.c(box(0.07, 2.6, 0.12), BLACK, P(-l / 2 + (i * l) / mull, 1.8, 0), [0, a, 0]);
    solid(mx, mz, l, 0.24, 4.4, a);
    if (planter) {
      // dark green board planters with box hedge
      const n = Math.max(1, Math.round(l / 1.9)),
        w = l / n;
      for (let i = 0; i < n; i++) {
        const s = -l / 2 + w * (i + 0.5);
        for (let j = 0; j < 5; j++)
          k.c(box(w - 0.05, 0.17, 0.55), j % 2 ? GREEN : 0x2f463d, P(s, 0.1 + j * 0.185, 0.72), [0, a, 0]);
        k.c(box(w - 0.1, 0.05, 0.6), 0x22332c, P(s, 0.98, 0.72), [0, a, 0]);
        {
          const q = hedgeMesh(w - 0.1, 0.34, 0.46, { density: 120, size: 0.17, seed: i + Math.round(mx * 9) }),
            p = P(s, 0.96, 0.72);
          q.position.set(...p);
          q.rotation.y = a;
          hedges.push(q);
        }
      }
      const c = P(0, 0, 0.72);
      solid(c[0], c[2], l, 0.6, 1.1, a);
    }
    for (const s of [-l / 2, l / 2]) {
      k.add(M.warm, box(0.2, 0.26, 0.16), P(s, 2.62, 0.28), [0, a, 0]);
      k.c(box(0.1, 0.1, 0.2), BLACK, P(s, 2.62, 0.16), [0, a, 0]);
    }
    if (film) {
      const [mat, w, h, y] = film;
      k.add(mat, new THREE.PlaneGeometry(w, h), P(0, y, 0.05), [0, a, 0]);
    }
    return { P, a, l };
  };
  const F = DEPTH;
  front(0, F, -3.4, F, { film: [M.film, 2.6, 0.4, 1.7] });
  front(-3.4, F, -6.8, F);
  const door = front(-6.8, F, -10.4, F, { open: 1 });
  front(-10.4, F, -15, F, { film: [M.espresso, 2.6, 0.4, 2.62] });
  front(-15, F, -19.6, F, { film: [M.film, 3, 0.45, 1.75] });
  const chamfer = front(-19.6, F, -21.2, F - 1, { mull: 1 });
  const flank = front(-21.2, F - 1, -20.8, 2.4);
  front(-20.8, 2.4, -20.4, -0.6);
  const left = [
    [-20.4, -0.6, -22.77, -3.27],
    [-22.77, -3.27, -25.13, -5.93],
    [-25.13, -5.93, -27.5, -8.6],
  ].map((q) => front(...q));
  const side = left[1];
  // Doors: one fixed leaf each side, two leaves standing open, ramp and drain.
  for (const s of [-1.55, 1.55]) {
    k.c(box(0.07, 3.0, 0.1), BLACK, door.P(s, 1.5, 0));
    const c = door.P(s, 0, 0);
    solid(c[0], c[2], 0.3, 0.24, 4.4);
    k.add(M.glass, box(0.05, 2.5, 1.1), door.P(s * 0.96, 1.3, 0.58));
    for (const q of [0.03, 1.13]) k.c(box(0.07, 2.6, 0.07), BLACK, door.P(s * 0.96, 1.3, q));
    k.c(box(0.07, 0.1, 1.1), BLACK, door.P(s * 0.96, 0.1, 0.58));
    k.c(box(0.07, 0.08, 1.1), BLACK, door.P(s * 0.96, 2.58, 0.58));
  }
  k.c(box(3.5, 0.1, 0.12), BLACK, door.P(0, 2.66, 0));
  k.add(M.glass, box(3.2, 0.42, 0.03), door.P(0, 2.9, 0));
  k.c(box(2.9, 0.05, 1.3), 0x77787a, door.P(0, 0.03, 0.9), [0.05, 0, 0]);
  k.c(box(20, 0.02, 0.2), 0x3a3b3c, [-9.8, 0.075, F + 1.18]);
  // Signs: emblem + name over the door, big name on the left face, hanging emblem on the corner.
  const sign = (P, a, s, y, w, h) => {
    k.add(M.nameShade, new THREE.PlaneGeometry(w, h), P(s + 0.05, y - 0.05, 0.39), [0, a, 0]);
    k.add(M.name, new THREE.PlaneGeometry(w, h), P(s, y, 0.45), [0, a, 0]);
  };
  sign(door.P, 0, 0.7, 3.78, 6.6, 1.03);
  k.c(box(0.78, 1.02, 0.1), BROWN, door.P(-3.35, 3.78, 0.4));
  k.add(M.emblem, new THREE.PlaneGeometry(0.76, 0.98), door.P(-3.35, 3.78, 0.46));
  {
    const s = -flank.l / 2; // middle of the terrace's two side windows
    sign(flank.P, flank.a, s + 0.4, 3.78, 4.7, 0.74);
    k.c(box(0.62, 0.8, 0.1), BROWN, flank.P(s - 2.35, 3.78, 0.4), [0, flank.a, 0]);
    k.add(M.emblem, new THREE.PlaneGeometry(0.6, 0.77), flank.P(s - 2.35, 3.78, 0.46), [0, flank.a, 0]);
  }
  {
    const c = chamfer.P(0, 2.62, 0.75);
    k.c(box(0.1, 0.94, 0.74), BROWN, c, [0, chamfer.a, 0]);
    for (const q of [-1, 1])
      k.add(M.emblem, new THREE.PlaneGeometry(0.7, 0.9), chamfer.P(q * 0.06, 2.62, 0.75), [0, chamfer.a + (q * Math.PI) / 2, 0]);
    k.add(M.autumn, new THREE.PlaneGeometry(6.9, 2.3), side.P(0, 1.95, 0.08), [0, side.a, 0]);
  }
  // A-frame menu stand and a potted plant beside the door.
  k.c(box(0.8, 1.75, 0.06), BLACK, [-6.1, 0.95, F + 1.3], [-0.08, 0.2, 0]);
  k.add(M.board, new THREE.PlaneGeometry(0.7, 1.5), [-6.09, 1.0, F + 1.345], [-0.08, 0.2, 0]);
  solid(-6.1, F + 1.3, 0.8, 0.26, 1.7, 0.2);

  // ---- Inside: walls ----
  k.add(M.wall, box(-OPENING.slats, CEILING, 0.12), [OPENING.slats / 2, CEILING / 2, -13.04]);
  k.add(M.wall, box(OPENING.x0 + 27.5, CEILING, 0.12), [(OPENING.x0 - 27.5) / 2, CEILING / 2, -13.04]);
  k.add(M.wall, box(0.12, CEILING, 13.1), [-0.08, CEILING / 2, -6.55]);
  k.add(M.wall, box(0.12, CEILING, 4.5), [-27.42, CEILING / 2, -10.85]);
  k.c(box(0.1, 4.4, 4.6), CHAR, [-27.55, 2.2, -10.85]);
  solid(OPENING.x1 / 2, -13.1, -OPENING.x1, 0.3, 4.4);
  solid((OPENING.x0 - 27.5) / 2, -13.1, OPENING.x0 + 27.5, 0.3, 4.4);
  solid(0, -6.55, 0.3, 13.1, 4.4);
  solid(-27.5, -10.85, 0.3, 4.5, 4.4);
  // Right-hand wall: neon script, five framed city pictures, black leather sofa
  plane(M.genuss, 3.3, 0.64, -0.16, 2.62, -5, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const z = -6.5 + i * 0.75;
    k.c(box(0.04, 0.72, 0.56), 0x1c1d1f, [-0.17, 1.82, z]);
    plane(std(Art.city(60 + i)), 0.46, 0.63, -0.195, 1.82, z, -Math.PI / 2);
  }
  {
    const z = -5.1,
      w = 2.1;
    k.c(soft(0.78, 0.18, w, 0.05), 0x1b1c1f, [-0.6, 0.36, z]);
    for (const s of [-0.5, 0.5]) k.c(soft(0.66, 0.14, w / 2 - 0.1, 0.05), 0x232427, [-0.62, 0.5, z + s * (w / 2 - 0.05)]);
    k.c(soft(0.16, 0.44, w, 0.05), 0x1f2023, [-0.26, 0.72, z]);
    for (const s of [-1, 1]) k.c(soft(0.78, 0.34, 0.14, 0.05), 0x1b1c1f, [-0.6, 0.56, z + (s * w) / 2]);
    for (const [x, s] of [
      [-0.3, -1],
      [-0.3, 1],
      [-0.92, -1],
      [-0.92, 1],
    ])
      k.c(cyl(0.02, 0.015, 0.2, 12), OAK, [x, 0.18, z + s * (w / 2 - 0.1)]);
    solid(-0.6, z, 0.8, w + 0.16, 0.7);
  }
  k.add(M.slat, skin(0.1, CEILING, 3.4, 1.6), [-0.2, CEILING / 2, -11.2]);
  for (let i = 0; i < 5; i++) {
    const x = -0.3,
      z = -10.1 - (i % 3) * 0.95,
      y = i < 3 ? 2.35 : 1.35;
    k.c(box(0.05, 0.72, 0.54), 0xf1ede2, [x, y, z]);
    plane(std(Art.print(40 + i)), 0.46, 0.64, x - 0.03, y, z, -Math.PI / 2);
  }
  // Lounge wall: painting between two globe lamps.
  k.c(box(0.08, 1.35, 1.95), 0x7a5a34, [-27.3, 2.0, -10.85]);
  plane(M.town, 1.78, 1.18, -27.25, 2.0, -10.85, Math.PI / 2);
  const globe = (x, y, z) => {
    k.add(M.warm, ball(0.13, 30), [x, y, z]);
  };
  for (const z of [-9.4, -12.3]) {
    globe(-27.12, 2.15, z);
    k.c(cyl(0.02, 0.02, 0.24, 12), BLACK, [-27.24, 2.15, z], [0, 0, Math.PI / 2]);
  }
  // Roller blinds over the left-hand windows, slatted end wall.
  for (const q of left) k.c(box(q.l - 0.3, 0.85, 0.05), 0x3b3c3d, q.P(0, 2.95, -0.22), [0, q.a, 0]);

  // ---- Ceiling: dropped slatted panel, cove, spots, globe chandelier ----
  for (let i = 0; i < 17; i++) k.c(box(9.6, 0.05, 0.12), 0x4b4f54, [-9.8, 3.5, -5.6 + i * 0.16]);
  k.c(box(1.1, 0.04, 0.9), 0xe7e8e6, [-10.6, 3.47, -4.3]); // air conditioner
  for (let i = 0; i < 4; i++) k.c(box(0.8, 0.02, 0.03), 0x9a9d9e, [-10.6, 3.445, -4.55 + i * 0.16]);
  k.c(box(12.4, 0.26, 0.5), 0x8a8d92, [-14.6, 3.42, -7.35]);
  k.add(M.warm, box(12.2, 0.03, 0.06), [-14.6, 3.3, -7.05]);
  for (let i = 0; i < 22; i++)
    k.add(M.warm, cyl(0.06, 0.06, 0.03, 20), [-25 + (i % 11) * 2.35, 3.53, i < 11 ? (i < 2 ? -8.6 + i * 3 : -1.4) : -11.4]);
  for (let i = 0; i < 9; i++) k.c(cyl(0.05, 0.05, 0.22, 16), BLACK, [-19.5 + i * 1.4, 3.35, -10.9], [0.5, 0, 0]);
  {
    const [x, z] = [-17.8, -4.1];
    k.c(cyl(0.015, 0.015, 0.7, 12), BLACK, [x, 3.2, z]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283,
        q = 0.62;
      k.c(cyl(0.012, 0.012, q, 5), BLACK, [x + (Math.cos(a) * q) / 2, 2.86, z + (Math.sin(a) * q) / 2], [0, -a, Math.PI / 2]);
      k.add(M.warm, ball(0.085, 28), [x + Math.cos(a) * q, 2.82, z + Math.sin(a) * q]);
    }
  }
  // Above the bar: rails with black spots that light the blue band.
  for (const [x, w, n] of [
    [-14.6, 6, 6],
    [-3, 3.4, 4],
  ]) {
    k.c(box(w, 0.03, 0.04), BLACK, [x, 3.5, -1.1]);
    for (let i = 0; i < n; i++) {
      const u = x - w / 2 + ((i + 0.5) * w) / n;
      k.c(cyl(0.05, 0.05, 0.2, 18), BLACK, [u, 3.36, -1.06], [-0.5, 0, 0]);
      k.add(M.warm, cyl(0.04, 0.04, 0.01, 18), [u, 3.268, -1.01], [-0.5, 0, 0]);
    }
  }

  // ---- Counter ----
  const X0 = -20.6,
    X1 = -9,
    CZ = -9,
    L = X1 - X0,
    mid = (X0 + X1) / 2;
  k.add(M.slat, skin(L, 1.02, 0.86, 1.04), [mid, 0.6, CZ]);
  k.c(box(L + 0.1, 0.12, 0.95), BLACK, [mid, 0.12, CZ]);
  k.c(box(L + 0.12, 0.07, 1.0), 0x574536, [mid, 1.14, CZ], [0, 0, 0], { bottom: 0.7 });
  k.c(box(0.06, 1.05, 0.9), OAK, [X1 + 0.03, 0.6, CZ]);
  solid(mid, CZ, L, 1.0, 1.18);
  plane(M.script, 3.6, 0.56, -18.4, 0.72, CZ + 0.445);
  k.c(box(0.36, 0.78, 0.08), BLACK, [-15.4, 0.62, CZ + 0.46]);
  plane(M.box, 0.32, 0.72, -15.4, 0.62, CZ + 0.505);
  for (const x of [-9.7, -11.1, -12.4]) {
    k.c(box(0.42, 0.46, 0.04), 0x111213, [x, 0.42, CZ + 0.44]);
    for (let i = 0; i < 6; i++) k.c(box(0.38, 0.02, 0.05), 0x2c2d2f, [x, 0.26 + i * 0.065, CZ + 0.45]);
  }
  for (const [x, w] of [
    [-10, 1.1],
    [-11.6, 0.7],
    [-12.8, 0.8],
  ]) {
    k.c(box(w, 0.04, 0.34), OAK, [x, 0.86, CZ + 0.6]);
    k.c(box(w, 0.1, 0.03), OAK, [x, 0.9, CZ + 0.76]);
    for (let i = 0; i < w * 9; i++)
      x === -10
        ? k.c(cyl(0.03, 0.03, 0.19, 14), 0xbcd6e0, [x - w / 2 + 0.07 + i * 0.105, 0.98, CZ + 0.62])
        : k.c(box(0.08, 0.1, 0.02), 0xf2efe6, [x - w / 2 + 0.07 + i * 0.105, 0.94, CZ + 0.62], [-0.4, 0, 0]);
  }
  // Pastry and drinks cabinet at the right-hand end.
  const CX = -10.75,
    CW = 3.4;
  k.add(M.case, box(CW, 0.9, 0.86), [CX, 1.64, CZ]);
  solid(CX, CZ, CW, 0.9, 2.14); // stands on the counter: keeps the camera out of the cakes
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [0, 1],
  ])
    k.c(box(0.05, 0.94, 0.05), BLACK, [CX + (x * CW) / 2, 1.64, CZ + z * 0.43]);
  for (const z of [-0.43, 0.43]) for (const y of [1.2, 2.1]) k.c(box(CW, 0.05, 0.05), BLACK, [CX, y, CZ + z]);
  k.c(box(CW + 0.04, 0.03, 0.9), BLACK, [CX, 2.12, CZ]);
  k.add(M.warm, box(CW - 0.2, 0.02, 0.05), [CX, 2.07, CZ + 0.3]);
  for (let s = 0; s < 3; s++) {
    const y = 1.22 + s * 0.29;
    if (s) k.c(box(CW - 0.08, 0.015, 0.74), 0xcfd8da, [CX, y - 0.03, CZ]);
    for (let i = 0; i < 18; i++) {
      const x = CX - CW / 2 + 0.16 + i * 0.182,
        right = i > 8;
      if (right)
        k.c(cyl(0.032, 0.032, 0.17, 16), [0x2a4fa8, 0xc8c9cc, 0xd63a30, 0x2f7d4a, 0xe8f0f2][(i + s) % 5], [
          x,
          y + 0.08,
          CZ + 0.24,
        ]);
      else {
        k.c(cyl(0.085, 0.085, 0.012, 24), 0xf4f3ee, [x, y, CZ + 0.2]);
        k.c(
          s === 1 ? box(0.1, 0.07, 0.07) : cyl(0.06, 0.07, 0.06, 18),
          [0xc88a4a, 0x5c3524, 0xf0d9a0, 0xb8683a][(i * 3 + s) % 4],
          [x, y + 0.045, CZ + 0.2],
          [0, i, 0],
        );
      }
    }
  }
  // Till, espresso machine, grinders, card tray.
  k.c(box(0.36, 0.28, 0.04), BLACK, [-14.2, 1.42, CZ - 0.05], [-0.25, Math.PI, 0]);
  k.c(box(0.1, 0.14, 0.1), BLACK, [-14.2, 1.23, CZ - 0.08]);
  k.c(box(0.12, 0.05, 0.18), 0x2c2d2f, [-13.7, 1.2, CZ + 0.2]);
  k.c(soft(1.05, 0.46, 0.56), 0xd4d7d8, [-17.4, 1.46, CZ - 0.05], [0, 0, 0], { bottom: 0.7 });
  k.c(soft(1.1, 0.06, 0.6), 0x232527, [-17.4, 1.72, CZ - 0.05]);
  for (let i = 0; i < 9; i++)
    k.c(cyl(0.04, 0.032, 0.06, 18), 0xf6f4ee, [-17.8 + (i % 5) * 0.2, 1.78, CZ - 0.15 + Math.floor(i / 5) * 0.16]);
  for (const x of [-16.6, -18.3]) {
    k.c(cyl(0.1, 0.12, 0.34, 24), 0xb9302a, [x, 1.34, CZ]);
    k.c(cyl(0.12, 0.07, 0.2, 24), 0x4c3526, [x, 1.61, CZ]);
  }
  k.c(cyl(0.18, 0.18, 0.75, 32), 0x9d8a78, [-16.0, 1.55, CZ - 0.1]);
  k.c(soft(0.5, 0.1, 0.34), BLACK, [-19.6, 1.22, CZ + 0.1]);
  // Row of black dome pendants with gold inside.
  for (let i = 0; i < 12; i++) {
    const x = -20 + i,
      z = CZ + 0.72,
      y = 2.5;
    k.c(cyl(0.01, 0.01, CEILING - y - 0.2, 5), BLACK, [x, (CEILING + y + 0.2) / 2, z]);
    k.c(cyl(0.035, 0.05, 0.14, 16), BLACK, [x, y + 0.2, z]);
    k.c(new THREE.ConeGeometry(0.21, 0.17, 20, 1, true), 0x1d1b18, [x, y + 0.085, z]);
    k.add(M.gold, new THREE.ConeGeometry(0.2, 0.15, 20, 1, true), [x, y + 0.07, z]);
    k.add(M.warm, ball(0.05, 16), [x, y + 0.03, z]);
  }
  k.c(box(0.5, 0.26, 0.05), 0x222222, [-14, 2.95, CZ + 0.4]);
  for (const q of [-1, 1]) plane(M.kasse, 0.48, 0.24, -14, 2.95, CZ + 0.4 + q * 0.03, q < 0 ? Math.PI : 0);

  // ---- Back bar: oak cabinets, dark tiles, open shelves, screens ----
  const BZ = -12.62,
    BL = 13,
    BX = -14;
  k.add(M.tile, skin(BL, 1.15, 0.04, 0.44), [BX, 1.5, -12.95]);
  k.c(box(BL, 0.86, 0.62), OAK, [BX, 0.52, BZ]);
  k.c(box(BL + 0.05, 0.06, 0.66), 0x2a2522, [BX, 0.98, BZ]);
  solid(BX, BZ, BL, 0.7, 1.0);
  for (let i = 0; i < 10; i++) {
    const x = BX - BL / 2 + 0.65 + i * 1.3,
      dark = i > 5 && i < 9;
    k.c(box(1.2, 0.74, 0.02), dark ? 0x111315 : 0xd0aa77, [x, 0.52, BZ + 0.32]);
    k.c(box(0.3, 0.025, 0.03), dark ? 0x9b9c9d : 0x3a3430, [x, 0.82, BZ + 0.335]);
  }
  for (let i = 0; i < 24; i++)
    k.c(i % 3 ? cyl(0.035, 0.035, 0.26, 16) : cyl(0.05, 0.04, 0.1, 18), [0xb8842e, 0x5c2b1a, 0xf6f4ee, 0x7a9a4a][i % 4], [
      -20 + i * 0.5,
      i % 3 ? 1.14 : 1.06,
      BZ - 0.08,
    ]);
  const shelfY = [2.12, 2.72, 3.3];
  for (const y of shelfY) k.c(box(BL, 0.035, 0.32), OAK, [BX, y, -12.82]);
  k.c(box(BL, 1.2, 0.02), 0xa9824f, [BX, 2.71, -12.96]);
  for (let i = 0; i <= 17; i++) k.c(box(0.03, 1.2, 0.32), OAK, [BX - BL / 2 + (i * BL) / 17, 2.71, -12.82]);
  for (let s = 0; s < 2; s++)
    for (let i = 0; i < 17; i++)
      for (let j = 0; j < 2; j++) {
        const x = BX - BL / 2 + ((i + 0.3 + j * 0.4) * BL) / 17;
        k.c(
          soft(0.17, 0.3, 0.1, 0.01),
          [0xe9dfca, 0xb58b5a, 0x7c2430, 0xefe9dc][(i * 5 + j + s) % 4],
          [x, shelfY[s] + 0.17, -12.8],
          [0, (r() - 0.5) * 0.4, 0],
        );
        k.c(box(0.09, 0.1, 0.012), BROWN, [x, shelfY[s] + 0.17, -12.744]);
      }
  [
    [-18.9, M.ad],
    [-17.7, null, 1],
    [-16.7, null, 2],
    [-15.7, null, 3],
    [-10.6, M.ad],
  ].forEach(([x, mat, seed]) => {
    k.c(box(0.94, 1.66, 0.06), BLACK, [x, 2.66, -12.52]);
    plane(mat ?? shine(Art.menu(seed), 0.75), 0.88, 1.58, x, 2.66, -12.485);
  });

  // ---- Slatted pillars, AUSGABE sign, wooden map ----
  for (const [x, z, w] of [
    [-21.7, -8.2, 1.05],
    [-25.5, -12.72, 0.9],
    [-20.98, -12.7, 0.8],
    [-7.2, -12.2, 0.9],
  ]) {
    k.add(M.slat, skin(w, CEILING, w, 1.6), [x, CEILING / 2, z]);
    k.c(box(w + 0.06, 0.14, w + 0.06), BLACK, [x, 0.12, z]);
    solid(x, z, w, w, 4);
  }
  plane(M.ausgabe, 0.56, 0.26, -21.15, 2.38, -7.96, Math.PI / 2);
  plane(M.map, 1.0, 0.56, -21.14, 1.98, -8.28, Math.PI / 2);
  globe(-21.7, 2.1, -7.48);
  k.c(cyl(0.02, 0.02, 0.2, 12), BLACK, [-21.7, 2.1, -7.6], [Math.PI / 2, 0, 0]);

  // ---- Furniture ----
  const at =
    (x, z, a) =>
    (p, ry = 0) => [
      [x + p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], z - p[0] * Math.sin(a) + p[2] * Math.cos(a)],
      [0, a + ry, 0],
    ];
  const chair = (x, z, a, color = 0x26282b) => {
    const q = at(x, z, a),
      b = (w, h, d, c, p) => {
        const [pp, rr] = q(p);
        k.c(soft(w, h, d, Math.min(w, h, d) * 0.38), c, pp, rr);
      };
    b(0.44, 0.06, 0.44, color, [0, 0.55, 0]);
    b(0.44, 0.34, 0.05, color, [0, 0.86, -0.21]);
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      b(0.03, j < 0 ? 1.0 : 0.54, 0.03, BLACK, [i * 0.2, j < 0 ? 0.5 : 0.27, j * 0.2]);
  };
  const wing = (x, z, a, c, high = true) => {
    const q = at(x, z, a),
      b = (w, h, d, p, col = c) => {
        const [pp, rr] = q(p);
        k.c(soft(w, h, d, Math.min(w, h, d) * 0.42), col, pp, rr, { bottom: 0.82 });
      };
    b(0.62, 0.2, 0.6, [0, 0.42, 0.02]);
    b(0.66, high ? 0.92 : 0.62, 0.15, [0, high ? 0.84 : 0.7, -0.32]);
    for (const s of [-1, 1]) {
      b(0.12, 0.36, 0.62, [s * 0.36, 0.52, 0]);
      if (high) b(0.09, 0.5, 0.24, [s * 0.34, 0.98, -0.18]);
    }
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const [pp] = q([i * 0.26, 0.17, j * 0.24]);
      k.c(cyl(0.03, 0.02, 0.34, 14), OAK, pp);
    }
    solid(x, z, 0.8, 0.74, 0.7, a);
  };
  const table = (x, z, round = true, top = 0xd2ab78, rad = 0.36) => {
    k.c(round ? cyl(rad, rad, 0.04, 44) : soft(rad * 1.9, 0.04, rad * 1.9), top, [x, 0.8, z]);
    k.c(cyl(0.035, 0.035, 0.7, 16), BLACK, [x, 0.45, z]);
    k.c(cyl(0.22, 0.24, 0.03, 32), BLACK, [x, 0.11, z]);
    const [wx, wz] = toWorld(x, z);
    world.addCircle(wx, wz, rad + 0.1, 0.84);
  };
  // Only for show, on the low tables. The cups that come and go are in service.js.
  const mug = (x, z) => {
    k.c(cyl(0.045, 0.038, 0.085, 24), 0xfbfaf6, [x, 0.865, z]);
    k.c(cyl(0.039, 0.039, 0.004, 24), 0xb27a45, [x, 0.907, z]);
    k.c(soft(0.03, 0.04, 0.004), BROWN, [x, 0.865, z + 0.043]);
  };
  // Counter along the inner glass wall with high stools: brown leather on a light wood frame
  const stool = (x, z, a) => {
    const q = at(x, z, a),
      b = (g, c, p, rot = [0, 0, 0]) => {
        const [pp] = q(p);
        k.c(g, c, pp, [rot[0], a, rot[2]]);
      };
    b(soft(0.42, 0.07, 0.4, 0.026), 0x6b4031, [0, 0.79, 0]);
    b(soft(0.42, 0.27, 0.045, 0.02), 0x6b4031, [0, 1.1, -0.2], [-0.14, 0, 0]);
    b(soft(0.07, 0.3, 0.03, 0.01), BLACK, [0, 0.93, -0.215], [-0.14, 0, 0]);
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      b(cyl(0.018, 0.014, 0.74, 12), 0xb98a58, [i * 0.19, 0.44, j * 0.18], [j * -0.07, 0, i * 0.07]);
    for (const s of [-1, 1]) {
      b(box(0.4, 0.016, 0.016), BLACK, [0, 0.36, s * 0.19]);
      b(box(0.016, 0.016, 0.38), BLACK, [s * 0.195, 0.36, 0]);
    }
  };
  for (const {
    p: [x, z],
    size: [w, d],
    seats,
  } of TABLES.bar) {
    k.c(soft(w, 0.07, d, 0.014), 0xcfa46c, [x, 1.025, z]);
    for (let i = 0; i <= Math.round(w / 2); i++)
      k.c(box(0.07, 0.9, d - 0.06), 0xb98a58, [x - w / 2 + 0.06 + (i * (w - 0.12)) / Math.round(w / 2), 0.54, z]);
    solid(x, z, w, d, 1.06);
    for (const q of seats) stool(...q);
  }
  // Mural side
  for (const {
    p: [x, z],
    seats,
  } of TABLES.mural) {
    table(x, z, x < -3);
    for (const q of seats) chair(...q);
  }
  // Cream wing chairs and grey armchairs on the cement tiles
  wing(-22.4, -5.9, 2.2, 0xd8cdb6);
  wing(-20.6, -4.2, -2.5, 0xd8cdb6);
  table(-21.6, -5.0, true, 0xd2ab78, 0.3);
  mug(-21.6, -5.0);
  k.c(soft(0.52, 0.4, 0.52), 0xd8cdb6, [-20.0, 0.3, -6.3]);
  wing(-24.3, -7.0, 2.7, 0x676b72, false);
  wing(-17.9, -5.1, 1.57, 0x676b72, false);
  wing(-15.9, -5.1, -1.57, 0x33416e, false);
  table(-16.9, -5.1, true, 0xd2ab78, 0.3);
  mug(-16.8, -5.0);
  // Long shared table in the lounge, green chairs at the round one in the corner
  for (const {
    p: [x, z],
    size: [w, d],
    seats,
  } of TABLES.shared) {
    k.c(soft(w, 0.06, d, 0.01), 0xc99e66, [x, 0.845, z]);
    for (const s of [-1, 1]) {
      k.c(cyl(0.07, 0.05, 0.62, 20), BLACK, [x, 0.5, z + s * (d / 2 - 0.45)]);
      for (const q of [-1, 1]) k.c(soft(0.36, 0.06, 0.06), BLACK, [x + q * 0.16, 0.16, z + s * (d / 2 - 0.45)], [0, 0, -q * 0.3]);
    }
    k.c(box(0.06, 0.08, d - 1), BLACK, [x, 0.4, z]);
    solid(x, z, w, d, 0.88);
    for (const q of seats) chair(...q, 0x55585f);
  }
  for (const {
    p: [x, z],
    seats,
  } of TABLES.corner) {
    table(x, z);
    for (const q of seats) chair(...q, 0x2f5a44);
  }
  // Coffee-sack stand, plants
  k.c(soft(1.3, 0.05, 0.7), OAK, [-13.6, 0.98, -4.9]);
  k.c(soft(1.3, 0.05, 0.7), OAK, [-13.6, 0.35, -4.9]);
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    k.c(soft(0.05, 1.8 - (j > 0 ? 0.8 : 0), 0.05), BLACK, [-13.6 + i * 0.62, j > 0 ? 0.5 : 0.9, -4.9 + j * 0.32]);
  for (let i = 0; i < 4; i++) k.c(soft(0.24, 0.32, 0.16, 0.016), i % 2 ? 0xefe7d2 : 0xb58b5a, [-14.05 + i * 0.3, 1.17, -4.9]);
  for (const s of [-0.32, 0.32]) {
    k.c(soft(0.52, 0.62, 0.05, 0.008), 0xf2ede0, [-13.6 + s, 0.66, -4.52]);
    for (const q of [-1, 1]) k.c(soft(0.13, 0.62, 0.056), 0xb7282e, [-13.6 + s + q * 0.2, 0.66, -4.519]);
  }
  solid(-13.6, -4.9, 1.3, 0.75, 1.0);
  const palm = (x, z, h) => {
    k.c(cyl(0.24, 0.18, 0.42, 28), 0xe9e6dd, [x, 0.3, z]);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        tilt = 0.25 + (i % 6) * 0.17,
        l = h * (0.75 + r() * 0.35),
        g = new THREE.ConeGeometry(0.045, l, 4, 1).translate(0, l / 2, 0).scale(1, 1, 0.3);
      k.c(
        g,
        [0x4b7a35, 0x5d8f3f, 0x3f6a2e][i % 3],
        [x, 0.5 + (i % 5) * 0.07, z],
        [0, a, 0].map((v, j) => (j === 2 ? tilt : v)),
        { bottom: 0.7 },
      );
    }
    const [wx, wz] = toWorld(x, z);
    world.addCircle(wx, wz, 0.25, 1);
  };
  palm(-26.2, -7.8, 1.9);
  palm(-0.8, -12.3, 1.8);
  palm(-20.4, -7.3, 1.2);

  const work = buildWorkInn(world),
    terrace = buildTerrace(world, { M, k, table, palm, globe });
  root.add(k.build(), ...hedges, ...terrace.extra, work.root);
  lit.push(...work.lit, ...terrace.lit);
  const noPlant = [
    toWorld(2, F + 5),
    toWorld(-23, F + 5),
    toWorld(-24.5, 4),
    toWorld(-30.5, -3.6),
    toWorld(-27.5, -16),
    toWorld(2, -13),
  ];
  const inside = (x, z, y, night, day) => [...toWorld(x, z), y, night, day]; // warm lamps: where, how bright at night and by day
  return {
    root,
    lit,
    noPlant,
    /** The swinging inner door and the function that moves it. */
    door: terrace.door,
    update: terrace.update,
    warm: [
      inside(-14, 3.2, 2.9, 20, 7),
      inside(-13.5, -6.2, 2.6, 26, 11),
      inside(-23.6, -7.6, 2.5, 19, 9),
      inside(-3.6, -5, 2.6, 19, 9),
      work.light,
    ],
  };
}
