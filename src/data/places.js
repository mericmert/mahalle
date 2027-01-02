// GAMEPLAY LAYER. People, jobs and cats are PLACEHOLDERS invented for the prototype.
// Kaffee Schütz and the mall entrance follow public photos (see world/schutz.js, world/mall.js).
// Metres, same frame as brandium.js. `yaw` 0 faces +z (south).
export const PLACES = {
  spawn: { x: -44, z: 101, yaw: 1.95 }, // the car park in front of R4, with the tower in view
  home: { x: -38.1, z: 56.9, yaw: 0.507, label: 'Home (placeholder)' }, // the street door of R1; the flat itself is invented, see world/flat.js
  cafe: { x: 21.35, z: 89.67, yaw: 0.7444, label: 'Kaffee Schütz' }, // the till inside the real café, see world/schutz.js
  fuel: { x: -27.3, z: 125.5, label: 'Shell' }, // middle of the mapped canopy
  cart: { x: 67.1, z: 68.4, yaw: 0.75, label: 'Simit cart' },
  dock: { x: 47, z: 88, yaw: 0.75, label: 'Scooter dock' },
  entrance: { x: 81.6, z: 60.9, yaw: -0.849, label: 'Brandium entrance' }, // doors in the glass corner; exact door position is a guess
  garageLift: { x: -49.88, z: 74.34, y: -3.25, yaw: 1.02, label: 'Lift in the car park' }, // invented; end wall of the hall in world/garage.js
  teyze: { x: 118, z: -266, yaw: -0.6, label: 'Nermin Teyze' },
  bench: { x: 141, z: -237, yaw: -0.95, label: 'Park bench' },
  bench2: { x: -56.6, z: 17.8, yaw: 3.14, label: 'Courtyard bench' },
};
export const CATS = [
  { name: 'Duman', x: 34.6, y: 0.085, z: 92.1, coat: 0x8b8f96 },
  { name: 'Zeytin', x: -56.4, z: 11.6, coat: 0x2b2a2c },
  { name: 'Tarçın', x: 98, z: 69, coat: 0xc9772f },
  { name: 'Pamuk', x: 133, z: -243, coat: 0xf1ece2 },
  { name: 'Mercimek', x: -75, z: -93, coat: 0xb5673a },
  { name: 'Boncuk', x: 16.2, z: 103.4, coat: 0xd8cbb4 },
];
/** Hand-placed strolls through the open ground around the mall. */
/**
 * People who walk a dog. INVENTED. loop and n: which stroll of PED_LOOPS and which of its three walkers; guest: which café guest.
 * Coats: src/actors/dogs.js.
 */
