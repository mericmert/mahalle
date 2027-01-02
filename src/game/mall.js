import { PLACES } from '../data/places.js';
import { MENUS } from '../data/mallShops.js';
import { named } from '../data/dialogue.js';
import { CASHIERS } from '../data/people.js';
import {
  ORIGIN as O,
  STOREY,
  DOOR,
  LIFT,
  LANE,
  BELT,
  UNITS,
  KIOSK,
  CHAIRS,
  BENCHES,
  SCREENS,
  PRIZE,
  onLane,
  floorOf,
  unitAt,
} from '../world/mallPlan.js';
import { tillOf } from '../actors/shoppers.js';
import { treat } from './treats.js';

export const FLOOR_NAME = { '-1': '-1. kat, marketler', 0: 'Zemin kat, mağazalar', 1: '1. kat, yaşam', 2: '2. kat, yemek katı' };
/** In front of the doors on the right of the canopy. */
export const STREET = { x: 85.6, z: 65 };
const GAMES = [
    ['ring', 'Halka'],
    ['echo', 'Yankı'],
    ['route', 'Labirent'],
  ],
  LOOK = { gym: 'Spor günlüğünü aç', books: 'Okuma günlüğünü aç' };

/**
 * Inside Brandium AVM: the way in and out, lift, escalators, food counters, seats, ZİFİR's four screens, the arcade.
 * While `in` is true the player lives in the mall's own collision world far outside the map and robots cannot follow.
 * To add something to do, add a spot: { f, x, z, r, text, act, on? }, local metres.
 */
export class Mall {
  constructor(d, inside) {
    Object.assign(this, { d, inside });
    this.in = false;
    this.seat = null;
    this.street = d.p.world;
    const { s } = d,
      spot = (f, q, r, text, act, on) => ({ f, x: O.x + q.x, z: O.z + q.z, r, text, act, on }),
      say = (t) => () => t;
    this.spots = [
      spot(0, { x: DOOR.in[0] + 1.3, z: 0 }, 1.6, say('Sokağa çık'), () => this.leave()),
      ...Object.keys(FLOOR_NAME).map((f) =>
        spot(+f, { x: LIFT.door[0], z: LIFT.door[1] }, 1.2, say('Asansöre bin'), () => this.lift()),
      ),
      ...UNITS.filter((u) => u.menu).map((u) =>
        spot(u.f, unitAt(u, ...tillOf(u).you), 1.4, say(`Sipariş ver: ${u.name}`), () => this.order(u)),
      ),
      ...KIOSK.filter((k) => k.menu).map((k) => spot(k.f, k, 2.5, say(`Sipariş ver: ${k.name}`), () => this.order(k))),
      ...UNITS.filter((u) => LOOK[u.kind]).map((u) =>
        spot(u.f, unitAt(u, 0, -1.4), 1.5, say(LOOK[u.kind]), () => d.openPanel(() => d.ui.log(s, d.logApi()))),
      ),
      ...UNITS.filter((u) => u.kind === 'tech').map((u) =>
        spot(u.f, unitAt(u, 0, -1.4), 1.6, say('Geliştirmelere bak'), () => d.openDeck()),
      ),
      ...UNITS.filter((u) => u.kind === 'arcade').map((u) =>
        spot(
          u.f,
          unitAt(u, 0, -u.d + 2.2),
          2.4,
          () => `Oyna: ${GAMES[s.mall.plays % 3][1]}, ${s.mall.arcade + 1}. bölüm`,
          () => this.play(),
        ),
      ),
      ...SCREENS.map((q) =>
        spot(
          q.f,
          q,
          1.9,
          say('Reklam ekranını hackle'),
          () => this.hack(q),
          () => !s.mall.screens.includes(q.id),
        ),
      ),
      spot(
        PRIZE.f,
        PRIZE,
        4.1,
        say('Mercedes A 200’ü hackle'),
        () => this.win(),
        () => !s.merc.won,
      ),
    ];
    this.seats = [
      ...CHAIRS.map((c) => ({ ...c, src: c, up: 0.02 })),
      ...BENCHES.flatMap((b) => [-0.75, 0, 0.75].map((o) => ({ x: b.x + o, z: b.z, yaw: b.yaw, f: b.f, up: 0.02 }))),
    ];
  }
  /** Metres above the lowest floor of the mall, 0 on the ground floor. */
  get floor() {
    return floorOf(this.d.p.pos.y - O.y);
  }

