import * as THREE from 'three';
import { curve, smin, smax, ellipsoid, limb, rbox, mesh } from '../core/sdf.js';
import { detailTex } from '../world/surfaces.js';
import { FOOT } from './gait.js';

/**
 * BODIES. One smooth skin per outfit, modelled as a solid and bent by the figure's joints.
 * Sleeves, collar, hem, seams and cloth folds are decided per pixel from the rest position,
 * so each person only needs their own colours. Metres, feet at y 0, faces +z.
 */
const A = 0.28,
  SH = [0.19, 1.392],
  DIR = [Math.sin(A), -Math.cos(A)]; // arms are held slightly out while the skin is bound
const on = (t) => [SH[0] + DIR[0] * t, SH[1] + DIR[1] * t, 0];
const TORSO = {
  w: curve([
    [0.78, 0.168],
    [0.9, 0.166],
    [1.02, 0.153],
    [1.12, 0.158],
    [1.24, 0.174],
    [1.34, 0.183],
    [1.41, 0.165],
    [1.46, 0.115],
    [1.51, 0.062],
  ]),
  d: curve([
    [0.78, 0.118],
    [0.9, 0.117],
    [1.02, 0.108],
    [1.14, 0.113],
    [1.26, 0.124],
    [1.34, 0.12],
    [1.42, 0.094],
    [1.47, 0.075],
    [1.51, 0.058],
  ]),
  c: curve([
    [0.8, -0.008],
    [1.02, 0.006],
    [1.25, 0.008],
    [1.42, -0.008],
    [1.5, -0.002],
  ]),
};
const oval = (x, y, z, w, d, c) => {
  const k = Math.hypot(x / w, (z - c) / d);
  return (k - 1) * Math.min(w, d) * (k < 1 ? 1 : 0.95);
};

