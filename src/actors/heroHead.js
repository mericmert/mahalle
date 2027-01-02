import * as THREE from 'three';
import { part, fuse, ball } from '../core/geo.js';
import { rng } from '../core/mathx.js';
import { fit, once } from '../core/device.js';
import { mesh, ellipsoid, smin, smax, limb } from '../core/sdf.js';
import { wavyCap, sweptTop, tiedHair, TIE } from './hair.js';

/**
 * The main character's head, MODELLED IN CODE after a portrait the player chose.
 * The photo itself is not in the project. Metres; y 0 is the head joint, faces +z.
 *
 * The skull is a stack of rounded-square rings. Its texture is unrolled by arc length, so
 * anything painted at (x, y) in face metres lands undistorted at that spot on the skin.
 */
export const SKIN = '#dca388';
const INK = '#17110f';
const POW = 2.5; // roundness of a ring: 2 is an ellipse, higher is squarer
//            y      half width  front   back
const RINGS = [
  [-0.026, 0, 0.05, -0.05],
  [-0.022, 0.029, 0.077, -0.015],
  [-0.012, 0.047, 0.0875, 0.005],
  [0.005, 0.0665, 0.0915, 0.03],
  [0.025, 0.0795, 0.0905, 0.055],
  [0.05, 0.0852, 0.089, 0.078],
  [0.08, 0.0872, 0.089, 0.092],
  [0.115, 0.0865, 0.088, 0.1],
  [0.15, 0.085, 0.091, 0.102],
  [0.185, 0.0795, 0.087, 0.095],
  [0.21, 0.068, 0.074, 0.08],
  [0.23, 0.048, 0.051, 0.056],
  [0.242, 0.025, 0.026, 0.029],
  [0.2475, 0, 0, 0],
];
const Y0 = RINGS[0][0],
  Y1 = RINGS.at(-1)[0];
const W = 2048,
  H = 1024,
  PX = 3200,
  VY = -0.04; // texture pixels per metre, y at the bottom edge

const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

/** Monotone cubic through one column of RINGS, so the profile has no overshoot. */
function profile(col) {
  const n = RINGS.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((RINGS[i + 1][col] - RINGS[i][col]) / (RINGS[i + 1][0] - RINGS[i][0]));
  for (let i = 0; i < n; i++)
    m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (y) => {
    let i = 0;
    while (i < n - 2 && y > RINGS[i + 1][0]) i++;
    const h = RINGS[i + 1][0] - RINGS[i][0],
      t = Math.min(1, Math.max(0, (y - RINGS[i][0]) / h)),
      a = t * t,
      b = a * t;
    return (
      (2 * b - 3 * a + 1) * RINGS[i][col] +
      (b - 2 * a + t) * h * m[i] +
      (3 * a - 2 * b) * RINGS[i + 1][col] +
      (b - a) * h * m[i + 1]
    );
  };
}
const width = profile(1),
  front = profile(2),
  back = profile(3);

const COLS = 168,
  ROWS = 120;
/** One ring as points from the back seam, round the front (middle column), to the seam again. */
function ring(y) {
  const w = width(y),
    zc = (front(y) - back(y)) / 2,
    d = (front(y) + back(y)) / 2,
    raw = [],
    N = 720,
    len = [0];
  for (let i = 0; i <= N; i++) {
    const a = ((i / N) * 2 - 1) * Math.PI,
      s = Math.sin(a),
      c = Math.cos(a);
    raw.push([w * Math.sign(s) * Math.abs(s) ** (2 / POW), zc + d * Math.sign(c) * Math.abs(c) ** (2 / POW)]);
    if (i) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  }
  const L = len[N],
    pts = [];
  let k = 0;
  for (let j = 0; j <= COLS; j++) {
    const q = (j / COLS) * 2 - 1,
      want = L / 2 + ((0.55 * q + 0.45 * q ** 3) * L) / 2;
    while (k < N - 1 && len[k + 1] < want) k++;
    const t = len[k + 1] > len[k] ? Math.min(1, (want - len[k]) / (len[k + 1] - len[k])) : 0;
    pts.push([raw[k][0] + (raw[k + 1][0] - raw[k][0]) * t, raw[k][1] + (raw[k + 1][1] - raw[k][1]) * t, want - L / 2]);
  } // columns are denser on the face
  return { pts, zc, raw, len, L, N };
}
const cache = new Map();
/** Face position in metres to a texture pixel. */
function at(x, y) {
  const key = Math.round(y * 2000);
  if (!cache.has(key)) cache.set(key, ring(Math.min(Y1 - 0.002, Math.max(Y0 + 0.002, key / 2000))));
  const r = cache.get(key),
    h = r.N / 2,
    ax = Math.abs(x);
  let i = h;
  while (i < h * 1.5 && r.raw[i + 1][0] < ax) i++;
  const a = r.raw[i][0],
    b = r.raw[i + 1][0],
    t = b > a ? Math.min(1, Math.max(0, (ax - a) / (b - a))) : 0;
  return [W / 2 + Math.sign(x || 1) * (r.len[i] + (r.len[i + 1] - r.len[i]) * t - r.L / 2) * PX, H - (y - VY) * PX];
}

