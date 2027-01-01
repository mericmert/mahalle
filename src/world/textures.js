import * as THREE from 'three';
import { fit, once } from '../core/device.js';
import { rng } from '../core/mathx.js';

// Every texture is drawn in code: no downloaded or third-party art.
const mk = (w, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
function tex(canvas, srgb = true) {
  const t = once(new THREE.CanvasTexture(fit(canvas)));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, rand, n, a, light = 255, size = 2) {
  for (let i = 0; i < n; i++) {
    const v = rand() < 0.5 ? 0 : light;
    g.fillStyle = `rgba(${v},${v},${v},${rand() * a})`;
    g.fillRect(rand() * w, rand() * h, 1 + rand() * size, 1 + rand() * size);
  }
}

export function asphalt() {
  const [c, g] = mk(512),
    r = rng(1);
  g.fillStyle = '#6d6e72';
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, r, 16000, 0.16);
  g.strokeStyle = 'rgba(30,30,34,.22)';
  for (let i = 0; i < 5; i++) {
    let x = r() * 512,
      y = r() * 512;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) g.lineTo((x += (r() - 0.5) * 60), (y += r() * 34));
    g.stroke();
  }
  return tex(c);
}
export function paving(size, tone, gap) {
  const [c, g] = mk(512),
    r = rng(size);
  g.fillStyle = gap;
  g.fillRect(0, 0, 512, 512);
  const s = 512 / size;
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      const v = tone + (r() - 0.5) * 20;
      g.fillStyle = `rgb(${v},${v - 2},${v - 7})`;
      const off = j % 2 ? s / 2 : 0;
      for (const x of [i * s + off, i * s + off - 512]) g.fillRect(x + 1, j * s + 1, s - 2, s - 2);
    }
  speckle(g, 512, 512, r, 5000, 0.07);
  return tex(c);
}
export function ground(base) {
  const [c, g] = mk(512),
    r = rng(7);
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const x = r() * 512,
      y = r() * 512,
      q = 20 + r() * 70,
      d = g.createRadialGradient(x, y, 0, x, y, q),
      k = r() < 0.5 ? '0,0,0' : '255,250,220';
    d.addColorStop(0, `rgba(${k},.07)`);
    d.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = d;
    g.fillRect(0, 0, 512, 512);
  }
  speckle(g, 512, 512, r, 9000, 0.1);
  return tex(c);
}

/** Normal map from a height canvas (white = towards the street). */
function relief(c, strength = 2.2) {
  const w = c.width,
    h = c.height,
    [b, g] = mk(w, h);
  g.filter = 'blur(1.2px)';
  g.drawImage(c, 0, 0);
  const s = g.getImageData(0, 0, w, h),
    d = s.data,
    H = new Float32Array(w * h);
  for (let i = 0; i < H.length; i++) H[i] = d[i * 4] / 255;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        dx = (H[y * w + ((x + 1) % w)] - H[y * w + ((x + w - 1) % w)]) * strength * 3,
        dy = (H[((y + 1) % h) * w + x] - H[((y + h - 1) % h) * w + x]) * strength * 3,
        l = 1 / Math.hypot(dx, dy, 1);
      d[i * 4] = (-dx * l * 0.5 + 0.5) * 255;
      d[i * 4 + 1] = (dy * l * 0.5 + 0.5) * 255;
      d[i * 4 + 2] = (l * 0.5 + 0.5) * 255;
      d[i * 4 + 3] = 255;
    }
  g.filter = 'none';
  g.putImageData(s, 0, 0);
  return tex(b, false);
}
/** Shade a window gets from its own reveal: dark under the lintel and on one side. */
const reveal = (g, x, y, w, h, q = 15) => {
  let d = g.createLinearGradient(0, y, 0, y + q);
  d.addColorStop(0, 'rgba(6,8,10,.72)');
  d.addColorStop(1, 'rgba(6,8,10,0)');
  g.fillStyle = d;
  g.fillRect(x, y, w, q);
  d = g.createLinearGradient(x, 0, x + q * 0.7, 0);
  d.addColorStop(0, 'rgba(6,8,10,.5)');
  d.addColorStop(1, 'rgba(6,8,10,0)');
  g.fillStyle = d;
  g.fillRect(x, y, q * 0.7, h);
};

