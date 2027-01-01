import * as THREE from 'three';
import { part, fuse, soft, cyl, box } from '../core/geo.js';
import { HOSTILE, OURS } from '../actors/robots.js';

export const CAMERA_RANGE = 11,
  CAMERA_HALF = 0.42;
const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 });
const shade = (m) => {
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** ZİFİR's street camera: a pole, a head that turns, and the patch of ground it watches. */
export function buildCamera() {
  const root = new THREE.Group(),
    head = new THREE.Group(),
    light = new THREE.MeshBasicMaterial({ color: HOSTILE }),
    patch = new THREE.MeshBasicMaterial({
      color: HOSTILE,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
  root.add(
    shade(
      new THREE.Mesh(
        fuse([
          part(cyl(0.055, 0.08, 4.2, 20), 0x3a4248, { p: [0, 2.1, 0] }),
          part(cyl(0.16, 0.18, 0.1, 24), 0x2a3036, { p: [0, 0.05, 0] }),
          part(soft(0.3, 0.42, 0.18), 0xcfd4d8, { p: [0, 1.5, 0.12] }),
        ]),
        steel,
      ),
    ),
  );
  head.position.y = 4.15;
  head.add(
    shade(
      new THREE.Mesh(
        fuse([
          part(soft(0.24, 0.22, 0.56), 0xf1f3f4, { p: [0, 0, 0.16], r: [0.42, 0, 0] }),
          part(soft(0.3, 0.035, 0.64), 0x2a3036, { p: [0, 0.13, 0.2], r: [0.42, 0, 0] }),
          part(cyl(0.075, 0.085, 0.1, 24), 0x0d1012, { p: [0, -0.11, 0.42], r: [Math.PI / 2 + 0.42, 0, 0] }),
        ]),
        steel,
      ),
    ),
  );
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), light);
  dot.position.set(0.07, 0.02, 0.44);
  head.add(dot);
  // A sector on the ground, pointing along +z
  const fan = new THREE.Mesh(
    new THREE.RingGeometry(1.2, CAMERA_RANGE, 28, 1, Math.PI / 2 - CAMERA_HALF, CAMERA_HALF * 2).rotateX(Math.PI / 2),
    patch,
  );
  fan.renderOrder = 22;
  fan.position.y = -4.02;
  head.add(fan);
  root.add(head);
  return {
    root,
    head,
    fan,
    set(ours, k) {
      light.color.set(ours ? OURS : HOSTILE);
      patch.color.set(ours ? OURS : HOSTILE);
      patch.opacity = ours ? 0.07 : 0.16 + k * 0.3;
    },
  };
}
/** A data depot: a steel cabinet whose shutter goes up once it is hacked. */
export function buildDepot() {
  const root = new THREE.Group(),
    lamp = new THREE.MeshBasicMaterial({ color: HOSTILE }),
    shutter = shade(
      new THREE.Mesh(
        fuse(
          Array.from({ length: 9 }, (_, i) =>
            part(soft(1.3, 0.17, 0.04, 0.015), i % 2 ? 0x9aa3a9 : 0xaab2b7, { p: [0, -0.1 - i * 0.18, 0] }),
          ),
        ),
        steel,
      ),
    );
  root.add(
    shade(
      new THREE.Mesh(
        fuse([
          part(box(1.6, 0.16, 0.9), 0x2a3036, { p: [0, 0.08, 0] }),
          part(box(0.1, 1.84, 0.84), 0x46515a, { p: [-0.72, 1.08, 0] }),
          part(box(0.1, 1.84, 0.84), 0x46515a, { p: [0.72, 1.08, 0] }),
          part(box(1.54, 1.84, 0.08), 0x38424a, { p: [0, 1.08, -0.38] }),
          part(soft(1.66, 0.22, 0.96), 0x2f383f, { p: [0, 2.06, 0] }),
          ...[0.55, 1.05, 1.55].map((y) => part(box(1.34, 0.04, 0.6), 0x20272c, { p: [0, y, -0.05] })),
          ...[0.7, 1.2, 1.7].flatMap((y) =>
            [-0.4, 0, 0.4].map((x) => part(soft(0.3, 0.22, 0.5), 0x11171b, { p: [x, y, -0.05] })),
          ),
        ]),
        steel,
      ),
    ),
    shutter,
  );
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.02), lamp);
  strip.position.set(0, 2.06, 0.49);
  const leds = new THREE.Mesh(
    fuse([0.7, 1.2, 1.7].flatMap((y) => [-0.4, 0, 0.4].map((x) => part(box(0.2, 0.02, 0.01), 0xffffff, { p: [x, y, 0.21] })))),
    lamp,
  );
  root.add(strip, leds);
  return {
    root,
    /** k: 0 closed, 1 open */
    set(open, k) {
      lamp.color.set(open ? OURS : HOSTILE);
      shutter.position.set(0, 1.94, 0.38);
      shutter.scale.y = 1 - k * 0.9;
    },
  };
}
