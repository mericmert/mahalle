import * as THREE from 'three';
import { COND, SANS, ROUND } from './signs.js';
import { rng } from '../core/mathx.js';
import { fit, once } from '../core/device.js';
import { MENUS } from '../data/mallShops.js';

/** Many small pictures on one canvas, so that a whole floor of signs is a single draw call. */
class Atlas {
  constructor(w, h) {
    this.c = document.createElement('canvas');
    this.w = this.c.width = w;
    this.h = this.c.height = h;
    this.g = this.c.getContext('2d');
    this.x = this.y = this.row = 0;
    this.rects = new Map();
  }
  add(key, w, h, paint) {
    if (this.rects.has(key)) return;
    if (this.x + w > this.c.width) {
      this.x = 0;
      this.y += this.row;
      this.row = 0;
    }
    if (this.y + h > this.c.height) throw new Error(`sign sheet is full at ${key}`);
    const { g } = this;
    g.save();
    g.beginPath();
    g.rect(this.x, this.y, w, h);
    g.clip();
    g.translate(this.x, this.y);
    paint(g, w, h);
    g.restore();
    this.rects.set(key, [this.x, this.y, w, h]);
    this.x += w;
    this.row = Math.max(this.row, h);
  }
  /** A plane w x h metres that shows one picture. */
  quad(key, w, h) {
    const [x, y, a, b] = this.rects.get(key),
      geo = new THREE.PlaneGeometry(w, h),
      uv = geo.attributes.uv,
      { w: W, h: H } = this; // as drawn: on phones the canvas is smaller by now
    for (let i = 0; i < 4; i++) uv.setXY(i, (x + 1 + uv.getX(i) * (a - 2)) / W, 1 - (y + b - 1 - uv.getY(i) * (b - 2)) / H);
    return geo;
  }
  texture() {
    const t = once(new THREE.CanvasTexture(fit(this.c)));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
}
const fontOf = { round: ROUND, serif: 'Didot, "Times New Roman", serif', cond: COND };
/** Write one line as large as it fits. */
function line(g, s, x, y, max, size, color, font, weight = 700) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  do g.font = `${weight} ${size}px ${font}`;
  while (g.measureText(s).width > max && (size -= 3) > 12);
  g.fillText(s, x, y);
}

const POSTERS = [
  ['YENİ SEZON', '#e8d6c3', '#3a2a22', '#b5523b'],
  ['İNDİRİM', '#c8102e', '#ffffff', '#ffd200'],
  ['%50’ye varan', '#15171a', '#ffffff', '#c8102e'],
  ['KIŞ 2027', '#cfdbe2', '#1b2c3c', '#48698c'],
  ['2 AL 1 ÖDE', '#ffd200', '#15171a', '#d6001c'],
  ['HOŞ GELDİN', '#dbe7d4', '#23402c', '#5f8f3e'],
];
/** A poster with a simple figure, drawn in flat colours. */
function poster(g, w, h, [t, bg, fg, c], r) {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = c;
  g.beginPath();
  g.arc(w * 0.5, h * 0.42, w * 0.34, 0, 7);
  g.fill();
  const skin = ['#c99673', '#e0b495', '#9a6a4c'][Math.floor(r() * 3)];
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.33, w * 0.085, w * 0.11, 0, 0, 7);
  g.fill();
  g.fillRect(w * 0.465, h * 0.38, w * 0.07, h * 0.07);
  g.fillStyle = '#2a1c16';
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.3, w * 0.1, w * 0.085, 0, Math.PI, 7);
  g.fill();
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(w * 0.3, h * 0.76);
  g.quadraticCurveTo(w * 0.29, h * 0.45, w * 0.46, h * 0.43);
  g.lineTo(w * 0.54, h * 0.43);
  g.quadraticCurveTo(w * 0.71, h * 0.45, w * 0.7, h * 0.76);
  g.fill();
  line(g, t, w / 2, h * 0.87, w * 0.86, h * 0.1, fg, SANS, 800);
}
function menuBoard(g, w, h, list) {
  g.fillStyle = '#16181a';
  g.fillRect(0, 0, w, h);
  const n = list.length;
  list.forEach(([model, name], i) => {
    const x = (w * (i + 0.5)) / n,
      c =
        {
          milk: '#eef2f4',
          cola: '#3a130c',
          lemon: '#efe08a',
          burger: '#c98a45',
          wrap: '#e3c08a',
          chicken: '#b8692a',
          slice: '#d59a4e',
        }[model] ?? '#d8a861';
    g.fillStyle = '#25292c';
    g.fillRect((w * i) / n + 6, 8, w / n - 12, h - 16);
    g.fillStyle = '#f4efe4';
    g.beginPath();
    g.ellipse(x, h * 0.46, w / n / 2.7, h * 0.19, 0, 0, 7);
    g.fill();
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, h * 0.41, w / n / 3.6, h * 0.14, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.beginPath();
    g.ellipse(x - w / n / 11, h * 0.35, w / n / 10, h * 0.04, -0.3, 0, 7);
    g.fill();
    const words = name.split(' '),
      half = Math.ceil(words.length / 2);
    line(g, words.slice(0, half).join(' '), x, h * 0.75, w / n - 24, h * 0.1, '#ffffff', SANS);
    if (words.length > 1) line(g, words.slice(half).join(' '), x, h * 0.87, w / n - 24, h * 0.1, '#ffd76a', SANS);
  });
}