function solid(kind) {
  const polo = kind === 'polo', // a polo shirt over a belly, shorts to just above the knee
    tee = kind === 'tee' || polo,
    skirt = kind === 'skirt',
    fitted = kind === 'fitted', // a close-fitting top with narrow sleeves
    slim = skirt ? 0.95 : fitted ? 0.87 : 1,
    loose = kind === 'loose'; // a wide blouse over straight, wide jeans
  const arm = (x, y, z) => {
    const ax = Math.abs(x),
      elbow = on(0.26),
      wrist = on(0.475),
      s = on(0);
    if (tee) {
      let d = smin(limb(ax, y, z, s, elbow, 0.05, 0.0405), limb(ax, y, z, elbow, wrist, 0.041, 0.0265), 0.025);
      d = smin(d, limb(ax, y, z, on(0.07), on(0.17), 0.044, 0.04), 0.02);
      if (polo) d = smin(d, limb(ax, y, z, on(0.27), on(0.36), 0.044, 0.036), 0.03); // strong forearms
      const t = (ax - s[0]) * DIR[0] + (y - s[1]) * DIR[1];
      return smin(d, smax(limb(ax, y, z, s, on(0.24), 0.064, polo ? 0.072 : 0.06), t - (polo ? 0.222 : 0.185), 0.008), 0.006);
    }
    const t = (ax - s[0]) * DIR[0] + (y - s[1]) * DIR[1];
    return smax(
      (loose
        ? smin(
            limb(ax, y, z, s, on(0.3), 0.06, 0.066),
            smin(limb(ax, y, z, on(0.3), on(0.42), 0.066, 0.056), limb(ax, y, z, on(0.42), wrist, 0.05, 0.034), 0.03),
            0.03,
          )
        : fitted
          ? smin(limb(ax, y, z, s, elbow, 0.041, 0.034), limb(ax, y, z, elbow, wrist, 0.034, 0.029), 0.02)
          : smin(limb(ax, y, z, s, elbow, 0.061, 0.051), limb(ax, y, z, elbow, wrist, 0.05, 0.037), 0.03)) -
        (fitted ? 0.0016 : 0.0035) *
          Math.sin(t * 75) *
          Math.max(0, Math.sin(Math.min(Math.max((t - 0.1) / 0.36, 0), 1) * Math.PI)) *
          (z > 0 ? 1 : 0.4),
      t - 0.47,
      0.01,
    );
  };
  const trunk = (x, y, z) => {
    const ax = Math.abs(x);
    let d = smax(
      oval(
        x,
        y,
        z,
        TORSO.w(y) * slim +
          (y < 1.05 ? 0.006 : 0) +
          (polo ? 0.024 * ss(1.4, 1.16, y) : 0) +
          (loose && y < 1.2 ? 0.014 * ss(1.2, 1, y) : 0) -
          (fitted ? 0.014 * Math.exp(-(((y - 1.07) / 0.09) ** 2)) : 0),
        TORSO.d(y) * slim +
          0.004 +
          (polo ? 0.044 * Math.exp(-(((y - 1.04) / 0.16) ** 2)) + 0.008 : 0) +
          (loose && y < 1.2 ? 0.016 * ss(1.2, 1, y) : 0),
        TORSO.c(y) + (polo ? 0.026 * Math.exp(-(((y - 1.05) / 0.15) ** 2)) : 0),
      ),
      0.855 - y,
      0.012,
    );
    if (skirt) d = smin(d, ellipsoid(ax, y, z, 0.072, 1.255, 0.075, 0.07, 0.072, 0.06), 0.05);
    d = smin(d, limb(ax, y, z, [0.07, 1.435, -0.012], [0.175, 1.405, -0.004], fitted ? 0.031 : 0.046, fitted ? 0.04 : 0.055), 0.045);
    const [low, high] = polo ? [0.068, 0.063] : fitted ? [0.044, 0.0395] : [0.061, 0.055]; // the neck
    return smin(d, limb(x, y, z, [0, 1.42, -0.014], [0, 1.585, 0.006], low, high), 0.03);
  };
  const leg = (x, y, z) => {
    const ax = Math.abs(x);
    if (skirt) {
      const k = Math.min(1, Math.max(0, (0.98 - y) / 0.66)),
        a = Math.atan2(z, x),
        R = 0.155 + 0.085 * k + 0.011 * k * Math.sin(a * 9 + Math.sin(a * 3) * 1.3);
      return smin(
        smax(oval(x, y, z, R, R * 0.82, 0), Math.max(y - 1.0, 0.3 - y), 0.02),
        limb(ax, y, z, [0.085, 0.45, 0], [0.088, 0.09, -0.005], 0.05, 0.036),
        0.01,
      );
    }
    if (polo) {
      const K = [0.094, 0.48, 0.006],
        folds = 0.0035 * Math.sin(Math.atan2(z, ax - 0.09) * 5 + y * 14) * ss(0.8, 0.55, y);
      let d = smax(limb(ax, y, z, [0.084, 0.87, -0.004], [0.099, 0.5, 0.004], 0.094, 0.091) + folds, HEM - y, 0.006);
      d = smin(d, limb(ax, y, z, [0.088, 0.7, 0], K, 0.07, 0.056), 0.003);
      d = smin(d, limb(ax, y, z, K, [0.094, 0.11, -0.014], 0.055, 0.037), 0.02);
      d = smin(d, ellipsoid(ax, y, z, 0.095, 0.345, -0.024, 0.052, 0.105, 0.052), 0.025); // calf
      d = smin(d, ellipsoid(ax, y, z, 0.094, 0.485, 0.03, 0.036, 0.042, 0.032), 0.02); // kneecap
      d = smax(d, 0.062 - y, 0.01);
      let p = smax(oval(x, y, z, 0.18, 0.132, 0), Math.max(y - 1.0, 0.8 - y), 0.04);
      p = smin(p, ellipsoid(ax, y, z, 0.075, 0.875, -0.055, 0.092, 0.092, 0.08), 0.05);
      return smin(d, p, 0.045);
    }
    let d = smin(
      limb(ax, y, z, [0.084, 0.87, -0.004], [0.092, 0.48, 0.006], fitted ? 0.076 : 0.087, loose ? 0.077 : fitted ? 0.053 : 0.065),
      limb(ax, y, z, [0.092, 0.48, 0.006], [0.094, 0.11, -0.012], loose ? 0.077 : fitted ? 0.052 : 0.064, loose ? 0.08 : fitted ? 0.047 : 0.055),
      0.03,
    );
    d = smin(d, limb(ax, y, z, [0.093, 0.4, -0.02], [0.094, 0.28, -0.02], fitted ? 0.046 : 0.055, fitted ? 0.041 : 0.048), 0.03);
    d +=
      0.0028 * Math.sin(y * 95 + z * 18) * Math.exp(-(((y - 0.16) / 0.08) ** 2)) +
      0.0022 * Math.sin(y * 80 - z * 25) * Math.exp(-(((y - 0.5) / 0.06) ** 2));
    d = smax(d, 0.062 - y, 0.01);
    let p = smax(oval(x, y, z, fitted ? 0.148 : 0.161, fitted ? 0.105 : 0.116, -0.006), Math.max(y - 1.0, 0.8 - y), 0.04);
    p = smin(p, ellipsoid(ax, y, z, 0.072, 0.875, fitted ? -0.045 : -0.055, fitted ? 0.076 : 0.085, 0.09, fitted ? 0.066 : 0.075), 0.05);
    return smin(d, p, 0.045);
  };
  return {
    arm,
    trunk,
    leg,
    f: (x, y, z) => smin(smin(trunk(x, y, z), arm(x, y, z), 0.032), leg(x, y, z), y > 0.84 ? 0.004 : 0.02),
  };
}

