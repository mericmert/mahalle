import { CAR_COLORS } from './cars.js';
import * as THREE from 'three';
import { rng, pointInPolygon, centroid, closestOnSegment } from '../core/mathx.js';
import { part, fuse, box, soft, cyl, instances } from '../core/geo.js';
import { PLACES, AREAS, PATHS, BUS_STOPS, WORLD_RADIUS } from '../data/places.js';
import { WAYS } from '../data/grounds.js';
import { ZONES, ROBOTS } from '../data/takeover.js';
import { sampleLine, stopSpot } from './roadNet.js';
import { textSign, glow } from './textures.js';

const vmat = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o });

const lampGeo = () =>
  fuse([
    part(cyl(0.06, 0.1, 7, 14), 0x4b5258, { p: [0, 3.5, 0] }),
    part(box(0.09, 0.09, 1.8), 0x4b5258, { p: [0, 6.95, 0.85] }),
    part(soft(0.26, 0.1, 0.6), 0x4b5258, { p: [0, 6.95, 1.7] }),
  ]);
export const benchGeo = () =>
  fuse([
    ...[-0.16, 0, 0.16].map((z) => part(soft(1.7, 0.05, 0.13), 0x9c6b41, { p: [0, 0.46, z] })),
    ...[0.68, 0.84].map((y) => part(soft(1.7, 0.12, 0.05), 0x9c6b41, { p: [0, y, -0.27], r: [-0.18, 0, 0] })),
    ...[-0.7, 0.7].flatMap((x) => [
      part(soft(0.06, 0.46, 0.42), 0x3a4044, { p: [x, 0.23, 0] }),
      part(soft(0.06, 0.5, 0.05), 0x3a4044, { p: [x, 0.66, -0.25] }),
    ]),
  ]);

export function scooterGeo() {
  return fuse([
    part(soft(0.19, 0.07, 0.86), 0x23282c, { p: [0, 0.17, -0.02] }),
    part(soft(0.15, 0.012, 0.7), 0x19c3a6, { p: [0, 0.212, -0.02] }),
    part(cyl(0.028, 0.034, 1.02, 20), 0x23282c, { p: [0, 0.68, 0.47], r: [-0.14, 0, 0] }),
    part(cyl(0.02, 0.02, 0.5, 16), 0x1a1d20, { p: [0, 1.18, 0.4], r: [0, 0, Math.PI / 2] }),
    part(soft(0.07, 0.07, 0.05), 0xfff2cc, { p: [0, 1.06, 0.45] }),
    part(soft(0.1, 0.05, 0.26), 0x19c3a6, { p: [0, 0.27, 0.5] }),
    ...[-0.5, 0.55].flatMap((z) => [
      part(new THREE.TorusGeometry(0.083, 0.023, 12, 32), 0x111316, { p: [0, 0.105, z], r: [0, Math.PI / 2, 0] }),
      part(cyl(0.064, 0.064, 0.034, 28), 0x9aa2a6, { p: [0, 0.105, z], r: [0, 0, Math.PI / 2] }),
    ]),
    ...[-1, 1].map((s) => part(cyl(0.024, 0.024, 0.12, 16), 0x0c0d0e, { p: [s * 0.2, 1.18, 0.4], r: [0, 0, Math.PI / 2] })),
    part(new THREE.TorusGeometry(0.13, 0.012, 8, 24, 2.2), 0x23282c, { p: [0, 0.105, -0.5], r: [0, Math.PI / 2, 0] }),
  ]);
}

