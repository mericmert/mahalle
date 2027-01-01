import * as THREE from 'three';
import { box, cyl, ball, soft, pill, part, fuse, instances } from '../core/geo.js';
import { Kit } from '../core/kit.js';
import { rng, damp } from '../core/mathx.js';
import { settle } from '../core/lod.js';
import { Shoppers } from '../actors/shoppers.js';
import { CollisionWorld } from '../core/collision.js';
import { draw, text, SANS } from './signs.js';
import { ORIGIN, STOREY, CLEAR, HALL, DOOR, UNITS, KIOSK, SCREENS, ground, ceiling, unitAt } from './mallPlan.js';
import { buildHall, finish } from './mallHall.js';
import { mallMaterials, glow } from './mallLight.js';
import { pack } from './mallPack.js';
import { mallSigns } from './mallSigns.js';
import { fitUnit } from './mallFit.js';

const { PI } = Math;
/** Local to world. */
export const mallAt = (x, z) => ({ x: ORIGIN.x + x, z: ORIGIN.z + z });
export const inMall = (p) => p.z > ORIGIN.z - 200;

/**
 * The inside of Brandium AVM: models, people, its own collision world, and the parts that move. The game side is game/mall.js.
 * It is large, so it is built in small steps: call prepare(ms) every frame until `ready`.
 */
