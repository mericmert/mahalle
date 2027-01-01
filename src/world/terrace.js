import * as THREE from 'three';
import { box, soft, cyl } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { damp } from '../core/mathx.js';
import {
  toWorld,
  toLocal,
  YAW,
  FLOOR,
  DEPTH,
  TERRACE,
  TERRACE_FOOTPRINT,
  TERRACE_CEILING,
  INNER_DOOR,
  TABLES,
} from './cafeMap.js';
import * as S from './signs.js';
import * as Art from './cafeSigns.js';
import { crown } from './plants.js';

/**
 * The glazed front part of Kaffee Schütz where people smoke: you walk through it to reach the inner door and the till.
 * From visitor photos: pergola roof with rows of short LED bars, wood-look floor, slatted pillars (posters and tin signs on
 * the left one, lit emblem and plaques beside the door), frameless inner windows over a timber bench, blue band with the red
 * sprinkler pipe, infrared heaters, fans, black mesh chairs with wooden arms, round oak and terrazzo tables with ashtrays,
 * black door with "WILLKOMMEN / ÇEKİNİZ" and "SELF SERVİS", bin, plants in white pots, autumn mural on the right-hand wall.
 * DEPTH is from the satellite picture (about 7 m with the roof edge). ESTIMATED: widths, number and places of tables.
 * The street side (glass, planters, sign) is the `front` of schutz.js.
 */
const OAK = 0xc79f6b,
  BLACK = 0x17181a,
  NAVY = 0x2b3446,
  TOP = TERRACE_CEILING;
const P1 = [-20.3, -18.5], // slatted pillars, from and to along x
  P2 = [-6.75, -5.05];
const WINDOWS = [
  [P1[1], -10.4],
  [P2[1], -0.3],
];

