import * as THREE from 'three';
import { box, soft, cyl, ball, part, fuse, instances } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import * as Art from './cafeSigns.js';
import { toWorld, YAW, WORK, WORK_FOOTPRINT, WORK_FLOOR, WORK_CEILING, CEILING, OPENING, TABLES } from './cafeMap.js';

/**
 * "SCHÜTZ WorkInn'": the work area behind the café, one step up.
 * From visitor photos: dark brown rough plaster, light wood tables on A-shaped legs, blue swivel
 * chairs, striped carpet tiles with a few blue and ochre ones, four rows of framed prints, the
 * lettering, the magazine wall, the neon "WARNING! GENIUS AT WORK", timber slats at the way in.
 * ESTIMATED: size, which wall carries what, number of tables.
 */
const WOOD = 0xd9bc8c,
  BLACK = 0x17181a,
  BLUE = 0x2b3c55;
const Y = WORK_FLOOR,
  H = WORK_CEILING - WORK_FLOOR;

/** One blue swivel chair, feet at y 0, facing +z. */
function swivelChair() {
  const p = [],
    add = (g, color, o) => p.push(part(g, color, o));
  add(soft(0.46, 0.07, 0.44, 0.025), BLUE, { p: [0, 0.5, 0] });
  add(soft(0.42, 0.3, 0.05, 0.02), BLUE, { p: [0, 0.84, -0.21], r: [-0.08, 0, 0] });
  add(new THREE.TorusGeometry(0.2, 0.014, 8, 24, Math.PI), BLACK, { p: [0, 0.83, -0.24], s: [1.12, 0.95, 1] });
  for (const s of [-1, 1]) add(cyl(0.014, 0.014, 0.36, 8), BLACK, { p: [s * 0.224, 0.66, -0.22], r: [0.08, 0, 0] });
  add(cyl(0.025, 0.03, 0.36, 12), BLACK, { p: [0, 0.3, 0] });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    add(box(0.26, 0.03, 0.035), BLACK, { p: [Math.cos(a) * 0.13, 0.1, Math.sin(a) * 0.13], r: [0, -a, 0] });
    add(ball(0.032, 8), BLACK, { p: [Math.cos(a) * 0.25, 0.034, Math.sin(a) * 0.25] });
  }
  return fuse(p);
}

