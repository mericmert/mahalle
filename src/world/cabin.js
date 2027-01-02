import * as THREE from 'three';
import { smin, smax, rbox, limb, mesh } from '../core/sdf.js';
import { part, fuse, box, cyl, soft } from '../core/geo.js';
import { once } from '../core/device.js';
import { Dials } from './dials.js';
import { crop } from './mirrors.js';

/**
 * Inside the player's two cars, drawn by eye after press photos of both cabins (2021 Polo, 2023 A-Class). Car space: +x is the
 * car's left, where the driver sits; everything that faces the driver faces -z. Each material is one mesh.
 */
const PI = Math.PI;
/** What differs in colour. liner: roof and pillars; line: the strips of light. */
export const TRIM = {
  polo: {
    liner: 0xc3c5c6,
    dash: 0x3a3d41,
    low: 0x292b2e,
    seat: 0x303338,
    insert: 0x62676e,
    door: 0x4b4f55,
    stitch: 0x8b9096,
    line: 0xcfe4ff,
  },
  merc: {
    liner: 0xbfc0c0,
    dash: 0x313337,
    low: 0x242528,
    seat: 0x85512f,
    insert: 0x96603a,
    door: 0x85512f,
    stitch: 0xa9744f,
    line: 0x3fb4ff,
  },
};
const SATIN = 0xb9bdc2,
  BLACK = 0x0a0b0d,
  c = new THREE.Color();

