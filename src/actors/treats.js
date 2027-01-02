import * as THREE from 'three';
import { mergeVertices } from '../../vendor/three/utils/BufferGeometryUtils.js';
import { part, fuse, ball, box, pill, soft } from '../core/geo.js';

/**
 * Cups, glasses and food to hold. Each is { group, set(left 0..1), mouth(out), rest, eat, tip, home, axis, steam }:
 * the origin is where the hand closes, y is up, `mouth` is the point that meets the lips,
 * rest/eat are tilts about x in radians, `axis` is the local direction the fingers wrap round.
 */
const std = (o) => new THREE.MeshStandardMaterial(o),
  pane = (color, opacity) =>
    std({ color, roughness: 0.07, metalness: 0.1, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const V2 = (l) => l.map(([r, y]) => new THREE.Vector2(r, y)),
  lathe = (l, n = 32) => new THREE.LatheGeometry(V2(l), n),
  lerp = THREE.MathUtils.lerp,
  UP = new THREE.Vector3(0, 1, 0),
  SIDE = new THREE.Vector3(1, 0, 0);
const put = (g, geo, m, p = [0, 0, 0], r = [0, 0, 0]) => {
  const q = new THREE.Mesh(geo, m);
  q.position.set(...p);
  q.rotation.set(...r);
  q.castShadow = true;
  g.add(q);
  return q;
};

/** Height of an item's underside when its origin is at 0. Steam does not count: its pictures are a metre wide before they are scaled. */
export function underside(item) {
  const box = new THREE.Box3(),
    one = new THREE.Box3();
  item.group.updateWorldMatrix(true, true);
  item.group.traverse((o) => o.isMesh && o.geometry.attributes.position && box.union(one.setFromObject(o)));
  return box.min.y - item.group.getWorldPosition(new THREE.Vector3()).y;
}

/** Liquid that fills an inner outline [[radius, y]…] up to a height. */
function fill(g, inner, y0, y1, color, { opacity = 1, foam = null, glow = 0 } = {}) {
  const m = put(
      g,
      new THREE.BufferGeometry(),
      std({
        color,
        emissive: glow,
        roughness: 0.85,
        envMapIntensity: 0.25,
        transparent: opacity < 1,
        opacity,
        side: THREE.DoubleSide,
      }),
    ),
    top = put(
      g,
      new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
      std({ color: foam ?? color, roughness: foam ? 0.75 : 0.1, transparent: opacity < 1, opacity }),
    );
  const radius = (y) => {
    for (let i = 1; i < inner.length; i++)
      if (y <= inner[i][1]) {
        const [a, b] = [inner[i - 1], inner[i]];
        return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1] || 1));
      }
    return inner.at(-1)[0];
  };
  return (k) => {
    m.visible = top.visible = k > 0.01;
    const y = lerp(y0, y1, k),
      r = radius(y);
    m.geometry.dispose();
    m.geometry = lathe([[0.0001, inner[0][1]], ...inner.filter((q) => q[1] < y - 1e-4), [r, y]], 28);
    top.position.y = y;
    top.scale.set(r, 1, r);
    return { y, r };
  };
}
const handle = (g, m, r, y, size) =>
  put(g, new THREE.TorusGeometry(size, 0.0042, 10, 22, Math.PI * 1.25), m, [-r, y, 0], [0, 0, Math.PI * 0.375]);
const cupLike = (g, rim, set, more = {}) => ({
  group: g,
  set,
  mouth: (v) => v.set(0, rim[1], -rim[0]),
  rest: 0,
  eat: -0.22,
  tip: -0.75,
  home: [0.145, 0.235, 0.355],
  axis: UP,
  steam: null,
  ...more,
});