/** Nose, sockets, lips, brow and chin, as metres pushed out of the plain skull. */
function relief(x, y) {
  const ax = Math.abs(x),
    ridge = step(0.066, 0.074, y) * step(0.142, 0.112, y),
    t = Math.min(1, Math.max(0, (0.125 - y) / 0.05));
  const f = HEAD.soft;
  let z = ridge * (0.006 + 0.0165 * t ** 1.3) * (1 - 0.18 * f) * Math.exp(-((x / ((0.0085 + 0.0045 * t) * (1 - 0.16 * f) * (1 - 0.14 * HEAD.glam))) ** 2));
  z += 0.0075 * (1 - 0.35 * f) * bump(ax, y, 0.0155, 0.0725, 0.0065, 0.0065) + 0.004 * bump(x, y, 0, 0.078, 0.012, 0.009);
  z -= 0.0085 * bump(ax, y, 0.032, 0.116, 0.017, 0.012);
  z += 0.0045 * bump(ax, y, 0.0375, 0.112, 0.012, 0.008);
  z += 0.0035 * (1 - f) * bump(ax, y, 0.038, 0.136, 0.026, 0.007) + 0.0025 * bump(ax, y, 0.05, 0.082, 0.02, 0.018);
  z +=
    0.0048 * bump(x, y, 0, 0.0485, 0.02, 0.0042) -
    0.003 * bump(x, y, 0, 0.0435, 0.026, 0.0016) +
    0.0055 * bump(x, y, 0, 0.0385, 0.017, 0.0045) -
    0.0025 * (1 - 0.5 * HEAD.glam) * bump(x, y, 0, 0.0285, 0.016, 0.005);
  if (HEAD.lined) {
    // fuller cheeks with a fold from the nose to the corner of the mouth, and bags under the eyes
    z +=
      HEAD.lined * 0.0042 * bump(ax, y, 0.047, 0.068, 0.017, 0.017) +
      HEAD.lined * 0.0022 * bump(ax, y, 0.036, 0.1, 0.014, 0.0035);
    z -= HEAD.lined * 0.0034 * Math.exp(-(((ax - foldAt(y)) / 0.0032) ** 2)) * step(0.032, 0.042, y) * step(0.08, 0.07, y);
    z += HEAD.lined * 0.004 * bump(x, y, 0, -0.012, 0.045, 0.012);
  }
  if (HEAD.glam)
    z += HEAD.glam * (0.0026 * bump(ax, y, 0.052, 0.093, 0.016, 0.01) - 0.0016 * bump(ax, y, 0.046, 0.055, 0.018, 0.022)); // cheekbones
  return z + (0.0045 + 0.002 * f) * (1 - 0.5 * HEAD.glam) * bump(x, y, 0, 0.004, 0.022 - 0.008 * f + 0.005 * HEAD.glam, 0.014);
}

/** The fold beside nose and mouth: how far from the middle at height y. */
const foldAt = (y) => 0.0215 + Math.max(0, 0.074 - y) * 0.36;

/** 0 on bare skin, 1 inside the hair. `s` is the arc distance from the middle of the face. */
function hairMask(s, y) {
  const a = Math.abs(s);
  const line =
    a < 0.1
      ? 0.201 +
        HEAD.recede * (0.016 + 0.013 * step(0.012, 0.045, a) * step(0.085, 0.055, a)) -
        0.012 * step(0.02, 0.07, a) -
        0.075 * step(0.066, 0.097, a) +
        0.0025 * Math.sin(s * 85)
      : a < 0.118
        ? 0.114 - 0.026 * step(0.1, 0.108, a)
        : a < 0.165
          ? 0.088 + 0.05 * step(0.118, 0.127, a) - 0.02 * step(0.15, 0.165, a)
          : 0.118 - 0.085 * step(0.165, 0.2, a);
  return step(line - 0.004, line + 0.007, y);
}

/** How thick the beard is at a point of the face, 0 to 1. */
let HEAD = { recede: 0, lined: 0, beard: 1, skin: SKIN, hair: '#1b1513', lips: ['#b27367', '#c5877a'], brow: 1, lash: 0 };
function beard(x, y) {
  return HEAD.beard ? HEAD.beard * whiskers(x, y) : 0;
}
function whiskers(x, y) {
  const ax = Math.abs(x);
  if (y > 0.112) return 0;
  const cheek = 0.037 + 0.01 * step(0.026, 0.06, ax) + 0.024 * step(0.056, 0.082, ax) + 0.045 * step(0.08, 0.087, ax); // upper edge, rising to the sideburns
  const jaw = Math.max(step(0.03, 0.004, y), step(0.05, 0.078, ax)); // full on the jaw, thinner beside the mouth
  let d = step(cheek + 0.006, cheek - 0.008, y) * (0.5 + 0.5 * jaw);
  d = Math.max(
    d,
    (0.98 - 0.35 * step(0.02, 0.036, ax)) *
      step(0.0385, 0.026, ax) *
      step(0.049, 0.0515, y) *
      step(0.0672, 0.0615, y + ax * 0.24),
  ); // moustache
  d = Math.max(d, 0.62 * step(0.041, 0.034, ax) * step(0.026, 0.0315, ax) * step(0.06, 0.046, y)); // its ends run down to the beard
  d = Math.max(d, 0.95 * step(0.0125, 0.006, ax) * step(0.0345, 0.031, y)); // under the lower lip
  if ((x / 0.0282) ** 2 + ((y - 0.0428) / 0.0088) ** 2 < 1) return 0;
  if (ax > 0.01 && ax < 0.027 && y < 0.034 && y > 0.016) d *= 0.62;
  return d;
}