/** Colours a shape by place: fn(x, y, z) gives a colour, or nothing to keep the one it has. */
function paint(g, fn) {
  const p = g.attributes.position,
    q = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const hex = fn(p.getX(i), p.getY(i), p.getZ(i));
    if (hex !== undefined) q.setXYZ(i, c.set(hex).r, c.g, c.b);
  }
  return g;
}
/** Little daylight reaches the footwells. */
function shade(g) {
  const p = g.attributes.position,
    q = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const k = 0.3 + 0.7 * THREE.MathUtils.smoothstep(p.getY(i), 0.35, 0.95);
    q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k);
  }
  return g;
}
/** Plastic and leather with a fine grain close up. quilt: seams across the middle of the front seats. */
function grained(roughness, quilt) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCab;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCab = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vCab;
      float cabH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float cabN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(cabH(i), cabH(i + vec3(1, 0, 0)), f.x), mix(cabH(i + vec3(0, 1, 0)), cabH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(cabH(i + vec3(0, 0, 1)), cabH(i + vec3(1, 0, 1)), f.x), mix(cabH(i + vec3(0, 1, 1)), cabH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float cabNear = 1. - smoothstep(.35, 1.3, length(vViewPosition));
      ${
        quilt
          ? 'float cabX = abs(abs(vCab.x) - .36); if (vCab.z > -.66 && cabX < .152) { float l = (vCab.y > .6 ? vCab.y : vCab.z) / .058, f = abs(fract(l) - .5); diffuseColor.rgb *= 1. - .5 * max(smoothstep(.43, .5, f), smoothstep(.146, .151, cabX)) * cabNear; }'
          : ''
      }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      if (cabNear > .01) { vec3 cabP = vCab * 820.; normal = normalize(normal + (vec3(cabN(cabP), cabN(cabP + 19.), cabN(cabP + 41.)) - .5) * .3 * cabNear); }`,
      );
  };
  m.customProgramCacheKey = () => `cabin${!!quilt}`;
  return m;
}

/** A flat picture that faces the driver; tilt leans its top away. */
export function panel(w, h, [x, y, z], tilt, material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.position.set(x, y, z);
  m.rotation.set(-tilt, PI, 0, 'YXZ');
  return m;
}

/** The round air vent of the Mercedes, like a small turbine. */
function turbine(x, y, z, R, { M, G, L }) {
  const at = { p: [x, y, z] };
  M.push(part(new THREE.TorusGeometry(R, 0.0055, 10, 40), SATIN, at));
  L.push(part(new THREE.TorusGeometry(R + 0.0075, 0.0016, 6, 40), 0xffffff, at));
  G.push(part(cyl(R, R, 0.006, 32).rotateX(PI / 2), 0x050506, { p: [x, y, z + 0.016] }));
  for (let i = 0; i < 12; i++)
    M.push(part(box(0.0026, R * 0.68, 0.014).translate(0, R * 0.6, 0).rotateY(0.55).rotateZ((i * PI) / 6), 0x8d9196, at));
  M.push(part(cyl(R * 0.27, R * 0.3, 0.02, 24).rotateX(PI / 2), SATIN, { p: [x, y, z - 0.002] }));
  G.push(part(cyl(R * 0.17, R * 0.17, 0.004, 20).rotateX(PI / 2), BLACK, { p: [x, y, z - 0.013] }));
}
/** A rectangular vent with slats. */
function grille(x, y, z, w, h, { S, M, G }) {
  G.push(part(soft(w + 0.016, h + 0.016, 0.012, 0.004), BLACK, { p: [x, y, z + 0.006] }));
  for (const q of [1, -1]) M.push(part(box(w + 0.012, 0.0022, 0.004), SATIN, { p: [x, y + q * (h / 2 + 0.006), z - 0.001] }));
  S.push(part(box(w, h, 0.004), 0x030304, { p: [x, y, z - 0.001] }));
  for (let i = 0; i < 4; i++)
    S.push(part(soft(w, 0.0042, 0.016, 0.0016), 0x3a3d41, { p: [x, y + h * (i / 4 - 0.375), z - 0.005], r: [0.35, 0, 0] }));
  M.push(part(soft(0.016, h * 0.3, 0.012, 0.003), 0x777b80, { p: [x, y, z - 0.013] }));
}

/** Front seat. sport: shoulders and headrest in one piece, as in the Mercedes. */
function seat(x, z, sport, t, { A, M }) {
  const lean = (Y, Z) => Z + (Y - 0.5) * 0.28;
  A.push(
    paint(
      part(
        mesh(
          (X, Y, Z) => {
            const s = Math.abs(X - x),
              b = lean(Y, Z);
            let d = smin(rbox(X, Y, Z, x, 0.46, z + 0.08, 0.235, 0.07, 0.25, 0.06), rbox(s, Y, Z, 0.205, 0.5, z + 0.06, 0.045, 0.07, 0.23, 0.04), 0.03);
            let k = smin(rbox(X, Y, b, x, 0.79, z - 0.2, 0.2, 0.3, 0.05, 0.05), rbox(s, Y, b, 0.198, 0.74, z - 0.17, 0.045, 0.23, 0.075, 0.042), 0.03);
            if (sport) k = smin(k, rbox(X, Y, b, x, 1.15, z - 0.185, 0.125, 0.125, 0.05, 0.05), 0.09);
            else k = smin(k, rbox(X, Y, b, x, 1.19, z - 0.17, 0.125, 0.085, 0.048, 0.045), 0.004);
            return smin(d, k, 0.07);
          },
          [x - 0.3, 0.34, z - 0.56],
          [x + 0.3, 1.32, z + 0.38],
          0.026,
        ),
        t.seat,
      ),
      (X) => (Math.abs(X - x) < 0.15 ? t.insert : undefined),
    ),
  );
  if (!sport)
    for (const q of [0.05, -0.05])
      M.push(part(cyl(0.006, 0.006, 0.09, 10), SATIN, { p: [x + q, 1.105, z - 0.355], r: [-0.28, 0, 0] }));
}

/** Door trim of both sides: a solid skin inside the body, with an armrest growing out of it. */
function doors(type, s, t, { S, M, G, L }) {
  const merc = type === 'merc',
    y1 = 0.925,
    z0 = -0.94,
    z1 = 0.84;
  for (const q of [1, -1]) {
    S.push(
      paint(
        part(
          mesh(
            (x, y, z) => {
              const ax = x * q,
                w = s.side(y);
              let d = smax(w - 0.062 - ax, ax - w + 0.012, 0.012);
              for (const c0 of [0.06, -0.72]) {
                d = smin(d, rbox(ax, y, z, w - 0.085, 0.695, c0, 0.05, 0.03, 0.25, 0.028), 0.035);
                d = smin(d, rbox(ax, y, z, w - 0.07, 0.43, c0 + 0.02, 0.045, 0.075, 0.3, 0.03), 0.03);
                d = smax(d, -rbox(ax, y, z, w - 0.055, 0.49, c0 + 0.02, 0.022, 0.05, 0.26, 0.015), 0.01); // the pocket
              }
              d = smax(d, y - y1, 0.03);
              d = smax(d, 0.3 - y, 0.02);
              return smax(d, Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2, 0.01);
            },
            [q > 0 ? 0.6 : -0.9, 0.28, z0 - 0.03],
            [q > 0 ? 0.9 : -0.6, y1 + 0.03, z1 + 0.03],
            0.022,
          ),
          t.low,
        ),
        (x, y, z) => {
          if (Math.abs(z + 0.33) < 0.012) return 0x060607; // between the doors
          if (y > 0.84) return t.dash;
          return y > 0.6 && y < 0.815 ? t.door : undefined;
        },
      ),
    );
    for (const c0 of [0.06, -0.72]) {
      const w = s.side(0.82) - 0.066;
      M.push(part(box(0.006, 0.011, 0.52), SATIN, { p: [q * w, 0.828, c0] }));
      L.push(part(box(0.004, 0.0035, 0.52), 0xffffff, { p: [q * (w - 0.002), 0.8195, c0] }));
      // Handle in its dish, window switches
      G.push(part(soft(0.008, 0.045, 0.13, 0.003), BLACK, { p: [q * (w + 0.002), 0.775, c0 + 0.17] }));
      M.push(part(soft(0.012, 0.017, 0.095, 0.004), SATIN, { p: [q * (w - 0.009), 0.777, c0 + 0.17] }));
      G.push(part(soft(0.05, 0.006, 0.12, 0.002), BLACK, { p: [q * (s.side(0.7) - 0.1), 0.7275, c0 + 0.14] }));
      for (const k of [0, 1]) M.push(part(soft(0.02, 0.007, 0.022, 0.002), 0x8d9196, { p: [q * (s.side(0.7) - 0.1), 0.7325, c0 + 0.12 + k * 0.04] }));
    }
    const r = merc ? 0.07 : 0.062;
    M.push(part(new THREE.TorusGeometry(r, 0.0035, 8, 36).rotateY(PI / 2), merc ? SATIN : 0x54585d, { p: [q * (s.side(0.45) - 0.066), 0.45, 0.58] }));
    S.push(part(cyl(r, r, 0.006, 32).rotateZ(PI / 2), 0x0b0c0d, { p: [q * (s.side(0.45) - 0.062), 0.45, 0.58] }));
  }
}

/** Floor, roof furniture, back seat and pedals: alike in both cars. */
function common(type, s, t, b) {
  const { S, A, M, G } = b,
    roof = s.roof(0.1);
  S.push(
    part(box(1.52, 0.05, 2.7), t.low, { p: [0, 0.27, -0.35] }),
    part(box(1.56, 0.64, 0.02), 0x0c0d0e, { p: [0, 0.56, 0.86] }),
    part(soft(0.42, 0.014, 0.5, 0.005), 0x2a2c2f, { p: [0.38, 0.3, 0.36] }),
    part(soft(0.42, 0.014, 0.5, 0.005), 0x2a2c2f, { p: [-0.38, 0.3, 0.36] }),
    part(cyl(0.034, 0.042, 0.3, 16), 0x0e0f10, { p: [0.36, 0.885, 0.38], r: [PI / 2 + 0.3, 0, 0] }),
    ...[0.37, -0.37].map((x) => part(soft(0.36, 0.014, 0.13, 0.005), 0x9c9d9d, { p: [x, roof - 0.1, 0.13], r: [0.3, 0, 0] })),
    part(soft(0.19, 0.03, 0.13, 0.012), t.liner, { p: [0, roof - 0.062, 0.1], r: [0.3, 0, 0] }),
  );
  G.push(
    part(soft(0.12, 0.006, 0.06, 0.002), BLACK, { p: [0, roof - 0.081, 0.095], r: [0.3, 0, 0] }),
    part(soft(0.25, 0.064, 0.016, 0.007), BLACK, { p: [0, 1.31, 0.33], r: [-0.12, 0, 0] }),
    part(cyl(0.008, 0.01, 0.07, 10), BLACK, { p: [0, 1.355, 0.345], r: [0.4, 0, 0] }),
  );
  for (const [x, w] of [
    [0.27, 0.05],
    [0.42, 0.085],
  ]) {
    M.push(part(soft(w, 0.085, 0.01, 0.003), 0x9a9ea2, { p: [x, 0.38, 0.66], r: [0.7, 0, 0] }));
    for (let i = -1; i < 2; i++) S.push(part(box(w * 0.8, 0.007, 0.012), 0x0a0a0b, { p: [x, 0.38 + i * 0.022, 0.659 + i * 0.019], r: [0.7, 0, 0] }));
  }
  const z = -1.02,
    lean = (Y, Z) => Z + (Y - 0.5) * 0.3;
  A.push(
    paint(
      part(
        mesh(
          (X, Y, Z) => {
            const a = Math.abs(X),
              k = lean(Y, Z);
            let d = smin(rbox(X, Y, Z, 0, 0.46, z + 0.1, 0.63, 0.075, 0.25, 0.06), rbox(X, Y, k, 0, 0.78, z - 0.17, 0.62, 0.27, 0.06, 0.055), 0.07);
            d = smin(d, rbox(a, Y, k, 0.36, 1.1, z - 0.16, 0.13, 0.075, 0.045, 0.04), 0.02);
            return d + 0.006 * Math.exp(-(((a - 0.13) / 0.012) ** 2));
          },
          [-0.68, 0.34, z - 0.5],
          [0.68, 1.22, z + 0.4],
          0.032,
        ),
        t.seat,
      ),
      (X) => (Math.abs(Math.abs(X) - 0.37) < 0.16 ? t.insert : undefined),
    ),
  );
}

/** One picture that never changes, lit from behind. */
function printed(w, h, draw) {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  draw(k.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(k);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: once(map) });
}
const FONT = '"Segoe UI","Helvetica Neue",Arial,sans-serif';

function mercDash(s, t, b, add) {
  const { S, A, M, G, L } = b;
  S.push(
    part(
      mesh(
        (X, Y, Z) => {
          let d = rbox(X, Y, Z, 0, 0.875, 0.76, 0.81, 0.062, 0.27, 0.055);
          d = smin(d, rbox(X, Y, Z, 0, 0.72, 0.79, 0.81, 0.15, 0.2, 0.05), 0.05);
          d = smin(d, rbox(X, Y, Z, 0, 0.63, 0.68, 0.17, 0.17, 0.18, 0.05), 0.07);
          return smin(d, rbox(X, Y, Z, 0, 0.42, 0.17, 0.125, 0.13, 0.56, 0.05), 0.08);
        },
        [-0.84, 0.27, -0.42],
        [0.84, 0.97, 1.06],
        0.027,
      ),
      t.dash,
    ),
  );
  // Stitching along the edge of the top
  for (let x = -0.76; x < 0.77; x += 0.0165) S.push(part(box(0.0095, 0.0018, 0.0018), t.stitch, { p: [x, 0.905, 0.4915] }));
  // Two screens under one sheet of glass
  const Y = 0.964,
    Z = 0.474,
    tilt = 0.12,
    off = (d) => [-Math.sin(tilt) * -d, -Math.cos(tilt) * d]; // d in front of the glass
  G.push(part(soft(0.655, 0.126, 0.016, 0.006), BLACK, { p: [0.17, Y, Z], r: [tilt, 0, 0] }));
  M.push(part(soft(0.659, 0.13, 0.01, 0.004), 0x6d7176, { p: [0.17, Y, Z + 0.006], r: [tilt, 0, 0] }));
  const [dy, dz] = off(0.0088),
    dials = new Dials('merc');
  add(
    panel(0.278, 0.106, [0.345, Y + dy, Z + dz], tilt, dials.cluster.material),
    panel(0.283, 0.106, [0.0, Y + dy, Z + dz], tilt, dials.centre.material),
  );
  // Vents, decor, the line of light
  for (const x of [-0.104, 0, 0.104]) turbine(x, 0.826, 0.487, 0.041, b);
  for (const q of [1, -1]) turbine(q * 0.715, 0.872, 0.48, 0.043, b);
  G.push(part(soft(0.335, 0.1, 0.02, 0.008), BLACK, { p: [0, 0.826, 0.503] }));
  for (const [x, w] of [
    [-0.43, 0.46],
    [0.43, 0.46],
  ]) {
    A.push(part(soft(w, 0.05, 0.016, 0.006), 0x6b4a2f, { p: [x, 0.848, 0.495], top: 1.2, bottom: 0.8 })); // open-pored wood
    M.push(part(box(w, 0.0035, 0.006), SATIN, { p: [x, 0.8215, 0.487] }));
    L.push(part(box(w, 0.0028, 0.005), 0xffffff, { p: [x, 0.8165, 0.488] }));
  }
  // Start button, lights switch
  M.push(part(cyl(0.021, 0.021, 0.012, 28).rotateX(PI / 2), SATIN, { p: [0.19, 0.785, 0.577] }));
  G.push(part(cyl(0.017, 0.017, 0.006, 28).rotateX(PI / 2), BLACK, { p: [0.19, 0.785, 0.57] }));
  // Climate: a bar of chrome switches
  G.push(part(soft(0.3, 0.038, 0.014, 0.005), BLACK, { p: [0, 0.748, 0.497] }));
  for (let i = 0; i < 9; i++) M.push(part(soft(0.026, 0.017, 0.018, 0.004), i % 4 ? 0x8d9196 : SATIN, { p: [(i - 4) * 0.0315, 0.748, 0.487], r: [0.25, 0, 0] }));
  add(
    panel(0.19, 0.014, [0, 0.7735, 0.4955], 0, printed(512, 38, (g, w, h) => {
      g.fillStyle = BLACK_CSS;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9d3dc';
      g.font = `600 30px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const [x, q] of [[70, '21,5°'], [190, 'A/C'], [320, 'AUTO'], [442, '21,5°']]) g.fillText(q, x, h / 2 + 1); // prettier-ignore
    })),
  );
  // Centre console: gloss lid, cup holders, touch pad, armrest
  G.push(part(soft(0.2, 0.012, 0.46, 0.004), BLACK, { p: [0, 0.556, 0.24] }));
  for (const q of [1, -1]) M.push(part(box(0.004, 0.008, 0.46), SATIN, { p: [q * 0.1, 0.56, 0.24] }));
  for (const x of [0.046, -0.046]) {
    M.push(part(new THREE.TorusGeometry(0.037, 0.0028, 8, 32).rotateX(PI / 2), SATIN, { p: [x, 0.564, 0.36] }));
    S.push(part(cyl(0.035, 0.035, 0.002, 28), 0x020202, { p: [x, 0.5635, 0.36] }));
  }
  M.push(part(soft(0.085, 0.008, 0.075, 0.003), 0x85898e, { p: [0, 0.565, 0.17] }));
  G.push(part(soft(0.075, 0.006, 0.065, 0.002), BLACK, { p: [0, 0.568, 0.17] }));
  A.push(part(soft(0.2, 0.075, 0.34, 0.028), t.seat, { p: [0, 0.6, -0.21] }));
  return dials;
}
const BLACK_CSS = '#08090b';

