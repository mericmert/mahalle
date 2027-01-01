import * as THREE from 'three';
import { box, cyl, ball, bevel as soft } from '../core/geo.js';
import { CLEAR } from './mallPlan.js';

/** A plain capsule: there are thousands. */
const pill = (r, l, n = 8) => new THREE.CapsuleGeometry(r, l, 2, n);
const { PI } = Math,
  STEEL = 0xc5cacc,
  WHITE = 0xf4f2ec,
  DARK = 0x24282b,
  OAK = 0xb08a5c,
  BRIGHT = [0xd6202a, 0xf2b632, 0x1f6fd0, 0x3f9a4a, 0xff7a1a, 0x8a3fa0, 0xf4f2ec, 0x17a5a0],
  CLOTH = [0x2b3442, 0x7a8a99, 0xd8cfbd, 0x8c3b34, 0x4f6b4b, 0x1c1d20, 0xb98a5a, 0xe9e4da, 0x48698c, 0xb9a3b4];

/**
 * What stands in a shop, by kind. All invented, in the spirit of each trade.
 * q: { w, d, u, r, c(geo, colour, [x, y, z], [rx, ry, rz]), lamp(...), pic(key, w, h, p, r), hit(x, z, w, d, h) }.
 * Local metres: x along the front, z from 0 at the front to -d at the back, y from the floor.
 */
