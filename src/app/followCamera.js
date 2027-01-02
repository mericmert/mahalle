import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle } from '../core/mathx.js';
import { indoors, ceilingAt } from '../world/cafeMap.js';
import { roofed, CEIL } from '../world/garage.js';
import { FLAT, underRoof } from '../world/flat.js';

const eye = new THREE.Vector3(),
  fwd = new THREE.Vector3(),
  from = new THREE.Vector3(),
  to = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  way = new THREE.Euler(0, 0, 0, 'YXZ'),
  /** Cameras fixed to the car, by `state.view`: where they sit in it, and degrees from top to bottom. */
  MOUNTS = {
    2: { at: () => [0.36, 1.225, -0.22], fov: 64 }, // the driver's eyes
    3: { at: () => [0, 1.14, 0.98], fov: 58 }, // above the bonnet
    4: { at: (s) => [0, 0.5, s.L / 2 + 0.08], fov: 64 }, // in front of the grille
  },
  SIDE = 1.85; // radians from where the player looks: beside them and a little behind

/** The camera behind the player: on foot, on the scooter, in the car, seated and in a talk. */
export class FollowCamera {
  /** cam: { yaw, pitch, idle, zoom } as set by Input. */
  constructor({ camera, cam, player, state, ui }) {
    Object.assign(this, { camera, cam, player, state, ui });
    this.carYaw = null; // which way the car pointed a moment ago, while the camera is fixed to it
    this.dist = 4.6;
    this.headY = 1.5;
    this.tilt = 0; // during a talk the view tips down, so people stand above the panel
    this.duck = 0; // the view sinks under the car park ceiling
    this.swing = 0; // 1: beside the player, who is hacking on the phone
    this.flank = null; // { s: 1 left or -1 right of the player, d: distance }
  }
  /** Looking out from the driver's seat. */
  get seated() {
    return this.carYaw !== null && this.state.view === 2;
  }
  /** How close to the lens things are still drawn: in the car the pillars and doors are at arm's length. */
  near(metres) {
    if (this.camera.near === metres) return;
    this.camera.near = metres;
    this.camera.updateProjectionMatrix();
  }
  /** Degrees from top to bottom. An upright phone gets more, or it would see only a narrow strip of the street. */
  get fov() {
    const wide = (2 * Math.atan(Math.tan(0.42) / this.camera.aspect) * 180) / Math.PI;
    return clamp(wide, 58, 80);
  }
  /** The player's character from the front, beside the title's text, while it is being chosen. */
  showPlayer() {
    const { pos: p, yaw } = this.player,
      fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      upright = this.camera.aspect < 0.75, // a phone: the text is below the character, not beside
      side = upright ? 0 : clamp(this.camera.aspect - 0.45, 0, 1) * 1.1; // how far right of the middle
    this.camera.position.set(p.x + fx * 2.9, p.y + 1.5, p.z + fz * 2.9);
    this.camera.lookAt(p.x - fz * side, p.y + (upright ? 0.78 : 1.12), p.z + fx * side);
    if (this.camera.fov !== 42) {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
    }
  }
  /** A slow turn around the mall behind the title. */
  showTitle(time) {
    if (this.portrait) return this.showPlayer();
    const a = 0.9 + Math.sin(time * 0.05) * 0.5;
    this.camera.position.set(30 + Math.sin(a) * 88, 30, 78 + Math.cos(a) * 88);
    this.camera.lookAt(34, 12, 40);
    if (this.camera.fov !== this.fov) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
  /** Distance behind the player if nothing is in the way. */
  wanted({ car, ride, sit, desk }) {
    if (this.ui.kind === 'talk') return car ? 6.3 : ride ? 5.6 : desk ? 2.3 : sit ? 3.6 : 2.7;
    const speed = Math.abs(this.player.v) * 0.09;
    return (car ? (6.3 + speed) * (this.state.view === 1 ? 1.75 : 1) : ride ? 5.6 + speed : desk ? 2.3 : sit ? 3.6 : 4.3) * this.cam.zoom;
  }
  /**
   * During a hack the view swings round to the side, so that the phone is seen next to the panel.
   * Not on an upright screen: the panel fills it.
   */
  showPhone(dt) {
    const { camera, player } = this,
      { pos: p, yaw, h, world } = player,
      on = camera.aspect >= 0.75 && !!(h.L.item?.work || h.R.item?.work);
    // Where the lens goes, seen from the player: to their side, and on towards where they look. That moves them out of the middle.
    const wide = Math.min(camera.aspect, 2.1),
      out = 0.8 - 0.28 * clamp((wide - 0.9) / 0.6, 0, 1), // from the middle to the edge; the panel keeps its width
      ahead = Math.tan((this.fov * Math.PI) / 360) * wide * out,
      way = (s) => {
        const a = yaw + s * SIDE;
        return [Math.sin(a) - Math.cos(a) * ahead * s, Math.cos(a) + Math.sin(a) * ahead * s];
      };
    if (on && !this.flank) {
      const long = Math.hypot(1, ahead),
        room = (s) => {
          const [x, z] = way(s);
          return Math.min(2.35, (world.raycast(p.x, p.z, x / long, z / long, 2.35 * long + 0.35, p.y + 1.7, p.y) - 0.35) / long);
        },
        [l, r] = [room(1), room(-1)];
      this.flank = l >= Math.min(r, 1.9) ? { s: 1, d: l } : { s: -1, d: r };
    }
    const q = this.flank;
    if (!q) return;
    this.swing = damp(this.swing, on && q.d > 1 ? 1 : 0, 5.5, dt);
    if (!on && this.swing < 0.01) {
      this.swing = 0;
      this.flank = null;
      return;
    }
    const k = this.swing,
      a = yaw + q.s * SIDE,
      [x, z] = way(q.s);
    from.set(p.x + x * q.d, p.y + 1.55, p.z + z * q.d);
    to.set(from.x - Math.sin(a) * q.d, p.y + 1.2, from.z - Math.cos(a) * q.d);
    eye.copy(camera.position).addScaledVector(fwd, this.dist);
    camera.position.lerp(from, k);
    camera.lookAt(eye.lerp(to, k));
    if (k > 0.5) player.root.visible = true;
  }
  /** Fixed to the car. The mouse turns the head; left alone, it looks ahead again and a little into the bend. */
  mounted(dt, c, { at, fov }) {
    const { camera, cam, player } = this,
      { body, spec } = c.m,
      inside = this.state.view === 2;
    this.near(inside ? 0.1 : 0.25);
    if (this.carYaw === null) {
      cam.yaw = c.yaw;
      cam.pitch = 0.04;
    } else cam.yaw += wrapAngle(c.yaw - this.carYaw);
    this.carYaw = c.yaw;
    cam.idle += dt;
    if (cam.idle > 1.4 && Math.abs(c.v) > 1.5) {
      cam.yaw = dampAngle(cam.yaw, c.yaw + (c.v > 0 ? c.steer * 0.4 : 0), 4, dt);
      cam.pitch = damp(cam.pitch, 0.04, 4, dt);
    }
    const off = clamp(wrapAngle(cam.yaw - c.yaw), -2.5, 2.5);
    cam.yaw = c.yaw + off;
    body.updateWorldMatrix(true, false);
    camera.position.set(...at(spec)).applyMatrix4(body.matrixWorld);
    way.set(-cam.pitch, off + Math.PI, 0);
    camera.quaternion.setFromRotationMatrix(body.matrixWorld).multiply(turn.setFromEuler(way));
    player.root.visible = true;
    player.h.head.visible = !inside;
    const want = Math.max(this.fov, fov) + Math.abs(c.v) * 0.35;
    if (Math.abs(camera.fov - want) > 0.05) {
      camera.fov = damp(camera.fov, want, 6, dt);
      camera.updateProjectionMatrix();
    }
  }
  update(dt, time) {
    const mount = this.player.driving && this.ui.kind !== 'talk' && MOUNTS[this.state.view];
    if (mount) return this.mounted(dt, this.player.driving, mount);
    if (this.carYaw !== null) this.cam.pitch = 0.14;
    this.carYaw = null;
    this.near(0.25);
    this.player.h.head.visible = true;
    const { camera, cam, player, ui } = this,
      { world } = player, // the street, or the inside of the mall
      p = player.pos,
      car = player.driving,
      ride = player.aboard,
      sit = player.mode === 'sit',
      desk = sit && player.chair;
    cam.idle += dt;
    if (ride && cam.idle > 1.1 && Math.abs(player.v) > 1.5)
      cam.yaw = dampAngle(cam.yaw, player.yaw + (car ? car.slip * 0.55 : 0), car ? 3.2 : 2.4, dt);
    if (sit && !desk) cam.yaw = dampAngle(cam.yaw, player.yaw + 2.5 + Math.sin(time * 0.1) * 0.3, 1.6, dt); // look back at the bench
    this.headY = damp(this.headY, p.y + (sit ? 1.05 : car ? 1.35 : ride ? 1.6 : 1.45), 12, dt);

    const headY = this.headY,
      want = this.wanted({ car, ride, sit, desk }),
      dip = roofed(p) ? Math.max(0, cam.pitch - Math.asin(clamp((CEIL - 0.4 - headY) / want, -0.2, 1))) : 0;
    this.duck = damp(this.duck, dip, 7, dt);
    const pitch = cam.pitch - this.duck,
      cp = Math.cos(pitch),
      sin = Math.sin(cam.yaw),
      cos = Math.cos(cam.yaw);
    fwd.set(sin * cp, -Math.sin(pitch), cos * cp);
    let shoulder = (sit && !desk) || car ? 0 : 0.42;
    // Beside a wall the view moves in behind the head, or it would start inside the wall and look through it
    if (shoulder)
      shoulder = clamp(world.raycast(p.x, p.z, -cos, sin, shoulder + 0.3, headY + 0.3, p.y) - 0.3, 0, shoulder);
    const tx = p.x - cos * shoulder,
      tz = p.z + sin * shoulder;

    // Keep walls, the ground and ceilings out of the lens: fast in, slow out.
    let max = want;
    for (const o of [-0.25, 0, 0.25]) {
      const free = world.raycast(tx + cos * o, tz - sin * o, -sin, -cos, want * cp + 0.35, headY + 0.3, p.y);
      max = Math.min(max, free / cp - 0.35);
    }
    if (pitch < 0) max = Math.min(max, (headY - p.y - 0.3) / Math.sin(-pitch + 1e-4));
    if (world.ceiling) {
      // in the mall: under the floor above, or up into the open middle
      if (cam.pitch > 0)
        max = Math.min(
          max,
          (world.ceiling(tx - sin * max * cp, tz - cos * max * cp, p.y) - 0.3 - headY) / Math.sin(cam.pitch + 1e-4),
        );
    } else if (p.y > 50) {
      // in the flat, or on its terrace with the camera back in the room
      if (cam.pitch > 0 && (underRoof(p.x, p.z) || underRoof(tx - sin * max * cp, tz - cos * max * cp)))
        max = Math.min(max, (FLAT.y + FLAT.H - 0.25 - headY) / Math.sin(cam.pitch + 1e-4));
    } else if (indoors(p.x, p.z) && cam.pitch > 0)
      max = Math.min(max, (ceilingAt(p.x, p.z) - 0.35 - headY) / Math.sin(cam.pitch + 1e-4));
    if (roofed(p) && pitch > 0) max = Math.min(max, (CEIL - 0.25 - headY) / Math.sin(pitch + 1e-4));
    max = Math.max(0.2, max); // closer than a back against the wall
    this.dist = Math.min(damp(this.dist, max, max < this.dist ? 30 : 4, dt), max + 0.1); // never behind the wall, however fast you turn

    eye.set(tx, headY, tz).addScaledVector(fwd, -this.dist);
    camera.position.copy(eye);
    this.tilt = damp(this.tilt, ui.kind === 'talk' ? 0.2 : 0, 5, dt);
    eye.add(fwd);
    eye.y -= this.tilt;
    camera.lookAt(eye);
    player.root.visible = this.dist > 0.9;
    this.showPhone(dt);

    const v = Math.abs(player.v),
      fov = this.fov + (car ? v * 0.45 : ride ? v * 0.7 : player.v > 4 ? 3 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = damp(camera.fov, fov, 5, dt);
      camera.updateProjectionMatrix();
    }
  }
}
