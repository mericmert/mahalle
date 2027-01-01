import * as THREE from 'three';
import { box, cyl, part, fuse, soft } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { rng, damp } from '../core/mathx.js';
import * as S from './signs.js';
import { groundMat } from './surfaces.js';
import { surface, tone } from './photos.js';

/**
 * Brandium's car park entrance, beside Kaffee Schütz and in front of MediaMarkt.
 * From Google Street View (Feb 2026) and the satellite picture: where the open ramp is, which way
 * it goes down, its size (+-1.5 m), white walls with yellow and black slashes, railing, the red
 * banner over the portal, booth, barriers and the brown OTOPARK sign.
 * GUESSED: slope and depth, everything below ground, lane markings, the small surface car park layout.
 *
 * Local frame: +z runs down the ramp from the street end, +x points at the petrol station.
 */
const E = [5.2, 107.9],
  YAW = Math.atan2(-27.9, -17),
  C = Math.cos(YAW),
  N = Math.sin(YAW);
export const RAMP = { L: 32, W: 7, D: 3.25 },
  HALL = { x: 9.6, z0: 32, z1: 67, top: 2.75 };
export const at = (x, z) => [E[0] + x * C + z * N, E[1] - x * N + z * C];
const local = (x, z) => {
  const a = x - E[0],
    b = z - E[1];
  return [a * C - b * N, a * N + b * C];
};
const poly = (list) => list.map(([x, z]) => at(x, z)),
  rect = (x0, z0, x1, z1) =>
    poly([
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ]);
const H = RAMP.W / 2;
export const HOLE = rect(-H, 0, H, RAMP.L);
/** Asphalt around it: the way in from Dudullu Caddesi, the lane beside the ramp, the surface car park. */
export const APRON = [
  at(H + 0.4, 0),
  [7.4, 119],
  [12.3, 128.4],
  [25.6, 121.2],
  [19.2, 112.6],
  [13.4, 105.2],
  at(-9.6, 0),
  at(-9.6, 33),
  at(-H, 33),
  at(-H, 0),
];
export const LOT = rect(-9.6, 33, 5.6, 60);
export const CLEAR = [rect(-11, -2, 5.4, 62), APRON];

/** Height of the slope, t metres down the ramp, eased at both ends. */
export function slope(t) {
  const e = 0.14,
    s = Math.min(1, Math.max(0, t / RAMP.L)),
    k = 1 - e;
  const f = s < e ? (s * s) / (2 * e * k) : s > k ? 1 - (1 - s) ** 2 / (2 * e * k) : (s - e / 2) / k;
  return -RAMP.D * f;
}
/** Bare ground height under a point; y tells street level from the floor below it. */
export function terrain(x, z, y) {
  const [u, v] = local(x, z);
  if (Math.abs(u) <= H && v > 0 && v <= RAMP.L) return slope(v);
  return y < -1.2 && v > RAMP.L - 0.5 && v < HALL.z1 && Math.abs(u) < HALL.x ? -RAMP.D : 0;
}
export const below = (p) => p.y < -1.2;
/** In the hall, or close enough to its portal that the camera must already duck. */
export const roofed = (p) => below(p) && local(p.x, p.z)[1] > 19;
export const CEIL = -RAMP.D + HALL.top;