export function buildTerrace(world, { M, k, table, palm, globe }) {
  const lit = [],
    extra = [];
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, ...o });
  const glow = (color, day, night) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: day });
    lit.push([m, day, night]);
    return m;
  };
  const T = {
    floor: std(Art.planks(5, [186, 158, 126]), { roughness: 0.5 }),
    led: glow(0xfff4e0, 1.1, 2.6),
    heat: glow(0xff6a55, 0.5, 1.2),
    mural: std(Art.berlin()),
    posters: std(Art.pillarPosters()),
    tin: std(Art.tinSigns()),
    plaques: std(Art.plaques(), { transparent: true }),
    terrazzo: std(Art.terrazzo(), { roughness: 0.3 }),
    welcome: std(S.lettering('WILLKOMMEN', '#f3f1ec', { size: 130 }), { transparent: true, side: THREE.DoubleSide }),
    pull: std(S.lettering('ÇEKİNİZ', '#ffffff', { bg: '#3a221c', w: 512, h: 150, size: 110 }), { side: THREE.DoubleSide }),
    self: std(S.lettering('SELF SERVİS', '#ffffff', { bg: '#3a221c', w: 1024, h: 110, size: 84 }), { side: THREE.DoubleSide }),
    better: std(Art.betterCoffee(), { transparent: true, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ color: 0x5f6668, roughness: 0.55, emissive: 0x6a7072, emissiveIntensity: 0.14 }),
  };
  const plane = (mat, w, h, x, y, z, ry = 0) => k.add(mat, new THREE.PlaneGeometry(w, h), [x, y, z], [0, ry, 0]);
  const solid = (x, z, w, d, h) => world.addBox(...toWorld(x, z), w, d, YAW, h);

  // ---- Floor and pergola roof ----
  const shape = new THREE.Shape(TERRACE.map(([x, z]) => new THREE.Vector2(x, -z)));
  {
    const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.2, uv.getY(i) / 2.2);
    k.add(T.floor, g, [0, FLOOR, 0]);
    world.addPolygon(TERRACE_FOOTPRINT, FLOOR);
  }
  k.add(T.roof, new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }).rotateX(-Math.PI / 2), [0, TOP + 0.12, 0]);
  for (let i = 0; i < 34; i++) k.c(box(0.1, 0.1, DEPTH - 0.3), 0xa9a398, [-20.2 + i * 0.61, TOP + 0.24, DEPTH / 2]); // folds seen from above
  const left = (z) => -20.4 - (0.8 * (z + 0.6)) / 6, // the slanting side wall
    rows = 13;
  for (let j = 0; j < rows; j++) {
    const z = 0.35 + (j * (DEPTH - 0.6)) / (rows - 1),
      x0 = z > DEPTH - 1 ? -19.9 : left(z);
    k.c(box(-x0 - 0.1, 0.07, 0.07), j % 2 ? 0x2b2d2f : 0x232527, [x0 / 2, TOP + 0.07, z]);
    if (j % 2)
      for (let i = 0; i < 12; i++)
        k.add(T.led, box(0.34, 0.025, 0.05), [-0.9 - i * 1.7 - (j % 4 === 1 ? 0.5 : 0), TOP + 0.03, z]);
  }
  for (const x of [-0.25, -3.9, -8.6, -12.6, -16.4, -20]) k.c(box(0.11, 0.14, DEPTH - 0.2), 0x1d1f21, [x, TOP + 0.01, DEPTH / 2]);
  // The name over the street door, seen from behind
  plane(M.back, 6.2, 0.9, -7.9, 3.72, DEPTH - 0.15);

  // ---- Inner wall: slatted pillars, windows over the bench, blue band ----
  k.c(box(20.3, TOP + 1.05 - 3.02, 0.24), NAVY, [-10.15, (TOP + 1.05 + 3.02) / 2, 0]);
  k.c(box(-P1[1] + 0.02, 0.26, 0.3), OAK, [P1[1] / 2, 2.89, 0]);
  k.c(cyl(0.035, 0.035, 20, 12), 0xa8201f, [-10.2, 3.22, 0.2], [0, 0, Math.PI / 2]);
  for (const x of [-11.2, -7.2, -2]) k.c(cyl(0.03, 0.03, 0.2, 12), 0xa8201f, [x, 3.12, 0.2]);
  for (const [[a, b], z0, z1] of [
    [P1, -0.55, 0.42],
    [P2, -0.72, 0.4],
  ]) {
    const w = b - a,
      x = (a + b) / 2,
      d = z1 - z0,
      z = (z0 + z1) / 2;
    k.add(M.slat, skin(w, TOP + 0.05, d, 1.6), [x, (TOP + 0.05) / 2, z]);
    k.c(box(w + 0.05, 0.12, d + 0.05), BLACK, [x, 0.13, z]);
    solid(x, z, w, d, 4);
    fan(x + 0.5, 2.95, z1 + 0.22);
  }
  for (const [a, b] of WINDOWS) {
    const w = b - a,
      x = (a + b) / 2,
      n = Math.round(w / 1.25);
    k.c(box(w, 0.92, 0.2), OAK, [x, 0.5, 0]);
    k.c(box(w, 0.04, 0.3), 0xd9b580, [x, 0.97, 0.02]);
    k.add(M.glass, box(w, 1.78, 0.02), [x, 1.88, 0]);
    for (let i = 0; i <= n; i++) k.c(box(i % n ? 0.018 : 0.06, 1.78, 0.03), BLACK, [a + (i * w) / n, 1.88, 0]);
    solid(x, 0, w, 0.24, 4);
    // bench with a boarded back
    k.c(soft(w - 0.1, 0.07, 0.56, 0.012), 0xd6b078, [x, 0.55, 0.4]);
    for (let i = 0; i < 3; i++) k.c(box(w - 0.1, 0.12, 0.05), i % 2 ? OAK : 0xd0a972, [x, 0.72 + i * 0.13, 0.13]);
    for (let i = 0; i < 3; i++) k.c(box(w - 0.14, 0.13, 0.04), i % 2 ? 0xbf9763 : OAK, [x, 0.17 + i * 0.14, 0.62]);
    solid(x, 0.34, w, 0.64, 0.58);
  }
  k.c(box(0.3, TOP, 0.34), OAK, [-0.15, TOP / 2, 0.02]);
  solid(-0.15, 0, 0.34, 0.34, 4);
  plane(T.better, 0.9, 1.5, WINDOWS[0][1] - 0.62, 1.75, 0.03);
  for (const [x, w] of [
    [-16, 1.5],
    [-12.3, 1.5],
    [-2.7, 1.5],
  ]) {
    k.c(soft(w, 0.16, 0.2, 0.03), 0x1b1c1e, [x, 2.98, 0.36], [0.5, 0, 0]);
    k.add(T.heat, box(w - 0.2, 0.015, 0.09), [x, 2.9, 0.41], [0.5, 0, 0]);
    for (const s of [-0.5, 0.5]) k.c(box(0.04, 0.04, 0.3), BLACK, [x + s, 3.06, 0.24]);
  }

  // Left pillar: posters, tin signs. Right pillar: lit emblem, lamp, four plaques; hose cabinet and extinguisher inside.
  plane(T.posters, 0.98, 1.5, P1[0] + 0.58, 1.72, 0.435);
  plane(T.tin, 0.46, 1.5, P1[1] - 0.3, 1.72, 0.435);
  globe(-19.24, 2.05, 0.64);
  k.c(cyl(0.02, 0.02, 0.2, 12), BLACK, [-19.24, 2.05, 0.5], [Math.PI / 2, 0, 0]);
  const ex = (P2[0] + P2[1]) / 2;
  k.c(box(0.56, 0.74, 0.1), 0x2c1c17, [ex, 2.42, 0.45]);
  plane(M.box, 0.5, 0.68, ex, 2.42, 0.505);
  globe(ex, 1.9, 0.62);
  k.c(cyl(0.02, 0.02, 0.2, 12), BLACK, [ex, 1.82, 0.5], [Math.PI / 2, 0, 0]);
  plane(T.plaques, 0.48, 1.0, ex, 1.2, 0.41);
  k.c(box(0.6, 0.9, 0.24), 0xb3201f, [ex + 0.3, 1.75, -0.84]);
  k.c(box(0.56, 0.86, 0.02), 0x1a1b1d, [ex + 0.3, 1.75, -0.965]);
  k.c(cyl(0.08, 0.08, 0.46, 20), 0xc1201d, [ex - 0.55, 0.34, -0.86]);
  k.c(cyl(0.03, 0.05, 0.1, 14), BLACK, [ex - 0.55, 0.62, -0.86]);

  // ---- Inner door: glass either side, one leaf that opens towards the terrace ----
  const a = WINDOWS[0][1],
    b = P2[0],
    d0 = INNER_DOOR.x - INNER_DOOR.w / 2,
    d1 = INNER_DOOR.x + INNER_DOOR.w / 2;
  for (const [x0, x1] of [
    [a, d0],
    [d1, b],
  ]) {
    const w = x1 - x0,
      x = (x0 + x1) / 2;
    k.add(M.glass, box(w, 2.56, 0.02), [x, 1.44, 0]);
    k.c(box(w, 0.14, 0.09), 0x2a211d, [x, 0.16, 0]);
    for (const q of [x0, x1]) k.c(box(0.09, 2.7, 0.12), 0x2a211d, [q, 1.43, 0]);
    plane(T.self, w - 0.1, 0.1, x, 1.5, 0.02);
    solid(x, 0, w, 0.2, 4);
  }
  k.c(box(b - a, 0.1, 0.12), 0x2a211d, [(a + b) / 2, 2.74, 0]);
  const leaf = new Kit(),
    lw = INNER_DOOR.w - 0.12; // hangs at the right-hand post; x runs from there to the left
  leaf.add(M.glass, box(lw - 0.1, 2.36, 0.02), [-lw / 2, 1.42, 0]);
  for (const x of [-0.04, -lw + 0.04]) leaf.c(box(0.08, 2.54, 0.05), 0x2a211d, [x, 1.4, 0]);
  for (const y of [0.19, 2.64]) leaf.c(box(lw, 0.1, 0.05), 0x2a211d, [-lw / 2, y, 0]);
  for (const s of [-1, 1]) {
    leaf.c(cyl(0.016, 0.016, 1.9, 14), 0x1c1d1f, [-lw + 0.1, 1.35, s * 0.07]);
    for (const y of [0.55, 2.15]) leaf.c(box(0.02, 0.02, 0.07), 0x1c1d1f, [-lw + 0.1, y, s * 0.045]);
  }
  leaf.add(T.welcome, new THREE.PlaneGeometry(0.94, 0.15), [-lw / 2, 1.72, 0.014]);
  leaf.add(T.pull, new THREE.PlaneGeometry(0.3, 0.09), [-lw + 0.36, 1.5, 0.014]);
  leaf.add(M.white, new THREE.PlaneGeometry(0.24, 0.5), [-0.3, 0.95, 0.014]);
  const door = new THREE.Group(),
    hinge = new THREE.Group();
  hinge.add(leaf.build());
  hinge.position.set(d1 - 0.06, 0, 0);
  door.add(hinge);
  const [ox, oz] = toWorld(0, 0);
  door.position.set(ox, 0, oz);
  door.rotation.y = YAW;
  let swing = 0;

  // ---- End wall with the mural ----
  k.c(box(0.2, TOP + 0.3, DEPTH), 0x35383c, [0.02, (TOP + 0.3) / 2, DEPTH / 2]);
  solid(0.02, DEPTH / 2, 0.26, DEPTH, 4.4);
  plane(T.mural, DEPTH - 0.5, 2.65, -0.095, 1.43, DEPTH / 2, -Math.PI / 2);
  k.c(box(0.03, 0.03, DEPTH - 0.5), BLACK, [-0.16, 2.85, DEPTH / 2]);
  for (const z of [0.9, 2.4, 3.9, 5.4]) {
    k.c(cyl(0.045, 0.045, 0.2, 18), BLACK, [-0.34, 2.82, z], [0, 0, -0.35]);
    k.add(T.led, cyl(0.034, 0.034, 0.012, 18), [-0.305, 2.72, z], [0, 0, -0.35]);
  }

  // ---- Furniture (the ashtrays are in service.js) ----
  [...TABLES.bench, ...TABLES.terrace].forEach(({ p: [x, z], seats }, i) => {
    table(x, z, true, 0xd2ab78, 0.34);
    if (i % 2) k.add(T.terrazzo, cyl(0.345, 0.345, 0.03, 44), [x, 0.806, z]);
    // cast-iron foot with four claws
    for (let q = 0; q < 4; q++)
      k.c(
        soft(0.3, 0.035, 0.05, 0.012),
        BLACK,
        [x + Math.cos(q * 1.571 + 0.78) * 0.15, 0.115, z - Math.sin(q * 1.571 + 0.78) * 0.15],
        [0, q * 1.571 + 0.78, 0],
      );
    for (const s of seats) if (s[1] > 1) meshChair(...s);
  });

  /** Black metal frame, mesh seat and back, wooden arm rests. */
  function meshChair(x, z, ang) {
    const c = Math.cos(ang),
      s = Math.sin(ang),
      at = (g, col, [px, py, pz], rx = 0) => k.c(g, col, [x + px * c + pz * s, py, z - px * s + pz * c], [rx, ang, 0]);
    at(soft(0.46, 0.025, 0.46, 0.01), 0x26282a, [0, 0.56, 0]);
    at(soft(0.45, 0.46, 0.022, 0.009), 0x2b2d2f, [0, 0.82, -0.25], -0.16);
    for (const q of [-1, 1]) {
      at(box(0.024, 0.48, 0.03), BLACK, [q * 0.235, 0.33, 0.2]);
      at(box(0.024, 0.5, 0.03), BLACK, [q * 0.235, 0.32, -0.22], 0.12);
      at(box(0.024, 0.52, 0.03), BLACK, [q * 0.235, 0.82, -0.25], -0.16);
      at(box(0.024, 0.22, 0.03), BLACK, [q * 0.235, 0.67, 0.2]);
      at(box(0.024, 0.02, 0.44), BLACK, [q * 0.235, 0.775, -0.01]);
      at(soft(0.045, 0.022, 0.36, 0.008), 0xa9774a, [q * 0.235, 0.796, 0.02]);
    }
    at(box(0.47, 0.024, 0.03), BLACK, [0, 0.545, 0.22]);
  }
  function fan(x, y, z) {
    k.c(cyl(0.07, 0.07, 0.16, 20), 0x2a2b2d, [x, y, z - 0.06], [Math.PI / 2, 0, 0]);
    for (const R of [0.21, 0.14]) k.c(new THREE.TorusGeometry(R, 0.006, 8, 36), 0x6f7376, [x, y, z + 0.06], [0.2, 0, 0]);
    for (let i = 0; i < 4; i++)
      k.c(
        box(0.17, 0.085, 0.008),
        0x8d9194,
        [x + Math.cos(i * 1.571) * 0.1, y + Math.sin(i * 1.571) * 0.1, z + 0.03],
        [0.3, 0, i * 1.571],
      );
    k.c(box(0.05, 0.05, 0.2), BLACK, [x, y, z - 0.18]);
  }

  // ---- Bin, broom, plants ----
  k.c(cyl(0.21, 0.17, 0.74, 28), 0x1d1f21, [-7.28, 0.46, 0.42]);
  k.c(cyl(0.225, 0.215, 0.1, 28), 0x141517, [-7.28, 0.87, 0.42]);
  world.addCircle(...toWorld(-7.28, 0.42), 0.2, 0.9);
  palm(-10.75, 5.75, 2.1);
  palm(-6.3, 5.75, 2.0);
  palm(-10.75, 0.62, 1.5);
  {
    const x = -20.1,
      z = 1.35;
    k.c(cyl(0.26, 0.19, 0.42, 28), 0xa63a2c, [x, 0.3, z]);
    k.c(cyl(0.025, 0.03, 0.8, 12), 0x6b5038, [x, 0.9, z]);
    const q = crown(0.42, 5);
    q.position.set(x, 1.45, z);
    extra.push(q);
    world.addCircle(...toWorld(x, z), 0.26, 1.6);
  }

  return {
    lit,
    extra,
    door,
    /** people: anyone who can open the door, { x, z }. */
    update(dt, people) {
      let near = false;
      for (const p of people) {
        const [x, z] = toLocal(p.x, p.z);
        if (Math.abs(x - INNER_DOOR.x) < 1 && Math.abs(z) < 1.5) near = true;
      }
      if (near ? swing > 0.995 : swing < 0.005) return;
      swing = damp(swing, near ? 1 : 0, near ? 6 : 2.2, dt);
      hinge.rotation.y = swing * 1.75;
    },
  };
}
