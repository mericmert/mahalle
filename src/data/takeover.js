// THE TAKEOVER. Everything here is invented: ZİFİR, its robots, zones and patrols.
// Metres, same frame as brandium.js. Patrol loops are walked in order and repeat.
export const ZONES = [
  { id: 'forecourt', name: 'Ön Meydan', relay: { x: 106.5, z: 61.7, yaw: 0.65 }, need: 2 },
  { id: 'courtyard', name: 'Avlu', relay: { x: -66, z: 25, yaw: 2.9 }, need: 2 },
  { id: 'karaca', name: 'Karaca Sokağı', relay: { x: -36, z: -84, yaw: 3.0 }, need: 2 },
  { id: 'park', name: 'Ilgın Parkı', relay: { x: 163, z: -238, yaw: -1.2 }, need: 2 },
];
/** warden: walks and chases. watcher: flying spotlight that calls wardens. courier: harmless. */
export const ROBOTS = [
  {
    id: 'K-01',
    type: 'courier',
    zone: null,
    loop: [
      [13, 106],
      [9, 110],
      [0, 113],
      [-10, 104],
      [0, 113],
      [9, 110],
    ],
  },
  {
    id: 'B-11',
    type: 'warden',
    zone: 'forecourt',
    loop: [
      [51.8, 87.3],
      [77.6, 63.6],
      [78.6, 64.8],
      [54.4, 87.1],
    ],
  },
  {
    id: 'B-12',
    type: 'warden',
    zone: 'forecourt',
    loop: [
      [88.6, 77.8],
      [106.1, 64.5],
      [123.7, 51.3],
      [125.9, 47.6],
      [113.3, 57.4],
      [110.8, 60.8],
      [102.8, 66.8],
      [93.8, 71.3],
    ],
  },
  {
    id: 'G-13',
    type: 'watcher',
    zone: 'forecourt',
    loop: [
      [78, 84],
      [100, 68],
      [128, 46],
      [102, 70],
    ],
  },
  {
    id: 'B-21',
    type: 'warden',
    zone: 'courtyard',
    loop: [
      [-68, -62],
      [-44, -69],
      [-41, -36],
      [-55, -50],
    ],
  },
  {
    id: 'B-22',
    type: 'warden',
    zone: 'courtyard',
    loop: [
      [-43.3, -8],
      [-43.2, 11.4],
      [-58, 15],
      [-80, 18],
      [-58, 15],
      [-43.2, 11.4],
    ],
  },
  {
    id: 'G-23',
    type: 'watcher',
    zone: 'courtyard',
    loop: [
      [-78, -50],
      [-52, -20],
      [-60, 4],
      [-80, -20],
    ],
  },
  {
    id: 'B-31',
    type: 'warden',
    zone: 'karaca',
    loop: [
      [-78, -84],
      [-62, -80],
      [-22, -76],
      [-50, -79],
    ],
  },
  {
    id: 'B-32',
    type: 'warden',
    zone: 'karaca',
    loop: [
      [8, -74],
      [7, -62],
      [28, -54],
      [7, -61],
    ],
  },
  {
    id: 'G-33',
    type: 'watcher',
    zone: 'karaca',
    loop: [
      [-60, -84],
      [-10, -78],
      [7, -84],
      [-10, -80],
    ],
  },
  {
    id: 'B-41',
    type: 'warden',
    zone: 'park',
    loop: [
      [152, -220],
      [161, -231],
      [150, -246],
      [144, -228],
    ],
  },
  {
    id: 'B-42',
    type: 'warden',
    zone: 'park',
    loop: [
      [108, -258],
      [122, -273],
      [106, -282],
      [100, -272],
    ],
  },
  {
    id: 'G-43',
    type: 'watcher',
    zone: 'park',
    loop: [
      [122, -252],
      [150, -224],
      [172, -248],
      [142, -258],
    ],
  },
];
/** Kaffee Schütz is jammed: ZİFİR cannot see inside this circle. */
export const SAFEHOUSE = { x: 26, z: 93.5, r: 17.5 };
export const EYE = { x: 62, y: 50, z: 14, r: 9 };

/** Bought with sparks, which only real actions can make. */
export const UPGRADES = [
  { id: 'freeze', name: 'Dondurma', cost: 1, text: '2’ye bas, baktığın robot 12 saniye yerinde kalsın.' },
  { id: 'range', name: 'Uzun anten', cost: 1, text: '9 yerine 16 metreden hackle.' },
  { id: 'quiet', name: 'Sessiz sinyal', cost: 2, text: 'Her hack için 6 saniye daha. Başarısız hack yarı yarıya az iz bırakır.' },
  { id: 'blackout', name: 'Karartma', cost: 2, text: '3’e bas, 30 metre içindeki bütün robotlar 8 saniye görmesin.' },
  { id: 'swarm', name: 'Mahalle nöbeti', cost: 3, text: 'Robotların 18 yerine 45 metreden yardıma gelir.' },
];
export const COST = { lure: 8, freeze: 18, blackout: 35 }; // energy