/** All signs inside the mall. units, kiosks: from mallPlan.js. */
export function mallSigns(units, kiosks) {
  const a = new Atlas(4096, 3072),
    r = rng(77);
  for (const u of [...units, ...kiosks]) {
    if (!u.name) continue;
    a.add(u.name, 512, 128, (g, w, h) => {
      // no ground of its own: the fascia shows through
      const font = fontOf[u.font] ?? SANS;
      line(g, u.name, w / 2, u.sub ? h * 0.42 : h * 0.53, w - 36, u.sub ? 70 : 88, u.fg, font, u.font === 'serif' ? 600 : 800);
      if (u.sub) line(g, u.sub, w / 2, h * 0.83, w - 60, 32, u.fg, font, 500);
    });
  }
  POSTERS.forEach((p, i) => a.add(`poster${i}`, 256, 384, (g, w, h) => poster(g, w, h, p, r)));
  for (const [id, list] of Object.entries(MENUS)) a.add(`menu-${id}`, 384, 192, (g, w, h) => menuBoard(g, w, h, list));
  a.add('soon', 1024, 256, (g, w, h) => {
    g.fillStyle = '#e9e4da';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d7cfbf';
    for (let i = 0; i < 16; i++) g.fillRect(i * 64 + 4, 0, 1.5, h);
    line(g, 'ÇOK YAKINDA', w / 2, h * 0.45, w * 0.7, 74, '#a1947c', SANS, 800);
    line(g, 'yeni mağazamızla hizmetinizdeyiz', w / 2, h * 0.68, w * 0.7, 30, '#a1947c', SANS, 500);
  });
  a.add('screens', 512, 256, (g, w, h) => {
    // six televisions, each with its own picture
    for (let i = 0; i < 6; i++) {
      const x = (i % 3) * (w / 3),
        y = Math.floor(i / 3) * (h / 2),
        q = g.createLinearGradient(x, y, x + w / 3, y + h / 2);
      q.addColorStop(0, `hsl(${i * 57 + 190} 70% 55%)`);
      q.addColorStop(1, `hsl(${i * 57 + 250} 75% 28%)`);
      g.fillStyle = '#08090a';
      g.fillRect(x, y, w / 3, h / 2);
      g.fillStyle = q;
      g.fillRect(x + 4, y + 4, w / 3 - 8, h / 2 - 8);
      g.fillStyle = 'rgba(255,255,255,.35)';
      for (let j = 0; j < 7; j++) {
        g.beginPath();
        g.arc(x + 12 + r() * (w / 3 - 24), y + 12 + r() * (h / 2 - 24), 3 + r() * 13, 0, 7);
        g.fill();
      }
    }
  });
  a.add('exit', 512, 128, (g, w, h) => {
    g.fillStyle = '#0f8a4a';
    g.fillRect(0, 0, w, h);
    line(g, 'ÇIKIŞ  →', w / 2, h * 0.53, w - 60, 84, '#ffffff', SANS, 800);
  });
  a.add('cross', 128, 128, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#d71920';
    g.fillRect(48, 16, 32, 96);
    g.fillRect(16, 48, 96, 32);
  });
  a.add('wood', 256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(${26 + r() * 6} ${34 + r() * 10}% ${40 + r() * 10}%)`;
      g.fillRect(0, i * 32, w, 31);
      for (let j = 0; j < 9; j++) {
        g.fillStyle = `rgba(60,32,14,${0.05 + r() * 0.1})`;
        g.fillRect(0, i * 32 + r() * 30, w, 1 + r() * 2);
      }
    }
  });
  a.add('arcade', 256, 192, (g, w, h) => {
    g.fillStyle = '#05070f';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `hsl(${r() * 360} 90% 60%)`;
      g.fillRect(Math.floor(r() * 32) * 8, Math.floor(r() * 16) * 8, 8, 8);
    }
    line(g, 'OYNA', w / 2, h * 0.84, w * 0.7, 40, '#7dfbe4', SANS, 800);
  });
  return a;
}
