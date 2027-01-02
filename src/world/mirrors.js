import * as THREE from 'three';
import { HANDHELD } from '../core/device.js';

const ASPECT = 3.2,
  WIDE = 1, // tangent of half the angle from side to side: 45 degrees each way
  /** What each mirror shows of the one picture: middle from left to right and bottom to top, and how much from side to side. */
  CROPS = { left: [0.79, 0.43, 0.3], right: [0.21, 0.43, 0.3], middle: [0.5, 0.44, 0.44] };

/** Give a mirror's glass its part of the picture. It lies in x and y, w by h metres round the origin, and is turned to face back. */
export function crop(geo, which, w, h) {
  const [u, v, du] = CROPS[which],
    dv = (du * ASPECT * h) / w, // so that nothing is stretched
    { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, u - (p.getX(i) / w) * du, v + (p.getY(i) / h) * dv);
  return geo;
}

/**
 * The view behind the car in its mirrors, only while you look from the driver's seat. One wide picture from the tail serves all
 * three, drawn every second or third frame, so the car itself is never in it.
 */
export class Mirrors {
  constructor() {
    const w = HANDHELD ? 512 : 1024;
    this.target = new THREE.WebGLRenderTarget(w, w / ASPECT, {
      type: THREE.HalfFloatType,
      samples: HANDHELD ? 0 : 2,
      generateMipmaps: false,
    });
    this.cam = new THREE.PerspectiveCamera((2 * Math.atan(WIDE / ASPECT) * 180) / Math.PI, ASPECT, 0.3, 300);
    this.glass = new THREE.MeshBasicMaterial({ map: this.target.texture, color: 0xe6ebee });
    this.car = null;
    this.n = 0;
  }
  /** Call before anything asks what is in the picture. car: the one you sit in, or null. Returns the camera while it is needed. */
  aim(car) {
    if (car !== this.car) {
      for (const m of this.car?.m.mirrors ?? []) m.material = m.userData.plain;
      for (const m of car?.m.mirrors ?? []) {
        m.userData.plain ??= m.material;
        m.material = this.glass;
      }
      this.car = car;
      this.n = 0;
    }
    if (!car) return null;
    const { body, spec } = car.m;
    body.updateWorldMatrix(true, false);
    // A camera looks along its own -z, which in the car's space is backwards
    this.cam.quaternion.setFromRotationMatrix(body.matrixWorld);
    this.cam.position.set(0, 1.08, -spec.L / 2 + 0.1).applyMatrix4(body.matrixWorld);
    return this.cam;
  }
  /** pause: frames between two pictures. */
  render(renderer, scene, pause) {
    if (!this.car || this.n++ % pause) return;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = false; // shadows and places of the last frame will do
    renderer.setRenderTarget(this.target);
    renderer.render(scene, this.cam);
    renderer.setRenderTarget(null);
    scene.matrixWorldAutoUpdate = true;
    renderer.shadowMap.autoUpdate = auto;
  }
}
