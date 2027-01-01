import { rounded } from '../core/outline.js';

/**
 * The grounds between blocks R1, R2 and R3. Metres, same frame as brandium.js.
 * Traced by eye from the satellite picture on Google Maps (+-2 m): the big pool, its deck, the children's pool, the lower pools,
 * the pool bar, the red-roofed sports hall and the two paved ways. From visitor and letting photos: the deck stands above the
 * garden, blue tiled walls, orange awnings, steel pergolas, loungers, block paving with red edges, clipped hedges.
 * INVENTED: heights, every bench, lamp, flower bed, sign and piece of play equipment, and where the playground is.
 */
export const DECK = {
  h: 1.5,
  pts: rounded(
    [
      [-56.7, -43.9],
      [-51.6, -40.7],
      [-49.3, -35.1],
      [-47.5, -25.9],
      [-46.1, -14.8],
      [-46.6, 1.8],
      [-47.9, 8.2],
      [-60, 8.6],
      [-71.5, 8.2],
      [-73.3, -5.6],
      [-73.6, -18.5],
      [-72, -26.8],
      [-72.4, -33],
      [-70.1, -38.4],
      [-63.6, -42.8],
    ],
    true,
    3,
  ),
};
export const POOL = rounded(
  [
    [-53.9, -33.2],
    [-60.6, -29.6],
    [-65.6, -21.3],
    [-67.2, -14],
    [-66.8, -5.6],
    [-65, 4.2],
    [-57, 4.4],
    [-53.2, 0.6],
    [-51.2, -6.5],
    [-51, -14.8],
    [-52, -24.1],
  ],
  true,
  1.2,
);
export const KIDS = { x: -63.2, z: -35, r: 2.9 };
/** The bar stands on a round terrace at deck height. */
export const BAR = { x: -80.3, z: -23.6, r: 6.2, yaw: 0.32 };
/** Lower pools, each a step below the one before. water: height of the surface. */
export const LOWER = [
  {
    water: 1.02,
    pts: Array.from({ length: 40 }, (_, i) => [
      -83.6 + Math.cos((i / 20) * Math.PI) * 5.1,
      -12.1 + Math.sin((i / 20) * Math.PI) * 5.1,
    ]),
  },
  {
    water: 0.66,
    pts: rounded(
      [
        [-88, -6],
        [-82, -6.6],
        [-75.2, -6.4],
        [-75, -1],
        [-75.4, 3.2],
        [-81, 2.4],
        [-87.4, 2.8],
        [-89, -2],
      ],
      true,
      1,
    ),
  },
  {
    water: 0.3,
    pts: rounded(
      [
        [-86.6, 3.7],
        [-81, 3.3],
        [-75.2, 4.1],
        [-74.4, 9],
        [-77, 12.4],
        [-82, 11.6],
        [-85.6, 8.4],
      ],
      true,
      1,
    ),
  },
];
/** Sports hall, seen from above only: its walls are invented. */
export const HALL = {
  h: 5.6,
  pts: [
    [-36, -10.9],
    [-13.3, -5.6],
    [-16.8, 14.4],
    [-39.8, 9.9],
  ],
};
/** Ways up to the deck: a point on its edge, and the width. */
export const STAIRS = [
  { x: -72.3, z: -31, w: 2.6 },
  { x: -60, z: 8.6, w: 3.2 },
  { x: -46.9, z: -21, w: 2.6 },
];
export const PLAY = { x: -24, z: -63.6, w: 17, d: 8.6, yaw: 0 };
export const GAZEBOS = [
  { x: 24.5, z: -44.5, yaw: 0.4 },
  { x: -101, z: 2, yaw: 0.9 },
];
/** Block-paved ways: [half width, points]. */
export const WAYS = [
  [
    2.3,
    [
      [-57, -72],
      [-64.5, -64],
      [-71, -55.5],
      [-76, -47.5],
      [-82.5, -39.5],
      [-91, -29],
      [-95.9, -17.6],
      [-95.9, -3.8],
      [-93.1, 8.2],
      [-86.7, 18.4],
      [-80.2, 27.6],
      [-75.5, 38],
      [-71, 50],
      [-62, 61],
      [-51, 66.5],
      [-42, 64.5],
      [-38.6, 59.6],
    ],
  ],
  [
    1.9,
    [
      [-54, -73],
      [-40, -73],
      [-20, -73.5],
      [-4, -68.5],
      [6.5, -56],
      [14, -44],
      [17, -34],
      [13, -26.5],
      [6, -19],
      [9, -10],
      [10.5, -2],
    ],
  ],
  [
    1.5,
    [
      [6, -19],
      [-12, -15.6],
      [-28, -15.4],
      [-38, -19],
      [-45, -21],
    ],
  ],
  [
    1.25,
    [
      [-43.4, -20.4],
      [-43, -10],
      [-43.6, 4],
      [-43, 12],
      [-35, 18],
      [-27, 24.5],
      [-22, 34],
      [-21, 46],
      [-24, 57],
      [-29, 66],
      [-33, 74],
    ],
  ],
  [
    1.5,
    [
      [-43, 13],
      [-52, 14.5],
      [-64, 15.5],
      [-76, 17],
      [-87, 19.5],
    ],
  ],
  [
    1.3,
    [
      [-83, -38],
      [-78.5, -33.6],
      [-74.4, -31.2],
    ],
  ],
  [
    1.3,
    [
      [-99, -31.2],
      [-94.5, -23],
    ],
  ],
  [
    1.3,
    [
      [-9, -23.6],
      [-11, -15.6],
    ],
  ],
  [
    1.3,
    [
      [-60, 10.4],
      [-60.4, 15.2],
    ],
  ],
].map(([half, pts]) => [half, rounded(pts, false, 2.4)]);
/** Where you can sit down in the grounds: loungers on the deck, benches, the net swing. lie: how far back you lean. */
export const LOUNGERS = [
  ...[-22, -19.6, -17.2, -13, -10.6, -8.2, -3.6, -1.2].map((z) => ({ x: -70.3, z, yaw: Math.PI / 2 })),
  ...[-67.6, -65.2, -56.4, -54, -51.6].map((x) => ({ x, z: 6.6, yaw: Math.PI })),
];
export const BENCHES = [
  { x: -50.4, z: 17.6, yaw: Math.PI },
  { x: -68.6, z: 19.2, yaw: Math.PI },
  { x: -79.6, z: -47.6, yaw: 0.8 },
  { x: -99.6, z: -11, yaw: Math.PI / 2 },
  { x: -98.2, z: 8.4, yaw: 1.3 },
  { x: -30, z: -58, yaw: Math.PI },
  { x: -19, z: -58, yaw: Math.PI },
  { x: 20.8, z: -32, yaw: -1.5 },
  { x: -17.4, z: 41, yaw: -1.5 },
];
/** Clipped hedges: [x, z, length, yaw]. */
export const HEDGES = [
  [-45, -66.6, 9, 0],
  [-56.5, -62.5, 9, 0.85],
  [-67, -49.2, 9, 1.0],
  [-88.4, -37.2, 6, 0.85],
  [-98.9, -20.6, 6, 1.45],
  [-99.2, -2.4, 7, 1.55],
  [-91.4, 21.6, 7, -0.98],
  [-84.2, 32.4, 7, -1.12],
  [-81.6, 15, 6, 0.2],
  [-69.4, 12.4, 7, 0.1],
  [-53, 11.6, 7, 0.1],
  [-31.4, 17.6, 7, -0.62],
  [-26, 36, 8, -1.45],
  [-16.8, 47, 8, 1.5],
  [-3, -62.6, 8, -0.72],
  [9, -46.6, 8, -0.95],
  [21, -37, 6, -1.35],
  [-4, -20.6, 9, 0.16],
  [-24, -19, 9, 0],
  [3.6, -12, 7, 1.25],
];
/** Flower beds: [x, z, radius x, radius z]. */
export const BEDS = [
  [-62, 20.6, 2.6, 1.1],
  [-87.4, -44, 2.2, 1.4],
  [-100.4, -7, 1.1, 2.4],
  [-36.4, -62.8, 1.3, 2.6],
  [-11, -62.8, 1.3, 2.4],
  [1.2, -25, 2.4, 1.3],
  [-32, 25.6, 2, 1.1],
  [-46, 20, 1.8, 1.1],
  [-72.6, 24, 1.2, 2],
];
/** Finger posts: the way each arm points is worked out from the place it names. */
export const SIGNPOSTS = [
  {
    x: -62.6,
    z: -70.6,
    arms: [
      ['Havuz', -72.3, -31],
      ['R2', -99, -31],
      ['R3', -9, -24],
    ],
  },
  {
    x: -48,
    z: 11.4,
    arms: [
      ['R1', -38.6, 59],
      ['Havuz', -60, 9],
      ['Çocuk parkı', -24, -63],
    ],
  },
  {
    x: 9.6,
    z: -21.6,
    arms: [
      ['R3', -9, -24],
      ['Tenis', 26, -60],
      ['Otopark', -33, 74],
    ],
  },
  {
    x: -84,
    z: 12.8,
    arms: [
      ['R1', -71, 50],
      ['R2', -99, -31],
      ['A Kapısı', -57, -72],
    ],
  },
];
