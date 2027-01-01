import * as THREE from 'three';
import { part, fuse, box, cyl } from '../core/geo.js';
import { damp } from '../core/mathx.js';
import { ZONES, EYE, SAFEHOUSE } from '../data/takeover.js';
import { isFreed, relayOpen, allFreed } from '../game/hack.js';
import { textSign } from './textures.js';
import { GLASS } from './mall.js';
import { HOSTILE, OURS, WARY } from '../actors/robots.js';

const at3 = ([x, z]) => [x, 0, z];
const glowMat = (c, o = 1) =>
  new THREE.MeshBasicMaterial({
    color: c,
    transparent: o < 1,
    opacity: o,
    depthWrite: o === 1,
    side: THREE.DoubleSide,
    fog: false,
  });

/** The visible signs of the takeover: relays, banners, the jammer ring and the eye. */
export class Takeover {
  constructor(state, world, scene) {
    this.s = state;
    this.t = 0;
    this.relays = ZONES.map((z) => {
      const g = new THREE.Group();
      g.position.set(z.relay.x, 0, z.relay.z);
      g.rotation.y = z.relay.yaw;
      const m = new THREE.Mesh(
        fuse([
          part(cyl(0.85, 1.05, 0.45, 8), 0x2a3036, { p: [0, 0.22, 0] }),
          part(cyl(0.2, 0.34, 5.6, 8), 0xd9dde0, { p: [0, 3.1, 0], bottom: 0.7 }),
          part(box(0.9, 1.2, 0.3), 0x2a3036, { p: [0, 1.35, 0.32] }),
          ...[0, 1, 2].map((i) =>
            part(box(0.07, 1.5, 0.5), 0x2a3036, {
              p: [Math.sin(i * 2.09) * 0.36, 5.3, Math.cos(i * 2.09) * 0.36],
              r: [0, i * 2.09, 0],
            }),
          ),
        ]),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }),
      );
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      const mat = glowMat(HOSTILE),
        screen = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.85), mat);
      screen.position.set(0, 1.42, 0.48);
      const rings = [1.2, 1.7, 2.3].map((r, i) => {
        const q = new THREE.Mesh(new THREE.TorusGeometry(r * 0.5, 0.035, 6, 40).rotateX(Math.PI / 2), mat);
        q.position.y = 6.3 + i * 0.45;
        g.add(q);
        return q;
      });
      const shield = new THREE.Mesh(
          new THREE.SphereGeometry(2.1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          glowMat(HOSTILE, 0.13),
        ),
        beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 90, 10, 1, true), glowMat(HOSTILE, 0.35));
      beam.position.y = 51;
      g.add(screen, shield, beam);
      scene.add(g);
      world.addCircle(z.relay.x, z.relay.z, 0.95, 6);
      return { z, g, mat, rings, shield, beam };
    });
    // The eye hangs over the mall and follows you.
    this.eye = new THREE.Group();
    this.eye.position.set(EYE.x, EYE.y, EYE.z);
    this.head = new THREE.Group();
    this.eye.add(this.head);
    this.eyeMat = glowMat(HOSTILE);
    const R = EYE.r;
    this.head.add(
      new THREE.Mesh(new THREE.TorusGeometry(R, 0.42, 10, 72), this.eyeMat),
      new THREE.Mesh(new THREE.CircleGeometry(R * 0.96, 48), glowMat(0x14080a, 0.62)),
    );
    this.iris = new THREE.Mesh(new THREE.RingGeometry(R * 0.32, R * 0.5, 48), this.eyeMat);
    this.iris.position.z = 0.3;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(R * 0.15, 32), this.eyeMat);
    pupil.position.z = 0.4;
    const ticks = new THREE.Group();
    for (let i = 0; i < 24; i++) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.22, i % 6 ? 0.9 : 2), this.eyeMat),
        a = (i / 24) * Math.PI * 2;
      q.position.set(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, 0.25);
      q.rotation.z = a + Math.PI / 2;
      ticks.add(q);
    }
    this.ticks = ticks;
    this.head.add(this.iris, pupil, ticks);
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(R * 1.35, 0.12, 6, 80).rotateX(Math.PI / 2), this.eyeMat);
    this.eye.add(this.halo);
    scene.add(this.eye);
    // Banners on the glass corner, either side of the entrance.
    this.banners = new THREE.Group();
    this.banners.position.set(...at3(GLASS.at(12, 0.35)));
    this.banners.rotation.y = GLASS.yaw;
    for (const [x, text] of [
      [-8.6, 'DÜZEN'],
      [8.4, 'SESSİZLİK'],
    ]) {
      const map = textSign(text, { bg: '#1a0c0e', fg: '#ff5a48', w: 1024, h: 256, font: 150, border: '#ff3d2e' }),
        b = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.6), new THREE.MeshBasicMaterial({ map }));
      b.rotation.z = Math.PI / 2;
      b.position.set(x, 9.4, 0);
      this.banners.add(b);
    }
    scene.add(this.banners);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(SAFEHOUSE.r - 0.12, SAFEHOUSE.r, 80).rotateX(-Math.PI / 2),
      glowMat(OURS, 0.65),
    );
    ring.position.set(SAFEHOUSE.x, 0.15, SAFEHOUSE.z);
    ring.renderOrder = 21;
    scene.add(ring);
    this.ping = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 72).rotateX(-Math.PI / 2), glowMat(OURS, 0.8));
    this.ping.position.y = 0.2;
    this.ping.visible = false;
    this.ping.renderOrder = 23;
    scene.add(this.ping);
    this.pt = 9;
    this.pr = 40;
  }
  pulse(x, z, radius, color = OURS) {
    this.ping.position.x = x;
    this.ping.position.z = z;
    this.ping.material.color.set(color);
    this.pt = 0;
    this.pr = radius;
  }
  update(dt, player) {
    this.t += dt;
    const t = this.t,
      down = this.s.coreDown;
    for (const r of this.relays) {
      const free = isFreed(this.s, r.z.id),
        open = relayOpen(this.s, r.z.id);
      r.mat.color.set(free ? OURS : open ? WARY : HOSTILE);
      r.shield.visible = !free && !open;
      r.shield.material.opacity = 0.1 + 0.05 * Math.sin(t * 3);
      r.beam.material.color.copy(r.mat.color);
      r.beam.material.opacity = free ? 0.16 : 0.34;
      r.rings.forEach((q, i) => (q.position.y = 6.3 + i * 0.45 + Math.sin(t * 2 - i) * 0.12));
    }
    const d = this.eye.position,
      yaw = Math.atan2(player.x - d.x, player.z - d.z),
      pitch = Math.atan2(d.y - (player.y ?? 0), Math.hypot(player.x - d.x, player.z - d.z));
    this.head.rotation.order = 'YXZ';
    this.head.rotation.y = yaw;
    this.head.rotation.x = Math.min(0.9, pitch) * (down ? 0 : 1);
    this.ticks.rotation.z = t * 0.12;
    this.iris.scale.setScalar(1 + Math.sin(t * 1.3) * 0.06);
    this.eye.position.y = EYE.y + Math.sin(t * 0.5) * 0.8;
    this.lid = damp(this.lid ?? (down ? 0.04 : 1), down ? 0.04 : 1, 1.6, dt);
    this.head.scale.set(1, this.lid, 1);
    this.eyeMat.color.set(down ? OURS : allFreed(this.s) ? WARY : HOSTILE);
    this.banners.visible = !down;
    if (this.pt < 1) {
      this.pt += dt * 1.4;
      this.ping.visible = this.pt < 1;
      this.ping.scale.setScalar(1 + this.pt * this.pr);
      this.ping.material.opacity = 0.9 * (1 - this.pt);
    }
  }
}
