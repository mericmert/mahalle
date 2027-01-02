import { PAGES } from '../data/places.js';

/**
 * The CarPlay screen (pages: PAGES in places.js) in the middle of the dashboard, drawn on a canvas 400 high and w wide. Icons are simple drawings of our own.
 * d: { clock, night, page, radio, radioState, street, goal: { title, metres }, route, map(g, rect, options) }.
 */
const H = 400,
  DOCK = 72,
  F = '-apple-system,"SF Pro Display","Segoe UI","Helvetica Neue",Arial,sans-serif',
  /** Tile colours of the stations; lettering only, not their logos. */
  TILES = {
    'Metro FM': ['#ff5f3c', '#c4123f'],
    'Kral FM': ['#f6c33b', '#c9740d'],
    'Power Türk': ['#ff3b5c', '#7a0f8f'],
    'Süper FM': ['#35a7ff', '#1747b5'],
    'Best FM': ['#3ddc84', '#0b7a63'],
  };

const round = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};
const grad = (g, x, y, h, [a, b]) => {
  const k = g.createLinearGradient(x, y, x, y + h);
  k.addColorStop(0, a);
  k.addColorStop(1, b);
  return k;
};
function write(g, s, x, y, px, color, { weight = 600, align = 'left', max } = {}) {
  g.font = `${weight} ${px}px ${F}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  if (max && g.measureText(s).width > max) {
    while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1);
    s = `${s.trimEnd()}…`;
  }
  g.fillText(s, x, y);
}
export const metres = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** name: [colours, glyph drawn in a 100 x 100 box with white as fill and stroke]. */
const ICONS = {
  Telefon: [
    ['#67e36f', '#16b53a'],
    (g) => {
      g.lineWidth = 13;
      g.beginPath();
      g.arc(72, 28, 46, Math.PI * 0.56, Math.PI * 0.94);
      g.stroke();
      for (const [x, y] of [[33, 34], [66, 67]]) g.fillRect(x - 11, y - 11, 22, 22); // prettier-ignore
    },
  ],
  Müzik: [
    ['#ff6278', '#f5233f'],
    (g) => {
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(42, 68);
      g.lineTo(42, 32);
      g.lineTo(70, 25);
      g.lineTo(70, 61);
      g.stroke();
      for (const [x, y] of [[34, 69], [62, 62]]) ellipse(g, x, y, 11, 8); // prettier-ignore
    },
  ],
  Harita: [
    ['#f4f1e8', '#dcebd2'],
    (g) => {
      g.lineWidth = 12;
      g.strokeStyle = '#f8c63d';
      line(g, 12, 78, 88, 30);
      g.strokeStyle = '#4a9dff';
      line(g, 34, 90, 62, 12);
      g.fillStyle = '#ff3b30';
      ellipse(g, 60, 38, 15, 15);
      g.fillStyle = '#fff';
      ellipse(g, 60, 38, 6, 6);
    },
  ],
  Mesajlar: [
    ['#67e36f', '#16b53a'],
    (g) => {
      ellipse(g, 50, 47, 32, 25);
      g.beginPath();
      g.moveTo(30, 60);
      g.lineTo(24, 80);
      g.lineTo(48, 70);
      g.fill();
    },
  ],
  'Şimdi çalıyor': [
    ['#ffffff', '#e9e9ee'],
    (g) => {
      g.fillStyle = '#f5233f';
      [26, 50, 38, 62, 30].forEach((h, i) => {
        round(g, 21 + i * 13, 50 - h / 2, 7, h, 3.5);
        g.fill();
      });
    },
  ],
  Radyo: [
    ['#b26bff', '#6a22d8'],
    (g) => {
      ellipse(g, 50, 50, 8, 8);
      g.lineWidth = 6;
      for (const r of [20, 33])
        for (const a of [0, Math.PI]) {
          g.beginPath();
          g.arc(50, 50, r, a - 0.75, a + 0.75);
          g.stroke();
        }
    },
  ],
  Takvim: [
    ['#ffffff', '#f2f2f5'],
    (g, d) => {
      write(g, 'GÜN', 50, 25, 18, '#ff3b30', { align: 'center', weight: 700 });
      write(g, String(d.day ?? 1), 50, 60, 48, '#1c1c1e', { align: 'center', weight: 400 });
    },
  ],
  Ayarlar: [
    ['#a6a8ad', '#5f6166'],
    (g) => {
      g.lineWidth = 11;
      g.beginPath();
      g.arc(50, 50, 21, 0, 7);
      g.stroke();
      g.lineWidth = 9;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        line(g, 50 + Math.cos(a) * 24, 50 + Math.sin(a) * 24, 50 + Math.cos(a) * 36, 50 + Math.sin(a) * 36);
      }
    },
  ],
  Araba: [
    ['#4c5b6b', '#1f2933'],
    (g) => {
      round(g, 20, 47, 60, 22, 8);
      g.fill();
      g.beginPath();
      g.moveTo(29, 48);
      g.lineTo(37, 31);
      g.lineTo(63, 31);
      g.lineTo(71, 48);
      g.fill();
      for (const x of [34, 66]) ellipse(g, x, 70, 7, 7);
    },
  ],
  Mahalle: [
    ['#c8313a', '#8f1620'],
    (g) => write(g, 'M', 50, 53, 60, '#f8f1e1', { align: 'center', weight: 800 }),
  ],
};
function ellipse(g, x, y, a, b) {
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, 7);
  g.fill();
}
function line(g, x0, y0, x1, y1) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}
function icon(g, name, x, y, s, d) {
  const [colors, glyph] = ICONS[name];
  g.save();
  round(g, x, y, s, s, s * 0.23);
  g.fillStyle = grad(g, x, y, s, colors);
  g.fill();
  g.clip();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineJoin = g.lineCap = 'round';
  glyph(g, d);
  g.restore();
}
function tile(g, d, x, y, s) {
  round(g, x, y, s, s, s * 0.12);
  g.fillStyle = grad(g, x, y, s, TILES[d.radio] ?? ['#5b6068', '#2d3036']);
  g.fill();
  const words = (d.radio ?? 'Radyo').split(' ');
  words.forEach((w, i) =>
    write(g, w, x + s / 2, y + s * (0.5 + (i - (words.length - 1) / 2) * 0.27), s * 0.24, '#fff', { align: 'center', weight: 800, max: s * 0.9 }),
  );
}
const card = (g, x, y, w, h, d, strong) => {
  round(g, x, y, w, h, 22);
  g.fillStyle = d.night ? `rgba(28,28,32,${strong ? 0.96 : 0.8})` : `rgba(250,250,252,${strong ? 0.97 : 0.86})`;
  g.fill();
};
const ink = (d) => (d.night ? '#ffffff' : '#111114'),
  faint = (d) => (d.night ? 'rgba(235,235,245,.62)' : 'rgba(40,40,48,.62)'),
  said = (d) => (!d.radio ? 'Radyo kapalı' : { wait: 'Bağlanıyor…', down: 'Yayına ulaşılamadı' }[d.radioState] ?? 'Canlı yayın');

function wallpaper(g, w, d) {
  const k = g.createLinearGradient(0, 0, w, H);
  for (const [p, q] of d.night
    ? [[0, '#0b1230'], [0.5, '#3a1450'], [1, '#7c1f3d']] // prettier-ignore
    : [[0, '#2f6bff'], [0.48, '#8b4be8'], [1, '#ff6a4d']]) // prettier-ignore
    k.addColorStop(p, q);
  g.fillStyle = k;
  g.fillRect(0, 0, w, H);
  g.fillStyle = d.night ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.14)';
  g.beginPath();
  g.moveTo(w * 0.35, H);
  g.quadraticCurveTo(w * 0.5, H * 0.3, w, H * 0.12);
  g.lineTo(w, H);
  g.fill();
}
function dock(g, d) {
  g.fillStyle = d.night ? 'rgba(12,12,16,.86)' : 'rgba(22,22,30,.72)';
  g.fillRect(0, 0, DOCK, H);
  write(g, d.clock, DOCK / 2, 26, 20, '#fff', { align: 'center', weight: 700 });
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#fff';
    g.fillRect(14 + i * 6, 55 - 4 - i * 3, 4, 4 + i * 3);
  }
  write(g, '5G', 42, 48, 15, '#fff', { weight: 600 });
  ['Harita', 'Radyo', 'Telefon'].forEach((n, i) => icon(g, n, 13, 82 + i * 68, 46, d));
  for (let i = 0; i < 9; i++) {
    round(g, 22 + (i % 3) * 10.5, 340 + Math.floor(i / 3) * 10.5, 7.5, 7.5, 2);
    g.fillStyle = '#fff';
    g.fill();
  }
}
/** The next corner, or how far it still is. */
function guide(g, d, x, y, w, k = 1) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  x = y = 0;
  const { route, goal } = d,
    t = route?.turn;
  round(g, x, y, w, 84, 18);
  g.fillStyle = '#1f7a3f';
  g.fill();
  g.save();
  g.translate(x + 42, y + 42);
  if (t?.side === 'sola') g.scale(-1, 1);
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 7;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (t) {
    g.moveTo(-9, 22);
    g.lineTo(-9, -4);
    g.quadraticCurveTo(-9, -12, 0, -12);
    g.lineTo(13, -12);
    g.moveTo(5, -21);
    g.lineTo(14, -12);
    g.lineTo(5, -3);
  } else {
    g.moveTo(0, 22);
    g.lineTo(0, -18);
    g.moveTo(-10, -8);
    g.lineTo(0, -18);
    g.lineTo(10, -8);
  }
  g.stroke();
  g.restore();
  write(g, metres(t?.metres ?? route?.metres ?? goal.metres), x + 78, y + 27, 27, '#fff', { weight: 700, max: w - 90 });
  write(g, t ? t.name || `${t.side} dön` : 'Hedefe devam et', x + 78, y + 57, 18, 'rgba(255,255,255,.9)', { max: w - 90 });
  g.restore();
}
function controls(g, d, x, y, s, color) {
  g.fillStyle = color;
  for (const q of [-1, 1]) {
    g.save();
    g.translate(x + q * s * 2.1, y);
    g.scale(q, 1);
    for (const o of [-0.55, 0.1]) {
      g.beginPath();
      g.moveTo(o * s, -s * 0.5);
      g.lineTo((o + 0.6) * s, 0);
      g.lineTo(o * s, s * 0.5);
      g.fill();
    }
    g.restore();
  }
  if (d.radio) for (const q of [-0.42, 0.14]) g.fillRect(x + q * s, y - s * 0.62, s * 0.28, s * 1.24);
  else {
    g.beginPath();
    g.moveTo(x - s * 0.4, -s * 0.65 + y);
    g.lineTo(x + s * 0.65, y);
    g.lineTo(x - s * 0.4, s * 0.65 + y);
    g.fill();
  }
}

const draw = {
  /** Map, music and the goal side by side. */
  'Ana ekran': (g, w, d) => {
    wallpaper(g, w, d);
    const side = Math.round((w - DOCK) * (w > 900 ? 0.4 : 0.42)),
      x = w - side - 12,
      mw = x - DOCK - 24;
    g.save();
    round(g, DOCK + 12, 12, mw, H - 24, 22);
    g.clip();
    d.map(g, { x: DOCK + 12, y: 12, w: mw, h: H - 24 }, { zoom: 2.1 });
    g.restore();
    if (d.goal) guide(g, d, DOCK + 24, 24, Math.min(mw - 24, 300));
    card(g, x, 12, side, 228, d);
    tile(g, d, x + 18, 30, 92);
    write(g, d.radio ?? 'Radyo', x + 124, 58, 25, ink(d), { weight: 700, max: side - 138 });
    write(g, said(d), x + 124, 90, 17, faint(d), { weight: 500, max: side - 138 });
    round(g, x + 20, 146, side - 40, 6, 3);
    g.fillStyle = faint(d);
    g.fill();
    if (d.radio) write(g, 'CANLI', x + side / 2, 149, 13, '#ff3b30', { align: 'center', weight: 800 });
    controls(g, d, x + side / 2, 196, 25, ink(d));
    card(g, x, 252, side, H - 264, d);
    write(g, d.goal ? 'HEDEF' : 'KONUM', x + 20, 278, 15, '#ff9500', { weight: 800 });
    write(g, d.goal?.title ?? d.street, x + 20, 310, 22, ink(d), { weight: 700, max: side - 40 });
    write(g, d.goal ? `${metres(d.route?.metres ?? d.goal.metres)}, ${d.street}` : 'Serbest sürüş', x + 20, 345, 17, faint(d), { weight: 500, max: side - 40 }); // prettier-ignore
  },
  /** All apps. */
  Uygulamalar: (g, w, d) => {
    wallpaper(g, w, d);
    const names = ['Telefon', 'Müzik', 'Harita', 'Mesajlar', 'Şimdi çalıyor', 'Radyo', 'Takvim', 'Araba', 'Ayarlar', 'Mahalle'],
      step = (w - DOCK) / 5,
      s = 92;
    names.forEach((n, i) => {
      const x = DOCK + step * ((i % 5) + 0.5),
        y = 50 + Math.floor(i / 5) * 166;
      icon(g, n, x - s / 2, y, s, d);
      write(g, n, x, y + s + 24, 19, '#fff', { align: 'center', max: step - 6 });
    });
    for (let i = 0; i < 2; i++) {
      g.fillStyle = i ? 'rgba(255,255,255,.4)' : '#fff';
      ellipse(g, (w + DOCK) / 2 - 8 + i * 16, 382, 4, 4);
    }
  },
  /** The map alone. */
  Harita: (g, w, d) => {
    d.map(g, { x: DOCK, y: 0, w: w - DOCK, h: H }, { zoom: 2.5 });
    if (d.goal) guide(g, d, DOCK + 14, 14, 270, 1.5);
    const text = d.goal ? `${d.goal.title}, ${metres(d.route?.metres ?? d.goal.metres)}` : d.street,
      cw = Math.min(w - DOCK - 28, 620);
    card(g, w - 14 - cw, H - 78, cw, 64, d, true);
    write(g, text, w + 8 - cw, H - 45, 31, ink(d), { weight: 700, max: cw - 40 });
  },
  /** Only what is playing. */
  'Şimdi çalıyor': (g, w, d) => {
    wallpaper(g, w, d);
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.fillRect(DOCK, 0, w - DOCK, H);
    const s = 236,
      x = DOCK + (w > 900 ? 70 : 34),
      tx = x + s + 36,
      tw = w - tx - 30,
      mid = tx + tw / 2;
    tile(g, d, x, 82, s);
    write(g, d.radio ?? 'Radyo', tx, 112, 42, '#fff', { weight: 700, max: tw });
    write(g, said(d), tx, 156, 23, 'rgba(255,255,255,.72)', { weight: 500, max: tw });
    const n = Math.floor(tw / 13);
    for (let i = 0; i < n; i++) {
      const live = d.radio && d.radioState === 'on',
        h = live ? 8 + 30 * Math.abs(Math.sin(i * 1.7 + d.beat * 5.1) * Math.sin(i * 0.6 - d.beat * 3.3)) : 5;
      round(g, tx + i * 13, 216 - h / 2, 6, h, 3);
      g.fillStyle = live ? '#ff5b6e' : 'rgba(255,255,255,.35)';
      g.fill();
    }
    controls(g, d, mid, 290, 34, '#fff');
  },
};
export function drawCarPlay(g, w, d) {
  draw[PAGES[d.page]](g, w, d);
  dock(g, d);
}
