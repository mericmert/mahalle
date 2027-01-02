import * as THREE from 'three';
import { part, fuse, box, cyl, soft } from '../core/geo.js';
import { damp } from '../core/mathx.js';
import { glow } from './textures.js';
import { HEATERS, FLOOR, TERRACE_CEILING, YAW, toWorld } from './cafeMap.js';

/**
 * The four infrared heaters that hang over the smoking terrace, and the stick that switches them on. Number and place under the
 * roof are as the owner describes them; exact positions, shape, button and stick are INVENTED. Who works them: actors/warmth.js.
 * They are no real lamps (a new light would recompile every shader): the tubes glow and a soft patch of light lies below.
 */
const Y = 2.68, // underside of the housing
  L = 1.36, // length
  STICK = 1.5;
const wood = 0xb98a55,
  ALU = 0x8d9295,
  DARK = 0x1c1d1f;

const stickGeo = () =>
  fuse([
    part(cyl(0.0125, 0.0135, STICK, 12), wood, {}),
    part(cyl(0.017, 0.017, 0.05, 12), 0xb3201f, { p: [0, STICK / 2 - 0.02, 0] }), // rubber cap
  ]);

/** The stick to hold, like the cups in treats.js. `slide` moves it through the hand: the height of its tip above the grip. */
export function buildStick() {
  const group = new THREE.Group(),
    rod = new THREE.Mesh(stickGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  rod.castShadow = true;
  group.add(rod);
  return held(group, {
    slide(tip) {
      rod.position.y = tip - STICK / 2;
    },
  });
}
/** The remote control that never works. It points along +y. */
export function buildRemote() {
  const group = new THREE.Group(),
    body = new THREE.Mesh(
      fuse([
        part(soft(0.044, 0.15, 0.018, 0.006), 0xe9e7e1, { p: [0, 0.03, 0] }),
        part(box(0.03, 0.03, 0.002), 0x39413c, { p: [0, 0.075, -0.0095] }),
        part(cyl(0.008, 0.008, 0.004, 14), 0xc2281f, { p: [0, 0.042, -0.0095], r: [Math.PI / 2, 0, 0] }),
        ...[0.02, 0.002].flatMap((y) =>
          [-0.011, 0.011].map((x) => part(box(0.012, 0.009, 0.003), 0x6c7276, { p: [x, y, -0.0095] })),
        ),
        part(box(0.03, 0.006, 0.012), DARK, { p: [0, 0.106, 0] }),
      ]),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    );
  body.castShadow = true;
  group.add(body);
  return held(group);
}
const held = (group, more = {}) => ({
  group,
  set() {},
  mouth: (v) => v.set(0, 0, 0),
  home: [0.2, 0.05, 0.28],
  axis: new THREE.Vector3(0, 1, 0),
  rest: 0,
  eat: 0,
  tip: 0,
  k: 0,
  sip: 0,
  level: 1,
  ...more,
});

export class Heaters {
  constructor(scene) {
    const root = new THREE.Group(),
      parts = [],
      spot = glow();
    this.stickMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    /** x, z: the button in the world; y: its height; side: which way it faces along the café's x; on; heat: 0 to 1. */
    this.units = HEATERS.map(([lx, lz, side], i) => {
      const at = (g, color, [x, y, z], r = [0, 0, 0]) => parts.push(part(g, color, { p: [lx + x, Y + y, lz + z], r }));
      at(box(L, 0.018, 0.2), ALU, [0, 0.1, 0]);
      for (const s of [-1, 1]) {
        at(box(L, 0.1, 0.014), ALU, [0, 0.052, s * 0.1], [-s * 0.3, 0, 0]);
        at(soft(0.05, 0.13, 0.25, 0.012), DARK, [s * (L / 2), 0.055, 0]);
        at(cyl(0.008, 0.008, TERRACE_CEILING - Y - 0.1, 8), DARK, [s * 0.48, (TERRACE_CEILING - Y + 0.1) / 2, 0]);
        at(box(0.05, 0.02, 0.1), DARK, [s * 0.48, 0.115, 0]);
      }
      at(box(L - 0.06, 0.006, 0.17), 0xd9dcdd, [0, 0.088, 0]); // reflector
      for (let q = 0; q < 17; q++) at(box(0.004, 0.004, 0.22), 0x55595c, [(q / 16 - 0.5) * (L - 0.1), 0.004, 0]);
      for (const z of [-0.07, 0, 0.07]) at(box(L - 0.06, 0.004, 0.004), 0x55595c, [0, 0.001, z]);
      // the switch on the end
      at(box(0.012, 0.075, 0.075), 0x3a3d40, [side * (L / 2 + 0.03), 0.055, 0]);
      at(cyl(0.024, 0.024, 0.02, 18), 0xd02a20, [side * (L / 2 + 0.043), 0.055, 0], [0, 0, Math.PI / 2]);
      const tube = new THREE.Mesh(
        fuse([-0.045, 0.045].map((z) => part(cyl(0.016, 0.016, L - 0.12, 12), 0xffffff, { p: [lx, Y + 0.05, lz + z], r: [0, 0, Math.PI / 2] }))),
        new THREE.MeshStandardMaterial({ color: 0xb9aba0, roughness: 0.35, emissive: 0xff4a14, emissiveIntensity: 0 }),
      );
      const patch = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 3.6).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: spot,
          color: 0x000000,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      patch.position.set(lx, FLOOR + 0.012, lz);
      patch.visible = false;
      patch.renderOrder = 3;
      root.add(tube, patch);
      const [x, z] = toWorld(lx + side * (L / 2 + 0.055), lz);
      return { i, lx, lz, side, x, y: Y + 0.055, z, tube, patch, on: false, heat: 0, t: 0 };
    });
    const body = new THREE.Mesh(fuse(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.25 }));
    body.castShadow = true;
    root.add(body);
    // The stick in its place: against the slatted pillar beside the bin
    const stick = (this.stick = new THREE.Mesh(stickGeo(), this.stickMat));
    stick.position.set(-6.52, FLOOR + STICK / 2, 0.55);
    stick.rotation.x = -0.14;
    stick.castShadow = true;
    root.add(stick);
    const [ox, oz] = toWorld(0, 0);
    root.position.set(ox, 0, oz);
    root.rotation.y = YAW;
    scene.add(root);
    this.root = root;
  }
  get lit() {
    return this.units.every((u) => u.on);
  }
  switch(u, on) {
    u.on = on;
    u.t = 0;
  }
  update(dt) {
    for (const u of this.units) {
      if (!u.on && u.heat === 0) continue;
      u.t += dt;
      u.heat = damp(u.heat, u.on ? 1 : 0, u.on ? 1.1 : 0.8, dt);
      if (!u.on && u.heat < 0.004) u.heat = 0;
      const catching = u.on && u.t < 0.7 && Math.sin(u.t * 47) < 0 ? 0.25 : 1, // it flickers as it catches
        k = (u.heat + (u.on ? Math.max(0, 0.35 - u.t * 0.4) : 0)) * catching;
      u.tube.material.emissiveIntensity = 9 * k;
      u.patch.visible = k > 0;
      u.patch.material.color.setRGB(0.34 * k, 0.11 * k, 0.035 * k);
    }
  }
}
