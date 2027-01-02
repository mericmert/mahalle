import { PLACES, STATION } from '../data/places.js';
import { SEATS, CHAIRS, FRIENDS } from '../world/cafeMap.js';
import { Humanoid } from '../actors/humanoid.js';
import { Staff } from '../actors/staff.js';
import { Cafe } from '../actors/guests.js';
import { Friends } from '../actors/friends.js';
import { Ceyda } from '../actors/ceyda.js';
import { Crew } from '../actors/crew.js';
import { Warmth } from '../actors/warmth.js';
import { Service } from '../world/service.js';
import { Heaters } from '../world/heaters.js';
import { GUARDS, GUESTS, introduce } from '../data/people.js';
import { dampAngle } from '../core/mathx.js';

/** The people with a fixed place. All invented, except the player's people: friends.js and ceyda.js. */
export class Cast {
  /** city and homes come from buildStage(). */
  constructor({ scene, world, city, homes, voice, ui }) {
    const stand = (place, fwd, look, y = 0) => {
      const h = new Humanoid(look);
      h.root.position.set(place.x + Math.sin(place.yaw) * fwd, y, place.z + Math.cos(place.yaw) * fwd);
      h.root.rotation.y = place.yaw;
      scene.add(h.root);
      world.addCircle(h.root.position.x, h.root.position.z, 0.3, 1.7);
      return h;
    };
    const black = 0x17181a;
    this.barista = stand(
      PLACES.cafe,
      -2.1,
      { face: 5, woman: true, top: black, apron: 0x5a3a2a, bottom: 0x23262b, accent: black, shoes: 0x1b1b1d },
      0.085,
    );
    this.simitci = stand(PLACES.cart, -1, { top: 0xf3eee0, face: 2, apron: 0xc23b2c, bottom: 0x4b4a47, accent: 0xf3eee0 });
    const plum = 0x8f5f6b;
    this.teyze = stand(PLACES.teyze, 0, {
      scarf: 0x6a8fa0,
      top: plum,
      bottom: 0x54434d,
      skirt: true,
      accent: plum,
      shoes: 0x2b2b2d,
      scale: 0.92,
    });

    /** Three guests who always sit at the café: { x, z, h, woman }. */
    this.regulars = SEATS.map((q, i) => {
      const h = new Humanoid({ top: [0x48698c, 0xb5523b, 0xd8cfbd][i], bottom: 0x2c3442, face: [4, 0, 3][i], shoes: 0x2b2b2d });
      h.root.position.set(q.x, q.y, q.z);
      h.root.rotation.y = q.yaw;
      scene.add(h.root);
      return { x: q.x, z: q.z, yaw: q.yaw, h, woman: i === 0 };
    });

    const pump = { top: 0xc9202a, accent: 0xf6c400, bottom: 0x2a2d33, shoes: 0x1c1c1e, denim: false };
    this.staff = STATION.posts.map(([u, w], i) => {
      const at = { ...city.station.at(u, w), yaw: STATION.yaw };
      return new Staff(at, { ...pump, face: [1, 3][i], scale: [1, 1.03][i] }, scene, world);
    });

    const uniform = { top: 0x1d2a44, accent: 0xd9dde2, bottom: 0x191c22, shoes: 0x121214, denim: false, guard: true };
    this.guards = homes.posts.map((at, i) => ({
      who: GUARDS[i % GUARDS.length],
      staff: new Staff(at, { ...uniform, face: [0, 3, 2, 1][i], scale: [1.02, 0.99, 1.04, 1][i] }, scene, world),
    }));

    this.ceyda = new Ceyda(scene, world); // before the guests, who plan their ways round her

    /** Guests who come, queue, order and sit down. */
    this.cafe = new Cafe(
      world,
      scene,
      CHAIRS,
      [...SEATS, ...Object.values(FRIENDS)].map((q) => ({ x: q.x, z: q.z })),
    );
    introduce(this.regulars, GUESTS, this.cafe.known);
    /** Cups and ashtrays, and the three who clear them away. A few tables are still dirty when the game begins. */
    this.service = new Service(scene);
    this.cafe.chairs
      .filter((c) => !c.by && !c.work)
      .forEach((c, i) => i % 6 === 1 && this.service.put(c, ['mug', 'ice', 'tea'][i % 3]));
    this.crew = new Crew(scene, world, this.cafe, this.service);
    /** The heaters over the terrace: guests are cold, and Ebru sees to it. */
    this.warmth = this.crew.warmth = new Warmth(this.cafe, new Heaters(scene));
    this.ceyda.join(this.cafe, this.crew, this.regulars);
    this.friends = new Friends(scene, world);
    Object.assign(this.cafe, { barista: this.barista, voice, ui, service: this.service });
  }
  /** People who walk a few steps: the player must not pass through them. */
  get walkers() {
    return [...this.staff, ...this.guards.map((g) => g.staff)];
  }
  /** Everyone the player bumps into: each has push(pos, r). */
  get solid() {
    return [...this.walkers, this.crew, this.ceyda];
  }
  /** Bodies that Actors simplifies with distance. */
  get bodies() {
    return [
      this.barista,
      this.simitci,
      this.teyze,
      this.ceyda.h,
      ...[...this.regulars, ...this.friends.list].map((q) => q.h),
      ...[...this.walkers, ...this.crew.list].map((q) => q.h),
    ];
  }
  update(dt, player, polo) {
    for (const q of this.walkers) q.update(dt, player.pos, polo);
    for (const h of [this.barista, this.simitci, this.teyze]) h.animate(dt, 0);
    const t = PLACES.teyze,
      dx = player.pos.x - t.x,
      dz = player.pos.z - t.z,
      to = Math.hypot(dx, dz) < 8 ? Math.atan2(dx, dz) : t.yaw; // she turns to you when you come near
    this.teyze.root.rotation.y = dampAngle(this.teyze.root.rotation.y, to, 4, dt);
    if (Math.hypot(player.pos.x - PLACES.cafe.x, player.pos.z - PLACES.cafe.z) < 45)
      for (const q of this.regulars) q.h.animate(dt, 0, 'sit');
    this.friends.update(dt, player.pos, this.cafe);
    this.ceyda.update(dt, player.pos);
    this.warmth.update(dt, player.pos);
    this.crew.update(dt, player.pos);
  }
}
