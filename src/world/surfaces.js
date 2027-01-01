import * as THREE from 'three';
import { rng } from '../core/mathx.js';
import { once } from '../core/device.js';
import { wallTex } from './photos.js';

/**
 * SURFACES. Ground uses photo textures (photos.js); walls keep their painted colour and wear the
 * grain of photographed plaster or concrete. Stains, streaks and dirt come from tileable noise.
 */
const N = 1024;
function lattice(cells, r, cy = cells) {
  // smooth tileable value noise, N x N, 0..1
  const g = Float32Array.from({ length: cells * cy }, () => r()),
    out = new Float32Array(N * N),
    fx = new Float32Array(N),
    ix = new Int32Array(N);
  for (let x = 0; x < N; x++) {
    const u = (x / N) * cells;
    ix[x] = Math.floor(u);
    const f = u - ix[x];
    fx[x] = f * f * (3 - 2 * f);
  }
  for (let y = 0; y < N; y++) {
    const v = (y / N) * cy,
      j = Math.floor(v),
      f = v - j,
      t = f * f * (3 - 2 * f),
      a = (j % cy) * cells,
      b = ((j + 1) % cy) * cells;
    for (let x = 0; x < N; x++) {
      const i = ix[x],
        k = (i + 1) % cells,
        q = fx[x],
        p0 = g[a + i] + (g[a + k] - g[a + i]) * q,
        p1 = g[b + i] + (g[b + k] - g[b + i]) * q;
      out[y * N + x] = p0 + (p1 - p0) * t;
    }
  }
  return out;
}
function fbm(from, octaves, r, gain = 0.5) {
  const out = new Float32Array(N * N);
  let a = 1,
    s = 0;
  for (let o = 0, c = from; o < octaves; o++, c *= 2) {
    const l = lattice(Math.min(c, N), r);
    for (let i = 0; i < out.length; i++) out[i] += l[i] * a;
    s += a;
    a *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= s;
  return out;
}
const sat = (v) => Math.min(1, Math.max(0, v));
let detail;
/** R broad stains, G streaks, BA fine-grain slope. Shared by everything that is weathered. */
export function detailTex() {
  if (detail) return detail;
  const r = rng(23),
    big = fbm(4, 6, r),
    st = lattice(128, r, 4),
    st2 = lattice(256, r, 8),
    g = fbm(96, 4, r, 0.75),
    D = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        q = i * 4;
      D[q] = sat((big[i] - 0.5) * 1.7 + 0.5) * 255;
      D[q + 1] = sat((st[i] * 0.6 + st2[i] * 0.4 - 0.5) * 1.6 + 0.5) * 255;
      D[q + 2] = sat((g[y * N + ((x + 1) % N)] - g[i]) * 3.2 + 0.5) * 255;
      D[q + 3] = sat((g[((y + 1) % N) * N + x] - g[i]) * 3.2 + 0.5) * 255;
    }
  detail = once(new THREE.DataTexture(D, N, N, THREE.RGBAFormat));
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.minFilter = THREE.LinearMipmapLinearFilter;
  detail.magFilter = THREE.LinearFilter;
  detail.generateMipmaps = true;
  detail.anisotropy = 8;
  detail.needsUpdate = true;
  return detail;
}
export const WORLD_POS = 'vec3 wp = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;';

