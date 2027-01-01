import * as THREE from 'three';
import { wind } from './plants.js';
import { board } from './signs.js';

const L = 1.8, // metres along the wind; the height is two thirds of it
  RED = '#d00512'; // a little deeper than the official #e30a17, which the midday sun would bleach to orange

/** Crescent and star in the proportions of the flag law, drawn on a field 1200 wide and 800 high. */
const draw = (g, w, h) => {
  g.fillStyle = RED;
  g.fillRect(0, 0, w, h);
  g.scale(w / 1200, h / 800);
  const disc = (x, r, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, 400, r, 0, 7);
    g.fill();
  };
  disc(425, 200, '#fff');
  disc(475, 160, RED);
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (i * Math.PI) / 5,
      r = i % 2 ? 38.2 : 100;
    g.lineTo(683.3 + Math.cos(a) * r, 400 + Math.sin(a) * r);
  }
  g.fill();
};

/** Where the point (x, y) of the cloth is at this moment. Still at the pole, widest at the free end, sagging a little. */
const CLOTH = `uniform float windT; varying float vFold;
vec3 cloth(vec2 p) {
  float s = p.x / ${L.toFixed(2)}, t = windT, gust = .8 + .22 * sin(t * .43) + .12 * sin(t * 1.13 + 2.);
  float a = .25 * gust * s * (1.5 - .5 * s), th = p.x * 4.6 + p.y * 1.2 - t * 5.4;
  float z = a * (sin(th) + .34 * sin(p.x * 8.1 - p.y * 2.4 - t * 8.3 + 1.)) + .16 * s * sin(t * .61);
  return vec3(p.x * (.97 - .05 * gust * s), p.y - .13 * s * s * (1.5 - gust) + .035 * s * sin(th * .9 + 1.), z);
}`;
const wave = (m, folds = true) => {
  m.userData.own = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.windT = wind;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${CLOTH}`)
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 c0 = cloth(position.xy);
        vec3 objectNormal = normalize(cross(cloth(position.xy + vec2(.01, 0.)) - c0, cloth(position.xy + vec2(0., .01)) - c0));
        vFold = objectNormal.x;`,
      )
      .replace('#include <begin_vertex>', `vec3 transformed = cloth(position.xy);${folds ? '' : ' vFold = 0.;'}`);
    // The sky lights thin cloth from all sides, which hides the folds: darken the slopes that turn away
    if (folds)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFold;')
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n diffuseColor.rgb *= .74 + .26 * clamp(.5 + vFold * 1.5, 0., 1.);',
        );
  };
  m.customProgramCacheKey = () => `flag${folds}`;
  return m;
};

/** A Turkish flag that waves in the same wind as the trees. Its origin is the middle of the edge at the pole. */
export function buildFlag() {
  const geo = new THREE.PlaneGeometry(L, L / 1.5, 48, 24).translate(L / 2, 0, 0),
    mesh = new THREE.Mesh(
      geo,
      wave(new THREE.MeshStandardMaterial({ map: board(draw, 768, 512), side: THREE.DoubleSide, roughness: 0.78 })),
    );
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(L / 2, 0, 0), L);
  mesh.customDepthMaterial = wave(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }),
    false,
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