export class MallInside {
  /** actors: from lod.js, for the people. after(root, people): called after every bit of work, with what stands so far. */
  constructor(scene, actors, after) {
    this.after = after;
    const root = (this.root = new THREE.Group()),
      world = (this.world = new CollisionWorld());
    this.M = mallMaterials();
    root.position.set(ORIGIN.x, ORIGIN.y, ORIGIN.z);
    world.terrain = (x, z, y) => ground(x - ORIGIN.x, z - ORIGIN.z, y - ORIGIN.y) + ORIGIN.y;
    world.ceiling = (x, z, y) => ceiling(x - ORIGIN.x, z - ORIGIN.z, y - ORIGIN.y) + ORIGIN.y;
    /** Something solid on floor f, h high. clear: the camera looks through it. */
    const hit = (x, z, w, d, yaw, f, h, { clear = false } = {}) => {
      const it = world.addBox(ORIGIN.x + x, ORIGIN.z + z, w, d, yaw, ORIGIN.y + f * STOREY + h);
      it.from = ORIGIN.y + f * STOREY - 0.05;
      it.clear = clear;
      return it;
    };
    hit.round = (x, z, r) => world.addCircle(ORIGIN.x + x, ORIGIN.z + z, r, ORIGIN.y + 40);
    this.people = new Shoppers(scene);
    this.screens = [];
    this.ready = false;
    this.cabin = 0;
    root.visible = false;
    scene.add(root);
    this.steps = this.#build(hit, actors);
  }
  *#build(hit, actors) {
    this.hall = buildHall(this.root, this.M, hit);
    yield;
    yield* this.shops(hit);
    this.street(hit);
    yield;
    this.extras(hit);
    yield;
    this.adverts(hit);
    yield* this.people.build(actors);
    settle(this.root);
    this.hall.lift.matrixAutoUpdate = true;
  }
  /** Work on it for about ms milliseconds. */
  prepare(ms) {
    const end = performance.now() + ms;
    while (!this.ready && performance.now() < end) this.ready = this.steps.next().done;
    this.after(
      this.root,
      this.people.all.map((q) => q.h.root),
    );
  }
  show(on) {
    this.root.visible = on;
    this.people.show(on);
  }
  /** Send the lift to floor f. */
  call(f) {
    this.cabin = f;
  }
  *shops(hit) {
    const { M, root } = this,
      signs = (this.signs = mallSigns(UNITS, KIOSK)),
      map = signs.texture(),
      pics = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1, 1, 1).multiplyScalar(0.95), transparent: true }),
      mirror = new THREE.MeshStandardMaterial({ color: 0xbfcace, roughness: 0.08, metalness: 0.9 }),
      lamps = new Map(),
      lampOf = (c) => {
        if (!lamps.has(c)) lamps.set(c, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.8) }));
        return lamps.get(c);
      },
      // One group per floor and quarter of the building, so that what is behind you is skipped. Each is finished before the
      // next is begun: their loose parts together take hundreds of megabytes.
      groups = new Map();
    this.pics = pics;
    for (const u of UNITS) {
      const key = `${u.f}${u.side}${u.side === 'n' || u.side === 's' ? Math.floor((u.at[0] + 36) / 24) : ''}`;
      groups.set(key, [...(groups.get(key) ?? []), u]);
    }
    for (const units of groups.values()) {
      const k = new Kit();
      for (const u of units) {
        this.#unit(u, k, { hit, pics, mirror, lampOf });
        yield;
      }
      root.add(pack(finish(k, M.tint, false)));
      yield;
    }
  }
  /** One shop, added to the kit k. */
  #unit(u, k, { hit, pics, mirror, lampOf }) {
    const { M, signs } = this,
      local = new Kit(),
      y = u.f * STOREY;
    fitUnit({
      u,
      w: u.w,
      d: u.d,
      M,
      r: rng(1000 + u.id * 17),
      c: (geo, col, p, r) => local.c(geo, col, p, r),
      add: (mat, geo, p, r) => local.add(mat, geo, p, r),
      glass: (geo, p, r) => local.add(M.glass, geo, p, r),
      mirror: (geo, p, r) => local.add(mirror, geo, p, r),
      lamp: (geo, p, c = 0xfff1d8, r) => local.add(lampOf(c), geo, p, r),
      pic: (key2, w, h, p, r) => local.add(pics, signs.quad(key2, w, h), p, r),
      hit: (x, z, w, d, h, yaw = 0) => {
        const q = unitAt(u, x, z);
        hit(q.x, q.z, w, d, u.yaw + yaw, u.f, h);
      },
    });
    const m = new THREE.Matrix4().makeRotationY(u.yaw).setPosition(u.at[0], y, u.at[1]);
    for (const g of local.tint) k.tint.push(g.applyMatrix4(m));
    for (const [mat, list] of local.maps) {
      if (!k.maps.has(mat)) k.maps.set(mat, []);
      for (const g of list) k.maps.get(mat).push(g.applyMatrix4(m));
    }
  }
  /** The corridor to the street door. */
  street(hit) {
    const k = new Kit(),
      { M, root, signs } = this,
      x1 = DOOR.x,
      h = DOOR.half;
    for (const s of [-1, 1]) {
      k.c(box(8, CLEAR, 0.12), 0xefe9de, [x1 - 4, CLEAR / 2, s * h]);
      hit(x1 - 4, s * (h + 0.05), 8.2, 0.2, 0, 0, CLEAR);
      for (let i = 0; i < 2; i++)
        k.add(
          this.pics,
          signs.quad(`poster${i + (s > 0 ? 2 : 0)}`, 1.5, 2.25),
          [x1 - 6 + i * 3, 1.7, s * (h - 0.08)],
          [0, s > 0 ? PI : 0, 0],
        );
    }
    hit(x1 + 0.3, 0, 0.6, 2 * h + 1, 0, 0, CLEAR);
    k.add(M.day, box(0.04, 3.1, 2 * h), [x1 - 0.05, 1.55, 0]);
    k.c(box(0.2, CLEAR - 3.1, 2 * h), 0x3a3e41, [x1 - 0.1, (CLEAR + 3.1) / 2, 0]);
    for (let i = -4; i <= 4; i++) k.c(box(0.1, 3.1, i % 2 ? 0.05 : 0.09), 0x24282b, [x1 - 0.1, 1.55, i * (h / 4)]);
    k.c(box(0.1, 0.08, 2 * h), 0x24282b, [x1 - 0.1, 2.35, 0]);
    k.add(this.pics, signs.quad('exit', 1.6, 0.4), [HALL.x - 0.05, CLEAR - 0.5, 0], [0, -PI / 2, 0]);
    k.c(box(0.06, 0.5, 1.7), 0x0c5f34, [HALL.x, CLEAR - 0.5, 0]);
    k.c(soft(2.6, 0.02, 2 * h - 1.4, 0.008), 0x3b3f42, [x1 - 1.9, 0.012, 0]);
    // The outer walls: unseen from inside, but they keep the sun out of the shops.
    for (const s of [-1, 1]) {
      k.c(box(90, 21, 0.3), 0x8d9396, [0, 5, s * 21.6]);
      k.c(box(0.3, 21, 43), 0x8d9396, [s * 44.7, 5, 0]);
    }
    root.add(finish(k, M.tint));
  }
  /** Stands, palms, trolleys, bins. From the photos; exact places are guesses. */
  extras(hit) {
    const k = new Kit(),
      { M, root, signs } = this,
      r = rng(88);
    for (const q of KIOSK) {
      const y = q.f * STOREY,
        bg = new THREE.Color(q.bg).getHex(),
        at = (x, up, z) => [q.x + x, y + up, q.z + z];
      if (q.kind === 'train') {
        // the red and black steam engine that sells corn
        k.c(pill(0.62, 1.7, 30).rotateZ(PI / 2), 0xc21d1d, at(0.5, 1.15, 0));
        k.c(soft(1.3, 1.9, 1.5, 0.06), 0x1c1d1f, at(-1.05, 1.35, 0));
        k.c(soft(1.6, 0.12, 1.8, 0.04), 0xc21d1d, at(-1.05, 2.36, 0));
        k.c(cyl(0.13, 0.17, 0.7, 24), 0x1c1d1f, at(1.1, 2.0, 0));
        k.c(cyl(0.24, 0.15, 0.2, 24), 0xd9a93c, at(1.1, 2.4, 0));
        k.c(ball(0.17, 18), 0xd9a93c, at(0.35, 1.8, 0));
        k.c(soft(3.3, 0.16, 1.3, 0.04), 0x1c1d1f, at(-0.05, 0.52, 0));
        for (const x of [-1.2, -0.1, 0.95])
          for (const s of [-1, 1]) {
            k.c(new THREE.TorusGeometry(0.36, 0.06, 12, 34), 0xc21d1d, at(x, 0.42, s * 0.72));
            for (let i = 0; i < 4; i++) k.c(box(0.05, 0.66, 0.04), 0xd9a93c, at(x, 0.42, s * 0.72), [0, 0, (i * PI) / 4]);
          }
        for (const s of [-1, 1])
          k.add(this.pics, signs.quad(q.name, 1.25, 0.31), at(-1.05, 1.95, s * 0.765), [0, s > 0 ? 0 : PI, 0]);
        hit(q.x, q.z, 3.6, 1.6, 0, q.f, 2.4);
        continue;
      }
      // an island counter with a canopy
      for (const s of [-1, 1]) {
        k.c(soft(3, 1, 0.5, 0.03), bg, at(0, 0.5, s * 0.95));
        k.c(soft(0.5, 1, 1.5, 0.03), bg, at(s * 1.25, 0.5, 0));
        k.c(soft(3.1, 0.05, 0.6, 0.02), 0xefebe2, at(0, 1.02, s * 0.95));
        k.add(this.pics, signs.quad(q.name, 2.2, 0.55), at(0, 2.72, s * 1.27), [0, s > 0 ? 0 : PI, 0]);
        k.add(M.cove, box(2.9, 0.03, 0.04), at(0, 2.38, s * 1.2));
        for (const x of [-1.42, 1.42]) k.c(box(0.07, 2.4, 0.07), 0x2b2e31, at(x, 1.2, s * 1.15));
        for (let i = 0; i < 9; i++) {
          const x = -1.2 + i * 0.3;
          if (q.kind === 'phones') {
            k.c(soft(0.09, 0.17, 0.012, 0.005), [0x15181b, 0xe9e4da, 0x7a2f58, 0x1f6fd0][i % 4], at(x, 1.13, s * 0.98), [
              -s * 0.5,
              0,
              0,
            ]);
          } else {
            k.c(
              i % 2 ? ball(0.07, 14) : soft(0.14, 0.09, 0.14, 0.03),
              [0x6b3a1e, 0xf1e1bd, 0xd8a04a][i % 3],
              at(x, 1.1, s * 0.95),
            );
          }
        }
      }
      k.c(soft(3.1, 0.62, 2.5, 0.05), bg, at(0, 2.72, 0));
      hit(q.x, q.z, 3.1, 2.5, 0, q.f, 1.2);
    }
    // Palms in dark pots
    for (const [f, x, z] of [
      [-1, -20.4, 6.8],
      [-1, 10, -6.6],
      [-1, 22.6, -7],
      [-1, 22.6, 7],
      [0, 34.4, 12.4],
      [0, 34.4, -12.4],
      [0, -34.6, 12.6],
      [1, 34.4, 12.4],
      [1, -34.6, -12.6],
      [2, 22.8, 12.4],
      [2, -34.6, 12.6],
    ]) {
      const y = f * STOREY;
      k.c(cyl(0.44, 0.32, 0.7, 30), 0x2b2e31, [x, y + 0.35, z]);
      k.c(cyl(0.4, 0.4, 0.04, 30), 0x4a3423, [x, y + 0.69, z]);
      for (let i = 0; i < 7; i++)
        k.c(cyl(0.06 - i * 0.004, 0.066 - i * 0.004, 0.24, 14), i % 2 ? 0x7d6547 : 0x8f7552, [
          x + i * 0.006,
          y + 0.8 + i * 0.23,
          z,
        ]);
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4,
          up = 0.9 - (i % 5) * 0.24;
        for (let j = 0; j < 5; j++) {
          // a frond bends over along its length
          const t = j / 5,
            d = 0.12 + t * 1.1,
            h = 2.4 + Math.sin(up) * d * 1.1 - t * t * 0.9;
          k.c(
            box(0.3 * (1 - t * 0.72), 0.008, 0.27),
            j % 2 ? 0x3f7a45 : 0x4f8a4c,
            [x + Math.sin(a) * d, y + h, z + Math.cos(a) * d],
            [up * 0.4 - 0.2 + t * 1.1, a, 0],
          );
        }
      }
      hit(x, z, 0.7, 0.7, 0, f, 1);
    }
    // Recycling bins with coloured lids
    for (const [f, x, z] of [
      [-1, 33.9, -10.6],
      [0, 33.9, 9.9],
      [1, -33.9, 9.9],
      [2, 33.6, 9.9],
    ]) {
      k.c(soft(0.55, 1.05, 2, 0.03), 0xbfc5c8, [x, f * STOREY + 0.53, z]);
      [0xf2c230, 0x1f6fd0, 0x6b7073, 0x3f9a4a].forEach((c, i) =>
        k.c(soft(0.56, 0.1, 0.42, 0.03), c, [x, f * STOREY + 1.1, z - 0.72 + i * 0.48]),
      );
      hit(x, z, 0.6, 2.05, 0, f, 1.15);
    }
    // The children's sand pool on the lower square
    {
      const [x, z, y] = [14.5, 0, -STOREY];
      k.c(cyl(2.5, 2.5, 0.16, 54), 0xe3c88f, [x, y + 0.08, z]);
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * 2 * PI;
        k.c(
          soft(0.5, 0.6, 0.07, 0.025),
          [0xd6202a, 0xf2b632, 0x1f6fd0, 0x3f9a4a][i % 4],
          [x + Math.sin(a) * 2.58, y + 0.3, z + Math.cos(a) * 2.58],
          [0, a, 0],
        );
      }
      for (let i = 0; i < 9; i++)
        k.c(
          cyl(0.11, 0.08, 0.17, 18),
          [0xd6202a, 0x1f6fd0, 0xf2b632][i % 3],
          [x + Math.cos(i * 2.4) * (0.5 + (i % 3) * 0.6), y + 0.24, z + Math.sin(i * 2.4) * (0.5 + (i % 3) * 0.6)],
          [i % 2 ? 1.3 : 0, i, 0],
        );
      for (const [a, b, h] of [
        [0.3, 0.4, 0.28],
        [-0.8, -0.5, 0.2],
        [0.9, -0.9, 0.17],
      ])
        k.c(new THREE.ConeGeometry(0.42, h * 2, 26), 0xdcbf84, [x + a, y + 0.16 + h * 0.7, z + b]);
      hit(x, z, 4.6, 4.6, 0, -1, 0.62);
      hit(x, z, 4.6, 4.6, PI / 4, -1, 0.62);
    }
    // Floor grilles, and rope posts round the raffle car
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * PI,
        x = -28 + Math.sin(a) * 3.1,
        z = Math.cos(a) * 3.1;
      k.c(cyl(0.03, 0.03, 0.95, 12), 0xd0b069, [x, -STOREY + 0.48, z]);
      k.c(cyl(0.16, 0.17, 0.03, 24), 0xd0b069, [x, -STOREY + 0.015, z]);
      k.c(ball(0.05, 14), 0xd0b069, [x, -STOREY + 0.98, z]);
      const b = a + PI / 8;
      k.c(
        new THREE.TorusGeometry(1.5, 0.022, 8, 18, 0.82).rotateZ(-PI / 2 - 0.41).translate(0, 1.5, 0),
        0x8c1a1f,
        [-28 + Math.sin(b) * 2.87, -STOREY + 0.72, Math.cos(b) * 2.87],
        [0, b, 0],
      );
    }
    k.c(cyl(2.55, 2.6, 0.14, 60), 0xd8121b, [-28, -STOREY + 0.07, 0]);
    hit(-28, 0, 4.5, 4.5, 0, -1, 1.5);
    hit(-28, 0, 4.5, 4.5, PI / 4, -1, 1.5);
    root.add(finish(k, M.tint));
    // Red trolleys in front of anpa gross
    const wires = [],
      bar = (w, h, d, p, c = 0xaab0b3, rot) => wires.push(part(box(w, h, d), c, { p, r: rot }));
    for (let i = 0; i <= 6; i++) {
      bar(0.006, 0.42, 0.006, [-0.25, 0.72, -0.4 + i * 0.13]);
      bar(0.006, 0.42, 0.006, [0.25, 0.72, -0.4 + i * 0.13]);
      bar(0.5, 0.006, 0.006, [0, 0.52, -0.4 + i * 0.13]);
    }
    for (const y of [0.52, 0.66, 0.8, 0.93]) for (const s of [-1, 1]) bar(0.008, 0.008, 0.8, [s * 0.25, y, 0]);
    for (const y of [0.6, 0.76, 0.93]) bar(0.5, 0.008, 0.008, [0, y, 0.4]);
    for (const s of [-1, 1]) {
      bar(0.02, 0.02, 0.85, [s * 0.24, 0.24, 0], 0x8d9396);
      bar(0.02, 0.36, 0.02, [s * 0.24, 0.38, -0.36], 0x8d9396, [0.2, 0, 0]);
      for (const z of [-0.38, 0.38])
        wires.push(part(cyl(0.055, 0.055, 0.03, 16).rotateZ(PI / 2), 0x1c1d1f, { p: [s * 0.24, 0.08, z] }));
    }
    wires.push(part(cyl(0.018, 0.018, 0.54, 12).rotateZ(PI / 2), 0xd8121b, { p: [0, 1.0, -0.46] }));
    wires.push(part(soft(0.5, 0.1, 0.03, 0.01), 0xd8121b, { p: [0, 0.9, 0.42] }));
    const list = [];
    for (const z of [-11.6, -10.7, 10.7, 11.6])
      for (let i = 0; i < 9; i++) list.push({ x: -34.6 + i * 0.27, y: -STOREY, z: z + (r() - 0.5) * 0.02, yaw: PI / 2 });
    root.add(instances(fuse(wires), M.gloss, list, { cast: false }));
    for (const z of [-11.15, 11.15]) hit(-33.5, z, 3.1, 1.6, 0, -1, 1.05);
  }
  /** ZİFİR's advertising screens: red until you take them over. */
  adverts(hit) {
    const face = (mine) =>
      draw(360, 640, (g, w, h) => {
        const q = g.createLinearGradient(0, 0, 0, h);
        for (const [i, c] of (mine ? ['#06332e', '#0c8f80', '#06332e'] : ['#16050a', '#8c0f18', '#16050a']).entries())
          q.addColorStop(i / 2, c);
        g.fillStyle = q;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = mine ? '#7dfbe4' : '#ff5a45';
        g.lineWidth = 9;
        g.beginPath();
        g.ellipse(w / 2, h * 0.36, 112, mine ? 92 : 62, 0, 0, 7);
        g.stroke();
        g.fillStyle = g.strokeStyle;
        g.beginPath();
        if (mine) {
          g.arc(w / 2 - 38, h * 0.34, 11, 0, 7);
          g.arc(w / 2 + 38, h * 0.34, 11, 0, 7);
          g.fill();
          g.beginPath();
          g.arc(w / 2, h * 0.37, 48, 0.3, Math.PI - 0.3);
          g.stroke();
        } else {
          g.arc(w / 2, h * 0.36, 32, 0, 7);
          g.fill();
        }
        text(g, mine ? 'MELİH BURADAYDI' : 'ZİFİR SENİ', w / 2, h * 0.66, 42, '#fff', SANS, { max: w - 30 });
        text(g, mine ? 'Nefes al, gez, gülümse' : 'GÖRÜYOR', w / 2, h * 0.74, mine ? 28 : 46, '#fff', SANS, { max: w - 30 });
      });
    this.faces = [false, true].map((m) => new THREE.MeshBasicMaterial({ map: face(m) }));
    this.screens = SCREENS.map((s) => {
      const k = new Kit(),
        g = new THREE.Group();
      k.c(soft(1.1, 2.1, 0.2, 0.05), 0x17191b, [0, 1.15, 0]);
      k.c(soft(1.3, 0.08, 0.5, 0.03), 0x2b2e31, [0, 0.04, 0]);
      g.add(finish(k, this.M.tint));
      const f = [0, PI].map((a) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.74), this.faces[0]);
        m.position.set(0, 1.2, a ? -0.106 : 0.106);
        m.rotation.y = a;
        g.add(m);
        return m;
      });
      g.position.set(s.x, s.f * STOREY, s.z);
      g.rotation.y = s.yaw;
      this.root.add(g);
      hit(s.x, s.z, 1.2, 0.36, s.yaw, s.f, 2.2);
      return { ...s, show: (mine) => f.forEach((m) => (m.material = this.faces[mine ? 1 : 0])) };
    });
  }
  /** night: 0 to 1. */
  light(night) {
    glow.value = 0.5 + 0.12 * night;
    this.M.day.color.set(0xe9f2f6).multiplyScalar(1.15 * (1 - night) + 0.07);
  }
  update(dt, t) {
    this.hall.update(t);
    const { lift } = this.hall;
    lift.position.y = damp(lift.position.y, this.cabin * STOREY, 1.6, dt);
  }
}