const pick = (q, list) => list[Math.floor(q.r() * list.length)];
/** A shelf unit l long against something, looking along `yaw` (0: towards the front). fill(x, y, room) puts goods on a board. */
function shelf(q, x, z, l, yaw, { h = 2.1, n = 4, deep = 0.4, color = WHITE, back = color, fill, y0 = 0.12 }) {
  const C = Math.cos(yaw),
    S = Math.sin(yaw),
    at = (a, y, b) => [x + C * a + S * b, y, z - S * a + C * b];
  q.c(box(l, h, 0.03), back, at(0, h / 2, -deep / 2), [0, yaw, 0]);
  for (const s of [-1, 1]) q.c(box(0.03, h, deep), color, at((s * l) / 2, h / 2, 0), [0, yaw, 0]);
  const gap = (h - y0 - 0.1) / n;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * gap;
    q.c(box(l, 0.03, deep), color, at(0, y, 0), [0, yaw, 0]);
    fill(
      (geo, c, a, up, b = 0, r = [0, 0, 0]) => q.c(geo, c, at(a, y + 0.015 + up, b), [r[0], r[1] + yaw, r[2]]),
      l,
      gap - 0.05,
      i,
    );
  }
  q.hit(x, z, l, deep, h, yaw);
}
/** Goods in a row: packs, bottles, folded clothes, books, shoes, pots, toys. */
const GOODS = {
  packs:
    (q, pal = BRIGHT) =>
    (put, l, room) => {
      for (let a = -l / 2 + 0.12; a < l / 2 - 0.08; ) {
        const c = pick(q, pal),
          w = 0.1 + q.r() * 0.1,
          h = Math.min(room, 0.14 + q.r() * 0.16);
        for (let n = 1 + Math.floor(q.r() * 3); n-- && a < l / 2 - 0.08; a += w + 0.012) put(box(w, h, 0.2), c, a, h / 2, 0.06);
      }
    },
  bottles:
    (q, pal = BRIGHT) =>
    (put, l, room) => {
      for (let a = -l / 2 + 0.07; a < l / 2 - 0.05; ) {
        const c = pick(q, pal),
          h = Math.min(room * 0.8, 0.1 + q.r() * 0.12),
          t = q.r();
        for (let n = 2 + Math.floor(q.r() * 4); n-- && a < l / 2 - 0.05; a += 0.085) {
          put(t < 0.3 ? box(0.05, h, 0.05) : cyl(0.027, 0.03, h, 8), c, a, h / 2, 0.08);
          put(cyl(0.012, 0.012, 0.035, 5), t < 0.5 ? 0xe7e2d6 : DARK, a, h + 0.016, 0.08);
        }
      }
    },
  folded:
    (q, pal = CLOTH) =>
    (put, l, room) => {
      for (let a = -l / 2 + 0.2; a < l / 2 - 0.14; a += 0.34)
        for (let i = 0, n = 2 + Math.floor(q.r() * 5); i < n && i * 0.045 < room - 0.05; i++)
          put(soft(0.28, 0.042, 0.3, 0.012), pick(q, pal), a, 0.022 + i * 0.045, 0.02);
    },
  books: (q) => (put, l, room) => {
    for (let a = -l / 2 + 0.05; a < l / 2 - 0.05; ) {
      const w = 0.018 + q.r() * 0.03,
        h = Math.min(room - 0.02, 0.19 + q.r() * 0.09);
      put(
        box(w, h, 0.17),
        pick(q, [0x8c3b34, 0x23484e, 0xd9b36c, 0x2b3442, 0xe9e4da, 0x5a7a55, 0xc96a3a, 0x6a4a7a]),
        a,
        h / 2,
        0.07,
      );
      a += w + 0.004;
    }
  },
  shoes: (q) => (put, l) => {
    for (let a = -l / 2 + 0.2; a < l / 2 - 0.1; a += 0.3) {
      const c = pick(q, [0xf1eee7, 0x1c1d20, 0x7a4a2c, 0x2b3a5c, 0xb3262a, 0xbfb6a6]);
      for (const s of [-0.055, 0.055]) {
        put(soft(0.082, 0.026, 0.27, 0.01), 0xe9e6de, a + s, 0.02, 0.05);
        put(pill(0.038, 0.14), c, a + s, 0.058, 0.07, [PI / 2 - 0.1, 0, 0]);
        put(cyl(0.034, 0.04, 0.07, 9), c, a + s, 0.088, -0.02, [-0.12, 0, 0]);
      }
    }
  },
  homeware: (q) => (put, l, room) => {
    for (let a = -l / 2 + 0.16; a < l / 2 - 0.1; a += 0.29) {
      const t = q.r(),
        c = pick(q, [0xe9e0d2, 0xc9b8a4, 0x8fa39a, 0xd9a89a, 0x3f5560, 0xf4f2ec]);
      if (t < 0.3) for (let i = 0; i < 4; i++) put(soft(0.24, 0.05, 0.28, 0.02), c, a, 0.026 + i * 0.052, 0);
      else if (t < 0.55) put(new THREE.SphereGeometry(0.085, 12, 8), c, a, 0.09, 0);
      else if (t < 0.78) {
        put(cyl(0.09, 0.075, 0.14, 14), c, a, 0.07, 0);
        put(cyl(0.092, 0.092, 0.012, 14), 0xd7dadc, a, 0.146, 0);
      } else if (room > 0.24) {
        put(cyl(0.03, 0.055, 0.2, 18), c, a, 0.1, 0);
        put(new THREE.TorusGeometry(0.03, 0.008, 5, 10).rotateX(PI / 2), c, a, 0.2, 0);
      }
    }
  },
  toys: (q) => (put, l, room) => {
    for (let a = -l / 2 + 0.16; a < l / 2 - 0.12; a += 0.28) {
      const t = q.r(),
        c = pick(q, BRIGHT);
      if (t < 0.5) {
        const h = Math.min(room, 0.18 + q.r() * 0.14);
        put(box(0.23, h, 0.2), c, a, h / 2, 0.04);
        put(box(0.16, h * 0.55, 0.01), pick(q, BRIGHT), a, h * 0.5, 0.146);
      } else if (t < 0.75) put(ball(0.1, 10), c, a, 0.1, 0.03);
      else {
        // a teddy
        put(ball(0.075, 10), 0xa8764a, a, 0.075, 0.03);
        put(ball(0.055, 10), 0xb8865a, a, 0.185, 0.04);
        for (const s of [-1, 1]) put(ball(0.02, 6), 0xa8764a, a + s * 0.042, 0.23, 0.03);
      }
    }
  },
  glasses: (q) => (put, l) => {
    for (let a = -l / 2 + 0.16; a < l / 2 - 0.1; a += 0.24) {
      const c = pick(q, [0x17181a, 0x6b3a1e, 0xb08a3c, 0x7d2230, 0x2b3a5c]);
      for (const s of [-0.034, 0.034]) {
        put(new THREE.TorusGeometry(0.027, 0.0035, 4, 12), c, a + s, 0.05, 0.06);
        put(new THREE.CircleGeometry(0.026, 10), 0x39454b, a + s, 0.05, 0.06);
      }
      put(box(0.014, 0.004, 0.004), c, a, 0.056, 0.06);
    }
  },
};
/** Clothes on a rail. */
function rack(q, x, z, l, yaw, pal = CLOTH, h = 1.55) {
  const C = Math.cos(yaw),
    S = Math.sin(yaw),
    at = (a, y, b = 0) => [x + C * a + S * b, y, z - S * a + C * b];
  q.c(cyl(0.014, 0.014, l, 10).rotateZ(PI / 2), STEEL, at(0, h), [0, yaw, 0]);
  for (const s of [-1, 1]) q.c(cyl(0.014, 0.014, h, 10), STEEL, at((s * l) / 2, h / 2));
  for (let a = -l / 2 + 0.08; a < l / 2 - 0.06; ) {
    const c = pick(q, pal),
      long = 0.62 + q.r() * 0.4;
    for (let n = 3 + Math.floor(q.r() * 5); n-- && a < l / 2 - 0.06; a += 0.062) {
      const t = (q.r() - 0.5) * 0.1;
      q.c(soft(0.042, long, 0.4, 0.016), c, at(a, h - 0.07 - long / 2), [0, yaw + t, 0]);
      q.c(new THREE.TorusGeometry(0.022, 0.003, 3, 6, PI * 1.3), STEEL, at(a, h - 0.02), [0, yaw + PI / 2 + t, 0]);
    }
  }
  q.hit(x, z, l, 0.45, 1.3, yaw);
}
/** A shop-window figure without a face. */
function mannequin(q, x, z, yaw) {
  const skin = 0xe8e2d8,
    top = pick(q, CLOTH),
    low = pick(q, CLOTH),
    C = Math.cos(yaw),
    S = Math.sin(yaw),
    at = (a, y, b = 0) => [x + C * a + S * b, y + 0.12, z - S * a + C * b];
  q.c(cyl(0.34, 0.36, 0.12, 30), 0xd9d3c6, [x, 0.06, z]);
  for (const s of [-1, 1]) {
    q.c(new THREE.CapsuleGeometry(0.066, 0.68, 6, 16), low, at(s * 0.085, 0.47), [0, yaw, s * 0.03]);
    q.c(soft(0.08, 0.06, 0.23, 0.02), 0x1d1e20, at(s * 0.1, 0.03, 0.05), [0, yaw, 0]);
    q.c(new THREE.CapsuleGeometry(0.043, 0.44, 6, 14), top, at(s * 0.225, 1.12, 0.01), [0.1, yaw, s * 0.13]);
    q.c(ball(0.038, 12), skin, at(s * 0.262, 0.83, 0.04));
  }
  q.c(new THREE.CapsuleGeometry(0.135, 0.33, 8, 22), top, at(0, 1.12), [0, yaw, 0]);
  q.c(new THREE.CapsuleGeometry(0.13, 0.06, 8, 22), low, at(0, 0.88), [0, yaw, 0]);
  q.c(cyl(0.042, 0.05, 0.12, 16), skin, at(0, 1.45));
  q.c(new THREE.SphereGeometry(0.095, 22, 16), skin, at(0, 1.6), [0, yaw, 0]);
  q.hit(x, z, 0.5, 0.5, 1.8);
}
function till(q, x, z, yaw = 0, l = 1.5, color = WHITE, top = OAK) {
  const C = Math.cos(yaw),
    S = Math.sin(yaw),
    at = (a, y, b = 0) => [x + C * a + S * b, y, z - S * a + C * b];
  q.c(soft(l, 0.95, 0.55, 0.02), color, at(0, 0.475), [0, yaw, 0]);
  q.c(soft(l + 0.08, 0.05, 0.63, 0.015), top, at(0, 0.975), [0, yaw, 0]);
  q.c(soft(0.34, 0.24, 0.02, 0.008), DARK, at(l * 0.2, 1.19, 0), [-0.2, yaw, 0]);
  q.c(box(0.06, 0.14, 0.06), DARK, at(l * 0.2, 1.06, -0.03), [0, yaw, 0]);
  q.c(soft(0.1, 0.05, 0.16, 0.012), 0x3a3d40, at(-l * 0.25, 1.025, 0.1), [0.15, yaw, 0]);
  q.hit(x, z, l, 0.6, 1.05, yaw);
}
/** A low table with goods on it. */
function table(q, x, z, w, d, goods, { h = 0.78, color = OAK } = {}) {
  q.c(soft(w, 0.05, d, 0.015), color, [x, h, z]);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) q.c(box(0.05, h, 0.05), DARK, [x + a * (w / 2 - 0.08), h / 2, z + b * (d / 2 - 0.08)]);
  for (const b of d > 0.8 ? [-d / 4, d / 4] : [0])
    goods((geo, c, a, up, e = 0, r = [0, 0, 0]) => q.c(geo, c, [x + a, h + 0.025 + up, z + b + e], r), w, 0.5, 0);
  q.hit(x, z, w, d, h + 0.1);
}
const sides = (q, fn) => {
  const l = q.d - 1.7;
  for (const s of [-1, 1]) fn(s * (q.w / 2 - 0.3), -0.95 - l / 2, l, s > 0 ? -PI / 2 : PI / 2);
};
const backWall = (q, o, room = q.w - 1.3) => shelf(q, 0, -q.d + 0.32, room, 0, o);
const islands = (q, step, fn) => {
  const n = Math.max(0, Math.floor((q.w - 2.6) / step));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * step;
    if (Math.abs(x) < 0.9 && n < 3) fn(x, -q.d * 0.56);
    else {
      fn(x, -q.d * 0.33);
      fn(x, -q.d * 0.62);
    }
  }
};
const hang = (q, n = Math.max(1, Math.round(q.w / 3))) => {
  for (let i = 0; i < n; i++) q.lamp(box(1.1, 0.02, 0.09), [((i + 0.5) / n - 0.5) * (q.w - 0.6), CLEAR - 0.05, -q.d * 0.5]);
};

