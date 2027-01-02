/**
 * Last line of defence. Remembers where the player last stood safely and puts them back there when
 * something went wrong: a position that is not a number, a fall through the ground, being stuck inside a wall.
 */
export class Rescue {
  /** home: is the player in the flat or the mall, which look after themselves? out: leave those. */
  constructor({ player, cars, world, home = () => false, out = () => {}, tell }) {
    Object.assign(this, { player, cars, world, home, out, tell });
    this.good = null;
    this.t = 0;
    this.stuck = 0;
    this.errors = [];
  }
  update(dt) {
    const { player: p, cars, world } = this,
      ok = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    for (const c of cars) {
      if (ok(c.pos) && Number.isFinite(c.yaw)) continue;
      if (p.driving === c) p.leave();
      c.put(c.home);
    }
    if (!ok(p.pos) || !Number.isFinite(p.yaw + p.v) || p.pos.y < -7 || (p.pos.y > 60 && !this.home()))
      return this.back(`position ${p.pos.x}, ${p.pos.y}, ${p.pos.z}`);
    if (p.aboard || p.mode !== 'walk' || this.home()) {
      this.stuck = 0;
      return;
    }
    const inside = p.pos.y > -0.5 && world.blocked(p.pos.x, p.pos.z, 0, p.pos.y + 0.5);
    this.stuck = inside ? this.stuck + dt : 0;
    if (this.stuck > 1.2)
      return this.back(`inside a wall at ${p.pos.x.toFixed(1)}, ${p.pos.y.toFixed(1)}, ${p.pos.z.toFixed(1)}`);
    if ((this.t += dt) > 1 && p.grounded && !inside && p.pos.y > -0.5) {
      this.t = 0;
      this.good = { x: p.pos.x, z: p.pos.z, yaw: p.yaw };
    }
  }
  /** `why` is for tests: every rescue except the player's own request points to a bug. */
  back(why = '') {
    const { player: p } = this,
      q = this.good ?? this.cars[0].home;
    this.stuck = 0;
    this.out();
    if (p.driving) p.leave();
    if (p.riding) p.riding = false;
    p.mode = 'walk';
    p.grounded = true;
    p.lean = 0;
    p.teleport(q.x, q.z, q.yaw);
    this.good = null;
    this.tell('Takıldığın yerden çıkarıldın', why);
  }
  /** Run one piece of the game. An error is reported once and play goes on; returns true if errors keep coming. */
  run(fn) {
    try {
      fn();
      return false;
    } catch (e) {
      const now = performance.now();
      if (!this.errors.some((q) => q.message === e.message)) console.error(e);
      this.errors = [...this.errors.filter((q) => now - q.at < 4000), { at: now, message: e.message }];
      return this.errors.length > 40;
    }
  }
}
