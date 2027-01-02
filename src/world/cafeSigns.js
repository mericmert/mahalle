import { rng } from '../core/mathx.js';
import { draw, text, archer, COND, SANS, ROUND } from './signs.js';

// Signs, pictures and surfaces of Kaffee Schütz and WorkInn, drawn in code like signs.js.
// ---- WorkInn, the work area ----
/** Dark brown rough plaster. */
export const plaster = () =>
  draw(
    512,
    512,
    (g) => {
      const r = rng(91);
      g.fillStyle = '#35271e';
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 5200; i++) {
        const v = r(),
          x = r() * 512,
          y = r() * 512,
          w = 3 + r() * 16;
        g.fillStyle = v < 0.55 ? `rgba(14,9,6,${0.1 + r() * 0.3})` : `rgba(120,88,64,${0.06 + r() * 0.16})`;
        g.fillRect(x, y, w, 1 + r() * 2.5);
      }
    },
    { repeat: true },
  );
/** Carpet tiles, half a metre each, stripes turned tile by tile; a few are blue or ochre. Covers 4 m. */
export const carpet = () =>
  draw(
    1024,
    1024,
    (g) => {
      const r = rng(23),
        odd = { '1,2': '#3b465c', '6,0': '#8f7a55', '4,5': '#3b465c', '2,7': '#8f7a55', '7,4': '#3b465c' };
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          g.save();
          g.translate(i * 128 + 64, j * 128 + 64);
          if ((i + j) % 2) g.rotate(Math.PI / 2);
          g.fillStyle = odd[`${i},${j}`] ?? '#605d57';
          g.fillRect(-64, -64, 128, 128);
          for (let y = -64; y < 64; y += 3) {
            g.fillStyle = r() < 0.5 ? `rgba(20,22,24,${0.12 + r() * 0.3})` : `rgba(196,194,186,${0.05 + r() * 0.18})`;
            let x = -64;
            while (x < 64) {
              const l = 10 + r() * 60;
              if (r() < 0.75) g.fillRect(x, y, Math.min(l, 64 - x), 2);
              x += l;
            }
          }
          g.strokeStyle = 'rgba(0,0,0,.28)';
          g.lineWidth = 1.5;
          g.strokeRect(-64, -64, 128, 128);
          g.restore();
        }
    },
    { repeat: true },
  );
export const workInn = () =>
  draw(1536, 216, (g) => {
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#b9b7b2';
    g.font = `800 168px ${SANS}`;
    g.fillText('SCHÜTZ', 20, 118, 700);
    g.font = `500 168px ${SANS}`;
    g.fillText('WorkInn’', 770, 118, 740);
  });
/** Four rows of nine small prints with gaps between them. Invented pictures. */
export const posters = () =>
  draw(2048, 768, (g, w, h) => {
    const r = rng(61),
      cw = w / 9,
      ch = h / 4,
      hue = [110, 205, 35, 215];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 9; i++) {
        const x = i * cw + cw * 0.2,
          y = j * ch + ch * 0.11,
          a = cw * 0.6,
          b = ch * 0.78;
        g.fillStyle = '#f4f0e6';
        g.fillRect(x, y, a, b);
        const c = hue[j] + r() * 40 - 20;
        g.fillStyle = `hsl(${c},55%,${58 + r() * 20}%)`;
        g.fillRect(x + 14, y + 14, a - 28, b - 40);
        g.fillStyle = `hsl(${c + 30},50%,32%)`;
        g.beginPath();
        g.ellipse(x + a / 2 + (r() - 0.5) * 20, y + b * 0.52, 14 + r() * 20, 22 + r() * 20, r(), 0, 7);
        g.fill();
        g.fillStyle = `hsl(${c + 180},60%,52%)`;
        g.beginPath();
        g.arc(x + a * 0.34, y + b * 0.3, 7 + r() * 8, 0, 7);
        g.fill();
      }
  });