export function buildProps(net, world, noPlant = []) {
  const root = new THREE.Group(),
    r = rng(31),
    inWorld = (x, z) => Math.hypot(x, z) < WORLD_RADIUS + 25;
  const keep = Object.values(PLACES);
  const onPath = (x, z) =>
    [...PATHS, ...WAYS].some(([half, pts]) =>
      pts.slice(1).some((b, i) => closestOnSegment(x, z, ...pts[i], ...b).d < half + 0.9),
    );
  const routes = ROBOTS.map((r) => [0.4, [...r.loop, r.loop[0]]]).filter((_, i) => ROBOTS[i].type !== 'watcher');
  const onRoute = (x, z) =>
    routes.some(([half, pts]) => pts.slice(1).some((b, i) => closestOnSegment(x, z, ...pts[i], ...b).d < half + 0.9)) ||
    ZONES.some((q) => Math.hypot(q.relay.x - x, q.relay.z - z) < 4);
  const free = (x, z, m) =>
    !noPlant.some((q) => pointInPolygon(x, z, q)) &&
    !onRoute(x, z) &&
    !onPath(x, z) &&
    inWorld(x, z) &&
    !net.onRoad(x, z, m) &&
    !world.blocked(x, z, m + 0.5) &&
    !keep.some((p) => Math.hypot(p.x - x, p.z - z) < 4.5);

  // ---- Simit cart, bakery tray ----
  const ct = PLACES.cart,
    cart = new THREE.Mesh(
      fuse([
        part(box(1.9, 0.75, 0.95), 0xc23b2c, { p: [0, 0.78, 0] }),
        part(box(2, 0.06, 1.05), 0xe9c98a, { p: [0, 1.18, 0] }),
        ...[-0.9, 0.9].map((x) => part(cyl(0.025, 0.025, 1.2, 6), 0xd9d4c6, { p: [x, 1.8, -0.4] })),
        ...[-0.9, 0.9].map((x) => part(cyl(0.025, 0.025, 1.2, 6), 0xd9d4c6, { p: [x, 1.8, 0.4] })),
        part(box(2.2, 0.08, 1.3), 0xf3ead4, { p: [0, 2.42, 0] }),
        part(box(2.24, 0.2, 1.34), 0xc23b2c, { p: [0, 2.32, 0], s: [1, 0.6, 1] }),
        ...[-0.6, 0.6].map((x) => part(cyl(0.28, 0.28, 0.07, 18), 0x2a2d30, { p: [x, 0.28, 0.5], r: [Math.PI / 2, 0, 0] })),
        ...Array.from({ length: 21 }, (_, i) =>
          part(new THREE.TorusGeometry(0.11, 0.035, 6, 14), 0xb9722c, {
            p: [-0.75 + (i % 7) * 0.25, 1.25 + Math.floor(i / 14) * 0.06, i % 14 < 7 ? -0.2 : 0.2],
            r: [Math.PI / 2, 0, 0],
          }),
        ),
      ]),
      vmat(),
    );
  cart.position.set(ct.x, 0, ct.z);
  cart.rotation.y = ct.yaw;
  cart.castShadow = cart.receiveShadow = true;
  root.add(cart);
  world.addBox(ct.x, ct.z, 2, 1.1, ct.yaw, 2.4);
  const cs = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.42),
    new THREE.MeshStandardMaterial({ map: textSign('SİMİT', { bg: '#c23b2c', fg: '#ffeec6', h: 128, font: 92 }) }),
  );
  cs.position.set(0, 0.8, 0.49);
  cart.add(cs);

  // ---- Scooter dock ----
  const dk = PLACES.dock,
    dock = new THREE.Mesh(
      fuse([
        part(box(4.6, 0.08, 1.7), 0x2c3a40, { p: [0, 0.04, 0] }),
        part(box(0.5, 1.9, 0.16), 0x19c3a6, { p: [-2, 1, -0.5] }),
        ...[-0.9, 0.2, 1.3].map((x) => part(box(0.08, 0.5, 0.4), 0x9aa4a8, { p: [x, 0.3, 0.55] })),
      ]),
      vmat(),
    );
  dock.position.set(dk.x, 0, dk.z);
  dock.rotation.y = dk.yaw;
  dock.castShadow = dock.receiveShadow = true;
  root.add(dock);

  // ---- Benches ----
  const benches = [
    PLACES.bench,
    PLACES.bench2,
    { x: 122, z: -240, yaw: 0.9 },
    { x: 158, z: -220, yaw: -1.2 },
    { x: 19.5, z: 104.6, yaw: 2.6 },
  ];
  root.add(instances(benchGeo(), vmat(), benches));
  benches.forEach((b) => world.addBox(b.x, b.z, 1.7, 0.5, b.yaw, 0.48));

  // ---- Bus stops (positions verified) ----
  for (const [x, z] of BUS_STOPS.slice(1)) {
    // the first one, outside the mall, is modelled in mall.js
    const spot = inWorld(x, z) && stopSpot(net, world, x, z);
    if (!spot) continue;
    const { x: px, z: pz, yaw } = spot;
    const m = new THREE.Mesh(
      fuse([
        part(box(3.6, 0.1, 1.5), 0xe5e8e8, { p: [0, 2.5, 0] }),
        ...[-1.7, 1.7].map((q) => part(box(0.08, 2.5, 0.08), 0x4a5257, { p: [q, 1.25, -0.6] })),
        part(box(3.4, 1.7, 0.04), 0x9db7c0, { p: [0, 1.4, -0.62] }),
        part(box(2.4, 0.07, 0.4), 0x4a5257, { p: [-0.3, 0.5, -0.35] }),
        part(box(0.08, 2.9, 0.08), 0x4a5257, { p: [2.3, 1.45, 0.3] }),
        part(box(0.6, 0.6, 0.06), 0x1c65b0, { p: [2.3, 2.7, 0.3] }),
      ]),
      vmat(),
    );
    m.position.set(px, 0.05, pz);
    m.rotation.y = yaw;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    world.addBox(px - Math.sin(yaw) * 0.6, pz - Math.cos(yaw) * 0.6, 3.5, 0.2, yaw, 2.6);
  }

  // ---- Street furniture and planting: PLACEHOLDER positions along real streets ----
  const trees = [],
    cyps = [],
    lamps = [],
    pools = [],
    parked = [],
    addTree = (x, z, s) => {
      trees.push({ x, z, s, yaw: r() * 6, color: new THREE.Color().setHSL(0.24 + r() * 0.05, 0.12, 0.86 + r() * 0.12).getHex() });
      world.addCircle(x, z, 0.24 * s, 4);
    };
  for (const road of net.roads) {
    const major = road.cls !== 'living_street' && road.cls !== 'residential',
      side = r() < 0.5 ? 1 : -1;
    for (const s of sampleLine(road.pts, major ? 27 : 34, 9)) {
      const o = (road.w / 2 + 0.75) * side,
        x = s.x - s.dz * o,
        z = s.z + s.dx * o;
      if (!inWorld(x, z) || net.onRoad(x, z, 0.4) || world.blocked(x, z, 0.4)) continue;
      const yaw = Math.atan2(s.dz * side, -s.dx * side);
      lamps.push({ x, z, yaw });
      world.addCircle(x, z, 0.12, 7);
      pools.push({ x: x + Math.sin(yaw) * 1.7, z: z + Math.cos(yaw) * 1.7, y: 0.11 });
    }
    for (const s of sampleLine(road.pts, 12, 4))
      for (const sd of [-1, 1]) {
        const o = (road.w / 2 + 2) * sd,
          x = s.x - s.dz * o,
          z = s.z + s.dx * o;
        if (r() < (major ? 0.62 : 0.3) && free(x, z, 0.9)) addTree(x, z, 0.95 + r() * 0.55);
      }
    if (road.cls === 'living_street' || road.cls === 'residential')
      for (const s of sampleLine(road.pts, 6.4, 8)) {
        const o = (road.w / 2 - 0.35) * side,
          x = s.x - s.dz * o,
          z = s.z + s.dx * o;
        if (r() < 0.55 && inWorld(x, z) && !net.onRoad(x, z, 2.2, road.id) && !world.blocked(x, z, 1.2)) {
          const yaw = Math.atan2(s.dx, s.dz) + (r() < 0.5 ? Math.PI : 0);
          parked.push({ x, z, y: 0.07, yaw, color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] });
          world.addBox(x, z, 1.8, 4.3, yaw, 1.35);
        }
      }
  }
  for (const [poly, n, cy] of [
    [AREAS.courtyard, 64, 0.25],
    [AREAS.park, 46, 0.18],
  ]) {
    const [cx, cz] = centroid(poly);
    for (let i = 0, k = 0; i < 1600 && k < n; i++) {
      const x = cx + (r() - 0.5) * 150,
        z = cz + (r() - 0.5) * 160;
      if (!pointInPolygon(x, z, poly) || !free(x, z, 1.6) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue;
      k++;
      if (r() < cy) {
        cyps.push({ x, z, s: 0.8 + r() * 0.5 });
        world.addCircle(x, z, 0.35, 6);
      } else addTree(x, z, 0.9 + r() * 0.6);
    }
  }
  for (let i = 0; i < 900 && trees.length < 620; i++) {
    const a = r() * 6.283,
      R = 60 + r() * 310,
      x = Math.cos(a) * R,
      z = Math.sin(a) * R;
    if (!pointInPolygon(x, z, AREAS.plaza) && free(x, z, 2.2)) addTree(x, z, 0.8 + r() * 0.8);
  }
  const pits = trees.filter((t) => net.nearest(t.x, t.z)?.d < 14 || pointInPolygon(t.x, t.z, AREAS.plaza)); // kerbed soil square round street trees
  root.add(
    instances(
      fuse([
        part(box(1.1, 0.06, 1.1), 0x3f3427),
        ...[0, 1, 2, 3].map((i) =>
          part(box(1.24, 0.1, 0.1), 0xa9a69d, {
            p: [Math.sin((i * Math.PI) / 2) * 0.57, 0.01, Math.cos((i * Math.PI) / 2) * 0.57],
            r: [0, (i * Math.PI) / 2, 0],
          }),
        ),
      ]),
      vmat({ roughness: 0.95 }),
      pits.map((t) => ({ x: t.x, z: t.z, y: 0.04 })),
      { cast: false },
    ),
    instances(lampGeo(), vmat(), lamps),
  );
  const bulb = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffc777, emissiveIntensity: 0 });
  root.add(instances(box(0.2, 0.04, 0.5).translate(0, 6.89, 1.7), bulb, lamps, { cast: false }));
  const poolMat = new THREE.MeshBasicMaterial({
    map: glow(true),
    color: 0x000000,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -24,
    polygonOffsetUnits: -120,
  }); // brightens what it falls on, so the surface stays visible
  const lightPools = instances(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), poolMat, pools, {
    cast: false,
    receive: false,
  });
  lightPools.renderOrder = 20;
  root.add(lightPools);

  // ---- Street-name plates at real streets ----
  const seen = {};
  for (const road of net.roads) {
    if (!road.name) continue;
    for (const s of sampleLine(road.pts, 60, 14)) {
      const o = road.w / 2 + 1.5,
        x = s.x - s.dz * o,
        z = s.z + s.dx * o;
      if (!free(x, z, 0.4) || Math.hypot(x, z) > 330) continue;
      if ((seen[road.name] ??= []).some((q) => Math.hypot(q[0] - x, q[1] - z) < 130)) continue;
      seen[road.name].push([x, z]);
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(s.dx, s.dz);
      const pole = new THREE.Mesh(cyl(0.035, 0.035, 2.8, 8), new THREE.MeshStandardMaterial({ color: 0x6d757a }));
      pole.position.y = 1.4;
      pole.castShadow = true;
      g.add(pole);
      const map = textSign(road.name, { bg: '#b3262a', h: 128, font: 58, sub: 'ATAŞEHİR', border: '#fff' }),
        pm = new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
      for (const f of [0, Math.PI]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.43), pm);
        p.rotation.y = f;
        p.position.set(0, 2.55, f ? -0.045 : 0.045);
        g.add(p);
      }
      root.add(g);
      world.addCircle(x, z, 0.08, 3);
    }
  }
  return {
    root,
    bulb,
    poolMat,
    parked,
    trees: [
      { kind: 'leaf', list: trees },
      { kind: 'cypress', list: cyps },
    ],
  };
}
