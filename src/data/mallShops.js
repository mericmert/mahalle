/**
 * INSIDE BRANDIUM AVM: which shop is on which floor. Names and floors: the mall's own list (brandiumavm.com.tr/markalarimiz,
 * read on 1 January 2027). ESTIMATED: where on its floor a shop is, how wide it is, and its interior. Photos by visitors put
 * anpa gross on the lower square, Boyner, FLO and Derinet side by side above it, and the restaurants round the top floor.
 * INVENTED: everything on sale, its effect, the empty units ("Yakında") and what the staff say.
 *
 * A shop is [name, width in metres, kind, { bg, fg, font, sub }]. kind picks the furniture: see FIT in world/mallFit.js.
 * Runs: n and s are the long sides (72 m), w and e the ends (28 m); they are filled from -x to +x, and from -z to +z.
 */
const K = '#15171a',
  W = '#ffffff';
const shop = (name, w, kind, bg = K, fg = W, o = {}) => ({ name, w, kind, bg, fg, ...o });
const soon = (w) => shop('Yakında', w, 'soon', '#e9e4da', '#7b7468', { empty: true });

export const FLOORS = [
  {
    f: -1,
    name: '-1. kat',
    note: 'Meydan, market, ev, çocuk',
    w: [shop('anpa gross', 28, 'market', '#d8121b', W, { font: 'round', door: 6 })],
    n: [
      shop('Koçtaş', 18, 'diy', '#f36f21', W, { font: 'round', door: 4 }),
      shop('Macrocenter', 14, 'market', '#1b1b1b', '#e9dfc8', { door: 3.4 }),
      shop('Amasya Et Ürünleri', 5, 'deli', '#7c1016', W),
      shop('Served Here', 5, 'cafe', '#20231f', '#f0e6d2'),
      shop('Armağan Oyuncak', 6, 'toys', '#d61f26', W, { font: 'round' }),
      shop('English Home', 7, 'home', '#f4f0e8', '#5b2b35', { font: 'serif' }),
      shop('Toyzz Shop', 9, 'toys', '#ffd400', '#d6001c', { font: 'round', door: 3 }),
      shop('Madame Coco', 8, 'home', '#efe3dc', '#8c5b5f', { font: 'serif' }),
    ],
    s: [
      shop('ebebek', 10, 'toys', '#ffffff', '#00a5b5', { font: 'round', door: 3 }),
      shop('DeFacto', 10, 'fashion', '#111111', W, { door: 3 }),
      shop('MR.DIY', 10, 'diy', '#ffcc00', '#111111', { door: 3 }),
      shop('ROSSMANN', 7, 'beauty', '#c3002d', W),
      shop('watsons', 7, 'beauty', '#00a19a', W, { font: 'round' }),
      shop('gratis', 6, 'beauty', '#5a2d82', W, { font: 'round' }),
      shop('ARMALIFE', 5, 'home', '#23272a', '#d9b36c'),
      shop('Bargello', 3.5, 'beauty', '#17130f', '#d8b25e', { font: 'serif' }),
      shop('LORİS', 3.5, 'beauty', '#2a1230', '#e9d7f2', { font: 'serif' }),
      shop('Derya Çelik Takı', 3, 'watch', '#f5efe4', '#7a5a2b', { font: 'serif' }),
      shop('ESSE', 7, 'home', '#ffffff', '#1a1a1a'),
    ],
    e: [
      shop('TOYBOX', 5, 'toys', '#1f6fd0', W, { font: 'round' }),
      shop('Kinderos', 5, 'toys', '#8ec63f', W, { font: 'round' }),
      shop('OPMAR OPTİK', 4, 'optic', '#0f3d78', W),
      shop('Marcel Hair Beauty', 5, 'salon', '#1b1b1b', '#e6c7a8', { font: 'serif' }),
      shop('Fizyo Help', 5, 'service', '#eaf5f4', '#0c7f86'),
      shop('Uzak Işıklar', 4, 'books', '#1b2447', '#f5d67c', { font: 'serif' }),
    ],
  },
  {
    f: 0,
    name: 'Zemin kat',
    note: 'Ana giriş, giyim, kitap, kahve',
    w: [
      shop('Derinet', 6, 'shoes', '#2b1d16', '#f0e1cb'),
      shop('BOYNER', 14, 'fashion', '#d5101c', '#0d0d0d', { door: 4 }),
      shop('FLO', 8, 'shoes', '#ff5a00', W, { font: 'round', door: 3 }),
    ],
    n: [
      shop('LC WAIKIKI', 13, 'fashion', '#0b5cab', W, { door: 4 }),
      shop('DEICHMANN', 8, 'shoes', '#00704a', W, { door: 3 }),
      shop('mavi', 7, 'fashion', '#16325c', W, { font: 'round' }),
      shop('U.S. POLO ASSN.', 6, 'fashion', '#14213d', W),
      shop('ALTINYILDIZ CLASSICS', 6, 'fashion', '#1a1a1a', '#d9c08a'),
      shop('Penti', 4.5, 'fashion', '#e6007e', W, { font: 'round' }),
      shop('SUWEN', 4.5, 'fashion', '#f4e9e6', '#8b2d4a'),
      shop('TUDORS', 4, 'fashion', '#101820', W),
      shop('Lufian', 4, 'fashion', '#1c1c1c', W),
      shop('CAZADOR', 4, 'fashion', '#28251f', '#e9dcc0'),
      shop('İMZA', 4, 'fashion', '#1b2430', W),
      shop('ARMİNE', 4, 'fashion', '#f3ece2', '#3d2a22', { font: 'serif' }),
      shop('journey', 3, 'fashion', '#efe8dd', '#2b2b2b', { font: 'serif' }),
    ],
    s: [
      shop('MediaMarkt', 15, 'tech', '#df0000', W, { door: 5 }),
      shop('NEZİH', 8, 'books', '#e30613', W, { door: 2.6 }),
      shop('SAAT&SAAT', 4, 'watch', '#121212', W),
      shop('Saat Kulesi', 3.5, 'watch', '#1a2433', '#e8cf95', { font: 'serif' }),
      shop('SO GOOD', 3, 'watch', '#f7c9d6', '#3a1a24', { font: 'round' }),
      shop('YVES ROCHER', 4, 'beauty', '#2f6b3a', W),
      shop('MAD PARFUMEUR', 3, 'beauty', '#0d0d0d', '#c9a45c'),
      shop('IN STREET', 5, 'shoes', '#1d1d1d', '#ffd200'),
      shop('Olla Hair & Beauty', 4, 'salon', '#f2e6df', '#9b5a52', { font: 'serif' }),
      shop('Atasun Optik', 3.5, 'optic', '#f37021', W),
      shop('EVEREST OPTİK', 3, 'optic', '#153e75', W),
      shop('Gözlük Evi', 3, 'optic', '#23312e', '#dff0ea'),
      shop('Armağan Giyim', 4, 'fashion', '#7b1e22', W),
      shop('Barrels and Oil', 3, 'deli', '#33271c', '#e2c68f', { font: 'serif' }),
      shop('ECZANE', 3, 'pharmacy', '#ffffff', '#d71920', { sub: 'Brandium' }),
      shop('Balık & Meze', 3, 'deli', '#0e4a6b', W, { sub: 'Ataşehir' }),
    ],
    // the way in from the street lies between these
    e: [
      shop('Starbucks', 10, 'cafe', '#00704a', W),
      { gap: 8 },
      shop('Kara Fırın', 3.2, 'cafe', '#2a2320', '#f2d9a7', { font: 'serif' }),
      shop('GÜLLÜOĞLU', 3.2, 'cafe', '#0f5b38', '#f6e7b2', { font: 'serif' }),
      shop('MADO', 3.6, 'cafe', '#5a2413', '#fff2d6'),
    ],
  },
  {
    f: 1,
    name: '1. kat',
    note: 'Spor, mobilya, otomobil, eğlence',
    w: [shop('MAC|ONE', 28, 'gym', '#101214', '#ff3b30', { door: 4 })],
    n: [
      shop('YATAŞ BEDDING', 16, 'bed', '#2a2d33', W, { door: 4 }),
      soon(12),
      shop('De Marke', 10, 'home', '#20242a', '#e7d3ab', { door: 2.6 }),
      soon(16),
      shop('KIA', 18, 'cars', '#05141f', W, { door: 5 }),
    ],
    s: [
      shop('Eğlenceli Durak', 24, 'arcade', '#3a1b6b', '#ffd84a', { font: 'round', door: 6 }),
      soon(10),
      shop('Athletic Kids Gymnastics', 14, 'gym', '#0a7bc2', W, { font: 'round', door: 3 }),
      soon(12),
      shop('DNA Performance Lab', 12, 'gym', '#0e1b16', '#7be495', { door: 3 }),
    ],
    e: [soon(14), soon(14)],
  },
  {
    f: 2,
    name: '2. kat',
    note: 'Yemek katı',
    w: [{ w: 28, kind: 'window' }],
    n: [
      shop('KAYSERİ MUTFAĞI', 9, 'food', '#8a1f16', '#ffe9c4', { menu: 'manti' }),
      shop("MALIBU'S BUFFET", 8, 'food', '#0b7a84', W, { menu: 'buffet' }),
      shop('OHA Fried Chicken', 7, 'food', '#f7b500', '#8e0e0e', { font: 'round', menu: 'chicken' }),
      shop('Saloon Burger', 8, 'food', '#3b2417', '#f4cf7c', { menu: 'burger' }),
      shop('Yenişehir Tantuni', 7, 'food', '#b51a1a', W, { menu: 'tantuni' }),
      shop('Terzi Sadık Sağlam', 4, 'service', '#e9e2d3', '#3b342a', { font: 'serif' }),
      { w: 29, kind: 'window' },
    ],
    s: [
      shop('KÖFTECİ RAMİZ', 9, 'food', '#0b5b34', W, { menu: 'kofte' }),
      shop('BURGER KING', 8, 'food', '#d62300', '#ffedd1', { font: 'round', menu: 'burger' }),
      shop('POPEYES', 8, 'food', '#ff7d00', W, { font: 'round', menu: 'chicken' }),
      shop("Arby's", 7, 'food', '#c8102e', W, { font: 'round', menu: 'arbys' }),
      shop('USTA DÖNERCİ', 8, 'food', '#a81c1f', '#ffe7c2', { menu: 'doner' }),
      shop('TAVUK DÜNYASI', 8, 'food', '#e4002b', W, { font: 'round', menu: 'tavuk' }),
      shop('PİDEM', 8, 'food', '#f0e5d0', '#b0221b', { menu: 'pide' }),
      shop('SUBWAY', 7, 'food', '#00833e', '#ffce00', { menu: 'sub' }),
      shop('Kumpir Box', 5, 'food', '#51247a', '#ffd65a', { font: 'round', menu: 'kumpir' }),
      shop('LUPEN', 4, 'food', '#191919', '#f2c14e', { menu: 'waffle' }),
    ],
    e: [{ w: 28, kind: 'window' }],
  },
];