/** The neon over the last table. */
export const genius = () =>
  draw(1400, 520, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const [s, x, y, size, max] of [
      ['WARNING !', 640, 150, 190, 640],
      ['GENIUS AT WORK', 700, 360, 220, 1300],
    ]) {
      g.font = `700 ${size}px ${ROUND}`;
      for (const [lw, c] of [
        [34, 'rgba(255,214,170,.10)'],
        [20, 'rgba(255,225,190,.22)'],
        [8, '#fff6e8'],
      ]) {
        g.lineWidth = lw;
        g.strokeStyle = c;
        g.strokeText(s, x, y, max);
      }
    }
  });

// ---- Kaffee Schütz surfaces ----
export const slats = (seed = 3, base = [196, 152, 100]) =>
  draw(
    512,
    512,
    (g) => {
      const r = rng(seed);
      g.fillStyle = '#1c1815';
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) {
        const v = 0.86 + r() * 0.24,
          y = i * 64;
        g.fillStyle = `rgb(${base.map((b) => (b * v) | 0)})`;
        g.fillRect(0, y + 5, 512, 54);
        for (let k = 0; k < 22; k++) {
          g.fillStyle = `rgba(90,56,28,${r() * 0.16})`;
          g.fillRect(r() * 400, y + 7 + r() * 48, 60 + r() * 300, 1 + r() * 2);
        }
      }
    },
    { repeat: true },
  );
export const planks = (seed = 8, [cr, cg, cb] = [150, 112, 76]) =>
  draw(
    1024,
    1024,
    (g) => {
      const r = rng(seed);
      for (let i = 0; i < 8; i++) {
        let x = -r() * 500;
        while (x < 1024) {
          const l = 420 + r() * 260,
            v = 0.82 + r() * 0.26;
          g.fillStyle = `rgb(${(cr * v) | 0},${(cg * v) | 0},${(cb * v) | 0})`;
          g.fillRect(x, i * 128, l, 128);
          for (let k = 0; k < 24; k++) {
            g.fillStyle = `rgba(60,36,18,${r() * 0.18})`;
            g.fillRect(x + r() * l * 0.6, i * 128 + r() * 126, l * 0.4, 1 + r() * 2.5);
          }
          g.fillStyle = 'rgba(30,18,10,.5)';
          g.fillRect(x, i * 128, 2, 128);
          x += l;
        }
        g.fillStyle = 'rgba(30,18,10,.5)';
        g.fillRect(0, i * 128, 1024, 2);
      }
    },
    { repeat: true },
  );
export const cement = () =>
  draw(
    512,
    512,
    (g) => {
      // patterned cement tiles: grey-blue star flowers on off-white
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          g.save();
          g.translate(i * 256 + 128, j * 256 + 128);
          g.fillStyle = '#e4e1d8';
          g.fillRect(-128, -128, 256, 256);
          g.fillStyle = '#5b6673';
          for (let k = 0; k < 4; k++) {
            g.save();
            g.rotate((k * Math.PI) / 2 + Math.PI / 4);
            g.beginPath();
            g.ellipse(62, 0, 52, 27, 0, 0, 7);
            g.fill();
            g.restore();
          }
          g.fillStyle = '#9ba6ad';
          for (let k = 0; k < 4; k++) {
            g.save();
            g.rotate((k * Math.PI) / 2);
            g.beginPath();
            g.ellipse(104, 0, 34, 19, 0, 0, 7);
            g.fill();
            g.restore();
          }
          g.fillStyle = '#e4e1d8';
          g.beginPath();
          g.arc(0, 0, 17, 0, 7);
          g.fill();
          g.fillStyle = '#2f3843';
          g.beginPath();
          g.arc(0, 0, 9, 0, 7);
          g.fill();
          for (const [a, b] of [
            [-128, -128],
            [128, -128],
            [-128, 128],
            [128, 128],
          ]) {
            g.beginPath();
            g.arc(a, b, 26, 0, 7);
            g.fill();
          }
          g.strokeStyle = 'rgba(60,60,60,.4)';
          g.lineWidth = 2;
          g.strokeRect(-128, -128, 256, 256);
          g.restore();
        }
    },
    { repeat: true },
  );
