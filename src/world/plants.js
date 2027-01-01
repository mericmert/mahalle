import * as THREE from 'three';
import { farOnly } from '../core/post.js';
import { rng } from '../core/mathx.js';
import { once } from '../core/device.js';
import { eye, viewFirst } from '../core/lod.js';
import { sprites, surface } from './photos.js';

/**
 * PLANTS. Trees are grown: trunk, limbs, twigs, then leaf sprays at the twig ends.
 * Leaves are alpha-cut pictures of a spray, lit as part of a round crown, with light
 * shining through and a little wind. There are three levels of detail; one dissolves into the next
 * over a few metres, so a tree never changes its shape in front of you.
 */
export const wind = { value: 0 };
export const setWind = (t) => {
  wind.value = t;
};
function sprayTex(kind) {
  const S = 512,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'),
    r = rng(kind === 'fir' ? 5 : kind === 'box' ? 9 : 3);
  g.fillStyle = 'rgba(70,92,38,0)';
  g.fillRect(0, 0, S, S);
  const pics = sprites(kind === 'box' ? 'hedge' : kind),
    stamp = (x, y, a, l, flip = false) => {
      const p = pics[Math.floor(r() * pics.length)];
      g.save();
      g.translate(x, y);
      g.rotate(a + Math.PI / 2);
      const k = l / p.height;
      if (flip) g.scale(-1, 1);
      g.drawImage(p, (-p.width * k) / 2, -l, p.width * k, l);
      g.restore();
    };
  const leaf = (x, y, a, l) => stamp(x, y, a, l * (kind === 'box' ? 1.15 : 0.72), r() < 0.5); // photographed leaves, base on the twig
  const sprig = (x, y, a, l) => {
    const p = pics[Math.floor(r() * pics.length)],
      k = l / p.width;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(-1, r() < 0.5 ? 1 : -1);
    g.drawImage(p, -l, (-p.height * k) / 2, l, p.height * k);
    g.restore();
  };
  if (kind === 'fir') {
    g.strokeStyle = '#4b3f2c';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(S / 2, S);
    g.lineTo(S / 2, 60);
    g.stroke();
    for (let i = 0; i < 15; i++) {
      const y = S - 14 - i * 30,
        w = (1 - i / 17) * 225 + 46;
      for (const q of [-1, 1]) sprig(S / 2, y, -Math.PI / 2 + q * (1.05 + r() * 0.25), w * (0.85 + r() * 0.3));
    }
    sprig(S / 2, 130, -Math.PI / 2, 125);
  } else if (kind === 'box')
    for (let i = 0; i < 330; i++) {
      const a = r() * 6.28,
        d = Math.sqrt(r()) * 222;
      leaf(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, a + (r() - 0.5) * 1.8, 25 + r() * 15, 8 + r() * 4);
    }
  else {
    const twig = (x, y, a, l, n) => {
      const px = [],
        k = (r() - 0.5) * 0.06;
      g.strokeStyle = '#5b4a33';
      g.lineWidth = n ? 5 : 3;
      g.beginPath();
      g.moveTo(x, y);
      const st = 11,
        c2 = Math.floor(l / st);
      for (let i = 0; i < c2; i++) {
        a += k;
        x += Math.cos(a) * st;
        y += Math.sin(a) * st;
        g.lineTo(x, y);
        px.push([x, y, a]);
      }
      g.stroke();
      if (n)
        px.forEach(([X, Y, A], i) => {
          if (i > 3 && i % 9 === 4)
            for (const s of [-1, 1]) twig(X, Y, A + s * (0.6 + r() * 0.35), l * (0.6 - (i / c2) * 0.3), n - 1);
        });
      px.forEach(([X, Y, A], i) => {
        if (i < 2 && n) return;
        for (const s of [-1, 1])
          if (i % 4 === 0 && r() < 0.9) leaf(X, Y, A + s * (0.55 + r() * 0.6), 62 + r() * 30, 19 + r() * 9);
      });
      leaf(x, y, a, 50, 15);
    };
    twig(S / 2, S - 8, -Math.PI / 2, 420, 2);
  }
  // Bleed leaf colour into the clear area so mipmaps get no dark fringe
  const d = g.getImageData(0, 0, S, S),
    q = d.data;
  let R = 0,
    G = 0,
    B = 0,
    n = 0;
  for (let i = 0; i < q.length; i += 4)
    if (q[i + 3] > 200) {
      R += q[i];
      G += q[i + 1];
      B += q[i + 2];
      n++;
    }
  R /= n;
  G /= n;
  B /= n;
  for (let i = 0; i < q.length; i += 4) {
    const a = q[i + 3] / 255;
    q[i] = q[i] * a + R * (1 - a);
    q[i + 1] = q[i + 1] * a + G * (1 - a);
    q[i + 2] = q[i + 2] * a + B * (1 - a);
    q[i + 3] = Math.max(1, q[i + 3]);
  }
  const t = once(new THREE.DataTexture(new Uint8Array(q.buffer), S, S, THREE.RGBAFormat));
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Level of detail. Metres from the player where a level hands over to the next, and how long that takes. */
const LEVELS = [{ to: 34 }, { to: 95 }, { to: Infinity }],
  BLEND = 12;
const focusU = { value: new THREE.Vector2() };
/** Lets one level of trees dissolve in and out. The same pattern decides both, so the two levels never leave holes. */
function dissolve(m, level) {
  if (level === undefined) return m;
  const inner = m.onBeforeCompile,
    key = m.customProgramCacheKey(),
    from = level ? LEVELS[level - 1].to : -99,
    to = LEVELS[level].to === Infinity ? 1e5 : LEVELS[level].to;
  m.onBeforeCompile = (s) => {
    inner(s);
    s.uniforms.focusP = focusU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 focusP; varying vec2 vLevel;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n { float dF = distance(instanceMatrix[3].xz, focusP); vLevel = vec2(${level ? `clamp((dF - ${from.toFixed(1)}) / ${BLEND.toFixed(1)}, 0., 1.)` : '1.'}, ${to > 1e4 ? '0.' : `clamp((dF - ${to.toFixed(1)}) / ${BLEND.toFixed(1)}, 0., 1.)`}); }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLevel;')
      .replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n { float h = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (h >= vLevel.x || h < vLevel.y) discard; }',
      );
  };
  m.customProgramCacheKey = () => `${key}|level${level}`;
  return m;
}

