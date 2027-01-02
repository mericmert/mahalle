import { FLOORS, KIOSKS, MENU_OF } from '../data/mallShops.js';
import { clamp } from '../core/mathx.js';

/**
 * The floor plan inside Brandium AVM: numbers only, no three.js, so it can be tested.
 * It stands far south of the city (ORIGIN) in a collision world of its own; nothing outside is drawn or met while you are in.
 * Local metres: x along the hall with the street door at +x, z across it, y 0 on the ground floor. Floor f lies at y = f * STOREY.
 * From visitors' photos: the oval open middle from the lower square to a glass vault, escalators across it, the glass lift.
 * ESTIMATED: every size here.
 */
export const ORIGIN = { x: 0, y: 20, z: 3000 },
  STOREY = 5,
  CLEAR = 4.35, // floor to ceiling
  HALL = { x: 36, z: 14 }, // half the size of the public part
  DEEP = 7, // shops on the long sides
  DEEP_END = 8, // shops at the ends
  LANE = { x0: -16, x1: -4, z: 1.3 }, // escalators: up at z > 0, down at z < 0
  BELT = 0.85, // m/s
  LIFT = { x0: 4.1, x1: 6.5, z: 1.25, door: [3.1, 0] },
  TOP = 2;
const rad = (x0, x1, zz, left, right, n = 7) => {
  // rectangle whose corners are round on the sides asked for
  const R = 4.5,
    out = [],
    arc = (cx, cz, a0) => {
      for (let i = 0; i <= n; i++) {
        const a = a0 + (i / n) * (Math.PI / 2);
        out.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
      }
    };
  right ? arc(x1 - R, zz - R, 0) : out.push([x1, zz]);
  left ? arc(x0 + R, zz - R, Math.PI / 2) : out.push([x0, zz]);
  left ? arc(x0 + R, -zz + R, Math.PI) : out.push([x0, -zz]);
  right ? arc(x1 - R, -zz + R, -Math.PI / 2) : out.push([x1, -zz]);
  return out;
};
/** Openings in the floors above the lower square. On floors with an escalator going up, a tongue of floor reaches its foot. */
export const WEST = rad(-20, -4, 8, true, false),
  EAST = rad(4, 24, 8, false, true),
  TONGUE = { x0: -20, x1: LANE.x0, z: 1.75 };
/** The outline of the western opening on floor f, with the tongue cut in. */
export const westHole = (f) => {
  if (f === TOP) return WEST;
  const i = WEST.findIndex(([, z], j) => j && z < 0),
    { x0, x1, z } = TONGUE;
  return [...WEST.slice(0, i), [x0, z], [x1, z], [x1, -z], [x0, -z], ...WEST.slice(i)];
};
/** Railings of floor f as straight pieces [[x, z], [x, z]], with gaps where the escalators arrive and leave. */
export const rails = (f) =>
  [westHole(f), EAST].flatMap((pts) =>
    pts.flatMap((a, i) => {
      const b = pts[(i + 1) % pts.length],
        gate = a[0] === b[0] && (a[0] === LANE.x1 || (a[0] === LANE.x0 && f < TOP)) && Math.abs(a[1]) > 1 && a[1] * b[1] < 0;
      if (!gate) return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.01 ? [[a, b]] : [];
      const s = Math.sign(a[1]) * 1.4;
      return [
        [a, [a[0], s]],
        [[a[0], -s], b],
      ];
    }),
  );
/** Glowing columns on every floor. */
export const COLUMNS = [-21.9, -2.9, 8, 26.2].flatMap((x) => [-9.5, 9.5].map((z) => [x, z]));
const inPoly = (x, z, pts) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i],
      [p, q] = pts[j];
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c;
  }
  return c;
};
const onTongue = (f, x, z) => f < TOP && x < TONGUE.x1 && x > TONGUE.x0 && Math.abs(z) < TONGUE.z;
/** Is there no floor here? */
export const open = (f, x, z) => f > -1 && !onTongue(f, x, z) && (inPoly(x, z, WEST) || inPoly(x, z, EAST));
export const onLane = (x, z) => x >= LANE.x0 && x < LANE.x1 + 0.05 && Math.abs(z) < LANE.z;
/** The ground under feet at height y (local). */
export function ground(x, z, y) {
  let g = -STOREY;
  for (let f = 0; f <= TOP; f++) if (f * STOREY <= y + 0.4 && !open(f, x, z)) g = f * STOREY;
  if (onLane(x, z)) {
    const t = Math.min(1, (x - LANE.x0) / (LANE.x1 - LANE.x0));
    for (let f = -1; f < TOP; f++) {
      const h = (f + t) * STOREY;
      if (h <= y + 0.5 && h > g) g = h;
    }
  }
  return g;
}
export const floorOf = (y) => clamp(Math.round(y / STOREY - 0.1), -1, TOP);
/** Height of whatever is overhead (local), for the camera. */
export function ceiling(x, z, y) {
  for (let f = floorOf(y); f < TOP; f++) if (!open(f + 1, x, z)) return f * STOREY + CLEAR;
  return Math.abs(z) < 8.2 && x > -20.5 && x < 24.5 ? TOP * STOREY + 9 : TOP * STOREY + CLEAR;
}

/**
 * Every unit: { ...shop, f, side, at: [x, z] the middle of its front, yaw: it faces the hall, w, d, id }.
 * Inside a unit local x runs along the front and z goes from 0 at the front to -d at the back.
 */
