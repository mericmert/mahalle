import { PLACES } from '../data/places.js';
import { Flat, FLAT, FLAT_SPOTS, FLAT_SEATS, flatAt, flatYaw, inFlat } from '../world/flat.js';
import { owns } from './operation.js';
import { treat } from './treats.js';
import { reward } from './state.js';

const FRIDGE = [
    ['milk', 'Ayran', { energy: 10, mood: 3 }],
    ['lemon', 'Ev limonatası', { energy: 12, mood: 4 }],
    ['milk', 'Soğuk süt', { energy: 10, mood: 2 }],
  ],
  // four bars of two notes over a soft chord, in Hz
  TUNE = [
    [220, 262, 330, 392],
    [175, 220, 262, 349],
    [196, 247, 294, 392],
    [165, 196, 247, 330],
  ];

/**
 * Your flat on top of R1: going in and out, and what E does there. While `in` is true nothing outside can reach you.
 * To add something to do, add its place to FLAT_SPOTS and an entry to `spots`. What takes a moment is a `task`.
 */
export class Home {
  constructor(d) {
    this.d = d;
    this.in = false;
    this.dark = false;
    this.seat = null; // from FLAT_SEATS, while sitting
    this.task = null; // { t, x, z, yaw, tick(dt), done() }: the player stands still until t runs out
    this.beat = 0;
    this.cold = 0;
    this.flat = new Flat(d.world, d.scene);
    this.rooms = this.flat.rooms;
    this.refresh();
    const at = (k) => flatAt(...FLAT_SPOTS[k]),
      free = () => !d.s.hands.R;
    this.spots = [
      { ...at('door'), r: 1.3, text: () => 'Sokağa çık', act: () => this.leave() },
      {
        ...at('bed'),
        r: 1.5,
        text: () => (d.s.hour > 6 && d.s.hour < 17 ? 'Akşama kadar dinlen' : 'Sabaha kadar uyu'),
        act: () => this.sleep(),
      },
      { ...at('desk'), r: 1.3, text: () => 'Bilgisayar: geliştirmeler ve dükkân', act: () => d.openDeck() },
      { ...at('water'), r: 1, text: () => 'Su doldur', on: free, act: () => this.water() },
      { ...at('fridge'), r: 1, text: () => `Buzdolabı: ${FRIDGE[this.cold][1]} al`, on: free, act: () => this.fridge() },
      { ...at('kettle'), r: 1, text: () => 'Çay demle', on: free, act: () => this.tea() },
      { ...at('toast'), r: 1, text: () => 'Tost yap', on: () => !d.s.hands.L, act: () => this.toast() },
      {
        ...at('coffee'),
        r: 1,
        text: () => 'Americano yap',
        on: () => owns(d.s, 'home-coffee') && free(),
        act: () => {
          d.audio.tone(140, 180, 1.1, 0.05, 'sawtooth');
          d.hands.take(treat('mug', 'Americano', { energy: 42, mood: 6, tone: 0x3a2115 }));
        },
      },
      { ...at('shower'), r: 1, text: () => 'Duş al', act: () => this.shower() },
      { ...at('sink'), r: 0.9, text: () => 'Yüzünü yıka, dişini fırçala', act: () => this.wash() },
      {
        ...at('tv'),
        r: 1.5,
        text: () => this.tvText(),
        act: () => this.zap(),
      },
      {
        ...at('music'),
        r: 0.9,
        text: () => (this.rooms.playing ? 'Müziği kapat' : 'Plak çal'),
        act: () => {
          this.rooms.playing = !this.rooms.playing;
          this.beat = 0;
          this.bar = 0;
          d.audio.click();
        },
      },
      {
        ...at('lights'),
        r: 0.9,
        text: () => (this.dark ? 'Işıkları aç' : 'Işıkları kıs'),
        act: () => {
          this.dark = !this.dark;
          this.rooms.lights(!this.dark);
          d.audio.click();
        },
      },
      { ...at('plants'), r: 1.6, text: () => 'Çiçekleri sula', act: () => this.sprinkle() },
      {
        ...at('scope'),
        r: 1.2,
        text: () => 'Teleskopla robotları işaretle',
        on: () => owns(d.s, 'home-scope'),
        act: () => {
          d.robots.scan = 90;
          d.audio.scan();
          d.ui.toast('90 saniye boyunca bütün robotlar haritada', true);
        },
      },
      {
        ...at('cat'),
        r: 1.2,
        text: () => 'Sev: Duman',
        on: () => owns(d.s, 'home-cat'),
        act: () => {
          this.flat.cat.happy = 3.5;
          d.audio.meow();
          this.cheer(3);
        },
      },
      ...FLAT_SEATS.map((q) => ({ ...flatAt(...q.at), r: 0.95, text: () => q.text, act: () => this.sit(q) })),
    ];
  }
  refresh() {
    this.flat.furnish(this.d.s.owned);
  }
  cheer(mood) {
    this.d.s.mood = Math.min(100, this.d.s.mood + mood);
  }
  /** True once per game day for each kind of care. */
  today(what) {
    const { s } = this.d;
    if (s.care[what] === s.day) return false;
    s.care[what] = s.day;
    return true;
  }