function paper() {
  const g = new THREE.Group(),
    black = std({ color: 0x1b1c1e, roughness: 0.4 });
  put(
    g,
    lathe([
      [0.0001, -0.0575],
      [0.03, -0.0575],
      [0.041, 0.0575],
    ]),
    std({ color: 0xf5f2ea, roughness: 0.6, side: THREE.DoubleSide }),
  );
  put(
    g,
    lathe([
      [0.0352, -0.022],
      [0.0402, 0.03],
    ]),
    std({ color: 0x7a4f33, roughness: 0.9, side: THREE.DoubleSide }),
  );
  put(
    g,
    lathe([
      [0.043, 0.056],
      [0.043, 0.067],
      [0.041, 0.068],
      [0.0385, 0.076],
      [0.034, 0.076],
      [0.033, 0.071],
      [0.0001, 0.071],
    ]),
    black,
  );
  put(g, new THREE.BoxGeometry(0.009, 0.0006, 0.004), std({ color: 0x050505 }), [0, 0.0715, -0.029]);
  return cupLike(g, [0.036, 0.076], () => {}, { steam: 0.08, tip: -0.6 });
}
function tumbler(kind) {
  const g = new THREE.Group(),
    tone = { ice: 0x3b1a0c, milk: 0xb98a60, lemon: 0xe9d873, water: 0xcfe4ea, cola: 0x2a0c06 }[kind],
    level = fill(
      g,
      [
        [0.0275, -0.056],
        [0.0392, 0.062],
      ],
      -0.054,
      0.046,
      tone,
      { opacity: kind === 'water' ? 0.35 : kind === 'lemon' ? 0.9 : 1 },
    ),
    ice = [];
  for (let i = 0; i < 6; i++)
    ice.push(put(g, new THREE.BoxGeometry(0.017, 0.017, 0.017), pane(0xffffff, 0.5), [0, 0, 0], [i, i * 2, i]));
  if (kind === 'lemon')
    put(
      g,
      new THREE.CylinderGeometry(0.02, 0.02, 0.004, 24),
      std({ color: 0xf2cf3a, roughness: 0.5 }),
      [0.03, 0.068, 0.012],
      [1.2, 0, 0.5],
    );
  put(
    g,
    lathe([
      [0.0001, -0.061],
      [0.03, -0.061],
      [0.0415, 0.069],
    ]),
    pane(0x3a464b, 0.14),
  );
  put(g, new THREE.TorusGeometry(0.0415, 0.0012, 8, 32).rotateX(Math.PI / 2), pane(0xffffff, 0.5), [0, 0.069, 0]);
  const set = (k) => {
    const { y, r } = level(k);
    ice.forEach((q, i) =>
      q.position.set(
        Math.cos(i * 2.4) * (r - 0.016),
        Math.max(-0.048 + (i % 2) * 0.013, y - 0.007 + (i % 3) * 0.005),
        Math.sin(i * 2.4) * (r - 0.016),
      ),
    );
  };
  const lean = -0.15,
    L = 0.2,
    c = 0.045;
  put(g, new THREE.CylinderGeometry(0.0034, 0.0034, L, 10), std({ color: 0x1d6b3c, roughness: 0.5 }), [0, c, 0], [lean, 0, 0]);
  return {
    ...cupLike(g, [0, 0], set),
    mouth: (v) => v.set(0, c + (Math.cos(lean) * L) / 2, (Math.sin(lean) * L) / 2),
    eat: -0.1,
    tip: -0.12,
    straw: true,
  };
}
function tea() {
  const out = [
      [0.0001, -0.036],
      [0.0215, -0.036],
      [0.0258, -0.027],
      [0.0262, -0.014],
      [0.0222, 0.006],
      [0.0205, 0.017],
      [0.0222, 0.03],
      [0.0262, 0.044],
      [0.0278, 0.054],
    ],
    g = new THREE.Group(),
    level = fill(
      g,
      out.slice(1).map(([r, y]) => [r - 0.0016, y + 0.003]),
      -0.031,
      0.046,
      0x8a1c04,
      { glow: 0x2a0600 },
    );
  put(g, new THREE.LatheGeometry(new THREE.SplineCurve(V2(out.slice(1))).getPoints(40), 36), pane(0x1c2426, 0.13));
  put(
    g,
    new THREE.TorusGeometry(0.0278, 0.0009, 8, 36).rotateX(Math.PI / 2),
    std({ color: 0xc9a24b, roughness: 0.25, metalness: 0.8 }),
    [0, 0.054, 0],
  );
  return cupLike(g, [0.0278, 0.054], level, { steam: 0.06 });
}
/** Porcelain: a small cup, a Turkish coffee cup or a mug. */
function china(kind, tone) {
  const g = new THREE.Group(),
    [r, b, h] = { espresso: [0.031, 0.019, 0.052], turk: [0.03, 0.02, 0.05], mug: [0.041, 0.031, 0.088] }[kind],
    white = std({ color: 0xf6f4ef, roughness: 0.22, side: THREE.DoubleSide }),
    y0 = -h / 2,
    y1 = h / 2;
  put(
    g,
    lathe([
      [0.0001, y0],
      [b, y0],
      [lerp(b, r, 0.75), lerp(y0, y1, 0.35)],
      [r, y1],
      [r - 0.0022, y1 + 0.0008],
      [lerp(b, r, 0.75) - 0.003, lerp(y0, y1, 0.37)],
      [b - 0.003, y0 + 0.004],
      [0.0001, y0 + 0.004],
    ]),
    white,
  );
  handle(g, white, lerp(b, r, 0.85), 0.002, h * 0.25);
  if (kind === 'turk')
    for (const [k, c] of [
      [0.94, 0xc9a24b],
      [0.72, 0x1f4e86],
      [0.64, 0xa3262a],
    ]) {
      const R = lerp(lerp(b, r, 0.75), r, (k - 0.35) / 0.65) + 0.0004;
      put(g, new THREE.TorusGeometry(R, 0.0009, 6, 36).rotateX(Math.PI / 2), std({ color: c, roughness: 0.4 }), [
        0,
        lerp(y0, y1, k),
        0,
      ]);
    }
  const foam =
      { espresso: 0xb9793f, turk: 0x6b4427 }[kind] ?? new THREE.Color(tone ?? 0xc79a6a).lerp(new THREE.Color(0xfff6e6), 0.45),
    level = fill(
      g,
      [
        [b - 0.003, y0 + 0.004],
        [lerp(b, r, 0.75) - 0.003, lerp(y0, y1, 0.37)],
        [r - 0.003, y1],
      ],
      y0 + 0.008,
      y1 - 0.007,
      tone ?? 0x2a140a,
      { foam },
    );
  return cupLike(g, [r, y1], level, { steam: y1 });
}