/** Stands in the middle of the halls: names from the official list, places estimated. at: [floor, x, z]. */
export const KIOSKS = [
  { name: 'Mobileshop', at: [0, -28, 5.2], bg: '#1467c8', fg: W, kind: 'phones' },
  { name: 'Be Parfum', at: [0, -28, -5.2], bg: '#171717', fg: '#e3c27a', kind: 'phones' },
  { name: 'Beylerbeyi Profiterol', at: [0, 30.5, -6], bg: '#5a1d12', fg: '#f8e3b4', kind: 'counter', menu: 'profiterol' },
  { name: 'Laos Coffee Roastery', at: [0, 30.5, 6], bg: '#23302b', fg: '#e8dcc3', kind: 'counter', menu: 'laos' },
  { name: 'Joy Park', at: [1, 30, 0], bg: '#ff4f8b', fg: W, kind: 'phones' },
  { name: 'Taze Mısır', at: [-1, 30, 4.5], bg: '#c21d1d', fg: '#ffe27a', kind: 'train', menu: 'corn' },
];

/** What a counter sells: [model in game/treats.js, name, { energy, mood }, tone]. All invented. */
const cola = ['cola', 'Buzlu kola', { energy: 14, mood: 4 }],
  ayran = ['milk', 'Yayık ayranı', { energy: 10, mood: 4 }];