/**
 * Facade tile of 4 bays x 4 floors: colour, roughness/metalness and night lights.
 * Window glass is glossy and metallic so it picks up the sky.
 */
export function facade(kind, seed = 1) {
  const N = 1024,
    C = N / 4,
    r = rng(seed);
  const [a, g] = mk(N),
    [b, o] = mk(N),
    [e, l] = mk(N),
    [kc, k2] = mk(N);
  k2.fillStyle = '#808080';
  k2.fillRect(0, 0, N, N);
  g.fillStyle = kind === 'mall' ? '#e6e4df' : '#f1efea';
  g.fillRect(0, 0, N, N);
  speckle(g, N, N, r, 9000, 0.05);
  o.fillStyle = 'rgb(0,220,0)';
  o.fillRect(0, 0, N, N);
  l.fillStyle = '#000';
  l.fillRect(0, 0, N, N);
  const pane = (x, y, w, h, lit = 0.35) => {
    const d = g.createLinearGradient(0, y, 0, y + h),
      t = r() * 22 + (kind === 'hotel' ? 44 : 0);
    d.addColorStop(0, `rgb(${96 + t},${124 + t},${146 + t})`);
    d.addColorStop(1, `rgb(${50 + t},${66 + t},${82 + t})`);
    g.fillStyle = d;
    g.fillRect(x, y, w, h);
    o.fillStyle = 'rgb(0,16,0)';
    o.fillRect(x, y, w, h);
    k2.fillStyle = '#2a2a2a';
    k2.fillRect(x, y, w, h);
    if (kind !== 'mall' && r() < 0.5) {
      g.fillStyle = `rgba(238,230,214,${0.35 + r() * 0.35})`;
      const cw = w * (0.18 + r() * 0.25);
      g.fillRect(x, y, cw, h);
      if (r() < 0.6) g.fillRect(x + w - cw, y, cw, h);
    }
    reveal(g, x, y, w, h);
    if (r() < lit) {
      const q = r();
      l.fillStyle =
        q < 0.7 ? `rgba(255,${(186 + r() * 34) | 0},112,${0.55 + r() * 0.45})` : `rgba(205,226,255,${0.4 + r() * 0.4})`;
      l.fillRect(x, y, w, h);
    }
  };
  const frame = (x, y, w, h, col, t) => {
    g.fillStyle = col;
    g.fillRect(x - t, y - t, w + 2 * t, h + 2 * t);
    k2.fillStyle = '#b8b8b8';
    k2.fillRect(x - t, y - t, w + 2 * t, h + 2 * t);
  };
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = i * C,
        y = j * C;
      if (kind === 'apartment') {
        if (i % 2 === 0) {
          frame(x + 50, y + 62, 156, 116, '#fff', 8);
          pane(x + 50, y + 62, 74, 116);
          pane(x + 132, y + 62, 74, 116);
        } else {
          frame(x + 58, y + 50, 140, 182, '#fbfaf7', 8);
          pane(x + 58, y + 50, 66, 182);
          pane(x + 132, y + 50, 66, 182);
        }
        g.fillStyle = '#d8d3c8';
        g.fillRect(x + 42, y + 184, 172, 8);
        g.fillStyle = 'rgba(40,34,28,.4)';
        g.fillRect(x + 42, y + 192, 172, 5);
        k2.fillStyle = '#eeeeee';
        k2.fillRect(x + 42, y + 184, 172, 8);
        g.fillStyle = 'rgba(0,0,0,.07)';
        g.fillRect(x, y + C - 5, C, 5);
        if (r() < 0.3) {
          g.fillStyle = '#dcdad4';
          g.fillRect(x + 214, y + 176, 36, 28);
          g.fillStyle = '#8d8f90';
          g.beginPath();
          g.arc(x + 232, y + 190, 10, 0, 7);
          g.fill();
        }
      } else if (kind === 'hotel') {
        g.fillStyle = '#d9cbb3';
        g.fillRect(x, y, C, C);
        pane(x + 14, y + 36, C - 28, C - 42, 0.42);
        g.fillStyle = '#e9e7e2';
        g.fillRect(x, y, C, 30);
        k2.fillStyle = '#dddddd';
        k2.fillRect(x, y, C, 30);
        g.fillStyle = '#60656b';
        g.fillRect(x + C / 2 - 2, y + 30, 4, C - 30);
      } else if (kind === 'mall') {
        g.strokeStyle = 'rgba(60,60,60,.25)';
        g.lineWidth = 3;
        g.strokeRect(x, y, C, C);
        g.strokeRect(x, y + C / 2, C, C / 2);
        if (j === 2) {
          pane(x, y + 30, C, C - 60, 0.95);
          g.fillStyle = '#4a4e53';
          for (let k = 0; k < 4; k++) g.fillRect(x + (k * C) / 4, y + 30, 4, C - 60);
        }
      } else if (kind === 'concrete') {
        g.fillStyle = '#9c9992';
        g.fillRect(x, y, C, C);
        g.fillStyle = '#26282a';
        g.fillRect(x + 22, y + 34, C - 44, C - 60);
        reveal(g, x + 22, y + 34, C - 44, C - 60, 46);
        k2.fillStyle = '#101010';
        k2.fillRect(x + 22, y + 34, C - 44, C - 60);
        g.fillStyle = '#b4b0a6';
        g.fillRect(x, y, C, 28);
      } else {
        // industrial
        for (let k = 0; k < 16; k++) {
          g.fillStyle = k % 2 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.06)';
          g.fillRect(x + (k * C) / 16, y, C / 16, C);
          k2.fillStyle = k % 2 ? '#5a5a5a' : '#a8a8a8';
          k2.fillRect(x + (k * C) / 16, y, C / 16, C);
        }
        if (j === 0) pane(x + 10, y + 70, C - 20, 90, 0.2);
      }
    }
  const roughnessMap = tex(b, false);
  return { map: tex(a), roughnessMap, metalnessMap: roughnessMap, emissiveMap: tex(e), normalMap: relief(kc) };
}

