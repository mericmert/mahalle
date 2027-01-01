import * as THREE from 'three';
import { fit, once } from '../core/device.js';
import { rng } from '../core/mathx.js';

// Signs and surfaces around Brandium, DRAWN IN CODE from what is visible in public photos.
// No photo, logo file or texture is copied into the project. Private, unpublished use.
const cv = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
export function draw(w, h, fn, { repeat = false } = {}) {
  const [c, g] = cv(w, h);
  fn(g, w, h);
  const t = once(new THREE.CanvasTexture(fit(c)));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  return t;
}
export const COND = '"DIN Condensed","Avenir Next Condensed","Arial Narrow",sans-serif',
  SANS = '"Avenir Next",Helvetica,sans-serif',
  ROUND = '"Arial Rounded MT Bold","Avenir Next",sans-serif';
export function text(g, s, x, y, size, color, font = SANS, { weight = 700, align = 'center', max, spacing = '0px' } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.letterSpacing = spacing;
  g.fillText(s, x, y, max);
  g.letterSpacing = '0px';
}

/** The kneeling archer, redrawn as simple strokes in a 100 x 100 box. */
export function archer(g, x, y, k, color) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = g.lineJoin = 'round';
  const line = (w, ...p) => {
    g.lineWidth = w;
    g.beginPath();
    p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.stroke();
  };
  g.beginPath();
  g.ellipse(39, 27, 6.5, 8, -0.3, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(34, 24, 6, 6, 0, 0, 7);
  g.fill();
  g.beginPath();
  for (const [a, b] of [
    [30, 37],
    [48, 34],
    [56, 44],
    [51, 64],
    [36, 67],
    [27, 50],
  ])
    g.lineTo(a, b);
  g.fill();
  line(7, [47, 40], [62, 31], [74, 24]);
  line(7, [33, 41], [20, 37], [44, 32]);
  g.beginPath();
  for (const [a, b] of [
    [35, 62],
    [52, 60],
    [68, 70],
    [58, 80],
    [32, 82],
  ])
    g.lineTo(a, b);
  g.fill();
  line(11, [48, 70], [73, 69]);
  line(7, [75, 69], [74, 90]);
  line(5, [72, 93], [86, 93]);
  line(11, [40, 74], [33, 90]);
  line(7, [33, 91], [8, 92]);
  line(4, [3, 98], [94, 98]);
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(50, 3);
  g.quadraticCurveTo(98, 8, 88, 58);
  g.stroke();
  line(1.3, [50, 3], [44, 32], [88, 58]);
  line(1.8, [40, 34], [92, 14]);
  g.restore();
}
export function emblem(bg = '#4a2a22', fg = '#fff', frame = true) {
  return draw(256, 330, (g, w, h) => {
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }
    if (frame) {
      g.strokeStyle = fg;
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);
    }
    archer(g, 40, 22, 1.8, fg);
    text(g, 'KAFFEE', 128, 238, 66, fg, COND, { spacing: '4px', max: 196 });
    text(g, 'SCHÜTZ', 128, 290, 66, fg, COND, { spacing: '4px', max: 196 });
  });
}
export const lettering = (
  s,
  color,
  { w = 1024, h = 160, size = 150, font = COND, weight = 700, spacing = '6px', y = 0.56, bg = null } = {},
) =>
  draw(w, h, (g) => {
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }
    text(g, s, w / 2, h * y, size, color, font, { weight, spacing, max: w - 40 });
  });

