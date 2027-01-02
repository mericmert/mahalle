import * as THREE from 'three';
import { farOnly } from '../core/post.js';
import { eye, viewFirst } from '../core/lod.js';
import { smin, smax, rbox, ellipsoid, limb, mesh } from '../core/sdf.js';
import { part, fuse, box, cyl } from '../core/geo.js';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';

import { textSign } from './textures.js';
import { POLO, MERC, SEDAN, VAN } from './carSpecs.js';
import { H0, drawPolo, drawPlain } from './carPaint.js';
import { drawMerc } from './mercPaint.js';
import { buildCabin, TRIM } from './cabin.js';
import { crop } from './mirrors.js';

function field(s) {
  const plane = ([[z0, y0], [z1, y1]], sign) => {
      const dz = z1 - z0,
        dy = y1 - y0,
        l = Math.hypot(dz, dy),
        nz = (dy / l) * sign,
        ny = Math.abs(dz) / l;
      return (y, z) => (z - z0) * nz + (y - y0) * ny;
    },
    screen = plane(s.screen, 1),
    back = plane(s.back, -1);
  const k = s.L / 4.074,
    zf = s.axles[0],
    zr = s.axles[1],
    low = s.screen[0][1] - 0.13,
    hw = s.W / 2,
    [sy, sz] = s.spoiler ?? [];
  return (x, y, z) => {
    const ax = Math.abs(x),
      u = ax / hw,
      u2 = u * u,
      u6 = u2 * u2 * u2;
    let w = s.side(y) - 0.07 * Math.max(0, z - zf + 0.2) ** 2 - 0.055 * Math.max(0, zr + 0.25 - z) ** 2;
    for (const a of [zf, zr]) {
      const d = Math.hypot(z - a, y - s.wheel);
      w += 0.011 * Math.exp(-(((d - s.arch - 0.02) / 0.055) ** 2)) * (y > 0.24 ? 1 : 0.4);
    }
    let d = smax(ax - w, (z - s.nose(y) + 0.05 * u2 + 0.1 * u6) * 0.95, 0.3 * k);
    d = smax(d, (s.tail(y) + 0.035 * u2 + 0.06 * u6 - z) * 0.97, 0.2 * k);
    d = smax(d, (y - s.hood(z) + 0.035 * u2) * 0.96, 0.06);
    d = smax(d, 0.17 - y, 0.05);
    const uc = ax / 0.62,
      c2 = uc * uc,
      gw = s.cabin(y) - 0.045 * Math.max(0, -z - 0.5) ** 1.6;
    let g = smax(ax - gw, y - s.roof(z) + 0.03 * c2, 0.11);
    g = smax(g, screen(y, z) + 0.045 * c2, 0.07);
    g = smax(g, back(y, z) + 0.03 * c2, 0.05);
    g = smax(g, low - y, 0.02);
    d = smin(d, g, 0.03);
    if (s.spoiler) d = smin(d, rbox(x, y + (z - sz) * -0.12, z, 0, sy - 0.03 * c2, sz, 0.52, 0.026, 0.13, 0.024), 0.05);
    return d;
  };
}