export function buildWorkInn(world) {
  const root = new THREE.Group(),
    k = new Kit(),
    lit = [];
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...o });
  const glow = (map, day, night, o = {}) => {
    const m = new THREE.MeshStandardMaterial({
      map,
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: day,
      transparent: true,
      ...o,
    });
    lit.push([m, day, night]);
    return m;
  };
  const M = {
    wall: std(Art.plaster(), { emissive: 0x2b1e16, emissiveIntensity: 0.25 }),
    carpet: std(Art.carpet(), { roughness: 1 }),
    slat: std(Art.slats(6)),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xb9b6b0, roughness: 0.95, emissive: 0xa79d90, emissiveIntensity: 0.22 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffe3b4, emissiveIntensity: 1.6 }),
    letters: std(Art.workInn(), { transparent: true, roughness: 0.4, metalness: 0.3 }),
    posters: std(Art.posters(), { transparent: true, roughness: 0.6 }),
    neon: glow(Art.genius(), 1.9, 2.4),
  };
  const solid = (x, z, w, d, h) => world.addBox(...toWorld(x, z), w, d, YAW, h);
  const plane = (m, w, h, x, y, z, ry = 0) => k.add(m, new THREE.PlaneGeometry(w, h), [x, y, z], [0, ry, 0]);

  // ---- Shell: carpet, ceiling, a wall on every side except the way in ----
  const shape = new THREE.Shape(WORK.map(([x, z]) => new THREE.Vector2(x, -z)));
  const sheet = (y, up) => {
    const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
    if (!up) {
      g.index.array.reverse();
      g.attributes.normal.array.fill(0);
      for (let i = 0; i < uv.count; i++) g.attributes.normal.setY(i, -1);
    }
    return g;
  };
  k.add(M.carpet, sheet(Y + 0.006, true));
  k.add(M.ceiling, sheet(WORK_CEILING, false));
  world.addPolygon(WORK_FOOTPRINT, WORK_FLOOR);
  const wall = (x0, z0, x1, z1) => {
    // thin, drawn just outside the line
    const l = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(-(z1 - z0), x1 - x0);
    k.add(M.wall, skin(l + 0.1, H, 0.1, 2.2), [(x0 + x1) / 2, Y + H / 2, (z0 + z1) / 2], [0, a, 0]);
    k.c(box(l, 0.1, 0.13), BLACK, [(x0 + x1) / 2, Y + 0.05, (z0 + z1) / 2], [0, a, 0]);
  };
  wall(-26.03, -13.1, -26.03, -27);
  wall(-26, -27.03, -21.5, -27.03);
  wall(-21.47, -27, -21.47, -20.5);
  wall(-21.5, -20.53, -10, -20.53);
  wall(-9.97, -20.5, -9.97, -13.1);
  wall(OPENING.slats, -13.24, -10, -13.24);
  // Step, header over the opening, and the slats beside it
  const wide = OPENING.slats - OPENING.x0,
    mid = (OPENING.slats + OPENING.x0) / 2;
  k.c(box(wide, 0.17, 0.12), 0x8d6a45, [mid, 0.17, -13.08]);
  k.add(M.ceiling, box(wide + 0.1, CEILING - WORK_CEILING + 0.06, 0.2), [mid, (CEILING + WORK_CEILING) / 2 - 0.03, -13.1]);
  for (let x = OPENING.x1 + 0.06; x < OPENING.slats - 0.05; x += 0.24)
    k.c(soft(0.07, H, 0.12, 0.01), 0xc39a63, [x, Y + H / 2, -13.1]);
  // Outside skin where the room sticks out between the two mapped buildings
  k.c(box(0.14, 4.4, 2.9), 0x4a4e55, [-26.2, 2.2, -14.5]);
  k.c(box(4.6, 0.14, 2.9), 0x6f7073, [-24, 4.45, -14.5]);
  solid(-26.15, -14.4, 0.3, 2.8, 4.4);

  // ---- On the walls ----
  const nz = -20.47;
  plane(M.letters, 4.4, 0.62, -14.4, Y + 1.85, nz + 0.02);
  plane(M.posters, 5.6, 2.1, -15.4, Y + 1.5, -13.31, Math.PI);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 4; j++)
      k.c(box(0.42, 0.49, 0.022), 0xe2d8c2, [-15.4 + (i - 4) * 0.6222, Y + 1.5 + (j - 1.5) * 0.525, -13.298]);
  k.add(M.slat, skin(3.2, H, 0.08, 1.6), [-19.75, Y + H / 2, nz]); // magazine wall
  for (let j = 0; j < 5; j++) {
    const y = Y + 0.55 + j * 0.42;
    k.c(box(3.1, 0.03, 0.2), 0xc79f6b, [-19.75, y, nz + 0.13]);
    k.c(box(3.1, 0.05, 0.015), 0xc79f6b, [-19.75, y + 0.03, nz + 0.23]);
    for (let i = 0; i < 9; i++)
      if ((i * 7 + j * 3) % 4)
        k.c(
          box(0.2, 0.27, 0.015),
          [0xe8e2d4, 0x3f6f9a, 0xb7432f, 0xd9a441, 0x42604a, 0x2b2e35][(i * 5 + j) % 6],
          [-21.1 + i * 0.34, y + 0.15, nz + 0.17],
          [-0.16, 0, 0],
        );
  }
  k.c(box(0.98, 2.16, 0.04), 0xc9a26a, [-10.02, Y + 1.08, -18.9], [0, Math.PI / 2, 0]);
  k.c(box(0.86, 2.06, 0.05), 0xb98f58, [-10.03, Y + 1.04, -18.9], [0, Math.PI / 2, 0]);
  k.c(box(0.3, 0.09, 0.06), BLACK, [-10.03, Y + 1.66, -18.9], [0, Math.PI / 2, 0]);
  k.c(cyl(0.012, 0.012, 0.12, 8), 0x9b9c9d, [-10.09, Y + 1.0, -19.22], [0, 0, 0]);
  plane(M.neon, 3.5, 1.3, -23.75, Y + 1.95, -26.9);
  for (const [x, z] of [
    [-25.97, -22.6],
    [-25.97, -24.6],
    [-18, nz],
    [-12, nz],
    [-16.9, -13.31],
    [-25.97, -16.8],
  ])
    k.c(box(0.09, 0.09, 0.03), BLACK, [x, Y + 0.38, z], [0, Math.abs(x + 25.97) < 0.01 ? Math.PI / 2 : 0, 0]);
  for (const [x0, z0, nx, nd, dx, dz] of [
    [-20.3, -15, 7, 2, 1.7, -3.7],
    [-24.9, -15, 2, 7, 2.3, -1.75],
  ])
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nd; j++) k.add(M.lamp, cyl(0.055, 0.055, 0.02, 16), [x0 + i * dx, WORK_CEILING - 0.008, z0 + j * dz]);

  // ---- Furniture ----
  for (const t of TABLES.work) {
    const [x, z] = t.p,
      [w, d] = t.size,
      y = t.top - 0.02,
      along = w > d;
    k.c(soft(w, 0.035, d, 0.006), WOOD, [x, y, z]);
    for (const q of [-0.16, 0.16])
      k.c(box(along ? w : 0.004, 0.002, along ? 0.004 : d), 0x8f7650, [x + (along ? 0 : q), y + 0.019, z + (along ? q : 0)]);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        // legs lean outwards, black at the top
        const lx = x + a * (w / 2 - 0.16),
          lz = z + b * (d / 2 - 0.12),
          r = [b * (along ? 0.1 : 0.04), 0, -a * (along ? 0.04 : 0.1)];
        k.c(box(0.055, y - Y, 0.055), WOOD, [lx, (y + Y) / 2, lz], [-r[0], 0, -r[2]]);
        k.c(box(0.07, 0.09, 0.07), BLACK, [lx, y - 0.06, lz]);
      }
    k.c(box(0.1, 0.03, 0.05), BLACK, [x, t.top + 0.012, z]); // sockets in the middle of the table
    solid(x, z, w, d, t.top);
  }
  const pot = (x, z, y) => {
    k.c(cyl(0.2, 0.14, 0.72, 24), 0x8b7c6c, [x, y + 0.36, z]);
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        l = 0.42 + (i % 5) * 0.09;
      k.c(
        new THREE.ConeGeometry(0.05, l, 4, 1).translate(0, l / 2, 0).scale(1, 1, 0.35),
        [0x36612c, 0x447a35, 0x2e5426][i % 3],
        [x, y + 0.7, z],
        [0, a, 0.25 + (i % 6) * 0.15],
        { bottom: 0.7 },
      );
    }
    world.addCircle(...toWorld(x, z), 0.2, y + 1);
  };
  pot(-25.35, -12.0, 0.085);
  pot(-22.05, -12.72, 0.085);
  pot(-10.5, -14, Y);

  const chairs = instances(
    swivelChair(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    TABLES.work.flatMap((t) => t.seats).map(([x, z, a]) => ({ x, y: Y, z, yaw: a })),
  );
  root.add(k.build(), chairs);
  return { root, lit, light: [...toWorld(-17, -17), 2.5, 15, 15] };
}