// ---- Food ----------------------------------------------------------------
const baked = std({ vertexColors: true, roughness: 0.55 }),
  C1 = new THREE.Color();
/** Dough along a circle of radius R, from angle a to b (0 is where the hand is). r(θ,φ) is the thickness, tint(θ,φ) the crust colour. Bitten ends are ragged and pale. */
function dough(R, a, b, r, tint, ends = [1, 1], M = 22) {
  const N = Math.max(3, Math.ceil((b - a) * 20)),
    P = [],
    K = [],
    I = [],
    at = (th, ph, k = 1) => {
      const q = r(th, ph) * k,
        c = Math.cos(ph) * q,
        s = Math.sin(th),
        e = Math.cos(th);
      return [R * s + s * c, R - R * e - e * c, Math.sin(ph) * q];
    },
    rag = (ph, e) => ((0.026 * Math.sin(ph * 2 + e) + 0.014 * Math.sin(ph * 5 + e * 2)) * 0.062) / R;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const ph = (j / M) * Math.PI * 2,
        t = i / N,
        th = lerp(a + ends[0] * rag(ph, a), b + ends[1] * rag(ph, b), t);
      P.push(...at(th, ph));
      C1.set(tint(th, ph));
      K.push(C1.r, C1.g, C1.b);
    }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const o = i * (M + 1) + j,
        u = o + M + 1;
      I.push(o, o + 1, u, u, o + 1, u + 1);
    }
  for (const [e, sg, on] of [
    [a, -1, ends[0]],
    [b, 1, ends[1]],
  ]) {
    // crumb
    const base = P.length / 3;
    for (let q = 0; q <= 3; q++)
      for (let j = 0; j <= M; j++) {
        const ph = (j / M) * Math.PI * 2,
          k = 1 - q / 3;
        P.push(...at(e + on * (rag(ph, e) * k - sg * 0.025 * (1 - k * k) + 0.012 * Math.sin(ph * 4 + q * 2) * (1 - k)), ph, k));
        C1.set(q ? 0xf0dcb2 : 0xd9b27a).multiplyScalar(0.9 + 0.1 * Math.sin(ph * 9 + q));
        K.push(C1.r, C1.g, C1.b);
      }
    for (let q = 0; q < 3; q++)
      for (let j = 0; j < M; j++) {
        const o = base + q * (M + 1) + j,
          u = o + M + 1;
        sg > 0 ? I.push(o, o + 1, u, u, o + 1, u + 1) : I.push(o, u, o + 1, u, u + 1, o + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
const mix = (a, b, k) =>
    C1.set(a)
      .lerp(new THREE.Color(b), Math.max(0, Math.min(1, k)))
      .getHex(),
  hash = (i) => {
    const s = Math.sin(i * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };

function simit() {
  const R = 0.062,
    g = new THREE.Group(),
    ring = put(g, new THREE.BufferGeometry(), baked),
    N = 230,
    seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), std({ color: 0xf0d9a4, roughness: 0.5 }), N),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  seeds.frustumCulled = false;
  seeds.userData.keep = true;
  g.add(seeds);
  const thick = (th, ph) => 0.0142 * (1 + 0.13 * Math.cos(2 * ph - 9 * th)),
    tint = (th, ph) => mix(0xa9571d, 0x6e3110, 0.45 - 0.5 * Math.cos(2 * ph - 9 * th) + 0.2 * Math.sin(th * 13));
  let end = [0, 0, 1];
  return {
    group: g,
    rest: 0.15,
    eat: -1.2,
    tip: 0,
    home: [0.15, 0.2, 0.33],
    axis: SIDE,
    food: true,
    mouth: (v) => {
      const t = end[2] > 0.99 ? Math.PI : end[1];
      return v.set(R * Math.sin(t), R - R * Math.cos(t) + (end[2] > 0.99 ? 0.012 : 0), 0);
    },
    set(k) {
      // the gap opens opposite the hand, then widens on both sides in turn
      const gone = (1 - k) * Math.PI * 2,
        whole = k > 0.99,
        a = -Math.PI + gone / 2,
        b = Math.PI - gone / 2;
      end = [a, b, k];
      ring.geometry.dispose();
      g.visible = k > 0.01;
      if (!g.visible) return;
      ring.geometry = dough(R, a, b, thick, tint, whole ? [0, 0] : [1, 1]);
      let n = 0;
      for (let i = 0; i < N; i++) {
        const th = (hash(i) * 2 - 1) * Math.PI,
          ph = hash(i + 500) * Math.PI * 2;
        if ((th < a + 0.1 && !whole) || (th > b - 0.1 && !whole)) continue;
        const r = thick(th, ph) + 0.0003,
          c = Math.cos(ph) * r;
        m.compose(
          new THREE.Vector3((R + c) * Math.sin(th), R - (R + c) * Math.cos(th), Math.sin(ph) * r),
          q.setFromEuler(e.set(hash(i + 9) * 3, hash(i + 19) * 3, th + hash(i + 29) * 3)),
          new THREE.Vector3(0.0019, 0.0011, 0.0011),
        );
        seeds.setMatrixAt(n++, m);
      }
      seeds.count = n;
      seeds.instanceMatrix.needsUpdate = true;
    },
  };
}
/** Stands in a paper sleeve, which is what the hand holds. */
function kruvasan() {
  const R = 0.1,
    a = -0.3,
    L = 1.55,
    g = new THREE.Group(),
    body = put(g, new THREE.BufferGeometry(), baked, [0, 0, 0], [0, 0, Math.PI / 2]),
    thick = (th) => {
      const t = Math.min(1, Math.max(0, (th - a) / L)),
        u = (t * 7) % 1;
      return 0.004 + 0.023 * Math.sin(Math.PI * t) ** 0.75 * (0.86 + 0.16 * u ** 0.6);
    },
    tint = (th, ph) => mix(0xd08a3c, 0x7d3f14, 0.25 + 0.55 * ((((th - a) / L) * 7) % 1) + 0.15 * Math.sin(ph * 6 + th * 9));
  let end = a + L;
  put(
    g,
    lathe(
      [
        [0.0001, -0.05],
        [0.014, -0.05],
        [0.025, 0],
        [0.0295, 0.032],
      ],
      9,
    ),
    std({ color: 0xcdaa7c, roughness: 0.95, side: THREE.DoubleSide, flatShading: true }),
  );
  return {
    group: g,
    rest: 0.05,
    eat: -0.75,
    tip: 0,
    home: [0.15, 0.2, 0.34],
    axis: UP,
    food: true,
    mouth: (v) => v.set(-(R - R * Math.cos(end)), R * Math.sin(end), 0),
    set(k) {
      g.visible = k > 0.01;
      if (!g.visible) return;
      end = a + L * lerp(0.28, 1, k);
      body.geometry.dispose();
      body.geometry = dough(R, a, end, thick, tint, [0, k > 0.99 ? 0 : 1]);
    },
  };
}
function cheesecake() {
  const g = new THREE.Group(),
    T = 0.083,
    B = -0.022,
    W = 0.033,
    layer = [
      [0.007, 0x9a6233, 0.9],
      [0.031, 0xf5e6c4, 0.55],
      [0.004, 0x9c1526, 0.18],
    ].map(([d, c, r]) => [put(g, new THREE.BufferGeometry(), std({ color: c, roughness: r })), d]);
  let end = T;
  put(g, new THREE.BoxGeometry(0.076, 0.112, 0.0012), std({ color: 0xc7a271, roughness: 0.95 }), [0, 0.028, 0.041]);
  return {
    group: g,
    rest: -1.42,
    eat: -1.5,
    tip: 0,
    home: [0.15, 0.2, 0.33],
    axis: SIDE,
    food: true,
    mouth: (v) => v.set(0, end, 0.06),
    set(k) {
      g.visible = k > 0.01;
      if (!g.visible) return;
      end = lerp(B + 0.008, T, k);
      const w = (y) => (W * (T - y)) / (T - B),
        s = new THREE.Shape();
      s.moveTo(-W, B);
      s.lineTo(W, B);
      s.lineTo(w(end), end);
      if (k < 0.99) for (let i = 1; i < 6; i++) s.lineTo(w(end) * (1 - i / 3), end - 0.0022 * (1 + Math.sin(i * 2.6 + k * 20)));
      s.lineTo(-w(end), end);
      s.closePath();
      let z = 0.0418;
      for (const [m, d] of layer) {
        m.geometry.dispose();
        m.geometry = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
        m.position.z = z;
        z += d;
      }
    },
  };
}

// ---- The food floor of the mall ------------------------------------------
/**
 * Food eaten from the top down. geos: coloured pieces (see part() in core/geo.js); whatever is above the bite is pressed
 * flat there and takes the colours of the inside. sleeve: what the hand holds, never eaten.
 */
function eaten(geos, { low, top, inside, sleeve = null, rough = 0.6, z = 0, lumps = 0.0028, tilt = -0.75 }) {
  const g = new THREE.Group(),
    raw = fuse(geos);
  raw.deleteAttribute('normal');
  const geo = mergeVertices(raw, 1e-5),
    P = geo.attributes.position,
    K = geo.attributes.color,
    p0 = P.array.slice(),
    k0 = K.array.slice(),
    tones = inside.map((c) => new THREE.Color(c)),
    m = put(g, geo, std({ vertexColors: true, roughness: rough, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  if (sleeve) g.add(sleeve);
  let end = top;
  return {
    group: g,
    rest: 0.05,
    eat: tilt,
    tip: 0,
    home: [0.15, 0.2, 0.34],
    axis: UP,
    food: true,
    mouth: (v) => v.set(0, end, z),
    set(k) {
      g.visible = k > 0.01;
      if (!g.visible) return;
      end = lerp(low, top, k);
      for (let i = 0; i < P.count; i++) {
        const x = p0[i * 3],
          y = p0[i * 3 + 1],
          q = p0[i * 3 + 2],
          cut = end + lumps * (Math.sin(x * 420 + k * 9) + Math.cos(q * 380 + k * 5)) - lumps;
        if (k > 0.99 || y <= cut) {
          P.setY(i, y);
          K.setXYZ(i, k0[i * 3], k0[i * 3 + 1], k0[i * 3 + 2]);
        } else {
          const c = tones[Math.floor(hash(i) * tones.length)];
          P.setY(i, cut);
          K.setXYZ(i, c.r, c.g, c.b);
        }
      }
      P.needsUpdate = K.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}
const turned = (l, n = 36) => lathe(l, n),
  sheath = (l, color, n = 12) =>
    new THREE.Mesh(turned(l, n), std({ color, roughness: 0.95, side: THREE.DoubleSide, flatShading: true }));
function burger() {
  // on its edge in a paper pocket: the layers run from front to back
  const on = (h, r, color, zz, squash = 1) =>
      part(new THREE.SphereGeometry(r, 36, 20), color, { p: [0, 0.03, zz], s: [1, 1, (h / r) * squash] }),
    disc = (r, d, color, zz, n = 40) =>
      part(new THREE.CylinderGeometry(r, r, d, n, 3).rotateX(Math.PI / 2), color, { p: [0, 0.03, zz] });
  return eaten(
    [
      on(0.03, 0.05, 0xc07a35, 0.016),
      disc(0.05, 0.012, 0xc98a45, 0.012),
      disc(0.053, 0.004, 0x6da544, 0.004, 15),
      disc(0.049, 0.005, 0xc8372b, 0),
      disc(0.052, 0.004, 0xf2b632, -0.005, 4),
      disc(0.05, 0.014, 0x5a3320, -0.013),
      on(0.016, 0.05, 0xc98a45, -0.02),
    ],
    {
      low: -0.012,
      top: 0.08,
      inside: [0xf0d9ab, 0x5a3320, 0xf2b632, 0x6da544],
      sleeve: sheath(
        [
          [0.0001, -0.03],
          [0.03, -0.03],
          [0.05, 0.004],
          [0.058, 0.024],
        ],
        0xefe7d6,
      ),
    },
  );
}
function wrap() {
  const body = [
    [0.0001, -0.06],
    [0.02, -0.06],
    [0.023, 0],
    [0.0235, 0.07],
    [0.022, 0.1],
    [0.016, 0.104],
    [0.0001, 0.1],
  ];
  const spots = Array.from({ length: 22 }, (_, i) =>
    part(ball(0.005, 8), 0x8d5a2b, {
      p: [Math.cos(i * 2.4) * 0.0222, 0.005 + hash(i) * 0.09, Math.sin(i * 2.4) * 0.0222],
      s: [0.9, 1, 0.9],
    }),
  );
  return eaten([part(new THREE.LatheGeometry(new THREE.SplineCurve(V2(body)).getPoints(50), 32), 0xe3c08a), ...spots], {
    low: 0.014,
    top: 0.102,
    inside: [0xe3c08a, 0x7a4226, 0xc8372b, 0x6da544, 0x7a4226],
    sleeve: sheath(
      [
        [0.0001, -0.064],
        [0.022, -0.064],
        [0.026, 0.008],
      ],
      0xf3f1ec,
      14,
    ),
  });
}
function chicken() {
  const meat = [
      [0.0001, -0.008],
      [0.011, -0.004],
      [0.02, 0.014],
      [0.031, 0.045],
      [0.031, 0.066],
      [0.02, 0.085],
      [0.0001, 0.09],
    ],
    g = new THREE.LatheGeometry(new THREE.SplineCurve(V2(meat)).getPoints(34), 34),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.1 * Math.sin(p.getX(i) * 330) * Math.cos(p.getY(i) * 260) + 0.05 * Math.sin(p.getZ(i) * 510);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  const bone = new THREE.Group();
  put(bone, new THREE.CapsuleGeometry(0.0055, 0.075, 5, 14), std({ color: 0xf1e6cf, roughness: 0.6 }), [0, -0.012, 0]);
  for (const x of [-1, 1]) put(bone, new THREE.SphereGeometry(0.0075, 14, 10), std({ color: 0xf1e6cf }), [x * 0.005, -0.055, 0]);
  return eaten([part(g, 0xb8692a)], { low: 0.016, top: 0.09, inside: [0xf3e3c6, 0xead2a8, 0xb8692a], sleeve: bone, rough: 0.8 });
}
/** A piece of pide, folded slightly, on a strip of paper. */
function slice() {
  const top = [];
  for (let i = 0; i < 16; i++)
    top.push(
      part(ball(0.006 + hash(i) * 0.004, 10), [0x6d3d22, 0xc8372b, 0x5f8f3e, 0x6d3d22][i % 4], {
        p: [(hash(i + 40) - 0.5) * 0.04, -0.01 + (i / 16) * 0.088, 0.008],
        s: [1, 1, 0.5],
      }),
    );
  return eaten(
    [
      part(soft(0.068, 0.12, 0.012, 0.005), 0xd59a4e, { p: [0, 0.03, 0] }),
      part(soft(0.05, 0.108, 0.006, 0.002), 0xf1c75f, { p: [0, 0.03, 0.006] }),
      ...[-1, 1].map((s) => part(pill(0.008, 0.108, 12), 0xb9742f, { p: [s * 0.03, 0.03, 0.005] })),
      ...top,
    ],
    {
      low: 0,
      top: 0.09,
      inside: [0xf0d9ab, 0xf1c75f, 0xd59a4e],
      sleeve: new THREE.Mesh(box(0.078, 0.06, 0.018), std({ color: 0xf3f1ec, roughness: 1 })).translateY(-0.02),
    },
  );
}
function kumpir() {
  const bits = Array.from({ length: 30 }, (_, i) =>
    part(ball(0.006, 9), [0xf2d33c, 0xc8372b, 0x4f8a3a, 0x7a2f58, 0xe98a3a][i % 5], {
      p: [
        Math.cos(i * 2.4) * 0.028 * Math.sqrt(hash(i)),
        0.047 + hash(i + 9) * 0.01,
        Math.sin(i * 2.4) * 0.028 * Math.sqrt(hash(i)),
      ],
    }),
  );
  return eaten(
    [
      part(new THREE.SphereGeometry(0.043, 34, 22), 0xa9773f, { p: [0, 0.01, 0], s: [1, 0.95, 1] }),
      part(new THREE.SphereGeometry(0.034, 30, 18), 0xf6e3a0, { p: [0, 0.03, 0], s: [1, 0.62, 1] }),
      ...bits,
    ],
    {
      low: 0.004,
      top: 0.06,
      inside: [0xf6e3a0, 0xf2d33c, 0xf6e3a0, 0xc8372b],
      tilt: -0.6,
      sleeve: new THREE.Mesh(
        turned(
          [
            [0.0001, -0.038],
            [0.024, -0.036],
            [0.043, -0.012],
            [0.047, 0.018],
          ],
          15,
        ),
        std({ color: 0xd5d9dc, roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide, flatShading: true }),
      ),
    },
  );
}
function cone(tone) {
  const c = tone ?? 0xfbf1dc,
    swirl = Array.from({ length: 46 }, (_, i) => {
      const t = i / 45,
        r = 0.026 * (1 - t * 0.82);
      return part(ball(0.0145 * (1 - t * 0.55), 14), c, {
        p: [Math.cos(i * 0.55) * r * 0.62, 0.034 + t * 0.062, Math.sin(i * 0.55) * r * 0.62],
      });
    });
  return eaten(swirl, {
    low: 0.036,
    top: 0.104,
    inside: [c],
    rough: 0.45,
    lumps: 0.0016,
    sleeve: sheath(
      [
        [0.0001, -0.075],
        [0.006, -0.07],
        [0.026, 0.03],
        [0.029, 0.04],
      ],
      0xd7a259,
      16,
    ),
  });
}
function corn() {
  const cobs = [];
  for (let j = 0; j < 17; j++)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2,
        y = -0.02 + j * 0.0076,
        r = 0.0195 * Math.sin(Math.PI * Math.min(1, 0.3 + (1 - j / 17) * 0.7)) ** 0.35;
      cobs.push(part(ball(0.0046, 7), (i * 7 + j * 3) % 9 ? 0xf2c230 : 0x8a5a1c, { p: [Math.cos(a) * r, y, Math.sin(a) * r] }));
    }
  const stick = new THREE.Group();
  put(stick, new THREE.CylinderGeometry(0.0035, 0.0035, 0.08, 12), std({ color: 0xd8b98a, roughness: 0.9 }), [0, -0.055, 0]);
  return eaten([...cobs, part(new THREE.CapsuleGeometry(0.017, 0.1, 6, 20), 0xe9c967, { p: [0, 0.042, 0] })], {
    low: -0.01,
    top: 0.108,
    inside: [0xe9dfb4, 0xd9cc95],
    sleeve: stick,
    rough: 0.45,
  });
}
/** A paper bowl; what is in it sinks as you eat. */
function bowl() {
  const g = new THREE.Group(),
    level = fill(
      g,
      [
        [0.03, -0.028],
        [0.052, 0.03],
      ],
      -0.02,
      0.022,
      0xc9612c,
      { foam: 0xe9d9b0 },
    ),
    bits = Array.from({ length: 16 }, (_, i) =>
      put(
        g,
        new THREE.SphereGeometry(0.0075, 12, 8),
        std({ color: [0xf1dfb6, 0xb8452c, 0x5f8f3e, 0xf1dfb6][i % 4], roughness: 0.6 }),
      ),
    );
  put(
    g,
    lathe([
      [0.0001, -0.031],
      [0.032, -0.031],
      [0.055, 0.034],
      [0.057, 0.036],
    ]),
    std({ color: 0xf4efe4, roughness: 0.8, side: THREE.DoubleSide }),
  );
  return {
    ...cupLike(g, [0.055, 0.034], (k) => {
      const { y, r } = level(k);
      bits.forEach((q, i) => {
        const a = i * 2.4,
          d = (r - 0.01) * Math.sqrt((i + 0.5) / 16);
        q.position.set(Math.cos(a) * d, y + 0.002, Math.sin(a) * d);
        q.visible = i / 16 < k + 0.05;
      });
    }),
    steam: 0.04,
    food: true,
    home: [0.15, 0.2, 0.34],
    tip: -0.5,
  };
}

let puff = null;
/** Three soft wisps above a hot drink. */
function steam(item) {
  if (!puff) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,255,255,.55)');
    q.addColorStop(0.5, 'rgba(255,255,255,.18)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    puff = new THREE.CanvasTexture(c);
  }
  const list = [0, 1, 2].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 }));
    item.group.add(s);
    return s;
  });
  return (time, k) =>
    list.forEach((s, i) => {
      const t = (time * 0.45 + i / 3) % 1;
      s.visible = k > 0.02;
      s.position.set(
        Math.sin(time * 1.3 + i * 2) * 0.007 * (0.3 + t),
        item.steam + t * 0.06,
        Math.cos(time * 1.1 + i * 3) * 0.006,
      );
      s.scale.set(0.026 + t * 0.03, 0.04 + t * 0.05, 1);
      s.material.opacity = k * 0.34 * Math.sin(Math.PI * t);
    });
}
/** Half a toasted cheese sandwich in a napkin: bread, cheese, bread, eaten from the top. */
function toast() {
  const g = new THREE.Group(),
    TOP = 0.088,
    LOW = -0.022,
    HALF = 0.042,
    layers = [
      [0.012, 0xb9793a, 0.9],
      [0.007, 0xf2c14e, 0.45],
      [0.012, 0xb9793a, 0.9],
    ].map(([d, color, roughness]) => [put(g, new THREE.BufferGeometry(), std({ color, roughness })), d]),
    marks = [-0.022, 0, 0.022].map((x) => [put(g, new THREE.BufferGeometry(), std({ color: 0x5b3013, roughness: 0.9 })), x]);
  let end = TOP;
  put(g, new THREE.BoxGeometry(0.096, 0.05, 0.038), std({ color: 0xf1eee6, roughness: 1 }), [0, -0.004, 0]);
  return {
    group: g,
    rest: 0.05,
    eat: -0.75,
    tip: 0,
    home: [0.15, 0.2, 0.34],
    axis: SIDE,
    food: true,
    mouth: (v) => v.set(0, end, 0),
    set(k) {
      g.visible = k > 0.01;
      if (!g.visible) return;
      end = lerp(0.03, TOP, k);
      const s = new THREE.Shape();
      s.moveTo(-HALF, LOW);
      s.lineTo(HALF, LOW);
      s.lineTo(HALF, end);
      if (k < 0.99) for (let i = 1; i < 8; i++) s.lineTo(HALF - (i * HALF) / 4, end - 0.003 * (1 + Math.sin(i * 2.2 + k * 20)));
      s.lineTo(-HALF, end);
      s.closePath();
      let z = -0.0155;
      for (const [m, d] of layers) {
        m.geometry.dispose();
        m.geometry = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
        m.position.z = z;
        z += d;
      }
      for (const [m, x] of marks) {
        m.geometry.dispose();
        m.geometry = new THREE.BoxGeometry(0.005, Math.max(0.001, end - 0.03), 0.0322);
        m.position.set(x, (end + 0.022) / 2, 0);
      }
    },
    steam: null,
  };
}

