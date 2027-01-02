import * as THREE from 'three';
import { box, cyl, ball, instances, fuse, part, soft, slab } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { rng, signedArea } from '../core/mathx.js';
import { PODIUM_ID } from '../data/places.js';
import { toWorld, toLocal } from './cafeMap.js';
import { buildTennis } from './tennis.js';
import { buildFlag } from './flag.js';
import * as S from './signs.js';
import { hedgeMesh, crown } from './plants.js';
import { groundMat } from './surfaces.js';
import { surface, tone } from './photos.js';

/**
 * Brandium AVM from the street, and what stands around it.
 * Seen in public photos (Street View Feb 2026, visitor photos 2025-26, satellite view):
 * the order of bays, signs and colours on the Dudullu Caddesi side, the glass corner,
 * the salmon podium, the two roof domes, bus stop, low wall, valet booth, planters.
 * Heights were worked out from the photos (+-1 m). Bay widths are ESTIMATES, and the
 * sides facing the courtyard and Karaca Sokagi were NOT seen: they keep generic panels.
 */
/** Local frame of a wall: +x runs from a to b, which is left to right for someone facing it; +z points at them. */
export function frame(a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / l,
    uz = (b[1] - a[1]) / l,
    yaw = Math.atan2(-uz, ux),
    nx = Math.sin(yaw),
    nz = Math.cos(yaw);
  return { a, l, yaw, at: (x, z) => [a[0] + ux * x + nx * z, a[1] + uz * x + nz * z] };
}
const place = (kit, f, o) => {
  const g = kit.build(o);
  g.position.set(f.a[0], 0, f.a[1]);
  g.rotation.y = f.yaw;
  return g;
};

const DARK = 0x2b2e32;

export const SE = frame([37, 86], [75, 51]),
  GLASS = frame([75, 51], [90, 68]),
  NE = frame([90, 68], [156, 13]),
  STREET = frame([72, 99], [145, 44]);
/** Mall edges drawn here instead of by the generic extruder. */
export const drawnHere = (a, b) => {
  const near = (p) =>
    [
      [37, 86],
      [75, 51],
      [82, 60],
      [90, 68],
      [156, 13],
    ].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.2);
  return near(a) && near(b);
};

/** The podium's mapped outline with WorkInn taken out of it, so you can walk in there. */
const PODIUM_SOLID = [
  [-26.3, -36.4],
  [-20.6, -36.7],
  [-21.4, -38.8],
  [-5.1, -38.7],
  [-5.1, -37.3],
  [0.6, -36.1],
  [0.8, -15.6],
  [-5.6, -14.6],
  [-5.5, -13.2],
  [-10, -13.2],
  [-10, -20.5],
  [-21.5, -20.5],
  [-21.5, -27],
  [-26, -27],
  [-26, -15.6],
  [-27.5, -15.9],
].map(([x, z]) => toWorld(x, z));
/** Podium walls that run through the café or WorkInn start above their roofs. */
const behindCafe = (...pts) =>
  pts.every(([x, z]) => {
    const [u, v] = toLocal(x, z);
    return u < -5 && v > -16.5;
  });

