import * as THREE from 'three';
import { rng, signedArea, centroid, pointInPolygon } from '../core/mathx.js';
import { Mesher, instances, box } from '../core/geo.js';
import { Kit } from '../core/kit.js';
import { facade, shopfronts, groundFloor } from './textures.js';
import { surface, officeLights } from './photos.js';
import { drawnHere } from './mall.js';
import * as S from './signs.js';
import { BUILDINGS } from '../data/brandium.js';
import { HEIGHT_GUESS, MALL_ID, HOTEL_ID, FUEL_ID, TOWERS } from '../data/places.js';

const FLOOR = 3.2,
  BASE = 3.8;
const TINTS = [0xf0dcc0, 0xe9c9a6, 0xf3ead8, 0xd9b99a, 0xe8d6cf, 0xcfd6d3, 0xf2d9a8, 0xdcc6b8, 0xe4e0d6, 0xd6a98c];

/** Everything the renderer and the map legend need to know about one footprint. */
export function describe(b) {
  const area = Math.abs(signedArea(b.pts)),
    r = rng(parseInt(b.id.slice(2)))();
  if (b.id === MALL_ID) return { kind: 'mall', h: 16.4, heightVerified: false, skip: drawnHere };
  if (b.id === HOTEL_ID) return { kind: 'hotel', h: b.levels * FLOOR, heightVerified: true };
  if (b.id === FUEL_ID || b.kind === 'roof') return { kind: 'canopy', h: 5.4, heightVerified: false };
  if (TOWERS.includes(b.id)) return { kind: 'tower', h: BASE + HEIGHT_GUESS[b.id] * FLOOR, heightVerified: false };
  if (b.kind === 'construction') return { kind: 'concrete', h: 6 * FLOOR, heightVerified: false };
  if (area > 750 && b.pts[0][1] > 180) return { kind: 'industrial', h: 9, heightVerified: false };
  if (area < 60) return { kind: 'plain', h: 3.6, heightVerified: false };
  return { kind: 'apartment', h: BASE + (b.levels || 3 + Math.floor(r * 3)) * FLOOR, heightVerified: !!b.levels };
}

const grainy = (o) => {
  const m = new THREE.MeshStandardMaterial(o);
  m.userData.grain = 'concrete';
  return m;
};

/** Both parts follow the mapped outline; the height of the low one is a guess. */
const MALL_LOW = [
    [-10, 73],
    [-21, 62],
    [-14, 57],
    [-19, 51],
    [-5, 40],
    [13, 56],
  ],
  MALL_TALL = BUILDINGS.find((b) => b.id === MALL_ID).pts.slice(4);