// ---- Material: picks an elevation by surface direction, in the car's own space ----
/** inside: colours of the shell seen from the seats, { liner, low }. */
function skin(sheets, s, { glass = false, solid = false, color = 0xffffff, inside } = {}) {
  const [S, F, R] = sheets,
    [sa, sd] = S.maps,
    [fa, fd] = F.maps,
    [ra, rd] = R.maps,
    u = {
      sa,
      sd,
      fa,
      fd,
      ra,
      rd,
      rS: new THREE.Vector4(S.u0, H0, S.u1 - S.u0, S.top - H0),
      rF: new THREE.Vector4(F.u0, H0, F.u1 - F.u0, F.top - H0),
      ax: new THREE.Vector4(s.axles[0], s.axles[1], s.wheel, s.arch),
      lampF: 0,
      lampR: 0,
      inR: new THREE.Color(inside?.liner ?? 0x343434),
      inD: new THREE.Color(inside?.low ?? 0x343434),
    };
  const m = glass
    ? new THREE.MeshPhysicalMaterial({
        color: 0x0c1012,
        roughness: 0.02,
        metalness: 0,
        transparent: true,
        opacity: 0.5,
        envMapIntensity: 1.5,
        side: THREE.FrontSide,
        depthWrite: false,
      })
    : new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.4,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.035,
        side: THREE.DoubleSide,
        envMapIntensity: 1.1,
      });
  if (!glass && !solid) m.alphaToCoverage = true;
  const uni = Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }]));
  m.userData.u = uni;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO, vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vO, vN; uniform sampler2D sa, sd, fa, fd, ra, rd; uniform vec4 rS, rF, ax; uniform float lampF, lampR; uniform vec3 inR, inD; float carK, carH, carE = 0.;
      vec3 carBump(vec3 p, vec3 n, float h, float face){ vec3 X = dFdx(p), Y = dFdy(p), a = cross(Y, n), b = cross(n, X); float d = dot(X, a) * face; vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); return normalize(n - clamp(g / max(abs(d), 1e-9), -1.5, 1.5)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 cn = abs(normalize(vN)); float w1 = length(vO.yz - vec2(ax.z, ax.x)), w2 = length(vO.yz - vec2(ax.z, ax.y)); if (min(w1, w2) < ax.w && abs(vO.x) > .4) discard;
      vec2 us = (vec2(vO.z, vO.y) - rS.xy) / rS.zw, uf = (vec2(vO.x, vO.y) - rF.xy) / rF.zw; bool sid = cn.x > max(cn.z, cn.y * .8), fro = vN.z > -.02 || vO.z > .0; if (!fro) uf.x = 1. - uf.x;
      vec4 A = sid ? texture2D(sa, us) : fro ? texture2D(fa, uf) : texture2D(ra, uf), D = sid ? texture2D(sd, us) : fro ? texture2D(fd, uf) : texture2D(rd, uf); vec2 du = fwidth(uf) + fwidth(us); if (sid && du.x > .2) { A = textureLod(sa, us, 2.); D = textureLod(sd, us, 2.); }
      ${
        glass
          ? 'float cut = smoothstep(-.5, .5, (D.r - .5) / max(fwidth(D.r), .001)); if (cut < .02) discard; diffuseColor.a = (sid && vO.z < -.2 || !fro ? .84 : .42) * cut; carK = 0.; carH = 0.;'
          : solid
            ? 'carK = D.g; carH = D.b; diffuseColor.rgb = mix(A.rgb, diffuseColor.rgb * A.rgb, 1. - step(.12, carK)); if (D.r > .5) { diffuseColor.rgb = vec3(.012); carK = .5 + .25; }'
            : `diffuseColor.a = smoothstep(-.5, .5, (.5 - D.r) / max(fwidth(D.r), .001)); if (diffuseColor.a < .02) discard; carK = D.g; carH = D.b; carE = step(.28, fwidth(carK)); float paint = max(1. - step(.12, carK), carE); diffuseColor.rgb = mix(A.rgb, diffuseColor.rgb * A.rgb, paint);
      if (!gl_FrontFacing) { diffuseColor.rgb = mix(inD, inR, smoothstep(.95, 1., vO.y - .16 * smoothstep(.62, .84, vO.z))); carK = 1.; carH = 0.; }`
      }`,
      );
    if (!glass)
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = carK < .12 ? roughness : carK < .38 ? .06 : carK < .62 ? .14 : carK < .87 ? .08 : .62;',
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = carK > .38 && carK < .62 && carE < .5 ? 1. : 0.;')
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n normal = carBump(-vViewPosition, normal, carH * .016, gl_FrontFacing ? 1. : -1.);',
        )
        .replace('#include <clearcoat_normal_fragment_begin>', '#ifdef USE_CLEARCOAT\n vec3 clearcoatNormal = normal;\n#endif')
        .replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\n material.clearcoat *= 1. - step(.87, carK);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          'if (carK > .12 && carK < .38) { float hot = vO.z > 0. ? smoothstep(.55, .95, min(A.r, A.b)) * lampF : smoothstep(.45, .95, A.r) * lampR; totalEmissiveRadiance += A.rgb * A.rgb * hot; }',
        );
  };
  m.customProgramCacheKey = () => `car${glass}${solid}`;
  return m;
}

// ---- Wheels ----
/** pairs: spokes stand two by two, as on the Polo; otherwise ten alike. */
export function wheelGeo(R = 0.311, W = 0.195, rim = 0.212, fine = true, pairs = true) {
  const n = fine ? 64 : 28,
    h = W / 2,
    P = [
      [rim - 0.008, h * 0.82],
      [rim + 0.006, h * 0.95],
      [rim + 0.03, h],
      [R - 0.045, h * 1.02],
      [R - 0.016, h * 0.93],
      [R - 0.003, h * 0.76],
      [R, h * 0.6],
    ],
    tread = [];
  for (const q of [0.42, 0.14, -0.14, -0.42])
    tread.push([R, h * (q + 0.06)], [R - 0.007, h * (q + 0.05)], [R - 0.007, h * (q - 0.05)], [R, h * (q - 0.06)]);
  const prof = [...P, ...(fine ? tread : []), ...[...P].reverse().map(([r, x]) => [r, -x])].map(
      ([r, x]) => new THREE.Vector2(r, x),
    ),
    tyre = part(new THREE.LatheGeometry(prof, n), 0x1a1a1b),
    turn = (g) => g.rotateZ(-Math.PI / 2);
  const face = h * 0.72,
    dark = [
      part(
        new THREE.LatheGeometry(
          [
            [rim - 0.004, -h * 0.8],
            [rim - 0.022, -h * 0.6],
            [rim - 0.024, h * 0.5],
            [rim - 0.006, h * 0.82],
          ].map(([r, x]) => new THREE.Vector2(r, x)),
          n,
        ),
        0x24272a,
      ),
      part(new THREE.CircleGeometry(rim - 0.02, n).rotateX(-Math.PI / 2).translate(0, -h * 0.2, 0), 0x0c0d0e),
      part(cyl(0.125, 0.125, 0.02, n), 0x6d6f72, { p: [0, -h * 0.05, 0] }),
      part(cyl(0.062, 0.07, 0.05, 24), 0x1a1c1f, { p: [0, face - 0.03, 0] }),
    ],
    metal = [
      part(new THREE.TorusGeometry(rim - 0.004, 0.0055, 8, n).rotateX(Math.PI / 2), 0xc4c8cc, { p: [0, h * 0.84, 0] }),
      part(cyl(0.028, 0.03, 0.012, 24), 0xb9bdc1, { p: [0, face, 0] }),
    ];
  for (let i = 0; i < 10; i++) {
    // five pairs of turned blades, as on the photographed car
    const a = pairs ? Math.floor(i / 2) * Math.PI * 0.4 + (i % 2 ? 0.3 : -0.3) : i * Math.PI * 0.2,
      sh = new THREE.Shape(),
      lean = pairs ? (i % 2 ? 1 : -1) : 0.4;
    sh.moveTo(0.05, -0.011);
    sh.lineTo(0.12, -0.018 + lean * 0.006);
    sh.lineTo(rim - 0.012, -0.027 + lean * 0.016);
    sh.lineTo(rim - 0.008, 0.02 + lean * 0.016);
    sh.lineTo(0.12, 0.014 + lean * 0.006);
    sh.lineTo(0.05, 0.011);
    metal.push(
      part(
        new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 2 }).rotateX(
          -Math.PI / 2,
        ),
        0xcdd1d4,
        { p: [0, face - 0.014, 0], r: [0, a, 0] },
      ),
    );
    dark.push(
      part(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2), 0x15171a, {
        p: [0, face - 0.046, 0],
        r: [0, a, 0],
      }),
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4 + 0.6;
    dark.push(part(cyl(0.009, 0.009, 0.02, 8), 0x8d9195, { p: [Math.cos(a) * 0.047, face - 0.008, Math.sin(a) * 0.047] }));
  }
  return { tyre: turn(tyre), dark: turn(fuse(dark)), metal: turn(fuse(metal)) }; // outer face looks to +x
}

const SPECS = { polo: POLO, merc: MERC, sedan: SEDAN, van: VAN, police: SEDAN, ambulance: VAN },
  drawn = {};
/** Smooth shell and drawn elevations for one car type. */
export function carKit(type, step, px) {
  const s = SPECS[type],
    f = field(s),
    L = s.L / 2 + 0.06,
    W = s.W / 2 + 0.05,
    geo = mesh(f, [-W, 0.1, -L], [W, s.H + 0.06, L], step, { walk: 4 });
  const sheets = (drawn[type] ??= (type === 'polo' ? drawPolo(px) : type === 'merc' ? drawMerc(px) : drawPlain(s, type, px)).map((q) =>
    Object.assign(q, { maps: q.tex() }),
  ));
  return { s, geo, sheets, skin: (o) => skin(sheets, s, o) };
}

/** What differs between the player's cars, besides the shape: dx and dz move the mirrors, handles are [z, y] each. */
const FIT = {
  polo: {
    px: 1000,
    paint: 0xf3f4f5,
    dx: 0,
    dz: 0,
    rail: 0.888,
    handles: [
      [-0.115, 0.811],
      [-1.0, 0.846],
    ],
    fin: [1.4, -1.34],
    wheel: [0.195, 0.212],
  },
  merc: {
    px: 800,
    paint: 0x6e070e,
    dx: 0.022,
    dz: 0.06,
    rail: 0.908,
    handles: [
      [-0.1, 0.8],
      [-1.06, 0.825],
    ],
    fin: [1.398, -1.32],
    wheel: [0.215, 0.232],
  },
};
/** A car of the player's: body, glass, cabin, four wheels that roll and steer, working lights. */
export function buildCar(type = 'polo') {
  const fit = FIT[type],
    kit = carKit(type, 0.026, fit.px),
    s = kit.s,
    { dx, dz, rail } = fit,
    root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const paint = kit.skin({ color: fit.paint, inside: TRIM[type] }),
    glass = kit.skin({ glass: true }),
    shell = new THREE.Mesh(kit.geo, paint),
    pane = new THREE.Mesh(kit.geo, glass);
  shell.castShadow = shell.receiveShadow = true;
  pane.renderOrder = 13;
  body.add(shell, pane);
  const add = (geo, m, parent = body) => {
    const q = new THREE.Mesh(geo, m);
    q.castShadow = q.receiveShadow = true;
    parent.add(q);
    return q;
  };
  const white = new THREE.MeshPhysicalMaterial({ color: fit.paint, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.04 }),
    black = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.55 });
  // Mirrors, handles, aerial, underbody
  const mirror = mergeGeometries(
      [1, -1].map((q) =>
        mesh(
          (x, y, z) =>
            smax(
              smax(
                ellipsoid(x, y, z, q * 0.935, 1.0, 0.655, 0.135, 0.098, 0.115),
                rbox(x, y, z, q * 0.945, 1.022, 0.7, 0.112, 0.07, 0.09, 0.045),
                0.03,
              ),
              0.628 - z,
              0.015,
            ),
          [q * 0.945 - 0.13, 0.9, 0.58],
          [q * 0.945 + 0.13, 1.12, 0.8],
          0.014,
        ),
      ),
    ),
    stalk = mergeGeometries(
      [1, -1].map((q) =>
        mesh(
          (x, y, z) =>
            smin(
              limb(x, y, z, [q * 0.8, 0.955, 0.7], [q * 0.94, 0.965, 0.69], 0.03, 0.045, 0.8),
              ellipsoid(x, y, z, q * 0.945, 0.97, 0.69, 0.1, 0.035, 0.066),
              0.02,
            ),
          [q * 0.87 - 0.2, 0.88, 0.58],
          [q * 0.87 + 0.2, 1.06, 0.8],
          0.014,
        ),
      ),
    );
  // Both mirrors are turned towards the driver and sit close to the door, so that the glass fills its frame seen from the seat
  const aim = (q) =>
      new THREE.Matrix4()
        .makeRotationY(q * 0.3)
        .premultiply(new THREE.Matrix4().makeTranslation(q * (0.915 + dx), 0, 0.66 + dz))
        .multiply(new THREE.Matrix4().makeTranslation(-q * 0.945, 0, -0.66)),
    sides = { 1: aim(1), '-1': aim(-1) },
    at = new THREE.Vector3();
  for (const g of [mirror, stalk]) {
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const m = sides[p.getX(i) > 0 ? 1 : -1];
      at.fromBufferAttribute(p, i).applyMatrix4(m);
      p.setXYZ(i, at.x, at.y, at.z);
      at.fromBufferAttribute(n, i).transformDirection(m);
      n.setXYZ(i, at.x, at.y, at.z);
    }
  }
  add(mirror, white);
  add(stalk, black);
  const mirrors = [];
  // Mirror glass: wide and round outside, narrower towards the car
  const glassShape = (q) => {
    const k = new THREE.Shape(),
      x = (v) => -q * v; // seen from behind
    k.moveTo(x(-0.088), 0.03);
    k.bezierCurveTo(x(-0.08), 0.052, x(-0.02), 0.058, x(0.035), 0.055);
    k.bezierCurveTo(x(0.085), 0.05, x(0.094), 0.02, x(0.088), -0.012);
    k.bezierCurveTo(x(0.08), -0.045, x(0.04), -0.05, x(-0.02), -0.045);
    k.bezierCurveTo(x(-0.07), -0.04, x(-0.094), -0.02, x(-0.088), 0.03);
    return k;
  };
  for (const q of [1, -1]) {
    const g = new THREE.Mesh(
      crop(new THREE.ShapeGeometry(glassShape(q), 8), q > 0 ? 'left' : 'right', 0.18, 0.105),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, metalness: 1 }),
    );
    g.position.set(q * 0.945, 1.022, 0.6235).applyMatrix4(sides[q]);
    g.rotation.y = Math.PI + q * 0.3;
    body.add(g);
    mirrors.push(g);
  }
  const handles = [];
  for (const q of [1, -1])
    for (const [z, y] of fit.handles)
      handles.push(
        mesh(
          (x, yy, zz) => limb(x, yy, zz, [q * rail, y, z - 0.085], [q * rail, y + 0.004, z + 0.085], 0.0135, 0.0125),
          [q * rail - 0.03, y - 0.03, z - 0.12],
          [q * rail + 0.03, y + 0.03, z + 0.12],
          0.008,
        ),
      );
  add(mergeGeometries(handles), white);
  const [finY, finZ] = fit.fin;
  add(
    mesh(
      (x, y, z) => smax(ellipsoid(x, y, z - (y - finY) * -0.9, 0, finY, finZ, 0.019, 0.062, 0.075), finY - 0.01 - y, 0.01),
      [-0.05, finY - 0.02, finZ - 0.06],
      [0.05, finY + 0.1, finZ + 0.18],
      0.01,
    ),
    white,
  );
  const well = [];
  for (const z of s.axles)
    for (const q of [1, -1])
      well.push(
        part(
          new THREE.CylinderGeometry(s.arch + 0.012, s.arch + 0.012, 0.36, 40, 1, true, 0, Math.PI).rotateZ(Math.PI / 2),
          0x0b0c0d,
          { p: [q * 0.67, s.wheel, z] },
        ),
        part(new THREE.CircleGeometry(s.arch + 0.012, 40, 0, Math.PI), 0x0b0c0d, {
          r: [0, Math.PI / 2, 0],
          p: [q * 0.495, s.wheel, z],
        }),
      );
  add(fuse(well), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })).castShadow =
    false;
  const cabin = buildCabin(type, s);
  body.add(cabin.root);
  mirrors.push(cabin.mirror);
  // Wheels
  const parts = wheelGeo(s.wheel, ...fit.wheel, true, type === 'polo'),
    rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
    gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.3 }),
    alloy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.95 });
  const wheels = s.axles.flatMap((z, a) =>
    [1, -1].map((q) => {
      const steer = new THREE.Group(),
        spin = new THREE.Group();
      steer.position.set(q * 0.757, s.wheel, z);
      if (q < 0) spin.scale.x = -1;
      steer.add(spin);
      root.add(steer);
      for (const [g, m] of [
        [parts.tyre, rubber],
        [parts.dark, gloss],
        [parts.metal, alloy],
      ]) {
        const k = add(g, m, spin);
        if (q < 0) k.material = m;
      }
      return { steer, spin, front: a === 0 };
    }),
  );
  const work = [paint.color, white.color], // repainting changes these
    rims = alloy.color;
  for (const m of [rubber, gloss, alloy]) m.side = THREE.DoubleSide;
  const blob = new THREE.Mesh(...contactShadow(s.W, s.L));
  blob.renderOrder = 8;
  root.add(blob);
  // One pair of headlights for both cars: the one in use wears them, because every light costs time in every picture
  const beams = (type === 'polo' ? [0] : []).map((x) => {
    const l = new THREE.SpotLight(0xfff4e2, 0, 42, 0.62, 0.7, 1.3);
    l.position.set(x, 0.68, 2.3); // in front of either car, so that it does not light up the inside of the nose
    l.target.position.set(x * 1.3, 0, 14);
    body.add(l, l.target);
    return l;
  });
  return {
    work,
    rims,
    root,
    body,
    wheels,
    wheelRim: cabin.wheelRim,
    seat: [0.36, -0.2],
    paint,
    glass,
    beams,
    dials: cabin.dials,
    glow: cabin.glow,
    mirrors,
    u: paint.userData.u,
    spec: s,
  };
}

// ---- Everyone else's cars ----
export const CAR_COLORS = [0xf0f1ef, 0xe4e5e3, 0x1b1e21, 0x8b9297, 0x4d565e, 0x7e1d1c, 0x1f3a63, 0xb4b6b4];
const contact = () => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.filter = 'blur(7px)';
  g.fillStyle = '#000';
  g.beginPath();
  g.roundRect(13, 13, 38, 102, 9);
  g.fill();
  return new THREE.CanvasTexture(c);
};
let blobMat;
export function contactShadow(W, L) {
  blobMat ??= new THREE.MeshBasicMaterial({
    map: contact(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -20,
    polygonOffsetUnits: -60,
  });
  return [new THREE.PlaneGeometry(W * 1.62, L * 1.24).rotateX(-Math.PI / 2).translate(0, 0.022, 0), blobMat];
}

const TAXI = 0xf0b400; // parked cars of this colour are taxis
/** Someone on a car seat, seen through the windows: a list of parts. */
function seated({ x, y, z, skin, hair, top, drive = false }) {
  const at = (dx, dy, dz) => [x + dx, y + dy, z + dz],
    out = [
      part(new THREE.SphereGeometry(0.1, 22, 16), skin, { p: at(0, 1.215, 0.01), s: [0.82, 1.14, 0.98] }),
      part(new THREE.SphereGeometry(0.03, 12, 8), skin, { p: at(0, 1.2, 0.105), s: [0.7, 1, 0.8] }),
      part(new THREE.SphereGeometry(0.109, 22, 14, 0, 6.3, 0, 1.45), hair, {
        p: at(0, 1.24, -0.008),
        r: [-0.3, 0, 0],
        s: [0.86, 1.08, 1],
      }),
      part(cyl(0.05, 0.06, 0.12, 16), skin, { p: at(0, 1.1, -0.015) }),
      part(new THREE.CapsuleGeometry(0.155, 0.26, 8, 20), top, { p: at(0, 0.85, -0.03), r: [-0.12, 0, 0], s: [1.12, 1, 0.72] }),
      part(new THREE.CapsuleGeometry(0.075, 0.24, 6, 16), 0x23262c, { p: at(0.1, 0.6, 0.18), r: [1.5, 0, 0] }),
      part(new THREE.CapsuleGeometry(0.075, 0.24, 6, 16), 0x23262c, { p: at(-0.1, 0.6, 0.18), r: [1.5, 0, 0] }),
    ];
  for (const s of [1, -1]) {
    out.push(part(new THREE.SphereGeometry(0.02, 10, 8), skin, { p: at(s * 0.083, 1.205, 0), s: [0.5, 1.3, 1] }));
    if (drive)
      out.push(
        part(new THREE.CapsuleGeometry(0.046, 0.22, 6, 14), top, { p: at(s * 0.2, 0.9, 0.1), r: [0.95, 0, s * 0.15] }),
        part(new THREE.CapsuleGeometry(0.036, 0.2, 6, 14), skin, { p: at(s * 0.18, 0.87, 0.3), r: [1.75, 0, 0] }),
        part(new THREE.SphereGeometry(0.042, 12, 10), skin, { p: at(s * 0.165, 0.93, 0.45) }),
      );
    else
      out.push(
        part(new THREE.CapsuleGeometry(0.046, 0.22, 6, 14), top, { p: at(s * 0.2, 0.85, 0), r: [0.3, 0, s * 0.12] }),
        part(new THREE.CapsuleGeometry(0.036, 0.2, 6, 14), skin, { p: at(s * 0.17, 0.72, 0.15), r: [1.45, 0, -s * 0.25] }),
      );
  }
  return out;
}
/** The roof sign: TAKSİ to the front and back, plain on the other sides. */
function signGeo() {
  const g = new THREE.BoxGeometry(0.5, 0.15, 0.17),
    { uv } = g.attributes;
  for (let i = 0; i < 16; i++) uv.setXY(i, 0.02, 0.1);
  return g;
}
let sheet = null;
const taksi = () => (sheet ??= textSign('TAKSİ', { bg: '#fdf6d8', fg: '#17181a', w: 384, h: 112, font: 92 }));

/** Traffic and parked cars. The closest dozen get cut glass, a cabin and turning wheels. */
export class CarFleet {
  constructor(list) {
    this.root = new THREE.Group();
    this.mats = [];
    this.o = new THREE.Object3D();
    this.q = new THREE.Object3D();
    this.m = new THREE.Matrix4();
    const c = new THREE.Color();
    const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
      gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }),
      alloy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.95 }),
      dark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.sets = [
      ['car', 'sedan'],
      ['van', 'van'],
    ].map(([type, kind]) => {
      const L = list.filter((q) => q.type === type),
        s = SPECS[kind],
        cap = Math.min(type === 'van' ? 4 : 12, L.length),
        n = L.length,
        k = carKit(kind, 0.05, 420),
        farGeo = mesh(
          field(s),
          [-s.W / 2 - 0.24, -0.05, -s.L / 2 - 0.24],
          [s.W / 2 + 0.24, s.H + 0.24, s.L / 2 + 0.24],
          0.17,
          /* the margin must exceed the step, or the body stays open */ { walk: 4 },
        ),
        near = k.skin(),
        pane = k.skin({ glass: true }),
        far = k.skin({ solid: true });
      this.mats.push(near, far);
      const im = (g, m, count, cast = true) => {
          const q = new THREE.InstancedMesh(g, m, Math.max(1, count));
          q.frustumCulled = false;
          q.castShadow = cast;
          q.receiveShadow = true;
          this.root.add(q);
          return q;
        },
        sy = type === 'van' ? 0.28 : 0,
        w = s.W / 2;
      const cabin = fuse([
        part(box(w * 1.66, 0.06, s.L * 0.62), 0x101113, { p: [0, 0.3 + sy, -0.3] }),
        ...[0.36, -0.36].flatMap((x) => [
          part(box(0.48, 0.16, 0.5), 0x25272b, { p: [x, 0.5 + sy, 0] }),
          part(box(0.46, 0.62, 0.13), 0x25272b, { p: [x, 0.84 + sy, -0.28], r: [-0.2, 0, 0] }),
          part(box(0.24, 0.16, 0.09), 0x25272b, { p: [x, 1.2 + sy, -0.38] }),
        ]),
        part(box(w * 1.5, 0.6, 0.2), 0x25272b, { p: [0, 0.75 + sy, -1.15], r: [-0.2, 0, 0] }),
        part(box(w * 1.56, 0.2, 0.42), 0x17181a, { p: [0, 0.86 + sy * 1.2, type === 'van' ? 1.55 : 0.82] }),
        ...s.axles.flatMap((z) =>
          [1, -1].map((q) =>
            part(new THREE.CylinderGeometry(s.arch + 0.01, s.arch + 0.01, 0.36, 24, 1, false), 0x08090a, {
              r: [0, 0, Math.PI / 2],
              p: [q * (w - 0.42), s.wheel + 0.05, z],
              s: [1, 1, 1],
            }),
          ),
        ),
      ]);
      const driver = fuse([
          ...seated({ x: 0.36, y: sy, z: -0.14, skin: 0xb07a58, hair: 0x1d1815, top: 0x39424d, drive: true }),
          part(new THREE.TorusGeometry(0.175, 0.016, 10, 30), 0x141517, { p: [0.36, 0.94 + sy, 0.34], r: [-0.45, 0, 0] }),
        ]),
        rider = fuse(seated({ x: -0.36, y: sy, z: -0.98, skin: 0xc08c6a, hair: 0x3a2a20, top: 0x8a4a3c })),
        wg = wheelGeo(s.wheel, 0.2, s.wheel * 0.66, false),
        fw = fuse(
          s.axles.flatMap((z) =>
            [1, -1].flatMap((q) => [
              part(cyl(s.wheel, s.wheel, 0.2, 18), 0x151516, { r: [0, 0, Math.PI / 2], p: [q * (w - 0.12), s.wheel, z] }),
              part(cyl(s.wheel * 0.64, s.wheel * 0.64, 0.205, 14), 0x4c5054, {
                r: [0, 0, Math.PI / 2],
                p: [q * (w - 0.12), s.wheel, z],
              }),
            ]),
          ),
        ),
        b = contactShadow(s.W, s.L);
      const sign = im(
        signGeo().translate(0, s.H + 0.085, -0.1),
        (this.signMat ??= new THREE.MeshStandardMaterial({
          map: taksi(),
          emissiveMap: taksi(),
          emissive: 0xffe9a8,
          emissiveIntensity: 0.25,
          roughness: 0.4,
        })),
        type === 'car' ? n : 1,
        false,
      );
      const set = {
        L,
        s,
        cap,
        w,
        near: im(k.geo, near, cap),
        glass: im(k.geo, pane, cap, false),
        cabin: im(cabin, dark, cap, false),
        driver: im(driver, dark, cap, false),
        rider: im(rider, dark, cap, false),
        wheels: [
          [wg.tyre, rubber],
          [wg.dark, gloss],
          [wg.metal, alloy],
        ].map(([g, m]) => im(g, m, cap * 4)),
        far: im(farGeo, far, n),
        farW: im(fw, rubber, n, false),
        blob: im(b[0], b[1], n, false),
        sign,
      };
      farOnly(set.far);
      viewFirst(set.far);
      viewFirst(set.farW);
      viewFirst(set.blob);
      set.glass.renderOrder = 13;
      set.blob.receiveShadow = false;
      set.near.setColorAt(0, c.set(0xffffff));
      set.far.setColorAt(0, c);
      for (const q of L) q.tint = new THREE.Color(q.color);
      return set;
    });
  }
  night(n) {
    for (const m of this.mats) {
      m.userData.u.lampF.value = 0.35 + n * 4.5;
      m.userData.u.lampR.value = n * 1.1;
    }
    this.signMat.emissiveIntensity = 0.25 + n * 2.2;
  }
  update(p) {
    const { o, q } = this;
    for (const S of this.sets) {
      for (const c of S.L) c.seen = eye.sees(c.x, (c.y ?? 0) + 1, c.z, 4);
      for (const c of S.L) c.away = Math.hypot(c.x - p.x, c.z - p.z);
      const close = S.L.filter((c) => c.away < 34)
          .sort((a, b) => a.away - b.away)
          .slice(0, S.cap),
        isNear = new Set(close);
      let n = 0,
        f = 0,
        d = 0,
        rd = 0,
        sg = 0;
      let bl = 0,
        view = 0;
      for (const pass of [0, 1]) {
        S.L.forEach((c, i) => {
          if (!pass !== (c.seen || isNear.has(c)) || (pass && c.away > 125)) return;
          o.position.set(c.x, c.still ? c.y : 0.07, c.z);
          o.rotation.y = c.yaw;
          o.updateMatrix();
          if (!pass) S.blob.setMatrixAt(bl++, o.matrix);
          if (c.taxi || (c.still && c.color === TAXI)) S.sign.setMatrixAt(sg++, o.matrix);
          if (!isNear.has(c)) {
            if (c.away > 330) return;
            S.far.setMatrixAt(f, o.matrix);
            S.farW.setMatrixAt(f, o.matrix);
            S.far.setColorAt(f++, c.tint);
            return;
          }
          for (const m of [S.near, S.glass, S.cabin]) m.setMatrixAt(n, o.matrix);
          S.near.setColorAt(n, c.tint);
          // Somebody sits in every car that moves, and in the taxis waiting at the rank
          if (!c.still || c.color === TAXI) S.driver.setMatrixAt(d++, o.matrix);
          if (c.rider) S.rider.setMatrixAt(rd++, o.matrix);
          S.s.axles.forEach((z, a) =>
            [1, -1].forEach((sd, b) => {
              q.position.set(sd * (S.w - 0.115), S.s.wheel, z);
              q.rotation.set((c.spin ?? i) * sd, sd < 0 ? Math.PI : 0, 0, 'YXZ');
              q.updateMatrix();
              this.m.multiplyMatrices(o.matrix, q.matrix);
              for (const m of S.wheels) m.setMatrixAt(n * 4 + a * 2 + b, this.m);
            }),
          );
          n++;
        });
        if (!pass) view = f;
      }
      const set = (m, k) => {
        m.count = k;
        m.visible = k > 0;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      };
      for (const m of [S.near, S.glass, S.cabin]) set(m, n);
      set(S.driver, d);
      set(S.rider, rd);
      for (const m of S.wheels) set(m, n * 4);
      for (const m of [S.far, S.farW]) {
        set(m, f);
        m.userData.all = f;
        m.count = view;
      }
      set(S.blob, bl);
      S.blob.userData.all = bl;
      set(S.sign, sg);
    }
  }
}