/** Street-level shops. The words are generic trades (grocer, barber, bakery…), not real businesses. */
export function shopfronts() {
  const W = 4096,
    H = 1024,
    [a, g] = mk(W, H),
    [b, o] = mk(W / 4, H / 4),
    [e, l] = mk(W / 4, H / 4),
    [kc, k2] = mk(W / 2, H / 2),
    r = rng(5);
  o.scale(0.25, 0.25);
  l.scale(0.25, 0.25);
  k2.scale(0.5, 0.5);
  const names = [
    ['MANAV', '#1f5a36'],
    ['BERBER', '#232629'],
    ['FIRIN', '#8a5a22'],
    ['KIRTASİYE', '#1f4266'],
    ['ÇAY EVİ', '#5e211d'],
    ['TERZİ', '#39343f'],
    ['KASAP', '#7a1e25'],
    ['ÇİÇEKÇİ', '#2d5444'],
  ];
  g.fillStyle = '#c9c3b8';
  g.fillRect(0, 0, W, H);
  speckle(g, W, H, r, 22000, 0.07);
  o.fillStyle = 'rgb(0,215,0)';
  o.fillRect(0, 0, W, H);
  l.fillStyle = '#000';
  l.fillRect(0, 0, W, H);
  k2.fillStyle = '#808080';
  k2.fillRect(0, 0, W, H);
  names.forEach(([n, col], i) => {
    const x = i * 512,
      X = x + 30,
      w = 452,
      y = 250,
      h = 690;
    // Interior: back wall, lights, shelves of goods, counter
    let d = g.createLinearGradient(0, y, 0, y + h);
    d.addColorStop(0, '#4a443c');
    d.addColorStop(0.45, '#6b6153');
    d.addColorStop(1, '#2a2622');
    g.fillStyle = d;
    g.fillRect(X, y, w, h);
    g.fillStyle = '#26221e';
    g.beginPath();
    g.moveTo(X, y + h);
    g.lineTo(X + 70, y + h - 150);
    g.lineTo(X + w - 70, y + h - 150);
    g.lineTo(X + w, y + h);
    g.fill();
    for (let k = 0; k < 4; k++) {
      const q = g.createRadialGradient(X + 60 + k * 110, y + 46, 2, X + 60 + k * 110, y + 46, 90);
      q.addColorStop(0, 'rgba(255,240,205,.95)');
      q.addColorStop(0.12, 'rgba(255,226,170,.5)');
      q.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = q;
      g.fillRect(X, y, w, 200);
    }
    for (let s = 0; s < 4; s++) {
      const sy = y + 190 + s * 92;
      g.fillStyle = '#3a3026';
      g.fillRect(X + 26, sy, w - 190, 7);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(X + 26, sy + 7, w - 190, 14);
      for (let px = X + 30; px < X + w - 176; ) {
        const pw = 9 + r() * 20,
          ph = 24 + r() * 44,
          hue =
            [
              [95, 30],
              [25, 20],
              [32, 45],
              [210, 25],
              [18, 40],
              [230, 12],
              [4, 45],
              [330, 32],
            ][i][0] +
            (r() - 0.5) * 70;
        d = g.createLinearGradient(px, 0, px + pw, 0);
        const L = 30 + r() * 34,
          S = 16 + r() * 34;
        d.addColorStop(0, `hsl(${hue},${S}%,${L}%)`);
        d.addColorStop(0.4, `hsl(${hue},${S}%,${L + 12}%)`);
        d.addColorStop(1, `hsl(${hue},${S}%,${L * 0.55}%)`);
        g.fillStyle = d;
        g.fillRect(px, sy - ph, pw, ph);
        if (r() < 0.5) {
          g.fillStyle = 'rgba(245,240,228,.6)';
          g.fillRect(px + 1, sy - ph * 0.65, pw - 2, ph * 0.28);
        }
        px += pw + 1 + r() * 4;
      }
    }
    g.fillStyle = '#4b3a2a';
    g.fillRect(X + 40, y + h - 150, 210, 130);
    g.fillStyle = '#8c7a63';
    g.fillRect(X + 34, y + h - 158, 222, 12);
    // Glass: reflections of the street, reveal shade, frames, door with handle
    g.save();
    g.beginPath();
    g.rect(X, y, w, h);
    g.clip();
    g.globalAlpha = 0.13;
    g.fillStyle = '#cfe2f2';
    for (const [p, q] of [
      [40, 90],
      [190, 40],
      [300, 130],
    ]) {
      g.beginPath();
      g.moveTo(X + p, y);
      g.lineTo(X + p + q, y);
      g.lineTo(X + p + q - 190, y + h);
      g.lineTo(X + p - 190, y + h);
      g.fill();
    }
    g.restore();
    reveal(g, X, y, w, h, 60);
    o.fillStyle = 'rgb(0,18,0)';
    o.fillRect(X, y, w, h);
    l.fillStyle = 'rgba(255,214,150,.75)';
    l.fillRect(X, y, w, h);
    k2.fillStyle = '#383838';
    k2.fillRect(X, y, w, h);
    const bar = (bx, by, bw, bh) => {
      g.fillStyle = '#25282b';
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = 'rgba(255,255,255,.16)';
      g.fillRect(bx, by, Math.min(3, bw), bh);
      o.fillStyle = 'rgb(0,110,140)';
      o.fillRect(bx, by, bw, bh);
      l.fillStyle = '#000';
      l.fillRect(bx, by, bw, bh);
      k2.fillStyle = '#c0c0c0';
      k2.fillRect(bx, by, bw, bh);
    };
    for (const bx of [X - 6, X + 292, X + w - 8]) bar(bx, y, 14, h);
    bar(X, y + 104, w, 10);
    bar(X, y + h - 10, w, 14);
    bar(X + 292, y + h - 96, 160, 86);
    g.fillStyle = '#c9ced1';
    g.fillRect(X + 318, y + 330, 7, 150);
    g.fillStyle = '#8f8a80';
    g.fillRect(x, 950, 512, 74);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x, 950, 512, 8);
    // Fascia: box sign with lit letters
    g.fillStyle = col;
    g.fillRect(x + 14, 46, 484, 176);
    d = g.createLinearGradient(0, 46, 0, 222);
    d.addColorStop(0, 'rgba(255,255,255,.16)');
    d.addColorStop(0.5, 'rgba(255,255,255,0)');
    d.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = d;
    g.fillRect(x + 14, 46, 484, 176);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fillRect(x + 14, 222, 484, 26);
    k2.fillStyle = '#e8e8e8';
    k2.fillRect(x + 14, 46, 484, 176);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '600 80px "Avenir Next", Helvetica, sans-serif';
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillText(n, x + 259, 139, 440);
    g.fillStyle = '#fbf6ea';
    g.fillText(n, x + 256, 134, 440);
    l.textAlign = 'center';
    l.textBaseline = 'middle';
    l.font = g.font;
    l.fillStyle = 'rgba(255,240,214,1)';
    l.fillText(n, x + 256, 134, 440);
    o.fillStyle = 'rgb(0,90,0)';
    o.fillRect(x + 14, 46, 484, 176);
  });
  const rm = tex(b, false);
  return { map: tex(a), roughnessMap: rm, metalnessMap: rm, emissiveMap: tex(e), normalMap: relief(kc, 1.6) };
}