const SWAY = `#include <begin_vertex>
  { vec3 wo = vec3(0.);
  #ifdef USE_INSTANCING
  wo = instanceMatrix[3].xyz;
  #endif
  float ph = wo.x * .35 + wo.z * .27, lf = position.x * 1.7 + position.y * 2.3 + position.z * 1.9; transformed.xz += (sin(windT * 1.1 + ph) + .5 * sin(windT * 2.3 + ph * 1.7)) * .012 * max(0., position.y - 1.) + vec2(sin(windT * 4.1 + lf), cos(windT * 3.6 + lf)) * .018 * leafy; }`;
/** kind: leaf, fir, box. `fade`: foliage between the lens and the player dissolves. */
export function leafMaterial(kind = 'leaf', { fade = true, still = false } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: sprayTex(kind),
    vertexColors: true,
    color: kind === 'fir' ? new THREE.Color(0.78, 0.72, 0.62) : new THREE.Color(0.74, 0.62, 0.66),
    roughness: 0.82,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    envMapIntensity: 0.6,
  });
  m.alphaToCoverage = true;
  m.userData.own = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.windT = wind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windT;')
      .replace('#include <begin_vertex>', still ? '#include <begin_vertex>' : SWAY.replace('leafy', '1.'));
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${fade ? 'float near = smoothstep(2.4, 5., length(vViewPosition)); vec2 q4 = mod(floor(gl_FragCoord.xy), 4.); if (near < .999 && near + .04 < fract(dot(q4, vec2(.25, .0625)) + mod(q4.x + q4.y, 2.) * .5)) discard;' : ''}\n{ vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (abs(dot(fn, normalize(vViewPosition))) < .24) discard; }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n { vec2 tz = vMapUv * 512.; float lod = .5 * log2(max(dot(dFdx(tz), dFdx(tz)), dot(dFdy(tz), dFdy(tz)))); diffuseColor.a = min(1., diffuseColor.a * (1. + max(0., lod) * ${kind === 'fir' ? '.05' : '.16'})); }`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #if NUM_DIR_LIGHTS > 0
        { vec3 Ls = directionalLights[0].direction; float thru = pow(max(0., dot(normalize(vViewPosition), -Ls)), 3.) + .22 * max(0., -dot(normal, Ls)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1.2, .45) * directionalLights[0].color * thru * .13 * smoothstep(.35, 1., vColor.r); }
        #endif`,
      );
  };
  m.customProgramCacheKey = () => `leaf${kind}${fade}${still}`;
  return m;
}
export function barkMaterial() {
  const m = new THREE.MeshStandardMaterial({ ...surface('bark'), vertexColors: true, color: new THREE.Color(2.1, 2, 1.95) });
  m.userData.own = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.windT = wind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windT;')
      .replace('#include <begin_vertex>', SWAY.replace('leafy', '0.'));
  };
  m.customProgramCacheKey = () => 'bark';
  return m;
}

