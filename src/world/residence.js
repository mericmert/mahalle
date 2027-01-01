import * as THREE from 'three';
import { box, cyl, soft, part, fuse } from '../core/geo.js';
import { Kit, skin } from '../core/kit.js';
import { rng, damp } from '../core/mathx.js';
import { frame } from './mall.js';
import { residenceGlass, cladding } from './textures.js';
import { groundMat } from './surfaces.js';
import { surface, tone } from './photos.js';
import { hedgeMesh } from './plants.js';
import * as S from './signs.js';

/**
 * Brandium Residence: blocks R1 to R4 and gate A on Karaca Sokagi.
 * From Street View, visitor photos (Nov 2026) and the satellite picture: which block stands where, its
 * colour, the curved bays, white end walls with staggered slit windows, glass balconies, the two-storey
 * openings, dark corner balconies, roof terraces, the arch with its copper letters and the booth.
 * ESTIMATED: storeys (counted in photos, +-2; 30 for R3 is from a letting advert), all sizes (+-1.5 m).
 * NOT SEEN: R1's and R4's sides facing the courtyard, and lobbies. They repeat the sides that were.
 */
const FL = 3.2;
/** c centre, yaw of the three-bay front, W/D half sizes. wide: bays on the fronts; side: bays between the dark corner balconies. */
export const BLOCKS = {
  w866790444: {
    name: 'R1',
    c: [-45.5, 43.5],
    u: [27, -15],
    W: 15,
    D: 12.5,
    base: 0,
    floors: 31,
    tint: 0xb37d70,
    wide: 3,
    side: 2,
    open: [8, 13, 18],
    louver: 21,
  },
  w866790443: {
    name: 'R2',
    c: [-105.5, -45],
    u: [30, -15],
    W: 15,
    D: 12.5,
    base: 0,
    floors: 31,
    tint: 0xa9a294,
    wide: 3,
    side: 2,
    open: [8, 13, 18],
    louver: 21,
  },
  w866790442: {
    name: 'R3',
    c: [-14.5, -38],
    u: [29, -12],
    W: 15,
    D: 12.5,
    base: 0,
    floors: 30,
    tint: 0xb3a995,
    wide: 3,
    side: 2,
    open: [5, 11, 16, 20],
    louver: 23,
  },
  w866790445: {
    name: 'R4',
    c: [9.6, 75.6],
    u: [0.716, -0.698],
    W: 12.4,
    D: 10.4,
    base: 12.6,
    floors: 28,
    tint: 0x8d7556,
    wide: 2,
    side: 3,
    open: [],
    louver: -1,
  },
};
export const heightOf = (id) => {
  const b = BLOCKS[id];
  return b && b.base + b.floors * FL + 1.2;
};

/** Quads with a colour, grouped by material. */
class Skin {
  constructor() {
    this.m = new Map();
    this.c = new THREE.Color();
  }
  quad(mat, a, b, c, d, hex = 0xffffff, uv = [0, 0, 1, 1], low = 1) {
    // a lower left, b lower right, c upper right, d upper left, seen from outside
    let q = this.m.get(mat);
    if (!q) this.m.set(mat, (q = { p: [], n: [], uv: [], c: [] }));
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
      n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      l = Math.hypot(...n) || 1;
    n.forEach((v, i) => (n[i] = v / l));
    this.c.set(hex);
    const { r, g, b: B } = this.c,
      [u0, v0, u1, v1] = uv;
    for (const [v, s, t, k] of [
      [a, u0, v0, low],
      [b, u1, v0, low],
      [c, u1, v1, 1],
      [a, u0, v0, low],
      [c, u1, v1, 1],
      [d, u0, v1, 1],
    ]) {
      q.p.push(...v);
      q.n.push(...n);
      q.uv.push(s, t);
      q.c.push(r * k, g * k, B * k);
    }
  }
  build() {
    const root = new THREE.Group();
    for (const [mat, q] of this.m) {
      const g = new THREE.BufferGeometry();
      for (const [k, a, s] of [
        ['position', q.p, 3],
        ['normal', q.n, 3],
        ['uv', q.uv, 2],
        ['color', q.c, 3],
      ])
        g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
      const m = new THREE.Mesh(g, mat);
      m.castShadow = !mat.transparent;
      m.receiveShadow = !mat.transparent;
      if (mat.transparent) m.renderOrder = 12;
      root.add(m);
    }
    return root;
  }
}