/** For the guests on the café terrace, never for the player. `ember`: the burning end; glow(0..1). */
function cigarette() {
  const g = new THREE.Group(),
    R = 0.0042,
    CY = 0.056, // held between the fingertips, above the fist
    tip = std({ color: 0x8d8a86, roughness: 1, emissive: 0xff4a12, emissiveIntensity: 0.25 }),
    stick = put(g, new THREE.CylinderGeometry(R, R, 1, 14).rotateX(Math.PI / 2), std({ color: 0xf4f2ec, roughness: 0.9 })),
    coal = put(g, new THREE.CylinderGeometry(R * 0.95, R * 0.7, 0.007, 14).rotateX(Math.PI / 2), tip),
    ember = new THREE.Vector3();
  put(
    g,
    new THREE.CylinderGeometry(R * 1.03, R * 1.03, 0.022, 14).rotateX(Math.PI / 2),
    std({ color: 0xc98d4b, roughness: 0.8 }),
    [0, CY, -0.027],
  );
  return {
    group: g,
    mouth: (v) => v.set(0, CY, -0.036),
    rest: -0.35,
    eat: 0.05,
    tip: 0,
    home: [0.2, 0.14, 0.33],
    axis: SIDE,
    steam: null,
    ember,
    glow: (k) => (tip.emissiveIntensity = 0.25 + k * 3.2),
    set(k) {
      const l = 0.066 * k;
      stick.scale.z = l;
      stick.position.set(0, CY, -0.016 + l / 2);
      coal.position.set(0, CY, -0.016 + l + 0.003);
      ember.copy(coal.position);
    },
  };
}

const BUILD = {
    cigarette,
    paper,
    tea,
    simit,
    kruvasan,
    cheesecake,
    toast,
    burger,
    wrap,
    chicken,
    slice,
    kumpir,
    cone,
    corn,
    bowl,
  },
  TUMBLER = ['ice', 'milk', 'lemon', 'water', 'cola'];
/** model: a key of MODELS in game/treats.js. */
export function build(model, tone = null) {
  const it = BUILD[model]?.(tone) ?? (TUMBLER.includes(model) ? tumbler(model) : china(model, tone));
  it.k = it.sip = 0;
  it.level = 1;
  it.fog = it.steam === null ? () => {} : steam(it);
  it.set(1);
  return it;
}
