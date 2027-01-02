import * as THREE from 'three';
import { part, box } from '../core/geo.js';
import { dress, grip } from './body.js';
import { face, MEN, WOMEN, VEILED } from './heroHead.js';
import { stride, leg, arm, bob } from './gait.js';
import { damp, clamp } from '../core/mathx.js';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
const mesh = (g) => {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
};
const mix = (a, b, t) => a + (b - a) * t,
  J = {}, // joints of the leg and the arm being posed
  Q = {};
let turn = 0;
/** Where a bar lies in the closed hand (grip() in body.js): towards the fingers from the forearm's line, and below the elbow. */
export const BAR = { x: 0.0255, y: 0.3015 };
const T = new THREE.Vector3(),
  P = new THREE.Vector3(),
  U = new THREE.Vector3(),
  E = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  M4 = new THREE.Matrix4(),
  C = new THREE.Vector3(),
  lip = new THREE.Vector3(),
  off = new THREE.Vector3(),
  pole = new THREE.Vector3(),
  AX = new THREE.Vector3(1, 0, 0),
  AY = new THREE.Vector3(0, 1, 0),
  Qi = new THREE.Quaternion(),
  Qt = new THREE.Quaternion(),
  A = new THREE.Quaternion();

/**
 * A 1.75 m figure with real joints (hips, knees, shoulders,
 * elbows) and procedural motion. Faces +z.
 */
export class Humanoid {
  constructor(o = {}) {
    let {
      skin,
      top = 0x2d6f73,
      bottom = 0x343c4a,
      shoes = 0xf0eee8,
      accent = 0xf2a541,
      pack = false,
      scarf = null,
      apron = null,
      skirt = false,
      head = null,
      woman = false,
      tee = false,
      loose = false,
      fitted = false, // a close-fitting top
      polo = false, // polo shirt and shorts, for a heavier figure
      neck, // radius of the neckline
      eyelet = false, // rows of small holes in the top
      zip = false, // opens in front like a cardigan, with a pointed hem
      glow = false, // light strips on the backpack
      denim = true,
      scale = 1,
    } = o;
    if (!head) {
      const i = o.face ?? (scarf ? VEILED : (woman ? WOMEN : MEN)[turn++ % (woman ? 2 : 4)]),
        f = face(i, scarf);
      head = f.head;
      skin = f.skin;
    }
    this.root = new THREE.Group();
    this.root.scale.setScalar(scale);
    this.body = new THREE.Group();
    this.root.add(this.body);
    const joint = (parent, x, y, z) => {
      const j = new THREE.Bone();
      j.position.set(x, y, z);
      parent.add(j);
      return j;
    };
    this.hips = joint(this.body, 0, 0.92, 0);
    this.chest = joint(this.hips, 0, 0.03, 0);
    this.head = joint(this.chest, 0, 0.6, 0.004);
    this.head.add(head);
    const L = (s) => {
      const arm = joint(this.chest, s * 0.19, 0.442, 0),
        fore = joint(arm, 0, -0.26, 0),
        thigh = joint(this.hips, s * 0.088, -0.03, 0),
        shin = joint(thigh, 0, -0.42, 0);
      return { arm, fore, thigh, shin };
    };
    this.L = L(1);
    this.R = L(-1);
    dress(this, {
      skin,
      top,
      bottom,
      shoes,
      accent,
      apron,
      skirt,
      tee,
      polo,
      loose,
      fitted,
      eyelet,
      neck,
      zip,
      pack,
      denim: denim && !skirt,
    });
    this.phase = Math.random() * 6;
    this.w = { ride: 0, sit: 0, crouch: 0, air: 0, sneak: 0, drive: 0 };
    this.sneak = false;
    if (glow) {
      const light = new THREE.MeshBasicMaterial({ color: 0x25e0bd });
      for (const y of [0.2, 0.42]) {
        const strip = new THREE.Mesh(box(0.15, 0.014, 0.012), light);
        strip.position.set(0, y - 0.02, y > 0.3 ? -0.264 : -0.3);
        this.pack?.add(strip);
        strip.position.y += 0.95;
      }
    }
    this.amp = this.fast = this.push = this.last = this.pace = 0;
    this.fist = false;
    this.clock = Math.random() * 9;
  }

