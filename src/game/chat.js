import { Talk, fresh } from './talk.js';
import { PEOPLE, LINES, FUEL, ENJOY, CARD, codeLine, named } from '../data/dialogue.js';
import { PUMPS } from '../data/people.js';
import { STATION } from '../data/places.js';
import { TANK } from '../actors/car.js';
import { treat } from './treats.js';
import { dampAngle } from '../core/mathx.js';

const PUMP_RATE = 5,
  litres = (n) => n.toFixed(1).replace('.', ',');

/** Conversations, café orders, refuelling and the car finder. Runs on top of the director. */
export class Chat {
  constructor(d) {
    this.d = d;
    this.finding = 0;
    this.warned = 9;
  }
  /** A recorded line with its subtitle. */
  line(id) {
    const [who, voice, raw, secs] = LINES[id],
      text = named(raw, this.d.s.handle, this.d.s.hero.woman);
    this.d.ui.say(who, text, secs);
    this.d.voice.say([[voice, text]]);
  }

  /** o: voice, h (the person's Humanoid), at {x,z}, who (from data/people.js), hello, foot, tick(dt), end(), take() (act 'cup'), asked: the first line has already been said */
  open(id, o) {
    const d = this.d,
      s = d.s,
      p = PEOPLE[id],
      t = (this.talk = new Talk(id, { hour: s.hour, foot: !!o.foot, who: o.who })),
      name = s.handle || 'Sen',
      them = o.who?.name ?? p.name;
    let v,
      job = null,
      left = false;
    const leave = () => {
      if (left) return;
      left = true;
      const j = job;
      job = null;
      d.voice.stop();
      this.fill = null;
      d.activity = null;
      d.hands.app = false;
      d.closePanel();
      j?.();
      o.end?.();
    };
    const speak = (me, out, then) => {
      const lines = [...(me ? [[s.hero.woman ? 'heroine' : 'hero', me]] : []), ...out.map((l) => [o.voice, named(l, s.handle, s.hero.woman)])];
      job = then ?? null;
      d.voice
        .say(lines, (i) => {
          const mine = me && i === 0;
          v.line(mine ? name : them, lines[i][1], mine);
          const h = mine ? d.p.h : o.h;
          if (h) h.talk = 0.6 + lines[i][1].length * 0.06;
        })
        .then((whole) => {
          if (whole && !left && job === (then ?? null)) {
            job = null;
            then?.();
          }
        });
    };
    const said = (text) => {
      const late = job;
      job = null;
      late?.();
      if (left) return;
      v.shut();
      const r = t.reply(text);
      v.options(r.options);
      if (r.stamp) this.stamp(r.lines);
      if (r.act === 'app') d.hands.app = true; // out of the pocket while you say so
      const then =
        r.act === 'order'
          ? () => this.serve(r.item, speak, () => left)
          : r.act === 'app'
            ? () => left || this.app(r.code, name)
          : r.act === 'pour'
            ? () => {
                leave();
                d.pour();
              }
            : r.act === 'fuel'
              ? () => this.startFill(r.litres, speak)
              : r.act === 'glass'
                ? () => o.staff?.call(...this.route(o.staff, 1.5, 0.25))
                : r.act === 'simit'
                  ? () => this.simit()
                  : r.act === 'koda'
                    ? () => {
                        leave();
                        d.petDog(d.friends.koda);
                      }
                    : r.act === 'cup'
                      ? () => {
                          o.take();
                          leave();
                        }
                      : r.end
                        ? leave
                        : null;
      if (r.act === 'glass') o.staff?.call(...this.route(o.staff, 1.35, 1.5));
      speak(r.said ?? text, r.lines, then);
    };
    d.p.v = 0;
    d.p.sneak = false;
    d.p.driving?.halt();
    d.openPanel(() => {
      v = d.ui.talk(them, said, leave);
      this.view = v;
    }, () => v.shut() || leave());
    const face = Math.atan2(o.at.x - d.p.pos.x, o.at.z - d.p.pos.z),
      first = o.hello ? [o.hello] : t.open().lines;
    v.options(t.options);
    if (o.asked) v.line(them, named(first[0], s.handle, s.hero.woman), false);
    else speak(null, first);
    d.audio.click();
    d.activity = (dt) => {
      if (!d.p.driving && !d.desk.chair) d.p.yaw = dampAngle(d.p.yaw, face, 8, dt);
      d.cam.yaw = dampAngle(d.cam.yaw, d.p.driving ? d.p.driving.yaw + 0.5 : face + 0.32, 3, dt);
      o.tick?.(dt);
      v.tick(dt);
      this.pour(dt, speak);
    };
    this.leave = leave;
    this.said = said;
  }

