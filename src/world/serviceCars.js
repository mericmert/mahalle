import * as THREE from 'three';
import { part, fuse, box, soft, slab, cyl } from '../core/geo.js';
import { carKit, wheelGeo, contactShadow } from './cars.js';
import * as S from './signs.js';

/**
 * Police car, ambulance, fire engine and tow truck. Colours and words follow what such vehicles look like in Turkey in
 * general; the exact liveries are invented and carry no real badge. Each is a group facing +z with turning wheels.
 */
export const SERVICE = {
  police: { L: 4.6, cruise: 9.5, siren: true },
  ambulance: { L: 5.3, cruise: 9, siren: true },
  fire: { L: 7.9, cruise: 8, siren: true },
  tow: { L: 7.2, cruise: 7, siren: false },
};
const word = (text, color, w, h, o = {}) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: S.lettering(text, color, { font: S.SANS, weight: 800, w: Math.round((w / h) * 128), h: 128, size: 104, ...o }),
      transparent: true,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
/** The same words on both flanks, readable from either side. */
const flanks = (root, text, color, w, h, x, y, z) => {
  for (const q of [1, -1]) {
    const m = word(text, color, w, h);
    m.position.set(q * x, y, z);
    m.rotation.y = (q * Math.PI) / 2;
    root.add(m);
  }
};
const lampMat = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.1, roughness: 0.25 });