export const greenTile = () =>
  draw(
    256,
    256,
    (g) => {
      const r = rng(4);
      g.fillStyle = '#0d1f20';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const v = r() * 14,
            d = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64);
          d.addColorStop(0, `rgb(${40 + v},${86 + v},${84 + v})`);
          d.addColorStop(1, `rgb(${16 + v},${50 + v},${52 + v})`);
          g.fillStyle = d;
          g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
        }
    },
    { repeat: true },
  );
export const menu = (seed) =>
  draw(256, 460, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = seed % 2 ? '#3d87d6' : '#4b95dd';
    g.fillRect(0, 0, w, h);
    text(g, ['HEISSER KAFFEE', 'KALTER KAFFEE', 'SCHÜTZ KLASSIKER'][seed % 3], w / 2, 34, 30, '#fff', COND, { max: 230 });
    const names = [
      'Espresso',
      'Americano',
      'Cappuccino',
      'Latte',
      'Flat White',
      'Mocha',
      'Türk Kahvesi',
      'Filtre Kahve',
      'Cold Brew',
      'Chai Tea Latte',
      'Sıcak Çikolata',
      'Çay',
    ];
    for (let i = 0; i < 11; i++) {
      const y = 74 + i * 34;
      text(g, names[(i + seed * 3) % 12], 18, y, 21, '#fff', COND, { align: 'left' });
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(150, y + 6, 40, 1);
      g.fillStyle = '#fff';
      for (let k = 0; k < 2; k++) g.fillRect(198 + k * 24, y - 5, 12 + r() * 5, 9);
    }
  }); // prices are left as blank ticks: the photos are not legible enough
export const phoneAd = () =>
  draw(256, 460, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#d98a55');
    d.addColorStop(1, '#c97040');
    g.fillStyle = d;
    g.fillRect(0, 0, w, h);
    text(g, '%20', 84, 210, 74, '#d8322a', COND);
    text(g, 'CASHBACK', 84, 262, 34, '#d8322a', COND);
    g.save();
    g.translate(186, 260);
    g.rotate(0.1);
    g.fillStyle = '#5b9be0';
    g.beginPath();
    g.roundRect(-44, -100, 88, 230, 16);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(-34, -84, 68, 150, 6);
    g.fill();
    archer(g, -26, -70, 0.52, '#4a2a22');
    g.restore();
    g.fillStyle = '#fff';
    g.fillRect(24, 40, 150, 8);
    g.fillRect(24, 58, 110, 8);
  });
export const autumn = () =>
  draw(1536, 512, (g, w, h) => {
    // window film: cups on the left, greeting in the middle, leaves on the right
    g.clearRect(0, 0, w, h);
    const leaf = (x, y, r, a, c) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, -r);
      g.quadraticCurveTo(r * 0.8, 0, 0, r);
      g.quadraticCurveTo(-r * 0.8, 0, 0, -r);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, -r);
      g.lineTo(0, r);
      g.stroke();
      g.restore();
    };
    const cup = (x, y, s, liquid, name) => {
      g.fillStyle = '#efe9df';
      g.beginPath();
      g.roundRect(x - 58 * s, y - 60 * s, 116 * s, 150 * s, 20 * s);
      g.fill();
      g.strokeStyle = '#efe9df';
      g.lineWidth = 16 * s;
      g.beginPath();
      g.arc(x + 66 * s, y + 10 * s, 30 * s, -1.3, 1.3);
      g.stroke();
      const d = g.createLinearGradient(0, y - 40 * s, 0, y + 80 * s);
      d.addColorStop(0, '#f3e3cb');
      d.addColorStop(0.45, liquid);
      d.addColorStop(1, '#f0dfc6');
      g.fillStyle = d;
      g.beginPath();
      g.roundRect(x - 48 * s, y - 38 * s, 96 * s, 116 * s, 14 * s);
      g.fill();
      g.fillStyle = '#fffaf0';
      g.beginPath();
      g.ellipse(x, y - 58 * s, 54 * s, 17 * s, 0, 0, 7);
      g.fill();
      g.fillStyle = '#9a5a2a';
      for (let i = 0; i < 9; i++) g.fillRect(x - 36 * s + ((i * 29) % 70) * s, y - 64 * s + ((i * 7) % 12) * s, 4, 3);
      text(g, name, x, y + 128 * s, 30, '#fff', COND, { weight: 700 });
    };
    cup(120, 250, 1, '#b7733c', 'Salep');
    cup(340, 200, 1.15, '#d98f3e', 'Pumpkin Spice Latte');
    cup(560, 260, 1, '#c79a6a', 'Chai Tea Latte');
    leaf(690, 90, 46, 0.9, '#3f86d8');
    leaf(640, 66, 34, 2.1, '#3f86d8');
    leaf(880, 50, 50, 1.4, '#e8962e');
    leaf(960, 62, 44, 0.3, '#f0b13c');
    leaf(1010, 40, 36, 2.4, '#e8962e');
    text(g, 'Herzlich Willkommen', 900, 180, 74, '#fff', '"Snell Roundhand","Savoye LET",cursive', { weight: 700, max: 440 });
    text(g, 'HERBST', 900, 278, 116, '#fff', COND, { spacing: '5px' });
    for (let i = 0; i < 6; i++) leaf(1230, 330, 128, -1.5 + i * 0.62, ['#e4552e', '#f2844a', '#d9442a'][i % 3]);
    g.fillStyle = '#f6c04a';
    g.beginPath();
    g.arc(1230, 350, 32, 0, 7);
    g.fill();
    leaf(1400, 150, 110, 0.5, '#6fa04a');
    leaf(1446, 330, 120, -0.6, '#4d8a43');
    leaf(1330, 90, 60, 1.9, '#e8962e');
    for (let i = 0; i < 14; i++)
      leaf(700 + ((i * 97) % 520), 370 + ((i * 53) % 110), 15, i, ['#f0b13c', '#e8962e', '#e4552e'][i % 3]);
  });