/** Ages every fixed surface below `root`: stains, rain streaks, splash dirt, fine grain. */
export function weather(root, { grain = 1, dirt = 1 } = {}) {
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat())
      if (m.isMeshStandardMaterial && !m.transparent && !m.userData.own && !seen.has(m)) {
        seen.add(m);
        age(m, grain, dirt);
      }
  });
}
function age(m, grain, dirt) {
  const old = m.onBeforeCompile,
    key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r);
    const rooms = m.userData.rooms;
    s.uniforms.tDetail = { value: detailTex() };
    s.uniforms.tWall = { value: wallTex(m.userData.grain) };
    s.uniforms.ageK = { value: new THREE.Vector2(grain, dirt) };
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D tDetail, tWall; uniform vec2 ageK; vec4 dt0, dt1, ph; vec3 wn;',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        ${WORLD_POS} vec3 fdx = dFdx(wp), fdy = dFdy(wp); wn = normalize(cross(fdx, fdy)); vec3 an = abs(wn); vec2 wuv = an.y > .7 ? wp.xz : an.x > an.z ? wp.zy : wp.xy; bool wall = an.y < .5;
        dt0 = texture2D(tDetail, wuv * .053); dt1 = texture2D(tDetail, wuv * .71); ph = texture2D(tWall, wuv * .5); float shine = 1. - smoothstep(.2, .5, roughnessFactor);
        ${
          rooms
            ? `float lum0 = dot(texture2D(map, vMapUv).rgb, vec3(.33)), pane = shine * (1. - smoothstep(.24, .42, lum0)); if (pane > .01) { // a furnished box behind every window, seen in true perspective
          vec3 V = normalize(wp - cameraPosition), T = normalize(cross(vec3(0., 1., 0.), wn)); vec2 cu = vMapUv * vec2(${rooms[0]}, ${rooms[1]}), f = fract(cu), id = floor(cu) + floor(wp.xz * .02); float sg = sign(dFdx(cu.x) * dot(fdx, T) + dFdy(cu.x) * dot(fdy, T)); vec3 rd = vec3(dot(V, T) * sg, V.y, max(.02, -dot(V, wn))) / vec3(3.5, 3., 4.5);
          vec3 tt = (vec3(step(0., rd.xy), 1.) - vec3(f, 0.)) / (rd + vec3(1e-5)); float t = min(tt.x, min(tt.y, tt.z)); vec3 hp = vec3(f, 0.) + rd * t; float h1 = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), h2 = fract(h1 * 57.3), h3 = fract(h1 * 131.7);
          vec3 wallC = mix(vec3(.62, .56, .48), mix(vec3(.5, .55, .58), vec3(.7, .6, .5), h2), h3), rc = t == tt.y ? (rd.y > 0. ? vec3(.72) : vec3(.3, .22, .15)) : t == tt.x ? wallC * .75 : wallC; if (t == tt.z) { if (hp.y < .32 && abs(hp.x - .5) < .2 + .2 * h2) rc = mix(vec3(.16, .14, .13), vec3(.35, .25, .2), h3); else if (abs(hp.x - .2 - .5 * h3) < .1 && abs(hp.y - .6) < .1) rc = vec3(.25, .28, .3) + h2 * .3; } rc *= mix(1., .28, hp.z) * (.35 + .4 * h1);
          diffuseColor.rgb = mix(diffuseColor.rgb, rc * .42, pane); }`
            : ''
        }
        float stain = (dt0.r - .5) * .34 + (texture2D(tDetail, wuv * .011 + .37).r - .5) * .3; float streak = wall ? smoothstep(.55, .95, texture2D(tDetail, vec2(wuv.x * .05, wuv.y * .03)).g) * .2 : 0.; float splash = wall ? (1. - smoothstep(0., .9, wp.y + dt0.r * .5)) * .24 : 0.;
        diffuseColor.rgb *= 1. + (stain - streak - splash) * ageK.y * (1. - shine * .8) + (dt1.r - .5) * .06 * ageK.x; diffuseColor.rgb *= mix(1., ph.b * 2., min(1., ageK.x) * (1. - shine) * .85); roughnessFactor = clamp(roughnessFactor + (dt1.r - .5) * .16 * (1. - shine) + (dt0.r - .4) * .07 * shine, .02, 1.);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { vec2 g2 = -(ph.rg - .5) * 1.5 * ageK.x * (1. - shine) * (1. - smoothstep(14., 60., length(vViewPosition))); vec3 wt = an.y > .7 ? vec3(g2.x, 0., g2.y) : an.x > an.z ? vec3(0., g2.y, g2.x) : vec3(g2.x, g2.y, 0.); normal = normalize(normal - (viewMatrix * vec4(wt, 0.)).xyz); }`,
      );
  };
  m.customProgramCacheKey = () => `${key}age${m.userData.rooms ?? ''}`;
  m.needsUpdate = true;
}

/** Ground material: breaks up tiling by blending two scales, adds stains and worn patches. `sheen`: how much it mirrors the sky at a flat angle. */
export function groundMat(
  maps,
  { sheen = 1, seam = 0.4, stain = 1, normal = 1, extra = '', uniforms = {}, head = '', ...o } = {},
) {
  const m = new THREE.MeshStandardMaterial({ ...maps, roughness: 1, normalScale: new THREE.Vector2(normal, normal), ...o });
  m.userData.own = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tDetail: { value: detailTex() } }, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D tDetail; vec3 gw; float wet; ${head}`)
      .replace(
        '#include <map_fragment>',
        `${WORLD_POS} gw = wp; vec4 a0 = texture2D(map, vMapUv); vec4 d0 = texture2D(tDetail, wp.xz * .021), d1 = texture2D(tDetail, wp.xz * .0043 + .2), d2 = texture2D(tDetail, wp.xz * .13);
        ${seam > 0 ? `vec2 ru = mat2(.6, .8, -.8, .6) * vMapUv * .73 + .37; a0 = mix(a0, texture2D(map, ru), smoothstep(.4, .6, d0.r) * ${seam.toFixed(2)});` : ''}
        diffuseColor *= a0; float st = (d0.r - .5) * .42 + (d1.r - .5) * .5 + (d2.r - .5) * .16; diffuseColor.rgb *= 1. + st * ${stain.toFixed(2)}; wet = 0.; ${extra}`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>\n material.specularColor *= ${sheen.toFixed(2)}; material.specularF90 *= ${sheen.toFixed(2)};`,
      );
  };
  m.customProgramCacheKey = () => `ground${sheen}|${seam}${stain}${extra}`;
  return m;
}