class Cards {
  // leaf sprays and tubes, straight into buffers
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  card(pos, size, normal, r, shade, { up = null, asp = 1 } = {}) {
    const z = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).add(normal).normalize(),
      y = up ? up.clone() : new THREE.Vector3(r() - 0.5, r() * 0.9 - 0.15, r() - 0.5).addScaledVector(normal, 0.5);
    y.addScaledVector(z, -y.dot(z)).normalize();
    const x = new THREE.Vector3().crossVectors(y, z),
      b = this.p.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const q = pos
        .clone()
        .addScaledVector(x, (u - 0.5) * size * asp)
        .addScaledVector(y, (v - 0.35) * size);
      this.p.push(q.x, q.y, q.z);
      const n = normal
        .clone()
        .addScaledVector(x, (u - 0.5) * 0.7)
        .addScaledVector(y, (v - 0.5) * 0.5)
        .normalize();
      this.n.push(n.x, n.y, n.z);
      this.u.push(u, v);
      this.c.push(shade, shade, shade);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  tube(pts, radii, seg) {
    const b = this.p.length / 3,
      T = new THREE.Vector3(),
      X = new THREE.Vector3(),
      Y = new THREE.Vector3();
    let len = 0;
    pts.forEach((p, k) => {
      T.copy(pts[Math.min(k + 1, pts.length - 1)])
        .sub(pts[Math.max(k - 1, 0)])
        .normalize();
      X.set(1, 0, 0.13)
        .addScaledVector(T, -T.x - T.z * 0.13)
        .normalize();
      Y.crossVectors(T, X);
      if (k) len += p.distanceTo(pts[k - 1]);
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2,
          n = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a));
        this.p.push(p.x + n.x * radii[k], p.y + n.y * radii[k], p.z + n.z * radii[k]);
        this.n.push(n.x, n.y, n.z);
        this.u.push((s / seg) * 2, len * 0.9);
        const v = k === 0 ? 0.7 : 1;
        this.c.push(v, v, v);
      }
    });
    for (let k = 0; k < pts.length - 1; k++)
      for (let s = 0; s < seg; s++) {
        const a = b + k * (seg + 1) + s,
          c = a + seg + 1;
        this.i.push(a, a + 1, c, a + 1, c + 1, c);
      }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Returns { wood, leaves } for a broadleaf street tree about 5.6 m tall at scale 1. level: 0 near, 1 middle, 2 far. */