function poloDash(s, t, b, add) {
  const { S, A, M, G, L } = b;
  S.push(
    part(
      mesh(
        (X, Y, Z) => {
          let d = rbox(X, Y, Z, 0, 0.9, 0.75, 0.775, 0.06, 0.24, 0.05);
          d = smin(d, rbox(X, Y, Z, 0.36, 1.005, 0.6, 0.15, 0.03, 0.12, 0.028), 0.08); // over the instruments
          d = smin(d, rbox(X, Y, Z, 0, 0.72, 0.77, 0.775, 0.15, 0.2, 0.05), 0.05);
          d = smin(d, rbox(X, Y, Z, 0, 0.64, 0.68, 0.16, 0.17, 0.17, 0.045), 0.06);
          return smin(d, rbox(X, Y, Z, 0, 0.41, 0.17, 0.115, 0.12, 0.56, 0.045), 0.07);
        },
        [-0.81, 0.27, -0.42],
        [0.81, 1.07, 1.02],
        0.027,
      ),
      t.dash,
    ),
  );
  // One gloss panel for both screens, cut off at a slant on the passenger's side
  const tilt = 0.14,
    Y = 0.955,
    Z = 0.486,
    shape = new THREE.Shape(
      [[0.505, 0.06], [0.49, 0.074], [-0.27, 0.074], [-0.285, 0.062], [-0.225, -0.05], [-0.19, -0.074], [0.49, -0.074], [0.505, -0.06]].map(([x, y]) => new THREE.Vector2(x, y)), // prettier-ignore
    ),
    plate = (d, grow) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelThickness: 0.002, bevelSize: grow, bevelSegments: 2 }),
    dy = Math.sin(tilt) * 0.0032,
    dz = -Math.cos(tilt) * 0.0032;
  G.push(part(plate(0.012, 0.001), BLACK, { p: [0, Y, Z], r: [tilt, 0, 0] }));
  M.push(part(plate(0.008, 0.0035), 0x74787d, { p: [0, Y, Z + 0.0045], r: [tilt, 0, 0] }));
  const dials = new Dials('polo');
  add(
    panel(0.262, 0.1, [0.35, Y + dy, Z + dz], tilt, dials.cluster.material),
    panel(0.232, 0.131, [0.045, Y + dy, Z + dz], tilt, dials.centre.material),
    panel(0.05, 0.062, [-0.165, Y + 0.004 + dy, Z + dz], tilt, printed(160, 198, (g, w, h) => {
      g.fillStyle = BLACK_CSS;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#9aa4ad';
      g.font = `600 17px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('YOLCU AIRBAG', w / 2, 34, w - 10);
      g.fillStyle = '#e8a33a';
      g.fillText('AÇIK', w / 2, 58);
      g.lineWidth = 7;
      g.lineJoin = 'round';
      g.strokeStyle = '#ff4a35';
      for (const r of [44, 20]) {
        g.beginPath();
        for (let i = 0; i < 3; i++) g.lineTo(w / 2 + Math.sin((i * 2 * PI) / 3) * r, 138 - Math.cos((i * 2 * PI) / 3) * r);
        g.closePath();
        g.stroke();
      }
    })),
  );
  // Satin decor for the passenger, one bright line all the way across with light under it
  M.push(part(soft(0.43, 0.062, 0.014, 0.006), 0x70757b, { p: [-0.525, 0.925, 0.499], r: [0.1, 0, 0] }));
  M.push(part(box(1.46, 0.0042, 0.008), SATIN, { p: [0, 0.8735, 0.494] }));
  L.push(part(box(1.46, 0.0026, 0.005), 0xffffff, { p: [0, 0.8692, 0.496] }));
  for (const q of [1, -1]) {
    grille(q * 0.066, 0.825, 0.498, 0.108, 0.05, b);
    grille(q * 0.67, 0.835, 0.503, 0.115, 0.052, b);
  }
  // Climate panel with its touch sliders
  G.push(part(soft(0.256, 0.058, 0.014, 0.005), BLACK, { p: [0, 0.752, 0.494], r: [0.08, 0, 0] }));
  add(
    panel(0.24, 0.045, [0, 0.7527, 0.4862], 0.08, printed(768, 144, (g, w, h) => {
      g.fillStyle = BLACK_CSS;
      g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const x of [104, w - 104]) {
        g.fillStyle = '#f2f6fa';
        g.font = `600 48px ${FONT}`;
        g.fillText('21,5°', x, 48);
        const k = g.createLinearGradient(x - 74, 0, x + 74, 0);
        k.addColorStop(0, '#3b8dff');
        k.addColorStop(1, '#ff4b3a');
        g.fillStyle = k;
        g.fillRect(x - 74, 96, 148, 9);
      }
      g.font = `600 27px ${FONT}`;
      g.fillStyle = '#aeb9c3';
      for (const [x, y, q] of [[270, 44, 'A/C'], [384, 44, 'AUTO'], [498, 44, 'SYNC']]) g.fillText(q, x, y); // prettier-ignore
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i < 3 ? '#f2f6fa' : '#3a434b';
        g.fillRect(291 + i * 28, 104 - i * 4, 18, 8 + i * 4);
      }
    })),
  );
  // Tray, lever with its boot, handbrake, armrest
  S.push(part(soft(0.2, 0.05, 0.02, 0.006), 0x050506, { p: [0, 0.685, 0.503] }));
  G.push(part(soft(0.13, 0.012, 0.2, 0.004), BLACK, { p: [0, 0.534, 0.25] }));
  M.push(part(soft(0.136, 0.008, 0.206, 0.003), SATIN, { p: [0, 0.533, 0.25] }));
  A.push(part(cyl(0.02, 0.046, 0.07, 20), 0x141517, { p: [0, 0.572, 0.27] }));
  M.push(part(cyl(0.013, 0.02, 0.014, 20), SATIN, { p: [0, 0.612, 0.27] }), part(cyl(0.0085, 0.0085, 0.05, 14), SATIN, { p: [0, 0.632, 0.27] }));
  A.push(
    part(
      mesh((X, Y, Z) => smin(rbox(X, Y, Z, 0, 0.678, 0.262, 0.024, 0.028, 0.03, 0.022), limb(X, Y, Z, [0, 0.66, 0.27], [0, 0.69, 0.235], 0.02, 0.018), 0.02), [-0.05, 0.62, 0.19], [0.05, 0.73, 0.32], 0.009), // prettier-ignore
      0x17181a,
    ),
  );
  G.push(part(soft(0.03, 0.003, 0.03, 0.001), BLACK, { p: [0, 0.7065, 0.26] }));
  for (const x of [0.035, -0.035]) S.push(part(cyl(0.033, 0.033, 0.002, 24), 0x020202, { p: [x, 0.532, 0.095] }));
  A.push(part(mesh((X, Y, Z) => limb(X, Y, Z, [-0.055, 0.55, -0.2], [-0.055, 0.6, -0.005], 0.014, 0.0175), [-0.09, 0.52, -0.23], [-0.02, 0.63, 0.03], 0.009), 0x17181a)); // prettier-ignore
  M.push(part(cyl(0.008, 0.008, 0.02, 12), SATIN, { p: [-0.055, 0.605, 0.015], r: [PI / 2 - 0.25, 0, 0] }));
  A.push(part(soft(0.11, 0.055, 0.26, 0.022), t.seat, { p: [0.03, 0.6, -0.3] }));
  return dials;
}

/** Steering wheel in its own space: x across, y up the rim, the driver at -z. The rim is R 0.18 and 33 mm thick: see hold(). */
function steering(type, t) {
  const A = [],
    G = [],
    M = [],
    L = [],
    rim = new THREE.TorusGeometry(0.18, 0.0165, 18, 88),
    p = rim.attributes.position;
  // Flat at the bottom
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.13) p.setY(i, -0.13 + (p.getY(i) + 0.13) * 0.72);
  rim.computeVertexNormals();
  A.push(part(rim, 0x191a1c));
  const star = (r) => {
    M.push(part(new THREE.TorusGeometry(r, r * 0.11, 8, 40), 0xe3e6e9, { p: [0, 0, -0.0305] }));
    for (let i = 0; i < 3; i++) M.push(part(new THREE.ConeGeometry(r * 0.17, r * 0.97, 4).translate(0, r * 0.485, 0).scale(1, 1, 0.5).rotateZ((i * 2 * PI) / 3), 0xe3e6e9, { p: [0, 0, -0.0305] })); // prettier-ignore
  };
  const pad = (rx, ry) =>
    A.push(part(mesh((X, Y, Z) => smax((Math.hypot(X, (Y * rx) / ry, Math.max(0, Math.abs(X) + Math.abs(Y) - rx) * 0.4) - rx) * 0.9, Math.abs(Z + 0.006 - 0.9 * (X * X + Y * Y)) - 0.022, 0.016), [-rx - 0.02, -ry - 0.02, -0.05], [rx + 0.02, ry + 0.02, 0.04], 0.009), 0x1c1d1f)); // prettier-ignore
  const bar = (list, a, b0, w, d, hex, z = 0) => {
    const l = Math.hypot(b0[0] - a[0], b0[1] - a[1]);
    list.push(part(soft(l, w, d, Math.min(w, d) * 0.3), hex, { p: [(a[0] + b0[0]) / 2, (a[1] + b0[1]) / 2, z], r: [0, 0, Math.atan2(b0[1] - a[1], b0[0] - a[0])] })); // prettier-ignore
  };
  if (type === 'merc') {
    pad(0.066, 0.06);
    star(0.024);
    for (const q of [1, -1]) {
      for (const y of [0.017, -0.017]) {
        bar(G, [q * 0.05, y], [q * 0.168, y * 0.72], 0.022, 0.014, BLACK, -0.008);
        bar(M, [q * 0.055, y * 1.66], [q * 0.168, y * 1.38], 0.0024, 0.015, SATIN, -0.008);
        for (let i = 0; i < 3; i++) L.push(part(box(0.009, 0.0022, 0.001), 0x8fa0ae, { p: [q * (0.083 + i * 0.027), y * (0.93 - i * 0.06), -0.0155] }));
      }
      bar(M, [q * 0.017, -0.045], [q * 0.026, -0.158], 0.016, 0.014, 0xa4a8ad, -0.002);
    }
    bar(G, [0, -0.05], [0, -0.155], 0.03, 0.01, BLACK, 0.002);
  } else {
    pad(0.064, 0.058);
    // VW: ring, V over W
    const z = -0.0305,
      w = 0xe3e6e9,
      line = (x0, y0, x1, y1) => {
        for (const q of [1, -1]) bar(M, [q * x0, y0], [q * x1, y1], 0.0031, 0.003, w, z);
      };
    M.push(part(new THREE.TorusGeometry(0.0225, 0.0019, 8, 40), w, { p: [0, 0, z] }));
    line(0.0078, 0.0195, 0, 0.0025);
    line(0.0165, 0.0135, 0.0078, -0.0165);
    line(0.0078, -0.0165, 0, -0.001);
    for (const q of [1, -1]) {
      const shape = new THREE.Shape([[0.05, 0.022], [0.166, 0.016], [0.17, 0], [0.16, -0.024], [0.05, -0.03]].map(([x, y]) => new THREE.Vector2(q * x, y))); // prettier-ignore
      G.push(part(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), BLACK, { p: [0, 0, -0.015] })); // prettier-ignore
      bar(M, [q * 0.06, -0.033], [q * 0.16, -0.0265], 0.0026, 0.014, SATIN, -0.009);
      for (let i = 0; i < 3; i++) for (const y of [0.011, -0.011]) L.push(part(box(0.009, 0.0022, 0.001), 0x8fa0ae, { p: [q * (0.082 + i * 0.029), y, -0.0178] })); // prettier-ignore
      bar(M, [q * 0.022, -0.05], [q * 0.029, -0.158], 0.0045, 0.015, SATIN, -0.002);
    }
    bar(G, [0, -0.05], [0, -0.157], 0.048, 0.01, BLACK, 0.001);
  }
  return { A, G, M, L };
}

/**
 * Everything inside the car. Returns the group for the body, the steering wheel (turn its z), the displays and the mirror; `glow(night)`
 * sets how bright the strips of light are.
 */
export function buildCabin(type, s) {
  const t = TRIM[type],
    root = new THREE.Group(),
    b = { S: [], A: [], M: [], G: [], L: [] }, // plastic, seats and leather, metal, gloss black, light
    mats = {
      S: grained(0.84),
      A: grained(0.62, true),
      M: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 1 }),
      G: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1 }),
      L: new THREE.MeshBasicMaterial({ vertexColors: true }),
    },
    build = (lists, parent, dim) => {
      for (const k of 'SAMGL') {
        if (!lists[k]?.length) continue;
        const g = fuse(lists[k]),
          m = new THREE.Mesh(dim && k !== 'L' ? shade(g) : g, mats[k]);
        m.receiveShadow = k !== 'L';
        parent.add(m);
      }
    };
  common(type, s, t, b);
  for (const x of [0.36, -0.36]) seat(x, -0.2, type === 'merc', t, b);
  doors(type, s, t, b);
  const dials = (type === 'merc' ? mercDash : poloDash)(s, t, b, (...q) => root.add(...q));
  // Indicator and wiper stalks
  for (const q of [1, -1])
    b.G.push(
      part(mesh((X, Y, Z) => limb(X, Y, Z, [0.36 + q * 0.03, 0.915, 0.285], [0.36 + q * 0.165, 0.945, 0.262], 0.0075, 0.0105), [0.36 + Math.min(q * 0.18, 0), 0.89, 0.24], [0.36 + Math.max(q * 0.18, 0), 0.97, 0.31], 0.008), BLACK), // prettier-ignore
    );
  build(b, root, true);
  const wheelRim = new THREE.Group();
  wheelRim.position.set(0.36, 0.93, 0.2);
  wheelRim.rotation.x = 0.4;
  build(steering(type, t), wheelRim, false);
  root.add(wheelRim);
  const silver = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.04, metalness: 1 }),
    mirror = panel(0.234, 0.05, [0, 1.3099, 0.3212], -0.12, silver);
  crop(mirror.geometry, 'middle', 0.234, 0.05);
  root.add(mirror);
  const line = new THREE.Color(t.line),
    glow = (night) => {
      mats.L.color.copy(line).multiplyScalar(0.35 + night * 0.9);
      dials.dim(night);
    };
  glow(0);
  return { root, wheelRim, dials, glow, mirror };
}
