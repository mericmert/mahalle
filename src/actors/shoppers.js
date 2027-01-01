import { Humanoid } from './humanoid.js';
import { rng, damp, dampAngle } from '../core/mathx.js';
import { VISITORS, introduce } from '../data/people.js';
import { ORIGIN as O, STOREY, NODES, UNITS, CHAIRS, KIOSK, LANE, BELT, unitAt, ground, floorOf } from '../world/mallPlan.js';

const TOP = [0xb5523b, 0x48698c, 0xd8cfbd, 0x5f7a55, 0x7a4b63, 0x2f3338, 0xcf9a3d, 0x8fa7b3],
  BOT = [0x2c3442, 0x4b4a47, 0x5b6c86, 0x26272b, 0x8b7a63],
  WALK = 10,
  SEATED = 2;
/** Where the person behind a counter stands and where the customer does: local metres of the unit, z to the back. */
export function tillOf(u) {
  if (u.kind === 'cafe') return { staff: [0, -u.d + 1.4], you: [0, -u.d + 3.05] };
  if (u.kind === 'market') {
    if (u.w > 12) return { staff: [u.door / 2 + 0.6, -2.9], you: [u.door / 2 - 0.65, -2.1] }; // from the way in
    return { staff: [0, -u.d + 1.05], you: [0, -u.d + 2.65] };
  }
  return { staff: [0, -1.35], you: [0, 0.75] };
}