/** Ground floors without shops: entrance door, barred windows, dado. 4 bays x 1 floor. */
export function groundFloor() {
  const W = 1024,
    H = 256,
    [a, g] = mk(W, H),
    [b, o] = mk(W, H),
    [e, l] = mk(W, H),
    r = rng(21);
  g.fillStyle = '#efece5';
  g.fillRect(0, 0, W, H);
  speckle(g, W, H, r, 3000, 0.05);
  g.fillStyle = 'rgba(90,82,74,.34)';
  g.fillRect(0, 196, W, 60);
  g.fillStyle = 'rgba(0,0,0,.16)';
  g.fillRect(0, 0, W, 9);
  o.fillStyle = 'rgb(0,220,0)';
  o.fillRect(0, 0, W, H);
  l.fillStyle = '#000';
  l.fillRect(0, 0, W, H);
  const glass = (x, y, w, h, on) => {
    const d = g.createLinearGradient(0, y, 0, y + h);
    d.addColorStop(0, '#6f8796');
    d.addColorStop(1, '#3d4f5c');
    g.fillStyle = d;
    g.fillRect(x, y, w, h);
    o.fillStyle = 'rgb(0,18,0)';
    o.fillRect(x, y, w, h);
    reveal(g, x, y, w, h, 14);
    if (on) {
      l.fillStyle = 'rgba(255,205,135,.7)';
      l.fillRect(x, y, w, h);
    }
  };
  for (const i of [0, 1, 3]) {
    const x = i * 256 + 70;
    g.fillStyle = '#fff';
    g.fillRect(x - 7, 63, 130, 112);
    glass(x, 70, 116, 98, i !== 1);
    g.fillStyle = '#4b4f52';
    for (let k = 1; k < 7; k++) g.fillRect(x + k * 16.5, 70, 3, 98);
    g.fillRect(x, 116, 116, 3);
  }
  g.fillStyle = '#6a4a37';
  g.fillRect(570, 58, 124, 198);
  glass(580, 68, 50, 180, true);
  glass(634, 68, 50, 180, true);
  g.fillStyle = '#c8c2b4';
  g.fillRect(552, 38, 160, 14);
  g.fillStyle = '#d5b25c';
  g.fillRect(626, 150, 5, 34);
  g.fillRect(634, 150, 5, 34);
  const rm = tex(b, false);
  return { map: tex(a), roughnessMap: rm, metalnessMap: rm, emissiveMap: tex(e) };
}

