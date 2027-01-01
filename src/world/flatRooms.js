import * as THREE from 'three';
import { box, cyl, soft, ball, pill } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { rng } from '../core/mathx.js';
import { FLAT, FLAT_SPOTS } from './flat.js';
import { surface, tone } from './photos.js';
import * as S from './signs.js';

const { PI } = Math,
  std = (o) => new THREE.MeshStandardMaterial(o),
  DARK = 0x24292d,
  WALL = 0xeae6dd,
  OAK = 0x9a7350,
  STEEL = 0xc3c8ca;

/** Brown marble with pale veins, as in the bathrooms of the letting photos. */
const marble = () =>
  S.draw(
    512,
    512,
    (g) => {
      const r = rng(12);
      g.fillStyle = '#6f5140';
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = r() < 0.5 ? `rgba(214,184,150,${0.05 + r() * 0.2})` : `rgba(46,28,20,${0.06 + r() * 0.16})`;
        g.lineWidth = 0.6 + r() * 5;
        let x = r() * 512,
          y = -20;
        g.beginPath();
        g.moveTo(x, y);
        while (y < 530) {
          x += (r() - 0.42) * 46;
          y += 18 + r() * 30;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = 'rgba(30,20,14,.55)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, 512, 512);
    },
    { repeat: true },
  );
const tiles = () =>
  S.draw(
    256,
    256,
    (g) => {
      const r = rng(5);
      g.fillStyle = '#b9b6ad';
      g.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 8; j++)
        for (let i = -1; i < 4; i++) {
          g.fillStyle = `hsl(165 ${14 + r() * 8}% ${62 + r() * 10}%)`;
          g.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * 32 + 1.5, 61, 29);
        }
    },
    { repeat: true },
  );
/** A framed print: the towers at dusk, or the Bosphorus. */
const print = (k) =>
  S.draw(384, 512, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 512);
    (k ? ['#f3d9a8', '#e08b5a', '#5b4a6e'] : ['#173042', '#3f7f86', '#efd9ae']).forEach((c, i) => s.addColorStop(i / 2, c));
    g.fillStyle = s;
    g.fillRect(0, 0, 384, 512);
    g.fillStyle = k ? '#fff1cf' : '#f6e7c4';
    g.beginPath();
    g.arc(k ? 280 : 96, k ? 120 : 110, 38, 0, 7);
    g.fill();
    g.fillStyle = k ? '#2a2338' : '#10222c';
    if (k)
      for (const [x, w, h] of [
        [30, 60, 300],
        [112, 54, 360],
        [188, 70, 260],
        [280, 66, 330],
      ])
        g.fillRect(x, 512 - h, w, h);
    else {
      g.fillRect(0, 400, 384, 112);
      g.fillRect(70, 170, 16, 240);
      g.fillRect(298, 170, 16, 240);
      g.strokeStyle = '#10222c';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, 300);
      g.quadraticCurveTo(50, 280, 78, 176);
      g.quadraticCurveTo(192, 440, 306, 176);
      g.quadraticCurveTo(340, 280, 384, 300);
      g.moveTo(0, 372);
      g.lineTo(384, 372);
      g.stroke();
    }
  });

/**
 * Walls, and everything that stands in the flat from the start: hall, bathroom, study, bedroom, kitchen, living room, terrace.
 * All invented. flat: gives `root` and `collider(x, z, w, d, h)`. Returns the parts that move or switch.
 */