export function buildBuildings(list, net, world) {
  const root = new THREE.Group(),
    buf = {},
    B = (k) => (buf[k] ??= new Mesher());
  const station = { at: null },
    lit = [],
    slabs = [],
    rails = [],
    units = [],
    col = new THREE.Color(),
    roofCol = new THREE.Color(),
    rand = rng(99);

  const extrude = (pts, d, seed, detail) => {
    if (signedArea(pts) < 0) pts = [...pts].reverse(); // outward normal of edge (dx,dz) is then (dz,-dx)
    const r = rng(seed),
      { kind, h } = d,
      wallKind = kind;
    col.set(
      kind === 'apartment'
        ? TINTS[Math.floor(r() * TINTS.length)]
        : kind === 'industrial'
          ? 0xc4c9cc
          : (d.tint ?? (kind === 'hotel' ? 0xfaf0df : 0xffffff)),
    );
    const office = kind.startsWith('office'),
      base = ['mall', 'office1', 'office2', 'industrial', 'plain', 'concrete'].includes(kind) ? 0 : BASE,
      bay = kind === 'apartment' ? 3.1 : kind === 'mall' ? 5 : 3.4,
      fl = kind === 'mall' ? h / 4 : kind === 'industrial' ? h / 4 : FLOOR;
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.3 || d.skip?.(a, b)) return;
      const dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l,
        n = [dz, 0, -dx],
        bays = Math.max(1, Math.round(l / bay)),
        u0 = Math.floor(r() * 4) / 4;
      // Wall is drawn from b to a so that it is counter-clockwise from outside.
      B(wallKind).wall(
        b,
        a,
        base,
        h,
        n,
        col,
        u0,
        u0 + bays / (office ? 6 : 4),
        0,
        (h - base) / fl / (office ? 6 : 4),
        base ? 1 : 0.72,
      );
      if (base) {
        const mid = [(a[0] + b[0]) / 2 + n[0] * 9, (a[1] + b[1]) / 2 + n[2] * 9];
        const shop = kind === 'hotel' ? false : detail && l > 8 && net.onRoad(...mid, 3);
        const s0 = Math.floor(r() * 8) / 8;
        shop
          ? B('shop').wall(b, a, 0, base, n, new THREE.Color(1, 1, 1), s0, s0 + Math.max(1, Math.round(l / 4.4)) / 8, 0, 1, 0.8)
          : B('base').wall(b, a, 0, base, n, col, u0, u0 + Math.max(1, Math.round(l / 4)) / 4, 0, 1, 0.74);
      }
      // Parapet back face + balconies
      if (detail && kind === 'apartment' && l > 9) {
        const floors = Math.round((h - base) / FLOOR);
        for (let k = 0; k < bays; k++) {
          if ((k + Math.round(u0 * 4)) % 2 === 0) continue;
          const t = ((k + 0.5) / bays) * l,
            x = a[0] + dx * t + n[0] * 0.6,
            z = a[1] + dz * t + n[2] * 0.6,
            yaw = Math.atan2(n[0], n[2]);
          for (let f = 0; f < floors; f++) {
            const y = base + f * FLOOR + 0.05,
              w = (l / bays) * 0.86;
            slabs.push({ x, y, z, yaw, s: [w, 1, 1] });
            rails.push({
              x: x + n[0] * 0.55,
              y: y + 0.55,
              z: z + n[2] * 0.55,
              yaw,
              s: [w, 1, 1],
              color: f % 2 ? 0xe9e4d8 : 0xd8d2c4,
            });
          }
        }
      }
    });
    // Roof
    const [cx, cz] = centroid(pts);
    if (kind === 'apartment' && pts.length === 4 && r() < 0.62) {
      roofCol.set([0xb5583c, 0xa84e36, 0xc0684a][Math.floor(r() * 3)]);
      const out = pts.map(([x, z]) => {
        const l = Math.hypot(x - cx, z - cz);
        return [x + ((x - cx) / l) * 0.6, z + ((z - cz) / l) * 0.6];
      });
      out.forEach((a, i) => {
        const b = out[(i + 1) % 4],
          A = new THREE.Vector3(a[0], h, a[1]),
          C = new THREE.Vector3(b[0], h, b[1]),
          T = new THREE.Vector3(cx, h + 2.6, cz);
        const n = new THREE.Vector3()
          .crossVectors(new THREE.Vector3().subVectors(T, A), new THREE.Vector3().subVectors(C, A))
          .normalize();
        if (n.y < 0) n.negate();
        const wide = A.distanceTo(C),
          up = T.distanceTo(A.clone().lerp(C, 0.5));
        roofCol.setScalar(0.72 + r() * 0.3);
        B('rooftile').tri(C.toArray(), A.toArray(), T.toArray(), n.toArray(), roofCol, [wide / 2, 0], [0, 0], [wide / 4, up / 2]);
        roofCol.set(0x6b4a3a);
        B('plain').tri(
          A.toArray(),
          C.toArray(),
          T.toArray(),
          [-n.x, -n.y, -n.z],
          roofCol,
          undefined,
          undefined,
          undefined,
          0.4,
          0.4,
          0.4,
        );
      });
    } else {
      roofCol.set(kind === 'mall' ? 0xb9b8b3 : 0x9d9a93);
      for (const f of THREE.ShapeUtils.triangulateShape(
        pts.map(([x, z]) => new THREE.Vector2(x, z)),
        [],
      )) {
        let [p, q, s] = f.map((i) => pts[i]);
        if ((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]) > 0) [q, s] = [s, q];
        B('plain').tri([p[0], h, p[1]], [q[0], h, q[1]], [s[0], h, s[1]], [0, 1, 0], roofCol);
      }
      if (detail)
        for (let k = 0, m = kind === 'mall' ? 9 : 2; k < m; k++) {
          const e = pts[Math.floor(rand() * pts.length)],
            t = rand() * 0.8,
            x = cx + (e[0] - cx) * t,
            z = cz + (e[1] - cz) * t;
          if (pointInPolygon(x, z, pts))
            units.push({ x, z, y: h, yaw: rand() * 3, s: [1.4 + rand() * 2, 0.9 + rand() * 1.5, 1.4 + rand() * 1.6] });
        }
      pts.forEach((a, i) => {
        // parapet, both faces
        const b = pts[(i + 1) % pts.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        if (d.skip?.(a, b)) return;
        const n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l],
          grey = roofCol.clone().multiplyScalar(1.15);
        B('plain').wall(b, a, h, h + 0.9, n, grey, 0, 1, 0, 1);
        B('plain').wall(a, b, h, h + 0.9, [-n[0], 0, -n[2]], grey, 0, 1, 0, 1);
      });
    }
  };

  for (const b of list) {
    if (TOWERS.includes(b.id)) continue; // mall.js draws R4's podium, residence.js the four blocks
    const d = describe(b);
    if (d.kind === 'canopy') {
      canopy(b, d);
      continue;
    }
    // The mall is one outline on the map. Its corner beside R4 is drawn low, so that the block can be seen from its own door.
    for (const [pts, h] of b.id === MALL_ID
      ? [
          [MALL_TALL, d.h],
          [MALL_LOW, 5.2],
        ]
      : [[b.pts, d.h]]) {
      world.addPolygon(pts, h);
      extrude(pts, { ...d, h }, parseInt(b.id.slice(2)), true);
    }
  }

  /** Mapped outline. The petrol station wears Shell colours, as in Street View; its pump layout is a guess. */
  function canopy(b, d) {
    const [cx, cz] = centroid(b.pts),
      fuel = b.id === FUEL_ID,
      xs = b.pts.map((p) => p[0]),
      zs = b.pts.map((p) => p[1]),
      w = (Math.max(...xs) - Math.min(...xs)) * 0.6,
      dd = (Math.max(...zs) - Math.min(...zs)) * 0.5,
      k = new Kit(),
      yaw = 0.42,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      at = (x, z) => [cx + x * c + z * s, cz - x * s + z * c];
    k.c(box(w, 0.95, dd), fuel ? 0xf6c400 : 0xf4f3ee, [0, d.h, 0]);
    k.c(box(w + 0.08, 0.26, dd + 0.08), fuel ? 0xd8222a : 0xc0392b, [0, d.h - 0.3, 0]);
    k.c(box(w - 0.4, 0.1, dd - 0.4), 0xf2f2ee, [0, d.h - 0.5, 0]);
    for (const q of [-1, 1]) {
      k.c(box(0.45, d.h, 0.45), 0xf1f0ec, [q * w * 0.32, d.h / 2, 0]);
      world.addBox(...at(q * w * 0.32, 0), 1, 1, yaw, d.h);
      if (!fuel) continue;
      for (const z of [-1.7, 1.7]) {
        const x = q * w * 0.32;
        k.c(box(1.1, 0.2, 0.9), 0xb9b6ad, [x, 0.12, z]);
        dispenser(k, x, z);
        world.addBox(...at(x, z), 1.1, 0.9, yaw, 1.9);
      }
    }
    if (fuel) {
      const pecten = (g, x, y, r) => {
        g.fillStyle = '#d8222a';
        g.beginPath();
        g.arc(x, y, r, Math.PI, 0);
        g.lineTo(x + r * 0.45, y + r * 0.72);
        g.lineTo(x - r * 0.45, y + r * 0.72);
        g.fill();
        g.fillStyle = '#f6c400';
        for (let i = 0; i < 7; i++) {
          const a = Math.PI + ((i + 0.5) / 7) * Math.PI;
          g.beginPath();
          g.moveTo(x, y + r * 0.6);
          g.lineTo(x + Math.cos(a - 0.17) * r * 0.88, y + Math.sin(a - 0.17) * r * 0.88);
          g.lineTo(x + Math.cos(a + 0.17) * r * 0.88, y + Math.sin(a + 0.17) * r * 0.88);
          g.fill();
        }
      };
      const face = new THREE.MeshStandardMaterial({
          map: S.board(
            (g, W, H) => {
              g.fillStyle = '#f6c400';
              g.fillRect(0, 0, W, H);
              pecten(g, 120, 78, 60);
              S.text(g, 'Shell', 340, 70, 92, '#d8222a', S.SANS, { weight: 800 });
            },
            512,
            130,
          ),
          emissive: 0xffffff,
          emissiveIntensity: 0,
        }),
        totem = new THREE.MeshStandardMaterial({
          map: S.board(
            (g, W, H) => {
              g.fillStyle = '#f7f6f2';
              g.fillRect(0, 0, W, H);
              g.fillStyle = '#f6c400';
              g.fillRect(0, 0, W, 190);
              pecten(g, W / 2, 106, 78);
              for (let i = 0; i < 4; i++) {
                S.text(g, ['V-Power', 'Kurşunsuz', 'Motorin', 'Otogaz'][i], 20, 240 + i * 66, 30, '#333', S.SANS, {
                  align: 'left',
                });
                g.fillStyle = '#1b1f22';
                g.fillRect(166, 220 + i * 66, 76, 40);
              }
            },
            256,
            512,
          ),
          emissive: 0xffffff,
          emissiveIntensity: 0,
        });
      face.emissiveMap = face.map;
      totem.emissiveMap = totem.map;
      lit.push(face, totem);
      for (const [x, z, ry] of [
        [0, dd / 2 + 0.07, 0],
        [0, -dd / 2 - 0.07, Math.PI],
        [w / 2 + 0.07, 0, Math.PI / 2],
        [-w / 2 - 0.07, 0, -Math.PI / 2],
      ])
        k.add(face, new THREE.PlaneGeometry(3.7, 0.92), [x, d.h, z], [0, ry, 0]);
      k.c(box(w + 15, 0.03, dd + 17), 0x6b6b6d, [0, 0.03, -2]); // forecourt, shop and price totem: positions guessed
      const sz = -dd / 2 - 7;
      k.c(box(13, 3.6, 5), 0xefeeea, [0, 1.8, sz]);
      k.c(box(13.2, 0.7, 5.3), 0xf6c400, [0, 3.75, sz]);
      k.c(box(13.25, 0.18, 5.35), 0xd8222a, [0, 3.42, sz]);
      k.c(box(10.6, 2.5, 0.08), 0x2a3238, [0, 1.45, sz + 2.52]);
      for (let i = 0; i < 6; i++) k.c(box(0.08, 2.5, 0.12), 0xd9d9d6, [-5.3 + i * 2.12, 1.45, sz + 2.55]);
      k.add(face, new THREE.PlaneGeometry(2.5, 0.62), [-4, 3.77, sz + 2.68]);
      world.addBox(...at(0, sz), 13, 5, yaw, 4.1);
      station.at = (u, v) => {
        const [x, z] = at(u, v);
        return { x, z };
      };
      const [tx, tz] = [w / 2 + 3, dd / 2 + 1];
      k.c(box(1.7, 5.6, 0.4), 0xe9e8e4, [tx, 2.8, tz]);
      for (const q of [0, Math.PI])
        k.add(totem, new THREE.PlaneGeometry(1.6, 3.4), [tx, 3.8, tz + (q ? -0.21 : 0.21)], [0, q, 0]);
      world.addBox(...at(tx, tz), 1.7, 0.5, yaw, 5.6);
    }
    const g = k.build({ roughness: 0.55 });
    g.position.set(cx, 0, cz);
    g.rotation.y = yaw;
    root.add(g);
  }

  /** A fuel dispenser with a screen, nozzles and hoses on both sides. Generic design. */
  function dispenser(k, x, z) {
    k.c(box(0.5, 1.32, 0.86), 0xeceae4, [x, 0.88, z]);
    k.c(box(0.56, 0.12, 0.92), 0x2c2f33, [x, 0.28, z]);
    k.c(box(0.44, 0.5, 0.8), 0x24282c, [x, 1.79, z]);
    k.c(box(0.56, 0.2, 0.94), 0xf6c400, [x, 2.13, z]);
    k.c(box(0.57, 0.06, 0.95), 0xd8222a, [x, 2.02, z]);
    for (const e of [-0.45, 0.45]) k.c(box(0.52, 1.72, 0.045), 0xf6c400, [x, 1.16, z + e]);
    for (const q of [-1, 1]) {
      const f = x + q * 0.255;
      k.c(box(0.012, 0.34, 0.56), 0x0e1215, [x + q * 0.226, 1.8, z]);
      for (let i = 0; i < 3; i++) k.c(box(0.006, 0.065, 0.34), 0x9fb59a, [x + q * 0.234, 1.9 - i * 0.1, z - 0.06]);
      k.c(box(0.012, 0.16, 0.12), 0x777c80, [f, 1.42, z + 0.27]);
      for (let i = 0; i < 12; i++)
        k.c(box(0.008, 0.02, 0.022), 0xe2e2de, [f + q * 0.008, 1.47 - Math.floor(i / 3) * 0.032, z + 0.24 + (i % 3) * 0.03]);
      k.c(box(0.01, 0.13, 0.3), 0xd8222a, [f, 1.44, z - 0.1]);
      [0x2f8f4e, 0xd8222a, 0x1b1d20].forEach((col, i) => {
        const n = z - 0.27 + i * 0.22;
        k.c(box(0.04, 0.36, 0.15), 0x3a3f44, [f, 1.1, n]);
        k.c(box(0.075, 0.12, 0.05), col, [f + q * 0.05, 1.17, n]);
        k.c(new THREE.CylinderGeometry(0.013, 0.016, 0.2, 10), 0xb9bcbf, [f + q * 0.055, 1.02, n], [0, 0, q * 0.25]);
        k.c(box(0.02, 0.15, 0.03), col, [f + q * 0.095, 1.13, n]);
        k.c(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(
              [
                [0.1, 1.2],
                [0.17, 0.85],
                [0.15, 0.42],
                [0.07, 0.34],
                [0.02, 0.6],
              ].map(([a, y], j) => new THREE.Vector3(f + q * a, y, n + j * 0.012)),
            ),
            22,
            0.014,
            7,
          ),
          0x17191b,
          [0, 0, 0],
        );
      });
    }
  }

  // Backdrop: PLACEHOLDER skyline beyond the mapped block. Not geography.
  const br = rng(2027);
  for (let i = 0; i < 520; i++) {
    const a = br() * Math.PI * 2,
      R = 372 + br() ** 0.8 * 520,
      x = Math.cos(a) * R,
      z = Math.sin(a) * R,
      w = 11 + br() * 12,
      dd = 10 + br() * 9;
    if (
      [
        [0, 0],
        [-w, -dd],
        [w, dd],
        [w, -dd],
        [-w, dd],
      ].some(([p, q]) => net.onRoad(x + p * 0.6, z + q * 0.6, 3))
    )
      continue;
    const tall = br() < 0.09 && R > 480,
      yaw = br() * 0.5,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    extrude(
      [
        [-w / 2, -dd / 2],
        [w / 2, -dd / 2],
        [w / 2, dd / 2],
        [-w / 2, dd / 2],
      ].map(([p, q]) => [x + p * c + q * s, z - p * s + q * c]),
      {
        kind: tall ? (br() < 0.5 ? 'office1' : 'office2') : 'apartment',
        h: BASE + (tall ? (14 + br() * 18) | 0 : (3 + br() * 4) | 0) * FLOOR,
      },
      5000 + i,
      false,
    );
  }

  const sets = {
    apartment: facade('apartment', 11),
    hotel: facade('hotel', 13),
    mall: facade('mall', 14),
    concrete: facade('concrete', 15),
    industrial: facade('industrial', 16),
    shop: shopfronts(),
    base: groundFloor(),
  };
  for (const k of ['office1', 'office2']) sets[k] = { ...surface(k), emissiveMap: officeLights(k) };
  for (const [k, m] of Object.entries(buf)) {
    if (k === 'rooftile') {
      const t = new THREE.MeshStandardMaterial({ ...surface(k), vertexColors: true });
      t.userData.own = true;
      const q = new THREE.Mesh(m.build(), t);
      q.castShadow = q.receiveShadow = true;
      root.add(q);
      continue;
    }
    const s = sets[k],
      mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: s ? 1 : 0.9,
        metalness: s ? 1 : 0,
        ...(s ?? {}),
        ...(s ? { emissive: 0xffffff, emissiveIntensity: 0 } : {}),
      });
    if (['apartment', 'hotel'].includes(k)) mat.userData.rooms = [4, 4];
    else if (k === 'base') mat.userData.rooms = [4, 1];
    if (s) {
      mat.metalness = 0;
      mat.metalnessMap = null;
      lit.push(mat);
    }
    const mesh = new THREE.Mesh(m.build(), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  const plain = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  root.add(
    instances(box(1, 0.14, 1.2), grainy({ color: 0xe6e2d8, roughness: 0.9 }), slabs),
    instances(box(1, 0.95, 0.06), plain, rails),
    instances(box(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xb4b5b2, roughness: 0.7 }), units),
  );
  return { root, lit, station };
}
