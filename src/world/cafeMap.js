import { pointInPolygon } from '../core/mathx.js';

/**
 * Where everything in Kaffee Schütz is: outline, floors, seats, till. Plain data, no three.js,
 * shared by the model (schutz.js, workinn.js), the guests, the camera and the rules.
 *
 * Local frame: +z points out of the shopfront, +x to the right as you face it. Metres.
 * The café room comes from the gap between two mapped buildings. WorkInn, the work area behind it,
 * is known from visitor photos (Jul 2024 to Mar 2026); its size and exact position are ESTIMATES.
 * You come in through the TERRACE, the glazed front part under a pergola roof where people smoke; an inner
 * door leads on to the till. Its arrangement is from visitor photos, its depth from the satellite picture.
 */
const O = [37, 86];
export const YAW = 0.7444;
const C = Math.cos(YAW),
  N = Math.sin(YAW);

export const toWorld = (x, z) => [O[0] + x * C + z * N, O[1] - x * N + z * C];
export const toLocal = (x, z) => [(x - O[0]) * C - (z - O[1]) * N, (x - O[0]) * N + (z - O[1]) * C];

/** The café itself. */
export const LOCAL = [
  [0, 0],
  [-19, 0],
  [-20.4, -0.6],
  [-27.5, -8.6],
  [-27.5, -13.1],
  [0, -13.1],
];
/** WorkInn: one step up, through the opening between the slatted pillars. */
export const WORK = [
  [-26, -13.1],
  [-10, -13.1],
  [-10, -20.5],
  [-21.5, -20.5],
  [-21.5, -27],
  [-26, -27],
];
export const OPENING = { x0: -25.05, x1: -22.7, slats: -21.4 }; // free way in, then timber slats up to `slats`
/** The smoking terrace in front of the café: from the inner glass wall (z 0) to the shopfront on the street. */
export const DEPTH = 6.4;
export const TERRACE = [
  [0, 0],
  [0, DEPTH],
  [-19.6, DEPTH],
  [-21.2, DEPTH - 1],
  [-20.4, -0.6],
  [-19, 0],
];
/** The way through the inner glass wall: x of the middle, clear width. The leaf hangs on the right and opens outwards. */
export const INNER_DOOR = { x: -8.6, w: 1.45 };
const ring = (list) => list.map(([x, z]) => toWorld(x, z));
export const FOOTPRINT = ring(LOCAL),
  WORK_FOOTPRINT = ring(WORK),
  TERRACE_FOOTPRINT = ring(TERRACE);

export const FLOOR = 0.085,
  WORK_FLOOR = 0.255,
  CEILING = 3.55,
  TERRACE_CEILING = 3.4,
  WORK_CEILING = 3.05;
const inWork = (x, z) => pointInPolygon(x, z, WORK_FOOTPRINT),
  inCafe = (x, z) => pointInPolygon(x, z, FOOTPRINT);
export const onTerrace = (x, z) => pointInPolygon(x, z, TERRACE_FOOTPRINT);
export const indoors = (x, z) => inCafe(x, z) || inWork(x, z) || onTerrace(x, z);
export const floorAt = (x, z) => (inWork(x, z) ? WORK_FLOOR : inCafe(x, z) || onTerrace(x, z) ? FLOOR : 0.055);
export const ceilingAt = (x, z) => (inWork(x, z) ? WORK_CEILING : onTerrace(x, z) ? TERRACE_CEILING : CEILING);

/** Stand at the till, facing the barista; and just inside the door. */
const at = (x, z, yaw) => {
  const [a, b] = toWorld(x, z);
  return { x: a, z: b, yaw: YAW + yaw };
};
export const TILL = at(-14, -7.9, 0),
  INSIDE_DOOR = at(-8.6, -2.6, Math.PI);
/** Where Ceyda stands: beside the pastry cabinet, with the door and the till in view. Invented. */
export const HOST = at(-7.8, -9.2, 0);
const BAR_SIT = FLOOR + 0.285;
/** Seats that belong to the three regulars. y: height of their feet. */
export const SEATS = [
  { ...at(-25.05, -9.4, Math.PI / 2), y: 0.13 },
  { ...at(-15.6, -0.98, 0), y: BAR_SIT },
  { ...at(-3.4, -7.1, Math.PI), y: 0.13 },
];

/** The player's people, between the door and the city pictures: Meriç opposite Mehmet, Aleyna alone with Koda. y: height of their feet. */
export const FRIENDS = {
  aleyna: { ...at(-4.2, -5.72, 0), y: FLOOR + 0.045, top: 0.82 },
  meric: { ...at(-1.7, -3.88, Math.PI), y: FLOOR + 0.045, top: 0.82 },
  mehmet: { ...at(-1.7, -5.32, 0), y: FLOOR + 0.045, top: 0.82 },
};
/** The table where no guest joins: the chair opposite Aleyna is for the player. */
const ALONE = [-4.2, -5.0];

// Tables. `size` is [along x, along z]; seats are [x, z, facing] and are also what gets drawn as a chair.
const pair = ([x, z], gap, alongX) =>
  alongX
    ? [
        [x - gap, z, Math.PI / 2],
        [x + gap, z, -Math.PI / 2],
      ]
    : [
        [x, z + gap, Math.PI],
        [x, z - gap, 0],
      ];