export const DOGS = [
  { name: 'Karamel', coat: 'golden', collar: 0xb3262a, loop: 0, n: 0 },
  { name: 'Fıstık', coat: 'beagle', collar: 0x1f6f78, loop: 0, n: 1 },
  { name: 'Paşa', coat: 'husky', collar: 0x2c3e66, loop: 2, n: 0 },
  { name: 'Zeus', coat: 'black', collar: 0xd9963f, loop: 3, n: 0 },
  { name: 'Lokum', coat: 'corgi', collar: 0x3f8f58, loop: 4, n: 0 },
  { name: 'Pamuk', coat: 'terrier', collar: 0xc8402f, guest: 1 },
  { name: 'Tarçın', coat: 'corgi', collar: 0x5a3d6b, guest: 8 },
];
export const PED_LOOPS = [
  [
    [16, 108.5],
    [27.5, 106.3],
    [44.8, 89.8],
    [45.6, 86.2],
    [62.6, 69.7],
    [45.8, 86.4],
    [45.0, 89.9],
    [27.6, 106.5],
    [16.4, 109.4],
  ],
  [
    [88.6, 78.6],
    [112.4, 60.7],
    [136.4, 42.6],
    [112, 60.2],
  ],
  [
    [-43.2, -16],
    [-43.4, 4],
    [-43, 12],
    [-35, 18],
    [-27, 24.5],
    [-35, 18],
    [-43, 12],
    [-43.4, 4],
  ],
  [
    [-64.5, -64],
    [-76, -47.5],
    [-91, -29],
    [-95.9, -12],
    [-93.1, 8.2],
    [-80.2, 27.6],
    [-93.1, 8.2],
    [-95.9, -12],
    [-91, -29],
    [-76, -47.5],
  ],
  [
    [-40, -73],
    [-4, -68.5],
    [14, -44],
    [13, -26.5],
    [6, -19],
    [-10, -16],
    [6, -19],
    [13, -26.5],
    [14, -44],
    [-4, -68.5],
  ],
];
/** Approximate outlines: sized by eye from surrounding mapped streets. */
export const AREAS = {
  plaza: [
    [-168, 40],
    [-146, 20],
    [-131, -106],
    [-84, -99],
    [10, -84],
    [122, -186],
    [146, -164],
    [208, -66],
    [212, -40],
    [200, 2],
    [60, 104],
    [16, 129],
    [-58, 160],
    [-90, 134],
  ],
  courtyard: [
    [-84, -76],
    [-62, -76],
    [-40, -77],
    [0, -77],
    [5, -64],
    [22, -52],
    [27, -38],
    [22, -20],
    [14, -4],
    [-8, 20],
    [-14, 46],
    [-19, 58],
    [-31, 60],
    [-44, 68],
    [-64, 68],
    [-78, 54],
    [-90, 34],
    [-106, 14],
    [-106, -18],
    [-86, -32],
    [-82, -46],
    [-94, -62],
  ],
  park: [
    [148, -203],
    [163, -214],
    [184, -263],
    [93, -291],
    [84, -281],
    [114, -249],
  ], // Ilgın Park: position verified, outline approximate
};
/** PLACEHOLDER footpaths in the park: [half-width, points]. Those between the blocks are in grounds.js. */
export const PATHS = [
  [
    1.6,
    [
      [152, -206],
      [146, -226],
      [139, -240],
      [118, -262],
      [96, -286],
    ],
  ],
  [
    1.4,
    [
      [139, -240],
      [178, -258],
    ],
  ],
];
/** Positions from the map. */
export const BUS_STOPS = [
  [84, 80],
  [241, -2],
  [219, -63],
  [-53, 195],
  [-308, -28],
  [-326, -52],
];
export const CROSSINGS = [
  [67, 103],
  [73, 110],
  [172, 18],
  [-35, 156],
  [5, 133],
  [20, 123],
  [42, 111],
  [-62, 166],
  [-50, 161],
  [-99, 178],
  [-160, 225],
  [-181, 208],
  [-192, 229],
];
export const POOLS = [
  [-19, -218, 7, 4],
  [-23, -171, 7, 4],
  [35, -210, 7, 4],
  [15, -167, 7, 4],
  [-99, -191, 7, 4],
  [-151, -187, 7, 4],
];
/** Residential blocks and mall: outlines verified, floor counts are GUESSES. */
export const HEIGHT_GUESS = { w866790442: 30, w866790443: 31, w866790444: 31, w866790445: 32, w866790438: 5 };
export const MALL_ID = 'w866790438',
  HOTEL_ID = 'w866790439',
  FUEL_ID = 'w237785905',
  PODIUM_ID = 'w866790445',
  TOWERS = ['w866790442', 'w866790443', 'w866790444', 'w866790445'];
export const WORLD_RADIUS = 345;
/** Petrol station: outline from OpenStreetMap; pumps and staff positions are guesses. u runs along the canopy, v across it. */
export const STATION = {
  yaw: 0.42,
  islands: [-8.26, 8.26],
  pumps: [-1.7, 1.7],
  posts: [
    [-3.2, -5.2],
    [3.2, -5.2],
  ],
};
export const PLATE = '41 BM 789';
/** The player's cars. pace: top speed against the Polo's. The Mercedes and its plate are invented: it is won in the mall. */
export const MY_CARS = {
  polo: { name: 'Polo', board: 'Polo’ya bin', fetch: 'Polo’yu çağır', plate: PLATE, pace: 1 },
  merc: { name: 'Mercedes', board: 'Mercedes’e bin', fetch: 'Mercedes’i çağır', plate: '34 MHL 200', pace: 1.12 },
};
/** Cameras while driving; the number is `state.view`. What each does is in followCamera.js. */
export const VIEWS = ['Arkadan', 'Uzaktan', 'Araç içi', 'Kaput', 'Yol seviyesi'];
/** Pages on the car's screen, drawn in carplay.js; the number is `state.carplay`. */
export const PAGES = ['Harita', 'Ana ekran', 'Şimdi çalıyor', 'Uygulamalar'];