  // ---- In and out ----
  #go(x, z, y, yaw) {
    const { p, cam, ui } = this.d;
    ui.flash();
    p.mode = 'walk';
    p.sneak = false;
    p.teleport(x, z, yaw);
    p.pos.y = y;
    p.grounded = true;
    cam.yaw = yaw;
    cam.pitch = 0.12;
  }
  /** The inside is built in small steps behind the title; whatever is left is done here. */
  enter() {
    const { d } = this;
    if (this.in || d.activity) return;
    if (this.inside.ready) return this.#enter();
    d.ui.toast('Kapılar açılıyor');
    d.p.v = 0;
    d.activity = () => {
      this.inside.prepare(40);
      if (!this.inside.ready) return;
      d.activity = null;
      this.#enter();
    };
  }
  #enter() {
    const { d, inside } = this;
    this.in = true;
    d.s.trace = 0;
    d.robots.reset();
    d.p.world = inside.world;
    d.p.inside = true;
    inside.show(true);
    for (const q of inside.screens) q.show(d.s.mall.screens.includes(q.id));
    this.#go(O.x + DOOR.in[0], O.z, O.y, -Math.PI / 2);
    d.audio.door();
    if (!d.s.mall.seen) d.chat.line('mall');
    d.s.mall.seen = true;
    d.save();
  }
  /** at: { x, z, y, yaw } outside; the street door if left out. */
  leave(at = { ...STREET, y: 0, yaw: 0.7 }) {
    if (!this.in) return;
    const { d } = this;
    this.seat = d.p.chair = null;
    this.in = false;
    d.p.world = this.street;
    d.p.inside = false;
    this.inside.show(false);
    this.#go(at.x, at.z, at.y, at.yaw);
    d.audio.door();
    d.save();
  }
  lift() {
    const { d } = this,
      here = this.floor,
      go = (f) => () => {
        d.closePanel();
        this.inside.call(f);
        this.#go(O.x + LIFT.door[0] - 0.3, O.z, O.y + f * STOREY, -Math.PI / 2);
        d.audio.chime();
      };
    d.openPanel(() =>
      d.ui.choose(
        'Asansör',
        `Şu an: ${FLOOR_NAME[here]}`,
        [
          ...[2, 1, 0, -1].filter((f) => f !== here).map((f) => [FLOOR_NAME[f], go(f)]),
          [
            'Otopark',
            () => {
              d.closePanel();
              this.leave(PLACES.garageLift);
            },
          ],
        ],
        d.closePanel,
      ),
    );
  }

  // ---- Things to do ----
  order(u) {
    const { d } = this,
      who = this.inside.people.staff.find((q) => q.unit === u),
      c = CASHIERS.filter((q) => q.woman === !!who?.woman)[(who?.voice ?? 0) >> 1],
      speak = (raw) => {
        const text = named(raw, d.s.handle, d.s.hero.woman);
        if (who) {
          who.talk = 5;
          who.h.talk = 0.6 + text.length * 0.06;
        }
        d.voice.say([[c.voice, text]]);
        return text;
      };
    d.p.v = 0;
    d.openPanel(() =>
      d.ui.choose(
        u.name,
        speak(c.hello),
        MENUS[u.menu].map(([model, name, o, tone]) => [
          `${name}  (+${o.energy} enerji)`,
          () => {
            d.closePanel();
            const first = d.s.treatDay !== d.s.day;
            d.s.treatDay = d.s.day;
            d.s.orders++;
            d.audio.chime();
            d.hands.take(treat(model, name, { ...o, mood: first ? o.mood : Math.ceil(o.mood / 2), xp: first ? 10 : 0, tone }));
            d.ui.say(u.name, speak(c.done), 4);
            d.save();
          },
        ]),
        d.closePanel,
      ),
    );
  }
  hack(q) {
    const { d } = this,
      { s } = d;
    if (!d.spend(6)) return;
    d.tune(
      `ZİFİR reklam ekranı, ${FLOOR_NAME[q.f]}`,
      2,
      0.2,
      (won, left) => {
        if (!won) return left || d.ui.toast('Ekran seni attı. Bir daha dene.');
        s.mall.screens.push(q.id);
        this.inside.screens.find((n) => n.id === q.id).show(true);
        const all = s.mall.screens.length === SCREENS.length;
        d.give({ xp: 35, mood: 8 });
        s.data += all ? 60 : 15;
        d.ui.toast(
          all ? 'AVM ekranlarının hepsi senin: +60 veri' : `Ekran senin: +15 veri (${s.mall.screens.length} / ${SCREENS.length})`,
          true,
        );
        if (all) d.chat.line('mallFree');
        d.save();
      },
      'echo',
    );
  }
  /** The raffle car. Whoever gets past its lock owns it, and the valet brings it to the street. */
  win() {
    const { d } = this;
    if (!d.spend(6)) return;
    d.tune(
      'Mercedes A 200, çekiliş aracının kilidi',
      3,
      0,
      (won, left) => {
        if (!won) return left || d.ui.toast('Kilit tutmadı. Bir daha dene.');
        d.claim();
        d.give({ xp: 60, mood: 15 });
        d.ui.toast('Mercedes A 200 artık senin', true);
        d.ui.toast('Vale kulübesinin önünde seni bekliyor');
        d.save();
      },
      'ring',
    );
  }
  /** The arcade: three cabinets in turn, one level harder each time you win. */
  play() {
    const { d } = this,
      m = d.s.mall,
      [kind, name] = GAMES[m.plays % 3];
    d.tune(
      `${name}, ${m.arcade + 1}. bölüm`,
      Math.min(6, 2 + Math.floor(m.arcade / 3)),
      0,
      (won, left) => {
        if (!won) return left || d.ui.toast('Bu sefer olmadı. Jeton bedava, tekrar dene.');
        m.arcade++;
        m.plays++;
        d.give({ xp: 8, mood: 6 });
        d.ui.toast(`${m.arcade}. bölüm bitti`, true);
        d.save();
      },
      kind,
    );
  }
  sit(c) {
    const { p, cam, hands, ui } = this.d,
      y = O.y + c.f * STOREY;
    hands.stop();
    this.seat = c;
    this.armed = false;
    p.sitOn({ x: O.x + c.x, z: O.z + c.z, yaw: c.yaw, floor: y, sit: y + c.up });
    cam.yaw = c.yaw + 0.3;
    if (!this.told) ui.toast('Kalkmak için W A S D');
    this.told = true;
  }
  stand() {
    const { p } = this.d,
      { seat: c } = this,
      y = p.pos.y;
    this.seat = p.chair = null;
    p.mode = 'walk';
    // beside the table, on whichever side is free
    for (const [a, b] of [
      [0, -0.75],
      [0.9, -0.5],
      [-0.9, -0.5],
      [0, 0.8],
      [1.3, 0],
      [-1.3, 0],
    ]) {
      const x = O.x + c.x + Math.cos(c.yaw) * a + Math.sin(c.yaw) * b,
        z = O.z + c.z - Math.sin(c.yaw) * a + Math.cos(c.yaw) * b;
      if (this.inside.world.blocked(x, z, 0.34, y + 0.5)) continue;
      p.teleport(x, z, c.yaw);
      break;
    }
    p.pos.y = y;
  }

  // ---- Frame ----
  near(p, walking = false) {
    if (this.seat) {
      if (!walking) this.armed = true;
      else if (this.armed) {
        this.stand();
        return null;
      }
      return { text: () => 'Kalk', act: () => this.stand() };
    }
    const f = this.floor;
    if (Math.abs(p.y - O.y - f * STOREY) > 0.6) return null; // on an escalator
    let best = null;
    for (const q of this.spots) {
      if (q.f !== f || (q.on && !q.on())) continue;
      const k = Math.hypot(q.x - p.x, q.z - p.z) / q.r;
      if (k < 1 && (!best || k < best.k)) best = { q, k };
    }
    if (best) return best.q;
    const who = this.inside.people.closest(p, 1.7);
    if (who) return { text: () => 'Konuş', act: () => this.d.chat.passer(who) };
    let seat = null,
      n = 1;
    for (const c of this.seats) {
      if (c.f !== f || c.src?.taken) continue;
      const d = Math.hypot(O.x + c.x - p.x, O.z + c.z - p.z);
      if (d < n) {
        n = d;
        seat = c;
      }
    }
    return seat && { text: () => 'Otur', act: () => this.sit(seat) };
  }
  update(dt) {
    if (!this.in) return;
    const { p, s } = this.d,
      x = p.pos.x - O.x,
      z = p.pos.z - O.z,
      y = p.pos.y - O.y;
    if (
      !this.seat &&
      p.grounded &&
      onLane(x, z) &&
      Math.abs(y - Math.round(y / STOREY) * STOREY) + (x > LANE.x0 + 0.3 && x < LANE.x1 - 0.3) > 0.05
    ) {
      // the steps carry you: up on one side, down on the other
      p.pos.x += Math.sign(z) * BELT * dt;
      p.world.resolve(p.pos, p.radius, p.pos.y);
    }
    if (this.seat && s.mood < 60) s.mood = Math.min(60, s.mood + dt * 0.3);
    this.inside.people.update(dt, p.pos);
    if (!(Math.abs(x) < 46 && Math.abs(z) < 23 && y > -6 && y < 20)) this.#go(O.x + DOOR.in[0], O.z, O.y, -Math.PI / 2); // never outside the walls
  }
}