const row = ([x, z], gap, steps, alongX) =>
  steps.flatMap((s) =>
    alongX
      ? [
          [x + s, z + gap, Math.PI],
          [x + s, z - gap, 0],
        ]
      : [
          [x - gap, z + s, Math.PI / 2],
          [x + gap, z + s, -Math.PI / 2],
        ],
  );
export const TABLES = {
  /** Wall to wall: nobody must get caught in a gap beside them. Long counters along the inner glass wall, with high stools that look out over the terrace. */
  bar: [
    {
      p: [-15.05, -0.36],
      size: [6.9, 0.48],
      top: 1.06,
      seats: [-17.7, -16.65, -15.6, -14.55, -13.5, -12.45].map((x) => [x, -0.98, 0]),
    },
    { p: [-2.64, -0.36], size: [4.8, 0.48], top: 1.06, seats: [-4.25, -3.25, -2.25, -1.25].map((x) => [x, -0.98, 0]) },
  ],
  mural: [
    [-1.7, -4.6],
    [-1.7, -7],
    [-3.4, -7.8],
    [-1.7, -9.6],
    [-4.2, -5.0],
    [-4.4, -10.4],
  ].map((p) => ({ p, top: 0.82, seats: pair(p, 0.74, false) })),
  shared: [{ p: [-24.3, -9.4], size: [0.95, 2.3], top: 0.875, seats: row([-24.3, -9.4], 0.8, [-0.7, 0, 0.7], false) }],
  corner: [{ p: [-26.35, -11.6], top: 0.82, seats: pair([-26.35, -11.6], 0.74, false) }],
  /** Terrace tables at the bench under the glass wall: bench on one side, a chair on the other. */
  bench: [-17.35, -15.65, -13.95, -12.25, -4.3, -2.65, -1].map((x) => ({
    p: [x, 1.14],
    top: 0.82,
    seats: [
      [x, 0.4, 0],
      [x, 1.9, Math.PI],
    ],
  })),
  /** The other terrace tables. */
  terrace: [
    [-18.4, 4.95],
    [-15.6, 4.95],
    [-12.8, 4.95],
    [-17, 3.4],
    [-14.2, 3.4],
    [-3.2, 3.4],
    [-4.7, 4.95],
    [-1.7, 4.95],
  ].map((p) => ({ p, top: 0.82, seats: pair(p, 0.74, true) })),
  work: [
    {
      p: [-25.25, -16.8],
      size: [0.85, 1.7],
      seats: [
        [-24.45, -16.35, -Math.PI / 2],
        [-24.45, -17.25, -Math.PI / 2],
      ],
    },
    { p: [-23.75, -23.6], size: [0.95, 3], seats: row([-23.75, -23.6], 0.82, [-1, 0, 1], false) },
    { p: [-18.4, -17], size: [2.7, 0.95], seats: row([-18.4, -17], 0.82, [-0.9, 0, 0.9], true) },
    { p: [-13.6, -17], size: [2.9, 0.95], seats: row([-13.6, -17], 0.82, [-0.95, 0, 0.95], true) },
  ].map((t) => ({ ...t, top: WORK_FLOOR + 0.755 })),
};
/**
 * Every chair someone can sit on. lx, lz: local; x, z, yaw: world; floor; sit: height of someone's feet when seated;
 * kept: guests leave it free; top: height of its table; table: its entry in TABLES; cup, tag: see service.js; work: has a socket; smoke: on the terrace; step: for the bench, the way in between the tables.
 */
export const CHAIRS = Object.entries(TABLES).flatMap(([kind, list]) =>
  list.flatMap((t) =>
    t.seats.map(([lx, lz, a]) => {
      const [x, z] = toWorld(lx + Math.sin(a) * 0.05, lz + Math.cos(a) * 0.05);
      return {
        lx,
        lz,
        x,
        z,
        yaw: YAW + a,
        floor: kind === 'work' ? WORK_FLOOR : FLOOR,
        sit: kind === 'work' ? WORK_FLOOR + 0.075 : kind === 'bar' ? BAR_SIT : FLOOR + 0.045,
        top: t.top,
        work: kind === 'work',
        kept: kind === 'mural' && t.p[0] === ALONE[0] && t.p[1] === ALONE[1],
        smoke: kind === 'bench' || kind === 'terrace',
        step: kind === 'bench' && lz < 1 ? at(lx - 0.85, lz + 0.72, 0) : null,
        table: t,
        cup: null,
        tag: null,
        by: null,
      };
    }),
  ),
);
/** Infrared heaters under the terrace roof, over the aisle between the tables: [x, z of the middle, the end with the button]. */
export const HEATERS = [
  [-16.9, 2.65, 1],
  [-13.2, 2.65, 1],
  [-4.9, 2.65, 1],
  [-1.75, 2.65, -1],
];
/** Where a laptop stands in front of a seat. */
export const deskAt = (c, ahead = 0.47, right = 0) => ({
  x: c.x + Math.sin(c.yaw) * ahead - Math.cos(c.yaw) * right,
  y: c.top,
  z: c.z + Math.cos(c.yaw) * ahead + Math.sin(c.yaw) * right,
});