const HEM = 0.545; // of the shorts
const BONES = ['hips', 'chest', 'armL', 'foreL', 'thighL', 'shinL', 'armR', 'foreR', 'thighR', 'shinR'];
const ss = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  geos = {};
function bodyGeo(kind, fine) {
  const key = kind + !!fine;
  if (geos[key]) return geos[key];
  const S = solid(kind),
    g = mesh(S.f, [-0.42, 0.03, -0.24], [0.42, 1.6, 0.26], fine ? 0.0145 : 0.02, { walk: 3 }),
    P = g.attributes.position,
    n = P.count,
    I = new Uint16Array(n * 4),
    W = new Float32Array(n * 4),
    Z = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      ax = Math.abs(x),
      o = x > 0 ? 2 : 6,
      w = new Float32Array(10),
      t = (ax - SH[0]) * DIR[0] + (y - SH[1]) * DIR[1],
      dA = S.arm(x, y, z),
      dT = S.trunk(x, y, z),
      dL = S.leg(x, y, z),
      arm = ss(-0.012, 0.022, dT - dA) * (y > 0.85 ? 1 : 1) * (dL < dA ? 0 : 1),
      leg = dL < Math.min(dA, dT);
    const a = arm * ss(-0.06, 0.07, t);
    if (a > 0) {
      const e = ss(0.2, 0.32, t);
      w[o] += a * (1 - e);
      w[o + 1] += a * e;
    }
    const rest = 1 - a;
    if (leg || y < 0.9) {
      const h = kind === 'skirt' && y > 0.31 ? 0.5 * ss(0.95, 0.5, y) : ss(0.96, 0.77, y - (z < 0 ? 0.03 : -0.02)),
        sd = ss(-0.035, 0.035, x),
        k = kind === 'skirt' && y > 0.31 ? 0 : ss(0.55, 0.39, y);
      w[0] += rest * (1 - h);
      for (const [b, q] of [
        [4, sd],
        [8, 1 - sd],
      ]) {
        w[b] += rest * h * q * (1 - k);
        w[b + 1] += rest * h * q * k;
      }
    } else {
      const c = ss(0.92, 1.06, y);
      w[0] += rest * (1 - c);
      w[1] += rest * c;
    }
    const top = [...w.keys()].sort((p, q) => w[q] - w[p]).slice(0, 4),
      s = top.reduce((q, b) => q + w[b], 0) || 1;
    top.forEach((b, j) => {
      I[i * 4 + j] = b;
      W[i * 4 + j] = w[b] / s;
    });
    Z[i * 2] = arm > 0.5 && !leg ? 1 : 0;
    Z[i * 2 + 1] = arm > 0.5 && !leg ? t : 0;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  g.setAttribute('zone', new THREE.BufferAttribute(Z, 2));
  return (geos[key] = g);
}

