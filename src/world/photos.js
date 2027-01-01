import * as THREE from 'three';
import { HANDHELD, once } from '../core/device.js';

/**
 * PHOTOS. CC0 photo textures and skies from Poly Haven and ambientCG, listed in
 * assets/SOURCES.md. Everything is loaded once, before the world is built.
 */
const DIR = new URL('../../assets/', import.meta.url).href;
const MATS = ['asphalt', 'walk', 'plaza', 'path', 'earth', 'lawn', 'rooftile', 'wood', 'bark', 'office1', 'office2'],
  LEAVES = ['leaf', 'hedge', 'fir', 'blade'];
const mats = {},
  walls = {},
  skies = {},
  cut = {};
export let info = null;
const blob = async (f) => {
  const r = await fetch(DIR + f);
  if (!r.ok) throw new Error(`Missing ${f}`);
  return r.blob();
};
const RAW = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
const tex = async (f, srgb = false) => {
  let b = await createImageBitmap(await blob(f), { imageOrientation: 'flipY', ...RAW });
  if (HANDHELD && b.width > 512) {
    const size = { resizeWidth: b.width / 2, resizeHeight: b.height / 2, resizeQuality: 'medium' },
      small = await createImageBitmap(b, { ...size, ...RAW });
    b.close();
    b = small;
  }
  const t = once(new THREE.Texture(b));
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
/** RGBE bytes to the packed float format the graphics chip filters by itself. */
async function sky(name) {
  const b = new Uint8Array(await (await blob(`sky_${name}.rgbe`)).arrayBuffer()),
    { w, h } = info.sky[name],
    out = new Uint32Array(w * h);
  for (let i = 0, q = 0; i < out.length; i++, q += 4)
    out[i] = (b[q] << 1) | (b[q + 1] << 10) | (b[q + 2] << 19) | (Math.max(0, Math.min(31, b[q + 3] - 113)) << 27);
  const t = once(new THREE.DataTexture(out, w, h, THREE.RGBFormat, THREE.UnsignedInt5999Type));
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export async function loadPhotos() {
  info = JSON.parse(await (await blob('info.json')).text());
  const jobs = [];
  for (const k of MATS)
    jobs.push(
      Promise.all([tex(`${k}_c.jpg`, true), tex(`${k}_n.jpg`), tex(`${k}_r.jpg`)]).then(([map, normalMap, r]) => {
        mats[k] = { map, normalMap, roughnessMap: r };
      }),
    );
  for (const k of ['office1', 'office2'])
    jobs.push(
      tex(`${k}_e.jpg`, true).then((t) => {
        mats[`${k}_e`] = t;
      }),
    );
  for (const k of ['plaster', 'concrete'])
    jobs.push(
      tex(`wall_${k}.png`).then((t) => {
        walls[k] = t;
      }),
    );
  for (const k of ['day', 'gold'])
    jobs.push(
      sky(k).then((t) => {
        skies[k] = t;
      }),
    );
  for (const k of LEAVES)
    jobs.push(
      blob(`leaves_${k}.webp`)
        .then(createImageBitmap)
        .then((b) => {
          cut[k] = b;
        }),
    );
  await Promise.all(jobs);
}
/** Colour, normal and roughness maps of one surface. */
export const surface = (k) => ({ ...mats[k] });
export const officeLights = (k) => mats[`${k}_e`];
export const wallTex = (k) => walls[k] ?? walls.plaster;
export const skyTex = (k) => skies[k];
/** Colour factor that brings a photo to a wanted average (linear), keeping `keep` of its own hue. */
export function tone(k, want, keep = 0.5) {
  const m = info.mean[k],
    l = (m[0] + m[1] + m[2]) / 3;
  return new THREE.Color(...m.map((v, i) => want[i] / (v * (1 - keep) + l * keep)));
}

const GRID = { leaf: [3, 3], hedge: [3, 2], blade: [9, 1] },
  FIR = [
    [0.18, 0.03, 0.52, 0.27],
    [0.0, 0.3, 0.85, 0.32],
    [0.0, 0.62, 0.92, 0.36],
  ];
let bag = null;
/** Cut-out photos of single leaves, each in three shades. Base at the bottom, tip up. */
export function sprites(kind) {
  bag ??= {};
  if (bag[kind]) return bag[kind];
  const b = cut[kind],
    S = b.width,
    out = [],
    rects =
      kind === 'fir'
        ? FIR
        : Array.from({ length: GRID[kind][0] * GRID[kind][1] }, (_, i) => {
            const [c, r] = GRID[kind];
            return [(i % c) / c, Math.floor(i / c) / r, 1 / c, 1 / r];
          });
  for (const [x, y, w, h] of rects) {
    // Trim to what is opaque
    const c = document.createElement('canvas');
    c.width = Math.round(w * S);
    c.height = Math.round(h * S);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(b, -x * S, -y * S);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width,
      x1 = 0,
      y0 = c.height,
      y1 = 0;
    for (let j = 0; j < c.height; j++)
      for (let i = 0; i < c.width; i++)
        if (d[(j * c.width + i) * 4 + 3] > 120) {
          if (i < x0) x0 = i;
          if (i > x1) x1 = i;
          if (j < y0) y0 = j;
          if (j > y1) y1 = j;
        }
    for (const shade of [0, 0.22, 0.42]) {
      const q = document.createElement('canvas');
      q.width = Math.max(1, x1 - x0);
      q.height = Math.max(1, y1 - y0);
      const e = q.getContext('2d');
      e.drawImage(c, -x0, -y0);
      if (shade) {
        e.globalCompositeOperation = 'source-atop';
        e.fillStyle = `rgba(14,26,8,${shade})`;
        e.fillRect(0, 0, q.width, q.height);
      }
      out.push(q);
    }
  }
  return (bag[kind] = out);
}