export function buildRooms(flat) {
  const { W, D, T, H } = FLAT,
    matt = new Kit(),
    cloth = new Kit(),
    gloss = new Kit(),
    { root } = flat,
    hit = (...a) => flat.collider(...a);
  const wood = surface('wood');
  const parquet = std({ ...wood, color: tone('wood', [0.3, 0.2, 0.12], 0.5) }),
    decking = std({ ...wood, color: tone('wood', [0.2, 0.13, 0.09], 0.5) }),
    stone = std({ map: marble(), roughness: 0.28 }),
    splash = std({ map: tiles(), roughness: 0.3 }),
    top = std({ color: 0xe4e0d7, roughness: 0.25 }),
    clear = std({ color: 0xbfd6d6, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.13, depthWrite: false }),
    sheer = std({ color: 0xf6f2e8, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    bulb = new THREE.MeshBasicMaterial({ color: 0xffffff }),
    glow = new THREE.Color(0xffe2b8);

  // ---- Shell ----
  const floor = (x0, z0, x1, z1, mat, tile, y = 0) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / tile, (uv.getY(i) * (z1 - z0)) / tile);
    matt.add(mat, g, [(x0 + x1) / 2, y, (z0 + z1) / 2]);
  };
  floor(-W, -D, W, D, parquet, 2.5);
  floor(-W, -D, -3.6, -3.1, stone, 1.2, 0.006);
  floor(-W - 0.2, D, W + 0.2, T + 0.1, decking, 2.5, 0.002);
  const roof = [0, H + 0.1, 0.2];
  matt.add(
    std({ color: 0xf4f1ea, roughness: 0.95, emissive: 0xfff4e2, emissiveIntensity: 0.16 }),
    box(W * 2 + 0.5, 0.2, D * 2 + 1.1),
    roof,
  );
  matt.c(box(W * 2 + 0.7, 0.34, D * 2 + 1.3), 0xb9b3a6, [0, H + 0.36, 0.2]);
  /** A wall from a to b along one axis, h high, standing at y; it also stops you unless it is a lintel. */
  const wall = (x0, z0, x1, z1, { y = 0, h = H, t = 0.12, color = WALL } = {}) => {
    const w = Math.max(t, x1 - x0),
      d = Math.max(t, z1 - z0),
      c = [(x0 + x1) / 2, (z0 + z1) / 2];
    matt.c(box(w, h, d), color, [c[0], y + h / 2, c[1]]);
    if (y) return;
    hit(c[0], c[1], w, d, H + 1);
    matt.c(box(w + 0.03, 0.09, d + 0.03), 0xf7f5f0, [c[0], 0.045, c[1]]);
  };
  const door = 2.15;
  wall(-W, -D, W, -D);
  wall(-W, -D, -W, D);
  wall(-3.6, -D, -3.6, -3.1);
  wall(-W, -3.1, -4.75, -3.1);
  wall(-3.8, -3.1, -3.6, -3.1);
  wall(-4.75, -3.1, -3.8, -3.1, { y: door, h: H - door });
  wall(1.6, -D, 1.6, -3.4);
  wall(1.6, -2.4, 1.6, -1.2);
  wall(1.6, -3.4, 1.6, -2.4, { y: door, h: H - door });
  wall(1.6, -1.2, W, -1.2);
  // thicker stops behind the thin outer walls: nobody runs through them
  hit(0, -D - 0.45, W * 2 + 2, 0.9, H + 1);
  hit(-W - 0.45, 2.6, 0.9, D * 2 + 7, H + 1);
  hit(W + 0.45, 2.6, 0.9, D * 2 + 7, H + 1);
  hit(0, T + 0.45, W * 2 + 2, 0.9, H + 1);
  for (const [x0, x1] of [
    [-W, -1],
    [1.4, W],
  ])
    hit((x0 + x1) / 2, D, x1 - x0, 0.14, H + 1);
  const ground = hit(0, (T - D) / 2, W * 2 + 1.4, D + T + 1, 0);
  ground.h = FLAT.y;
  // Window walls: east side and towards the terrace, with the sliding door pushed open
  const pane = (x, z, l, yaw) => {
    gloss.add(clear, box(l, H - 0.35, 0.02), [x, (H - 0.3) / 2 + 0.05, z], [0, yaw, 0]);
    for (const s of [-1, 1])
      gloss.c(box(0.07, H - 0.28, 0.09), DARK, [
        x + (Math.cos(yaw) * s * l) / 2,
        (H - 0.28) / 2,
        z - (Math.sin(yaw) * s * l) / 2,
      ]);
    gloss.c(box(l, 0.06, 0.1), DARK, [x, 0.03, z], [0, yaw, 0]);
  };
  for (const [x, l] of [
    [-6.5, 2.2],
    [-4.3, 2.2],
    [-2.1, 2.2],
    [2.45, 2.1],
    [4.55, 2.1],
    [6.6, 2],
  ])
    pane(x, D, l, 0);
  pane(-2, D + 0.13, 2.1, 0);
  for (let i = 0; i < 6; i++) pane(W, -D + 1.03 + i * 2.067, 2.067, PI / 2);
  matt.c(box(W * 2, 0.32, 0.16), WALL, [0, H - 0.14, D]);
  matt.c(box(0.16, 0.32, D * 2), WALL, [W, H - 0.14, 0]);
  const fold = (x, z, l, yaw) => {
    const g = new THREE.PlaneGeometry(l, H - 0.35, Math.round(l * 26), 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 34) * 0.035);
    g.computeVertexNormals();
    cloth.add(sheer, g, [x, (H - 0.35) / 2 + 0.03, z], [0, yaw, 0]);
  };
  fold(6.75, D - 0.16, 1.3, 0);
  fold(1.95, D - 0.16, 0.9, 0);
  fold(-7, D - 0.16, 0.9, 0);
  fold(W - 0.16, -5.5, 1.2, PI / 2);
  fold(W - 0.16, -1.8, 1, PI / 2);
  fold(W - 0.16, 0, 1.2, PI / 2);

  const pictures = [
    [-2.1, 1.95, -D + 0.085, 0, 1, 0.75],
    [-6.3, 1.6, -3.1 + 0.085, 0, 0, 0.62],
    [1.6 - 0.085, 1.6, -4.7, -PI / 2, 0, 0.7],
  ];
  for (const [x, y, z, yaw, k, w] of pictures) {
    matt.c(box(w + 0.08, w * 1.33 + 0.08, 0.03), 0x1c1f21, [x, y, z], [0, yaw, 0]);
    matt.add(
      std({ map: print(k), roughness: 0.8 }),
      new THREE.PlaneGeometry(w, w * 1.33),
      [x + Math.sin(yaw) * 0.018, y, z + Math.cos(yaw) * 0.018],
      [0, yaw, 0],
    );
  }

  // ---- Hall ----
  const dz = FLAT_SPOTS.door[1];
  matt.c(box(0.06, 2.1, 1), 0x6b4a30, [-W + 0.08, 1.05, dz]);
  for (const s of [-1, 1]) matt.c(box(0.1, 2.2, 0.08), DARK, [-W + 0.09, 1.1, dz + s * 0.54]);
  matt.c(box(0.1, 0.08, 1.16), DARK, [-W + 0.09, 2.16, dz]);
  gloss.c(ball(0.035, 14), STEEL, [-W + 0.15, 1.05, dz + 0.38]);
  cloth.c(soft(0.6, 0.02, 0.95, 0.008), 0x53483d, [-W + 0.55, 0.012, dz]);
  matt.c(box(0.34, 0.5, 1), OAK, [-W + 0.24, 0.25, -0.55]);
  for (const [z, c] of [
    [-0.85, 0xe9ecee],
    [-0.5, 0x2b2b2d],
  ])
    for (const o of [0, 0.13]) cloth.c(soft(0.26, 0.09, 0.1, 0.035), c, [-W + 0.27, 0.55, z + o]);
  hit(-W + 0.24, -0.55, 0.36, 1, 0.55);
  matt.c(box(0.03, 0.09, 1), OAK, [-W + 0.08, 1.75, -0.55]);
  cloth.c(soft(0.14, 0.85, 0.42, 0.06), 0x2f4a52, [-W + 0.17, 1.32, -0.8]);
  cloth.c(soft(0.12, 0.7, 0.36, 0.05), 0x8a5a3a, [-W + 0.16, 1.4, -0.3]);

  // ---- Bathroom ----
  const clad = (x, z, l, yaw) => matt.add(stone, skin(l, H - 0.02, 0.02, 1.2), [x, H / 2, z], [0, yaw, 0]);
  clad(-5.6, -D + 0.075, 3.9, 0);
  clad(-W + 0.075, -4.65, 3, PI / 2);
  clad(-3.675, -4.65, 3, PI / 2);
  gloss.add(clear, box(1.35, 2, 0.02), [-6.85, 1.03, -4.72]);
  gloss.c(box(1.35, 0.03, 0.04), STEEL, [-6.85, 2.04, -4.72]);
  hit(-6.85, -4.72, 1.35, 0.08, 2.1);
  matt.c(box(1.36, 0.05, 1.36), 0xf1efe9, [-6.85, 0.03, -5.42]);
  gloss.c(cyl(0.016, 0.016, 1.3, 14), STEEL, [-W + 0.14, 1.5, -5.42]);
  gloss.c(cyl(0.016, 0.016, 0.5, 14).rotateZ(PI / 2), STEEL, [-W + 0.38, 2.15, -5.42]);
  gloss.c(cyl(0.14, 0.14, 0.025, 30), STEEL, [-W + 0.62, 2.13, -5.42]);
  matt.c(box(1.25, 0.5, 0.48), OAK, [-4.75, 0.55, -D + 0.33]);
  matt.add(top, soft(1.3, 0.05, 0.52, 0.015), [-4.75, 0.83, -D + 0.34]);
  gloss.c(cyl(0.21, 0.16, 0.12, 36), 0xffffff, [-4.75, 0.91, -D + 0.36]);
  gloss.c(cyl(0.19, 0.19, 0.005, 36), 0xc9dbe0, [-4.75, 0.965, -D + 0.36]);
  gloss.c(cyl(0.014, 0.014, 0.26, 12), STEEL, [-4.75, 1, -D + 0.13]);
  gloss.c(cyl(0.012, 0.012, 0.16, 12).rotateX(PI / 2), STEEL, [-4.75, 1.13, -D + 0.2]);
  for (const [x, c] of [
    [-4.34, 0xe8f0ee],
    [-4.25, 0xd98b5a],
  ])
    gloss.c(cyl(0.03, 0.03, 0.14, 18), c, [x, 0.93, -D + 0.3]);
  hit(-4.75, -D + 0.33, 1.3, 0.55, 0.9);
  const mirror = std({ color: 0xa9b3b4, roughness: 0.34, metalness: 0.85 });
  gloss.add(bulb, soft(1.06, 0.86, 0.02, 0.008), [-4.75, 1.65, -D + 0.1]);
  gloss.add(mirror, soft(1, 0.8, 0.02, 0.008), [-4.75, 1.65, -D + 0.115]);
  gloss.c(soft(0.5, 0.4, 0.37, 0.12), 0xfafafa, [-W + 0.42, 0.24, -3.85]);
  gloss.c(soft(0.44, 0.05, 0.38, 0.02), 0xffffff, [-W + 0.44, 0.46, -3.85]);
  gloss.c(soft(0.17, 0.75, 0.4, 0.04), 0xfafafa, [-W + 0.17, 0.5, -3.85]);
  hit(-W + 0.36, -3.85, 0.66, 0.42, 0.8);
  gloss.c(cyl(0.012, 0.012, 0.6, 12).rotateX(PI / 2), STEEL, [-3.72, 1.35, -4.3]);
  cloth.c(soft(0.03, 0.62, 0.44, 0.012), 0x2f6f78, [-3.73, 1.06, -4.3]);
  cloth.c(soft(0.8, 0.025, 0.5, 0.01), 0xe6e0d2, [-4.75, 0.016, -5.1]);

  // ---- Study: desk with one screen; more screens come from the shop ----
  const dx = FLAT_SPOTS.desk[0];
  matt.c(box(2.3, 0.045, 0.75), OAK, [dx, 0.74, -D + 0.48]);
  for (const s of [-1, 1]) for (const z of [0.16, 0.8]) matt.c(box(0.05, 0.72, 0.05), DARK, [dx + s * 1.08, 0.36, -D + z]);
  matt.c(box(0.42, 0.55, 0.55), 0xe2ddd2, [dx + 0.82, 0.3, -D + 0.45]);
  hit(dx, -D + 0.48, 2.3, 0.78, 0.8);
  gloss.c(soft(0.68, 0.4, 0.03, 0.01), 0x101315, [dx, 1.06, -D + 0.3]);
  gloss.c(box(0.05, 0.16, 0.03), 0x101315, [dx, 0.83, -D + 0.27]);
  gloss.c(box(0.26, 0.012, 0.2), 0x101315, [dx, 0.768, -D + 0.3]);
  gloss.c(soft(0.44, 0.02, 0.14, 0.008), 0x1c2124, [dx, 0.775, -D + 0.66]);
  gloss.c(soft(0.06, 0.03, 0.1, 0.012), 0x1c2124, [dx + 0.34, 0.778, -D + 0.66]);
  gloss.add(new THREE.MeshBasicMaterial({ color: 0x128a75 }), box(0.62, 0.35, 0.01), [dx, 1.06, -D + 0.32]);
  matt.c(soft(0.5, 0.08, 0.48, 0.035), 0x2b3134, [dx, 0.47, -D + 1.15]);
  matt.c(soft(0.46, 0.6, 0.08, 0.035), 0x2b3134, [dx, 0.84, -D + 1.42], [0.1, 0, 0]);
  gloss.c(cyl(0.03, 0.03, 0.4, 14), STEEL, [dx, 0.25, -D + 1.15]);
  for (let i = 0; i < 5; i++)
    gloss.c(
      box(0.3, 0.03, 0.05),
      DARK,
      [dx + Math.cos(i * 1.257) * 0.15, 0.06, -D + 1.15 - Math.sin(i * 1.257) * 0.15],
      [0, i * 1.257, 0],
    );

  // ---- Bedroom ----
  const bx = FLAT_SPOTS.bed[0];
  cloth.c(soft(1.9, 0.28, 2.15, 0.04), 0x5a4330, [bx, 0.2, -5.02]);
  cloth.c(soft(2.1, 1.05, 0.12, 0.05), 0x8d8375, [bx, 0.6, -D + 0.13]);
  cloth.c(soft(1.8, 0.24, 2.05, 0.1), 0xf3f1ec, [bx, 0.45, -5]);
  cloth.c(soft(1.88, 0.14, 1.35, 0.06), 0x2f5d66, [bx, 0.55, -4.62]);
  cloth.c(soft(1.9, 0.07, 0.5, 0.03), 0xd9963f, [bx, 0.635, -4.25]);
  for (const s of [-1, 1]) {
    cloth.c(soft(0.74, 0.17, 0.44, 0.08), 0xffffff, [bx + s * 0.44, 0.63, -5.72], [0.3, 0, 0]);
    matt.c(box(0.46, 0.44, 0.4), OAK, [bx + s * 1.28, 0.24, -D + 0.3]);
    gloss.c(cyl(0.02, 0.05, 0.22, 16), STEEL, [bx + s * 1.28, 0.57, -D + 0.3]);
    cloth.c(cyl(0.1, 0.14, 0.18, 28), 0xf0e4cb, [bx + s * 1.28, 0.76, -D + 0.3]);
    gloss.add(bulb, cyl(0.12, 0.12, 0.01, 24), [bx + s * 1.28, 0.665, -D + 0.3]);
  }
  hit(bx, -5.05, 3.1, 2.25, 0.7);
  cloth.c(soft(2.9, 0.02, 1.3, 0.008), 0xcfc4b0, [bx, 0.012, -3.3]);
  for (let i = 0; i < 3; i++) {
    matt.c(box(0.6, 2.35, 0.78), 0xe7e2d8, [2, 1.18, -5.75 + i * 0.8]);
    gloss.c(box(0.02, 0.5, 0.025), DARK, [2.32, 1.15, -5.45 + i * 0.8]);
  }
  hit(2, -4.95, 0.64, 2.4, 2.4);

  // ---- Kitchen along the west wall, island with stools ----
  const kx = -W + 0.38,
    sz = FLAT_SPOTS.water[1];
  matt.c(box(0.6, 0.86, 4.35), 0x35474b, [kx, 0.45, 3.68]);
  matt.add(top, soft(0.68, 0.05, 4.4, 0.012), [kx + 0.02, 0.9, 3.68]);
  matt.add(splash, skin(4.35, 0.62, 0.02, 0.8), [-W + 0.075, 1.24, 3.68], [0, PI / 2, 0]);
  matt.c(box(0.36, 0.72, 4.35), 0xe9e5db, [-W + 0.25, 1.95, 3.68]);
  for (let i = 0; i < 7; i++) {
    const z = 1.52 + i * 0.62;
    matt.c(box(0.012, 0.8, 0.008), 0x1d2628, [kx + 0.306, 0.45, z]);
    matt.c(box(0.012, 0.7, 0.008), 0xb4afa3, [-W + 0.436, 1.95, z]);
    if (i) gloss.c(box(0.015, 0.02, 0.22), STEEL, [kx + 0.315, 0.8, z - 0.31]);
  }
  gloss.add(bulb, box(0.03, 0.012, 4.1), [-W + 0.34, 1.585, 3.68]);
  hit(kx, 3.68, 0.68, 4.4, 0.93);
  gloss.c(soft(0.68, 2.05, 0.78, 0.03), 0xbfc5c7, [-W + 0.42, 1.03, FLAT_SPOTS.fridge[1]]);
  gloss.c(box(0.01, 0.012, 0.76), 0x6b7173, [-W + 0.765, 1.32, FLAT_SPOTS.fridge[1]]);
  for (const [y, h] of [
    [1.62, 0.4],
    [0.9, 0.6],
  ])
    gloss.c(box(0.03, h, 0.025), 0x8b9193, [-W + 0.79, y, FLAT_SPOTS.fridge[1] + 0.3]);
  hit(-W + 0.42, FLAT_SPOTS.fridge[1], 0.72, 0.8, 2.1);
  // sink and tap
  gloss.c(box(0.4, 0.012, 0.52), 0x9aa1a3, [kx + 0.02, 0.921, sz]);
  gloss.c(box(0.33, 0.012, 0.45), 0x4f5557, [kx + 0.02, 0.924, sz]);
  gloss.c(cyl(0.018, 0.022, 0.3, 14), STEEL, [-W + 0.17, 1.06, sz]);
  gloss.c(new THREE.TorusGeometry(0.09, 0.014, 12, 30, PI), STEEL, [-W + 0.26, 1.21, sz]);
  const ty = FLAT_SPOTS.toast[1];
  gloss.c(soft(0.2, 0.2, 0.34, 0.05), 0xc9c4b6, [-W + 0.32, 1.03, ty]);
  for (const s of [-0.04, 0.04]) matt.c(box(0.022, 0.01, 0.25), 0x1a1d1f, [-W + 0.32 + s, 1.131, ty]);
  matt.c(soft(0.24, 0.05, 0.34, 0.02), 0xb68350, [-W + 0.5, 0.95, ty - 0.45]);
  matt.c(soft(0.1, 0.1, 0.2, 0.045), 0xc98f4f, [-W + 0.5, 1.02, ty - 0.45]);
  const kz = FLAT_SPOTS.kettle[1];
  gloss.c(box(0.5, 0.008, 0.58), 0x15181a, [kx + 0.02, 0.929, kz]);
  for (const [a, b] of [
    [-0.11, -0.14],
    [0.11, 0.14],
  ])
    gloss.c(new THREE.TorusGeometry(0.085, 0.004, 8, 32).rotateX(PI / 2), 0x8b2a22, [kx + a + 0.02, 0.935, kz + b]);
  // a Turkish double teapot
  gloss.c(cyl(0.1, 0.11, 0.14, 32), STEEL, [kx + 0.13, 1.005, kz + 0.14]);
  gloss.c(cyl(0.06, 0.08, 0.1, 32), STEEL, [kx + 0.13, 1.13, kz + 0.14]);
  gloss.c(ball(0.016, 12), DARK, [kx + 0.13, 1.2, kz + 0.14]);
  for (const [y, r] of [
    [1.01, 0.07],
    [1.13, 0.05],
  ])
    gloss.c(new THREE.TorusGeometry(r, 0.011, 10, 24, PI), DARK, [kx + 0.13, y, kz + 0.23], [0, -PI / 2, -PI / 2]);
  matt.c(box(0.85, 0.9, 2.2), 0x35474b, [-5.1, 0.45, 3.2]);
  matt.add(top, soft(1.05, 0.06, 2.4, 0.015), [-5.04, 0.93, 3.2]);
  hit(-5.1, 3.2, 1, 2.35, 0.96);
  for (const z of [2.6, 3.8]) {
    cloth.c(cyl(0.18, 0.18, 0.06, 26), 0xb98a4f, [-4.25, 0.68, z]);
    gloss.c(cyl(0.025, 0.025, 0.66, 14), DARK, [-4.25, 0.33, z]);
    gloss.c(cyl(0.19, 0.2, 0.02, 26), DARK, [-4.25, 0.012, z]);
    hit(-4.25, z, 0.3, 0.3, 0.7);
  }
  matt.c(cyl(0.17, 0.1, 0.08, 30), 0xe9e4d8, [-5, 1, 2.6]);
  for (let i = 0; i < 5; i++)
    matt.c(ball(0.045, 16), [0xc8402f, 0xe3a23c, 0x7fa64a][i % 3], [
      -5 + Math.cos(i * 1.3) * 0.08,
      1.07,
      2.6 + Math.sin(i * 1.3) * 0.08,
    ]);
  const pendant = (x, z, y) => {
    gloss.c(cyl(0.006, 0.006, H - y, 6), DARK, [x, (H + y) / 2, z]);
    matt.c(cyl(0.05, 0.17, 0.17, 30), 0x26383c, [x, y, z]);
    gloss.add(bulb, cyl(0.15, 0.15, 0.012, 28), [x, y - 0.08, z]);
  };
  for (const z of [2.5, 3.9]) pendant(-5.05, z, 1.95);

  // ---- Dining ----
  matt.c(soft(1.9, 0.05, 0.95, 0.018), OAK, [-2.4, 0.74, 3.4]);
  for (const x of [-3.15, -1.65]) for (const z of [3.06, 3.74]) matt.c(box(0.06, 0.72, 0.06), DARK, [x, 0.36, z]);
  hit(-2.4, 3.4, 1.9, 0.95, 0.78);
  for (const x of [-2.9, -1.9])
    for (const s of [-1, 1]) {
      const z = 3.4 + s * 0.97;
      cloth.c(soft(0.44, 0.06, 0.44, 0.025), 0xb98a4f, [x, 0.46, z]);
      cloth.c(soft(0.42, 0.44, 0.045, 0.02), 0xb98a4f, [x, 0.76, z + s * 0.21], [s * 0.12, 0, 0]);
      for (const a of [-0.18, 0.18])
        for (const b of [-0.18, 0.18]) matt.c(cyl(0.013, 0.013, 0.44, 10), DARK, [x + a, 0.22, z + b]);
    }
  matt.c(cyl(0.07, 0.05, 0.2, 26), 0x2f6f78, [-2.4, 0.86, 3.4]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      k = 0.05 + (i % 3) * 0.03;
    matt.c(
      cyl(0.004, 0.004, 0.24, 6),
      0x4f7f3c,
      [-2.4 + Math.cos(a) * k * 0.6, 1.05, 3.4 + Math.sin(a) * k * 0.6],
      [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25],
    );
    cloth.c(ball(0.032, 12), [0xf0c04a, 0xe78bb0, 0xffffff][i % 3], [
      -2.4 + Math.cos(a) * k * 1.3,
      1.17 + (i % 2) * 0.04,
      3.4 + Math.sin(a) * k * 1.3,
    ]);
  }
  pendant(-2.4, 3.4, 1.9);

  // ---- Living room ----
  matt.c(box(3.4, 0.42, 0.42), 0x35474b, [4.4, 0.32, -0.9]);
  matt.c(box(3.5, 0.04, 0.46), OAK, [4.4, 0.55, -0.89]);
  hit(4.4, -0.9, 3.5, 0.48, 0.58);
  gloss.c(soft(2, 1.14, 0.05, 0.015), 0x0c0e0f, [4.4, 1.5, -1.09]);
  const screen = document.createElement('canvas');
  screen.width = 320;
  screen.height = 180;
  const pic = new THREE.CanvasTexture(screen);
  pic.colorSpace = THREE.SRGBColorSpace;
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.93, 1.08), new THREE.MeshBasicMaterial({ map: pic }));
  tv.position.set(4.4, 1.5, -1.06);
  tv.visible = false;
  root.add(tv);
  matt.c(box(0.48, 0.5, 0.42), OAK, [6.9, 0.27, -0.9]);
  hit(6.9, -0.9, 0.5, 0.46, 0.6);
  gloss.c(soft(0.44, 0.1, 0.36, 0.02), 0x5a3a26, [6.9, 0.57, -0.9]);
  gloss.c(cyl(0.02, 0.02, 0.01, 12), STEEL, [6.9, 0.64, -0.9]);
  const record = new THREE.Mesh(cyl(0.15, 0.15, 0.008, 40), gloss0(0x0e0f10));
  const label = new THREE.Mesh(box(0.08, 0.01, 0.05), gloss0(0xc8402f));
  record.position.set(6.88, 0.632, -0.9);
  record.add(label);
  root.add(record);
  for (const x of [2.85, 5.95]) gloss.c(soft(0.2, 0.34, 0.2, 0.02), 0x17191a, [x, 0.74, -0.9]);
  matt.c(soft(1.2, 0.05, 0.62, 0.02), OAK, [4.4, 0.38, 1.05]);
  for (const x of [-0.5, 0.5])
    for (const z of [-0.22, 0.22]) gloss.c(cyl(0.014, 0.014, 0.36, 10), DARK, [4.4 + x, 0.18, 1.05 + z]);
  hit(4.4, 1.05, 1.2, 0.62, 0.42);
  matt.c(soft(0.3, 0.03, 0.22, 0.008), 0xe7dfcf, [4.1, 0.42, 1.05], [0, 0.3, 0]);
  matt.c(soft(0.28, 0.025, 0.2, 0.008), 0xb3262a, [4.1, 0.446, 1.05], [0, 0.1, 0]);
  const sofa = new Kit();
  sofa.c(soft(2.5, 0.34, 0.9, 0.1), 0xa69a86, [4.4, 0.3, 2.68]);
  sofa.c(soft(2.5, 0.5, 0.24, 0.1), 0x988c78, [4.4, 0.62, 3.05]);
  for (const s of [-1, 1]) sofa.c(soft(0.24, 0.42, 0.9, 0.09), 0x988c78, [4.4 + s * 1.28, 0.46, 2.68]);
  sofa.c(soft(0.42, 0.4, 0.14, 0.06), 0x2f6f78, [5.3, 0.64, 2.84], [0.2, -0.25, 0]);
  const small = sofa.build({ roughness: 0.95 });
  root.add(small);
  hit(4.4, 2.72, 2.8, 0.95, 0.85);
  // armchair, rugs, a big plant by the window
  const arm = (g, c, x, y, z, r = [0, 0, 0]) => {
    const a = 2.3;
    cloth.c(g, c, [2.15 + Math.cos(a) * x + Math.sin(a) * z, y, 1.1 - Math.sin(a) * x + Math.cos(a) * z], [r[0], a, 0]);
  };
  arm(soft(0.72, 0.3, 0.74, 0.1), 0xc07a3a, 0, 0.3, 0);
  arm(soft(0.72, 0.56, 0.2, 0.09), 0xad6c31, 0, 0.66, -0.34, [-0.14, 0, 0]);
  for (const s of [-1, 1]) arm(soft(0.16, 0.4, 0.74, 0.07), 0xad6c31, s * 0.4, 0.42, 0);
  hit(2.15, 1.1, 0.8, 0.8, 0.7);
  cloth.c(soft(3, 0.02, 2.1, 0.008), 0xd8cfbd, [-2.4, 0.012, 3.4]);
  cloth.c(soft(3.4, 0.018, 2.3, 0.008), 0xbcb09a, [4.4, 0.01, 1.1]);
  cloth.c(soft(1, 0.02, 3.4, 0.008), 0x6f5a48, [-4.6, 0.012, -1.3], [0, PI / 2, 0]);
  matt.c(cyl(0.24, 0.19, 0.42, 32), 0xe3ddd0, [-3.55, 0.21, 5.55]);
  matt.c(cyl(0.22, 0.22, 0.02, 32), 0x3b2c20, [-3.55, 0.42, 5.55]);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      t = 0.25 + (i % 4) * 0.16,
      h = 0.75 + (i % 5) * 0.17;
    matt.c(
      cyl(0.007, 0.01, h, 8),
      0x4d6b3a,
      [-3.55 + (Math.sin(a) * t * h) / 2, 0.42 + h / 2, 5.55 + (Math.cos(a) * t * h) / 2],
      [Math.cos(a) * t, 0, -Math.sin(a) * t],
    );
    cloth.c(
      ball(0.15, 14),
      i % 2 ? 0x3f7a45 : 0x356a3e,
      [-3.55 + Math.sin(a) * t * h * 1.1, 0.42 + h, 5.55 + Math.cos(a) * t * h * 1.1],
      [Math.cos(a) * 1.1, a, 0.3],
      { s: [0.75, 0.1, 1.25] },
    );
  }
  hit(-3.55, 5.55, 0.45, 0.45, 1);
  gloss.c(cyl(0.015, 0.015, 1.5, 12), DARK, [2.45, 0.76, 3.5]);
  gloss.c(cyl(0.15, 0.16, 0.025, 28), DARK, [2.45, 0.015, 3.5]);
  cloth.c(cyl(0.17, 0.22, 0.28, 32), 0xf0e4cb, [2.45, 1.6, 3.5]);
  gloss.add(bulb, cyl(0.2, 0.2, 0.01, 28), [2.45, 1.47, 3.5]);
  matt.c(box(0.012, 0.09, 0.14), 0xffffff, [1.53, 1.15, FLAT_SPOTS.lights[1]]);
  matt.c(box(0.012, 0.05, 0.035), 0xd9d6ce, [1.524, 1.15, FLAT_SPOTS.lights[1]]);
  for (const [x, z] of [
    [-5.6, -0.4],
    [-2.4, 0.6],
    [0.4, 0.6],
    [3.4, 0.6],
    [6, 0.6],
    [-0.4, -4.4],
    [3.6, -3.4],
    [6.2, -3.4],
    [-5.6, -4.4],
    [0.4, 4.4],
    [5, 4.4],
  ])
    gloss.add(bulb, cyl(0.07, 0.07, 0.012, 22), [x, H - 0.008, z]);

  // ---- Terrace ----
  const rail = (x, z, l, yaw) => {
    gloss.add(clear, box(l, 1, 0.02), [x, 0.58, z], [0, yaw, 0]);
    gloss.c(box(l, 0.05, 0.07), STEEL, [x, 1.1, z], [0, yaw, 0]);
  };
  rail(0, T, W * 2, 0);
  for (const s of [-1, 1]) rail(s * W, (D + T) / 2, T - D, PI / 2);
  for (const x of [2.7, 4.4]) {
    matt.c(box(0.66, 0.05, 1.25), OAK, [x, 0.28, 8.75]);
    matt.c(box(0.66, 0.05, 0.75), OAK, [x, 0.47, 7.84], [0.6, 0, 0]);
    cloth.c(soft(0.62, 0.08, 1.24, 0.03), 0xf2eee4, [x, 0.34, 8.75]);
    cloth.c(soft(0.62, 0.08, 0.78, 0.03), 0xf2eee4, [x, 0.54, 7.86], [0.6, 0, 0]);
    for (const a of [-0.28, 0.28]) for (const z of [8.2, 9.3]) matt.c(box(0.05, 0.28, 0.05), DARK, [x + a, 0.14, z]);
    hit(x, 8.5, 0.66, 1.9, 0.36);
  }
  matt.c(cyl(0.2, 0.2, 0.03, 28), OAK, [3.55, 0.44, 8.3]);
  gloss.c(cyl(0.02, 0.02, 0.42, 12), DARK, [3.55, 0.22, 8.3]);
  const [tx, tz] = [-5.9, 9.3];
  matt.c(new THREE.CylinderGeometry(1.2, 1.2, 0.76, 48, 1, true), OAK, [tx, 0.38, tz]);
  for (let i = 0; i < 48; i++)
    matt.c(
      box(0.012, 0.76, 0.014),
      0x5d432c,
      [tx + Math.sin(i * 0.1309) * 1.2, 0.38, tz + Math.cos(i * 0.1309) * 1.2],
      [0, i * 0.1309, 0],
    );
  gloss.c(new THREE.TorusGeometry(1.11, 0.1, 14, 60).rotateX(PI / 2), 0xe9e6dd, [tx, 0.76, tz]);
  matt.c(box(0.9, 0.3, 0.45), OAK, [tx + 1.25, 0.15, tz - 0.75], [0, 1.03, 0]);
  const bath = std({ color: 0x59c0cc, roughness: 0.06, transparent: true, opacity: 0.72 });
  bath.userData.own = true;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.06, 48).rotateX(-PI / 2), bath);
  pool.position.set(tx, 0.66, tz);
  root.add(pool);
  hit(tx, tz, 2.15, 2.15, 0.8);
  // planters along the front edge
  const r = rng(77);
  for (const x of [-2.6, 0.2, 3]) {
    matt.c(box(2.1, 0.5, 0.42), 0x6c675e, [x, 0.25, T - 0.35]);
    matt.c(box(2, 0.04, 0.34), 0x3b2c20, [x, 0.49, T - 0.35]);
    hit(x, T - 0.35, 2.1, 0.45, 0.6);
    for (let i = 0; i < 44; i++) {
      const a = x + (r() - 0.5) * 1.9,
        b = T - 0.35 + (r() - 0.5) * 0.26,
        h = 0.2 + r() * 0.22;
      cloth.c(
        pill(0.022, h, 6),
        r() < 0.5 ? 0x5f8f4a : 0x477a3e,
        [a, 0.5 + h / 2, b],
        [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7],
        { s: [1, 1, 0.5] },
      );
      if (i % 2)
        cloth.c(ball(0.035, 10), [0xe78bb0, 0xf6f0e2, 0xd8433b, 0xf2c14e][i % 4 === 1 ? 0 : 1 + (i % 3)], [a, 0.56 + h, b]);
    }
  }
  // a string of bulbs over the terrace
  for (const s of [-1, 1]) gloss.c(cyl(0.025, 0.03, 2.6, 14), DARK, [s * (W - 0.15), 1.3, T - 0.15]);
  for (let i = 0; i <= 22; i++) {
    const t = i / 22,
      x = -W + 0.15 + t * (W * 2 - 0.3),
      y = 2.55 - Math.sin(t * PI) * 0.35;
    gloss.c(box(0.7, 0.008, 0.008), DARK, [x, y + 0.03, T - 0.15], [0, 0, -Math.cos(t * PI) * 0.07]);
    gloss.add(bulb, ball(0.035, 12), [x, y, T - 0.15]);
  }

  root.add(matt.build(), cloth.build({ roughness: 0.95 }), gloss.build({ roughness: 0.22, metalness: 0.4 }));

  // ---- Water drops and steam of the shower ----
  const N = 90,
    drops = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.0025, 0.0025, 0.1, 5),
      new THREE.MeshBasicMaterial({ color: 0xcfe6ea, transparent: true, opacity: 0.55 }),
      N,
    ),
    seed = Array.from({ length: N }, () => [Math.sqrt(r()) * 0.15, r() * 6.28, r()]),
    fog = new THREE.Group(),
    puff = S.draw(128, 128, (g) => {
      const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      q.addColorStop(0, 'rgba(255,255,255,.55)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
    }),
    m = new THREE.Matrix4();
  drops.frustumCulled = false;
  for (let i = 0; i < 9; i++)
    fog.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false })));
  drops.visible = fog.visible = false;
  root.add(drops, fog);

  let time = 0,
    paint = 0;
  const out = {
    sofa: small,
    /** -1: off, otherwise the channel. */
    channel: -1,
    channels: CHANNELS.length,
    playing: false,
    lights(on) {
      bulb.color.copy(glow).multiplyScalar(on ? 1.5 : 0.12);
    },
    shower(on) {
      drops.visible = fog.visible = on;
    },
    update(dt) {
      time += dt;
      tv.visible = out.channel >= 0;
      if (tv.visible && (paint -= dt) <= 0) {
        paint = 0.1;
        CHANNELS[out.channel](screen.getContext('2d'), time);
        pic.needsUpdate = true;
      }
      if (out.playing) record.rotation.y -= dt * 3.5;
      pool.position.y = 0.66 + Math.sin(time * 1.7) * 0.006;
      if (!drops.visible) return;
      seed.forEach(([q, a, o], i) => {
        const t = (o + time * 1.9) % 1;
        drops.setMatrixAt(
          i,
          m.makeTranslation(
            -W + 0.62 + Math.cos(a) * q * (1 + t * 0.5),
            2.08 - t * 2.02,
            -5.42 + Math.sin(a) * q * (1 + t * 0.5),
          ),
        );
      });
      drops.instanceMatrix.needsUpdate = true;
      fog.children.forEach((s, i) => {
        const t = (i / 9 + time * 0.16) % 1;
        s.position.set(-6.8 + Math.sin(i * 2.1 + time * 0.3) * 0.4, 0.5 + t * 1.9, -5.4 + Math.cos(i * 1.7) * 0.35);
        s.scale.setScalar(0.5 + t * 0.9);
        s.material.opacity = Math.sin(t * PI) * 0.4;
      });
    },
  };
  out.lights(true);
  return out;
}
const gloss0 = (color) => std({ color, roughness: 0.25, metalness: 0.2 });