const shopOf =
  (goods, { color = WHITE, back = color, wood = OAK, n = 4, h = 2.1 } = {}) =>
  (q) => {
    const g = GOODS[goods](q);
    sides(q, (x, z, l, yaw) => shelf(q, x, z, l, yaw, { color, back, fill: g, n, h }));
    if (q.w > 3.3) backWall(q, { color, back, fill: g, n, h });
    islands(q, 2.5, (x, z) => table(q, x, z, 1.5, 0.95, g, { color: wood }));
    if (q.w < 4.4) till(q, 0, -q.d * 0.66, 0, 1.1);
    else till(q, q.w / 2 - 1.55, -q.d + 1.35, 0, 1.5);
    hang(q);
  };
/** A counter across the whole front with lit boards above and a kitchen behind. */
function counter(q, { menu = q.u.menu, kitchen = true } = {}) {
  const { w, u } = q,
    face = new THREE.Color(u.bg).getHex();
  q.c(soft(w - 0.3, 1.02, 0.7, 0.03), face, [0, 0.51, -0.5]);
  q.c(soft(w - 0.24, 0.05, 0.8, 0.02), 0xe9e4da, [0, 1.05, -0.5]);
  for (let i = 0; i < w / 0.5 - 1; i++) q.c(box(0.03, 0.9, 0.02), 0xffffff, [-w / 2 + 0.45 + i * 0.5, 0.5, -0.145]);
  q.c(soft(0.34, 0.26, 0.02, 0.008), DARK, [-w * 0.2, 1.24, -0.42], [-0.2, 0, 0]);
  q.c(soft(0.34, 0.26, 0.02, 0.008), DARK, [w * 0.2, 1.24, -0.42], [-0.2, 0, 0]);
  // food under glass
  q.glass(box(w * 0.3, 0.34, 0.015), [0, 1.26, -0.24], [-0.2, 0, 0]);
  for (let i = 0; i < w * 1.3; i++)
    q.c(
      ball(0.055, 12),
      [0xc98a45, 0xb8452c, 0x5f8f3e, 0xe3c08a][i % 4],
      [(i / (w * 1.3) - 0.5) * w * 0.28, 1.11, -0.42 - (i % 2) * 0.12],
      [0, 0, 0],
    );
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4; j++) q.c(soft(0.42, 0.018, 0.32, 0.006), 0x6d4a32, [w * 0.36 - i * 0.02, 1.09 + j * 0.02, -0.5]);
  const n = Math.max(1, Math.floor((w - 0.5) / 2.1));
  for (let i = 0; i < n; i++) q.pic(`menu-${menu}`, 1.9, 0.95, [((i + 0.5) / n - 0.5) * (w - 0.5), 2.72, -1.35], [0.12, 0, 0]);
  q.c(box(w - 0.3, 1.05, 0.06), DARK, [0, 2.72, -1.42], [0.12, 0, 0]);
  if (kitchen) {
    q.c(box(w - 0.3, 0.9, 0.7), 0xaeb4b7, [0, 0.45, -q.d + 0.5]);
    q.c(box(w - 0.3, 0.04, 0.76), 0xd5d9db, [0, 0.92, -q.d + 0.5]);
    q.c(soft(w * 0.55, 0.5, 0.9, 0.04), 0xb9bfc2, [0, 2.5, -q.d + 0.6]);
    for (let i = 0; i < w - 1.5; i++) {
      const x = -w / 2 + 0.9 + i;
      q.c(i % 3 ? cyl(0.16, 0.15, 0.24, 20) : soft(0.5, 0.38, 0.45, 0.03), i % 3 ? 0xc9cfd2 : 0x2f3437, [x, 1.08, -q.d + 0.45]);
    }
    if (menu === 'doner')
      for (const x of [-1.2, 0.2]) {
        // the upright spit
        q.c(cyl(0.25, 0.13, 0.85, 26), 0x8a4a26, [x, 1.5, -q.d + 0.6]);
        q.c(cyl(0.012, 0.012, 1.2, 8), STEEL, [x, 1.5, -q.d + 0.6]);
        q.lamp(box(0.5, 0.8, 0.02), [x, 1.5, -q.d + 0.24], 0xff6a22);
      }
  }
  q.hit(0, -0.5, w - 0.2, 0.9, 1.3);
}
/** A small café in a unit: counter at the back, round tables in front. */
function cafe(q) {
  const { w, d, u } = q;
  q.c(soft(w - 0.9, 1.05, 0.65, 0.03), new THREE.Color(u.bg).getHex(), [0, 0.525, -d + 2.2]);
  q.c(soft(w - 0.8, 0.05, 0.75, 0.02), OAK, [0, 1.07, -d + 2.2]);
  q.glass(box(w * 0.32, 0.42, 0.55), [w * 0.2, 1.31, -d + 2.2]);
  for (let i = 0; i < w * 2; i++)
    q.c(i % 2 ? soft(0.1, 0.06, 0.1, 0.02) : ball(0.05, 12), [0xd8a04a, 0x6b3a1e, 0xf1e1bd, 0xb3262a][i % 4], [
      w * 0.2 + ((i % w) / w - 0.45) * w * 0.3,
      1.13 + (i >= w ? 0.2 : 0),
      -d + 2.2,
    ]);
  q.c(soft(0.7, 0.42, 0.45, 0.04), 0xc9cfd2, [-w * 0.24, 1.31, -d + 2.2]);
  q.c(soft(0.72, 0.06, 0.47, 0.02), DARK, [-w * 0.24, 1.55, -d + 2.2]);
  const n = Math.max(1, Math.floor((w - 0.8) / 2));
  for (let i = 0; i < n; i++) q.pic(`menu-${u.menu}`, 1.8, 0.9, [((i + 0.5) / n - 0.5) * (w - 0.8), 2.55, -d + 0.14]);
  q.c(box(w - 0.5, 0.9, 0.35), 0x6d4a32, [0, 0.45, -d + 0.35]);
  GOODS.bottles(q, [0x6b3a1e, 0xe9e0d2, 0x2f4a3c])(
    (geo, c, a, up, b = 0) => q.c(geo, c, [a, 0.92 + up, -d + 0.35 + b * 0.5]),
    w - 0.8,
    0.4,
  );
  q.hit(0, -d + 1.3, w, 2.5, 1.35);
  for (let x = -w / 2 + 0.9; x < w / 2 - 0.5; x += 1.75) {
    if (Math.abs(x) < 1.05) continue;
    q.c(cyl(0.36, 0.36, 0.035, 30), OAK, [x, 0.74, -1.5]);
    q.c(cyl(0.03, 0.03, 0.72, 12), DARK, [x, 0.37, -1.5]);
    q.c(cyl(0.22, 0.24, 0.025, 24), DARK, [x, 0.015, -1.5]);
    q.hit(x, -1.5, 0.7, 0.7, 0.78);
    for (const s of [-1, 1]) {
      q.c(cyl(0.19, 0.19, 0.05, 24), 0x3b2c22, [x, 0.46, -1.5 + s * 0.68]);
      q.c(cyl(0.02, 0.02, 0.44, 10), DARK, [x, 0.22, -1.5 + s * 0.68]);
      q.c(cyl(0.17, 0.17, 0.02, 24), DARK, [x, 0.012, -1.5 + s * 0.68]);
    }
  }
}
const treadmill = (q, x, z) => {
  q.c(soft(0.8, 0.18, 1.75, 0.05), 0x22262a, [x, 0.12, z]);
  q.c(box(0.52, 0.012, 1.5), 0x0e0f11, [x, 0.216, z]);
  for (const s of [-1, 1]) {
    q.c(box(0.06, 1.15, 0.08), 0x8d9396, [x + s * 0.36, 0.72, z - 0.72], [-0.12, 0, 0]);
    q.c(pill(0.022, 0.6, 10), 0x22262a, [x + s * 0.36, 1.05, z - 0.42], [PI / 2, 0, 0]);
  }
  q.c(soft(0.78, 0.4, 0.06, 0.02), 0x15181b, [x, 1.38, z - 0.82], [-0.35, 0, 0]);
  q.lamp(box(0.5, 0.24, 0.01), [x, 1.385, z - 0.785], 0x2f8fff, [-0.35, 0, 0]);
  q.hit(x, z, 0.85, 1.8, 1.4);
};
const FIT = {
  fashion(q) {
    sides(q, (x, z, l, yaw) => rack(q, x, z, l, yaw));
    if (q.w > 3.3) backWall(q, { fill: GOODS.folded(q), color: 0xd9d3c6, back: 0xefe9df });
    islands(q, 2.6, (x, z) => (q.r() < 0.45 ? rack(q, x, z, 1.5, 0, CLOTH, 1.35) : table(q, x, z, 1.4, 0.9, GOODS.folded(q))));
    for (let x = q.u.door / 2 + 0.75; x < q.w / 2 - 0.5; x += 1.5)
      for (const s of [-1, 1]) mannequin(q, s * x, -0.6, (q.r() - 0.5) * 0.8);
    if (q.w < 4.4) till(q, 0, -q.d * 0.68, 0, 1);
    else till(q, 0, -q.d + 1.35, 0, 1.9);
    hang(q);
  },
  shoes(q) {
    sides(q, (x, z, l, yaw) => shelf(q, x, z, l, yaw, { fill: GOODS.shoes(q), n: 6, color: 0xe9e2d5, back: 0xd9cfbd }));
    backWall(q, { fill: GOODS.shoes(q), n: 6, color: 0xe9e2d5, back: 0xd9cfbd });
    islands(q, 2.8, (x, z) => {
      q.c(soft(1.5, 0.42, 0.6, 0.06), new THREE.Color(q.u.bg).getHex(), [x, 0.24, z]);
      q.hit(x, z, 1.5, 0.6, 0.5);
    });
    till(q, q.w / 2 - 1.5, -q.d + 1.35, 0, 1.4);
    hang(q);
  },
  beauty: shopOf('bottles', { n: 5 }),
  optic: shopOf('glasses', { n: 6, back: 0xe2e8ea }),
  home: shopOf('homeware', { color: 0xe9dfd0, back: 0xf3ece1 }),
  toys: shopOf('toys', { color: 0xffffff, back: 0xfbe9b8, wood: 0x58b3d6 }),
  books: shopOf('books', { color: 0x9a7350, back: 0x7a5a3c, n: 6, h: 2.5 }),
  watch(q) {
    sides(q, (x, z, l, yaw) => {
      const a = Math.sign(x) * (q.w / 2 - 0.45);
      q.c(box(0.5, 0.85, l), 0x1c2024, [a, 0.425, z]);
      q.glass(box(0.5, 0.2, l), [a, 0.96, z]);
      q.lamp(box(0.02, 0.02, l), [a + Math.sign(x) * 0.2, 1.04, z], 0xffe6b8);
      for (let i = 0; i < l / 0.16; i++) {
        q.c(
          new THREE.TorusGeometry(0.026, 0.007, 5, 12),
          [0xc9a24b, 0xd7dadc, 0x17181a][i % 3],
          [a + (i % 2 ? 0.1 : -0.1), 0.9, z - l / 2 + 0.1 + i * 0.16],
          [0.7, yaw, 0],
        );
        q.c(cyl(0.014, 0.014, 0.006, 14), 0xf4f2ec, [a + (i % 2 ? 0.1 : -0.1), 0.925, z - l / 2 + 0.1 + i * 0.16]);
      }
      q.hit(a, z, 0.55, l, 1.1);
      q.pic(`poster${q.u.id % 6}`, 0.9, 1.35, [Math.sign(x) * (q.w / 2 - 0.09), 2.05, z], [0, yaw, 0]);
    });
    till(q, 0, -q.d + 0.9, 0, 1.2, 0x1c2024, 0xe9e4da);
    hang(q);
  },
  market(q) {
    const g = GOODS.packs(q),
      b = GOODS.bottles(q),
      { w, d } = q;
    // lit fridges along the back
    for (let x = -w / 2 + 0.9; x < w / 2 - 0.5; x += 1.3) {
      shelf(q, x, -d + 0.45, 1.24, 0, { fill: q.r() < 0.6 ? b : g, n: 5, h: 2.15, deep: 0.55, color: 0xd5d9db, back: 0xeff4f6 });
      q.lamp(box(1.1, 0.03, 0.04), [x, 2.1, -d + 0.68], 0xe4f2ff);
    }
    for (let x = -w / 2 + 1.5; x < w / 2 - 1.2; x += 2.3) {
      if (Math.abs(x) < q.u.door / 2 - 0.4) continue;
      for (const s of [-1, 1])
        shelf(q, x + s * 0.21, -d * 0.55, d - 4.1, (s * PI) / 2, {
          fill: g,
          n: 4,
          h: 1.75,
          deep: 0.38,
          color: 0xe9ecec,
          back: 0xd5d9db,
        });
    }
    // fruit and vegetables by the way in
    for (const s of [-1, 1])
      for (let i = 0; i < Math.floor((w / 2 - q.u.door / 2 - 0.6) / 1.15); i++) {
        const x = s * (q.u.door / 2 + 0.95 + i * 1.15);
        q.c(soft(1.05, 0.66, 0.85, 0.03), 0x6d4a32, [x, 0.33, -0.85]);
        q.c(box(0.98, 0.05, 0.78), 0x3f6b3a, [x, 0.69, -0.85], [0.12, 0, 0]);
        const c = [0xd6302a, 0xf29a2e, 0x6da544, 0xf2d33c, 0x7a2f58, 0xc8d86a][(i + (s > 0 ? 3 : 0)) % 6];
        for (let a = 0; a < 7; a++)
          for (let e = 0; e < 5; e++)
            q.c(ball(0.064, 8), c, [x - 0.4 + a * 0.133, 0.76 + q.r() * 0.03 - e * 0.016, -1.15 + e * 0.145]);
        q.hit(x, -0.85, 1.1, 0.9, 0.85);
      }
    for (const s of [-1, 1])
      if (w > 12) till(q, s * (q.u.door / 2 + 0.6), -2.15, 0, 1.6, new THREE.Color(q.u.bg).getHex(), 0x2b2e31);
    if (w <= 12) till(q, 0, -d + 1.8, 0, 1.5);
  },
  diy(q) {
    const g = GOODS.packs(q, [0xf36f21, 0x2b2e31, 0xd8cfbd, 0xc8402f, 0x3f6f9a, 0xe2b53a]),
      h = GOODS.homeware(q);
    sides(q, (x, z, l, yaw) => shelf(q, x, z, l, yaw, { fill: g, h: 3, n: 5, color: 0xf36f21, back: 0x55595c }));
    backWall(q, { fill: g, h: 3, n: 5, color: 0xf36f21, back: 0x55595c });
    for (let x = -q.w / 2 + 2; x < q.w / 2 - 1.6; x += 2.4) {
      if (Math.abs(x) < 1.15) continue;
      for (const s of [-1, 1])
        shelf(q, x + s * 0.22, -q.d * 0.52, q.d - 3.6, (s * PI) / 2, {
          fill: s > 0 ? g : h,
          h: 2,
          n: 4,
          color: 0x8d9396,
          back: 0x6b7073,
        });
    }
    till(q, 0, -q.d + 1.6, 0, 1.8, 0xf36f21, 0x2b2e31);
    hang(q);
  },
  tech(q) {
    const n = Math.floor((q.w - 1) / 3.1);
    for (let i = 0; i < n; i++) q.pic('screens', 3, 1.5, [((i + 0.5) / n - 0.5) * (q.w - 1), 1.75, -q.d + 0.1]);
    sides(q, (x, z, l, yaw) =>
      shelf(q, x, z, l, yaw, {
        fill: GOODS.packs(q, [0x15181b, 0xf4f2ec, 0xdf0000, 0x3a6fb5]),
        n: 4,
        color: 0x2b2e31,
        back: 0x3c4145,
      }),
    );
    for (let x = -q.w / 2 + 2.1; x < q.w / 2 - 1.6; x += 2.4)
      for (const z of [-2.1, -4.3]) {
        if (Math.abs(x) < 1.5) continue; // the way in
        q.c(soft(1.7, 0.06, 0.8, 0.02), 0xefece4, [x, 0.84, z]);
        q.c(box(1.5, 0.82, 0.5), 0xdf0000, [x, 0.41, z]);
        for (const a of [-0.55, 0, 0.55]) {
          q.c(soft(0.36, 0.016, 0.25, 0.005), 0xb9bdc0, [x + a, 0.88, z + 0.05]);
          q.c(soft(0.36, 0.24, 0.012, 0.005), 0x15181b, [x + a, 1.0, z - 0.11], [-0.22, 0, 0]);
          q.lamp(
            box(0.33, 0.2, 0.002),
            [x + a, 1.0, z - 0.1],
            [0x4aa3ff, 0xff7a4a, 0x7de0a8][Math.floor(q.r() * 3)],
            [-0.22, 0, 0],
          );
        }
        q.hit(x, z, 1.7, 0.8, 1.05);
      }
    till(q, 0, -q.d + 1.3, 0, 2, 0xdf0000, 0xefece4);
    hang(q);
  },
  deli: (q) => counter(q, { kitchen: false }),
  food: (q) => counter(q),
  cafe,
  gym(q) {
    const back = new THREE.Color(q.u.fg).getHex();
    q.c(box(q.w - 0.4, 0.5, 0.05), back, [0, 3.3, -q.d + 0.1]);
    q.mirror(box(q.w - 0.8, 2.3, 0.03), [0, 1.5, -q.d + 0.1]);
    for (let x = -q.w / 2 + 1.2; x < q.w / 2 - 0.8; x += 1.5) if (Math.abs(x) > 1.6) treadmill(q, x, -2.2);
    for (let i = 0; i < q.w / 1.7 - 2; i++) {
      const x = -q.w / 2 + 1.5 + i * 1.7;
      if (i % 2) {
        q.c(soft(0.62, 0.03, 1.7, 0.01), [0x3f6fb5, 0xc8402f, 0x3f8f58][i % 3], [x, 0.02, -5]);
        continue;
      }
      q.c(box(1.2, 0.05, 0.3), DARK, [x, 0.72, -q.d + 0.6]);
      q.c(box(1.2, 0.05, 0.3), DARK, [x, 0.36, -q.d + 0.7]);
      for (const y of [0.45, 0.81])
        for (let j = 0; j < 4; j++) {
          const p = [x - 0.42 + j * 0.28, y, -q.d + (y < 0.6 ? 0.7 : 0.6)];
          q.c(cyl(0.016, 0.016, 0.2, 8).rotateX(PI / 2), STEEL, p);
          for (const s of [-1, 1]) q.c(cyl(0.065, 0.065, 0.07, 6).rotateX(PI / 2), 0x17181a, [p[0], p[1], p[2] + s * 0.1]);
        }
      q.hit(x, -q.d + 0.6, 1.2, 0.5, 0.9);
    }
    till(q, q.w / 2 - 1.6, -1.2, 0, 1.6, DARK, back);
  },
  arcade(q) {
    q.c(box(q.w - 0.3, 0.1, 0.04), 0xff4f8b, [0, 3.1, -q.d + 0.1]);
    for (let i = 0; i < 14; i++)
      q.lamp(ball(0.06, 10), [(i / 13 - 0.5) * (q.w - 1), 3.1, -q.d + 0.16], [0xffd84a, 0x59e0ff, 0xff6fa8][i % 3]);
    const n = Math.floor((q.w - 3) / 1.35);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.35,
        c = BRIGHT[i % 6];
      q.c(soft(0.78, 1.9, 0.7, 0.04), c, [x, 0.95, -q.d + 0.7]);
      q.c(box(0.66, 0.5, 0.05), 0x0c0d10, [x, 1.38, -q.d + 1.05], [-0.15, 0, 0]);
      q.pic('arcade', 0.6, 0.44, [x, 1.38, -q.d + 1.09], [-0.15, 0, 0]);
      q.c(soft(0.76, 0.08, 0.36, 0.02), 0x15181b, [x, 1.0, -q.d + 1.18], [0.2, 0, 0]);
      for (let j = 0; j < 3; j++)
        q.c(cyl(0.025, 0.025, 0.03, 14), BRIGHT[(i + j) % 6], [x + 0.06 + j * 0.09, 1.055, -q.d + 1.2], [0.2, 0, 0]);
      q.c(cyl(0.008, 0.008, 0.1, 8), DARK, [x - 0.2, 1.1, -q.d + 1.2]);
      q.c(ball(0.03, 14), 0xd6202a, [x - 0.2, 1.16, -q.d + 1.2]);
      q.hit(x, -q.d + 0.8, 0.8, 0.95, 1.9);
    }
    // ball pool and a little roundabout on either side of the way in
    for (const s of [-1, 1]) {
      const x = s * (q.w / 2 - 3);
      q.c(new THREE.TorusGeometry(1.75, 0.22, 14, 48).rotateX(PI / 2), s > 0 ? 0xff7a1a : 0x1f6fd0, [x, 0.28, -2.4]);
      for (let i = 0; i < 130; i++) {
        const a = i * 2.4,
          d = 1.52 * Math.sqrt((i + 0.5) / 130);
        q.c(ball(0.085, 9), BRIGHT[i % 6], [x + Math.cos(a) * d, 0.16 + q.r() * 0.08, -2.4 + Math.sin(a) * d]);
      }
      q.hit(x, -2.4, 3.6, 3.6, 0.55);
    }
  },
  cars(q) {
    q.c(box(q.w - 0.6, 2.6, 0.05), 0x0b1e29, [0, 1.6, -q.d + 0.1]);
    for (let i = 0; i < 3; i++) q.lamp(box(4.4, 0.05, 0.05), [(i - 1) * 5.4, 2.95, -q.d + 0.16]);
    for (const x of [-5.4, 5.4]) {
      q.c(cyl(2.6, 2.65, 0.1, 60), 0xd5d9db, [x, 0.05, -3.5]);
      q.hit(x, -3.5, 3.9, 3.2, 1.5);
    }
    till(q, 0, -q.d + 1.4, 0, 2.2, 0xefece4, 0x0b1e29);
  },
  bed(q) {
    for (let i = 0; i < Math.floor((q.w - 1.5) / 3.3); i++) {
      const x = -q.w / 2 + 2.3 + i * 3.3,
        c = [0xe9e0d2, 0x8fa39a, 0x5d6b78, 0xcbb7a6, 0x7d5a52][i % 5];
      if (Math.abs(x) < 1.4) continue;
      q.c(soft(1.9, 0.34, 2.1, 0.06), 0x6a5a4c, [x, 0.2, -q.d + 1.5]);
      q.c(soft(1.8, 0.28, 2.02, 0.1), WHITE, [x, 0.48, -q.d + 1.5]);
      q.c(soft(1.94, 0.12, 1.35, 0.05), c, [x, 0.62, -q.d + 1.85]);
      q.c(soft(2, 1.15, 0.14, 0.05), c, [x, 0.72, -q.d + 0.42]);
      for (const s of [-0.45, 0.45]) q.c(soft(0.68, 0.16, 0.42, 0.07), 0xfbfaf6, [x + s, 0.71, -q.d + 0.8], [0.25, 0, 0]);
      q.c(soft(0.45, 0.45, 0.4, 0.03), OAK, [x + 1.28, 0.24, -q.d + 0.62]);
      q.lamp(cyl(0.1, 0.15, 0.2, 20), [x + 1.28, 0.78, -q.d + 0.62], 0xffdfa8);
      q.hit(x, -q.d + 1.4, 2, 2.3, 0.75);
    }
    islands(q, 4.4, (x) => {
      q.c(soft(2, 0.4, 0.85, 0.1), 0x59686a, [x, 0.3, -1.9]);
      q.c(soft(2, 0.45, 0.22, 0.08), 0x4e5c5e, [x, 0.62, -2.25]);
      q.hit(x, -1.95, 2, 0.95, 0.8);
    });
    till(q, 0, -q.d + 1.2, 0, 1.6);
    hang(q);
  },
  pharmacy(q) {
    shopOf('bottles', { n: 6, h: 2.5 })(q);
    q.pic('cross', 0.7, 0.7, [0, 3.0, -q.d + 0.1]);
  },
  salon(q) {
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = s * (q.w / 2 - 0.2),
          z = -1.6 - i * 1.7;
        q.mirror(soft(0.03, 1.3, 0.8, 0.01), [x + s * 0.06, 1.6, z]);
        q.lamp(box(0.03, 1.3, 0.03), [x, 1.6, z + 0.45]);
        q.c(soft(0.3, 0.05, 0.9, 0.015), OAK, [x - s * 0.06, 0.82, z]);
        q.c(soft(0.5, 0.14, 0.5, 0.05), 0x2b2022, [x - s * 0.75, 0.55, z]);
        q.c(soft(0.12, 0.55, 0.46, 0.05), 0x2b2022, [x - s * 0.98, 0.87, z], [0, 0, s * 0.15]);
        q.c(cyl(0.04, 0.04, 0.48, 14), STEEL, [x - s * 0.75, 0.25, z]);
        q.c(cyl(0.24, 0.26, 0.04, 26), STEEL, [x - s * 0.75, 0.02, z]);
        q.hit(x - s * 0.75, z, 0.6, 0.55, 0.8);
      }
    till(q, 0, -q.d + 0.9, 0, 1.3);
  },
  service(q) {
    till(q, 0, -q.d * 0.5, 0, Math.min(2, q.w - 1.4));
    backWall(q, { fill: GOODS.folded(q), n: 5, color: OAK, back: 0xe9dfd0 });
    hang(q);
  },
};

