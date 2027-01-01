import * as THREE from 'three';
import { box, cyl, soft, pill, part, fuse } from '../core/geo.js';
import { Cat } from '../actors/cats.js';
import { BLOCKS, heightOf } from './residence.js';
import { buildRooms } from './flatRooms.js';
import { textSign } from './textures.js';

/**
 * Your flat on the roof of R1, with a terrace over the garden. INVENTED: the block is real, everything inside is a placeholder.
 * Local metres: x along the long side of the tower, z towards the terrace and Kayisdagi Caddesi, 0, 0 in the middle of the rooms.
 * The rooms and what stands in them from the start: flatRooms.js. Furniture from the shop (`shop` below) appears once bought.
 */
const ID = 'w866790444',
  B = BLOCKS[ID],
  L = Math.hypot(...B.u),
  U = B.u.map((q) => q / L),
  A = Math.atan2(-U[1], U[0]),
  CX = B.c[0] + U[0] * B.W * 0.22,
  CZ = B.c[1] + U[1] * B.W * 0.22;
/** W, D: half the size of the rooms; T: where the terrace ends; H: height of the ceiling. */
export const FLAT = { y: heightOf(ID) - 0.94, W: 7.6, D: 6.2, T: 11.4, H: 2.9 };
/** Local to world. */
export const flatAt = (x, z) => ({ x: CX + Math.cos(A) * x + Math.sin(A) * z, z: CZ - Math.sin(A) * x + Math.cos(A) * z });
const toLocal = (X, Z) => [(X - CX) * Math.cos(A) - (Z - CZ) * Math.sin(A), (X - CX) * Math.sin(A) + (Z - CZ) * Math.cos(A)];
export const flatYaw = (y) => y + A;
export const inFlat = (p) => {
  const [x, z] = toLocal(p.x, p.z);
  return p.y > FLAT.y - 2 && Math.abs(x) < FLAT.W && z > -FLAT.D && z < FLAT.T;
};
/** In the rooms rather than on the terrace. */
export const underRoof = (x, z) => {
  const [a, b] = toLocal(x, z);
  return Math.abs(a) < FLAT.W + 0.2 && Math.abs(b) < FLAT.D + 0.25;
};
/** Where things are, in local metres: the game needs them for E. */
export const FLAT_SPOTS = {
  door: [-6.8, -1.9],
  bed: [4.9, -3.3],
  desk: [-2.1, -4.6],
  shower: [-5.95, -5.25],
  sink: [-4.75, -5.15],
  fridge: [-6.35, 0.95],
  water: [-6.35, 2.15],
  toast: [-6.35, 3.2],
  kettle: [-6.35, 4.2],
  coffee: [-6.35, 5.2],
  music: [6.9, -0.35],
  tv: [4.4, -0.35],
  lights: [1.05, -1.7],
  plants: [0.2, 10.2],
  scope: [6.5, 10.1],
  cat: [6.7, 5.2],
};
/** Places to sit. sit: height of the feet above the floor; up: where you stand afterwards; tv: the television is in view. */
export const FLAT_SEATS = [
  { at: [3.75, 2.5], yaw: Math.PI, sit: 0.02, up: [2.4, 1.9], tv: true, text: 'Koltuğa otur' },
  { at: [5.05, 2.5], yaw: Math.PI, sit: 0.02, up: [5.4, 1.75], tv: true, text: 'Koltuğa otur' },
  { at: [2.2, 1.05], yaw: 2.3, sit: 0.02, up: [1.2, 1.7], tv: true, text: 'Koltuğa otur' },
  { at: [-2.9, 4.35], yaw: Math.PI, sit: 0.03, up: [-3.6, 4.8], text: 'Masaya otur' },
  { at: [-1.9, 4.35], yaw: Math.PI, sit: 0.03, up: [-1.15, 4.8], text: 'Masaya otur' },
  { at: [-2.9, 2.45], yaw: 0, sit: 0.03, up: [-3.6, 1.9], text: 'Masaya otur' },
  { at: [-1.9, 2.45], yaw: 0, sit: 0.03, up: [-1.15, 1.9], text: 'Masaya otur' },
  { at: [2.7, 8.5], yaw: 0, sit: -0.08, up: [1.75, 8.5], text: 'Şezlonga otur' },
  { at: [4.4, 8.5], yaw: 0, sit: -0.08, up: [5.35, 8.5], text: 'Şezlonga otur' },
  { at: [-5.9, 9.0], yaw: 0, sit: 0.05, up: [-4.1, 8.1], tub: true, text: 'Jakuziye gir' },
];