export function buildMall(list, net, world) {
  let courtEdge;
  const root = new THREE.Group(),
    glows = [],
    parked = [],
    r = rng(515),
    park = (f, x, z, a, color, y) => {
      const [wx, wz] = f.at(x, z);
      parked.push({ x: wx, z: wz, y, yaw: f.yaw + a, color });
    };
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...o }),
    lamp = (map, day, night, o = {}) => {
      const m = new THREE.MeshStandardMaterial({
        map,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: day,
        roughness: 0.6,
        ...o,
      });
      glows.push([m, day, night]);
      return m;
    };
  const pane = (map) => {
    const m = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.14,
      metalness: 0.25,
      emissive: 0xffd9a0,
      emissiveMap: map,
      emissiveIntensity: 0,
    });
    glows.push([m, 0, 0.8]);
    return m;
  };
  const M = {
    taupe: std(S.panelWall('#a3988a', 'rgba(60,50,42,.35)', 2, 4, 3)),
    pale: std(S.panelWall('#d9d6cc', 'rgba(70,70,66,.28)', 4, 4, 4)),
    salmon: std(S.panelWall('#c98d7e', 'rgba(90,40,34,.3)', 4, 4, 5)),
    cap: std(S.stripes('#a3988a', '#d8cfc0')),
    pink: std(S.stripes('#c98d7e', '#eee6dd')),
    win: pane(S.gridWindow(4, 3)),
    wide: pane(S.gridWindow(6, 3)),
    band: pane(S.gridWindow(8, 2, 14)),
    curtain: (() => {
      const map = S.curtain();
      const m = new THREE.MeshStandardMaterial({
        map,
        color: 0xffffff,
        roughness: 0.07,
        metalness: 0.35,
        emissive: 0x8fa6b8,
        emissiveMap: map,
        emissiveIntensity: 0,
      });
      glows.push([m, 0.16, 0.34]);
      return m;
    })(),
    gold: lamp(
      S.lettering('BRANDIUM', '#c8924a', { font: '"Times New Roman",serif', h: 240, size: 250, spacing: '6px' }),
      0.3,
      1.5,
      { transparent: true, metalness: 0.4 },
    ),
    anpa: lamp(S.anpa(), 0.05, 0.75),
    mac: lamp(S.macOne(), 0.05, 0.9),
    noex: lamp(S.noExcuses(), 0.05, 0.8),
    arma: lamp(S.armalife(), 0.05, 0.9),
    ebe: lamp(S.ebebek(), 0.05, 0.9),
    mm: lamp(S.mediaPoster(), 0.05, 0.7),
    koc: lamp(S.koctas(), 0.05, 0.8, { transparent: true }),
    ecz: lamp(S.eczane(), 0.15, 1.3),
    eS: lamp(S.eSign(), 0.15, 1.1),
    kia: lamp(S.kia(), 0.1, 1.0),
    macro: lamp(S.lettering('macrocenter', '#fff', { bg: '#3f4447', font: S.SANS, size: 110, spacing: '0px' }), 0.05, 0.9),
    keyvan: lamp(
      S.board((g, w, h) => {
        g.fillStyle = '#1f2226';
        g.fillRect(0, 0, w, h);
        S.text(g, 'KEYVAN', w / 2, h * 0.4, 78, '#e9dfc8');
        S.text(g, 'Home Sweet Home', w / 2, h * 0.76, 36, '#e9dfc8', S.SANS, { weight: 500 });
      }),
      0.05,
      0.8,
    ),
    media: lamp(S.mediaMarkt(), 0.12, 1.1, { transparent: true }),
    stone: std(S.stoneWall()),
    strip: std(S.strip()),
    shop: pane(S.gridWindow(5, 2, -14)),
    glass: new THREE.MeshStandardMaterial({
      color: 0xa9c0c6,
      roughness: 0.05,
      metalness: 0.4,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
    warm: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd493, emissiveIntensity: 0.4 }),
  };
  glows.push([M.warm, 0.3, 2]);
  const sign = (k, mat, w, h, x, y, z) => k.add(mat, new THREE.PlaneGeometry(w, h), [x, y, z]),
    solid = (f, x, z, w, d, h) => world.addBox(...f.at(x, z), w, d, f.yaw, h);
  const pier = (k, x0, x1, top = 18.5) => {
    const w = x1 - x0,
      x = (x0 + x1) / 2;
    k.add(M.taupe, skin(w, top - 3, 5.2, 7.2), [x, (top - 3) / 2, -2.0]);
    k.add(M.cap, skin(w, 3, 5.2, 5.2, 3), [x, top - 1.5, -2.0]);
    k.c(box(w + 0.1, 0.16, 5.4), 0x7f776c, [x, top + 0.05, -2.0]);
  };
  const panel = (k, x0, x1, top = 16.4) => {
    const w = x1 - x0,
      x = (x0 + x1) / 2;
    k.add(M.pale, skin(w, top, 0.5, 8), [x, top / 2, -0.2]);
    k.c(box(w, 0.5, 0.7), 0xbdb9ae, [x, top + 0.1, -0.2]);
    k.c(box(w, 0.12, 0.12), 0xaeaba0, [x, 10.2, 0.1]);
  };
  const window = (k, mat, w, h, x, y, z) => {
    k.add(mat, new THREE.PlaneGeometry(w, h), [x, y, z + 0.04]);
    k.c(box(w + 0.3, 0.16, 0.24), 0xb0aca1, [x, y - h / 2 - 0.05, z + 0.05]);
    k.c(box(w + 0.3, 0.16, 0.24), 0xb0aca1, [x, y + h / 2 + 0.05, z + 0.05]);
  };

  // ---- South-east wall, left to right as seen from Dudullu Caddesi ----
  {
    const k = new Kit();
    pier(k, 0, 5.5, 18.8);
    panel(k, 5.5, 13.5);
    pier(k, 13.5, 19.5);
    panel(k, 19.5, 26);
    pier(k, 26, 32);
    panel(k, 32, 40.4);
    pier(k, 40.4, 47.6);
    panel(k, 47.6, SE.l);
    k.c(box(3.9, 2.0, 0.2), 0x1d1f23, [3.1, 13.2, 0.7]);
    sign(k, M.mac, 3.8, 1.9, 3.1, 13.2, 0.82);
    sign(k, M.noex, 3.6, 1.9, 3.1, 7.6, 0.66);
    window(k, M.win, 3.6, 2.6, 3.1, 10.3, 0.62);
    window(k, M.win, 3.6, 2.4, 3.1, 15.9 - 0.4, 0.62);
    for (const [x, w] of [
      [9.5, 6.4],
      [22.8, 5.2],
      [36.2, 6.6],
    ])
      window(k, M.wide, w, 3.2, x, 7.7, 0.1);
    for (const x of [16.5, 29]) window(k, M.win, 4.4, 3.4, x, 7.7, 0.62);
    window(k, M.win, 5.2, 3.6, 44, 7.6, 0.62);
    window(k, M.win, 3.0, 3.2, 49.7, 7.6, 0.1);
    k.c(box(25.6, 5.2, 0.35), 0x7a1526, [18.6, 13.0, 0.95]);
    sign(k, M.anpa, 25.4, 5.0, 18.6, 13.0, 1.14);
    k.c(box(8, 1.8, 0.2), 0x1b1d20, [36.2, 15.4, 0.2]);
    sign(k, M.arma, 7.9, 1.7, 36.2, 15.4, 0.32);
    k.c(box(8, 2.6, 0.2), 0x1f5fb4, [36.2, 12.6, 0.2]);
    sign(k, M.ebe, 7.9, 2.5, 36.2, 12.6, 0.32);
    sign(k, M.mm, 4.9, 5.7, 44.3, 12.6, 0.66);
    sign(k, M.koc, 3.5, 3.5, 49.6, 12.2, 0.16);
    sign(k, M.keyvan, 2.4, 1.2, 25.0, 5.0, 0.2);
    // Ground floor: pharmacy, dark shopfronts, long canopy and covered café terraces with blue and clear sheets.
    k.add(M.shop, new THREE.PlaneGeometry(5.0, 2.7), [2.9, 1.55, 0.68]);
    k.c(box(5.5, 0.9, 0.3), 0xa81822, [2.75, 3.6, 0.8]);
    sign(k, M.ecz, 5.3, 0.82, 2.75, 3.6, 0.97);
    for (const x of [0.2, 5.3]) k.c(box(0.28, 3.2, 0.3), 0xc51f2b, [x, 1.6, 0.76]);
    k.c(box(0.9, 2.3, 0.16), 0xf2f2f0, [0.75, 1.75, 1.0]);
    sign(k, M.eS, 0.86, 2.1, 0.75, 1.75, 1.09);
    k.add(M.shop, skinPlane(45.6, 3.2, 6), [28.7, 1.9, 0.72]);
    k.c(box(45.8, 0.35, 0.2), 0x3a3d40, [28.7, 0.2, 0.7]);
    k.c(box(46, 0.36, 3.2), DARK, [28.7, 4.2, 1.7]);
    k.c(box(46, 0.12, 3.3), 0xb7b3a8, [28.7, 4.44, 1.7]);
    for (const [x0, x1] of [
      [8, 17.4],
      [20.5, 30.6],
      [34, 46.5],
    ]) {
      const w = x1 - x0,
        x = (x0 + x1) / 2,
        n = Math.round(w / 1.7);
      k.c(box(w, 0.1, 4), 0x4a4f54, [x, 2.95, 2.75]);
      k.c(box(w, 0.32, 0.08), 0x2c5fa8, [x, 2.8, 4.78]);
      for (let i = 0; i <= n; i++) k.c(box(0.07, 2.9, 0.07), DARK, [x0 + (i * w) / n, 1.45, 4.72]);
      for (let i = 0; i < n; i++)
        i % 3 === 1
          ? k.c(box(w / n - 0.1, 2.3, 0.03), 0x2f66b2, [x0 + ((i + 0.5) * w) / n, 1.45, 4.72])
          : k.add(M.glass, box(w / n - 0.1, 2.3, 0.02), [x0 + ((i + 0.5) * w) / n, 1.45, 4.72]);
      solid(SE, x, 2.6, w, 4.4, 3);
      for (let i = 0; i < n; i++) {
        k.c(cyl(0.36, 0.36, 0.04, 12), 0xc9a06a, [x0 + ((i + 0.5) * w) / n, 0.76, 2.6]);
        k.c(cyl(0.04, 0.04, 0.74, 6), DARK, [x0 + ((i + 0.5) * w) / n, 0.38, 2.6]);
      }
    }
    solid(SE, 25.8, -2, SE.l, 5.2, 18);
    root.add(place(k, SE));
  }

  // ---- Glass corner with the gold BRANDIUM letters ----
  {
    const k = new Kit(),
      H = 19.2,
      D = 15;
    k.add(M.curtain, skin(GLASS.l, H, D, 7.6, 8.8), [GLASS.l / 2, H / 2, -D / 2 + 0.02]);
    k.c(box(GLASS.l + 0.1, 0.25, D + 0.1), 0x8b959b, [GLASS.l / 2, H + 0.05, -D / 2]);
    sign(k, M.gold, 8.4, 1.97, 12, 15.3, 0.12);
    const front = NE.yaw - GLASS.yaw;
    k.add(M.gold, new THREE.PlaneGeometry(8.0, 1.88), [GLASS.l + 0.12, 14.4, -5.6], [0, front, 0]);
    k.add(M.shop, new THREE.PlaneGeometry(9, 3.1), [12, 1.65, 0.06]);
    k.c(box(9.6, 0.3, 1.7), DARK, [12, 3.45, 0.8]);
    for (const x of [-4.6, -1.6, 0, 1.6, 4.6]) k.c(box(0.14, 3.2, 0.16), DARK, [12 + x, 1.6, 0.12]);
    k.add(M.warm, box(8.8, 0.04, 0.2), [12, 3.28, 1.0]);
    // A lit sign above the doors you go in by, on the right of the canopy
    k.c(box(3.3, 0.62, 0.16), 0x0c5f34, [16.6, 3.95, 1.5]);
    k.add(
      new THREE.MeshBasicMaterial({
        map: S.board(
          (g, w, h) => {
            g.fillStyle = '#0f8a4a';
            g.fillRect(0, 0, w, h);
            S.text(g, 'AVM GİRİŞİ', w / 2, h * 0.54, 88, '#fff', S.SANS, { weight: 800 });
          },
          640,
          110,
        ),
      }),
      new THREE.PlaneGeometry(3.2, 0.55),
      [16.6, 3.95, 1.59],
    );
    solid(GLASS, GLASS.l / 2, -D / 2, GLASS.l, D, H);
    root.add(place(k, GLASS));
  }

  // ---- North-east stretch on its raised terrace ----
  {
    const k = new Kit(),
      T0 = 17,
      T1 = 80,
      TW = 3.4,
      TH = 2.6;
    panel(k, 15, 22);
    pier(k, 22, 28);
    k.add(M.pale, skin(8, 14.6, 2.6, 8), [32, 7.3, 0.6]);
    for (const x of [30, 34]) k.c(box(3.4, 15.4, 0.5), 0xefeee9, [x, 7.7, 2.0]);
    pier(k, 36, 42);
    panel(k, 42, 56);
    pier(k, 56, 62);
    panel(k, 62, 78);
    pier(k, 78, 82);
    panel(k, 82, NE.l);
    window(k, M.wide, 5.4, 3.4, 18.5, 11.2, 0.1);
    k.c(box(6.6, 0.7, 0.1), 0x2c5fa8, [18.5, 8.6, 0.14]);
    for (const x of [25, 39, 59, 80]) window(k, M.win, x === 80 ? 3 : 4.4, 5.4, x, 9.2, 0.62);
    for (const x of [30, 34]) window(k, M.win, 2.2, 6.5, x, 9, 2.28);
    k.c(box(13.2, 3.4, 0.3), 0x7a1526, [49, 13.4, 0.3]);
    sign(k, M.anpa, 13, 2.7, 49, 13.4, 0.48);
    window(k, M.wide, 11, 3, 49, 9.2, 0.1);
    window(k, M.wide, 13, 3, 70, 12, 0.1);
    k.add(M.shop, skinPlane(60, 3.6, 6), [50, 4.6, 0.7]);
    k.c(box(15, 1.5, 0.5), 0x121315, [70, 7.2, 0.9]);
    sign(k, M.kia, 9.6, 1.4, 70, 7.2, 1.17);
    k.c(box(9, 1.2, 0.3), 0x3f4447, [49, 7.0, 0.85]);
    sign(k, M.macro, 7, 1.1, 49, 7.0, 1.02);
    k.add(M.pink, skin(3.8, 2.6, 0.3, 4, 2.6), [84.2, 12.5, 0.3]);
    k.add(M.stone, skin(T1 - T0, TH, TW, 3.2, 1.6), [(T0 + T1) / 2, TH / 2, TW / 2]);
    k.c(box(T1 - T0, 0.06, TW), 0x8f8d88, [(T0 + T1) / 2, TH + 0.02, TW / 2]);
    k.add(M.glass, box(T1 - T0, 1.0, 0.04), [(T0 + T1) / 2, TH + 0.55, TW - 0.1]);
    k.c(box(T1 - T0, 0.05, 0.07), 0x9aa1a4, [(T0 + T1) / 2, TH + 1.08, TW - 0.1]);
    solid(NE, (T0 + T1) / 2, TW / 2, T1 - T0, TW, TH + 1);
    for (let x = T0 + 0.6; x < T1; x += 0.95) {
      k.c(box(1.0, 1.1, 0.5), 0x2c4522, [x, 0.55, TW + 0.32], [0, 0, 0], { bottom: 0.5 });
      for (let q = 0; q < 16; q++)
        k.c(
          new THREE.IcosahedronGeometry(0.1 + r() * 0.13, 0),
          [0x3b5a2d, 0x4d7038, 0x33502a, 0x5b7a3e][q % 4],
          [x + (r() - 0.5), 0.15 + r() * 1.15, TW + 0.42 + r() * 0.26],
          [r() * 3, r() * 3, 0],
        );
    }
    solid(NE, (T0 + T1) / 2, TW + 0.4, T1 - T0, 0.9, 1.2);
    for (let i = 0; i < 9; i++)
      park(NE, 21 + i * 6.4, 1.9, Math.PI / 2, [0xf2f2ef, 0x2a2d31, 0x9aa0a4, 0x7d1f24, 0x40566e][i % 5], TH + 0.05);
    root.add(place(k, NE));
  }

  // ---- Side wall above the café, roof domes and lawns ----
  {
    const f = frame([13, 56], [37, 86]),
      k = new Kit();
    k.add(M.taupe, skin(5.4, 14.1, 0.6, 7.2), [f.l - 2.7, 11.6, 0.1]);
    root.add(place(k, f));
  }
  {
    const shell = [],
      ribs = [];
    for (const [x, z, a, b] of [
      [39, 28, 28, 18],
      [103, -88, 21, 14],
    ]) {
      const g = new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(a, 6.4, b);
      shell.push(part(g, 0xffffff, { p: [x, 16.6, z], r: [0, SE.yaw, 0] }));
      const put = (geo) => ribs.push(part(geo, 0xe6e8e8, { p: [x, 16.62, z], r: [0, SE.yaw, 0] }));
      for (let i = 0; i < 18; i++)
        put(new THREE.TorusGeometry(1.004, 0.006, 4, 26, Math.PI).rotateY((i / 18) * Math.PI).scale(a, 6.4, b));
      for (const h of [0.02, 0.35, 0.66, 0.88])
        put(
          new THREE.TorusGeometry(Math.sqrt(1 - h * h) * 1.004, 0.007, 4, 60)
            .rotateX(Math.PI / 2)
            .translate(0, h, 0)
            .scale(a, 6.4, b),
        );
    }
    const dome = new THREE.Mesh(
        fuse(shell),
        new THREE.MeshStandardMaterial({
          color: 0x9fb0b8,
          roughness: 0.2,
          metalness: 0.4,
          emissive: 0xffe2b0,
          emissiveIntensity: 0,
        }),
      ),
      rib = new THREE.Mesh(fuse(ribs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
    dome.castShadow = true;
    glows.push([dome.material, 0, 0.18]);
    root.add(dome, rib);
    const k = new Kit();
    for (const [x, z, w, d] of [
      [92, 14, 34, 15],
      [72, -32, 24, 22],
      [110, -46, 26, 18],
      [128, -118, 22, 16],
    ]) {
      k.c(box(w, 0.3, d), 0x64823f, [x, 16.6, z], [0, SE.yaw, 0]);
      k.c(
        box(w + 0.8, 0.9, 0.4),
        0xe9e7e0,
        [x + (Math.sin(SE.yaw) * d) / 2, 16.8, z + (Math.cos(SE.yaw) * d) / 2],
        [0, SE.yaw, 0],
      );
    }
    const courts = buildTennis(world);
    root.add(courts.root);
    glows.push(courts.glow);
    courtEdge = courts.outline;
    root.add(k.build());
  }

  // ---- Salmon podium behind the café, block R4 stands on it (residence.js) ----
  const pod = list.find((b) => b.id === PODIUM_ID);
  if (pod) {
    const pts = signedArea(pod.pts) < 0 ? [...pod.pts].reverse() : pod.pts,
      TOP = 12.6;
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length],
        f = frame(b, a);
      if (f.l < 0.4) return;
      const k = new Kit();
      const y0 = behindCafe(a, b) ? 4.5 : 0;
      k.add(M.salmon, skin(f.l, TOP - y0, 0.5, 7), [f.l / 2, (TOP + y0) / 2, -0.2]);
      if (f.l > 5) {
        const w = f.l - 1.8,
          n = Math.max(1, Math.round(w / 5.4));
        k.c(box(w + 0.5, 3.7, 0.5), 0xcdbfb0, [f.l / 2, 8.5, 0.12]);
        for (let j = 0; j < n; j++)
          k.add(M.win, new THREE.PlaneGeometry(w / n - 0.35, 3.1), [0.9 + ((j + 0.5) * w) / n, 8.5, 0.39]);
        k.add(M.pink, skin(f.l + 0.7, 2.3, 0.9, 5, 2.3), [f.l / 2, 11.9, 0.2]);
        k.c(box(f.l + 0.8, 0.14, 1.0), 0xb07c6e, [f.l / 2, 13.1, 0.2]);
        k.c(box(f.l, 0.3, 0.8), 0xb07c6e, [f.l / 2, 5.4, 0.1]);
      } else k.add(M.pink, skin(f.l + 0.5, 2.3, 0.9, 5, 2.3), [f.l / 2, 11.9, 0.2]);
      root.add(place(k, f));
    });
    {
      // MediaMarkt on its white louvres, over the café's left-hand face
      const f = frame([9.2, 97.6], [18.6, 99.3]),
        k = new Kit(),
        W = f.l,
        H = 3.5,
        y = 4.75;
      for (let i = 0; i < 12; i++) k.c(box(W, 0.13, 0.1), 0xeeece6, [W / 2, y + 0.1 + (i * H) / 12, 0]);
      for (let i = 0; i <= 5; i++) k.c(box(0.09, H, 0.1), 0xdad8d1, [0.05 + (i * (W - 0.1)) / 5, y + H / 2, -0.1]);
      k.c(box(W + 0.5, 0.3, 1), 0xe2dfd6, [W / 2, y - 0.1, -0.1]);
      k.add(M.media, new THREE.PlaneGeometry(W * 0.94, W * 0.94 * 0.25), [W / 2, y + H / 2, 0.14]);
      root.add(place(k, f));
    }
    const roof = new THREE.ShapeGeometry(new THREE.Shape(pod.pts.map(([x, z]) => new THREE.Vector2(x, -z))))
        .rotateX(-Math.PI / 2)
        .translate(0, TOP, 0),
      rm = new THREE.Mesh(roof, new THREE.MeshStandardMaterial({ color: 0x9b958c, roughness: 0.95, side: THREE.DoubleSide }));
    rm.receiveShadow = true;
    root.add(rm);
    world.addPolygon(PODIUM_SOLID, TOP);
  }

  // ---- Hotel name on the roof ----
  {
    const f = frame([168, 8], [193, -14]),
      m = lamp(S.lettering('SELECTUM', '#f3f1ea', { font: S.SANS, weight: 600, size: 130, spacing: '12px' }), 0.2, 1.6, {
        transparent: true,
        side: THREE.DoubleSide,
      }),
      k = new Kit();
    k.add(m, new THREE.PlaneGeometry(24, 3.8), [f.l / 2, 70, -0.6]);
    for (let i = 0; i < 7; i++) k.c(box(0.12, 3.6, 0.12), 0x8d9295, [f.l / 2 - 10.5 + i * 3.5, 69, -0.8]);
    for (const x of [0.6, f.l - 0.6]) k.c(box(1.6, 67.6, 1.2), 0xe3d8c4, [x, 33.8, 0]);
    root.add(place(k, f));
  }

  streetSide(root, M, net, world, solid, park);
  const [px, pz] = SE.at(-4, 16.8),
    [vx, vz] = SE.at(4.6, 16.8);
  const [bx, bz] = SE.at(2.6, 9.3);
  return {
    root,
    glows,
    parked,
    booth: { x: bx, z: bz }, // the valet
    polo: { x: px, z: pz, yaw: SE.yaw - Math.PI / 2 },
    valet: { x: vx, z: vz, yaw: SE.yaw - Math.PI / 2 }, // in front of the valet booth
    firs: root.userData.firs ?? [],
    noPlant: [
      courtEdge,
      [SE.at(-26, 7.4), SE.at(52, 7.4), SE.at(52, 18.5), SE.at(-26, 18.5)],
      [NE.at(14, 0), NE.at(82, 0), NE.at(82, 5), NE.at(14, 5)],
      [STREET.at(-6, -5.4), STREET.at(38, -5.4), STREET.at(38, -26), STREET.at(-6, -26)],
    ],
  };
}
const skinPlane = (w, h, tile) => {
  const g = new THREE.PlaneGeometry(w, h),
    uv = g.attributes.uv;
  const n = Math.max(1, Math.round(w / tile));
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
  return g;
};
/** Forecourt, pavement and the far side of the road. */
function streetSide(root, M, net, world, solid, park) {
  const r = rng(808),
    k = new Kit(),
    st = new Kit();
  // Service lane with kerbs, in the frame of the mall wall
  // In front of the café the pavement is wider, because its terrace stands on it (satellite picture)
  const lane = groundMat(surface('asphalt'), { seam: 0.5, color: tone('asphalt', [0.12, 0.12, 0.122], 0.3) }),
    WIDE = 4.2,
    EDGE = 10.5;
  k.add(lane, skin(51 - WIDE, 0.02, 9.6, 3.4), [(51 + WIDE) / 2, 0.045, 13.2]);
  k.add(lane, skin(25 + WIDE, 0.02, 18 - EDGE, 3.4), [(WIDE - 25) / 2, 0.045, (18 + EDGE) / 2]);
  k.c(box(76, 0.08, 0.22), 0xb9b6ad, [13, 0.06, 18.1]);
  k.c(box(51 - WIDE, 0.08, 0.22), 0xb9b6ad, [(51 + WIDE) / 2, 0.06, 8.3]);
  k.c(box(25 + WIDE, 0.08, 0.22), 0xb9b6ad, [(WIDE - 25) / 2, 0.06, EDGE - 0.1]);
  k.c(box(0.22, 0.08, EDGE - 8.3), 0xb9b6ad, [WIDE, 0.06, (EDGE + 8.2) / 2]);
  for (let i = 0; i < 9; i++) k.c(box(0.1, 0.02, 4.4), 0xdedcd4, [22 + i * 2.9, 0.06, 15.8]);
  // Iron bollards in front of the café
  for (let i = 0; i < 8; i++) {
    const x = -20 + i * 2.9,
      z = 9.95;
    k.c(cyl(0.13, 0.17, 0.14, 28), 0x1a1b1d, [x, 0.08, z]);
    k.c(cyl(0.065, 0.1, 0.55, 28), 0x1a1b1d, [x, 0.4, z]);
    for (const y of [0.3, 0.62]) k.c(cyl(0.1, 0.1, 0.05, 28), 0x2a2b2e, [x, y, z]);
    k.c(ball(0.085, 28), 0x1a1b1d, [x, 0.76, z]);
    world.addCircle(...SE.at(x, z), 0.15, 0.85);
  }
  // Yellow taxis, two parked motorcycles, cones
  for (const [x, c] of [
    [23.4, 0xf0b400],
    [26.3, 0xf0b400],
    [32.1, 0xe9ebec],
    [35.1, 0xf0b400],
    [40.8, 0x33383d],
  ]) {
    park(SE, x, 15.8, Math.PI, c, 0.06);
    if (c === 0xf0b400) k.c(box(0.5, 0.16, 0.2), 0xfff3c4, [x, 1.56, 15.9]);
    solid(SE, x, 15.8, 1.8, 4.3, 1.4);
  }
  for (const x of [-12.5, -14.2]) {
    const tank = x < -13 ? 0x9c2320 : 0x20242a,
      at = (g, c, p, rot) => k.c(g, c, [x + p[0], p[1], 11.9 + p[2]], rot);
    for (const z of [-0.66, 0.66]) {
      at(new THREE.TorusGeometry(0.25, 0.062, 14, 44), 0x141516, [0, 0.32, z], [0, Math.PI / 2, 0]);
      at(new THREE.TorusGeometry(0.19, 0.012, 8, 40), 0xa9adb0, [0, 0.32, z], [0, Math.PI / 2, 0]);
      at(cyl(0.05, 0.05, 0.1, 20), 0x777c80, [0, 0.32, z], [0, 0, Math.PI / 2]);
      at(cyl(0.12, 0.12, 0.008, 32), 0xb4b8ba, [0.045, 0.32, z], [0, 0, Math.PI / 2]);
      for (let i = 0; i < 5; i++) at(soft(0.02, 0.38, 0.03), 0x8a8f93, [0, 0.32, z], [(i * Math.PI) / 5, 0, 0]);
      at(new THREE.TorusGeometry(0.33, 0.016, 8, 28, 2), tank, [0, 0.33, z], [0, Math.PI / 2, 0.5]);
    }
    at(new THREE.SphereGeometry(0.2, 32, 20).scale(0.72, 0.68, 1.35), tank, [0, 0.83, 0.1]);
    at(
      slab(
        [
          [-0.66, 0.84],
          [-0.5, 0.76],
          [-0.1, 0.72],
          [-0.06, 0.8],
          [-0.3, 0.84],
          [-0.6, 0.92],
        ],
        0.24,
        0.045,
      ),
      0x121314,
      [0, 0, 0],
    );
    at(soft(0.26, 0.28, 0.34, 0.05), 0x3b3e41, [0, 0.44, 0.02]);
    for (let i = 0; i < 5; i++) at(soft(0.24, 0.014, 0.2, 0.005), 0x8f9497, [0, 0.58 + i * 0.026, 0.1]);
    for (const s of [-1, 1]) {
      at(cyl(0.021, 0.021, 0.78, 16), 0xb9bdc0, [s * 0.075, 0.66, 0.54], [-0.32, 0, 0]);
      at(cyl(0.012, 0.012, 0.3, 12), 0x1b1c1e, [s * 0.2, 1.05, 0.4], [0, s * 0.25, Math.PI / 2]);
      at(cyl(0.019, 0.019, 0.12, 14), 0x0b0c0d, [s * 0.35, 1.05, 0.37], [0, s * 0.25, Math.PI / 2]);
      at(cyl(0.005, 0.005, 0.16, 8), 0x1b1c1e, [s * 0.24, 1.13, 0.42]);
      at(new THREE.SphereGeometry(0.05, 20, 14).scale(1.2, 0.8, 0.3), 0x1b1c1e, [s * 0.25, 1.22, 0.42]);
    }
    at(new THREE.SphereGeometry(0.095, 28, 20).scale(1, 1, 0.7), 0x1a1b1d, [0, 0.93, 0.47]);
    at(new THREE.SphereGeometry(0.084, 28, 20).scale(1, 1, 0.35), 0xe9eef0, [0, 0.93, 0.525]);
    at(soft(0.14, 0.05, 0.04), 0xa01b18, [0, 0.9, -0.68]);
    at(cyl(0.035, 0.045, 0.62, 20), 0xaab0b3, [0.14, 0.33, -0.4], [Math.PI / 2 - 0.16, 0, 0]);
    at(cyl(0.01, 0.01, 0.3, 10), 0x2a2c2f, [-0.14, 0.16, 0.05], [0, 0, -0.5]);
    solid(SE, x, 11.9, 0.6, 1.7, 1);
  }
  for (const [x, z] of [
    [18, 9.1],
    [19.2, 9.1],
    [20.4, 9.1],
    [-1.5, 11.2],
    [46.5, 9.4],
  ]) {
    k.c(cyl(0.03, 0.15, 0.55, 28), 0xe2521c, [x, 0.32, z]);
    k.c(cyl(0.078, 0.108, 0.12, 28), 0xf4f3ee, [x, 0.36, z]);
    k.c(box(0.34, 0.04, 0.34), 0xe2521c, [x, 0.07, z]);
  }
  // Valet booth: white glazed cabin, red letters, chevrons
  {
    const [x, z] = [2.6, 9.3],
      v = new THREE.MeshStandardMaterial({
        map: S.lettering('VALE', '#d1222b', { bg: '#f4f4f1', font: S.SANS, weight: 800, w: 512, h: 160, size: 130 }),
        roughness: 0.6,
      });
    k.c(box(1.7, 0.95, 1.5), 0xf2f2ef, [x, 0.5, z]);
    k.c(box(1.75, 0.5, 1.55), 0xf2f2ef, [x, 2.45, z]);
    for (const i of [-1, 1]) for (const j of [-1, 1]) k.c(box(0.08, 1.3, 0.08), 0xdddddb, [x + i * 0.81, 1.6, z + j * 0.71]);
    k.add(M.glass, box(1.6, 1.25, 1.4), [x, 1.6, z]);
    for (const [ry, dx, dz] of [
      [0, 0, 0.785],
      [Math.PI, 0, -0.785],
      [Math.PI / 2, 0.885, 0],
      [-Math.PI / 2, -0.885, 0],
    ])
      k.add(v, new THREE.PlaneGeometry(1.3, 0.42), [x + dx, 2.45, z + dz], [0, ry, 0]);
    for (let i = 0; i < 6; i++) k.c(box(0.28, 0.16, 0.02), i % 2 ? 0x1c1d1f : 0xf4f4f1, [x - 0.7 + i * 0.28, 0.2, z + 0.76]);
    solid(SE, x, z, 1.75, 1.55, 2.7);
  }
  // Palms in yellow planters, small olives
  for (const [x, z, palm] of [
    [14.5, 19.4, 1],
    [24, 19.6, 0],
    [33, 19.4, 1],
    [42, 19.4, 0],
  ]) {
    k.c(box(1.3, 0.7, 1.3), 0xe0ae2c, [x, 0.36, z], [0, 0, 0], { bottom: 0.75 });
    k.c(box(1.1, 0.05, 1.1), 0x5a4634, [x, 0.72, z]);
    if (palm) {
      for (let i = 0; i < 6; i++)
        k.c(cyl(0.2 - i * 0.008, 0.24 - i * 0.008, 0.32, 9), i % 2 ? 0x6d5844 : 0x7c6650, [x, 0.85 + i * 0.3, z]);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          up = 1.25 - (i % 6) * 0.42,
          R = 0.62,
          hx = x + Math.sin(a) * Math.cos(up) * R,
          hz = z + Math.cos(a) * Math.cos(up) * R,
          hy = 2.6 + Math.sin(up) * R;
        for (let q = 0; q < 9; q++) {
          const s2 = (q - 4) * 0.2;
          k.c(
            new THREE.ConeGeometry(0.035, 0.85, 3)
              .translate(0, 0.42, 0)
              .scale(1, 1, 0.35)
              .rotateZ(s2 * 1.35)
              .rotateX(Math.PI / 2 - up + 0.12)
              .rotateY(a),
            [0x55773a, 0x47682f, 0x64863f, 0x7a7440][i % 6 === 5 ? 3 : i % 3],
            [hx, hy, hz],
            [0, 0, 0],
            { bottom: 0.7 },
          );
        }
        k.c(
          cyl(0.012, 0.018, R, 4)
            .rotateX(Math.PI / 2 - up)
            .rotateY(a),
          0x6c7a3f,
          [(x + hx) / 2, (2.6 + hy) / 2, (z + hz) / 2],
        );
      }
    } else {
      k.c(cyl(0.05, 0.085, 1.3, 20), 0x6b5c4b, [x, 1.3, z]);
      const ball2 = crown(0.72, x);
      ball2.position.set(...(([a, b]) => [a, 2.3, b])(SE.at(x, z)));
      root.add(ball2);
    }
    solid(SE, x, z, 1.3, 1.3, 1.4);
  }
  root.add(place(k, SE, { side: THREE.FrontSide }));

  // Two-tone pavement and low wall along Dudullu Caddesi, in the frame of the street
  const pave = (f, x0, x1) => {
    const g = new THREE.PlaneGeometry(x1 - x0, 3.9).rotateX(-Math.PI / 2),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / 5, (uv.getY(i) * 3.9) / 5);
    return [g, [(x0 + x1) / 2, 0.071, -7.2]];
  };
  M.strip.polygonOffset = true;
  M.strip.polygonOffsetFactor = -6;
  M.strip.polygonOffsetUnits = -24;
  st.add(M.strip, ...pave(STREET, -4, 90));
  for (const [a, b] of [
    [
      [40, 120],
      [55, 112],
    ],
    [
      [24, 131],
      [40, 120],
    ],
  ]) {
    const f = frame(a, b),
      q = new Kit();
    q.add(M.strip, ...pave(f, 0, f.l + 0.6));
    root.add(place(q, f));
  }
  for (const [x0, x1] of [
    [-3, 6],
    [9.5, 22],
    [25.5, 31],
  ]) {
    const w = x1 - x0,
      x = (x0 + x1) / 2;
    st.c(box(w, 0.78, 0.26), 0xb4b0a5, [x, 0.4, -9.4]);
    st.c(box(w + 0.05, 0.07, 0.36), 0xc7c3b8, [x, 0.82, -9.4]);
    for (let i = 0; i <= w / 1.6; i++) st.c(box(0.05, 0.5, 0.05), 0x24272a, [x0 + i * 1.6, 1.08, -9.4]);
    for (const y of [1.1, 1.32]) st.c(box(w, 0.04, 0.04), 0x24272a, [x, y, -9.4]);
    solid(STREET, x, -9.4, w, 0.32, 1.3);
  }
  // Bus shelter: curved dark roof, glass back, lit poster
  {
    const x = 19.5,
      z = -7.9,
      ad = new THREE.MeshStandardMaterial({
        map: S.board(
          (g, w, h) => {
            const d = g.createLinearGradient(0, 0, 0, h);
            d.addColorStop(0, '#dfe9ec');
            d.addColorStop(1, '#f7f5ef');
            g.fillStyle = d;
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#9db6bf';
            for (let i = 0; i < 3; i++) g.fillRect(40 + i * 62, 210, 44, 150 + i * 30);
            S.text(g, 'CİLDİNE İYİ BAK', w / 2, 90, 34, '#38505a');
            g.fillStyle = '#38505a';
            g.fillRect(0, h - 50, w, 50);
          },
          256,
          460,
        ),
        emissive: 0xffffff,
        emissiveIntensity: 0.12,
      });
    for (const q of [-1.9, 1.9]) for (const d of [-0.55, 0.55]) st.c(cyl(0.04, 0.04, 2.6, 8), 0x8d9396, [x + q, 1.35, z + d]);
    st.c(
      new THREE.CylinderGeometry(3.4, 3.4, 4.6, 14, 1, true, -0.24, 0.48)
        .rotateZ(Math.PI / 2)
        .rotateY(0)
        .translate(0, -3.4, 0),
      0x3b3f43,
      [x, 2.86, z],
    );
    st.c(box(4.6, 0.09, 1.7), 0x3b3f43, [x, 2.68, z]);
    st.add(M.glass, box(3.7, 1.9, 0.03), [x, 1.5, z - 0.55]);
    st.c(box(2.2, 0.06, 0.36), 0x6d5a45, [x - 0.6, 0.55, z - 0.3]);
    st.c(box(1.24, 2.1, 0.16), 0x17191b, [x + 1.9, 1.2, z], [0, Math.PI / 2 - 0.0, 0]);
    for (const s of [-1, 1])
      st.add(ad, new THREE.PlaneGeometry(1.1, 1.9), [x + 1.9 + s * 0.09, 1.22, z], [0, (s * Math.PI) / 2, 0]);
    st.c(cyl(0.04, 0.04, 3, 8), 0x7b8285, [x - 3, 1.5, z + 0.6]);
    st.c(box(0.6, 0.6, 0.05), 0x1c65b0, [x - 3, 2.75, z + 0.6]);
    solid(STREET, x, z - 0.5, 3.8, 0.2, 2.6);
    solid(STREET, x + 1.9, z, 0.2, 1.2, 2.2);
  }
  root.add(place(st, STREET));

  // Clipped hedge, low white wall and flagpole between the café square and the petrol station
  {
    const h = new Kit();
    for (const [x0, x1] of [[-9, 2]]) {
      {
        const q = hedgeMesh(x1 - x0, 1.55, 1.15, { density: 44, size: 0.3, seed: 7 });
        q.position.set((x0 + x1) / 2 - 0.4, 0, 117.6);
        root.add(q);
      }
      world.addBox((x0 + x1) / 2 - 0.4, 117.6, x1 - x0, 1.2, 0, 1.6);
    }
    h.c(box(3.4, 1.1, 0.2), 0xecebe6, [3.8, 0.55, 117.9]);
    world.addBox(3.8, 117.9, 3.4, 0.25, 0, 1.1);
    h.c(cyl(0.05, 0.08, 9, 8), 0xe5e7e8, [4.6, 4.5, 120.4]);
    world.addCircle(4.6, 120.4, 0.1, 9);
    h.c(ball(0.09, 16), 0xd9b45a, [4.6, 9.05, 120.4]);
    const flag = buildFlag();
    flag.position.set(4.66, 8.25, 120.4);
    flag.rotation.y = 0.15;
    root.add(flag);
    for (const x of [-6, -4.8, 0.6]) {
      h.c(cyl(0.03, 0.15, 0.55, 28), 0xe2521c, [x, 0.3, 119.6]);
      h.c(cyl(0.078, 0.108, 0.12, 28), 0xf4f3ee, [x, 0.34, 119.6]);
    }
    root.add(h.build());
  }

  // Median between the carriageways, conifers and the coach park across the road
  const f = frame([108, 85], [161, 47]),
    far = new Kit(),
    firs = [],
    coaches = [];
  const clear = (x, z, m) => !world.blocked(x, z, m) && !net.onRoad(x, z, m * 0.6);
  for (const [a, b] of [
    [
      [74, 107],
      [104, 85.5],
    ],
    [
      [106, 84],
      [150, 51.5],
    ],
    [
      [152, 50],
      [196, 17],
    ],
  ]) {
    const q = frame(a, b),
      mk = new Kit();
    let run = 0;
    for (let x = 0; x < q.l; x += 2) {
      const [wx, wz] = q.at(x, -2.2);
      if (!net.onRoad(wx, wz, 0.4)) {
        mk.c(box(2.02, 0.5, 0.45), 0xb5b1a6, [x, 0.27, -2.2]);
        world.addBox(wx, wz, 2, 0.45, q.yaw, 0.5);
        run++;
      }
    }
    if (run) root.add(place(mk, q));
  }
  for (let x = -34; x < 100; x += 3.3) {
    const [wx, wz] = f.at(x, 10.5 + r() * 1.4);
    if (clear(wx, wz, 1.2)) {
      firs.push({ x: wx, z: wz, yaw: r() * 6, s: [1.15, 0.95 + r() * 0.4, 1.15] });
      world.addCircle(wx, wz, 0.5, 8);
    }
  }
  root.userData.firs = firs;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 26; i++) {
      const x = -20 + i * 3.7,
        z = 24 + row * 16,
        [wx, wz] = f.at(x, z);
      if (
        [
          [0, 0],
          [0, 6],
          [0, -6],
        ].every(([p, q]) => clear(...f.at(x + p, z + q), 1.8)) &&
        r() < 0.86
      ) {
        coaches.push({
          x: wx,
          z: wz,
          yaw: f.yaw + (row % 2 ? Math.PI : 0),
          color: [0xffffff, 0xf4f4f2, 0xe8edf2, 0xdfe4e6][Math.floor(r() * 4)],
        });
        world.addBox(wx, wz, 2.5, 12, f.yaw, 3.4);
      }
    }
  far.c(box(112, 0.02, 52), 0x77766f, [34, 0.02, 41]);
  root.add(place(far, f));
  if (coaches.length) {
    const body = [
        [-6, 0.5],
        [6, 0.42],
        [6.1, 1.3],
        [5.92, 2.6],
        [5.55, 3.28],
        [5.1, 3.38],
        [-5.8, 3.38],
        [-6, 3.2],
      ],
      trim = [],
      W = 2.5;
    for (let i = 0; i < 7; i++) trim.push(part(box(W + 0.03, 1.14, 1.37), 0x1b2329, { p: [0, 2.29, -4.815 + i * 1.44] })); // side windows
    for (const z of [3.7, -3.2, -4.45])
      for (const s of [-1, 1]) {
        trim.push(
          part(cyl(0.62, 0.62, 0.05, 22), 0x0d0e0f, { p: [s * 1.235, 0.56, z], r: [0, 0, Math.PI / 2] }),
          part(cyl(0.5, 0.5, 0.1, 22), 0x1b1c1e, { p: [s * 1.235, 0.5, z], r: [0, 0, Math.PI / 2] }),
          part(cyl(0.3, 0.3, 0.12, 18), 0xaeb3b6, { p: [s * 1.235, 0.5, z], r: [0, 0, Math.PI / 2] }),
          part(cyl(0.1, 0.1, 0.14, 10), 0x6d7275, { p: [s * 1.235, 0.5, z], r: [0, 0, Math.PI / 2] }),
        );
      }
    for (const s of [-1, 1])
      trim.push(
        part(box(0.42, 0.16, 0.1), 0xe8eef2, { p: [s * 0.92, 0.86, 6.06] }),
        part(box(0.16, 0.5, 0.06), 0x9c1f1c, { p: [s * 1.08, 1.1, -5.99] }),
        part(soft(0.16, 0.42, 0.14, 0.04), 0x15171a, { p: [s * 1.42, 2.3, 6.25] }),
        part(box(0.3, 0.05, 0.05), 0x15171a, { p: [s * 1.3, 2.56, 6.12] }),
        part(box(0.012, 0.06, 11.8), 0xa33430, { p: [s * (W / 2 + 0.002), 1.33, 0] }),
      );
    trim.push(
      part(soft(2.24, 1.5, 0.06, 0.025), 0x161d22, { p: [0, 2.13, 6.01], r: [-0.135, 0, 0] }),
      part(soft(2.0, 0.9, 0.05), 0x161d22, { p: [0, 2.3, -5.99] }),
      part(box(0.56, 0.13, 0.02), 0xf0f0ec, { p: [0, 0.62, 6.1] }),
      part(box(1.3, 0.18, 0.05), 0x1c2023, { p: [0, 0.95, 6.1] }),
      part(soft(1.9, 0.26, 2.6, 0.1), 0xdfe2e3, { p: [0, 3.46, 0.6] }),
      part(soft(1.5, 0.2, 1.2, 0.08), 0xdfe2e3, { p: [0, 3.44, -3.6] }),
      part(box(0.02, 2.2, 0.03), 0x33383b, { p: [1.25, 1.6, 4.5] }),
      part(box(0.02, 2.2, 0.03), 0x33383b, { p: [1.25, 1.6, 5.35] }),
    );
    root.add(
      instances(
        part(slab(body, W, 0.13), 0xffffff, { bottom: 0.86 }),
        new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
        coaches,
      ),
      instances(
        fuse(trim),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 }),
        coaches.map(({ color, ...q }) => q),
      ),
    );
  }
}