function paintSkin(g) {
  const r = rng(41),
    path = (pts) => {
      g.beginPath();
      pts.forEach(([x, y], i) => {
        const p = at(x, y);
        if (i) g.lineTo(...p);
        else g.moveTo(...p);
      });
    };
  const curve = (pts, n = 14) => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    return c.getPoints(n * pts.length).map((p) => [p.x, p.y]);
  };
  const glow = (x, y, rad, color, a) => {
    const [u, v] = at(x, y),
      q = g.createRadialGradient(u, v, 0, u, v, rad * PX);
    q.addColorStop(0, color);
    q.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.globalAlpha = a;
    g.fillStyle = q;
    g.fillRect(u - rad * PX, v - rad * PX, rad * 2 * PX, rad * 2 * PX);
    g.globalAlpha = 1;
  };
  g.fillStyle = HEAD.skin;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(120,60,40,.035)' : 'rgba(255,215,185,.04)';
    const s = 2 + r() * 7;
    g.fillRect(r() * W, r() * H, s, s);
  }
  glow(0, 0.17, 0.06, 'rgba(236,178,136,1)', 0.45);
  for (const s of [-1, 1]) {
    glow(s * 0.05, 0.085, 0.032, 'rgba(214,132,112,1)', 0.38 * (1 - 0.7 * HEAD.glam));
    glow(s * 0.034, 0.117, 0.022, 'rgba(120,62,48,1)', 0.34);
    glow(s * 0.0165, 0.07, 0.008, 'rgba(130,64,50,1)', 0.35);
    glow(s * 0.0155, 0.1, 0.012, 'rgba(150,84,62,1)', 0.22);
  }
  glow(0, 0.08, 0.016, 'rgba(226,150,124,1)', 0.45);
  glow(0, 0.066, 0.012, 'rgba(140,72,56,1)', 0.15);
  // Beard: soft shade first, then single hairs.
  for (let x = -0.0855; x <= 0.0855; x += 0.0011)
    for (let y = -0.024; y < 0.112; y += 0.0011) {
      const d = beard(x, y);
      if (d > 0.02) {
        const [u, v] = at(x, y);
        g.fillStyle = `rgba(${HEAD.fair ? '132,92,54' : '38,26,22'},${(d * (HEAD.shaved ? 0.4 : 0.3)).toFixed(3)})`;
        g.beginPath();
        g.arc(u, v, 3.6, 0, 7);
        g.fill();
      }
    }
  g.lineCap = 'round';
  for (let i = 0; i < (HEAD.shaved ? 0 : 26000); i++) {
    const x = (r() * 2 - 1) * 0.0862,
      y = -0.025 + r() * 0.137,
      d = beard(x, y);
    if (r() > d * 0.72) continue;
    const [u, v] = at(x, y),
      l = 6 + r() * 9,
      a = Math.PI / 2 - Math.sign(x) * (0.15 + Math.abs(x) * 5) + (r() - 0.5) * 0.7;
    g.strokeStyle = `rgba(${HEAD.fair ? ['118,80,44', '150,108,62'][i % 2] : '20,14,12'},${(0.4 + r() * 0.45).toFixed(2)})`;
    g.lineWidth = 1 + r() * 1.1;
    g.beginPath();
    g.moveTo(u, v);
    g.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l);
    g.stroke();
  }
  // Mouth: closed; `smile` lifts and widens its corners.
  const mx = 0.0275 + 0.0035 * HEAD.smile + 0.0015 * HEAD.glam,
    my = 0.0422 + 0.006 * HEAD.smile;
  const upper = curve([
      [-mx, my],
      [-0.013, 0.0476],
      [-0.0045, 0.0502],
      [0, 0.0492],
      [0.0045, 0.0502],
      [0.013, 0.0476],
      [mx, my],
    ]),
    mid = curve([
      [-mx, my],
      [-0.011, 0.0438],
      [0, 0.043],
      [0.011, 0.0438],
      [mx, my],
    ]),
    lower = curve([
      [-mx, my],
      [-0.015, 0.0364],
      [0, 0.0342],
      [0.015, 0.0364],
      [mx, my],
    ]);
  const full = (pts, cx, cy, kx, ky) => pts.forEach((q) => ((q[0] = cx + (q[0] - cx) * kx), (q[1] = cy + (q[1] - cy) * ky)));
  for (const l of [upper, lower]) full(l, 0, 0.0432, 1, 1 + 0.28 * HEAD.soft);
  g.fillStyle = HEAD.lips[0];
  path([...upper, ...[...mid].reverse()]);
  g.fill();
  g.fillStyle = HEAD.lips[1];
  path([...lower, ...[...mid].reverse()]);
  g.fill();
  g.strokeStyle = '#6b3029';
  g.lineWidth = 3;
  path(mid);
  g.stroke();
  glow(0, 0.0385, 0.009, 'rgba(232,170,154,1)', 0.25);
  if (HEAD.glam) {
    // A gloss on the lower lip, light on the bridge of the nose and on the cheekbones
    for (const s of [-1, 1]) {
      glow(s * 0.006, 0.0392, 0.0055, 'rgba(255,222,214,1)', 0.4 * HEAD.glam);
      glow(s * 0.053, 0.1, 0.014, 'rgba(255,226,206,1)', 0.34 * HEAD.glam);
      glow(s * 0.064, 0.09, 0.016, 'rgba(214,116,100,1)', 0.16 * HEAD.glam);
      // the shade below the cheekbone and along the jaw
      for (const [x, y, rad, a] of [[0.078, 0.07, 0.03, 0.16], [0.064, 0.056, 0.03, 0.12], [0.07, 0.006, 0.024, 0.16], [0.045, -0.01, 0.022, 0.16]]) glow(s * x, y, rad, 'rgba(128,72,52,1)', a * HEAD.glam); // prettier-ignore
    }
    for (const y of [0.088, 0.096, 0.104]) glow(0, y, 0.0065, 'rgba(255,232,214,1)', 0.22 * HEAD.glam);
  }
  for (const s of [-1, 1]) {
    // Nostrils
    g.fillStyle = 'rgba(70,30,24,.85)';
    {
      const [u, v] = at(s * 0.0088, 0.0672);
      g.beginPath();
      g.ellipse(u, v, 13, 5.5, -s * 0.3, 0, 7);
      g.fill();
    }
    // Eye: almond, brown iris, heavy upper lash line, lid crease
    const E = 0.0375,
      top = curve([
        [s * (E - 0.0165), 0.1095],
        [s * (E - 0.007), 0.1161],
        [s * (E + 0.003), 0.1174],
        [s * (E + 0.012), 0.1144],
        [s * (E + 0.0172), 0.1115],
      ]),
      low = curve([
        [s * (E - 0.0165), 0.1095],
        [s * (E - 0.006), 0.1068],
        [s * (E + 0.006), 0.1064],
        [s * (E + 0.0172), 0.1115],
      ]),
      wide = [(1 + 0.06 * HEAD.soft) * (1 + 0.1 * HEAD.glam), (1 + 0.2 * HEAD.soft) * (1 + 0.16 * HEAD.glam)];
    for (const l of [top, low]) full(l, s * E, 0.1115, ...wide);
    const eye = [...top, ...[...low].reverse()];
    if (HEAD.glam) {
      // Eye shadow: soft brown that fades towards the brow, a little stronger outside
      for (const [dx, dy, rad, a] of [[0.004, 0.0045, 0.014, 0.5], [0.0125, 0.0045, 0.01, 0.42], [-0.006, 0.004, 0.009, 0.28]]) // prettier-ignore
        glow(s * (E + dx), 0.1145 + dy, rad, 'rgba(128,70,56,1)', a * HEAD.glam);
      glow(s * (E + 0.004), 0.1285, 0.009, 'rgba(255,226,204,1)', 0.35 * HEAD.glam);
    }
    g.save();
    path(eye);
    g.fillStyle = '#e6dcd5';
    g.fill();
    g.clip();
    const [u, v] = at(s * E, 0.1126),
      R = (0.0067 + 0.0006 * HEAD.soft + 0.0009 * HEAD.glam) * PX,
      q = g.createRadialGradient(u, v, R * 0.2, u, v, R);
    HEAD.iris.forEach((c, i) => q.addColorStop([0, 0.55, 1][i], c));
    g.fillStyle = q;
    g.beginPath();
    g.arc(u, v, R, 0, 7);
    g.fill();
    g.fillStyle = '#080505';
    g.beginPath();
    g.arc(u, v, R * 0.43, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.beginPath();
    g.arc(u - R * 0.32, v - R * 0.36, R * 0.17, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(40,20,16,.4)';
    g.lineWidth = 12;
    path(top);
    g.stroke();
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 5.5 + HEAD.lash;
    path(top);
    g.stroke();
    if (HEAD.glam) {
      // Lashes that fan out from the upper lid, longest at the outer corner
      for (let k = 0; k < 26; k++) {
        const t = 0.12 + (0.88 * k) / 25,
          [x, y] = top[Math.round(t * (top.length - 1))],
          [lu, lv] = at(x, y),
          l = (7 + 15 * t * t) * HEAD.glam,
          a = -Math.PI / 2 + s * (-0.5 + 1.35 * t);
        g.strokeStyle = 'rgba(16,10,9,.9)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(lu, lv);
        g.quadraticCurveTo(lu + Math.cos(a) * l * 0.6, lv + Math.sin(a) * l * 0.45, lu + Math.cos(a) * l, lv + Math.sin(a) * l);
        g.stroke();
      }
    }
    g.strokeStyle = 'rgba(110,56,46,.75)';
    g.lineWidth = 2.5;
    path(low);
    g.stroke();
    g.strokeStyle = 'rgba(105,56,42,.7)';
    g.lineWidth = 3;
    path(top.map(([x, y]) => [x, y + 0.0038]));
    g.stroke();
    // Brow: thick and nearly straight at the nose, arched, thin at the temple
    const spine = curve(
        [
          [s * 0.0215, 0.1318],
          [s * 0.034, 0.1345],
          [s * 0.049, 0.136 + 0.002 * HEAD.glam],
          [s * 0.061, 0.1328],
          [s * 0.0705, 0.1275],
        ].map(([x, y]) => [x, 0.1318 + (y - 0.1318) * HEAD.arch]),
        30,
      ),
      thick = (t) => 0.0053 * HEAD.brow * step(-0.12, 0.14, t) * (1 - 0.85 * step(0.4, 1, t));
    for (let k = 0; k < 900; k++) {
      const t = r() ** 0.9,
        i = Math.min(spine.length - 2, Math.floor(t * (spine.length - 1))),
        [x, y] = spine[i],
        [x2, y2] = spine[i + 1],
        a = Math.atan2(-(y2 - y), x2 - x) - s * (0.55 * (1 - t)) * (r() * 1.2),
        [bu, bv] = at(x, y + (r() * 2 - 1) * thick(t)),
        l = 9 + r() * 9;
      g.strokeStyle = `rgba(${HEAD.browTone},${(0.5 + r() * 0.45).toFixed(2)})`;
      g.lineWidth = 1.3 + r() * 1.1;
      g.beginPath();
      g.moveTo(bu, bv);
      g.lineTo(bu + Math.cos(a) * l, bv + Math.sin(a) * l);
      g.stroke();
    }
  }
  for (const [x, y] of HEAD.moles) {
    const [u, v] = at(x, y);
    g.fillStyle = 'rgba(74,40,30,.8)';
    g.beginPath();
    g.arc(u, v, 3.4, 0, 7);
    g.fill();
  }
  if (HEAD.freckles) {
    // over the nose and the upper cheeks, fewer towards the sides
    const q = rng(67);
    for (let i = 0; i < 260; i++) {
      const x = (q() * 2 - 1) * 0.062,
        y = 0.088 + (q() - 0.5) * 0.034 - Math.abs(x) * 0.08;
      if (q() > 1 - Math.abs(x) * 11) continue;
      const [u, v] = at(x, y);
      g.fillStyle = `rgba(132,74,46,${(HEAD.freckles * (0.16 + q() * 0.3)).toFixed(2)})`;
      g.beginPath();
      g.arc(u, v, 1.4 + q() * 1.9, 0, 7);
      g.fill();
    }
  }
  if (HEAD.lined) {
    const line = (pts, w, a, c = '92,46,34') => {
      // a soft wide shade with a thin line in it
      for (const [k, t] of [
        [3.4, 0.22],
        [1.9, 0.3],
        [0.7, 0.5],
      ]) {
        g.strokeStyle = `rgba(${c},${(a * t * HEAD.lined).toFixed(3)})`;
        g.lineWidth = w * k;
        path(curve(pts));
        g.stroke();
      }
    };
    for (const s of [-1, 1]) {
      line(
        [0.076, 0.066, 0.055, 0.044, 0.036].map((y) => [s * foldAt(y), y]),
        7,
        0.75,
      );
      line([[s * 0.031, 0.034], [s * 0.034, 0.025], [s * 0.034, 0.016]], 5, 0.22); // prettier-ignore
      line([[s * 0.022, 0.1035], [s * 0.033, 0.0985], [s * 0.046, 0.0995], [s * 0.054, 0.1035]], 5, 0.7); // prettier-ignore
      line([[s * 0.0065, 0.127], [s * 0.0075, 0.134], [s * 0.0062, 0.142]], 4, 0.3); // prettier-ignore
      for (const [a, b] of [[0.113, 0.118], [0.1095, 0.1085], [0.106, 0.1]]) line([[s * 0.059, a], [s * 0.066, (a + b) / 2], [s * 0.073, b]], 3, 0.55); // prettier-ignore
    }
    for (const [y, w, a] of [[0.158, 0.044, 0.34], [0.171, 0.048, 0.3], [0.185, 0.036, 0.2]]) // prettier-ignore
      line(
        [-1, -0.5, 0, 0.5, 1].map((k) => [k * w, y - 0.004 * k * k + 0.0012 * Math.sin(k * 9 + y * 300)]),
        4,
        a,
      );
  }
  // Scalp under the hair, and short hairs that soften the hairline.
  for (let i = 0; i < (HEAD.waves ? 0 : 60000); i++) {
    const s = (r() * 2 - 1) * 0.3,
      y = 0.02 + r() * 0.23,
      m = hairMask(s, y);
    if (r() > m) continue;
    const u = W / 2 + s * PX,
      v = H - (y - VY) * PX,
      up = y > 0.17 && Math.abs(s) < 0.09,
      a = (up ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 0.7,
      l = 10 + r() * 16;
    g.strokeStyle = HEAD.grey
      ? `rgba(${['58,54,52', '128,124,120', '92,87,83', '176,172,167'][i % 4]},${(0.4 + r() * 0.4).toFixed(2)})`
      : `rgba(${HEAD.fair ? ['150,110,62', '118,82,44', '182,142,88'][i % 3] : '22,16,14'},${(0.55 + r() * 0.4).toFixed(2)})`;
    g.lineWidth = 2 + r() * 2;
    g.beginPath();
    g.moveTo(u, v);
    g.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l);
    g.stroke();
  }
}

function paintHair(g) {
  const r = rng(8);
  g.fillStyle = HEAD.hair;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < (HEAD.crop < 1 ? 60000 : 9000); i++) {
    const u = r() * W,
      v = r() * H,
      l = HEAD.crop < 1 ? 7 + r() * 13 : 40 + r() * 90,
      b = (r() - 0.5) * (HEAD.crop < 1 ? 10 : 34);
    g.strokeStyle = (
      HEAD.grey
        ? ['rgba(196,192,186,.4)', 'rgba(44,41,40,.5)', 'rgba(120,115,111,.5)']
        : HEAD.fair
          ? ['rgba(226,190,132,.34)', 'rgba(104,72,38,.42)', 'rgba(186,146,92,.45)']
          : ['rgba(70,54,46,.32)', 'rgba(6,4,4,.5)', 'rgba(46,35,30,.5)']
    )[i % 3];
    g.lineWidth = 1.5 + r() * 2.5;
    g.beginPath();
    g.moveTo(u, v);
    g.quadraticCurveTo(u + b, v + l / 2, u + b * 0.4, v + l);
    g.stroke();
  }
}