export function buildService(kind) {
  const root = new THREE.Group(),
    spec = SERVICE[kind],
    add = (geo, mat, cast = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      root.add(m);
      return m;
    },
    tint = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.1, ...o }),
    dark = new THREE.MeshStandardMaterial({ color: 0x10171b, roughness: 0.08, metalness: 0.55 }),
    lights = [
      lampMat(kind === 'tow' ? 0xffa31a : 0x1f5bff),
      lampMat(kind === 'tow' ? 0xffa31a : kind === 'fire' ? 0x1f5bff : 0xff2418),
    ];
  let axles, R, track, u;
  /** A bar of two lamps across the roof. */
  const bar = (w, y, z) => {
    add(
      fuse([
        part(soft(w * 0.3, 0.1, 0.24), 0x202427, { p: [0, y, z] }),
        part(box(w, 0.04, 0.2), 0x202427, { p: [0, y - 0.05, z] }),
      ]),
      tint(),
    );
    lights.forEach((m, i) => add(soft(w * 0.35, 0.13, 0.26).translate((i ? -1 : 1) * w * 0.325, y + 0.01, z), m, false));
  };

  if (kind === 'police' || kind === 'ambulance') {
    const k = carKit(kind, 0.045, 420),
      paint = k.skin();
    ({ u } = paint.userData);
    add(k.geo, paint);
    add(k.geo, k.skin({ glass: true }), false).renderOrder = 13;
    ({ axles } = k.s);
    R = k.s.wheel;
    track = k.s.W / 2 - 0.115;
    const w = k.s.W / 2,
      van = kind === 'ambulance',
      sy = van ? 0.28 : 0;
    add(
      fuse([
        part(box(w * 1.66, 0.06, k.s.L * 0.62), 0x101113, { p: [0, 0.3 + sy, -0.3] }),
        ...[0.36, -0.36].map((x) => part(box(0.48, 0.7, 0.4), 0x25272b, { p: [x, 0.75 + sy, -0.15] })),
        part(new THREE.SphereGeometry(0.11, 14, 10), 0x8a6248, { p: [0.36, 1.2 + sy, -0.1] }),
        part(new THREE.CapsuleGeometry(0.17, 0.28, 5, 12), van ? 0xd8452f : 0x1d2a44, { p: [0.36, 0.84 + sy, -0.1] }),
      ]),
      tint({ roughness: 0.9 }),
      false,
    );
    bar(van ? 1.5 : 1.2, k.s.H + 0.1, van ? 1.0 : -0.12);
    if (van) {
      flanks(root, 'AMBULANS', '#c4161c', 1.9, 0.36, w + 0.012, 1.02, -0.75);
      flanks(root, '112', '#c4161c', 0.6, 0.3, w + 0.012, 0.74, -2.0);
    } else flanks(root, 'POLİS', '#ffffff', 1.25, 0.26, w + 0.014, 0.7, 0.05);
  } else if (kind === 'fire') {
    const red = 0xc3161a,
      white = 0xf1efe8;
    R = 0.5;
    track = 1.02;
    axles = [2.55, -1.95];
    add(
      fuse([
        part(slab([[1.75, 0.55], [3.85, 0.55], [3.93, 1.3], [3.72, 2.75], [3.5, 2.9], [1.75, 2.9]], 2.4, 0.07), red), // prettier-ignore
        part(soft(2.42, 2.25, 5.35, 0.05), red, { p: [0, 1.85, -1.1] }),
        part(box(2.44, 0.2, 7.5), white, { p: [0, 1.06, 0.02] }),
        part(box(2.445, 0.07, 7.5), 0xf3c316, { p: [0, 1.24, 0.02] }),
        part(box(2.3, 0.35, 7.4), 0x1a1c1e, { p: [0, 0.55, 0] }),
        part(soft(2.44, 0.34, 0.3), white, { p: [0, 0.62, 3.9] }),
        part(box(1.5, 0.42, 0.06), 0x14171a, { p: [0, 1.05, 3.94] }),
        // Ladder on the roof
        ...[-0.32, 0.32].map((x) => part(box(0.07, 0.12, 5.6), 0xd4d8da, { p: [x, 3.24, -0.9] })),
        ...Array.from({ length: 16 }, (_, i) => part(box(0.6, 0.05, 0.05), 0xd4d8da, { p: [0, 3.24, -3.5 + i * 0.35] })),
        part(cyl(0.34, 0.4, 0.26, 20), 0x3a4044, { p: [0, 3.08, -2.9] }),
      ]),
      tint(),
    );
    // Roller shutters, windows
    add(
      fuse([
        ...[1, -1].flatMap((q) =>
          [0.62, -0.92, -2.46].flatMap((z) =>
            Array.from({ length: 9 }, (_, i) => part(box(0.03, 0.12, 1.36), 0xaeb5b9, { p: [q * 1.212, 1.5 + i * 0.145, z] })),
          ),
        ),
        ...Array.from({ length: 9 }, (_, i) => part(box(1.7, 0.12, 0.03), 0xaeb5b9, { p: [0, 1.5 + i * 0.145, -3.79] })),
      ]),
      tint({ metalness: 0.6, roughness: 0.4 }),
    );
    add(
      fuse([
        part(box(2.1, 1.12, 0.03), 0xffffff, { p: [0, 2.05, 3.84], r: [-0.145, 0, 0] }),
        ...[1, -1].flatMap((q) => [
          part(box(0.03, 0.85, 0.72), 0xffffff, { p: [q * 1.2, 2.1, 3.2] }),
          part(box(0.03, 0.85, 0.6), 0xffffff, { p: [q * 1.2, 2.1, 2.3] }),
        ]),
      ]),
      dark,
    );
    bar(1.9, 3.02, 3.0);
    flanks(root, 'İTFAİYE', '#ffffff', 1.8, 0.36, 1.235, 2.78, -1.0);
    const front = word('İTFAİYE', '#ffffff', 1.2, 0.24);
    front.position.set(0, 1.42, 3.97);
    root.add(front);
  } else {
    const yellow = 0xf0b21c;
    R = 0.42;
    track = 0.94;
    axles = [2.35, -1.9];
    add(
      fuse([
        part(slab([[1.35, 0.5], [3.4, 0.5], [3.5, 1.15], [3.15, 2.2], [2.9, 2.35], [1.35, 2.35]], 2.1, 0.08), yellow), // prettier-ignore
        part(box(2.0, 0.28, 6.9), 0x1a1c1e, { p: [0, 0.6, 0] }),
        part(box(2.24, 0.14, 4.7), 0x8b9296, { p: [0, 0.98, -1.15] }),
        ...[1, -1].map((q) => part(box(0.08, 0.2, 4.7), yellow, { p: [q * 1.12, 1.06, -1.15] })),
        part(box(2.1, 0.9, 0.1), 0x3a4044, { p: [0, 1.45, 1.12] }),
        part(cyl(0.13, 0.13, 0.6, 16), 0x2c3134, { p: [0, 1.16, 0.95], r: [0, 0, Math.PI / 2] }),
        part(soft(2.12, 0.3, 0.26), 0xe9e7e0, { p: [0, 0.58, 3.45] }),
        part(box(1.2, 0.3, 0.05), 0x14171a, { p: [0, 0.95, 3.49] }),
        ...[0, 1, 2, 3, 4, 5].map((i) =>
          part(box(0.19, 0.16, 0.03), i % 2 ? 0xd8222a : 0xf2f2ee, { p: [-0.9 + i * 0.36, 0.98, -3.52] }),
        ),
      ]),
      tint(),
    );
    add(
      fuse([
        part(box(1.84, 0.84, 0.03), 0xffffff, { p: [0, 1.68, 3.36], r: [-0.32, 0, 0] }),
        ...[1, -1].map((q) => part(box(0.03, 0.66, 0.95), 0xffffff, { p: [q * 1.052, 1.75, 2.45] })),
      ]),
      dark,
    );
    bar(1.3, 2.46, 2.1);
    flanks(root, 'ÇEKİCİ', '#1d2124', 1.05, 0.26, 1.07, 1.1, 2.35);
    // A broken-down car on the bed
    const k = carKit('sedan', 0.045, 420),
      load = new THREE.Group(),
      w = k.s.W / 2 - 0.12;
    const body = new THREE.Mesh(k.geo, k.skin({ solid: true, color: 0x35506e }));
    body.castShadow = true;
    load.add(
      body,
      new THREE.Mesh(
        fuse(
          k.s.axles.flatMap((z) =>
            [w, -w].map((x) =>
              part(cyl(k.s.wheel, k.s.wheel, 0.2, 18), 0x17181a, { r: [0, 0, Math.PI / 2], p: [x, k.s.wheel, z] }),
            ),
          ),
        ),
        tint({ roughness: 0.9 }),
      ),
    );
    load.position.set(0, 1.05, -1.2);
    root.add(load);
  }

  // Head and tail lamps for the trucks; the cars have theirs painted on
  let lamps = null;
  if (!u) {
    const z = kind === 'fire' ? [4.07, -3.8] : [3.6, -3.53],
      y = kind === 'fire' ? 0.72 : 0.7,
      head = new THREE.MeshStandardMaterial({ color: 0xf6f4ea, emissive: 0xfff1cf, emissiveIntensity: 0.3, roughness: 0.2 }),
      tail = new THREE.MeshStandardMaterial({ color: 0x8c1018, emissive: 0xff1a12, emissiveIntensity: 0.1, roughness: 0.3 });
    add(fuse([0.88, -0.88].map((x) => part(soft(0.3, 0.17, 0.05), 0xffffff, { p: [x, y, z[0]] }))), head, false);
    add(fuse([0.9, -0.9].map((x) => part(soft(0.22, 0.17, 0.05), 0xffffff, { p: [x, y, z[1]] }))), tail, false);
    lamps = { head, tail };
  }
  const g = wheelGeo(R, kind === 'fire' ? 0.3 : 0.22, R * 0.64, false),
    tyre = fuse([g.tyre, g.dark, g.metal]),
    rubber = tint({ roughness: 0.75 });
  const wheels = axles.flatMap((z) =>
    [1, -1].map((q) => {
      const m = new THREE.Mesh(tyre, rubber);
      m.position.set(q * track, R, z);
      m.rotation.set(0, q < 0 ? Math.PI : 0, 0, 'YXZ');
      m.castShadow = true;
      m.userData.q = q;
      root.add(m);
      return m;
    }),
  );
  const [bg, bm] = contactShadow(kind === 'fire' ? 2.4 : 1.95, spec.L),
    blob = new THREE.Mesh(bg, bm);
  blob.renderOrder = 8;
  root.add(blob);
  return {
    root,
    spec,
    R,
    /** on: lights flashing; t: seconds; n: 0 by day to 1 by night */
    light(on, t, n) {
      const f = Math.floor(t * 7) % 6;
      lights[0].emissiveIntensity = on && (f === 0 || f === 2) ? 5 : 0.12;
      lights[1].emissiveIntensity = on && (f === 3 || f === 5) ? 5 : 0.12;
      if (u) {
        u.lampF.value = 0.35 + n * 4.5;
        u.lampR.value = n * 1.1;
      } else {
        lamps.head.emissiveIntensity = 0.3 + n * 4;
        lamps.tail.emissiveIntensity = 0.1 + n * 1.6;
      }
    },
    roll(a) {
      for (const w of wheels) w.rotation.x = a * w.userData.q;
    },
  };
}