export const kebabBoard = () =>
  draw(256, 460, (g, w, h) => {
    g.fillStyle = '#eda323';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a2a22';
    g.fillRect(96, 16, 64, 78);
    archer(g, 102, 22, 0.52, '#fff');
    text(g, 'TOAST & KAFFEE', w / 2, 136, 40, '#4a2a22', COND, { max: 220 });
    g.fillStyle = '#fff6e4';
    g.beginPath();
    g.ellipse(128, 250, 96, 52, 0, 0, 7);
    g.fill();
    g.fillStyle = '#b26a2c';
    g.beginPath();
    g.ellipse(112, 240, 60, 30, -0.1, 0, 7);
    g.fill();
    g.fillStyle = '#efe9df';
    g.fillRect(166, 206, 46, 56);
    g.fillStyle = '#d2572b';
    g.fillRect(0, 352, w, 108);
    text(g, 'HOMEMADE', w / 2, 406, 54, '#fff', COND);
  });
/** Black and white view of a city: towers, roofs, a river or a street. */
export const city = (seed) =>
  draw(220, 300, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#f1efe8';
    g.fillRect(0, 0, w, h);
    const d = g.createLinearGradient(0, 20, 0, 200);
    d.addColorStop(0, '#8d8f90');
    d.addColorStop(1, '#d4d3ce');
    g.fillStyle = d;
    g.fillRect(18, 20, w - 36, h - 40);
    g.save();
    g.beginPath();
    g.rect(18, 20, w - 36, h - 40);
    g.clip();
    for (let j = 0; j < 3; j++)
      for (let x = 10; x < w; ) {
        const q = 16 + r() * 30,
          t = 60 + j * 45 + r() * 60,
          v = 130 - j * 42 + r() * 18;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, t, q, h);
        if (r() < 0.35) {
          g.beginPath();
          g.moveTo(x, t);
          g.lineTo(x + q / 2, t - 20 - r() * 40);
          g.lineTo(x + q, t);
          g.fill();
        }
        g.fillStyle = `rgba(235,235,230,${0.2 + j * 0.12})`;
        for (let y = t + 8; y < h - 60; y += 13)
          for (let u = x + 4; u < x + q - 4; u += 8) if (r() < 0.6) g.fillRect(u, y, 3.5, 6);
        x += q + r() * 5;
      }
    g.fillStyle = '#3a3b3c';
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(w / 2 - 12, 212);
    g.lineTo(w / 2 + 12, 212);
    g.lineTo(w, h);
    g.fill();
    g.restore();
  });