// ---- Mall and street surfaces ----
export const curtain = () => {
  const N = 512,
    a = draw(
      N,
      N,
      (g) => {
        const r = rng(17);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 8; j++) {
            const v = r() * 18;
            const d = g.createLinearGradient(0, j * 64, 0, j * 64 + 64);
            d.addColorStop(0, `rgb(${112 + v},${134 + v},${148 + v})`);
            d.addColorStop(1, `rgb(${84 + v},${105 + v},${120 + v})`);
            g.fillStyle = d;
            g.fillRect(i * 128, j * 64, 128, 64);
          }
        g.fillStyle = '#b9c4c8';
        for (let j = 0; j < 8; j++) g.fillRect(0, j * 64, N, 5);
        g.fillStyle = 'rgba(40,52,60,.55)';
        for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 3, N);
      },
      { repeat: true },
    );
  return a;
};
/** Slanted bands that cap the piers. */
export const stripes = (a, b) =>
  draw(
    256,
    256,
    (g) => {
      g.fillStyle = a;
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = b;
      for (let i = -1; i < 5; i++) {
        const x = i * 64;
        g.beginPath();
        g.moveTo(x + (i % 2 ? 26 : 0), 0);
        g.lineTo(x + 34 + (i % 2 ? 26 : 0), 0);
        g.lineTo(x + 34 + (i % 2 ? 0 : 26), 256);
        g.lineTo(x + (i % 2 ? 0 : 26), 256);
        g.fill();
      }
    },
    { repeat: true },
  );