  // ---- Café --------------------------------------------------------------
  /** The café's app on your phone, with the code to tell Melda. */
  app(code, name) {
    const d = this.d;
    d.hands.app = true;
    d.audio.click();
    this.view.app({
      name,
      code,
      stamps: d.s.stamps,
      orders: d.s.orders,
      onSay: () => this.said(codeLine(code)),
      onShut: () => (d.hands.app = false),
    });
  }
  /** One more coffee on the card. After nine the next one is on the house, and the card starts again. */
  stamp(lines) {
    const { s } = this.d;
    if (s.stamps >= 9) lines.splice(1, 0, CARD.free);
    s.stamps = (s.stamps + 1) % 10;
    this.d.save();
  }
  serve(m, speak, left) {
    const d = this.d,
      hand = () => {
        const s = d.s,
          first = s.treatDay !== s.day;
        s.treatDay = s.day;
        s.orders++;
        d.audio.chime();
        d.hands.take(treat(m.model, m.name, { xp: first ? 10 : 0, energy: m.energy, mood: first ? m.mood : 2, tone: m.tone }));
        d.event('pour');
      };
    if (left()) return hand();
    d.audio.hiss(3200, 1.1, 0.16);
    d.audio.tone(140, 120, 0.9, 0.05, 'triangle', 0.3);
    speak(null, d.s.orders % 2 ? [m.done] : [m.done, fresh(ENJOY)], hand);
  }
  simit() {
    const d = this.d,
      first = d.s.simitDay !== d.s.day;
    d.s.simitDay = d.s.day;
    d.audio.chime();
    d.hands.take(treat('simit', 'Simit', { xp: first ? 5 : 0, energy: 22, mood: first ? 8 : 1 }));
    d.save();
  }