/** Fill one unit: walls, floor, front, sign, furniture. q as above, plus `M`, `add(mat, geo, p, r)`. */
export function fitUnit(q) {
  const { u, w, d, r } = q,
    tone =
      { food: 0x8f6f55, deli: 0x8a8f90, gym: 0x3b4044, arcade: 0x2a1a4a, cars: 0xdfe3e5, tech: 0x8f9396 }[u.kind] ??
      pick(q, [0xe7dfd0, 0xefe9de, 0xd9d0c0]),
    floor =
      { food: 0x8d8a84, gym: 0x2d3135, arcade: 0x1f1638, market: 0x9fa3a4, diy: 0xa7a8a5, tech: 0xa9abab, cars: 0xe9ebec }[
        u.kind
      ] ?? pick(q, [0xb08a5c, 0x9a7350, 0xcfc6b6, 0x8a7a66]),
    c = (geo, col, p, rot) => q.c(geo, col, p, rot);
  for (const s of [-1, 1]) {
    c(box(0.1, CLEAR, d), tone, [s * (w / 2 - 0.05), CLEAR / 2, -d / 2]);
    q.hit(s * (w / 2), -d / 2, 0.16, d, CLEAR);
  }
  if (u.kind === 'window') {
    // glass wall to the street side: frosted up to shoulder height, sky above
    q.hit(0, -d, w, 0.3, CLEAR);
    q.add(q.M.day, box(w - 0.2, 1.5, 0.04), [0, 0.85, -d + 0.06]);
    q.glass(box(w - 0.2, 2.5, 0.03), [0, 2.85, -d + 0.06]);
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 2.4))
      c(box(0.09, CLEAR, 0.12), DARK, [x, CLEAR / 2, -d + 0.08]);
    c(box(w, 0.1, 0.14), DARK, [0, 1.62, -d + 0.08]);
    c(box(w, 0.12, 0.2), DARK, [0, 0.06, -d + 0.08]);
    c(box(w, 0.3, 0.2), DARK, [0, CLEAR - 0.15, -d + 0.08]);
    return;
  }
  c(box(w, CLEAR, 0.1), tone, [0, CLEAR / 2, -d + 0.02]);
  q.hit(0, -d - 0.25, w + 0.4, 0.6, CLEAR);
  c(box(w - 0.2, 0.012, d - 0.1), floor, [0, 0.004, -d / 2 - 0.06]);
  // fascia and sign
  const bg = new THREE.Color(u.bg).getHex(),
    wide = Math.min(w - 0.5, 3.8),
    n = w > 20 ? 3 : w > 12 ? 2 : 1;
  if (u.empty) {
    c(box(w - 0.1, CLEAR, 0.08), 0xe9e4da, [0, CLEAR / 2, 0]);
    for (let i = 0, m = Math.round(w / 9) || 1; i < m; i++)
      q.pic('soon', Math.min(9, w / m - 0.3), Math.min(9, w / m - 0.3) / 4, [((i + 0.5) / m - 0.5) * w, 2.1, 0.05]);
    q.hit(0, 0, w, 0.16, CLEAR);
    return;
  }
  c(box(w - 0.06, 1.05, 0.16), bg, [0, CLEAR - 0.525, 0]);
  for (let i = 0; i < n; i++) q.pic(u.name, wide, wide / 4, [((i + 0.5) / n - 0.5) * (w - 0.4), CLEAR - 0.53, 0.09]);
  q.lamp(box(w - 0.3, 0.025, 0.05), [0, CLEAR - 1.09, 0.04], 0xffe2b0);
  for (const s of [-1, 1]) c(box(0.14, CLEAR - 1.05, 0.2), 0x3a3e41, [s * (w / 2 - 0.05), (CLEAR - 1.05) / 2, 0]);
  if (u.kind !== 'food' && u.kind !== 'deli') {
    const pane = (w - u.door) / 2 - 0.12,
      H = CLEAR - 1.07;
    for (const s of [-1, 1]) {
      const x = s * (u.door / 2 + pane / 2);
      if (pane > 0.15) {
        q.glass(box(pane, H - 0.12, 0.02), [x, H / 2 + 0.05, 0]);
        c(box(pane, 0.12, 0.06), 0x3a3e41, [x, 0.06, 0]);
        q.hit(x, 0, pane, 0.1, CLEAR);
        const k = Math.round(pane / 1.7);
        for (let i = 1; i < k; i++) c(box(0.025, H - 0.1, 0.045), 0x3a3e41, [s * (u.door / 2 + (i / k) * pane), H / 2, 0]);
        if (pane > 1.5 && r() < 0.6)
          q.pic(`poster${Math.floor(r() * 6)}`, 0.72, 1.08, [s * (u.door / 2 + pane - 0.5), 1.5, 0.02]);
      }
      c(box(0.07, H, 0.09), 0x3a3e41, [s * (u.door / 2 + 0.02), H / 2, 0]);
    }
  }
  FIT[u.kind](q);
}