export const UNITS = [];
for (const fl of FLOORS) {
  for (const side of ['w', 'n', 's', 'e']) {
    const long = side === 'n' || side === 's';
    let p = long ? -HALL.x : -HALL.z;
    for (const q of fl[side]) {
      const w = q.gap ?? q.w,
        mid = p + w / 2;
      p += w;
      if (q.gap) continue;
      UNITS.push({
        ...q,
        menu: q.menu ?? MENU_OF[q.name],
        f: fl.f,
        side,
        w,
        d: long ? DEEP : DEEP_END,
        door: q.door ?? Math.min(2, w * 0.5),
        at: side === 'n' ? [mid, -HALL.z] : side === 's' ? [mid, HALL.z] : side === 'w' ? [-HALL.x, mid] : [HALL.x, mid],
        yaw: { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[side],
        id: UNITS.length,
      });
    }
  }
}
/** A point of a unit in the local frame of the mall. */
export const unitAt = (u, x, z) => ({
  x: u.at[0] + Math.cos(u.yaw) * x + Math.sin(u.yaw) * z,
  z: u.at[1] - Math.sin(u.yaw) * x + Math.cos(u.yaw) * z,
});
export const KIOSK = KIOSKS.map((k) => ({ ...k, f: k.at[0], x: k.at[1], z: k.at[2] }));
/** The street door on the ground floor: the corridor between Starbucks and Kara Fırın. */
export const DOOR = { x: HALL.x + DEEP_END, z: 0, half: 4, in: [HALL.x + 5.6, 0] };

/** Tables of the food floor: { x, z, yaw }, four chairs each. */
export const TABLES = [];
for (const s of [-1, 1])
  for (const x of [HALL.x + 2.2, HALL.x + 5.4]) for (let z = -12; z <= 12.1; z += 3) TABLES.push({ x: s * x, z, yaw: 0 });
for (let x = 9.6; x <= 34; x += 3.1) for (const z of [-16.2, -19]) TABLES.push({ x, z, yaw: 0 });
for (const x of [-32.6, -28.4]) for (const z of [-7.6, -4.6, 4.6, 7.6]) TABLES.push({ x, z, yaw: 0 });
for (const x of [30.6, 34.4]) for (const z of [-7.6, -4.6, 4.6, 7.6]) TABLES.push({ x, z, yaw: 0 });
/** Chairs: { x, z, yaw: where you look, f }. Benches stand in the halls of the other floors. */
export const CHAIRS = TABLES.flatMap((t) =>
  [
    [-0.42, 0.78, Math.PI],
    [0.42, 0.78, Math.PI],
    [-0.42, -0.78, 0],
    [0.42, -0.78, 0],
  ].map(([x, z, yaw]) => ({ x: t.x + x, z: t.z + z, yaw, f: TOP })),
);
export const BENCHES = [-1, 0, 1].flatMap((f) =>
  [
    [-12, 1],
    [14, 1],
    [-12, -1],
    [14, -1],
  ].map(([x, s]) => ({ x, z: s * 9.7, yaw: s > 0 ? 0 : Math.PI, f })),
);

/** ZİFİR's advertising screens, one a floor. */
export const SCREENS = [-1, 0, 1, 2].map((f) => ({
  f,
  x: f === 0 ? 25.6 : f === 2 ? -21.6 : 0,
  z: f === 0 || f === 2 ? 0 : 10.2,
  yaw: f === 0 ? Math.PI / 2 : f === 2 ? -Math.PI / 2 : 0,
  id: `ekran${f}`,
}));

/** The raffle car on its red stand: a Mercedes the player can win (see `win` in src/game/mall.js). */
export const PRIZE = { x: -28, z: 0, f: -1, yaw: 0.6 };
/** Cars on show in the showroom. */
export const CARS = [
  ...UNITS.filter((u) => u.kind === 'cars').flatMap((u) =>
    [-5.4, 5.4].map((x, i) => ({
      ...unitAt(u, x, -3.5),
      f: u.f,
      up: 0.1,
      yaw: u.yaw + (i ? -0.5 : 0.5),
      color: [0xf1f1ee, 0x1f3f66][i],
    })),
  ),
].map((c) => ({ x: ORIGIN.x + c.x, z: ORIGIN.z + c.z, y: ORIGIN.y + c.f * STOREY + c.up, yaw: c.yaw, color: c.color }));

// ---- Where visitors walk: a small net of points, joined by lines; `belt` lines are escalators ----
export const NODES = [];
const node = (f, x, z, o = {}) => NODES.push({ f, x, z, to: [], ...o }) - 1,
  join = (a, b) => {
    NODES[a].to.push(b);
    NODES[b].to.push(a);
  };
const feet = {},
  heads = {};
for (let f = -1; f <= TOP; f++) {
  const ring = [
      [-28, 11.4],
      [-16, 11.4],
      [-2, 11.4],
      [12, 11.4],
      [29.6, 11.4],
      [26.2, 2.6],
      [29.6, -11.4],
      [12, -11.4],
      [-2, -11.4],
      [-16, -11.4],
      [-28, -11.4],
      [-22.2, f === TOP ? 2.6 : 0.9], // in line with the tongue of floor that leads to the escalator
    ].map(([x, z]) => node(f, x, z, { shop: Math.abs(z) > 11 })),
    bridge = node(f, 0, 0);
  ring.forEach((a, i) => join(a, ring[(i + 1) % ring.length]));
  join(ring[2], bridge);
  join(ring[8], bridge);
  feet[f] = [node(f, LANE.x0 - 1, 0.7), node(f, LANE.x0 - 1, -0.7)];
  heads[f] = [node(f, LANE.x1 + 1.3, 0.7), node(f, LANE.x1 + 1.3, -0.7)];
  if (f < TOP) for (const q of feet[f]) join(q, ring[11]);
  if (f > -1) for (const q of heads[f]) join(q, bridge);
}
for (let f = -1; f < TOP; f++) {
  NODES[feet[f][0]].to.push(heads[f + 1][0]); // up
  NODES[heads[f + 1][1]].to.push(feet[f][1]); // down
}
