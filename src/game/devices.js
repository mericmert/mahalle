import { DEVICES } from '../data/operations.js';
import { buildCamera, buildDepot, CAMERA_RANGE, CAMERA_HALF } from '../world/gadgets.js';
import { freeGround } from '../world/place.js';
import { wrapAngle, clamp, damp } from '../core/mathx.js';
import { dayKey } from './days.js';
import { tap, tapped, cameraOurs, openDepot } from './operation.js';

const CAR_RANGE = 15,
  HALT = 14, // seconds a hacked car stands still
  SHOW = 45; // metres around your cameras in which robots are always on the map

/** Hackable things that are not robots: ZİFİR's cameras, its data depots, and cars on the road. */
export class Devices {
  constructor(d) {
    this.d = d;
    this.time = 0;
    this.list = DEVICES.map((def) => {
      const cam = def.type === 'camera',
        m = cam ? buildCamera() : buildDepot(),
        at = freeGround(d.world, d.net, def.x, def.z, cam ? 0.5 : 1.1),
        q = { ...def, ...at, m, k: 0, meter: 0, rest: 0, look: def.yaw };
      m.root.position.set(q.x, 0.02, q.z);
      m.root.rotation.y = cam ? 0 : q.yaw;
      d.scene.add(m.root);
      if (cam) d.world.addCircle(q.x, q.z, 0.14, 4);
      else d.world.addBox(q.x, q.z, 1.6, 0.9, q.yaw, 2.1);
      return q;
    });
    this.cars = [];
  }
  ours(q) {
    const day = dayKey();
    return q.type === 'camera' ? cameraOurs(this.d.s, q, day) : tapped(this.d.s, q.id, day);
  }
  spots() {
    return this.list.map((q) => ({
      x: q.x + (q.type === 'depot' ? Math.sin(q.yaw) * 0.9 : 0),
      z: q.z + (q.type === 'depot' ? Math.cos(q.yaw) * 0.9 : 0),
      r: 2,
      text: () => (q.type === 'camera' ? 'Kamerayı hackle' : 'Veri deposunu aç'),
      on: () => !this.ours(q),
      act: () => this.hack(q),
    }));
  }
  hack(q) {
    const { d } = this,
      cam = q.type === 'camera';
    d.tune(
      cam ? 'Kamera' : 'Veri deposu',
      2,
      0,
      (won, left) => {
        if (!won) return d.failed(left);
        d.takeover.pulse(q.x, q.z, cam ? SHOW : 8);
        if (cam) {
          tap(d.s, q.id, dayKey());
          d.ui.toast('Kamera bugün senin. Çevredeki robotlar haritada.', true);
        } else d.ui.toast(`+${openDepot(d.s, q.id, dayKey())} veri. Depo yarın yeniden dolar.`, true);
        d.give({ xp: 12 });
        d.save();
      },
      cam ? 'echo' : 'ring',
    );
  }
  /** Is this robot in view of a camera that works for you? */
  watches(r) {
    return this.list.some((q) => q.type === 'camera' && Math.hypot(q.x - r.x, q.z - r.z) < SHOW && this.ours(q));
  }
  blips() {
    const p = this.d.p.pos;
    return this.list
      .filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 70)
      .filter((q) => !this.ours(q))
      .map((q) => ({ x: q.x, z: q.z, color: q.type === 'depot' ? '#f2a541' : '#8f1c12' }));
  }

  // ---- Cars ----------------------------------------------------------------
  /** The moving car in the middle of the view, if it is close enough to hack. */
  aimCar() {
    const { p, cam, traffic, robots } = this.d;
    let best = null;
    for (const c of traffic.cars) {
      if (c.dead || c.halt > 0) continue;
      const dx = c.x - p.pos.x,
        dz = c.z - p.pos.z,
        far = Math.hypot(dx, dz),
        off = Math.abs(wrapAngle(Math.atan2(dx, dz) - cam.yaw));
      if (far > CAR_RANGE || off > 0.35 || (best && off > best.off) || !robots.sees(p.pos.x, p.pos.z, c.x, c.z, 1.6)) continue;
      best = { c, off };
    }
    return best?.c ?? null;
  }
  hackCar(c) {
    const { d } = this;
    d.tune(
      'Araç',
      1,
      0,
      (won, left) => {
        if (!won) return d.failed(left);
        c.halt = HALT;
        this.cars.push({ c, t: 0 });
        d.takeover.pulse(c.x, c.z, 28, 0xffb02e);
        const n = d.robots.noise(c.x, c.z, 32);
        d.ui.toast(n ? `Alarm çalıyor: ${n} robot arabaya gidiyor` : 'Araba durdu, alarmı çalıyor');
        d.give({ xp: 4 });
      },
      'ring',
    );
  }

  update(dt, playing) {
    this.time += dt;
    const { d } = this,
      p = d.p.pos,
      seen = !d.hidden && !d.safe && Math.abs(p.y) < 2;
    for (const q of this.list) {
      const ours = this.ours(q);
      if (q.type === 'depot') {
        q.k = damp(q.k, ours ? 1 : 0, 3, dt);
        q.m.set(ours, q.k);
        continue;
      }
      q.look = q.yaw + Math.sin(this.time * 0.45 + q.x) * 0.95;
      q.rest = Math.max(0, q.rest - dt);
      const dx = p.x - q.x,
        dz = p.z - q.z,
        far = Math.hypot(dx, dz),
        sees =
          playing &&
          !ours &&
          seen &&
          !q.rest &&
          far < CAMERA_RANGE * (d.p.sneak ? 0.6 : 1) &&
          Math.abs(wrapAngle(Math.atan2(dx, dz) - q.look)) < CAMERA_HALF &&
          d.robots.sees(q.x, q.z, p.x, p.z, 1.6);
      q.meter = clamp(q.meter + (sees ? 0.8 : -0.6) * dt, 0, 1);
      if (q.meter >= 1) {
        q.meter = 0;
        q.rest = 16;
        d.trace(8);
        d.audio.alarm();
        d.ui.toast(d.robots.noise(p.x, p.z, 45) ? 'Kamera seni gördü, robotlar geliyor' : 'Kamera seni gördü');
      }
      q.m.head.rotation.y = q.look;
      q.m.fan.visible = far < 90 && !q.rest;
      q.m.set(ours, q.meter);
    }
    for (const a of this.cars) {
      const was = a.t;
      a.t += dt;
      const far = Math.hypot(a.c.x - p.x, a.c.z - p.z);
      if (Math.floor(a.t / 0.7) !== Math.floor(was / 0.7) && far < 60)
        d.audio.tone(760, 620, 0.3, 0.09 / (1 + far / 12), 'square');
    }
    this.cars = this.cars.filter((a) => a.t < HALT);
  }
}
