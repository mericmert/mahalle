// Daily operations, time trials and things to buy. All of it is invented. Metres, same frame as brandium.js.

/** Where ZİFİR sets up. R: metres to the edge; leave the circle to get away with what you have. */
export const SITES = [
  { id: 'forecourt', name: 'Ön Meydan', x: 98, z: 71, R: 40 },
  { id: 'courtyard', name: 'Avlu', x: -60, z: -18, R: 42 },
  { id: 'karaca', name: 'Karaca Sokağı', x: -40, z: -80, R: 40 },
  { id: 'park', name: 'Ilgın Parkı', x: 140, z: -244, R: 42 },
  { id: 'lot', name: 'R4 otoparkı', x: -34, z: 84, R: 38 },
  { id: 'west', name: 'Günışığı tarafı', x: -112, z: -20, R: 40 },
];
/** One rule a day. Numbers multiply; `extra` adds robots, `limit` is in seconds. */
export const RULES = [
  { id: 'clock', name: 'Geri sayım', text: '5 dakikan var. Süre biterse çantandaki veri silinir.', loot: 1.5, limit: 300 },
  { id: 'fast', name: 'Hızlı devriye', text: 'Robotlar %25 daha hızlı.', loot: 1.3, speed: 1.25 },
  { id: 'eyes', name: 'Keskin gözler', text: 'Robotlar %25 daha uzağı görüyor.', loot: 1.3, range: 1.25 },
  { id: 'crowd', name: 'Kalabalık nöbet', text: 'İki robot fazladan nöbette.', loot: 1.4, extra: 2 },
  { id: 'blind', name: 'Kör nokta', text: 'Küpler haritada görünmüyor. Kırmızı ışıklarını ara.', loot: 1.3, dark: true },
];
/** What a real habit of each kind, done today, gives you in today's operation. */
export const PERKS = {
  move: 'Hareket ettin: %10 daha hızlı koşarsın.',
  learn: 'Öğrendin: her küpte bir adım eksik.',
  rest: 'Dinlendin: alarm yarı hızla yükselir.',
  care: 'Kendine baktın: tam enerjiyle başlarsın.',
  people: 'İnsanlarla vakit geçirdin: yakalanırsan verinin yarısı kalır.',
};
/** What each node holds. The last ones are worth far more than the first. */
export const NODES = [10, 14, 19, 25, 32, 40, 50, 62];

/** Best: 'high' or 'low' wins. medals: bronze, silver, gold. car: start and play it in the Polo. */
export const TRIALS = [
  {
    id: 'drift',
    name: 'Drift gösterisi',
    text: '75 saniyede ne kadar kayarsan o kadar puan. Hızlıyken direksiyonu kır, Boşluk’a kısaca bas.',
    car: true,
    x: 40,
    z: 119.5,
    time: 75,
    best: 'high',
    unit: 'puan',
    medals: [60, 150, 300],
  },
  {
    id: 'lap',
    name: 'Brandium turu',
    text: 'Polo’yla mahallenin çevresinde yaklaşık 1,4 km. Halkalardan sırayla geç. Kırmızı ışıklar burada da sayılır.',
    car: true,
    x: 64,
    z: 104.5,
    best: 'low',
    unit: 'sn',
    medals: [170, 135, 112],
    points: [
      [-20, 156],
      [-96, 122],
      [-206, 2],
      [-207, -124],
      [-176, -227],
      [13, -272],
      [127, -198],
      [201, -92],
      [176, 22],
      [67, 103],
    ],
    reach: 9,
  },
  {
    id: 'simit',
    name: 'Sıcak simit',
    text: 'Beş kapıya simit yetiştir. Yürü, scooter’a bin ya da arabayı al; sıra ve saat aynı.',
    x: 62.4,
    z: 73.6,
    best: 'low',
    unit: 'sn',
    medals: [180, 130, 100],
    points: [
      [-3.4, 87.6],
      [-39, 16.4],
      [-66, -66],
      [7, -70],
      [118, -262],
    ],
    reach: 3.5,
  },
];
export const MEDALS = ['Bronz', 'Gümüş', 'Altın'],
  MEDAL_DATA = [20, 35, 60];

/** data: won in the game; sparks: only real actions make them. */
export const SHOP = [
  { id: 'paint-white', group: 'paint', name: 'Beyaz', data: 0, sparks: 0, color: 0xf3f4f5 },
  { id: 'paint-black', group: 'paint', name: 'Siyah', data: 60, sparks: 0, color: 0x121417 },
  { id: 'paint-red', group: 'paint', name: 'Kırmızı', data: 80, sparks: 1, color: 0x9c1218 },
  { id: 'paint-blue', group: 'paint', name: 'Gece mavisi', data: 80, sparks: 1, color: 0x16305e },
  { id: 'paint-teal', group: 'paint', name: 'Hacker turkuazı', data: 140, sparks: 2, color: 0x0c8f80 },
  { id: 'rim-silver', group: 'rim', name: 'Gümüş jant', data: 0, sparks: 0, color: 0xffffff },
  { id: 'rim-black', group: 'rim', name: 'Siyah jant', data: 50, sparks: 0, color: 0x1a1c1e },
  { id: 'rim-bronze', group: 'rim', name: 'Bronz jant', data: 90, sparks: 1, color: 0xb0783a },
  { id: 'home-plant', group: 'home', name: 'Saksılar', data: 30, sparks: 0 },
  { id: 'home-rug', group: 'home', name: 'Halı', data: 30, sparks: 0 },
  { id: 'home-cat', group: 'home', name: 'Kedi yatağı', data: 40, sparks: 0, text: 'Bulduğun kedilerden biri uğrar.' },
  { id: 'home-books', group: 'home', name: 'Kitaplık', data: 60, sparks: 0 },
  { id: 'home-coffee', group: 'home', name: 'Kahve makinesi', data: 80, sparks: 1, text: 'Evde bedava Americano.' },
  { id: 'home-sofa', group: 'home', name: 'Köşe koltuk', data: 90, sparks: 1 },
  { id: 'home-screens', group: 'home', name: 'Üç ekranlı masa', data: 110, sparks: 1 },
  { id: 'home-neon', group: 'home', name: 'Neon tabela', data: 110, sparks: 2 },
  { id: 'home-scope', group: 'home', name: 'Teleskop', data: 130, sparks: 2 },
];
/** Flower boxes in the streets that only real actions can plant. */
export const PLANTERS = 24;

/** Hackable things in the streets: where they should stand; the game moves them to the nearest free ground. */
export const DEVICES = [
  { id: 'cam-1', type: 'camera', zone: 'forecourt', x: 92, z: 74, yaw: 0.8 },
  { id: 'cam-2', type: 'camera', zone: 'courtyard', x: -47.6, z: 12, yaw: -1.6 },
  { id: 'cam-3', type: 'camera', zone: 'karaca', x: -24, z: -80, yaw: -1.5 },
  { id: 'cam-4', type: 'camera', zone: 'park', x: 150, z: -234, yaw: 2.6 },
  { id: 'box-1', type: 'depot', zone: 'forecourt', x: 124, z: 52, yaw: 0.75 },
  { id: 'box-2', type: 'depot', zone: 'courtyard', x: -79.4, z: -42.4, yaw: 1.5 },
  { id: 'box-3', type: 'depot', zone: 'karaca', x: -58, z: -86, yaw: 0.1 },
  { id: 'box-4', type: 'depot', zone: 'park', x: 128, z: -256, yaw: 0.6 },
];
export const DEPOT_DATA = 15;