export const townPainting = () =>
  draw(768, 512, (g, w, h) => {
    const r = rng(9),
      d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, '#5c86b8');
    d.addColorStop(0.5, '#d9c08c');
    d.addColorStop(1, '#4b5a5e');
    g.fillStyle = d;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = i * 58 - 20,
        H = 110 + r() * 130,
        y = 330 - H;
      g.fillStyle = ['#8a5a3a', '#b98a52', '#6d4a3c', '#c9a669', '#7d6a58'][i % 5];
      g.fillRect(x, y, 56, H);
      g.fillStyle = '#6b2f26';
      g.beginPath();
      g.moveTo(x - 4, y);
      g.lineTo(x + 28, y - 40);
      g.lineTo(x + 60, y);
      g.fill();
      g.fillStyle = 'rgba(255,226,140,.8)';
      for (let k = 0; k < 6; k++) g.fillRect(x + 8 + (k % 3) * 16, y + 16 + Math.floor(k / 3) * 38, 9, 18);
    }
    g.fillStyle = '#4a3a34';
    g.fillRect(470, 40, 46, 290);
    g.beginPath();
    g.moveTo(462, 42);
    g.lineTo(493, -40);
    g.lineTo(524, 42);
    g.fill();
    g.fillStyle = 'rgba(60,84,100,.85)';
    g.fillRect(0, 330, w, 182);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(240,205,130,${r() * 0.4})`;
      g.fillRect(r() * w, 340 + r() * 160, 20 + r() * 60, 3);
    }
  });
export const print = (seed) =>
  draw(192, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#f3efe4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = `hsl(${r() * 360},45%,${45 + r() * 25}%)`;
    g.fillRect(22, 22, w - 44, h - 44);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `hsl(${r() * 360},55%,${35 + r() * 40}%)`;
      g.beginPath();
      g.ellipse(50 + r() * 92, 60 + r() * 140, 12 + r() * 36, 10 + r() * 34, r() * 3, 0, 7);
      g.fill();
    }
  });
/** Wooden wall map: a stylised Türkiye cut into regions. */
export const woodMap = () =>
  draw(512, 256, (g, w, h) => {
    const o = [
      [14, 92],
      [60, 60],
      [118, 70],
      [190, 52],
      [250, 66],
      [330, 60],
      [410, 74],
      [468, 70],
      [498, 116],
      [486, 168],
      [420, 176],
      [360, 186],
      [330, 214],
      [300, 190],
      [230, 206],
      [180, 200],
      [120, 214],
      [70, 190],
      [40, 150],
      [16, 130],
    ];
    g.beginPath();
    o.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.save();
    g.clip();
    const r = rng(6);
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 4; j++) {
        g.fillStyle = ['#8a5a34', '#b98350', '#d0a26c', '#6f4526', '#c08f5c'][Math.floor(r() * 5)];
        g.beginPath();
        g.moveTo(i * 48 - 10 + r() * 16, j * 60 + 10);
        g.lineTo(i * 48 + 46, j * 60 + r() * 20);
        g.lineTo(i * 48 + 50, j * 60 + 72);
        g.lineTo(i * 48 - 12, j * 60 + 64 + r() * 14);
        g.fill();
      }
    g.restore();
    g.strokeStyle = '#4b2e18';
    g.lineWidth = 3;
    g.stroke();
  });

// ---- The terrace ----
/** Right-hand wall of the terrace: red autumn trees, pale evening sky, a domed church, a red train beside a yellow platform. */
export const berlin = () =>
  draw(1536, 704, (g, w, h) => {
    const r = rng(21),
      d = g.createLinearGradient(0, 0, w * 0.3, h);
    d.addColorStop(0, '#b9aebf');
    d.addColorStop(0.5, '#e6cf9c');
    d.addColorStop(1, '#efc168');
    g.fillStyle = d;
    g.fillRect(0, 0, w, h);
    const blob = (x, y, rx, ry, c, n = 16, rough = 0.22) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.283,
          q = 1 + (r() - 0.5) * rough * 2;
        g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q);
      }
      g.fill();
    };
    for (let i = 0; i < 16; i++)
      blob(520 + r() * 1000, 40 + r() * 330, 60 + r() * 150, 8 + r() * 26, ['#f3dfb4', '#cdb9c9', '#f0cf85'][i % 3]);
    for (let i = 0; i < 9; i++)
      blob(700 + r() * 800, 20 + r() * 150, 24 + r() * 70, 12 + r() * 30, i % 3 ? '#3f8fc4' : '#7ab4d6', 12, 0.5);
    // church: a large dome between two small ones, turquoise copper
    const dome = (x, y, R, c = '#4fa9a0') => {
      g.fillStyle = '#8d8272';
      g.fillRect(x - R * 0.95, y, R * 1.9, R * 1.2);
      g.fillStyle = '#5f574b';
      for (let i = 0; i < 6; i++) g.fillRect(x - R * 0.82 + i * R * 0.3, y + R * 0.2, R * 0.13, R * 0.75);
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, R, R * 1.08, 0, Math.PI, 0);
      g.fill();
      g.strokeStyle = 'rgba(20,70,70,.55)';
      g.lineWidth = 3;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.ellipse(x, y, Math.abs(R * (1 - i / 3)), R * 1.08, 0, i < 3 ? Math.PI : 1.5 * Math.PI, i < 3 ? 1.5 * Math.PI : 0);
        g.stroke();
      }
      g.fillStyle = c;
      g.fillRect(x - R * 0.1, y - R * 1.36, R * 0.2, R * 0.32);
      g.fillStyle = '#c9a24b';
      g.fillRect(x - 2, y - R * 1.62, 4, R * 0.28);
    };
    dome(905, 330, 42);
    dome(1215, 330, 46);
    dome(1060, 262, 92);
    g.fillStyle = '#a79a84';
    g.fillRect(850, 372, 430, 110);
    g.fillStyle = '#6f6555';
    for (let i = 0; i < 15; i++) {
      g.beginPath();
      g.roundRect(866 + i * 28, 394, 14, 62, 7);
      g.fill();
    }
    // platform and train running towards the church
    g.fillStyle = '#d9b64a';
    g.beginPath();
    for (const [i, [x, y]] of [
      [820, 480],
      [900, 480],
      [1260, 704],
      [560, 704],
    ].entries())
      g[i ? 'lineTo' : 'moveTo'](x, y);
    g.fill();
    g.fillStyle = '#4c5660';
    g.fillRect(900, 482, 636, 222);
    g.fillStyle = '#d9b64a';
    g.beginPath();
    g.moveTo(820, 480);
    g.lineTo(905, 480);
    g.lineTo(1230, 704);
    g.lineTo(560, 704);
    g.fill();
    g.strokeStyle = 'rgba(60,40,20,.5)';
    g.lineWidth = 3;
    for (const x of [660, 800, 960, 1100]) {
      g.beginPath();
      g.moveTo(862, 480);
      g.lineTo(x, 704);
      g.stroke();
    }
    g.fillStyle = '#b5261f';
    g.beginPath();
    g.moveTo(915, 470);
    g.lineTo(1536, 352);
    g.lineTo(1536, 690);
    g.lineTo(915, 496);
    g.fill();
    g.fillStyle = '#20262d';
    g.beginPath();
    g.moveTo(925, 474);
    g.lineTo(1536, 400);
    g.lineTo(1536, 520);
    g.lineTo(925, 484);
    g.fill();
    g.strokeStyle = '#d8cfc0';
    g.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const x = 960 + i * i * 9 + i * 10;
      g.beginPath();
      g.moveTo(x, 474 - (x - 925) * 0.12);
      g.lineTo(x, 486 + (x - 925) * 0.3);
      g.stroke();
    }
    // wet ground with reflections under the trees
    g.fillStyle = '#5d4a44';
    g.fillRect(0, 500, 640, 204);
    for (let i = 0; i < 46; i++)
      blob(r() * 700, 520 + r() * 180, 20 + r() * 60, 4 + r() * 10, ['#9c2a1c', '#2c2622', '#c65a2a', '#6f8ca0'][i % 4]);
    // trees
    const reds = ['#c8371f', '#e25a2c', '#ef7b3c', '#a92a1b', '#f08f4a'];
    for (let i = 0; i < 95; i++) {
      const a = r() * 6.283,
        q = Math.sqrt(r());
      blob(255 + Math.cos(a) * q * 300, 235 + Math.sin(a) * q * 215, 30 + r() * 62, 24 + r() * 44, reds[i % 5], 11, 0.4);
    }
    for (let i = 0; i < 40; i++)
      blob(560 + (r() - 0.5) * 300, 400 + (r() - 0.5) * 150, 18 + r() * 38, 14 + r() * 28, reds[i % 5], 10, 0.4);
    for (let i = 0; i < 22; i++) blob(r() * 560, 330 + r() * 130, 24 + r() * 60, 8 + r() * 18, '#33211d', 12, 0.5);
    const branch = (x, y, a, l, t) => {
      if (l < 16) return;
      const u = x + Math.cos(a) * l,
        v = y + Math.sin(a) * l;
      g.strokeStyle = '#2a1a17';
      g.lineWidth = t;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.stroke();
      branch(u, v, a - 0.35 - r() * 0.4, l * 0.68, t * 0.62);
      branch(u, v, a + 0.3 + r() * 0.4, l * 0.7, t * 0.62);
    };
    branch(330, 560, -1.62, 120, 30);
    branch(600, 540, -1.5, 62, 14);
    // passers-by
    for (const [x, y, s] of [
      [700, 560, 1],
      [742, 540, 0.8],
      [470, 590, 1.2],
      [812, 512, 0.55],
    ]) {
      g.fillStyle = '#241c1c';
      g.beginPath();
      g.arc(x, y - 52 * s, 9 * s, 0, 7);
      g.fill();
      g.beginPath();
      g.roundRect(x - 13 * s, y - 42 * s, 26 * s, 44 * s, 9 * s);
      g.fill();
      g.fillRect(x - 9 * s, y, 7 * s, 30 * s);
      g.fillRect(x + 2 * s, y, 7 * s, 30 * s);
    }
  });
/** Small framed black and white pictures, four across. Invented subjects. */
export const pillarPosters = () =>
  draw(512, 784, (g, w, h) => {
    const r = rng(31);
    g.fillStyle = '#b98f5c';
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 4; i++) {
        const x = 12 + i * 125,
          y = 12 + j * 154;
        if (j === 0 && i < 2) continue;
        g.fillStyle = '#17181a';
        g.fillRect(x, y, 112, 142);
        const v = 120 + r() * 110,
          d = g.createLinearGradient(0, y, 0, y + 130);
        d.addColorStop(0, `rgb(${v},${v},${v * 0.97})`);
        d.addColorStop(1, `rgb(${v * 0.45},${v * 0.45},${v * 0.44})`);
        g.fillStyle = d;
        g.fillRect(x + 7, y + 7, 98, 128);
        g.fillStyle = `rgba(20,20,20,${0.55 + r() * 0.3})`;
        g.beginPath();
        g.ellipse(x + 56, y + 52, 17, 21, 0, 0, 7);
        g.fill();
        g.beginPath();
        g.ellipse(x + 56, y + 122, 38, 44, 0, Math.PI, 0);
        g.fill();
        g.fillStyle = 'rgba(245,243,236,.8)';
        g.fillRect(x + 18, y + 116, 76, 6);
      }
  });
/** Embossed tin signs and a tram picture beside the window. */
export const tinSigns = () =>
  draw(256, 784, (g, w, h) => {
    g.fillStyle = '#b98f5c';
    g.fillRect(0, 0, w, h);
    const sign = (y, s, bg, fg, font = SANS) => {
      g.fillStyle = '#1b1c1e';
      g.fillRect(14, y, 228, 168);
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(22, y + 8, 212, 152, 14);
      g.fill();
      g.strokeStyle = fg;
      g.lineWidth = 4;
      g.strokeRect(34, y + 20, 188, 128);
      text(g, s, 128, y + 86, 62, fg, font, { weight: 800, max: 170 });
    };
    sign(16, 'BERLIN', '#2b4a86', '#e9e4d6');
    sign(208, 'Audi', '#8f1f22', '#f1ead8');
    sign(400, 'FIAT', '#35506b', '#dfe5ea');
    g.fillStyle = '#f2efe6';
    g.fillRect(14, 592, 228, 168);
    g.fillStyle = '#9fb3bd';
    g.fillRect(26, 604, 204, 96);
    g.fillStyle = '#b5261f';
    g.beginPath();
    g.roundRect(52, 628, 156, 74, 8);
    g.fill();
    g.fillStyle = '#f0e6d2';
    for (let i = 0; i < 5; i++) g.fillRect(62 + i * 29, 638, 22, 24);
  });
/** The four plaques under the lamp: grey, green, Fairtrade, round seal. Small print is not legible in the photos. */
export const plaques = () =>
  draw(256, 544, (g) => {
    const p = (y, bg) => {
      g.fillStyle = bg;
      g.fillRect(6, y, 244, 124);
    };
    p(4, '#e6e6e2');
    text(g, 'leewood', 128, 56, 50, '#8f9294', SANS, { weight: 500, max: 200 });
    g.fillStyle = '#b4b6b6';
    g.fillRect(70, 92, 116, 6);
    p(140, '#7ea63a');
    g.strokeStyle = 'rgba(240,248,220,.8)';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(44, 236);
    g.bezierCurveTo(90, 150, 130, 260, 212, 168);
    g.stroke();
    p(276, '#101214');
    g.fillStyle = '#3fa0d0';
    g.beginPath();
    g.ellipse(128, 326, 32, 38, 0, 0, 7);
    g.fill();
    g.fillStyle = '#a6c83a';
    g.beginPath();
    g.ellipse(140, 338, 18, 24, 0.5, 0, 7);
    g.fill();
    text(g, 'FAIRTRADE', 128, 384, 24, '#fff', SANS);
    p(412, '#ecebe6');
    g.fillStyle = '#23467c';
    g.beginPath();
    g.arc(128, 474, 48, 0, 7);
    g.fill();
    g.fillStyle = '#ecebe6';
    g.beginPath();
    g.arc(128, 474, 32, 0, 7);
    g.fill();
    g.fillStyle = '#23467c';
    g.beginPath();
    g.ellipse(128, 474, 22, 12, 0, 0, 7);
    g.fill();
  });
export const terrazzo = () =>
  draw(512, 512, (g, w, h) => {
    const r = rng(41);
    g.fillStyle = '#e9e6dd';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(120,112,98,${r() * 0.3})`;
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
    for (let i = 0; i < 120; i++) {
      const x = r() * w,
        y = r() * h,
        q = 7 + r() * 21,
        a0 = r() * 6;
      g.fillStyle = ['#55585a', '#8e8c86', '#c2a06a', '#2f3234', '#b9b2a2', '#a98a5e'][i % 6];
      g.beginPath();
      for (let j = 0; j < 7; j++) {
        const a = a0 + (j / 7) * 6.283,
          d = q * (0.65 + r() * 0.45);
        g.lineTo(x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d * 0.8);
      }
      g.fill();
    }
  });
/** Green window lettering beside the door. */
export const betterCoffee = () =>
  draw(384, 640, (g, w) => {
    g.rotate(-0.06);
    text(g, 'better', w / 2 + 10, 300, 128, '#4d9a4a', '"Snell Roundhand","Savoye LET",cursive', { max: 340 });
    text(g, 'DAYS WITH', w / 2 + 20, 400, 44, '#4d9a4a', COND, { spacing: '4px' });
    text(g, 'COFFEE', w / 2 + 24, 480, 92, '#4d9a4a', COND, { spacing: '4px' });
    g.strokeStyle = '#4d9a4a';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(170, 546, 70, 50, 10);
    g.stroke();
  });
/** White neon script on the blue wall by the sofa. */
export const genuss = () =>
  draw(1024, 200, (g, w, h) => {
    g.shadowColor = '#cfe2ff';
    g.shadowBlur = 5;
    for (let i = 0; i < 1; i++)
      text(g, 'Perfekter Kaffeegenuss', w / 2, h / 2, 118, '#fff', '"Savoye LET","Snell Roundhand",cursive', {
        weight: 700,
        max: 960,
      });
  });