const col = (c) => ({ value: new THREE.Color(c) });
function outfit({ skin, top, bottom, apron, kind, denim, eyelet, neck, zip }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.8 }),
    u = {
      cSkin: col(skin),
      cTop: col(top),
      cBot: col(bottom),
      cApron: col(apron ?? 0),
      kit: {
        value: new THREE.Vector4(
          kind === 'tee' ? 0.183 : kind === 'polo' ? 0.22 : 0.462,
          neck ?? (kind === 'tee' ? 0.088 : 0.068), // radius of the neckline
          apron == null ? 0 : 1,
          denim ? 1 : 0,
        ),
      },
      eyelet: { value: eyelet ? 1 : 0 },
      zip: { value: zip ? 1 : 0 },
      polo: { value: kind === 'polo' ? HEM : 0 },
      tDetail: { value: detailTex() },
    };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 zone; varying vec2 vZ; varying vec3 vR;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = zone; vR = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec2 vZ; varying vec3 vR; uniform vec3 cSkin, cTop, cBot, cApron; uniform vec4 kit; uniform float eyelet, polo, zip; uniform sampler2D tDetail; float fold, isSkin;
      vec3 dent(vec3 p, vec3 n, float h, float face){ vec3 X = dFdx(p), Y = dFdy(p), a = cross(Y, n), b = cross(n, X); float d = dot(X, a) * face; vec3 g = clamp(sign(d) * (dFdx(h) * a + dFdy(h) * b) / max(abs(d), 1e-9), -1.2, 1.2); return normalize(n - g); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      bool arm = vZ.x > .5, leg = !arm && vR.y < .858; float q = length(vec2(vR.x / kit.y, (vR.z - .004) / (kit.y * .93))), edge = 1.; isSkin = 0.;
      if (arm && vZ.y > kit.x) isSkin = 1.; if (!arm && !leg && vR.y > 1.40 && q < 1.) isSkin = 1.;
      if (polo > 0.) { if (leg && vR.y < polo + .004) isSkin = 1.; if (!arm && !leg && vR.z > 0. && vR.y > 1.402 && abs(vR.x) < (vR.y - 1.402) * .62) isSkin = 1.; if (!arm && !leg && vR.y > 1.5) isSkin = 1.; }
      // a zip-up top: open in a V down to ZIP, its hem runs out in two points over high jeans
      float side = abs(vR.x), hem = vR.z > 0. ? (side < .062 ? mix(.962, .888, side / .062) : mix(.888, .93, smoothstep(.062, .15, side))) : .93; bool low = zip > .5 && !arm && vR.y < hem;
      if (zip > .5 && !arm && vR.z > 0. && vR.y > ${ZIP} && side < (vR.y - ${ZIP}) * .36) isSkin = 1.;
      vec2 fu = arm ? vec2(vR.z * 3. + vR.x, vZ.y * 2.3) : vec2(vR.x * 1.7 + vR.z * 1.1, vR.y * 1.5); float n1 = texture2D(tDetail, fu * .55 + .1).r, n2 = texture2D(tDetail, fu * vec2(.9, 1.6) + .6).r;
      float bendy = arm ? exp(-pow((vZ.y - .25) / .09, 2.)) : leg ? exp(-pow((vR.y - .47) / .09, 2.)) + exp(-pow((vR.y - .13) / .07, 2.)) + exp(-pow((vR.y - .84) / .07, 2.)) : exp(-pow((vR.y - .95) / .09, 2.)) * .9 + .25;
      fold = (1. - abs(n1 * 2. - 1.)) * (.35 + .65 * bendy) + (1. - abs(n2 * 2. - 1.)) * .35;
      vec3 cloth = leg || low ? cBot : cTop; if (kit.z > .5 && vR.z > .02 && abs(vR.x) < .155 && vR.y > .56 && vR.y < 1.27 && !arm) cloth = cApron;
      float seam = 0.; if (arm) seam = vZ.x > .97 ? smoothstep(.0035, .0, abs(vZ.y - kit.x + .016)) : 0.; else if (leg) { seam = smoothstep(.0028, 0., abs(vR.z + .004)) * step(.1, abs(vR.x)); if (kit.w > .5) seam = max(seam, smoothstep(.0025, 0., abs(vR.y - .80 - abs(vR.x) * .35)) * step(0., vR.z) * step(.06, abs(vR.x))); } else { seam = zip > .5 ? (low ? smoothstep(.014, 0., hem - vR.y) * 1.5 : smoothstep(.0022, 0., abs(vR.y - hem - .008)) * .7) : smoothstep(.0035, 0., abs(vR.y - .876)); seam = max(seam, smoothstep(.05, .0, abs(q - 1.12)) * step(1.38, vR.y) * .8); }
      float wear = leg || low ? kit.w * (smoothstep(.3, .9, n1) * .3 * step(0., vR.z) + .04) : 0.; cloth = cloth * (.8 + .3 * fold) * (1. - seam * .4) + wear * vec3(.2, .22, .25); cloth *= .94 + .12 * texture2D(tDetail, vR.xy * 9. + vR.z * 7.).r; if (!arm && !leg && vR.y < .885 && zip < .5) cloth *= .8; if (!arm && !leg && vR.y > 1.36 && q < 1.17) cloth *= .9 + .22 * smoothstep(-.2, .6, sin(atan(vR.x, vR.z) * 64.)) * (1. - smoothstep(2.5, 6., length(vViewPosition))); // ribbed neckband
      if (zip > .5 && !arm && !low && isSkin < .5 && vR.z > 0. && side < .011) cloth = side < .0042 ? mix(vec3(.05), vec3(.42), step(.5, fract(vR.y / .0052 + step(0., vR.x) * .5)) * (1. - smoothstep(2., 5., length(vViewPosition)))) : cloth * (.72 + .28 * smoothstep(.0042, .011, side));
      if (eyelet > .5 && !leg && isSkin < .5) { float reach = (abs(vR.x) - .19) * .961 + (vR.y - 1.392) * .276; vec2 e = arm ? vec2(atan(vR.z, reach) * .06 / .0185, vZ.y / .02) : vec2(atan(vR.x, vR.z) * .15 / .0185, vR.y / .02); e.x += .5 * mod(floor(e.y), 2.); float h = 1. - smoothstep(.75, 1.15, length((fract(e) - .5) / vec2(.31, .2))); float band = arm ? step(.03, vZ.y) * step(vZ.y, .43) : step(.9, vR.y) * step(vR.y, 1.38); cloth = mix(cloth, cSkin * .5, h * band * .85 * (1. - smoothstep(5., 14., length(vViewPosition)))); }
      if (polo > 0. && !arm && !leg && abs(vR.x) < .168 - .05 * smoothstep(1.3, 1.4, vR.y)) {
        // printed bands across the chest: blue dots, white dashes, blue dots, white dashes, one thin line
        float y = vR.y, x = atan(vR.x, vR.z - .01) * .16, far = smoothstep(3., 9., length(vViewPosition)); vec3 blue = vec3(.022, .12, .42), white = vec3(.62, .68, .78);
        float dot1 = mix(smoothstep(.44, .36, length(fract(vec2(x, y) / .0125) - .5)), .45, far), dash = mix(smoothstep(.16, .26, abs(fract(x / .0078) - .5)), .55, far);
        vec3 k = cloth; if (y > 1.318 && y < 1.402) k = mix(blue * 1.15, cTop * .9, dot1);
        if (y > 1.25 && y < 1.318) k = mix(mix(blue * .8, white * .45, smoothstep(1.318, 1.25, y)), white, dash * smoothstep(1.25, 1.264, y) * (.55 + .45 * smoothstep(1.25, 1.3, y)));
        if (y > 1.195 && y < 1.25) k = mix(cTop, blue, dot1);
        if (y > 1.125 && y < 1.195) k = mix(mix(cTop, white * .3, smoothstep(1.195, 1.125, y)), white, dash * smoothstep(1.125, 1.14, y) * (.5 + .5 * smoothstep(1.13, 1.18, y)));
        k = mix(k, white, smoothstep(.0035, .002, abs(y - 1.322)) * .8 + smoothstep(.0035, .002, abs(y - 1.085)) * .8);
        cloth = k * (.85 + .25 * fold);
      }
      vec3 sk = cSkin * (.93 + .14 * n1); diffuseColor.rgb = isSkin > .5 ? sk : cloth;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = isSkin > .5 ? .52 : .9;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      float join = fwidth(vZ.x); // where sleeve meets body the folds do not match: no dents there
      if (isSkin < .5 && join < 1e-4) { float away = 1. - smoothstep(6., 26., length(vViewPosition)); normal = dent(-vViewPosition, normal, fold * .0075 * away, 1.); vec2 wv = texture2D(tDetail, vR.xy * 11. + vR.zz * 9.).ba - .5; normal = normalize(normal + vec3(wv, 0.) * .22 * away); }`,
      );
  };
  m.customProgramCacheKey = () => 'outfit';
  return m;
}

// ---- Hands and shoes: finer grids, rigid on forearm and shin ----
let handG, gripG, shoeG;
function hand() {
  // left hand hanging down; origin at the elbow
  return (handG ??= mesh(
    (x, y, z) => {
      let d = smin(
        rbox(x, y, z, -0.002, -0.262, 0.002, 0.0135, 0.046, 0.04, 0.013),
        limb(x, y, z, [0, -0.19, 0], [0, -0.235, 0], 0.0265, 0.024, 0.95),
        0.02,
      );
      for (let i = 0; i < 4; i++) {
        const q = 0.0295 - i * 0.0195,
          l = [0.068, 0.078, 0.073, 0.056][i],
          r = [0.0088, 0.0092, 0.0088, 0.0078][i],
          k = [-0.005, -0.3 - l * 0.55, q * 0.95],
          e = [-0.021, -0.3 - l, q * 0.88];
        d = smin(
          d,
          smin(limb(x, y, z, [-0.001, -0.298, q], k, r, r * 0.95), limb(x, y, z, k, e, r * 0.95, r * 0.82), 0.004),
          0.007,
        );
      }
      return smin(
        d,
        smin(
          limb(x, y, z, [-0.004, -0.232, 0.03], [-0.012, -0.272, 0.052], 0.0135, 0.0105),
          limb(x, y, z, [-0.012, -0.272, 0.052], [-0.018, -0.302, 0.054], 0.0105, 0.0085),
          0.006,
        ),
        0.014,
      );
    },
    [-0.05, -0.4, -0.06],
    [0.04, -0.17, 0.08],
    0.0074,
    { walk: 3 },
  ));
}
/** The same hand closed round a bar. */
export function grip() {
  return (gripG ??= mesh(
    (x, y, z) => {
      let d = smin(
        rbox(x, y, z, -0.002, -0.262, 0.002, 0.0145, 0.044, 0.04, 0.013),
        limb(x, y, z, [0, -0.19, 0], [0, -0.235, 0], 0.0265, 0.024, 0.95),
        0.02,
      );
      for (let i = 0; i < 4; i++) {
        const q = 0.0295 - i * 0.0195,
          P = [
            [-0.001, -0.296, q],
            [-0.013, -0.327, q],
            [-0.043, -0.326, q * 0.95],
            [-0.05, -0.298, q * 0.95],
          ];
        for (let j = 1; j < 4; j++) d = smin(d, limb(x, y, z, P[j - 1], P[j], 0.0094 - j * 0.0003, 0.009 - j * 0.0004), 0.005);
      }
      return smin(
        d,
        smin(
          limb(x, y, z, [-0.006, -0.235, 0.028], [-0.03, -0.262, 0.045], 0.0135, 0.0108),
          limb(x, y, z, [-0.03, -0.262, 0.045], [-0.05, -0.285, 0.036], 0.0108, 0.0088),
          0.006,
        ),
        0.014,
      );
    },
    [-0.075, -0.35, -0.06],
    [0.04, -0.17, 0.07],
    0.0074,
    { walk: 3 },
  ));
}
function shoe() {
  // origin at the knee, ground at -0.455
  const Y = -0.469,
    outline = (z) => 0.036 + 0.014 * Math.exp(-(((z - 0.1) / 0.06) ** 2)) + 0.003 * Math.exp(-(((z + 0.05) / 0.04) ** 2)),
    plan = (x, z, e) => smax(Math.abs(x) - outline(z) - e, Math.max(z - 0.178 - e, -0.085 - e - z), 0.05);
  return (shoeG ??= [
    mesh(
      (x, y, z) => smax(plan(x, z, 0), Math.abs(y - Y - 0.014 - Math.max(0, z - 0.1) ** 2 * 1.2) - 0.014, 0.008),
      [-0.08, Y - 0.02, -0.12],
      [0.08, Y + 0.06, 0.22],
      0.0092,
    ),
    mesh(
      (x, y, z) => {
        const h = curveTop(z);
        let d = smax(plan(x, z, -0.004) + Math.max(0, y - Y - 0.03) * 0.32, Math.max(y - Y - h, Y + 0.02 - y), 0.03);
        d = smin(d, limb(x, y, z, [0, Y + 0.05, -0.045], [0, Y + 0.115, -0.03], 0.043, 0.041), 0.03);
        d = smax(d, y - Y - 0.118, 0.008);
        for (let i = 0; i < 4; i++)
          d = smin(
            d,
            limb(
              x,
              y,
              z,
              [-0.021, Y + 0.088 - i * 0.0095, 0.03 + i * 0.019],
              [0.021, Y + 0.088 - i * 0.0095, 0.034 + i * 0.019],
              0.0036,
              0.0036,
            ),
            0.003,
          );
        return d;
      },
      [-0.08, Y, -0.12],
      [0.08, Y + 0.14, 0.22],
      0.0092,
    ),
  ]);
}
const curveTop = curve([
  [-0.1, 0.07],
  [-0.02, 0.1],
  [0.05, 0.082],
  [0.11, 0.06],
  [0.18, 0.045],
]);
const shared = new Map(),
  plain = (c, o) => {
    const k = `${c}|${JSON.stringify(o)}`;
    if (!shared.has(k)) shared.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o }));
    return shared.get(k);
  };
const M = (g, m, cast = true) => {
  const q = new THREE.Mesh(g, m);
  q.castShadow = cast;
  q.receiveShadow = true;
  return q;
};

let packG;
function pack(accent) {
  // rest position, hung on the chest joint
  const Z = -0.19;
  packG ??= [
    mesh(
      (x, y, z) =>
        smin(
          rbox(x, y, z, 0, 1.235, Z, 0.142, 0.205, 0.072, 0.062),
          rbox(x, y, z, 0, 1.13, Z - 0.075, 0.108, 0.085, 0.032, 0.028),
          0.012,
        ),
      [-0.18, 0.98, -0.34],
      [0.18, 1.48, -0.08],
      0.0125,
    ),
    mesh(
      (x, y, z) => {
        const P = [
          [0.1, 1.05, -0.11],
          [0.135, 1.07, 0.03],
          [0.118, 1.17, 0.115],
          [0.108, 1.3, 0.133],
          [0.1, 1.4, 0.098],
          [0.098, 1.452, 0.02],
          [0.098, 1.42, -0.085],
          [0.1, 1.35, -0.14],
        ];
        let d = 9;
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1],
            b = P[i],
            ax = Math.abs(x);
          d = Math.min(d, limb(ax * 0.5, y, z, [a[0] * 0.5, a[1], a[2]], [b[0] * 0.5, b[1], b[2]], 0.0095, 0.0095));
        }
        return d;
      },
      [-0.17, 1.0, -0.18],
      [0.17, 1.5, 0.17],
      0.0105,
    ),
    mesh(
      (x, y, z) =>
        Math.min(
          ...[
            [1.355, 0.12, Z - 0.0745],
            [1.2, 0.095, Z - 0.108],
          ].map(([h, w, q]) => limb(x, y, z, [-w, h, q + 0.004], [w, h, q + 0.004], 0.0035, 0.0035)),
        ),
      [-0.14, 1.17, -0.32],
      [0.14, 1.38, -0.24],
      0.006,
    ),
  ];
  const g = new THREE.Group();
  g.add(
    M(packG[0], plain(accent, { roughness: 0.8 })),
    M(packG[1], plain(new THREE.Color(accent).multiplyScalar(0.55).getHex(), { roughness: 0.9 })),
    M(packG[2], plain(0x1a1b1d, { roughness: 0.4, metalness: 0.6 }), false),
  );
  g.position.y = -0.95;
  return g;
}

let collarG;
// Half a collar from the front opening round to the nape, as [x, y, z] guesses that are then laid on the body.
const FOLD = [
    [0.01, 1.418, 0.12],
    [0.034, 1.452, 0.1],
    [0.06, 1.48, 0.055],
    [0.07, 1.492, 0.0],
    [0.046, 1.5, -0.055],
    [0, 1.502, -0.075],
  ],
  EDGE = [
    [0.06, 1.376, 0.14],
    [0.092, 1.398, 0.11],
    [0.116, 1.432, 0.05],
    [0.118, 1.446, -0.01],
    [0.078, 1.452, -0.085],
    [0, 1.452, -0.11],
  ];

/** The folded collar of a polo shirt: a strip of cloth from the fold at the neck down to its loose edge. */
function collar(color) {
  if (!collarG) {
    const { trunk } = solid('polo'),
      curve = (list) =>
        new THREE.CatmullRomCurve3(
          list.map((q) => new THREE.Vector3(...q)),
          false,
          'centripetal',
        ),
      fold = curve(FOLD),
      edge = curve(EDGE),
      N = 40,
      // across the strip: how far down it is, and how far off the body (both rims close against it)
      ROWS = [
        [0, -0.003],
        [0, 0.006],
        [0.06, 0.0115],
        [0.2, 0.0125],
        [0.4, 0.0115],
        [0.6, 0.0105],
        [0.8, 0.0095],
        [0.95, 0.009],
        [1, 0.0065],
        [1, -0.003],
      ],
      at = [],
      index = [],
      e = 0.002,
      lay = (q, off) => {
        for (let k = 0; k < 14; k++) {
          const d = trunk(q.x, q.y, q.z),
            g = new THREE.Vector3(
              trunk(q.x + e, q.y, q.z) - trunk(q.x - e, q.y, q.z),
              trunk(q.x, q.y + e, q.z) - trunk(q.x, q.y - e, q.z),
              trunk(q.x, q.y, q.z + e) - trunk(q.x, q.y, q.z - e),
            );
          if (Math.abs(d - off) < 1e-5 || g.lengthSq() < 1e-12) break;
          q.addScaledVector(g.normalize(), (off - d) * 0.8);
        }
        return q;
      };
    for (const s of [1, -1])
      for (let i = 0; i <= N; i++) {
        const a = fold.getPoint(i / N),
          b = edge.getPoint(i / N);
        for (const [t, off] of ROWS) {
          const q = lay(a.clone().lerp(b, t), i === 0 ? Math.min(off, 0.002) : off);
          at.push(s * q.x, q.y, q.z);
        }
      }
    const R = ROWS.length;
    for (const [from, flip] of [
      [0, false],
      [(N + 1) * R, true],
    ])
      for (let i = 0; i < N; i++)
        for (let k = 0; k < R - 1; k++) {
          const a = from + i * R + k,
            b = a + R;
          index.push(...(flip ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]));
        }
    collarG = new THREE.BufferGeometry();
    collarG.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    collarG.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
    collarG.setIndex(index);
    collarG.computeVertexNormals();
  }
  const q = M(collarG, plain(color, { roughness: 0.85, side: THREE.DoubleSide }));
  q.position.y = -0.95;
  return q;
}

/** Height at which a zip-up top opens, feet at y 0. */
export const ZIP = 1.285;
/** Points around the neck laid on a body, `off` metres above it, for a chain or a collar. Chest joint at y 0. */
export function drape(kind, points, off) {
  const { trunk } = solid(kind),
    e = 0.002,
    g = new THREE.Vector3();
  return points.map((p) => {
    const q = new THREE.Vector3(...p);
    q.y += 0.95;
    for (let k = 0; k < 14; k++) {
      const d = trunk(q.x, q.y, q.z);
      // only sideways: each point keeps its height
      g.set(trunk(q.x + e, q.y, q.z) - trunk(q.x - e, q.y, q.z), 0, trunk(q.x, q.y, q.z + e) - trunk(q.x, q.y, q.z - e));
      if (Math.abs(d - off) < 1e-5 || g.lengthSq() < 1e-12) break;
      q.addScaledVector(g.normalize(), (off - d) * 0.8);
    }
    q.y -= 0.95;
    return q;
  });
}

/** Dress a figure: `h` supplies the joints. */
export function dress(
  h,
  { skin, top, bottom, shoes, accent, apron, skirt, tee, polo, loose, fitted, eyelet, neck, zip, pack: carries, denim },
) {
  const kind = polo ? 'polo' : skirt ? 'skirt' : tee ? 'tee' : loose ? 'loose' : fitted ? 'fitted' : 'long',
    J = {
      hips: h.hips,
      chest: h.chest,
      armL: h.L.arm,
      foreL: h.L.fore,
      thighL: h.L.thigh,
      shinL: h.L.shin,
      armR: h.R.arm,
      foreR: h.R.fore,
      thighR: h.R.thigh,
      shinR: h.R.shin,
    };
  h.L.arm.rotation.z = A;
  h.R.arm.rotation.z = -A;
  h.root.updateMatrixWorld(true);
  const b = new THREE.SkinnedMesh(
    bodyGeo(kind, carries || polo || fitted),
    outfit({ skin, top, bottom, apron, kind, denim, eyelet, neck, zip }),
  );
  b.castShadow = b.receiveShadow = true;
  b.frustumCulled = false;
  h.root.add(b);
  b.updateMatrixWorld(true);
  b.bind(new THREE.Skeleton(BONES.map((k) => J[k])));
  const [sole, upper] = shoe(),
    flesh = plain(skin, { roughness: 0.5 });
  for (const [l, s] of [
    [h.L, 1],
    [h.R, -1],
  ]) {
    const q = M(hand(), flesh);
    q.scale.x = s;
    l.hand = q;
    l.fore.add(q);
    l.foot = new THREE.Group();
    l.foot.position.set(0, FOOT.y, FOOT.z);
    l.shin.add(l.foot);
    l.foot.add(
      M(sole, plain(new THREE.Color(shoes).getHSL({}).l > 0.5 ? 0xd9d6ce : 0x2b2a29, { roughness: 0.8 }), false),
      M(upper, plain(shoes, { roughness: 0.6 })),
    );
    for (const m of l.foot.children) m.position.set(0, -FOOT.y, -FOOT.z);
  }
  if (carries) {
    h.pack = pack(accent);
    h.chest.add(h.pack);
  }
  if (polo) h.chest.add(collar(top));
  h.skin = b;
  return b;
}
