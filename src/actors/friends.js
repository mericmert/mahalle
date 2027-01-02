import { Box3, Vector3, MeshStandardMaterial, Mesh } from 'three';
import { Humanoid } from './humanoid.js';
import { Dog } from './dogs.js';
import { build } from './treats.js';
import { heroHead } from './heroHead.js';
import { wavyLengths } from './hair.js';
import { FRIENDS, deskAt } from '../world/cafeMap.js';
import { clamp, damp, wrapAngle } from '../core/mathx.js';

/**
 * ALEYNA, KODA, MERİÇ AND MEHMET. Modelled in code after photos the player gave; the photos are not in the project.
 * They always sit in Kaffee Schütz: Aleyna alone with Koda, Meriç opposite Mehmet at the next table. What they say is invented (src/data/dialogue.js).
 */
const HAIR = '#2b1c17',
  TIPS = '#6d4b39';
const aleyna = () => {
  const skin = '#e2b39a',
    head = heroHead({
      skin,
      hair: HAIR,
      tips: TIPS,
      waves: true,
      beard: 0,
      brow: 0.64,
      lash: 5,
      lips: ['#b04e4a', '#cc7872'],
      iris: ['#24130d', '#4a2b1b', '#1d0f0a'],
      smile: 1,
      soft: 1,
      shape: [0.905, 0.96, 0.95],
    });
  // blouse, jeans and hair as in the photo; the shoes are invented
  const h = new Humanoid({
    head,
    skin,
    top: 0xf1ece2,
    bottom: 0x7d9cc4,
    shoes: 0xf3f1ec,
    loose: true,
    eyelet: true,
    neck: 0.078,
    scale: 0.94,
  });
  const long = new Mesh(wavyLengths(HAIR, TIPS), new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  long.castShadow = long.receiveShadow = true;
  h.chest.add(long);
  return h;
};
const meric = () => {
  const skin = '#dba286',
    head = heroHead({
      skin,
      hair: '#2a201c',
      beard: 0.62,
      brow: 1,
      lips: ['#b46c62', '#c98a7d'],
      iris: ['#231d1a', '#4f463d', '#211a17'],
      smile: 1,
      moles: [
        [-0.047, 0.094],
        [0.056, 0.097],
      ],
      volume: 0.7,
      swept: true,
      shape: [1.03, 0.985, 1.01],
    });
  const h = new Humanoid({ head, skin, top: 0x15161a, bottom: 0x2b3038, shoes: 0xe9e6df, neck: 0.075, scale: 1.02 }); // trousers and shoes are invented
  return h;
};

const mehmet = () => {
  const skin = '#c98e72',
    head = heroHead({
      skin,
      hair: '#77726e',
      grey: true,
      crop: 0.24,
      shaved: true,
      recede: 1,
      lined: 1,
      beard: 0.16,
      brow: 0.9,
      lips: ['#a5655a', '#b67a6d'],
      iris: ['#1c120e', '#38241a', '#160e0b'],
      smile: 0.9,
      soft: -0.3, // broad jaw, larger nose, narrower eyes
      shape: [1.05, 1, 1.04],
    });
  return new Humanoid({
    head,
    skin,
    top: 0x2b2e45,
    bottom: 0xa3a5a8,
    shoes: 0xe4e2dc,
    polo: true,
    denim: false,
    neck: 0.074,
    scale: 1,
  }); // the shoes are invented
};

const a = new Vector3();
export class Friends {
  constructor(scene, world) {
    const seat = (q, h, o) => {
      h.root.position.set(q.x, q.y, q.z);
      h.root.rotation.y = q.yaw;
      scene.add(h.root);
      return { x: q.x, z: q.z, yaw: q.yaw, h, hold: 0, look: 0, ...o };
    };
    this.aleyna = seat(FRIENDS.aleyna, aleyna(), { id: 'aleyna', voice: 'aleyna', name: 'Aleyna', with: 'Aleyna’yla' });
    this.meric = seat(FRIENDS.meric, meric(), { id: 'meric', voice: 'meric', name: 'Meriç', with: 'Meriç’le' });
    this.mehmet = seat(FRIENDS.mehmet, mehmet(), { id: 'mehmet', voice: 'mehmet', name: 'Mehmet', with: 'Babanla' });
    this.list = [this.aleyna, this.meric, this.mehmet];
    this.koda = new Dog({ name: 'Koda', coat: 'poodle' }, this.aleyna, { world, lap: true });
    // Meriç holds a cup, Aleyna's stands on the table because Koda needs both hands
    for (const [m, cup, next] of [
      [this.meric, build('paper'), 6],
      [this.mehmet, build('tea'), 11],
    ]) {
      Object.assign(m, { item: cup, side: 'R', left: 6, next, drink: null });
      m.h.take('R', cup);
    }
    const glass = build('milk'),
      at = deskAt(FRIENDS.aleyna, 0.68, -0.17);
    glass.group.position.set(at.x, at.y - new Box3().setFromObject(glass.group).min.y, at.z);
    scene.add(glass.group);
    this.chat = 4;
  }
  /** cafe: for the sips, which work like those of any other guest. */
  update(dt, player, cafe) {
    const d = Math.hypot(player.x - this.meric.x, player.z - this.meric.z);
    if (d > 45) return;
    // Now and then Meriç or Mehmet tells the other something
    if ((this.chat -= dt) < 0) {
      this.chat = 7 + Math.random() * 9;
      const two = [this.meric, this.mehmet],
        q = two[Math.random() < 0.5 ? 0 : 1];
      if (!(two.some((k) => k.h.talk > 0) || q.drink)) q.h.talk = 2.2;
    }
    for (const q of this.list) {
      const { h } = q;
      h.animate(dt, 0, 'sit');
      // They look at you when you come near
      const to = wrapAngle(Math.atan2(player.x - q.x, player.z - q.z) - q.yaw),
        near = Math.hypot(player.x - q.x, player.z - q.z) < 3.4 && Math.abs(to) < 2;
      q.look = damp(q.look, near ? clamp(to, -0.95, 0.95) : 0, 4, dt);
      h.head.rotation.y += q.look * (1 - (q.item?.k ?? 0));
    }
    for (const m of [this.meric, this.mehmet]) {
      if (m.left <= 1 && !m.drink && d > 14) {
        m.left = 6;
        m.next = 8;
        m.item.set((m.item.level = 1));
      }
      cafe.sip(m, dt);
    }
    // Her hands: one round Koda's chest, one on the back
    const k = this.koda;
    k.root.updateWorldMatrix(true, false);
    this.aleyna.h.touch('R', k.body.localToWorld(a.set(-0.15, 0.0, 0.33)));
    this.aleyna.h.touch('L', k.body.localToWorld(a.set(0.16, 0.06, 0.06)));
  }
}