export const MENUS = {
  manti: [['bowl', 'Kayseri mantısı', { energy: 30, mood: 9 }], ['wrap', 'Pastırmalı dürüm', { energy: 26, mood: 7 }], ayran],
  buffet: [
    ['bowl', 'Izgara sebze tabağı', { energy: 26, mood: 7 }],
    ['bowl', 'Tavuklu pilav', { energy: 30, mood: 6 }],
    ['lemon', 'Nane limonata', { energy: 12, mood: 5 }],
  ],
  chicken: [['chicken', 'Çıtır tavuk but', { energy: 26, mood: 8 }], ['burger', 'Tavuk burger', { energy: 28, mood: 7 }], cola],
  burger: [
    ['burger', 'Klasik hamburger', { energy: 28, mood: 8 }],
    ['burger', 'Çift köfteli burger', { energy: 36, mood: 7 }],
    cola,
  ],
  arbys: [['burger', 'Rozbif sandviç', { energy: 30, mood: 8 }], ['chicken', 'Çıtır tavuk', { energy: 24, mood: 6 }], cola],
  tantuni: [['wrap', 'Et tantuni', { energy: 28, mood: 9 }], ['wrap', 'Tavuk tantuni', { energy: 25, mood: 7 }], ayran],
  kofte: [['wrap', 'Köfte dürüm', { energy: 28, mood: 8 }], ['bowl', 'Mercimek çorbası', { energy: 20, mood: 7 }], ayran],
  doner: [['wrap', 'Et döner dürüm', { energy: 30, mood: 9 }], ['wrap', 'Tavuk döner dürüm', { energy: 26, mood: 7 }], ayran],
  tavuk: [['bowl', 'Kekikli tavuk ve pilav', { energy: 32, mood: 8 }], ['wrap', 'Tavuk wrap', { energy: 26, mood: 6 }], cola],
  pide: [['slice', 'Kuşbaşılı pide', { energy: 30, mood: 9 }], ['slice', 'Kaşarlı pide', { energy: 26, mood: 8 }], ayran],
  sub: [['wrap', 'Ton balıklı sandviç', { energy: 26, mood: 6 }], ['wrap', 'Hindi füme sandviç', { energy: 24, mood: 6 }], cola],
  kumpir: [
    ['kumpir', 'Karışık kumpir', { energy: 34, mood: 9 }],
    ['kumpir', 'Sade kaşarlı kumpir', { energy: 28, mood: 7 }],
    cola,
  ],
  waffle: [
    ['cone', 'Çikolatalı dondurma', { energy: 14, mood: 11 }],
    ['cheesecake', 'Waffle dilimi', { energy: 20, mood: 10 }],
    ['lemon', 'Limonata', { energy: 12, mood: 4 }],
  ],
  profiterol: [
    ['cone', 'Vanilyalı dondurma', { energy: 12, mood: 10 }],
    ['cheesecake', 'Profiterol', { energy: 20, mood: 12 }],
    ['tea', 'Çay', { energy: 20, mood: 4 }],
  ],
  laos: [
    ['ice', 'Ice Americano', { energy: 40, mood: 6 }],
    ['paper', 'Filtre kahve', { energy: 40, mood: 5 }],
    ['kruvasan', 'Kruvasan', { energy: 18, mood: 6 }],
  ],
  corn: [
    ['corn', 'Közde mısır', { energy: 18, mood: 7 }],
    ['lemon', 'Taze limonata', { energy: 12, mood: 5 }],
  ],
  starbucks: [
    ['ice', 'Iced Latte', { energy: 36, mood: 6 }, 0xb98a60],
    ['paper', 'Americano', { energy: 42, mood: 5 }],
    ['cheesecake', 'Cheesecake', { energy: 18, mood: 8 }],
  ],
  bakery: [
    ['simit', 'Simit', { energy: 22, mood: 5 }],
    ['toast', 'Kaşarlı tost', { energy: 24, mood: 6 }],
    ['tea', 'Çay', { energy: 22, mood: 5 }],
  ],
  baklava: [
    ['cheesecake', 'Fıstıklı baklava', { energy: 20, mood: 12 }],
    ['tea', 'Çay', { energy: 22, mood: 5 }],
  ],
  mado: [
    ['cone', 'Maraş dondurması', { energy: 14, mood: 12 }],
    ['turk', 'Türk kahvesi', { energy: 34, mood: 7 }],
  ],
  served: [
    ['mug', 'Flat white', { energy: 38, mood: 6 }, 0xb98a60],
    ['kruvasan', 'Kruvasan', { energy: 18, mood: 6 }],
  ],
  deli: [['wrap', 'Sucuklu sandviç', { energy: 26, mood: 7 }], ayran],
  market: [
    ['water', 'Su', { energy: 6, mood: 2 }],
    ['milk', 'Ayran', { energy: 10, mood: 3 }],
    ['simit', 'Market simidi', { energy: 18, mood: 4 }],
    ['cola', 'Kola', { energy: 14, mood: 3 }],
  ],
  olive: [
    ['toast', 'Zeytinyağlı ekmek', { energy: 16, mood: 7 }],
    ['lemon', 'Ev limonatası', { energy: 12, mood: 4 }],
  ],
  fish: [
    ['wrap', 'Balık dürüm', { energy: 28, mood: 9 }],
    ['bowl', 'Balık çorbası', { energy: 22, mood: 8 }],
  ],
};
/** Shops outside the food floor that also sell something to eat or drink. */
export const MENU_OF = {
  Starbucks: 'starbucks',
  'Kara Fırın': 'bakery',
  GÜLLÜOĞLU: 'baklava',
  MADO: 'mado',
  'Served Here': 'served',
  'Amasya Et Ürünleri': 'deli',
  'Barrels and Oil': 'olive',
  'Balık & Meze': 'fish',
  'anpa gross': 'market',
  Macrocenter: 'market',
};