/** What is on television. g: 320 x 180; t: seconds. */
const CHANNELS = [
  // news
  (g, t) => {
    g.fillStyle = '#16324f';
    g.fillRect(0, 0, 320, 180);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 ? '#24507a' : '#1d4266';
      const h = 40 + ((i * 37) % 60);
      g.fillRect(i * 38, 140 - h, 30, h);
    }
    g.fillStyle = '#e9c19c';
    g.beginPath();
    g.ellipse(160, 74 + Math.sin(t * 3) * 1.2, 17, 21, 0, 0, 7);
    g.fill();
    g.fillStyle = '#2a211c';
    g.fillRect(142, 50, 36, 13);
    g.fillStyle = '#8d2f35';
    g.fillRect(126, 98, 68, 46);
    g.fillStyle = '#c8231f';
    g.fillRect(0, 138, 320, 42);
    g.fillStyle = '#fff';
    g.font = '700 15px "Avenir Next",sans-serif';
    g.textAlign = 'left';
    g.fillText('MAHALLE HABER', 12, 156);
    g.font = '600 12px "Avenir Next",sans-serif';
    g.fillText('Brandium’da robotlar geri çekiliyor  •  Schütz’de çay var', 320 - ((t * 38) % 700), 173);
  },
  // aquarium
  (g, t) => {
    const s = g.createLinearGradient(0, 0, 0, 180);
    s.addColorStop(0, '#2fa3c4');
    s.addColorStop(1, '#0c3c5e');
    g.fillStyle = s;
    g.fillRect(0, 0, 320, 180);
    g.strokeStyle = '#2f8f5b';
    g.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(14 + i * 27, 180);
      g.quadraticCurveTo(14 + i * 27 + Math.sin(t + i) * 12, 150, 14 + i * 27 + Math.sin(t * 1.2 + i) * 16, 128 - (i % 3) * 14);
      g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const d = i % 2 ? 1 : -1,
        x = ((((t * (16 + i * 4) * d + i * 71) % 380) + 380) % 380) - 30,
        y = 26 + ((i * 41) % 110) + Math.sin(t * 2 + i) * 5;
      g.fillStyle = ['#ff9a3c', '#ffe066', '#ff5a5a', '#f2f2f2'][i % 4];
      g.beginPath();
      g.ellipse(x, y, 13, 7, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(x - d * 10, y);
      g.lineTo(x - d * 21, y - 7);
      g.lineTo(x - d * 21, y + 7);
      g.fill();
    }
  },
  // football from above
  (g, t) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#2f8a3e' : '#37984a';
      g.fillRect(i * 40, 0, 40, 180);
    }
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 2;
    g.strokeRect(10, 10, 300, 160);
    g.beginPath();
    g.moveTo(160, 10);
    g.lineTo(160, 170);
    g.moveTo(188, 90);
    g.arc(160, 90, 28, 0, 7);
    g.stroke();
    g.strokeRect(10, 50, 40, 80);
    g.strokeRect(270, 50, 40, 80);
    const bx = 160 + Math.sin(t * 0.7) * 120,
      by = 90 + Math.sin(t * 1.13) * 60;
    for (let i = 0; i < 20; i++) {
      const hx = 40 + ((i * 53) % 240),
        hy = 24 + ((i * 37) % 132);
      g.fillStyle = i % 2 ? '#f4d21f' : '#b5162b';
      g.beginPath();
      g.arc(hx + (bx - hx) * 0.3 + Math.sin(t + i) * 5, hy + (by - hy) * 0.3, 4.5, 0, 7);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(bx, by, 3, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.6)';
    g.fillRect(14, 14, 78, 18);
    g.fillStyle = '#fff';
    g.font = '700 11px "Avenir Next",sans-serif';
    g.textAlign = 'left';
    g.fillText(`SAR 1 - 1 KIR  ${Math.floor(t / 4) % 90}’`, 18, 27, 70);
  },
];
