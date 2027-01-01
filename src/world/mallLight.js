import * as THREE from 'three';
import { draw, text, SANS, ROUND } from './signs.js';
import { rng } from '../core/mathx.js';
import { ORIGIN, STOREY } from './mallPlan.js';

/**
 * Materials inside the mall. There are far too many lamps for real lights, so every surface brings its own light:
 * floors get most, ceilings least, with soft pools under the downlights. `glow.value` sets how bright the lamps are.
 */
export const glow = { value: 0.5 };
export function lit(m, k = 1) {
  const was = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = glow;
    s.uniforms.uK = { value: k };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow, uK;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
  {
    vec3 N0 = inverseTransformDirection( normal, viewMatrix ), W0 = cameraPosition + ( vec4( - vViewPosition, 0. ) * viewMatrix ).xyz;
    float up = fract( ( W0.y - ${ORIGIN.y.toFixed(1)} + .02 ) / ${STOREY.toFixed(1)} );
    vec2 c0 = cos( W0.xz * 2.618 );
    float pool = 1. + .1 * ( c0.x + c0.y ) * ( 1. - up ) * step( .5, N0.y );
    float shade = N0.y > 0. ? mix( .8, 1., N0.y ) : mix( .8, .58, - N0.y );
    shade *= mix( .84, 1.06, smoothstep( 0., .5, up ) ) ;
    totalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .965, .9 ) * uGlow * uK * shade * pool;
  }`,
    );
  };
  m.customProgramCacheKey = () => `mall${k}${was?.() ?? ''}`;
  return m;
}
const std = (o) => new THREE.MeshStandardMaterial(o);

/** Large glossy cream tiles with scattered dark strips, as in the photos. Covers 6 x 6 m. */
const tiles = () =>
  draw(
    1024,
    1024,
    (g) => {
      const r = rng(31),
        n = 10,
        s = 1024 / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = `hsl(${36 + r() * 5} ${20 + r() * 7}% ${76 + r() * 4}%)`;
          g.fillRect(i * s, j * s, s, s);
        }
      for (let i = 0; i < 5200; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '120,104,84'},${0.03 + r() * 0.07})`;
        g.fillRect(r() * 1024, r() * 1024, 1 + r() * 4, 1 + r() * 3);
      }
      for (const [x, y, w, h] of [
        [1, 2, 3, 0.34],
        [6, 1, 0.34, 2],
        [3, 5, 2, 0.34],
        [8, 6, 0.34, 3],
        [5, 8, 2, 0.34],
        [0, 7, 0.34, 2],
      ]) {
        g.fillStyle = '#4c4a49';
        g.fillRect(x * s, y * s, w * s, h * s);
      }
      g.strokeStyle = 'rgba(90,80,66,.32)';
      g.lineWidth = 1.5;
      for (let i = 0; i < n; i++) {
        g.beginPath();
        g.moveTo(i * s, 0);
        g.lineTo(i * s, 1024);
        g.moveTo(0, i * s);
        g.lineTo(1024, i * s);
        g.stroke();
      }
    },
    { repeat: true },
  );
/** The light band round the lower square. */
const band = () =>
  draw(
    2048,
    96,
    (g) => {
      g.fillStyle = '#c4070f';
      g.fillRect(0, 0, 2048, 96);
      for (let i = 0; i < 64; i++) {
        g.fillStyle = i % 2 ? '#ffffff' : '#d8121b';
        g.beginPath();
        g.arc(i * 32 + 16, 0, 17, 0, Math.PI);
        g.fill();
      }
      text(g, 'anpa gross', 300, 58, 62, '#ffffff', ROUND);
      text(g, 'ATIŞTIRMALIK FESTİVALİ', 880, 58, 50, '#ffe14d', SANS);
      text(g, 'Brandium AVM', 1500, 58, 50, '#ffffff', SANS);
      text(g, '★', 1880, 56, 56, '#ffe14d');
    },
    { repeat: true },
  );
/** Thin gold pattern under the railings. */
const gold = () =>
  draw(
    256,
    64,
    (g) => {
      g.fillStyle = '#b8924e';
      g.fillRect(0, 0, 256, 64);
      g.strokeStyle = '#6f5325';
      g.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.arc(i * 32 + 16, 32, 13, 0, 7);
        g.moveTo(i * 32, 8);
        g.lineTo(i * 32 + 32, 56);
        g.moveTo(i * 32 + 32, 8);
        g.lineTo(i * 32, 56);
        g.stroke();
      }
    },
    { repeat: true },
  );

export function mallMaterials() {
  const lamp = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
  return {
    tint: lit(std({ vertexColors: true, roughness: 0.72 })),
    gloss: lit(std({ vertexColors: true, roughness: 0.28, metalness: 0.45 }), 0.9),
    floor: lit(std({ map: tiles(), roughness: 0.24 })),
    ceiling: lit(std({ color: 0xf3efe6, roughness: 0.95 }), 1.25),
    gold: lit(std({ map: gold(), roughness: 0.35, metalness: 0.5 })),
    glass: std({ color: 0xc8dcdc, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.13, depthWrite: false }),
    roof: std({
      color: 0xcfe2ee,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    lamp: lamp(0xfff1d8, 3.2), // downlights
    cove: lamp(0xffd9a0, 1.5), // hidden strips
    column: lamp(0xffe3b4, 1.15),
    led: new THREE.MeshBasicMaterial({ map: band() }),
    day: lamp(0xe9f2f6, 1.1), // frosted glass to the street
  };
}