function broadleaf(seed, level) {
  const near = level === 0,
    twigs = level < 2;
  const r = rng(seed * 7919),
    wood = new Cards(),
    leaves = new Cards(),
    C = V(0, 3.85, 0),
    tips = [],
    bend = (a, b, amp) => {
      const m = a.clone().lerp(b, 0.5);
      m.x += (r() - 0.5) * amp;
      m.z += (r() - 0.5) * amp;
      m.y += r() * amp * 0.4;
      return new THREE.QuadraticBezierCurve3(a, m, b);
    };
  const top = V((r() - 0.5) * 0.3, 2.35, (r() - 0.5) * 0.3),
    trunk = bend(V(0, -0.1, 0), top, 0.3).getPoints(near ? 7 : 3);
  wood.tube(
    trunk,
    trunk.map((_, i) => 0.19 - (0.075 * i) / (trunk.length - 1) + (i === 0 ? 0.07 : 0)),
    near ? 12 : 6,
  );
  const limbs = 6 + (seed % 2);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * 6.283 + r() * 0.6,
      el = i === 0 ? 1.45 : 0.35 + r() * 0.75,
      l = 1.75 + r() * 0.7,
      e = top.clone().add(V(Math.cos(a) * Math.cos(el) * l, Math.sin(el) * l * 1.25, Math.sin(a) * Math.cos(el) * l)),
      c = bend(top.clone().add(V(0, -r() * 0.35, 0)), e, 0.5),
      P = c.getPoints(near ? 6 : 2);
    wood.tube(
      P,
      P.map((_, k) => 0.085 * (1 - (k / (P.length - 1)) * 0.72)),
      near ? 7 : 3,
    );
    tips.push(e);
    for (let j = 0; j < 4; j++) {
      const t = 0.4 + j * 0.17,
        s = c.getPoint(t),
        d = V(r() - 0.5, r() * 0.8 - 0.1, r() - 0.5)
          .normalize()
          .multiplyScalar(0.7 + r() * 0.5)
          .add(c.getTangent(t).multiplyScalar(0.45)),
        q = s.clone().add(d);
      tips.push(q, s.clone().lerp(q, 0.55));
      const Q = bend(s, q, 0.2);
      if (twigs) wood.tube(Q.getPoints(near ? 3 : 1), near ? [0.03, 0.022, 0.015, 0.007] : [0.028, 0.009], near ? 4 : 3);
    }
  }
  const n = [1400, 620, 330][level],
    size = [0.62, 0.88, 1.16][level];
  for (let i = 0; i < n; i++) {
    const p = tips[i % tips.length]
        .clone()
        .add(V(r() - 0.5, (r() - 0.5) * 0.8, r() - 0.5).multiplyScalar([1.05, 0.98, 0.9][level])),
      d = p.clone().sub(C);
    d.y *= 1.15;
    const k = Math.min(1, d.length() / 2.1);
    leaves.card(p, size * (0.75 + r() * 0.5), d.normalize(), r, (0.4 + 0.6 * k ** 1.4) * (0.82 + (0.18 * (p.y - 2)) / 3.6));
  }
  return { wood: wood.geo(), leaves: leaves.geo() };
}
/** Narrow or broad conifer. */
function conifer(seed, level, { h = 7, w = 0.9, droop = -0.2 } = {}) {
  const near = level === 0,
    r = rng(seed * 104729),
    wood = new Cards(),
    leaves = new Cards();
  wood.tube([V(0, -0.1, 0), V(0, h * 0.5, 0), V(0, h * 0.96, 0)], [0.17, 0.1, 0.02], near ? 9 : 5);
  const n = [2100, 950, 480][level],
    size = [0.44, 0.6, 0.78][level];
  for (let i = 0; i < n; i++) {
    const t = ((i + r()) / n) ** 0.8,
      y = 0.35 + t * (h - 0.4),
      R = w * (1 - t) ** 0.75 * (0.55 + r() * 0.5) + 0.03,
      a = i * 2.39996,
      d = V(Math.cos(a), 0, Math.sin(a)),
      p = d
        .clone()
        .multiplyScalar(R * 0.62)
        .setY(y);
    leaves.card(
      p,
      size * (0.6 + 0.5 * (1 - t)) * (w > 1.2 ? 1.45 : 1),
      d.clone().setY(0.35).normalize(),
      r,
      0.3 + 0.7 * r() ** 1.3,
      {
        asp: w > 1.2 ? 1 : 0.62,
        up: d
          .clone()
          .multiplyScalar(w > 1.2 ? 1 : 0.35)
          .setY(droop > 0 ? 0.3 : 0.9)
          .add(V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5))
          .normalize(),
      },
    );
  }
  return { wood: wood.geo(), leaves: leaves.geo() };
}
/** Clipped hedge: dark core with leaf sprays over every face. */
export function hedge(w, h, d, { density = 16, size = 0.34, seed = 1 } = {}) {
  const r = rng(seed + Math.round(w * 100)),
    c = new Cards(),
    faces = [
      [V(0, 1, 0), w, d, (a, b) => V(a, h, b)],
      [V(0, 0, 1), w, h, (a, b) => V(a, b + h / 2, d / 2)],
      [V(0, 0, -1), w, h, (a, b) => V(a, b + h / 2, -d / 2)],
      [V(1, 0, 0), d, h, (a, b) => V(w / 2, b + h / 2, a)],
      [V(-1, 0, 0), d, h, (a, b) => V(-w / 2, b + h / 2, a)],
    ];
  for (const [n, A, B, at] of faces)
    for (let i = 0, k = Math.ceil(A * B * density); i < k; i++) {
      const p = at((r() - 0.5) * A, (r() - 0.5) * B).addScaledVector(n, (r() - 0.7) * 0.1);
      c.card(
        p,
        size * (0.7 + r() * 0.6),
        n
          .clone()
          .add(V((r() - 0.5) * 0.7, 0.35, (r() - 0.5) * 0.7))
          .normalize(),
        r,
        0.45 + 0.55 * Math.min(1, p.y / h) * (0.75 + r() * 0.25),
      );
    }
  return c.geo();
}
let boxMat, core;
export function hedgeMesh(w, h, d, o) {
  boxMat ??= leafMaterial('box', { fade: false, still: true });
  core ??= new THREE.MeshStandardMaterial({ color: 0x141c0d, roughness: 1 });
  core.userData.own = true;
  const g = new THREE.Group(),
    a = new THREE.Mesh(hedge(w, h, d, o), boxMat),
    b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, h * 0.97, d * 0.9).translate(0, h * 0.485, 0), core);
  a.castShadow = a.receiveShadow = b.receiveShadow = true;
  g.add(a, b);
  return g;
}

