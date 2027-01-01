import * as THREE from 'three';
import { Humanoid } from './humanoid.js';
import { damp, dampAngle } from '../core/mathx.js';
import { once } from '../core/device.js';

const dark = new THREE.MeshStandardMaterial({ color: 0x141b2b, roughness: 0.75 }),
  patch = (text, w, h, size) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round((512 * h) / w);
    const g = c.getContext('2d');
    g.font = `800 ${size}px "Helvetica Neue",sans-serif`;
    g.fillStyle = '#f1f3f5';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, c.height / 2, 496);
    const t = once(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
  };
/** Cap, lettering and a radio for security guards. */
function uniform(h) {
  const cap = new THREE.Group(),
    crown = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0.115],
          [0.09, 0.11],
          [0.122, 0.085],
          [0.124, 0.07],
          [0.11, 0.045],
          [0.108, 0],
        ]
          .reverse()
          .map(([a, b]) => new THREE.Vector2(a, b)),
        32,
      ).scale(0.95, 1, 1.12),
      dark,
    ),
    peak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.008, 24, 1, false, -Math.PI / 2, Math.PI).scale(0.95, 1, 1.05),
      dark,
    );
  peak.position.set(0, 0.004, 0.078);
  peak.rotation.x = 0.16;
  cap.add(crown, peak);
  cap.position.set(0, 0.145, -0.004);
  cap.rotation.x = -0.1;
  h.head.add(cap);
  crown.castShadow = true;
  const back = patch('GÜVENLİK', 0.27, 0.07, 96);
  back.position.set(0, 0.36, -0.145);
  back.rotation.y = Math.PI;
  const front = patch('GÜVENLİK', 0.13, 0.036, 92);
  front.position.set(0.07, 0.36, 0.135);
  h.chest.add(back, front);
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.03), dark);
  radio.position.set(-0.165, 0.06, 0.06);
  h.hips.add(radio);
}
/** Someone at work: stands at a post, walks to where they are needed, then goes back. */
/** Moves a position out of a person q, { x, z }. */
export function nudge(q, pos, r) {
  const dx = pos.x - q.x,
    dz = pos.z - q.z,
    d = Math.hypot(dx, dz),
    m = r + 0.28;
  if (d < m && d > 1e-4) {
    pos.x += (dx / d) * (m - d);
    pos.z += (dz / d) * (m - d);
  }
}
export class Staff {
  constructor(at, look, scene, world) {
    this.h = new Humanoid(look);
    this.home = { ...at };
    this.x = at.x;
    this.z = at.z;
    this.yaw = at.yaw;
    this.v = 0;
    this.goal = null;
    this.via = [];
    this.world = world;
    if (look.guard) uniform(this.h);
    scene.add(this.h.root);
    this.h.root.position.set(at.x, 0.06, at.z);
  }
  get arrived() {
    return !this.goal || (!this.via.length && Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 0.4);
  }
  /** Walk to a spot, by way of any points in `via`, and face something there. */
  call(x, z, face = null, via = []) {
    this.goal = { x, z, face };
    this.via = [...via];
  }
  release() {
    this.goal = null;
    this.via = [];
  }
  update(dt, player, car) {
    if (this.via.length && Math.hypot(this.via[0].x - this.x, this.via[0].z - this.z) < 0.5) this.via.shift();
    const g = this.via[0] ?? this.goal ?? this.home,
      dx = g.x - this.x,
      dz = g.z - this.z,
      d = Math.hypot(dx, dz),
      near = Math.hypot(player.x - this.x, player.z - this.z);
    this.v = damp(this.v, d > 0.35 ? 1.9 : 0, 7, dt);
    if (d > 0.35) {
      this.x += (dx / d) * Math.min(d, this.v * dt);
      this.z += (dz / d) * Math.min(d, this.v * dt);
      const p = { x: this.x, z: this.z };
      this.world.resolve(p, 0.3);
      this.x = p.x;
      this.z = p.z;
    }
    car.push(this, 0.3);
    const face =
      d > 0.5
        ? Math.atan2(dx, dz)
        : g.face
          ? Math.atan2(g.face.x - this.x, g.face.z - this.z)
          : near < 6
            ? Math.atan2(player.x - this.x, player.z - this.z)
            : this.home.yaw;
    this.yaw = dampAngle(this.yaw, face, 7, dt);
    this.h.root.visible = near < 130;
    if (!this.h.root.visible) return;
    this.h.root.position.set(this.x, 0.06, this.z);
    this.h.root.rotation.y = this.yaw;
    this.h.animate(dt, this.v);
  }
  push(pos, r) {
    nudge(this, pos, r);
  }
}