export function buildResidence(world, net) {
  const posts = {};
  const shell = new THREE.Group(),
    root = new THREE.Group(),
    glows = [],
    r = rng(31);
  const glass = new THREE.MeshStandardMaterial({
    ...residenceGlass(),
    vertexColors: true,
    metalness: 0,
    roughness: 1,
    emissive: 0xffffff,
    emissiveIntensity: 0,
  });
  glass.userData.rooms = [8, 4];
  glows.push([glass, 0, 0.95]);
  const M = {
    glass,
    panel: new THREE.MeshStandardMaterial({ map: cladding(3), vertexColors: true, roughness: 0.72 }),
    cast: new THREE.MeshStandardMaterial({ map: cladding(4, true), vertexColors: true, roughness: 0.92 }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    rail: new THREE.MeshStandardMaterial({
      color: 0x86b3ac,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      vertexColors: true,
    }),
  };
  const WHITE = 0xe3e1da,
    SLOT = 0x2b3a40,
    SLAB = 0x8c8a84;
  for (const b of Object.values(BLOCKS)) tower(b);

  function tower(b) {
    const s = new Skin(),
      l = Math.hypot(...b.u),
      u = b.u.map((q) => q / l),
      v = [-u[1], u[0]],
      top = b.base + b.floors * FL,
      outline = [];
    // Four faces, clockwise from the street side: front, right, back, left
    for (const [n, half, dist, front] of [
      [v, b.W, b.D, true],
      [u, b.D, b.W, false],
      [v.map((q) => -q), b.W, b.D, true],
      [u.map((q) => -q), b.D, b.W, false],
    ]) {
      const t = [n[1], -n[0]],
        end = front ? 4.9 : 0.75,
        slot = front ? 0 : 1.9,
        curve = half - end - slot,
        swell = front ? 1.7 : 1.5,
        bays = front ? b.wide : b.side;
      const off = (x) => -0.35 + swell * Math.max(0, 1 - (x / curve) ** 2),
        P = (x, y, o) => [b.c[0] + t[0] * x + n[0] * (dist + o), y, b.c[1] + t[1] * x + n[1] * (dist + o)],
        Q = (x, y, o) => P(x, y, off(x) + o);
      const flat = (mat, x0, x1, y0, y1, o, hex, uv, low) =>
        s.quad(
          mat,
          P(x0, y0, o),
          P(x1, y0, o),
          P(x1, y1, o),
          P(x0, y1, o),
          hex,
          uv ?? [x0 / 2.4, y0 / FL, x1 / 2.4, y1 / FL],
          low,
        );
      const bent = (mat, x0, x1, y0, y1, o, hex, uv, seg = 3) => {
        for (let i = 0; i < seg; i++) {
          const a = x0 + ((x1 - x0) * i) / seg,
            c = x0 + ((x1 - x0) * (i + 1)) / seg,
            U = uv
              ? [uv[0] + ((uv[2] - uv[0]) * i) / seg, uv[1], uv[0] + ((uv[2] - uv[0]) * (i + 1)) / seg, uv[3]]
              : [a / 2.4, y0 / FL, c / 2.4, y1 / FL];
          s.quad(mat, Q(a, y0, o), Q(c, y0, o), Q(c, y1, o), Q(a, y1, o), hex, U);
        }
      };
      const shelf = (x0, x1, y, o0, o1, up, hex, seg = 2) => {
        for (let i = 0; i < seg; i++) {
          const a = x0 + ((x1 - x0) * i) / seg,
            c = x0 + ((x1 - x0) * (i + 1)) / seg;
          up
            ? s.quad(M.plain, Q(a, y, o1), Q(c, y, o1), Q(c, y, o0), Q(a, y, o0), hex)
            : s.quad(M.plain, Q(a, y, o0), Q(c, y, o0), Q(c, y, o1), Q(a, y, o1), hex);
        }
      };
      for (let i = 0; i <= 8; i++) {
        const x = -half + (2 * half * i) / 8;
        outline.push(P(x, 0, Math.abs(x) < curve ? off(x) : 0));
      }

      // White end walls with slit windows that step left and right from floor to floor
      for (const q of [-1, 1]) {
        const x0 = q < 0 ? -half : half - end,
          x1 = x0 + end;
        flat(M.cast, x0, x1, b.base, top + 1.3, 0, WHITE, null, 0.86);
        const inner = q < 0 ? x1 : x0,
          depth = front ? -0.35 : -1.9;
        s.quad(
          M.cast,
          ...(q < 0
            ? [P(inner, b.base, 0), P(inner, b.base, depth), P(inner, top + 1.3, depth), P(inner, top + 1.3, 0)]
            : [P(inner, b.base, depth), P(inner, b.base, 0), P(inner, top + 1.3, 0), P(inner, top + 1.3, depth)]),
          WHITE,
          [0, 0, 0.5, b.floors],
        );
        if (front)
          for (let f = 0; f < b.floors; f++)
            for (const col of q > 0 ? [0.3, 0.72] : [0.55]) {
              const x = x0 + end * col + (f % 2 ? 0.34 : -0.34) * (col > 0.6 ? -1 : 1),
                y = b.base + f * FL + 0.75,
                k = Math.floor(r() * 4) / 4,
                j = Math.floor(r() * 4) / 4;
              flat(M.plain, x - 0.36, x + 0.36, y - 0.08, y + 1.88, 0.012, 0x4a4e50);
              flat(M.glass, x - 0.28, x + 0.28, y, y + 1.8, 0.02, 0xffffff, [k + 0.012, j + 0.04, k + 0.045, j + 0.22]);
            }
      }
      // Dark corner balconies on the narrower sides
      if (slot)
        for (const q of [-1, 1]) {
          const x0 = q < 0 ? -half + end : half - end - slot,
            x1 = x0 + slot;
          flat(M.plain, x0, x1, b.base, top, -1.9, SLOT);
          for (let f = 0; f < b.floors; f++) {
            const y = b.base + f * FL,
              k = Math.floor(r() * 4) / 4,
              j = Math.floor(r() * 4) / 4;
            flat(M.glass, x0 + 0.1, x1 - 0.1, y + 0.3, y + 2.7, -1.86, 0xffffff, [k + 0.01, j + 0.02, k + 0.085, j + 0.23]);
            s.quad(M.plain, P(x0, y, -1.9), P(x1, y, -1.9), P(x1, y, -0.3), P(x0, y, -0.3), 0x35444a);
            s.quad(M.plain, P(x0, y + 0.16, -0.3), P(x1, y + 0.16, -0.3), P(x1, y + 0.16, -1.9), P(x0, y + 0.16, -1.9), SLAB);
            flat(M.plain, x0, x1, y - 0.42, y + 0.18, -0.3, 0x3a4c52);
            flat(M.rail, x0, x1, y + 0.18, y + 1.2, -0.3);
          }
          flat(M.plain, x0, x1, top - 0.4, top + 1.3, -0.3, 0x3a4c52);
        }

      // The curved part: coloured frame, glazed bays set back in it, glass balustrades
      const post = 0.62,
        w = (2 * curve) / bays;
      for (let k = 0; k <= bays; k++) {
        const x = -curve + k * w,
          x0 = Math.max(-curve, x - post * (k ? 0.5 : 0)),
          x1 = k === bays ? curve : k ? x + post / 2 : x + post,
          a = k === bays ? curve - post : x0;
        bent(M.panel, a, x1, b.base, top + (front && k > 1 ? 1.3 : 0.9), 0, b.tint, null, 1);
      }
      for (let k = 0; k < bays; k++) {
        const x0 = -curve + k * w + (k ? post / 2 : post),
          x1 = -curve + (k + 1) * w - (k === bays - 1 ? post : post / 2),
          mid = front && bays === 3 && k === 1;
        for (let f = 0; f < b.floors; f++) {
          const y = b.base + f * FL,
            open = mid && b.open.includes(f),
            upper = mid && b.open.includes(f - 1),
            dark = f === b.louver && k > 0,
            lobby = f === 0 && !b.base,
            band = f === 1 && !b.base,
            i = Math.floor(r() * 4) / 4,
            j = Math.floor(r() * 4) / 4,
            sill = y + 0.3,
            head = y + FL - 0.34;
          if (!upper) {
            bent(M.panel, x0, x1, y - 0.34, sill, 0, band ? 0xdedacd : b.tint);
            shelf(x0, x1, sill, -0.5, 0, true, SLAB);
          }
          if (open) {
            // two storeys left open, with a terrace inside
            const y1 = y + 2 * FL - 0.34,
              B = (x, yy) => P(x, yy, -5),
              wall = 0x77756e;
            s.quad(M.plain, B(x0, sill), B(x1, sill), B(x1, y1), B(x0, y1), wall);
            s.quad(M.plain, Q(x0, sill, 0), B(x0, sill), B(x0, y1), Q(x0, y1, 0), 0x8b8880);
            s.quad(M.plain, B(x1, sill), Q(x1, sill, 0), Q(x1, y1, 0), B(x1, y1), 0x6c6a64);
            s.quad(M.plain, B(x0, y1), B(x1, y1), Q(x1, y1, 0), Q(x0, y1, 0), 0x55534e);
            s.quad(M.plain, Q(x0, sill, 0), Q(x1, sill, 0), B(x1, sill), B(x0, sill), 0x8f8b82);
            flat(M.glass, x0 + 1, x1 - 1, sill, sill + 2.3, -4.95, 0xffffff, [i + 0.01, j + 0.01, i + 0.24, j + 0.24]);
            bent(M.rail, x0, x1, sill, sill + 0.95, -0.04);
            continue;
          }
          if (upper) continue;
          if (dark) {
            for (let q = 0; q < 7; q++)
              bent(M.plain, x0, x1, sill + q * 0.36, sill + q * 0.36 + 0.26, -0.3 - 0.02 * (q % 2), 0x2f3436, null, 2);
            bent(M.plain, x0, x1, sill, head, -0.45, 0x141617);
          } else bent(M.glass, x0, x1, sill, head, -0.5, 0xffffff, [i + 0.004, j + 0.008, i + 0.246, j + 0.242]);
          shelf(x0, x1, head, -0.5, 0, false, 0x3a3834);
          s.quad(M.plain, Q(x0, sill, 0), Q(x0, sill, -0.5), Q(x0, head, -0.5), Q(x0, head, 0), 0x6b665d);
          s.quad(M.plain, Q(x1, sill, -0.5), Q(x1, sill, 0), Q(x1, head, 0), Q(x1, head, -0.5), 0x5c584f);
          if (!dark && !lobby) {
            bent(M.rail, x0, x1, sill, sill + 1.0, -0.05);
            bent(M.plain, x0, x1, sill + 1.0, sill + 1.05, -0.04, 0x8b9292, null, 2);
          }
        }
        const high = front && k > 0 ? 1.3 : 0.9;
        bent(M.panel, x0, x1, top - 0.34, top + high, 0, b.tint);
        bent(M.rail, x0, x1, top + high, top + high + 0.9, -0.1);
      }
    }
    root.add(s.build());
    world.addPolygon(
      outline.map(([x, , z]) => [x, z]),
      top,
      b.base,
    );
    // Roof: gravel, a set-back penthouse, lift house, and the private pools on the terrace side
    let k = new Kit();
    const a = Math.atan2(-u[1], u[0]),
      sh = new THREE.Shape(outline.map(([x, , z]) => new THREE.Vector2(x, -z)));
    k.c(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), 0xaaa69b, [0, top + 0.2, 0]);
    const put = (geo, hex, x, y, z) => k.c(geo, hex, [b.c[0] + u[0] * x + v[0] * z, y, b.c[1] + u[1] * x + v[1] * z], [0, a, 0]);
    if (b.name === 'R1') {
      // this storey is your flat: closed from outside, out of the way while you are in it
      root.add(k.build());
      k = new Kit();
    }
    put(box(b.W * 1.05, 3.1, b.D * 1.35), 0xcfccc2, b.W * 0.22, top + 1.7, 0);
    put(box(b.W * 1.15, 0.22, b.D * 1.46), 0x9a958a, b.W * 0.22, top + 3.3, 0);
    put(box(6.5, 2, 5), 0xb9b6ad, b.W * 0.3, top + 4.3, 0);
    put(box(1.8, 1.1, 1.4), 0x8f9496, -1, top + 3.9, 3);
    if (b.name === 'R1') {
      shell.add(k.build());
      k = new Kit();
    }
    for (const z of [-0.55, 0, 0.55]) put(box(5, 0.16, 2.3), 0x6fb6cf, -b.W * 0.72, top + 0.34, z * b.D);
    root.add(k.build());
    if (!b.base) lobby(b, u, v);
  }

  /** Street door on the front: a dark glass hall, a glass canopy on steel arms, the block's name. */
  function lobby(b, u, v) {
    const k = new Kit(),
      yaw = Math.atan2(v[0], v[1]),
      o = b.D + 1.3,
      steel = 0x9da2a5;
    const clear = new THREE.MeshStandardMaterial({
      color: 0x9fb9b8,
      roughness: 0.08,
      metalness: 0.3,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    k.c(box(8.6, 0.1, 3.4), 0xa9a59a, [0, 0.07, 1.4]);
    k.add(clear, box(7.4, 0.04, 2.6), [0, 3.05, 1.25], [0.06, 0, 0]);
    for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) k.c(box(0.07, 0.12, 2.6), steel, [x, 3.0, 1.25], [0.06, 0, 0]);
    k.c(box(7.4, 0.08, 0.06), steel, [0, 2.96, 2.55]);
    k.c(box(3.1, 2.55, 0.16), 0x23282b, [0, 1.35, 0.16]);
    for (const x of [-0.72, 0.72]) {
      k.add(clear, box(1.38, 2.4, 0.05), [x, 1.32, 0.27]);
      k.c(box(0.05, 1.1, 0.05), 0xc7cacb, [x * 0.12, 1.25, 0.33]);
    }
    for (const x of [-4.1, 4.1]) {
      k.c(box(0.9, 0.5, 0.9), 0x4a4f50, [x, 0.3, 1.9]);
      k.c(new THREE.SphereGeometry(0.46, 18, 12), 0x3f6a33, [x, 0.9, 1.9]);
    }
    const name = new THREE.MeshStandardMaterial({
      map: S.lettering(`${b.name} BLOK`, '#b0382e', {
        font: '"Times New Roman",serif',
        w: 640,
        h: 130,
        size: 104,
        spacing: '6px',
      }),
      transparent: true,
      emissive: 0xb0382e,
      emissiveIntensity: 0.1,
    });
    glows.push([name, 0.1, 0.9]);
    k.add(name, new THREE.PlaneGeometry(2.9, 0.59), [0, 3.3, 2.6]);
    const g = k.build();
    g.position.set(b.c[0] + v[0] * o, 0, b.c[1] + v[1] * o);
    g.rotation.y = yaw;
    root.add(g);
    posts[b.name] = { x: b.c[0] + v[0] * (o + 2) + Math.cos(yaw) * 2.9, z: b.c[1] + v[1] * (o + 2) - Math.sin(yaw) * 2.9, yaw };
  }

  const noPlant = [];
  root.add(shell);
  door4();
  const gate = gateA();
  const [gx, gz] = GATE.at(6.4, 0.6),
    [hx, hz] = GATE.at(GATE.l - 4.6, -3.2),
    [px, pz] = DOOR4.at(14.6, 5.9);
  return {
    root,
    shell,
    glows,
    noPlant,
    posts: [{ x: gx, z: gz, yaw: GATE.yaw }, { x: hx, z: hz, yaw: GATE.yaw }, { x: px, z: pz, yaw: DOOR4.yaw }, posts.R1],
    update(dt, p, c) {
      for (const q of gate) {
        const near = Math.min(Math.hypot(p.x - q.at[0], p.z - q.at[1]), Math.hypot(c.x - q.at[0], c.z - q.at[1])) < 8;
        q.a = damp(q.a, near ? 1 : 0, 2.4, dt);
        q.g.rotation.z = q.dir * q.a * 1.36;
      }
    },
  };

  /**
   * R4's way in, at the foot of its tower. In the satellite picture the bronze entrance touches the tower, so here the
   * tower's face comes down to the street in front of the salmon podium, with a deep porch before it.
   * From Street View: bronze colour, the two lines of lettering. GUESSED: doors, depth, everything behind the glass.
   */
  function door4() {
    const f = DOOR4,
      b = BLOCKS.w866790445,
      X = f.l / 2,
      HIGH = 12.9,
      OUT = 0.6, // clears the cornice of the podium behind it
      s = new Skin(),
      k = new Kit(),
      r4 = rng(44),
      bronze = new THREE.MeshStandardMaterial({ map: cladding(8), color: b.tint, roughness: 0.7 }),
      solid = (x, z, w, d, h) => world.addBox(...f.at(x, z + OUT), w, d, f.yaw, h),
      P = (x, y, o) => {
        const [a, c] = f.at(X + x, o + OUT);
        return [a, y, c];
      },
      face = (mat, x0, x1, y0, y1, o, hex, uv) =>
        s.quad(mat, P(x0, y0, o), P(x1, y0, o), P(x1, y1, o), P(x0, y1, o), hex, uv ?? [x0 / 2.4, y0 / FL, x1 / 2.4, y1 / FL]);
    const ink = (t, o, color = '#2a201a') =>
      new THREE.MeshStandardMaterial({
        map: S.lettering(t, color, { font: '"Times New Roman",serif', ...o }),
        transparent: true,
        roughness: 0.5,
      });
    // The tower's face, three storeys above the porch: same bays, balconies and dark corners as the floors higher up
    const half = 10.3,
      curve = 7.7,
      w = (curve * 2) / 3;
    k.add(bronze, skin(half * 2, HIGH, 1.1, 2.4, 3.2), [X, HIGH / 2, -0.05]);
    for (const q of [-1, 1]) {
      const x0 = q < 0 ? -half : half - 0.75,
        d0 = q < 0 ? -half + 0.75 : curve;
      face(M.cast, x0, x0 + 0.75, 0, HIGH, 0.56, WHITE);
      face(M.plain, d0, d0 + 1.85, 0, HIGH, 0.53, SLOT);
      for (let n = 1; n < (q < 0 ? 3 : 4); n++) {
        const y = -0.2 + n * FL + (n === 1 ? 1.5 : 0.3),
          a = Math.floor(r4() * 4) / 4;
        face(M.glass, d0 + 0.3, d0 + 1.5, y, -0.2 + (n + 1) * FL - 0.5, 0.55, 0xffffff, [a + 0.01, 0.02, a + 0.085, 0.23]);
        if (n > 1) face(M.rail, d0 + 0.1, d0 + 1.6, y, y + 1, 0.62);
      }
    }
    for (let i = 0; i <= 3; i++) k.add(bronze, skin(0.62, HIGH, 0.34, 2.4, 3.2), [X - curve + i * w, HIGH / 2, 0.66]);
    for (let n = 1; n < 4; n++) {
      const y = -0.2 + n * FL + (n === 1 ? 1.5 : 0),
        y1 = -0.2 + (n + 1) * FL - 0.34;
      for (let i = 0; i < 3; i++) {
        const x0 = -curve + i * w + 0.31,
          x1 = x0 + w - 0.62,
          a = Math.floor(r4() * 4) / 4,
          c = Math.floor(r4() * 4) / 4;
        face(M.glass, x0, x1, y + 0.3, y1, 0.54, 0xffffff, [a + 0.004, c + 0.008, a + 0.246, c + 0.242]);
        if (n === 1) continue;
        k.c(box(x1 - x0, 0.18, 0.5), 0x8c8a84, [X + (x0 + x1) / 2, y + 0.2, 0.72]);
        face(M.rail, x0, x1, y + 0.29, y + 1.28, 0.94);
        k.c(box(x1 - x0, 0.05, 0.05), 0x8b9292, [X + (x0 + x1) / 2, y + 1.3, 0.94]);
      }
    }
    k.c(box(half * 2 + 0.5, 0.34, 2.6), 0xd9d3c6, [X, HIGH + 0.1, -0.4]);
    // Porch: bronze roof on four posts, the block's name across it
    const lamp = new THREE.MeshStandardMaterial({ color: 0xfff4de, emissive: 0xffdca6, emissiveIntensity: 0.5 }),
      hall = new THREE.MeshStandardMaterial({
        map: S.board(
          (g, W, H) => {
            // a lit hall: back wall in timber slats, desk, lifts
            g.fillStyle = '#d9c7a6';
            g.fillRect(0, 0, W, H);
            g.fillStyle = '#8b6540';
            for (let x = 0; x < W; x += 12) g.fillRect(x, H * 0.12, 7, H * 0.7);
            g.fillStyle = '#b9b2a4';
            g.fillRect(0, H * 0.82, W, H * 0.18);
            g.fillStyle = '#f7ecd2';
            g.fillRect(0, 0, W, H * 0.1);
            for (const x of [0.16, 0.28]) {
              g.fillStyle = '#6f767a';
              g.fillRect(W * x, H * 0.3, W * 0.09, H * 0.53);
              g.fillStyle = '#9aa2a6';
              g.fillRect(W * x + 6, H * 0.33, W * 0.04 - 4, H * 0.5);
            }
            g.fillStyle = '#4b382a';
            g.fillRect(W * 0.62, H * 0.58, W * 0.24, H * 0.26);
            g.fillStyle = '#e8dfce';
            g.fillRect(W * 0.61, H * 0.55, W * 0.26, H * 0.04);
            S.text(g, 'R4', W * 0.74, H * 0.36, 92, '#3a2a1e', '"Times New Roman",serif', { weight: 700 });
          },
          1024,
          320,
        ),
        roughness: 0.18,
        emissive: 0xffdcae,
        emissiveIntensity: 0.16,
      });
    hall.emissiveMap = hall.map;
    glows.push([lamp, 0.5, 2.4], [hall, 0.16, 0.75]);
    k.add(bronze, skin(14.4, 0.4, 4.2, 2.4, 3.2), [X, 3.98, 2.6]);
    k.add(bronze, skin(14.6, 1.5, 0.35, 2.4, 3.2), [X, 4.5, 4.75]);
    for (const q of [-1, 1]) k.add(bronze, skin(0.35, 1.5, 4.2, 2.4, 3.2), [X + q * 7.12, 4.5, 2.6]);
    for (const x of [-6.9, -2.7, 2.7, 6.9]) {
      k.c(box(0.36, 3.8, 0.36), 0x4a3f33, [X + x, 1.9, 4.5]);
      solid(X + x, 4.5, 0.36, 0.36, 4);
    }
    k.c(box(14.6, 0.1, 4.7), 0xa7a39a, [X, 0.05, 2.75]);
    k.c(box(3.2, 0.02, 1.5), 0x35302b, [X, 0.11, 2]);
    k.add(hall, new THREE.PlaneGeometry(13.4, 3.5), [X, 1.95, 0.9]);
    for (let i = 0; i <= 8; i++) k.c(box(0.07, 3.6, 0.1), 0x2c2f31, [X - 6.7 + i * 1.675, 1.9, 0.96]);
    for (const y of [0.16, 2.72, 3.72]) k.c(box(13.5, 0.09, 0.1), 0x2c2f31, [X, y, 0.96]);
    for (const q of [-1, 1]) {
      k.c(box(0.05, 1.2, 0.06), 0xd8cfae, [X + q * 0.16, 1.3, 1.06]);
      k.c(box(0.9, 0.55, 0.9), 0x4a4540, [X + q * 4.9, 0.38, 3.5]);
      k.c(new THREE.SphereGeometry(0.46, 20, 14), 0x3f6a33, [X + q * 4.9, 1, 3.5]);
      solid(X + q * 4.9, 3.5, 0.95, 0.95, 1.4);
      for (const z of [1.7, 3.3]) k.add(lamp, cyl(0.13, 0.13, 0.03, 20), [X + q * 2.2, 3.77, z]);
    }
    k.c(box(0.34, 0.5, 0.08), 0x23282b, [X + 1.35, 1.4, 1.02]);
    k.add(ink('R4 BLOK', { w: 900, h: 200, size: 178, spacing: '14px' }, '#f6efdf'), new THREE.PlaneGeometry(5.4, 1.2), [
      X,
      4.66,
      4.94,
    ]);
    k.add(
      ink('BRANDIUM REZİDANS GİRİŞİ', { w: 1400, h: 110, size: 84, spacing: '8px' }, '#f6efdf'),
      new THREE.PlaneGeometry(4.6, 0.36),
      [X, 3.98, 4.94],
    );
    // The name again, high on the dark corner, to be read from across the car park
    k.add(ink('R4', { w: 300, h: 260, size: 250, spacing: '0px' }, '#f6efdf'), new THREE.PlaneGeometry(1.45, 1.25), [
      X - 8.8,
      10.9,
      0.6,
    ]);
    solid(X, 0.3, half * 2, 1.3, HIGH);
    root.add(s.build());
    const g = k.build(),
      [ox, oz] = f.at(0, OUT);
    g.position.set(ox, 0, oz);
    g.rotation.y = f.yaw;
    root.add(g);
    noPlant.push([f.at(-2, 8), f.at(f.l + 2, 8), f.at(f.l + 2, -2), f.at(-2, -2)]);
  }

  /** Gate A: the white arch with copper letters, the guards' booth, barriers, paving, courier bikes. */
  function gateA() {
    const f = GATE,
      k = new Kit(),
      solid = (x, z, w, d, h) => world.addBox(...f.at(x, z), w, d, f.yaw, h),
      L = f.l;
    const white = new THREE.MeshStandardMaterial({ map: cladding(12), roughness: 0.55 });
    // Leaning legs and the beam between them
    const leg = (x, lean) => {
      const sh = new THREE.Shape(
          [
            [-1.15, 0],
            [1.05, 0],
            [1.05 + lean, 5.9],
            [-0.75 + lean, 5.9],
          ].map(([a, b]) => new THREE.Vector2(a, b)),
        ),
        g = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: false }).translate(0, 0, -0.75),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4, uv.getY(i) / 2.2);
      k.add(white, g, [x, 0, 0]);
      solid(x + lean * 0.15, 0, 2.3, 1.5, 6);
    };
    leg(-0.3, 1.1);
    leg(L + 0.3, -1.1);
    k.add(white, skin(L + 1.2, 1.55, 1.5, 2.9, 3.2), [L / 2, 5.15, 0]);
    for (const y of [4.78, 5.5]) k.c(box(L + 1, 0.05, 1.54), 0x8f908b, [L / 2, y, 0]);
    k.c(box(L - 1, 0.05, 1.3), 0xcfcfca, [L / 2, 4.36, 0]);
    for (let i = 0; i < 6; i++) k.c(cyl(0.12, 0.12, 0.03, 16), 0xf6f2e4, [2.4 + (i * (L - 4.8)) / 5, 4.33, 0]);
    const copper = (t, o, glow) => {
      const m = new THREE.MeshStandardMaterial({
          map: S.lettering(t, '#c98a5c', o),
          transparent: true,
          roughness: 0.35,
          metalness: 0.35,
          emissive: 0xc98a5c,
          emissiveIntensity: 0.05,
        }),
        d = new THREE.MeshStandardMaterial({ map: S.lettering(t, '#6e432a', o), transparent: true });
      glows.push([m, 0.05, glow]);
      return [m, d];
    };
    for (const [mats, w, h, x] of [
      [
        copper('BRANDIUM', { font: '"Times New Roman",serif', weight: 700, w: 1100, h: 190, size: 178, spacing: '6px' }, 0.9),
        7.4,
        1.28,
        L * 0.52,
      ],
      [
        copper('Rezidans', { font: '"Snell Roundhand","Savoye LET",cursive', w: 560, h: 190, size: 130, spacing: '0px' }, 0.9),
        3.0,
        1.02,
        L * 0.52 + 5.5,
      ],
    ]) {
      for (let i = 0; i < 4; i++) k.add(mats[1], new THREE.PlaneGeometry(w, h), [x, 5.25, 0.78 + i * 0.03]);
      k.add(mats[0], new THREE.PlaneGeometry(w, h), [x, 5.25, 0.91]);
    }
    // Booth on its island
    const bx = L * 0.56,
      bz = -3.3;
    k.c(soft(4.9, 0.16, 7, 0.07), 0xb4b0a5, [bx, 0.06, bz + 0.4]);
    k.add(white, skin(3.5, 0.95, 3, 2.4, 3.2), [bx, 0.6, bz]);
    k.c(box(3.7, 0.3, 3.2), 0x8a7a62, [bx, 1.12, bz]);
    k.c(box(3.7, 0.42, 3.2), 0x8a7a62, [bx, 2.72, bz]);
    k.add(white, skin(3.5, 1.0, 3.0, 2.4, 3.2), [bx, 3.42, bz]);
    const tint = new THREE.MeshStandardMaterial({
      color: 0x1c2428,
      roughness: 0.06,
      metalness: 0.35,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    k.add(tint, box(3.44, 1.26, 2.94), [bx, 1.89, bz]);
    for (const i of [-1, 1]) for (const j of [-1, 1]) k.c(box(0.1, 1.3, 0.1), 0x6d5f4b, [bx + i * 1.7, 1.9, bz + j * 1.45]);
    k.c(box(2.6, 0.06, 0.6), 0x7a6248, [bx, 1.2, bz + 0.9]);
    k.c(box(0.5, 0.34, 0.05), 0x101214, [bx - 0.5, 1.5, bz + 0.8], [-0.1, 0, 0]);
    k.add(
      new THREE.MeshStandardMaterial({
        map: S.board(
          (g, w, h) => {
            g.fillStyle = '#131416';
            g.fillRect(0, 0, w, h);
            S.text(g, 'A', w / 2, h * 0.38, 130, '#fff', S.SANS, { weight: 800 });
            S.text(g, 'KAPISI', w / 2, h * 0.82, 44, '#fff', S.SANS, { weight: 800 });
          },
          200,
          220,
        ),
        roughness: 0.4,
      }),
      new THREE.PlaneGeometry(0.72, 0.8),
      [bx + 0.2, 3.5, bz + 1.53],
    );
    for (const x of [-1.6, 1.6]) {
      k.c(box(0.26, 0.12, 0.12), 0xeeeeea, [bx + x, 4.02, bz + 1.5]);
      k.c(cyl(0.05, 0.05, 0.04, 12), 0x111111, [bx + x, 4.02, bz + 1.58], [Math.PI / 2, 0, 0]);
    }
    solid(bx, bz, 3.6, 3.1, 4);
    k.c(box(0.5, 1.1, 0.06), 0x9ea3a4, [bx - 2.2, 0.6, bz + 2.5]);
    k.c(box(0.24, 1.0, 1.1), 0x6c7274, [bx - 2.25, 0.62, bz + 1.6]);
    const booms = [
      [bx - 2.2, -1, bx - 3.6],
      [bx + 2.2, 1, L - bx - 3.6],
    ].map(([x, dir, len]) => {
      k.c(box(0.34, 1.05, 0.34), 0x4b5255, [x, 0.55, bz]);
      const list = [];
      for (let i = 0; i < len / 0.5; i++)
        list.push(part(box(0.5, 0.09, 0.05), i % 3 === 2 ? 0xc8242a : 0xf3f3f0, { p: [dir * (0.2 + i * 0.5), 0, 0] }));
      const m = new THREE.Mesh(fuse(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
      m.castShadow = true;
      const g = new THREE.Group();
      g.add(m);
      g.position.set(x, 1.0, bz);
      arch.add(g);
      return { g, dir, a: 0, at: f.at(x + (dir * len) / 2, bz) };
    });
    // Paving from Karaca Sokagi into the grounds, orange posts, cone, clipped hedges
    k.add(
      groundMat(surface('asphalt'), { seam: 0.5, color: tone('asphalt', [0.24, 0.235, 0.225], 0.3) }),
      skin(L - 1.6, 0.02, 27, 3.4),
      [L / 2, 0.045, -3.5],
    );
    k.c(box(L - 1.6, 0.02, 0.3), 0x3c3d3d, [L / 2, 0.06, 3.2]);
    for (const [x, z] of [
      [1.2, 6.4],
      [1.6, 3],
      [bx - 1.8, 4.2],
      [bx - 0.6, 4.4],
      [L - 1.4, 6.2],
    ]) {
      k.c(cyl(0.055, 0.055, 0.78, 12), 0xe2503a, [x, 0.45, z]);
      k.c(cyl(0.058, 0.058, 0.09, 12), 0xf4f1ea, [x, 0.66, z]);
      k.c(cyl(0.11, 0.13, 0.05, 16), 0xe2503a, [x, 0.07, z]);
    }
    k.c(new THREE.ConeGeometry(0.17, 0.7, 18), 0xe2502a, [bx + 1.5, 0.42, 4.1]);
    k.c(box(0.44, 0.05, 0.44), 0xe2502a, [bx + 1.5, 0.08, 4.1]);
    k.c(cyl(0.085, 0.115, 0.13, 18), 0xf4f1ea, [bx + 1.5, 0.42, 4.1]);
    for (const [x, len, z] of [
      [-6.6, 9.4, 1.2],
      [L + 6.6, 9.4, 1.2],
    ]) {
      const q = hedgeMesh(len, 1.35, 1.2, { density: 60, size: 0.26, seed: 11 + Math.round(x) });
      q.position.set(x, 0, z);
      arch.add(q);
      solid(x, z, len, 1.2, 1.5);
    }
    [
      [L - 4.3, 3.1, 0.5, 0xd8432a],
      [L - 3, 2.7, 0.35, 0xd8432a],
      [L - 1.9, 2.2, 0.5, 0xb0204a],
    ].forEach(([x, z, a, hex]) => bike(k, x, z, a, hex, solid));
    arch.add(k.build());
    arch.position.set(f.a[0], 0, f.a[1]);
    arch.rotation.y = f.yaw;
    root.add(arch);
    noPlant.push([
      f.at(-12, 12),
      f.at(L + 12, 12),
      f.at(L + 12, 0),
      f.at(L, -1),
      f.at(L - 1, -19),
      f.at(1, -19),
      f.at(0, -1),
      f.at(-12, 0),
    ]);
    return booms;
  }
}
const arch = new THREE.Group();
/** Gate A, seen from Karaca Sokagi: +x runs along the beam, +z towards the street. */
export const GATE = frame([-45.4, -86], [-63.1, -88.8]);
/** R4's porch: the edge of its podium under the tower, seen from the surface car park. */
export const DOOR4 = frame([-7, 77], [6, 93]);

/** A delivery scooter with its box. No real brand. */
function bike(k, x, z, a, hex, solid) {
  const c = Math.cos(a),
    s = Math.sin(a),
    q = (p, geo, col, rot = [0, 0, 0]) =>
      k.c(geo, col, [x + p[0] * c + p[2] * s, p[1], z - p[0] * s + p[2] * c], [rot[0], a + rot[1], rot[2]]);
  for (const d of [-0.62, 0.62]) {
    q([0, 0.27, d], new THREE.TorusGeometry(0.21, 0.065, 10, 26).rotateY(Math.PI / 2), 0x17181a);
    q([0, 0.27, d], cyl(0.13, 0.13, 0.06, 20).rotateZ(Math.PI / 2), 0xa3a7a9);
  }
  q([0, 0.42, -0.32], soft(0.3, 0.34, 0.72, 0.1), 0x26292c);
  q([0, 0.3, 0.14], soft(0.3, 0.1, 0.62, 0.04), 0x1d1f21);
  q([0, 0.66, -0.22], soft(0.28, 0.12, 0.66, 0.05), 0x141516);
  q([0, 0.66, 0.47], soft(0.36, 0.72, 0.12, 0.05), 0xe6e6e2, [-0.28, 0, 0]);
  q([0, 1.08, 0.38], cyl(0.018, 0.018, 0.62, 10).rotateZ(Math.PI / 2), 0x202225);
  q([0, 0.95, 0.5], soft(0.22, 0.16, 0.12, 0.05), 0xe6e6e2);
  for (const e of [-0.28, 0.28]) q([e, 1.2, 0.4], soft(0.1, 0.07, 0.02, 0.008), 0x15171a);
  q([0, 1.0, -0.6], soft(0.46, 0.46, 0.46, 0.05), hex);
  q([0, 1.24, -0.6], box(0.48, 0.03, 0.48), 0x2a2a2c);
  solid(x, z, 0.6, 1.6, 1.3);
}