  // ---- Petrol station ----------------------------------------------------
  /** The pump beside the parked car, or null. */
  pump() {
    const c = this.d.car,
      at = this.d.station;
    let best = null,
      n = 2.9;
    for (const u of STATION.islands)
      for (const w of STATION.pumps) {
        const q = at(u, w),
          k = c.dist(q.x, q.z);
        if (k < n) {
          n = k;
          best = q;
        }
      }
    return best;
  }
  nearestStaff(x, z) {
    return [...this.d.staff].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  }
  /** Way to a point beside the car (car coordinates: x left, z forward) that goes round the boot, not through the doors. */
  route(who, x, z) {
    const c = this.d.car,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      dx = who.x - c.pos.x,
      dz = who.z - c.pos.z,
      lx = dx * k - dz * s,
      side = Math.sign(lx) || 1,
      goal = c.local(x, z),
      via = side === Math.sign(x) ? [] : [c.local(side * 1.6, -3.1), c.local(Math.sign(x) * 1.6, -3.1)];
    return [goal.x, goal.z, c.local(x * 0.2, z), via];
  }
  atPump() {
    const d = this.d,
      c = d.car,
      who = this.nearestStaff(c.pos.x, c.pos.z),
      i = d.staff.indexOf(who);
    who.call(...this.route(who, 1.5, 0.25));
    this.open('pump', { voice: `pump${i + 1}`, who: PUMPS[i], h: who.h, at: who, staff: who, end: () => who.release() });
    this.server = who;
  }
  startFill(amount, speak) {
    const c = this.d.car,
      room = TANK - c.fuel;
    if (room < 0.5) return speak(null, [FUEL.full]);
    const want = amount === 'half' ? Math.max(0, TANK / 2 - c.fuel) : Math.min(room, amount);
    if (want < 0.5) return speak(null, [FUEL.full]);
    this.fill = { to: c.fuel + want, full: c.fuel + want > TANK - 0.1 };
    this.server.call(...this.route(this.server, -1.45, -1.35));
    this.tick = 0;
  }
  pour(dt, speak) {
    const f = this.fill,
      c = this.d.car;
    if (!f) return;
    if (!this.server.arrived) return this.view.status('Pompacı geliyor…');
    c.fuel = Math.min(f.to, c.fuel + PUMP_RATE * dt);
    this.server.h.talk = 0;
    if ((this.tick -= dt) < 0) {
      this.tick = 0.5;
      this.d.audio.hiss(240, 0.5, 0.1);
    }
    this.view.status(`Yakıt: ${litres(c.fuel)} / ${TANK} L`);
    if (c.fuel < f.to) return;
    this.fill = null;
    this.warned = 9;
    this.d.audio.chime();
    this.server.call(...this.route(this.server, 1.5, 0.25));
    speak(null, [f.full ? FUEL.done : FUEL.part]);
    this.d.save();
  }

  // ---- Someone in the street ---------------------------------------------
  passer(q, id = 'passer') {
    this.open(id, {
      voice: q.who.voice,
      who: q.who,
      h: q.h,
      at: q,
      tick: () => {
        q.hold = 0.5;
      },
    });
    q.hold = 0.5;
  }

  // ---- Car finder --------------------------------------------------------
  find() {
    const d = this.d,
      p = d.p.pos;
    if (d.p.driving) return d.ui.toast('Zaten arabandasın');
    // The nearer car; asked again while its beam is up, the other one
    if (this.finding > 0 && d.s.merc.won) this.sought = this.sought === d.polo ? d.merc : d.polo;
    else this.sought = d.car;
    const c = this.sought;
    const dx = c.pos.x - p.x,
      dz = c.pos.z - p.z,
      far = Math.hypot(dx, dz),
      a = Math.atan2(Math.sin(Math.atan2(dx, dz) - d.cam.yaw), Math.cos(Math.atan2(dx, dz) - d.cam.yaw));
    this.finding = 25;
    c.blink = 4;
    for (const t of [0, 0.22]) d.audio.tone(900, 880, 0.12, 0.1 / (1 + far / 40), 'square', t + Math.min(1, far / 340));
    d.ui.toast(
      `${c.name} ${Math.round(far)} m uzakta, ${Math.abs(a) < 0.6 ? 'tam karşında' : Math.abs(a) > 2.5 ? 'arkanda' : a > 0 ? 'solunda' : 'sağında'}`,
      true,
    );
  }
  update(dt) {
    const d = this.d,
      c = d.car,
      q = (this.sought ??= c);
    for (const k of [d.polo, d.merc]) k.blink = Math.max(0, k.blink - dt);
    this.finding = d.p.driving || (this.finding > 0 && q.dist(d.p.pos.x, d.p.pos.z) < 3) ? 0 : Math.max(0, this.finding - dt);
    if (d.p.driving) {
      const f = c.fuel;
      if (f <= 0 && this.warned > 0) {
        this.warned = 0;
        this.warn('none');
      } else if (f > 0 && f < 5 && this.warned > 5) {
        this.warned = 5;
        this.warn('low');
      }
    }
  }
  warn(k) {
    const d = this.d;
    d.audio.tone(660, 660, 0.15, 0.1);
    d.ui.say(d.car.name, FUEL[k], 6);
    d.voice.say([['deck', FUEL[k]]]);
  }
}