export function buildGarage(world) {
  const root = new THREE.Group(),
    glows = [],
    parked = [],
    r = rng(4141);
  root.position.set(E[0], 0, E[1]);
  root.rotation.y = YAW;
  world.terrain = terrain;
  world.addHole(HOLE);
  const solid = (x, z, w, d, h, level) => {
    world.addBox(...at(x, z), w, d, YAW, h).level = level;
  };
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, ...o }),
    lamp = (map, day, night, o = {}) => {
      const m = new THREE.MeshStandardMaterial({
        map,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: day,
        roughness: 0.6,
        ...o,
      });
      glows.push([m, day, night]);
      return m;
    };
  const k = new Kit(),
    L = RAMP.L,
    D = RAMP.D;

  // ---- The ramp ----
  {
    const n = 40,
      p = [],
      uv = [],
      nor = [],
      idx = [];
    for (let i = 0; i <= n; i++) {
      const z = (i / n) * L,
        y = slope(z),
        g = (slope(z + 0.05) - slope(z - 0.05)) / 0.1,
        l = Math.hypot(1, g);
      for (const x of [-H, H]) {
        p.push(x, y + 0.004, z);
        uv.push(x / 3.4, z / 3.4);
        nor.push(0, 1 / l, -g / l);
      }
      if (i < n) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(
      g,
      groundMat(surface('asphalt'), {
        seam: 0.5,
        stain: 1.6,
        color: tone('asphalt', [0.15, 0.15, 0.148], 0.25),
        extra:
          'float gr = abs(fract(dot(gw.xz, vec2(.854, .52)) * 2.2) - .5); diffuseColor.rgb *= .82 + .18 * smoothstep(.06, .16, gr);',
      }),
    );
    m.receiveShadow = true;
    root.add(m);
  }
  const white = std(S.panelWall('#e4e2dc', 'rgba(90,86,78,.3)', 4, 2, 9)),
    slashes = std(
      S.board(
        (g, w, h) => {
          g.fillStyle = '#e9c21c';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#1b1b1c';
          for (let i = -1; i < 9; i++) {
            g.beginPath();
            const x = (i * w) / 8;
            g.moveTo(x, h);
            g.lineTo(x + w / 20, h);
            g.lineTo(x + w / 20 + h * 0.55, 0);
            g.lineTo(x + h * 0.55, 0);
            g.fill();
          }
        },
        1024,
        256,
      ),
    );
  for (const s of [-1, 1]) {
    k.add(white, skin(0.26, D + 0.35, L + 0.2, 4, 3.6), [s * (H + 0.13), (-D - 0.05) / 2, L / 2 + 0.1]);
    if (s < 0) k.add(slashes, new THREE.PlaneGeometry(9, 1.25), [s * (H - 0.012), -0.5, 4.6], [0, (-s * Math.PI) / 2, 0]);
    k.c(box(0.34, 0.1, L - 0.4), 0xb9b7b0, [s * (H + 0.13), 0.17, L / 2 + 0.3]);
    for (let z = 1; z <= L; z += 1.72) k.c(box(0.05, 0.95, 0.05), 0x8f9496, [s * (H + 0.13), 0.66, z]);
    for (const y of [0.34, 1.12])
      k.c(cyl(0.028, 0.028, L - 1, 8), 0x9aa0a2, [s * (H + 0.13), y, L / 2 + 0.5], [Math.PI / 2, 0, 0]);
    for (let z = 1.2; z < L; z += 0.19) k.c(box(0.016, 0.78, 0.016), 0x9aa0a2, [s * (H + 0.13), 0.73, z]);
    solid(s * (H + 0.13), L / 2 + 0.3, 0.3, L - 0.6, 1.1, 2);
  }
  // Portal with the red banner; the small ceiling light marks the way in
  k.c(box(RAMP.W + 0.5, 0.66, 0.5), 0xcfccc4, [0, -0.2, L + 0.2]);
  k.c(box(RAMP.W + 0.6, 1.5, 0.14), 0x7a1526, [0, 0.9, L + 0.16]);
  k.add(lamp(S.anpa(), 0.05, 0.7), new THREE.PlaneGeometry(RAMP.W + 0.5, 1.4), [0, 0.9, L + 0.08], [0, Math.PI, 0]);
  solid(0, L + 0.25, RAMP.W + 0.6, 0.5, 1.6, 0);
  k.c(box(2.6, 0.3, 0.1), 0xe9c21c, [0, -0.36, L - 0.1]);
  k.add(
    lamp(
      S.lettering('MAKS. 2,10 m', '#151515', {
        bg: '#e9c21c',
        font: S.SANS,
        weight: 800,
        w: 768,
        h: 90,
        size: 74,
        spacing: '2px',
      }),
      0.25,
      1,
    ),
    new THREE.PlaneGeometry(2.56, 0.28),
    [0, -0.36, L - 0.16],
    [0, Math.PI, 0],
  );

  // ---- Booth, barriers, brown sign ----
  const bx = -5.1,
    bz = 3.4,
    plastic = 0xf1f1ee;
  k.c(box(2.3, 0.14, 2.6), 0xb9b6ad, [bx, 0.1, bz]);
  k.c(soft(1.6, 1.05, 1.6, 0.08), plastic, [bx, 0.68, bz]);
  k.c(soft(1.72, 0.34, 1.72, 0.1), plastic, [bx, 2.56, bz]);
  k.c(box(1.0, 0.1, 1.0), 0xdcdcd8, [bx, 2.76, bz]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.c(box(0.14, 1.3, 0.14), plastic, [bx + i * 0.72, 1.8, bz + j * 0.72]);
  const pane = new THREE.MeshStandardMaterial({
    color: 0x6f8389,
    roughness: 0.06,
    metalness: 0.4,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  k.add(pane, box(1.44, 1.16, 1.44), [bx, 1.78, bz]);
  k.c(box(0.9, 0.05, 0.5), 0x8c6f50, [bx, 1.22, bz + 0.3]);
  solid(bx, bz, 1.7, 1.7, 2.6, 0);
  const yellow = lamp(
    S.board(
      (g, w, h) => {
        g.fillStyle = '#efbf1a';
        g.fillRect(0, 0, w, h);
        S.text(g, 'OTOPARK', w / 2, h * 0.34, 60, '#161616', S.SANS, { weight: 800 });
        S.text(g, 'GİRİŞİ', w / 2, h * 0.72, 60, '#161616', S.SANS, { weight: 800 });
      },
      320,
      200,
    ),
    0.1,
    0.8,
  );
  k.add(yellow, new THREE.PlaneGeometry(0.96, 0.6), [bx, 0.82, bz - 0.82], [0, Math.PI, 0]);
  k.add(yellow, new THREE.PlaneGeometry(0.96, 0.6), [bx + 0.82, 0.82, bz], [0, Math.PI / 2, 0]);
  const booms = [
    [H + 0.55, 1.2, -1, 6.6],
    [-6.2, 1.2, -1, 3.2],
  ].map(([x, z, dir, len]) => {
    k.c(box(0.34, 1.05, 0.34), 0x2c3a44, [x, 0.55, z]);
    k.c(box(0.36, 0.1, 0.36), 0xe9c21c, [x, 1.1, z]);
    const g = new THREE.Group(),
      parts = [];
    for (let i = 0; i < len / 0.4; i++)
      parts.push(part(box(0.4, 0.09, 0.05), i % 4 === 3 ? 0xc8242a : 0xf3f3f0, { p: [dir * (0.2 + i * 0.4), 0, 0] }));
    const m = new THREE.Mesh(fuse(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
    m.castShadow = true;
    g.add(m);
    g.position.set(x, 0.98, z);
    root.add(g);
    solid(x, z, 0.34, 0.34, 1.1, 0);
    return { g, dir, a: 0, world: at(x + (dir * len) / 2, z) };
  });
  const sign = new Kit(),
    brown = std(
      S.board(
        (g, w, h) => {
          const d = g.createLinearGradient(0, 0, w, 0);
          d.addColorStop(0, '#6b564a');
          d.addColorStop(1, '#5a473d');
          g.fillStyle = d;
          g.fillRect(0, 0, w, h);
          S.text(g, 'BRANDIUM', w / 2, h * 0.17, 38, '#efe7dc', '"Times New Roman",serif', { weight: 500 });
          g.fillStyle = 'rgba(255,255,255,.25)';
          g.fillRect(0, h * 0.3, w, 2);
          S.text(g, 'OTOPARK', w / 2, h * 0.38, 40, '#fff', S.SANS, { weight: 700 });
          g.strokeStyle = '#fff';
          g.lineWidth = 9;
          g.beginPath();
          g.moveTo(w * 0.66, h * 0.66);
          g.lineTo(w * 0.32, h * 0.66);
          g.moveTo(w * 0.45, h * 0.61);
          g.lineTo(w * 0.32, h * 0.66);
          g.lineTo(w * 0.45, h * 0.71);
          g.stroke();
        },
        256,
        600,
      ),
    ),
    grey = std(
      S.board(
        (g, w, h) => {
          g.fillStyle = '#5f4d43';
          g.fillRect(0, 0, w, h);
        },
        8,
        8,
      ),
    );
  const P = [25.5, 113.8];
  sign.add(grey, box(1.12, 2.62, 0.34), [0, 1.35, 0]);
  for (const a of [0, Math.PI])
    sign.add(a ? grey : brown, new THREE.PlaneGeometry(1.1, 2.58), [0, 1.35, a ? -0.175 : 0.175], [0, a, 0]);
  sign.c(box(1.4, 0.1, 0.6), 0x9c988d, [0, 0.07, 0]);
  // Planted island with a kerb, a young tree and the cream stone bollards
  {
    const soil = [
        [1.6, -1.2],
        [-3.6, -0.4],
        [-5.2, 1.6],
        [-2.6, 3.4],
        [1.2, 1.6],
      ],
      sh = new THREE.Shape(soil.map(([x, z]) => new THREE.Vector2(x, -z)));
    sign.c(new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }).rotateX(-Math.PI / 2), 0xb5b1a6, [0, 0.01, 0]);
    const inner = new THREE.Shape(soil.map(([x, z]) => new THREE.Vector2((x + 1.7) * 0.9 - 1.7, -((z - 1) * 0.9 + 1))));
    sign.c(new THREE.ShapeGeometry(inner).rotateX(-Math.PI / 2), 0x5a4634, [0, 0.165, 0]);
    sign.c(cyl(0.05, 0.08, 2.3, 9), 0x6a5a48, [-2.6, 1.2, 1]);
    world.addCircle(P[0] - 2.6, P[1] + 1, 0.12, 3);
    for (const [x, z] of [
      [-5.4, 3.1],
      [-7.2, 0.9],
      [-9, -1.4],
      [-11, -4],
    ]) {
      sign.c(cyl(0.17, 0.24, 0.5, 18), 0xd9c08c, [x, 0.27, z]);
      sign.c(cyl(0.11, 0.2, 0.12, 18), 0xe2cc9c, [x, 0.58, z]);
      sign.c(new THREE.SphereGeometry(0.1, 16, 10), 0xe2cc9c, [x, 0.68, z]);
      world.addCircle(P[0] + x, P[1] + z, 0.24, 0.9);
    }
  }
  const signs = sign.build();
  signs.position.set(P[0], 0, P[1]);
  world.addBox(...P, 1.15, 0.4, 0, 2.6);
  // ---- Cars at street level, in front of the tower ----
  const marks = [];
  for (let i = 0; i <= 9; i++)
    for (const x of [-7.2, 3.3]) marks.push(part(box(x < 0 ? 4.6 : 4.4, 0.01, 0.1), 0xdcdad2, { p: [x, 0.075, 35 + i * 2.6] }));
  {
    const m = new THREE.Mesh(fuse(marks), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    m.receiveShadow = true;
    root.add(m);
  }
  const PAINT = [0xf2f2ef, 0x1d1f22, 0x9aa0a4, 0x2f3b4d, 0x7d1f24, 0xd9d9d6, 0x4a4d50],
    car = (x, z, a, y, level) => {
      const [X, Z] = at(x, z);
      parked.push({ x: X, z: Z, y, yaw: YAW + a, color: PAINT[Math.floor(r() * PAINT.length)] });
      solid(x, z, 4.2, 1.8, y + 1.45, level);
    };
  for (let i = 0; i < 9; i++)
    for (const x of [-7.1, 3.2]) if (r() < 0.62) car(x, 36.3 + i * 2.6, ((r() < 0.5 ? 1 : -1) * Math.PI) / 2, 0.06, 0);
  root.add(k.build());
  hall(root, solid, car, r, at);

  return {
    root,
    signs,
    glows,
    parked,
    tree: { x: P[0] - 2.6, z: P[1] + 1 },
    noPlant: CLEAR,
    /** Barriers lift for whoever comes close. */
    update(dt, p, c) {
      for (const b of booms) {
        const near = Math.min(Math.hypot(p.x - b.world[0], p.z - b.world[1]), Math.hypot(c.x - b.world[0], c.z - b.world[1])) < 8;
        b.a = damp(b.a, near ? 1 : 0, 2.6, dt);
        b.g.rotation.z = b.dir * b.a * 1.38;
      }
    },
  };
}

/** The floor below: lit by its own tubes day and night, so its light is painted in and costs nothing. */
function hall(root, solid, car, r) {
  const { x: X, z0, z1, top } = HALL,
    y0 = -RAMP.D,
    len = z1 - z0,
    mid = (z0 + z1) / 2,
    basic = (map, o = {}) => new THREE.MeshBasicMaterial({ map, ...o }),
    k = new Kit(),
    solidParts = [];
  // colour times a fixed light from above, so shapes read without real lamps
  const c = (geo, hex, p, rot = [0, 0, 0]) => {
    const g = part(geo, hex, { p, r: rot }),
      n = g.attributes.normal,
      col = g.attributes.color;
    for (let i = 0; i < n.count; i++) {
      const f = 0.3 + 0.24 * n.getY(i) + 0.06 * Math.abs(n.getX(i));
      col.setXYZ(i, col.getX(i) * f, col.getY(i) * f, col.getZ(i) * f);
    }
    solidParts.push(g);
  };
  const PX = 52,
    W = Math.round(X * 2 * PX),
    HH = Math.round(len * PX);
  const floor = S.board(
    (g, w, h) => {
      g.scale(PX, PX);
      g.translate(X, 0);
      g.fillStyle = '#6f7673';
      g.fillRect(-X, 0, 2 * X, len);
      g.fillStyle = '#5d6663';
      g.fillRect(-4, 0, 8, len);
      for (let i = 0; i < 260; i++) {
        const a = (r() - 0.5) * 2 * X,
          b = r() * len,
          q = 0.2 + r() * 1.3,
          d = g.createRadialGradient(a, b, 0, a, b, q);
        d.addColorStop(0, `rgba(${r() < 0.6 ? '25,26,26' : '150,156,150'},${0.05 + r() * 0.1})`);
        d.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = d;
        g.fillRect(a - q, b - q, 2 * q, 2 * q);
      }
      g.fillStyle = '#e8e6da';
      for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) g.fillRect(s < 0 ? -X : 4.3, 1.6 + i * 2.6, 5.3, 0.1);
      g.fillRect(-4.3, 1.6, 0.1, 31.3);
      g.fillRect(4.2, 1.6, 0.1, 31.3);
      g.fillStyle = '#ece9dc';
      for (const [x, z, up] of [
        [-1.9, 9, 1],
        [1.9, 6, -1],
        [-1.9, 23, 1],
        [1.9, 20, -1],
      ]) {
        g.beginPath();
        for (const [a, b] of [
          [-0.11, -1.2],
          [0.11, -1.2],
          [0.11, 0.3],
          [0.36, 0.3],
          [0, 1.2],
          [-0.36, 0.3],
          [-0.11, 0.3],
        ])
          g.lineTo(x + a, z + b * up);
        g.fill();
      }
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = '#8a8a86';
      g.fillRect(-X, 0, 2 * X, len);
      g.globalCompositeOperation = 'screen';
      for (const x of [-2.1, 2.1, -7, 7])
        for (let z = 2.6; z < len; z += 5.2) {
          const d = g.createRadialGradient(x, z, 0, x, z, 3.6);
          d.addColorStop(0, 'rgba(96,98,88,.75)');
          d.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = d;
          g.fillRect(x - 3.6, z - 3.6, 7.2, 7.2);
        }
      g.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 12; i++)
        for (const s of [-1, 1]) {
          const d = g.createRadialGradient(s * 7, 2.9 + i * 2.6, 0.5, s * 7, 2.9 + i * 2.6, 2.3);
          d.addColorStop(0, 'rgba(120,120,120,.6)');
          d.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = d;
          g.fillRect(s * 7 - 2.4, 0.5 + i * 2.6, 4.8, 4.8);
        }
    },
    W,
    HH,
  );
  floor.anisotropy = 8;
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, len).rotateX(-Math.PI / 2).rotateY(0), basic(floor));
  fm.position.set(0, y0 + 0.004, mid);
  {
    const uv = fm.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i));
  }
  root.add(fm);
  const wallT = S.board(
    (g, w, h) => {
      const d = g.createLinearGradient(0, 0, 0, h);
      d.addColorStop(0, '#8d8f8a');
      d.addColorStop(0.5, '#a3a49d');
      d.addColorStop(1, '#62645f');
      g.fillStyle = d;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b6571f';
      g.fillRect(0, h * 0.46, w, h * 0.07);
      g.fillStyle = 'rgba(30,30,28,.25)';
      for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 1 + r() * 2, 20 + r() * 90);
      g.fillStyle = '#3b3d3a';
      g.fillRect(0, h * 0.95, w, h * 0.05);
    },
    512,
    256,
  );
  wallT.wrapS = THREE.RepeatWrapping;
  const wm = basic(wallT),
    wall = (w, x, z, ry) => {
      const g = new THREE.PlaneGeometry(w, top);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / 6);
      k.add(wm, g, [x, y0 + top / 2, z], [0, ry, 0]);
    };
  wall(len, -X, mid, Math.PI / 2);
  wall(len, X, mid, -Math.PI / 2);
  wall(2 * X, 0, z1, Math.PI);
  for (const s of [-1, 1]) wall(X - H, (s * (X + H)) / 2, z0 + 0.3, 0);
  solid(-X - 0.3, mid, 0.6, len + 1, 0.3, -1);
  solid(X + 0.3, mid, 0.6, len + 1, 0.3, -1);
  solid(0, z1 + 0.3, 2 * X + 1, 0.6, 0.3, -1);
  for (const s of [-1, 1]) solid((s * (X + H + 0.2)) / 2, z0 + 0.05, X - H - 0.2, 0.5, 0.3, -1);
  // Ceiling, beams, pipes, tubes
  c(box(2 * X, 0.05, len), 0x9a9a94, [0, CEIL + 0.03, mid]);
  for (let z = z0 + 5.2; z < z1; z += 7.8) c(box(2 * X, 0.34, 0.5), 0xb5b4ac, [0, CEIL - 0.15, z]);
  for (const [x, hex, q] of [
    [-4.9, 0xb03028, 0.06],
    [-5.2, 0x9da2a4, 0.09],
    [5.0, 0x9da2a4, 0.16],
  ])
    c(cyl(q, q, len, 10), hex, [x, CEIL - 0.34, mid], [Math.PI / 2, 0, 0]);
  const tubes = [];
  for (const x of [-2.1, 2.1, -7, 7])
    for (let z = z0 + 2.6; z < z1; z += 5.2) {
      tubes.push(part(box(0.1, 0.06, 1.5), 0xffffff, { p: [x, CEIL - 0.1, z] }));
      c(box(0.2, 0.05, 1.6), 0xd8d8d2, [x, CEIL - 0.04, z]);
    }
  const tm = new THREE.Mesh(fuse(tubes), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.25, 2.1) }));
  root.add(tm);
  // The lift up into the mall, in the end wall. INVENTED.
  {
    const lift = new Kit(),
      y = -RAMP.D;
    lift.c(box(2.6, 2.6, 0.12), 0x6f7274, [0, y + 1.3, z1 - 0.06]);
    for (const s of [-1, 1]) {
      lift.c(box(0.62, 2.12, 0.05), 0xb9bdbf, [s * 0.32, y + 1.08, z1 - 0.14]);
      lift.c(box(0.1, 2.3, 0.12), 0xdfe2e3, [s * 0.7, y + 1.15, z1 - 0.16]);
    }
    lift.c(box(1.5, 0.1, 0.12), 0xdfe2e3, [0, y + 2.25, z1 - 0.16]);
    lift.add(
      new THREE.MeshBasicMaterial({
        map: S.board(
          (g, w, h) => {
            g.fillStyle = '#1463a5';
            g.fillRect(0, 0, w, h);
            S.text(g, '↑ AVM', w / 2, h * 0.53, 100, '#fff', S.SANS, { weight: 800 });
          },
          512,
          128,
        ),
      }),
      new THREE.PlaneGeometry(1.3, 0.33),
      [0, y + 2.48, z1 - 0.13],
      [0, Math.PI, 0],
    );
    root.add(lift.build());
  }
  // Columns with yellow and black feet and bay letters
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const z = z0 + 1.65 + 2.6 + i * 7.8,
        x = s * 4.55;
      c(box(0.5, top, 0.5), 0xc9c7be, [x, y0 + top / 2, z]);
      c(box(0.53, 0.9, 0.53), 0xe0b41c, [x, y0 + 0.5, z]);
      for (const q of [0.25, 0.6]) c(box(0.54, 0.16, 0.54), 0x1c1c1d, [x, y0 + q, z]);
      solid(x, z, 0.5, 0.5, 0.3, -1);
      k.add(
        basic(
          S.board(
            (g, w, h) => {
              g.fillStyle = '#b6571f';
              g.fillRect(0, 0, w, h);
              S.text(g, `${s < 0 ? 'A' : 'B'}${i + 1}`, w / 2, h / 2, 84, '#fff', S.SANS, { weight: 800 });
            },
            128,
            128,
          ),
          { color: 0x9a9a9a },
        ),
        new THREE.PlaneGeometry(0.44, 0.44),
        [x - s * 0.256, y0 + 1.85, z],
        [0, (-s * Math.PI) / 2, 0],
      );
    }
  // Way out over the portal, lifts at the far end
  const glow = (draw, w, h, x, y, z, ry, sx, sy) =>
    k.add(basic(S.board(draw, w, h)), new THREE.PlaneGeometry(sx, sy), [x, y, z], [0, ry, 0]);
  glow(
    (g, w, h) => {
      g.fillStyle = '#0c7a46';
      g.fillRect(0, 0, w, h);
      S.text(g, 'ÇIKIŞ  ↑', w / 2, h / 2, 76, '#fff', S.SANS, { weight: 800 });
    },
    512,
    128,
    0,
    CEIL - 0.3,
    z0 + 0.5,
    0,
    2,
    0.5,
  );
  glow(
    (g, w, h) => {
      g.fillStyle = '#3b2f2a';
      g.fillRect(0, 0, w, h);
      S.text(g, 'BRANDIUM', w / 2, h * 0.36, 72, '#e9d9c0', '"Times New Roman",serif', { weight: 500 });
      S.text(g, 'AVM GİRİŞİ  ·  ASANSÖR', w / 2, h * 0.76, 34, '#fff', S.SANS, { weight: 600 });
    },
    640,
    180,
    0,
    y0 + 2.32,
    z1 - 0.06,
    Math.PI,
    3.1,
    0.66,
  );
  c(box(5.6, 2.1, 0.12), 0x33373a, [0, y0 + 1.02, z1 - 0.06]);
  for (const x of [-1.9, 0, 1.9]) {
    glow(
      (g, w, h) => {
        const d = g.createLinearGradient(0, 0, w, 0);
        for (const [q, v] of [
          [0, '#70757a'],
          [0.3, '#a9aeb2'],
          [0.5, '#7b8085'],
          [0.8, '#b3b8bb'],
          [1, '#6d7277'],
        ])
          d.addColorStop(q, v);
        g.fillStyle = d;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#2a2d30';
        g.fillRect(w / 2 - 1, 0, 3, h);
      },
      128,
      240,
      x,
      y0 + 0.98,
      z1 - 0.13,
      Math.PI,
      1.3,
      1.9,
    );
  }
  for (const s of [-1, 1]) c(box(0.14, 0.9, 0.14), 0xb5252a, [s * 3.3, y0 + 1.1, z1 - 0.12]);
  for (let i = 0; i < 12; i++)
    for (const s of [-1, 1])
      if (r() < 0.5 && !(i < 1)) car(s * 7, z0 + 2.95 + i * 2.6, (s * (r() < 0.7 ? 1 : -1) * Math.PI) / 2, y0 + 0.01, -1);
  const m = new THREE.Mesh(fuse(solidParts), new THREE.MeshBasicMaterial({ vertexColors: true }));
  root.add(m, k.build());
  // Keeps the sun out of the hall; never seen itself
  const lid = new THREE.Mesh(
    box(2 * X + 1, 0.1, len + 0.4),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  lid.position.set(0, CEIL + 0.12, mid + 0.4);
  lid.castShadow = true;
  root.add(lid);
}