export const panelWall = (base, gap = 'rgba(0,0,0,.2)', nx = 4, ny = 4, seed = 2) =>
  draw(
    512,
    512,
    (g) => {
      const r = rng(seed);
      g.fillStyle = base;
      g.fillRect(0, 0, 512, 512);
      const w = 512 / nx,
        h = 512 / ny;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.07})`;
          g.fillRect(i * w, j * h, w, h);
        }
      for (let i = 0; i < 40; i++) {
        const x = r() * 512,
          l = 60 + r() * 200,
          d = g.createLinearGradient(0, 0, 0, l);
        d.addColorStop(0, 'rgba(40,34,28,.10)');
        d.addColorStop(1, 'rgba(40,34,28,0)');
        g.save();
        g.translate(x, Math.floor(r() * ny) * h);
        g.fillStyle = d;
        g.fillRect(0, 0, 3 + r() * 14, l);
        g.restore();
      }
      g.fillStyle = gap;
      for (let i = 0; i < nx; i++) g.fillRect(i * w, 0, 3, 512);
      for (let j = 0; j < ny; j++) g.fillRect(0, j * h, 512, 3);
    },
    { repeat: true },
  );
export const gridWindow = (nx = 4, ny = 3, tone = 0) =>
  draw(
    512,
    384,
    (g, w, h) => {
      const r = rng(nx * 7 + ny);
      g.fillStyle = '#b9b6ab';
      g.fillRect(0, 0, w, h);
      const a = (w - 20) / nx,
        b = (h - 20) / ny;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const v = r() * 20 + tone,
            d = g.createLinearGradient(0, j * b, 0, j * b + b);
          d.addColorStop(0, `rgb(${98 + v},${110 + v},${112 + v})`);
          d.addColorStop(1, `rgb(${58 + v},${68 + v},${70 + v})`);
          g.fillStyle = d;
          g.fillRect(13 + i * a, 13 + j * b, a - 6, b - 6);
        }
    },
    { repeat: true },
  );
export const anpa = () =>
  draw(2048, 420, (g, w, h) => {
    g.fillStyle = '#c8203c';
    g.fillRect(0, 0, w, h);
    text(g, 'anpa gross', 610, 168, 290, '#fff', ROUND, { weight: 700, max: 1080 });
    ['TOPTAN', 'PERAKENDE', 'MARKET'].forEach((s, i) => {
      g.fillStyle = '#2f9a55';
      g.fillRect(90 + i * 350, 320, 320, 66);
      text(g, s, 250 + i * 350, 356, 48, '#fff', SANS, { max: 290 });
    });
    text(g, 'YAKINDA', 1640, 140, 170, '#fff', SANS, { weight: 800, max: 720 });
    text(g, 'BURADA', 1640, 304, 170, '#fff', SANS, { weight: 800, max: 720 });
  });
export const board = (fn, w = 512, h = 256) => draw(w, h, fn);
export const macOne = () =>
  board((g, w, h) => {
    g.fillStyle = '#1d1f23';
    g.fillRect(0, 0, w, h);
    text(g, 'MAC', 136, 136, 104, '#fff', SANS, { weight: 800, max: 216 });
    g.fillStyle = '#d8322a';
    g.save();
    g.translate(268, 128);
    g.transform(1, 0, -0.25, 1, 0, 0);
    g.fillRect(-7, -56, 14, 112);
    g.restore();
    text(g, 'one', 392, 134, 108, '#d9dbde', SANS, { weight: 400 });
  });
export const noExcuses = () =>
  board((g, w, h) => {
    g.fillStyle = '#25282c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e25a3c';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(98, 62, 26, 0, 7);
    g.moveTo(98, 90);
    g.lineTo(84, 170);
    g.lineTo(130, 240);
    g.moveTo(92, 112);
    g.lineTo(156, 70);
    g.moveTo(84, 170);
    g.lineTo(52, 240);
    g.stroke();
    text(g, 'NO EXCUSES', 330, 96, 66, '#e25a3c', SANS, { weight: 800, max: 320 });
    text(g, 'NO EXCUSES', 330, 168, 66, '#6fd0c9', SANS, { weight: 800, max: 320 });
  });
export const ebebek = () =>
  board(
    (g, w, h) => {
      g.fillStyle = '#1f5fb4';
      g.fillRect(0, 0, w, h);
      text(g, 'ebebek', 330, 128, 190, '#fff', ROUND, { weight: 500, max: 560 });
      g.strokeStyle = '#ef7f35';
      g.lineWidth = 18;
      for (const [x, y, r] of [
        [720, 92, 42],
        [720, 172, 46],
      ]) {
        g.beginPath();
        g.arc(x, y, r, 0.6, 5.6);
        g.stroke();
        g.beginPath();
        g.arc(x, y, r * 0.36, 0, 5);
        g.stroke();
      }
    },
    820,
    260,
  );
export const armalife = () =>
  board(
    (g, w, h) => {
      g.fillStyle = '#1b1d20';
      g.fillRect(0, 0, w, h);
      text(g, 'armaLIFE', w / 2, h * 0.55, 150, '#f4f4f2', SANS, { weight: 500, max: w - 90 });
    },
    820,
    180,
  );
/** Two words in slanted red letters with a swirl between them. */
export const mediaMarkt = () =>
  board(
    (g, w, h) => {
      const word = (t, x, align) => {
        g.save();
        g.translate(x, h * 0.55);
        g.transform(1, 0, -0.16, 1, 0, 0);
        text(g, t, 0, 0, 190, '#d2232c', SANS, { weight: 800, align, max: w * 0.41 });
        g.restore();
      };
      word('Media', w * 0.415, 'right');
      word('Markt', w * 0.585, 'left');
      g.translate(w / 2, h * 0.5);
      g.strokeStyle = '#d2232c';
      g.lineWidth = 9;
      g.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        g.rotate((Math.PI * 2) / 14);
        g.beginPath();
        g.moveTo(12, 0);
        g.quadraticCurveTo(52, 6, 74, 44);
        g.stroke();
      }
    },
    1200,
    300,
  );
export const mediaPoster = () =>
  board(
    (g, w, h) => {
      g.fillStyle = '#d5202a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ef5560';
      g.lineWidth = 22;
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc(w / 2, h * 0.6, 60 + i * 46, 0, 7);
        g.stroke();
      }
      text(g, 'MediaMarkt', w / 2, 48, 66, '#fff', SANS, { weight: 800 });
      text(g, 'Oyun konsollarıyla', w / 2, 116, 44, '#fff', SANS, { weight: 700 });
      text(g, 'yapabileceklerini keşfet.', w / 2, 166, 38, '#fff', SANS, { weight: 700, max: w - 40 });
      g.fillStyle = '#e6b53c';
      g.beginPath();
      g.ellipse(w / 2, 390, 90, 100, 0, 0, 7);
      g.fill();
      g.fillStyle = '#3f67c8';
      g.fillRect(w / 2 - 130, 440, 260, 70);
      g.fillStyle = '#e8b896';
      g.beginPath();
      g.arc(w / 2, 280, 46, 0, 7);
      g.fill();
      g.fillStyle = '#3a2218';
      g.beginPath();
      g.arc(w / 2, 262, 56, 3, 6.4);
      g.fill();
      g.fillStyle = '#1f1f24';
      g.fillRect(w / 2 - 44, 376, 88, 34);
    },
    480,
    580,
  );
export const koctas = () =>
  board(
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#ea5b1f';
      g.beginPath();
      g.moveTo(10, 170);
      g.lineTo(250, 20);
      g.lineTo(500, 150);
      g.lineTo(470, 490);
      g.lineTo(40, 470);
      g.fill();
      g.save();
      g.translate(256, 300);
      g.rotate(-0.12);
      text(g, 'koçtaş', 0, 0, 150, '#fff', ROUND, { weight: 700, max: 400 });
      g.restore();
    },
    512,
    512,
  );
export const eczane = () =>
  board(
    (g, w, h) => {
      g.fillStyle = '#c51f2b';
      g.fillRect(0, 0, w, h);
      text(g, 'ECZANE BRANDIUM', w / 2, h * 0.55, 96, '#fff', SANS, { weight: 800, max: w - 50 });
    },
    900,
    140,
  );
export const eSign = () =>
  board(
    (g, w, h) => {
      g.fillStyle = '#f7f7f5';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d2222f';
      g.fillRect(40, 30, w - 80, w - 80);
      text(g, 'E', w / 2, w / 2 - 8, 150, '#fff', SANS, { weight: 800 });
      text(g, 'ECZANE', w / 2, 270, 50, '#d2222f', SANS, { weight: 800 });
      text(g, 'BRANDIUM', w / 2, 330, 40, '#d2222f', SANS, { weight: 700 });
    },
    256,
    620,
  );
export const kia = () =>
  board(
    (g, w, h) => {
      g.fillStyle = '#121315';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#fff';
      g.lineWidth = 16;
      g.lineJoin = 'miter';
      g.beginPath();
      g.moveTo(330, 100);
      g.lineTo(330, 34);
      g.lineTo(396, 100);
      g.lineTo(462, 34);
      g.lineTo(462, 100);
      g.moveTo(396, 100);
      g.stroke();
      g.beginPath();
      g.moveTo(462, 34);
      g.lineTo(462, 100);
      g.moveTo(498, 100);
      g.lineTo(552, 34);
      g.lineTo(606, 100);
      g.stroke();
    },
    940,
    136,
  );
export const strip = () =>
  draw(
    512,
    512,
    (g) => {
      // the two-tone diagonal pavement along Dudullu Caddesi
      const r = rng(3);
      g.fillStyle = '#77756f';
      g.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 32; j++)
        for (let i = 0; i < 16; i++) {
          const dark = (i * 32 + j * 16) % 512 < 236,
            v = (dark ? 116 : 164) + r() * 20;
          g.fillStyle = `rgb(${v},${v - 2},${v - 7})`;
          g.fillRect(i * 32 + (j % 2) * 16, j * 16, 31, 15);
          if (j % 2 && i === 15) g.fillRect(0, j * 16, 15, 15);
        }
      g.fillStyle = 'rgba(0,0,0,.12)';
      for (let j = 0; j < 32; j++) g.fillRect(0, j * 16 + 15, 512, 1);
    },
    { repeat: true },
  );
export const stoneWall = () =>
  draw(
    512,
    256,
    (g) => {
      const r = rng(5);
      g.fillStyle = '#6f6d68';
      g.fillRect(0, 0, 512, 256);
      for (let j = 0; j < 8; j++) {
        let x = -(j % 2) * 30;
        while (x < 512) {
          const l = 46 + r() * 40,
            v = 128 + r() * 44;
          g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
          g.fillRect(x + 1, j * 32 + 1, l - 2, 30);
          x += l;
        }
      }
    },
    { repeat: true },
  );
