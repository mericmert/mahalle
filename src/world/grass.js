import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';
import { rng } from '../core/mathx.js';
import { once } from '../core/device.js';
import { sprites } from './photos.js';

import { wind } from './plants.js';

/** Tells whether any grass grows within `reach` metres of a place, from a coarse copy of the map. */
function grassNear(canvas, size, reach) {
  const N = 64,
    c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data,
    cell = size / N,
    n = Math.ceil(reach / cell) + 1,
    near = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      if (d[(j * N + i) * 4] < 40) continue;
      for (let y = Math.max(0, j - n); y <= Math.min(N - 1, j + n); y++)
        for (let x = Math.max(0, i - n); x <= Math.min(N - 1, i + n); x++) near[y * N + x] = 1;
    }
  const at = (v) => Math.min(N - 1, Math.max(0, Math.floor((v / size + 0.5) * N)));
  return (x, z) => near[at(z) * N + at(x)] === 1;
}
/** Blades of grass that follow the camera; `mask` (red) says where grass grows. Two thirds of the tufts stay within the inner 46 m. */
export function grassField(mask, size, { count = 15000, span = 46 } = {}) {
  const S = 256,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'),
    r = rng(12);
  const pics = sprites('blade');
  for (let i = 0; i < 54; i++) {
    const p = pics[Math.floor(r() * 24)],
      h = 85 + r() * 160,
      w = Math.max(6, (p.width / p.height) * h * 0.8);
    g.save();
    g.translate(14 + r() * 228, S + 2);
    g.rotate((r() - 0.5) * 0.7);
    g.drawImage(p, -w / 2, -h, w, h);
    g.restore();
  }
  const q = g.getImageData(0, 0, S, S),
    D = q.data;
  for (let i = 0; i < D.length; i += 4) {
    const a = D[i + 3] / 255;
    D[i] = D[i] * a + 78 * (1 - a);
    D[i + 1] = D[i + 1] * a + 98 * (1 - a);
    D[i + 2] = D[i + 2] * a + 42 * (1 - a);
  }
  const map = once(new THREE.DataTexture(new Uint8Array(D.buffer), S, S, THREE.RGBAFormat));
  map.flipY = true;
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const quad = new THREE.PlaneGeometry(0.42, 0.2).translate(0, 0.095, 0),
    geo = mergeGeometries([quad, quad.clone().rotateY(1.05), quad.clone().rotateY(2.1)]);
  {
    const n = geo.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  }
  const off = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const wide = i % 3 === 0 ? span : 46;
    off.set([(r() - 0.5) * wide, (r() - 0.5) * wide, r() * 6.28, (0.55 + r() * 0.8) * (wide === span ? 1 : -1)], i * 4);
  }
  const ig = new THREE.InstancedBufferGeometry();
  ig.index = geo.index;
  for (const k of ['position', 'normal', 'uv']) ig.setAttribute(k, geo.attributes[k]);
  ig.setAttribute('tuft', new THREE.InstancedBufferAttribute(off, 4));
  ig.instanceCount = count;
  const m = new THREE.MeshStandardMaterial({
    map,
    color: new THREE.Color(1.05, 0.92, 0.95),
    roughness: 0.8,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    envMapIntensity: 0.5,
  });
  m.alphaToCoverage = true;
  m.userData.own = true;
  const u = { mask: { value: mask }, centre: { value: new THREE.Vector2() }, windT: wind };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 tuft; uniform sampler2D mask; uniform vec2 centre; uniform float windT; varying float vG;',
      )
      .replace(
        '#include <begin_vertex>',
        `float sp = tuft.w > 0. ? ${span.toFixed(1)} : 46.; vec2 gp = tuft.xy + floor((centre - tuft.xy) / sp + .5) * sp; float gr = texture2D(mask, gp / ${size.toFixed(1)} + .5).r, fd = 1. - smoothstep(sp * .34, sp * .5, distance(gp, centre)), k = abs(tuft.w) * step(.35, gr) * (.55 + .6 * gr) * fd; vG = .8 + .3 * fract(abs(tuft.w) * 17.); float cs = cos(tuft.z), sn = sin(tuft.z); vec3 transformed = vec3(mat2(cs, sn, -sn, cs) * position.xz, position.y).xzy * k; transformed.xz += gp + vec2(sin(windT * 1.7 + gp.x), cos(windT * 1.3 + gp.y)) * .03 * uv.y * k; if (k < .05) transformed = vec3(0., -50., 0.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vG;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vG;')
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n material.specularColor *= .2; material.specularF90 *= .2;',
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;',
      );
  };
  m.customProgramCacheKey = () => 'grass';
  const mesh = new THREE.Mesh(ig, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const near = grassNear(mask.image, size, span / 2);
  mesh.userData.follow = (x, z) => {
    u.centre.value.set(x, z);
    mesh.visible = near(x, z);
  };
  return mesh;
}