export function textSign(text, { bg = '#14305c', fg = '#fff', w = 512, h = 128, font = 64, sub = '', border = null } = {}) {
  const [c, g] = mk(w, h);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${font}px "Avenir Next", Helvetica, sans-serif`;
  g.fillText(text, w / 2, sub ? h * 0.4 : h * 0.53, w - 40);
  if (sub) {
    g.font = `500 ${font * 0.42}px "Avenir Next", Helvetica, sans-serif`;
    g.fillText(sub, w / 2, h * 0.78, w - 40);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
export function glow(solid = false) {
  const [c, g] = mk(128),
    d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (solid) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 128, 128);
  }
  d.addColorStop(0, 'rgba(255,214,150,.9)');
  d.addColorStop(0.4, 'rgba(255,196,120,.32)');
  d.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  return tex(c);
}

/** Windows of the Brandium residence blocks: 4 x 4 cells, each one glazed bay with thin dark frames, curtains and a balcony door. */
export function residenceGlass(seed = 21) {
  const W = 2048,
    H = 1024,
    CX = W / 4,
    CY = H / 4,
    r = rng(seed),
    [a, g] = mk(W, H),
    [b, o] = mk(W / 2, H / 2),
    [e, l] = mk(W / 2, H / 2);
  o.scale(0.5, 0.5);
  l.scale(0.5, 0.5);
  g.fillStyle = '#4b5054';
  g.fillRect(0, 0, W, H);
  o.fillStyle = 'rgb(0,120,0)';
  o.fillRect(0, 0, W, H);
  l.fillStyle = '#000';
  l.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x0 = i * CX,
        y0 = j * CY,
        lit = r() < 0.42,
        warm = r() < 0.75,
        widths = [1.1, 0.8, 1.2, 1.2, 0.8, 1.1],
        sum = widths.reduce((p, q) => p + q),
        drape = r() * 0.6;
      let x = x0 + 6;
      widths.forEach((q, k) => {
        const w = (q / sum) * (CX - 12) - 7,
          y = y0 + 8,
          h = CY - 14,
          t = r() * 16,
          d = g.createLinearGradient(0, y, 0, y + h);
        d.addColorStop(0, `rgb(${70 + t},${88 + t},${102 + t})`);
        d.addColorStop(1, `rgb(${38 + t},${48 + t},${58 + t})`);
        g.fillStyle = d;
        g.fillRect(x, y, w, h);
        o.fillStyle = 'rgb(0,14,0)';
        o.fillRect(x, y, w, h);
        if (r() < drape) {
          g.fillStyle = `rgba(232,230,224,${0.5 + r() * 0.35})`;
          g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(90,90,90,.18)';
          for (let c = 0; c < w; c += 9) g.fillRect(x + c, y, 3, h);
        }
        if (k === 1 || k === 4) {
          g.strokeStyle = '#2f3336';
          g.lineWidth = 7;
          g.strokeRect(x + 5, y + 4, w - 10, h - 8);
        }
        reveal(g, x, y, w, h, 20);
        if (lit && r() < 0.8) {
          l.fillStyle = warm
            ? `rgba(255,${(188 + r() * 30) | 0},118,${0.5 + r() * 0.5})`
            : `rgba(210,228,255,${0.4 + r() * 0.4})`;
          l.fillRect(x, y, w, h);
        }
        x += w + 7;
      });
    }
  const roughnessMap = tex(b, false);
  return { map: tex(a), roughnessMap, emissiveMap: tex(e) };
}
/** Cladding, near white so the block colour can tint it. One tile is 2.4 m x 3.2 m: joints, faint stains, rain marks. */
export function cladding(seed, cast = false) {
  const W = 512,
    H = 512,
    [c, g] = mk(W, H),
    r = rng(seed);
  g.fillStyle = '#ecebe7';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < (cast ? 60 : 24); i++) {
    const x = r() * W,
      y = r() * H,
      q = 24 + r() * 90,
      d = g.createRadialGradient(x, y, 0, x, y, q),
      k = r() < 0.6 ? '60,58,52' : '255,255,252';
    d.addColorStop(0, `rgba(${k},.05)`);
    d.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = d;
    g.fillRect(x - q, y - q, 2 * q, 2 * q);
  }
  for (let i = 0; i < (cast ? 70 : 34); i++) {
    const x = r() * W,
      h = 40 + r() * 260,
      d = g.createLinearGradient(0, 0, 0, h);
    d.addColorStop(0, `rgba(52,48,42,${0.02 + r() * 0.045})`);
    d.addColorStop(1, 'rgba(52,48,42,0)');
    g.fillStyle = d;
    g.fillRect(x, 0, 1 + r() * 5, h);
  }
  g.fillStyle = 'rgba(40,38,34,.5)';
  g.fillRect(0, 0, W, 4);
  if (cast) {
    g.fillStyle = 'rgba(40,38,34,.22)';
    g.fillRect(0, H * 0.5, W, 2);
    g.fillStyle = 'rgba(40,38,34,.3)';
    for (const x of [0.12, 0.38, 0.62, 0.88])
      for (const y of [0.25, 0.75]) {
        g.beginPath();
        g.arc(x * W, y * H, 3, 0, 7);
        g.fill();
      }
  } else
    for (const x of [0, 0.5]) {
      g.fillStyle = 'rgba(40,38,34,.42)';
      g.fillRect(x * W, 0, 3, H);
    }
  speckle(g, W, H, r, cast ? 9000 : 3000, 0.05);
  return tex(c);
}
