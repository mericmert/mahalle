import { CylinderGeometry, DoubleSide, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three';
import { Humanoid } from './humanoid.js';
import { heroHead } from './heroHead.js';
import { wavyLengths } from './hair.js';
import { HOST, FLOOR } from '../world/cafeMap.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/mathx.js';

/**
 * CEYDA, who runs Kaffee Schütz in the game. Modelled in code after a photo the player gave; the photo is not in the project.
 * That she owns the café is part of the story, and the shoes are invented. Her lines: PEOPLE.ceyda in src/data/dialogue.js.
 */
const HAIR = '#2a1b17',
  TIPS = '#4a2f27';
function model() {
  const skin = '#e0ae92',
    head = heroHead({
      skin,
      hair: HAIR,
      tips: TIPS,
      waves: true,
      comb: { seed: 47, part: 0.05, calm: 0.9 },
      beard: 0,
      brow: 0.72,
      lash: 5,
      lips: ['#b8403f', '#d0655f'],
      iris: ['#24130d', '#4a2b1b', '#1d0f0a'],
      smile: 1,
      soft: 1,
      shape: [0.875, 0.975, 0.95],
    }),
    h = new Humanoid({ head, skin, top: 0xf6f5f2, bottom: 0x8fb0d4, shoes: 0xf1efe9, fitted: true, neck: 0.1, scale: 0.95 }),
    add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0]) => {
      const m = new Mesh(geo, mat);
      m.position.set(...p);
      m.rotation.set(...r);
      m.castShadow = m.receiveShadow = true;
      h.chest.add(m);
    };
  // Straight from the parting, loose waves in the last third, in front of both shoulders
  add(
    wavyLengths(HAIR, TIPS, {
      seed: 29,
      calm: 0.42,
      front: [
        [[-0.082, 0.7, -0.022], [-0.118, 0.5, 0.06], [-0.108, 0.3, 0.142], [-0.1, 0.05, 0.15], 46, [0.07, 0.044], 0.006],
        [[0.082, 0.7, -0.022], [0.12, 0.5, 0.06], [0.112, 0.3, 0.142], [0.108, 0.07, 0.15], 42, [0.068, 0.044], 0.006],
      ],
    }),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
  );
  // Stand-up collar, open at the front, and two fine gold chains
  const gold = new MeshStandardMaterial({ color: 0xd9b25a, roughness: 0.3, metalness: 0.85 });
  add(
    new CylinderGeometry(0.083, 0.104, 0.085, 40, 1, true, 0.7, Math.PI * 2 - 1.4),
    new MeshStandardMaterial({ color: 0xf6f5f2, roughness: 0.85, side: DoubleSide }),
    [0, 0.528, -0.006],
    [0.16, 0, 0],
  );
  for (const [r, y, z, tilt] of [
    [0.089, 0.508, 0.013, 0.47],
    [0.098, 0.5, 0.018, 0.53],
  ]) {
    add(new TorusGeometry(r, 0.0011, 6, 48), gold, [0, y, z], [Math.PI / 2 + tilt, 0, 0]);
    add(new SphereGeometry(0.0055, 12, 8), gold, [0, y - Math.sin(tilt) * r, z + Math.cos(tilt) * r]);
  }
  return h;
}

export class Ceyda {
  constructor(scene, world) {
    Object.assign(this, { x: HOST.x, z: HOST.z, yaw: HOST.yaw, look: 0, hold: 0 });
    this.h = model();
    this.h.root.position.set(this.x, FLOOR, this.z);
    this.h.root.rotation.y = this.yaw;
    scene.add(this.h.root);
    world.addCircle(this.x, this.z, 0.3, 1.7);
  }
  /** Turns to you when you come near, and back to the room when you go. */
  update(dt, player) {
    const dx = player.x - this.x,
      dz = player.z - this.z,
      d = Math.hypot(dx, dz);
    if (d > 45) return;
    const { h } = this,
      near = d < 3.6,
      to = near ? Math.atan2(dx, dz) : HOST.yaw;
    this.yaw = dampAngle(this.yaw, to, near ? 4 : 1.6, dt);
    h.root.rotation.y = this.yaw;
    h.animate(dt, 0);
    this.look = damp(this.look, near ? clamp(wrapAngle(to - this.yaw), -0.8, 0.8) : 0, 5, dt);
    h.head.rotation.y = h.head.rotation.y * (near ? 0.3 : 1) + this.look;
  }
}