/** The people inside the mall: visitors on the net of NODES, a few at the tables, and whoever serves at a counter. */
export class Shoppers {
  constructor(scene) {
    this.scene = scene;
    this.walkers = [];
    this.seated = [];
    this.staff = [];
    this.r = rng(515);
  }
  #body(o) {
    const h = new Humanoid(o);
    h.root.visible = false;
    this.scene.add(h.root); // not in the mall's group: actors are culled by their own position
    return h;
  }
  /** Makes one person per step, so that it can be spread over many frames. */
  *build(actors) {
    const { r } = this,
      pick = (a) => a[Math.floor(r() * a.length)],
      someone = (woman) =>
        this.#body({
          woman,
          tee: r() < 0.3,
          denim: r() < 0.7,
          top: pick(TOP),
          bottom: pick(BOT),
          accent: pick(TOP),
          shoes: pick([0xeeeae2, 0x2b2b2d, 0x7a5638]),
          pack: r() < 0.15,
          scale: 0.92 + r() * 0.12,
        });
    const from = NODES.map((n, i) => i).filter((i) => NODES[i].shop);
    for (let i = 0; i < WALK; i++) {
      const woman = i % 2 === 0,
        h = someone(woman),
        at = from[Math.floor(((i + 0.5) / WALK) * from.length)],
        n = NODES[at];
      this.walkers.push({
        h,
        woman,
        at,
        to: pick(n.to),
        x: O.x + n.x,
        z: O.z + n.z,
        y: O.y + n.f * STOREY,
        yaw: 0,
        v: 0.95 + r() * 0.4,
        cur: 0,
        hold: 0,
        wait: 0,
      });
      actors.add(h.root);
      yield;
    }
    for (let i = 0; i < SEATED; i++) {
      const c = CHAIRS[[4, 91][i] % CHAIRS.length],
        h = someone(i % 2 === 1);
      c.taken = true;
      this.seated.push({
        h,
        woman: i % 2 === 1,
        x: O.x + c.x,
        z: O.z + c.z,
        y: O.y + c.f * STOREY,
        yaw: c.yaw,
        home: c.yaw,
        hold: 0,
      });
      actors.add(h.root);
      yield;
    }
    introduce([...this.walkers, ...this.seated], VISITORS);
    let i = 0;
    for (const u of [...UNITS.filter((q) => q.menu), ...KIOSK.filter((q) => q.menu)]) {
      const q = u.at.length === 2 ? unitAt(u, ...tillOf(u).staff) : { x: u.x, z: u.kind === 'train' ? u.z - 1.2 : u.z },
        woman = i % 2 === 0,
        h = this.#body({ woman, tee: true, top: [0x24282b, 0xf1eee7][i % 2], bottom: 0x26272b, apron: u.bg, shoes: 0x2b2b2d });
      this.staff.push({
        h,
        woman,
        unit: u,
        voice: i % 6,
        x: O.x + q.x,
        z: O.z + q.z,
        y: O.y + u.f * STOREY,
        yaw: u.yaw ?? 0,
        home: u.yaw ?? 0,
        talk: 0,
      });
      actors.add(h.root);
      i++;
      yield;
    }
  }
  get all() {
    return [...this.walkers, ...this.seated, ...this.staff];
  }
  show(on) {
    if (!on) for (const q of this.all) q.h.root.visible = false;
  }
  #next(q) {
    const list = NODES[q.to].to,
      was = q.at;
    q.at = q.to;
    const fresh = list.filter((n) => n !== was);
    q.to = (fresh.length ? fresh : list)[Math.floor(this.r() * (fresh.length || list.length))];
    if (NODES[q.at].shop && this.r() < 0.4) q.wait = 3 + this.r() * 7;
  }
  #walk(q, dt, p) {
    const a = NODES[q.at],
      b = NODES[q.to],
      belt = a.f !== b.f,
      tx = O.x + b.x,
      tz = O.z + b.z,
      dx = tx - q.x,
      dz = tz - q.z,
      d = Math.hypot(dx, dz),
      px = p.x - q.x,
      pz = p.z - q.z,
      near = Math.abs(p.y - q.y) < 1.2 ? Math.hypot(px, pz) : 99;
    let want = q.v,
      face = Math.atan2(dx, dz);
    if (q.hold > 0 && !belt) {
      q.hold -= dt;
      want = 0;
      face = Math.atan2(px, pz);
    } else if (q.wait > 0) {
      q.wait -= dt;
      want = 0;
      face = a.z > 0 ? 0 : Math.PI; // looks into the shop window
    } else if (near < 1.2 && px * dx + pz * dz > 0) want = 0;
    const lx = q.x - O.x,
      on = belt && lx > LANE.x0 && lx < LANE.x1;
    if (on) want = 0;
    q.cur = damp(q.cur, want, 6, dt);
    const go = Math.min(d, (q.cur + (on ? BELT : 0)) * dt);
    if (d > 1e-4) {
      q.x += (dx / d) * go;
      q.z += (dz / d) * go;
    }
    q.yaw = dampAngle(q.yaw, face, 7, dt);
    q.y = damp(q.y, O.y + ground(q.x - O.x, q.z - O.z, q.y - O.y), 22, dt);
    if (d < 0.25) this.#next(q);
  }
  /** p: the player. */
  update(dt, p) {
    const f = floorOf(p.y - O.y);
    for (const q of this.walkers) this.#walk(q, dt, p);
    for (const q of this.seated) if (q.hold > 0) q.hold -= dt;
    for (const q of this.all) {
      const d = Math.hypot(q.x - p.x, q.z - p.z),
        fq = floorOf(q.y - O.y),
        seen = d < 46 && (Math.abs(fq - f) < 2 || d < 22);
      q.h.root.visible = seen;
      if (!seen) continue;
      const sits = this.seated.includes(q);
      q.h.root.position.set(q.x, q.y + (sits ? 0.03 : 0.02), q.z);
      if (q.unit) q.yaw = dampAngle(q.yaw, q.talk > 0 ? Math.atan2(p.x - q.x, p.z - q.z) : q.home, 5, dt);
      if (q.talk > 0) q.talk -= dt;
      q.h.root.rotation.y = q.yaw;
      if (d < 20 || q.cur !== undefined) q.h.animate(dt, q.cur ?? 0, sits ? 'sit' : 'walk');
    }
  }
  /** Someone within reach to talk to. */
  closest(p, reach) {
    let best = null,
      n = reach;
    for (const q of [...this.walkers, ...this.seated]) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < n && Math.abs(q.y - p.y) < 1 && NODES[q.at]?.f === NODES[q.to]?.f) {
        n = d;
        best = q;
      }
    }
    return best;
  }
  /** Keeps the player from walking through people. */
  push(pos, r) {
    for (const q of this.walkers) {
      const dx = pos.x - q.x,
        dz = pos.z - q.z,
        d = Math.hypot(dx, dz),
        m = r + 0.28;
      if (d < m && d > 1e-4 && Math.abs(q.y - pos.y) < 1.2) {
        pos.x += (dx / d) * (m - d);
        pos.z += (dz / d) * (m - d);
      }
    }
  }
  dodge() {}
}