const canvas = (fn) => {
  const k = HEAD.res ?? 1,
    c = document.createElement('canvas');
  c.width = W * k;
  c.height = H * k;
  const g2 = c.getContext('2d');
  g2.scale(k, k);
  fn(g2);
  const t = once(new THREE.CanvasTexture(fit(c)));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
/** Options are for other people; without any this is the main character. */
export function heroHead(opts = {}) {
  HEAD = {
    beard: 1,
    skin: SKIN,
    hair: '#1b1513',
    lips: ['#b27367', '#c5877a'],
    brow: 1,
    lash: 0,
    locks: 620,
    shape: [1, 1, 1],
    smile: 0,
    iris: ['#2a1610', '#48271a', '#22120d'],
    moles: [],
    volume: 1, // of the hair on top
    crop: 1, // thickness of all hair; below 1 also leaves out the loose locks
    recede: 0, // 1: high forehead
    lined: 0, // 1: folds and wrinkles of someone around sixty
    grey: false,
    fair: false, // blond: lighter strands, brows and beard
    shaved: false, // only the shade of a beard, no hairs
    arch: 1, // of the brows; below 1 they are straighter
    glam: 0, // 1: made up: larger eyes with lashes and shadow, cheekbones, a narrower jaw
    browTone: '18,12,10',
    freckles: 0, // 1: clearly seen
    tied: null, // colour of the band: hair in a ponytail with a fringe, and small gold earrings
    soft: 0, // 1: narrower jaw and chin, smaller nose, fuller lips, larger eyes
    ...opts,
  };
  const pos = [],
    uv = [],
    arc = [],
    index = [];
  for (let i = 0; i <= ROWS; i++) {
    const q = i / ROWS,
      y = Y0 + (Y1 - Y0) * (0.5 - Math.cos(q * Math.PI) / 2) * 0.45 + (Y1 - Y0) * q * 0.55,
      r = ring(y);
    for (const [x, z, s] of r.pts) {
      const f = z > 0.03 ? relief(x, y) * step(0.03, 0.055, z) : 0;
      const jaw = 1 - (0.17 * HEAD.soft + 0.06 * HEAD.glam) * step(0.09, 0, y) - 0.17 * HEAD.glam * step(0.055, -0.02, y) - 0.03 * HEAD.soft;
      const a = Math.abs(s),
        bone = HEAD.glam * bump(a, y, 0.072, 0.097, 0.02, 0.011),
        hollow = HEAD.glam * bump(a, y, 0.066, 0.042, 0.03, 0.032),
        edge = HEAD.glam * bump(a, y, 0.082, 0.016, 0.022, 0.009);
      pos.push(
        x * (1 + f * 0.6) * jaw * (1 + 0.03 * bone - 0.09 * hollow + 0.012 * edge),
        y + 0.0085 * HEAD.glam * step(0.036, -0.02, y), // a shorter chin
        z + f + 0.0024 * bone - 0.004 * hollow + (z > 0 ? 0.0012 * beard(x, y) : 0),
      );
      uv.push(0.5 + (s * PX) / W, ((y - VY) * PX) / H);
      arc.push(s);
    }
  }
  const C = COLS + 1;
  const sk = HEAD.res ? 2 : 1;
  for (let i = 0; i < ROWS; i += sk)
    for (let j = 0; j < COLS; j += sk) {
      const jj = Math.min(COLS, j + sk),
        ii = Math.min(ROWS, i + sk),
        a = i * C + j,
        b = i * C + jj,
        c = ii * C + j,
        d = ii * C + jj;
      index.push(a, b, d, a, d, c);
    }
  const skull = new THREE.BufferGeometry();
  skull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skull.setIndex(index);
  skull.computeVertexNormals();

  // Hair: the same surface pushed outwards, thickest above the forehead and swept to one side.
  const N = skull.attributes.normal,
    hp = [],
    hi = [],
    thick = new Float32Array(arc.length),
    r = rng(23);
  const depth = (s, x, y, z) => {
    const top = step(0.165, 0.225, y),
      quiff = top * step(-0.03, 0.06, z);
    return (
      0.0142 +
      (0.0085 * top + 0.007 * quiff * (1 + x * 5)) * HEAD.volume +
      0.0022 * Math.sin(s * 95 + y * 60) * Math.sin(y * 130 + z * 70)
    );
  };
  for (let i = 0; i < arc.length; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2],
      m = hairMask(arc[i], y),
      side = step(0.15, 0.09, y);
    thick[i] = m;
    const t = m * depth(arc[i], x, y, z) * (1 - 0.5 * side) * HEAD.crop - 0.0035 * HEAD.crop;
    hp.push(x + N.getX(i) * t, y + N.getY(i) * t, z + N.getZ(i) * t);
  }
  for (let i = 0; i < index.length; i += 3)
    if (Math.max(thick[index[i]], thick[index[i + 1]], thick[index[i + 2]]) > 0.02) hi.push(index[i], index[i + 1], index[i + 2]);
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
  shell.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shell.setIndex(hi);
  shell.computeVertexNormals();
  // Locks that break up the outline.
  const locks = [],
    UP = new THREE.Vector3(0, 1, 0),
    n = new THREE.Vector3(),
    f = new THREE.Vector3(),
    e = new THREE.Euler(),
    Q = new THREE.Quaternion();
  for (let k = 0; k < 9000 && locks.length < HEAD.locks; k++) {
    const i = Math.floor(r() * arc.length);
    if (thick[i] < 0.75 || Math.abs(N.getX(i)) + Math.abs(N.getY(i)) + Math.abs(N.getZ(i)) < 0.5) continue;
    const y = pos[i * 3 + 1],
      top = step(0.16, 0.205, y);
    if (r() > 0.25 + 0.75 * top) continue;
    n.set(N.getX(i), N.getY(i), N.getZ(i));
    f.set(0.55 * top, 0.45 * top - 0.85 * (1 - top), -0.5)
      .addScaledVector(n, -(0.55 * top * n.x + (0.45 * top - 0.85 * (1 - top)) * n.y - 0.5 * n.z))
      .normalize()
      .addScaledVector(n, 0.05 + 0.2 * top * r() * r());
    f.x += (r() - 0.5) * 0.5;
    f.z += (r() - 0.5) * 0.5;
    f.normalize();
    const l = 0.018 + r() * (0.008 + 0.014 * top),
      w = 0.0048 + r() * 0.004;
    e.setFromQuaternion(Q.setFromUnitVectors(UP, f));
    locks.push(
      part(
        new THREE.CylinderGeometry(w * 0.22, w, l, 6, 1).translate(0, l / 2 - 0.006, 0),
        [shade(HEAD.hair, 1), shade(HEAD.hair, 1.4), shade(HEAD.hair, 0.6)][k % 3],
        { p: [hp[i * 3] - n.x * 0.004, hp[i * 3 + 1] - n.y * 0.004, hp[i * 3 + 2] - n.z * 0.004], r: [e.x, e.y, e.z] },
      ),
    );
  }
  const ears = [-1, 1].flatMap((s) => [
    part(ball(0.03, 18), HEAD.skin, { p: [s * 0.0865, 0.1, -0.01], r: [0.12, s * 0.38, s * -0.1], s: [0.36, 1, 0.66] }),
    part(ball(0.02, 14), shade(HEAD.skin, 0.72), {
      p: [s * 0.095, 0.103, -0.004],
      r: [0.12, s * 0.38, s * -0.1],
      s: [0.26, 0.98, 0.6],
    }),
    part(ball(0.013, 12), HEAD.skin, { p: [s * 0.0865, 0.079, -0.004], r: [0.12, s * 0.38, 0], s: [0.42, 0.95, 0.75] }),
  ]);

  const root = new THREE.Group(),
    add = (g, m) => {
      const q = new THREE.Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      root.add(q);
    };
  add(skull, new THREE.MeshStandardMaterial({ map: canvas(paintSkin), roughness: 0.66 }));
  if (!HEAD.scarf && !HEAD.waves && HEAD.tied === null)
    add(shell, new THREE.MeshStandardMaterial({ map: canvas(paintHair), roughness: 0.58, side: THREE.DoubleSide }));
  if (locks.length && HEAD.crop === 1 && !HEAD.scarf && !HEAD.waves && !HEAD.swept && HEAD.tied === null)
    add(fuse(locks), new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xb4b4b4, roughness: 0.6 }));
  if (HEAD.swept) add(sweptTop(HEAD.hair), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  if (!HEAD.scarf && !HEAD.waves) add(fuse(ears), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  if (HEAD.long)
    add(longHair(), new THREE.MeshStandardMaterial({ color: new THREE.Color(HEAD.hair).multiplyScalar(1.5), roughness: 0.5 }));
  if (HEAD.waves)
    add(wavyCap(HEAD.hair, HEAD.tips, HEAD.comb), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  if (HEAD.tied !== null) {
    add(tiedHair(HEAD.hair, HEAD.tips), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }));
    const band = new THREE.TorusGeometry(0.0165, 0.0075, 10, 24).rotateX(0.78).translate(TIE[0], TIE[1] + 0.008, TIE[2] - 0.008);
    add(band, new THREE.MeshStandardMaterial({ color: HEAD.tied, roughness: 0.85 }));
    const rings = [-1, 1].map((s) => part(new THREE.TorusGeometry(0.0075, 0.0011, 8, 24), 0xe0b860, { p: [s * 0.0925, 0.06, -0.001], r: [0, Math.PI / 2 - s * 0.3, 0] })); // prettier-ignore
    add(fuse(rings), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.8 }));
  }
  if (HEAD.scarf) add(scarfGeo(), new THREE.MeshStandardMaterial({ color: HEAD.scarf, roughness: 0.85 }));
  root.scale.set(...HEAD.shape);
  return root;
}