/** Clipped ball of foliage for tubs, standing at its centre. */
export function crown(R, seed = 1) {
  boxMat ??= leafMaterial('box', { fade: false, still: true });
  const r = rng(Math.round(seed * 31) + 5),
    c = new Cards();
  for (let i = 0; i < 190; i++) {
    const y = 1 - (i + 0.5) / 95,
      a = i * 2.39996,
      q = Math.sqrt(1 - y * y),
      n = V(Math.cos(a) * q, y, Math.sin(a) * q);
    c.card(n.clone().multiplyScalar(R * (0.78 + r() * 0.2)), 0.36 * (0.8 + r() * 0.5), n, r, 0.55 + 0.45 * (y * 0.5 + 0.5));
  }
  const m = new THREE.Mesh(c.geo(), boxMat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** All trees of the map. Each kind is drawn once per level of detail, with only the trees that level needs. */
export class Forest {
  /** groups: [{ kind: 'leaf' | 'cypress' | 'fir', list: [{ x, y?, z, yaw?, s?, color? }] }] */
  constructor(groups) {
    this.root = new THREE.Group();
    this.sets = [];
    this.key = '';
    const barks = LEVELS.map((_, i) => dissolve(barkMaterial(), i));
    const leaves = {
      leaf: LEVELS.map((_, i) => dissolve(leafMaterial('leaf'), i)),
      fir: LEVELS.map((_, i) => dissolve(leafMaterial('fir'), i)),
    };
    for (const k of ['leaf', 'fir'])
      leaves[k].forEach((m) => {
        m.map = leaves[k][0].map;
      }); // one picture for all levels
    for (const { kind, list } of groups) {
      const variants = kind === 'leaf' ? 3 : 1;
      for (let v = 0; v < variants; v++) {
        const trees = list.filter((_, i) => i % variants === v).map(place);
        if (!trees.length) continue;
        const levels = LEVELS.map((_, i) => {
          const g =
            kind === 'leaf' ? broadleaf(v + 1, i) : conifer(v + 3, i, kind === 'fir' ? { h: 8, w: 1.75, droop: 0.5 } : {});
          return [
            this.mesh(g.wood, barks[i], trees.length, i),
            this.mesh(g.leaves, leaves[kind === 'leaf' ? 'leaf' : 'fir'][i], trees.length, i, true),
          ];
        });
        this.sets.push({ trees, levels });
      }
    }
  }
  mesh(geo, mat, n, level, tinted = false) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    if (level) farOnly(m);
    viewFirst(m);
    if (tinted) m.setColorAt(0, new THREE.Color(0xffffff));
    this.root.add(m);
    return m;
  }
  /** Sort the trees into levels: those in the picture first, then those close enough to throw a shadow into it. */
  update(focus, t) {
    wind.value = t;
    focusU.value.set(focus.x, focus.z);
    const key = eye.key + `${focus.x.toFixed(1)},${focus.z.toFixed(1)}`;
    if (key === this.key && !eye.off) return;
    this.key = key;
    for (const { trees, levels } of this.sets) {
      const n = levels.map(() => 0),
        view = levels.map(() => 0);
      for (const shadowsOnly of [false, true]) {
        for (const q of trees) {
          const d = Math.hypot(q.x - focus.x, q.z - focus.z);
          if (!shadowsOnly) q.seen = eye.sees(q.x, 4.5, q.z, 9);
          if (shadowsOnly ? q.seen || d > 125 : !q.seen) continue;
          LEVELS.forEach(({ to }, i) => {
            // while one level dissolves into the next, both are drawn
            if (d >= to + BLEND || (i && d <= LEVELS[i - 1].to)) return;
            const at = n[i]++;
            for (const m of levels[i]) {
              m.setMatrixAt(at, q.m);
              if (m.instanceColor) m.setColorAt(at, q.c);
            }
          });
        }
        if (!shadowsOnly)
          n.forEach((c, i) => {
            view[i] = c;
          });
      }
      levels.forEach((pair, i) =>
        pair.forEach((m) => {
          m.count = view[i];
          m.userData.all = n[i];
          m.visible = n[i] > 0;
          if (!n[i]) return;
          for (const a of [m.instanceMatrix, m.instanceColor])
            if (a) {
              a.clearUpdateRanges();
              a.addUpdateRange(0, n[i] * a.itemSize);
              a.needsUpdate = true;
            }
        }),
      );
    }
  }
}
function place(t) {
  const o = new THREE.Object3D();
  o.position.set(t.x, t.y ?? 0, t.z);
  o.rotation.set(0, t.yaw ?? t.x * 7.3, 0);
  Array.isArray(t.s) ? o.scale.set(...t.s) : o.scale.setScalar(t.s ?? 1);
  o.updateMatrix();
  return { x: t.x, z: t.z, m: o.matrix.clone(), c: new THREE.Color(t.color ?? 0xffffff) };
}