  // ---- In and out ----
  #go(x, z, y, yaw) {
    const { p, cam, ui } = this.d;
    ui.flash();
    p.mode = 'walk';
    p.sneak = false;
    p.teleport(x, z, yaw);
    p.pos.y = y;
    cam.yaw = yaw;
    cam.pitch = 0.16;
  }
  enter() {
    const { d } = this,
      [x, z] = FLAT_SPOTS.door,
      q = flatAt(x + 0.3, z);
    this.in = true;
    this.flat.root.visible = true;
    d.s.trace = 0;
    d.robots.reset();
    this.#go(q.x, q.z, FLAT.y, flatYaw(1.15));
    d.audio.door();
    if (!this.seen) d.chat.line('home');
    this.seen = true;
    d.save();
  }
  leave() {
    if (!this.in) return;
    this.stop();
    this.in = false;
    this.rooms.playing = false;
    this.flat.root.visible = false;
    const { home } = PLACES;
    this.#go(home.x, home.z, 0, home.yaw);
    this.d.audio.door();
    this.d.save();
  }
  /** Drop whatever is going on: a seat, the shower, a kettle. */
  stop() {
    this.task = null;
    this.rooms.shower(false);
    if (this.seat) {
      this.seat = null;
      this.d.p.chair = null;
      this.d.p.mode = 'walk';
    }
  }
  sleep() {
    const { d } = this,
      { s } = d;
    d.ui.flash();
    if (s.hour > 6 && s.hour < 17) s.hour = 19.6;
    else {
      if (s.hour > 12) s.day++;
      s.hour = 8;
    }
    reward(s, { energy: 60, mood: 5 });
    d.audio.chime();
    d.save();
  }

  // ---- Sitting ----
  sit(q) {
    const { p, cam, hands, ui } = this.d,
      yaw = flatYaw(q.yaw);
    hands.stop();
    this.seat = q;
    this.armed = false;
    this.soak = 0;
    p.sitOn({ ...flatAt(...q.at), yaw, floor: FLAT.y, sit: FLAT.y + q.sit });
    cam.yaw = yaw + 0.25;
    cam.pitch = 0.22;
    if (q.tub) this.splash(3);
    if (!this.told) ui.toast('Kalkmak için W A S D');
    this.told = true;
  }
  stand() {
    const { up, yaw } = this.seat,
      q = flatAt(...up),
      { p } = this.d;
    this.stop();
    p.teleport(q.x, q.z, flatYaw(yaw));
    p.pos.y = FLAT.y;
  }

  // ---- Things that take a moment ----
  /** Stand still at a local place for t seconds. tick runs about every `every` seconds. */
  busy(t, [x, z], yaw, tick, done, every = 0.22) {
    this.d.hands.stop();
    this.task = { t, ...flatAt(x, z), yaw: flatYaw(yaw), tick, done, every, next: 0 };
  }
  splash(n = 1) {
    for (let i = 0; i < n; i++) setTimeout(() => this.d.audio.hiss(900 + Math.random() * 700, 0.25, 0.3), i * 110);
  }
  water() {
    const { audio, hands } = this.d;
    this.busy(
      1.1,
      FLAT_SPOTS.water,
      -Math.PI / 2,
      () => audio.hiss(1500, 0.3, 0.22),
      () => hands.take(treat('water', 'Su', { energy: 5, mood: 3 })),
    );
  }
  fridge() {
    const q = FRIDGE[this.cold];
    this.cold = (this.cold + 1) % FRIDGE.length;
    this.d.audio.door();
    this.d.hands.take(treat(...q));
  }
  tea() {
    const { audio, hands } = this.d;
    this.busy(
      2.4,
      FLAT_SPOTS.kettle,
      -Math.PI / 2,
      () => audio.hiss(500 + Math.random() * 300, 0.3, 0.2),
      () => {
        audio.clink();
        hands.take(treat('tea', 'Ev çayı', { energy: 24, mood: 6 }));
      },
    );
  }
  toast() {
    const { audio, hands } = this.d;
    this.busy(
      2.2,
      FLAT_SPOTS.toast,
      -Math.PI / 2,
      () => audio.hiss(3200, 0.12, 0.07),
      () => {
        audio.click();
        audio.clink();
        hands.take(treat('toast', 'Kaşarlı tost', { energy: 22, mood: 6 }));
      },
    );
  }
  shower() {
    const { d } = this;
    this.rooms.shower(true);
    this.busy(
      5,
      [-6.95, -5.42],
      Math.PI / 2,
      () => d.audio.hiss(2100, 0.42, 0.3),
      () => {
        this.rooms.shower(false);
        const q = flatAt(...FLAT_SPOTS.shower);
        d.p.teleport(q.x, q.z, flatYaw(Math.PI / 2));
        d.p.pos.y = FLAT.y;
        if (this.today('shower')) d.give({ energy: 18, mood: 12 });
        else d.ui.toast('Mis gibisin. Bugün zaten duş almıştın.');
        d.save();
      },
    );
  }
  wash() {
    const { d } = this;
    this.busy(
      2.6,
      FLAT_SPOTS.sink,
      Math.PI,
      () => d.audio.hiss(3000 + Math.random() * 900, 0.14, 0.13),
      () => {
        if (this.today('wash')) d.give({ energy: 4, mood: 6 });
        else d.ui.toast('Tertemiz');
        d.save();
      },
    );
  }
  sprinkle() {
    const { d } = this;
    this.busy(
      2,
      FLAT_SPOTS.plants,
      0,
      () => d.audio.hiss(2500, 0.25, 0.14),
      () => {
        if (this.today('plants')) d.give({ mood: 8 });
        else d.ui.toast('Toprak hâlâ nemli');
        d.save();
      },
    );
  }
  tvText() {
    const { channel, channels } = this.rooms;
    return channel < 0 ? 'Televizyonu aç' : channel < channels - 1 ? 'Kanalı değiştir' : 'Televizyonu kapat';
  }
  zap() {
    const { rooms } = this;
    rooms.channel = rooms.channel + 1 < rooms.channels ? rooms.channel + 1 : -1;
    this.d.audio.click();
  }

  // ---- Frame ----
  /** What E would do here, or null. walking: a movement key is down. */
  near(p, walking = false) {
    if (this.task) return null;
    if (this.seat) {
      if (!walking) this.armed = true;
      else if (this.armed) {
        this.stand();
        return null;
      }
      return this.seat.tv
        ? { text: () => this.tvText(), act: () => this.zap() }
        : { text: () => 'Kalk', act: () => this.stand() };
    }
    let best = null;
    for (const q of this.spots) {
      if (q.on && !q.on()) continue;
      const k = Math.hypot(q.x - p.x, q.z - p.z) / q.r;
      if (k < 1 && (!best || k < best.k)) best = { q, k };
    }
    return best?.q ?? null;
  }
  update(dt) {
    const { p } = this.d,
      { task } = this;
    this.flat.update(dt, p.pos);
    if (!this.in) return;
    if (task) {
      p.teleport(task.x, task.z, task.yaw);
      p.pos.y = FLAT.y;
      if ((task.next -= dt) <= 0) {
        task.next = task.every;
        task.tick();
      }
      if ((task.t -= dt) <= 0) {
        this.task = null;
        task.done();
      }
    }
    if (this.seat?.tub || this.seat?.tv) {
      // sitting in warm water or in front of the television lifts the mood slowly, up to a point
      if (this.d.s.mood < 70 && (this.seat.tub || this.rooms.channel >= 0)) this.cheer(dt * 0.5);
      if (this.seat.tub && (this.soak -= dt) <= 0) {
        this.soak = 0.5;
        this.d.audio.hiss(300 + Math.random() * 200, 0.5, 0.1);
      }
    }
    if (this.rooms.playing && (this.beat -= dt) <= 0) {
      const chord = TUNE[(this.bar >> 2) % 4],
        i = this.bar++ % 4;
      if (!i) for (const f of chord) this.d.audio.tone(f / 2, f / 2, 1.9, 0.018, 'triangle');
      this.d.audio.tone(chord[(i * 3) % 4] * 2, chord[(i * 3) % 4] * 2, 0.6, 0.02, 'sine');
      this.beat = 0.48;
    }
    if (!inFlat(p.pos)) this.leave(); // never stand on the roof
  }
}