/** Shoulder-length hair with combed strands. */
function longHair() {
  return mesh(
    (x, y, z) => {
      const a = Math.atan2(x, -z),
        groove = 0.0016 * Math.sin(a * 46 + y * 22) + 0.0012 * Math.sin(a * 83 - y * 30);
      let d =
        smin(
          ellipsoid(x, y, z, 0, 0.135, -0.018, 0.1035, 0.128, 0.112),
          smax(ellipsoid(x, y, z, 0, 0.03, -0.045, 0.112, 0.2, 0.082), -0.115 - y, 0.03),
          0.03,
        ) + groove;
      const face = ellipsoid(x, y, z, 0, 0.07, 0.11, 0.0735 - 0.01 * Math.max(0, (y - 0.12) / 0.08), 0.118, 0.12);
      d = smax(d, -face, 0.014);
      return d;
    },
    [-0.14, -0.15, -0.16],
    [0.14, 0.28, 0.12],
    0.0085,
    { walk: 3 },
  );
}
/** Headscarf: close over the crown, folded at the neck. */
function scarfGeo() {
  return mesh(
    (x, y, z) => {
      const fold = 0.0035 * Math.sin(y * 70 + Math.abs(x) * 55 + z * 20) * Math.min(1, Math.max(0, (0.1 - y) / 0.08));
      let d = smin(
        ellipsoid(x, y, z, 0, 0.116, -0.008, 0.113, 0.152, 0.13),
        limb(x, y, z, [0, 0.0, -0.012], [0, -0.085, 0], 0.083, 0.125, 0.85),
        0.05,
      );
      d = smin(d, ellipsoid(x, y, z, 0, 0.035, 0.022, 0.1, 0.085, 0.098), 0.03);
      d = smin(d, limb(x, y, z, [0.02, -0.05, 0.085], [-0.05, -0.14, 0.1], 0.035, 0.03, 0.6), 0.03) + fold;
      return smax(d, -ellipsoid(x, y, z, 0, 0.098, 0.16, 0.064, 0.09, 0.14), 0.006);
    },
    [-0.17, -0.2, -0.15],
    [0.17, 0.3, 0.16],
    0.0085,
    { walk: 3 },
  );
}
/** A small cast of faces shared by everyone on the street. */
const CAST = [
    { skin: '#d9a07f', hair: '#2a1d16', beard: 0, shape: [0.98, 1, 1] },
    { skin: '#c98e6c', hair: '#15110f', beard: 0.75, shape: [1.02, 0.99, 1] },
    { skin: '#dfae90', hair: '#7d7872', beard: 0.35, shape: [1, 1.01, 1] },
    { skin: '#e3b296', hair: '#4a3322', beard: 0, shape: [0.97, 1.02, 0.98] },
    {
      skin: '#e6b79c',
      hair: '#2b1a13',
      long: true,
      beard: 0,
      lips: ['#a8504c', '#c06d66'],
      brow: 0.6,
      lash: 4,
      shape: [0.94, 0.97, 0.96],
    },
    {
      skin: '#dba788',
      hair: '#6a4526',
      long: true,
      beard: 0,
      lips: ['#b0625a', '#c67c72'],
      brow: 0.6,
      lash: 4,
      shape: [0.93, 0.98, 0.95],
    },
    {
      skin: '#dfac8e',
      hair: '#2b1a13',
      scarf: 0x7d9aa8,
      beard: 0,
      lips: ['#ad655c', '#c07c72'],
      brow: 0.65,
      lash: 2,
      shape: [0.94, 0.97, 0.96],
    },
  ],
  made = new Map();
export const MEN = [0, 1, 2, 3],
  WOMEN = [4, 5],
  VEILED = 6;
export function face(i, scarf) {
  const k = `${i}|${scarf ?? ''}`;
  if (!made.has(k)) made.set(k, heroHead({ res: 0.5, locks: 260, ...CAST[i], ...(scarf ? { scarf } : {}) }));
  const g = made.get(k).clone();
  return { head: g, skin: CAST[i].skin };
}