export class Flat {
  constructor(world, scene) {
    this.root = new THREE.Group();
    this.root.position.set(CX, FLAT.y, CZ);
    this.root.rotation.y = A;
    this.root.visible = false;
    this.parts = {};
    this.solid = {};
    this.world = world;
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.4 }),
      lit = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }),
      add = (geo, mat, to = this.root) => {
        const m = new THREE.Mesh(geo, mat);
        m.receiveShadow = m.castShadow = true;
        to.add(m);
        return m;
      };
    this.rooms = buildRooms(this);
    this.shop(add, { solid, cloth, gloss, lit });
    scene.add(this.root);
  }
  /** Something you bump into, h metres high. `from` keeps it out of the way of everything below. */
  collider(x, z, w, d, h) {
    const q = flatAt(x, z),
      it = this.world.addBox(q.x, q.z, w, d, A, FLAT.y + h);
    it.from = FLAT.y - 0.2;
    it.top = it.h;
    return it;
  }
  /** Everything that can be bought, one group each. Ids as in data/operations.js. */
  shop(add, { solid, cloth, gloss, lit }) {
    const { W, D } = FLAT,
      group = (id) => {
        const g = (this.parts[id] = new THREE.Group());
        this.root.add(g);
        return g;
      },
      wood = 0x8a6242;
    add(
      fuse(
        [
          [-3.1, -3.4, 0.9],
          [7.05, 3.4, 1.15],
          [2.1, 5.7, 1],
          [7.1, -1.9, 0.9],
        ].flatMap(([x, z, k]) => [
          part(cyl(0.2 * k, 0.15 * k, 0.36 * k, 28), 0xc4764f, { p: [x, 0.18 * k, z] }),
          ...Array.from({ length: 16 }, (_, i) => {
            const a = i * 2.4,
              t = 0.35 + (i % 5) * 0.14;
            return part(pill(0.045 * k, 0.62 * k, 8), i % 3 ? 0x3f7a45 : 0x5c9a52, {
              p: [x + Math.sin(a) * 0.2 * k, (0.62 + (i % 4) * 0.12) * k, z + Math.cos(a) * 0.2 * k],
              r: [Math.cos(a) * t, 0, -Math.sin(a) * t],
              s: [1, 1, 0.35],
            });
          }),
        ]),
      ),
      cloth,
      group('home-plant'),
    );
    add(
      fuse([
        part(soft(3.9, 0.02, 2.5, 0.008), 0x7c2f2b, { p: [4.4, 0.012, 1.1] }),
        part(soft(3.6, 0.02, 2.2, 0.008), 0xd9c7a2, { p: [4.4, 0.016, 1.1] }),
        part(soft(3.2, 0.02, 1.8, 0.008), 0x23484e, { p: [4.4, 0.02, 1.1] }),
        ...[-1, 0, 1].map((i) => part(cyl(0.34, 0.34, 0.02, 4), 0xc98a3f, { p: [4.4 + i * 0.95, 0.025, 1.1] })),
      ]),
      cloth,
      group('home-rug'),
    );
    const cat = group('home-cat'),
      [cx, cz] = FLAT_SPOTS.cat;
    add(
      new THREE.TorusGeometry(0.28, 0.1, 14, 40).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9a8a78, roughness: 1 }),
      cat,
    ).position.set(cx, 0.1, cz);
    add(cyl(0.27, 0.27, 0.06, 30), new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 1 }), cat).position.set(
      cx,
      0.04,
      cz,
    );
    this.cat = new Cat({ name: 'Duman', x: cx, z: cz, coat: 0x8b8f96 });
    this.cat.root.position.y = 0.05;
    cat.add(this.cat.root);
    const books = [0xb3262a, 0x1f5f6b, 0xe0a63a, 0x38503f, 0xe7dfcf, 0x5a3d6b, 0x2c3e66, 0xc9682f],
      bx = 0.4;
    add(
      fuse([
        ...[0.04, 0.5, 0.96, 1.42, 1.88].map((y) => part(box(2, 0.035, 0.3), wood, { p: [bx, y, -D + 0.24] })),
        ...[-0.98, 0, 0.98].map((x) => part(box(0.035, 1.9, 0.3), wood, { p: [bx + x, 0.95, -D + 0.24] })),
        ...Array.from({ length: 68 }, (_, i) => {
          const row = Math.floor(i / 17),
            h = 0.27 + ((i * 7) % 5) * 0.022;
          return part(box(0.07 + (i % 3) * 0.015, h, 0.2), books[(i * 5) % 8], {
            p: [bx - 0.9 + (i % 17) * 0.112, 0.06 + row * 0.46 + h / 2, -D + 0.25],
          });
        }),
      ]),
      solid,
      group('home-books'),
    );
    this.solid['home-books'] = [this.collider(bx, -D + 0.24, 2.05, 0.4, 1.95)];
    const mz = FLAT_SPOTS.coffee[1];
    add(
      fuse([
        part(soft(0.36, 0.4, 0.3, 0.03), 0xb3262a, { p: [-W + 0.38, 1.13, mz] }),
        part(soft(0.38, 0.05, 0.34, 0.015), 0xd7dadc, { p: [-W + 0.4, 1.35, mz] }),
        part(soft(0.2, 0.03, 0.26, 0.01), 0x202427, { p: [-W + 0.6, 0.95, mz] }),
        part(cyl(0.035, 0.035, 0.07, 20), 0xd7dadc, { p: [-W + 0.58, 1.18, mz] }),
        part(cyl(0.035, 0.028, 0.075, 20), 0xf4f2ec, { p: [-W + 0.6, 1.0, mz] }),
      ]),
      gloss,
      group('home-coffee'),
    );
    // The corner sofa takes the place of the small one
    add(
      fuse([
        part(soft(3.3, 0.34, 0.95, 0.1), 0x59686a, { p: [4.4, 0.3, 2.68] }),
        part(soft(3.3, 0.5, 0.26, 0.1), 0x4e5c5e, { p: [4.4, 0.62, 3.06] }),
        part(soft(0.9, 0.34, 1.7, 0.1), 0x59686a, { p: [6.45, 0.3, 2.3] }),
        part(soft(0.26, 0.5, 1.7, 0.1), 0x4e5c5e, { p: [6.8, 0.62, 2.3] }),
        part(soft(1, 0.5, 0.26, 0.1), 0x4e5c5e, { p: [6.4, 0.62, 3.06] }),
        part(soft(0.26, 0.42, 0.95, 0.1), 0x4e5c5e, { p: [2.72, 0.5, 2.68] }),
        part(soft(0.44, 0.42, 0.14, 0.06), 0xd9963f, { p: [3.1, 0.66, 2.82], r: [0.2, 0.3, 0.1] }),
        part(soft(0.44, 0.42, 0.14, 0.06), 0xe7dfcf, { p: [6.35, 0.66, 2.82], r: [0.2, -0.3, 0] }),
      ]),
      cloth,
      group('home-sofa'),
    );
    this.solid['home-sofa'] = [this.collider(6.45, 2.2, 0.95, 1.8, 0.85), this.collider(2.72, 2.68, 0.3, 0.95, 0.7)];
    const screens = group('home-screens');
    for (const q of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(-2.1 + q * 0.7, 1.06, -D + 0.42);
      g.rotation.y = -q * 0.38;
      screens.add(g);
      add(
        fuse([part(soft(0.68, 0.4, 0.03, 0.01), 0x101315), part(box(0.05, 0.14, 0.03), 0x101315, { p: [0, -0.24, -0.03] })]),
        gloss,
        g,
      );
      add(fuse([part(box(0.62, 0.35, 0.01), 0xffffff, { p: [0, 0, 0.02] })]), lit(q < 0 ? 0xff5a45 : 0xf2a541, 0.5), g);
    }
    const map = textSign('MAHALLE', { bg: '#101416', fg: '#5ff5da', w: 1024, h: 256, font: 170 }),
      sign = add(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map }), group('home-neon'));
    sign.position.set(4.9, 2.05, -D + 0.09);
    const [sx, sz] = [FLAT_SPOTS.scope[0], FLAT_SPOTS.scope[1] + 0.4];
    add(
      fuse([
        ...[0, 1, 2].map((i) =>
          part(cyl(0.018, 0.018, 1.15, 12), 0x8a6242, {
            p: [sx + Math.sin(i * 2.09) * 0.2, 0.55, sz + Math.cos(i * 2.09) * 0.2],
            r: [-Math.cos(i * 2.09) * 0.35, 0, Math.sin(i * 2.09) * 0.35],
          }),
        ),
        part(cyl(0.06, 0.075, 0.95, 28), 0xe9e7e1, { p: [sx, 1.24, sz + 0.1], r: [Math.PI / 2 - 0.1, 0, 0] }),
        part(cyl(0.085, 0.085, 0.14, 28), 0x23484e, { p: [sx, 1.2, sz + 0.52], r: [Math.PI / 2 - 0.1, 0, 0] }),
        part(cyl(0.03, 0.03, 0.16, 20), 0x1a1d1f, { p: [sx, 1.3, sz - 0.42], r: [Math.PI / 2 - 0.1, 0, 0] }),
      ]),
      gloss,
      group('home-scope'),
    );
  }
  /** Show what is owned. */
  furnish(owned) {
    for (const [id, g] of Object.entries(this.parts)) g.visible = owned.includes(id);
    for (const [id, list] of Object.entries(this.solid)) for (const it of list) it.h = owned.includes(id) ? it.top : -999;
    this.rooms.sofa.visible = !owned.includes('home-sofa');
  }
  update(dt, pos) {
    if (!this.root.visible) return;
    this.rooms.update(dt);
    if (!this.parts['home-cat'].visible) return;
    const [x, z] = toLocal(pos.x, pos.z);
    this.cat.update(dt, { x, z });
  }
}