  /** speed in m/s; mode: walk | ride | sit | crouch; air: off the ground */
  animate(dt, speed, mode = 'walk', air = false, lean = 0) {
    this.clock += dt;
    const w = this.w;
    const drive = mode === 'drive';
    if (drive) mode = 'sit';
    w.drive = drive ? 1 : 0;
    for (const k of ['ride', 'sit', 'crouch']) w[k] = damp(w[k], mode === k ? 1 : 0, 9, dt);
    w.air = damp(w.air, air ? 1 : 0, 14, dt);
    w.sneak = damp(w.sneak, this.sneak && mode === 'walk' ? 1 : 0, 9, dt);
    // The gait is worked out for a 1.75 m person; smoothed, because brushing past a wall makes the speed flicker
    this.pace = damp(this.pace, speed / this.root.scale.y, 16, dt);
    speed = this.pace;
    const g = stride(speed),
      { run } = g,
      prev = this.phase;
    this.phase += dt * g.turn * (1 - w.air * 0.8); // legs hang almost still during a jump
    this.amp = damp(this.amp, mode === 'walk' ? Math.min(1, speed / 0.6) : 0, 10, dt);
    this.fast = damp(this.fast, mode === 'walk' ? run : 0, 9, dt);
    this.push = damp(this.push, mode === 'walk' && dt ? clamp((speed - this.last) / dt, -14, 14) : 0, 7, dt);
    this.last = speed;
    const p = this.phase,
      u = p / (2 * Math.PI), // 0 when the left foot lands, 0.5 when the right one does
      br = Math.sin(this.clock * 1.7),
      fr = 1 - Math.max(w.ride, w.sit, w.crouch),
      go = fr * this.amp * (1 - w.air * 0.75), // how much of the gait shows
      fast = this.fast * go,
      arms = mix(0.44, 0.35, fast), // where in the cycle the left arm is furthest forward: with the right knee
      wave = (at, n = 1) => Math.cos(2 * Math.PI * n * (u - at)),
      fist = this.fast > 0.45 || (go > 0.5 && speed > 2.5),
      stoop =
        go * mix(0.03, 0.17 + 0.03 * wave(0.12, 2), fast) + // how far the chest leans; the arms hang from it
        fr * clamp(this.push * 0.018, -0.16, 0.16);
    const held = mode === 'ride' || drive;
    if (held !== !!this.held || fist !== this.fist) {
      this.held = held;
      this.fist = fist;
      for (const l of [this.L, this.R]) {
        l.open ??= l.hand.geometry;
        l.hand.geometry = held || fist || l.item ? grip() : l.open;
        l.hand.rotation.y = 0;
      }
      for (const l of [this.L, this.R]) if (l.item) l.item.group.visible = !held;
    }
    const pose = (l, at, s) => {
      leg(g, at, J);
      const thigh = -w.sneak * 0.62 * fr - w.sit * (1.5 + w.drive * 0.28) - w.crouch * 1.75 - w.ride * (s > 0 ? 0.32 : -0.16),
        shin = w.sneak * 0.95 * fr + w.sit * (1.45 - w.drive * 0.64) + w.crouch * 2.15 + w.ride * (s > 0 ? 0.4 : 0.06);
      arm(g, at, Q);
      l.thigh.rotation.x = -go * J.thigh - fr * w.air * (s > 0 ? 0.85 : -0.1) + thigh;
      l.thigh.rotation.z = -s * 0.055 * fast; // runners set their feet down close to one line
      l.shin.rotation.x = go * J.knee + fr * w.air * (s > 0 ? 1.15 : 0.6) + shin;
      l.foot.rotation.x = go * J.foot + fr * w.air * 0.35 - thigh - shin - w.drive * 0.45; // on the pedals in a car
      l.arm.rotation.set(
        -go * (Q.swing + stoop) -
          fr * w.air * 0.45 -
          w.ride * 0.98 -
          w.sit * (0.45 + w.drive * 0.5) -
          w.crouch * (s > 0 ? 0.35 : 1.15 + br * 0.12),
        -s * go * Q.turn,
        s * (0.11 + br * 0.008 + w.air * 0.45 + w.ride * 0.02 + go * Q.out),
      );
      l.fore.rotation.x =
        -fr * (0.14 + w.air * 0.4) -
        go * Q.bend -
        w.ride * 0.5 -
        w.sit * (0.72 + w.drive * 0.02) -
        w.crouch * (s > 0 ? 1.1 : 0.4);
      l.arm.position.z = go * Q.reach;
    };
    pose(this.L, u, 1);
    pose(this.R, u + 0.5, -1);
    const rise = go * bob(g, u);
    this.body.position.y = rise - fr * w.sneak * 0.15 - w.sit * 0.4 - w.crouch * 0.46 + w.ride * 0.21; // deck height
    this.body.rotation.z = lean;
    // Hips follow the forward knee and sink on the free side; the shoulders turn against them and the head stays level
    const hipTurn = -go * mix(0.07, 0.13, fast) * wave(0.9),
      hipDrop = go * mix(0.035, 0.05, fast) * wave(mix(0.2, 0.1, fast)),
      shoulders = -go * mix(0.07, 0.15, fast) * wave(arms);
    this.hips.position.x = go * (1 - fast) * 0.014 * wave(0.3);
    this.hips.rotation.set(0, hipTurn, hipDrop);
    this.chest.rotation.set(stoop + fr * w.sneak * 0.42 + w.crouch * 0.42 + w.ride * 0.07, shoulders - hipTurn, -hipDrop * 1.3);
    if (this.pack) {
      this.packY ??= this.pack.position.y;
      this.pack.position.y = this.packY + fast * 0.011 * wave(0.02, 2); // bounces a moment after the body
    }
    this.chest.scale.setScalar(1 + br * 0.004);
    this.head.rotation.x = -this.chest.rotation.x * 0.7 + w.crouch * 0.35;
    this.head.rotation.z = hipDrop * 0.3;
    this.head.rotation.y = -shoulders * 0.9 + fr * (1 - this.amp) * Math.sin(this.clock * 0.43) * 0.22;
    if (this.talk > 0) {
      this.talk -= dt;
      const k = Math.min(1, this.talk * 3) * (drive ? 0.3 : 1),
        t = this.clock;
      this.head.rotation.x += Math.sin(t * 7.3) * 0.045 * k;
      this.head.rotation.y += Math.sin(t * 2.1) * 0.08 * k;
      if (!drive && !this.L.item) {
        this.L.arm.rotation.x -= (0.3 + Math.sin(t * 2.7) * 0.16) * k;
        this.L.fore.rotation.x -= (0.75 + Math.sin(t * 4.1) * 0.3) * k;
      }
    }
    if (drive) {
      this.chest.rotation.set(-0.06, 0, 0);
      this.head.rotation.x = 0.1;
    }
    if (!held) {
      const look = this.L.item?.hold ?? this.R.item?.hold ?? 0, // eyes on the phone
        k = Math.max(this.L.item?.k ?? 0, this.R.item?.k ?? 0, look * 0.8);
      this.head.rotation.x += (this.nod ?? 0) + look * 0.3;
      this.head.rotation.y *= 1 - k;
      for (const [l, s] of [
        [this.L, 1],
        [this.R, -1],
      ])
        if (l.item?.phone) this.dial(l, s, l.item);
        else if (l.item) this.wield(l, s, l.item, Math.sin(p * 2) * this.amp);
    }
    return Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI) && this.amp > 0.4; // footfall
  }

  /** Put something from treats.js in a hand ('L' or 'R'), or nothing. */
  take(side, item) {
    const l = this[side];
    if (l.item) l.fore.remove(l.item.group);
    l.item = item;
    l.open ??= l.hand.geometry;
    l.hand.geometry = item || this.held ? grip() : l.open;
    l.hand.rotation.y = 0;
    if (item) {
      item.group.visible = !this.held;
      l.fore.add(item.group);
    }
  }
  /** Bend one arm so the hand reaches T, a point seen from the shoulder; the elbow falls towards `pole`. */
  reach(l, s, T, pole, b) {
    const a = 0.26,
      d = Math.min(a + b - 0.004, T.length());
    T.normalize();
    const c = (a * a + d * d - b * b) / (2 * a * d),
      h = Math.sqrt(Math.max(0, 1 - c * c));
    P.copy(pole);
    P.addScaledVector(T, -P.dot(T)).normalize();
    U.copy(T).multiplyScalar(c).addScaledVector(P, h);
    E.copy(T).multiplyScalar(d).addScaledVector(U, -a).normalize();
    const bend = Math.acos(Math.max(-1, Math.min(1, U.dot(E))));
    Y.copy(U).negate();
    Z.copy(E).addScaledVector(U, -E.dot(U)).normalize();
    X.crossVectors(Y, Z);
    l.arm.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
    l.fore.rotation.x = -bend;
  }
  /** Carry an item in front, or bring it to the lips as item.k goes from 0 to 1; item.sip tilts it. */
  wield(l, s, it, bob) {
    const k = it.k,
      lean = this.chest.rotation.x,
      tilt = (it.rest - lean) * (1 - k) + (it.eat + it.tip * it.sip * (1.1 - it.level * 0.8)) * k;
    Qi.setFromAxisAngle(AX, tilt);
    it.mouth(lip).applyQuaternion(Qi);
    C.set(0, 0.0385, 0.104).applyEuler(this.head.rotation).add(this.head.position).sub(lip);
    const [hx, hy, hz] = it.home;
    lip.set(s * hx, hy + bob * 0.008, hz);
    C.lerpVectors(lip, C, k);
    pole.set(s * (0.25 + k * 0.5), -1, -0.15 * (1 - k));
    const fq = (l.fq ??= new THREE.Quaternion().setFromAxisAngle(AX, -1.5));
    let roll = l.roll ?? 0;
    for (let i = 0; i < 4; i++) {
      // the hand's own direction moves the grip, so settle in a few rounds
      off
        .set(-s * 0.036, 0, 0.012)
        .applyAxisAngle(AY, roll)
        .applyQuaternion(fq);
      T.copy(C).sub(off).sub(l.arm.position);
      this.reach(l, s, T, pole, 0.285);
      fq.copy(l.arm.quaternion).multiply(Qt.setFromAxisAngle(AX, l.fore.rotation.x));
      Qt.copy(fq).invert();
      off.copy(it.axis).applyQuaternion(Qi).applyQuaternion(Qt);
      roll = Math.atan2(off.x, off.z);
      if (Math.abs(roll) > Math.PI / 2) roll -= Math.sign(roll) * Math.PI;
    }
    l.roll = l.hand.rotation.y = roll;
    it.group.quaternion.copy(Qt).multiply(Qi);
    it.group.position.set(-s * 0.036, 0, 0.012).applyAxisAngle(AY, roll);
    it.group.position.y = -0.285;
  }
  /** Raise the phone (phone.js) as it.hold goes from 0 to 1, and type on it with the other hand if that one is free. */
  dial(l, s, it) {
    const o = l === this.L ? this.R : this.L,
      free = !o.item,
      blend = (q, a, x) => {
        q.arm.quaternion.slerpQuaternions(a, Qi.copy(q.arm.quaternion), it.hold);
        q.fore.rotation.x = mix(x, q.fore.rotation.x, it.hold);
      };
    it.group.visible = it.hold > 0.2;
    let x = l.fore.rotation.x;
    A.copy(l.arm.quaternion);
    this.wield(l, s, it, 0);
    blend(l, A, x);
    if (!free) return;
    const [hx, hy, hz] = it.home,
      t = this.clock * 9;
    x = o.fore.rotation.x;
    A.copy(o.arm.quaternion);
    T.set(
      s * hx + Math.sin(t * 0.31) * 0.014,
      hy + 0.045 + Math.sin(t * 0.47) * 0.02,
      hz - 0.01 - Math.max(0, Math.sin(t)) * 0.014,
    );
    this.reach(o, -s, T.sub(o.arm.position), pole.set(-s * 0.6, -1, -0.2), 0.35);
    blend(o, A, x);
  }
  /** Lay a hand on a point given in world space. Call after animate(). */
  touch(side, point) {
    const s = side === 'L' ? 1 : -1;
    for (const j of [this.root, this.body, this.hips, this.chest]) j.updateWorldMatrix(j === this.root, false);
    this.chest.worldToLocal(T.copy(point)).sub(this[side].arm.position);
    this.reach(this[side], s, T, pole.set(s * 0.7, -1, -0.5), 0.285);
  }
  /** Type on a laptop (see laptop.js): both hands over the keys, unless one is holding something. */
  type(laptop) {
    this.chest.rotation.x += 0.12;
    this.head.rotation.x = 0.26;
    this.head.rotation.y *= 0.3;
    laptop.updateWorldMatrix(true, false);
    this.root.updateWorldMatrix(true, false);
    for (const j of [this.body, this.hips, this.chest]) j.updateWorldMatrix(false, false);
    for (const [l, s] of [
      [this.L, 1],
      [this.R, -1],
    ]) {
      if (l.item) continue;
      const t = this.clock * 7 + s * 1.3,
        burst = Math.max(0, Math.sin(this.clock * 0.9 + s * 0.4) + 0.55);
      T.set(s * 0.062 + Math.sin(t * 0.37) * 0.018 * burst, 0.062 + Math.abs(Math.sin(t)) * 0.011 * burst, -0.045).applyMatrix4(
        laptop.matrixWorld,
      );
      this.chest.worldToLocal(T).sub(l.arm.position);
      this.reach(l, s, T, pole.set(s * 0.5, -1, -0.35), 0.285);
    }
  }
  /**
   * Close both hands round a steering wheel: `rim` is its group (x across, y up the rim), `turn` how far it is rotated.
   * The hands go along with the wheel for a while and then let it slide through.
   */
  hold(rim, turn = 0, R = 0.18) {
    rim.updateWorldMatrix(true, false);
    this.root.updateWorldMatrix(true, false);
    this.body.updateWorldMatrix(false, false);
    this.hips.updateWorldMatrix(false, false);
    this.chest.updateWorldMatrix(false, false);
    for (const [l, s] of [
      [this.L, 1],
      [this.R, -1],
    ]) {
      const q = (s > 0 ? 0.3 : Math.PI - 0.3) + Math.max(-0.7, Math.min(0.7, turn)) - turn;
      // The middle of the rim there, and a second point further up it: the direction the fist has to close round
      C.set(Math.cos(q) * R, Math.sin(q) * R, 0);
      lip.set(C.x - Math.sin(q) * s * 0.1, C.y + Math.cos(q) * s * 0.1, 0);
      this.chest.worldToLocal(C.applyMatrix4(rim.matrixWorld));
      this.chest.worldToLocal(lip.applyMatrix4(rim.matrixWorld)).sub(C).normalize();
      const fq = (l.fq ??= new THREE.Quaternion().setFromAxisAngle(AX, -1.5));
      let roll = l.roll ?? 0;
      for (let i = 0; i < 5; i++) {
        off
          .set(-s * BAR.x, 0, 0)
          .applyAxisAngle(AY, roll)
          .applyQuaternion(fq);
        T.copy(C).sub(off).sub(l.arm.position);
        this.reach(l, s, T, pole.set(s * 0.6, -1, -0.15), BAR.y); // elbow falls down and out
        fq.copy(l.arm.quaternion).multiply(Qt.setFromAxisAngle(AX, l.fore.rotation.x));
        off.copy(lip).applyQuaternion(Qt.copy(fq).invert());
        roll = Math.atan2(off.x, off.z);
      }
      l.roll = l.hand.rotation.y = roll;
    }
  }
}
