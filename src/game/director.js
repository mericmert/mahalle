import { PLACES, CATS, VIEWS, PAGES } from '../data/places.js';
import { STATIONS, station } from '../data/radio.js';
import { SAFEHOUSE } from '../data/takeover.js';
import { reward, completeHabit, undoHabit, addHabit, renameHabit, removeHabit } from './state.js';
import { KINDS, powerLevel, setKind } from './powers.js';
import { hackRange } from './hack.js';
import { STORY, currentStep, advance, resolve } from './story.js';
import { buildSpots } from './spots.js';
import { hacking } from './hacking.js';
import { activities } from './activities.js';
import { Chat } from './chat.js';
import { Hands } from './hands.js';
import { Desk } from './desk.js';
import { Ops } from './ops.js';
import { Trials } from './trials.js';
import { Devices } from './devices.js';
import { Home } from './home.js';
import { Mall } from './mall.js';
import { market } from './market.js';
import { CEYDA, LINES, KODA_LINES, named } from '../data/dialogue.js';
import { wrapAngle, clamp } from '../core/mathx.js';
import { indoors } from '../world/cafeMap.js';

/**
 * Turns places and robots into things to do: prompts, hacks, rewards and story progress.
 * Every frame it picks the one thing E would do (`near`) and shows its prompt. Parts of it live elsewhere:
 * spots.js (what E does where), hacking.js, activities.js, chat.js (talks), hands.js (food and drink), desk.js (chairs, laptop),
 * home.js (your flat), mall.js (inside the AVM), ops.js (daily operation), trials.js (records), devices.js (cameras, depots, cars), market.js (shop).
 */
export class Director {
  constructor(deps) {
    Object.assign(this, deps); // state, player, cats, robots, takeover, world, cam, ui, audio, save, openPanel, closePanel
    this.chat = new Chat(this);
    this.s = this.state;
    this.p = this.player;
    this.activity = null;
    this.calm = { x: 0, z: 0, t: 0 }; // how long the player has been in one place
    this.near = null;
    this.target_ = null;
    this.scanCool = 0;
    this.warm = 0;
    this.grace = 0;
    const s = this.s;
    this.hands = new Hands(this);
    this.desk = new Desk(this, this.scene);
    this.crew.guest = () => this.finished();
    this.ceyda.guest = () => this.idle();
    this.ceyda.handle = () => this.s.handle;
    this.ops = new Ops(this);
    this.trials = new Trials(this);
    this.devices = new Devices(this);
    this.home = new Home(this);
    this.mall = new Mall(this, this.mallInside);
    this.applyLooks();
    if (s.scooter) this.p.parkScooter(PLACES.dock.x, PLACES.dock.z, PLACES.dock.yaw);
    this.p.bag.visible = s.carrying;
    this.spots = buildSpots(this);
    advance(s, null);
  }
  live = (id) => {
    const r = this.robots.get(id);
    return { x: r.x, z: r.z };
  };
  /** What the player is doing now: an operation, a trial, or else the story. */
  get step() {
    const other = this.ops.step ?? this.trials.step;
    if (other) return other;
    const q = currentStep(this.s);
    return { title: resolve(q.title, this.s), hint: resolve(q.hint, this.s), target: resolve(q.target, this.s, this.live) };
  }
  get target() {
    return this.step.target;
  }
  /** In the flat or the mall, where nothing from the street can follow. */
  get indoors() {
    return this.home.in || this.mall.in;
  }
  get hidden() {
    return this.indoors || this.p.pos.y < -1.2 || this.p.mode === 'sit' || this.p.mode === 'crouch' || this.grace > 0;
  }
  get safe() {
    return this.indoors || Math.hypot(this.p.pos.x - SAFEHOUSE.x, this.p.pos.z - SAFEHOUSE.z) < SAFEHOUSE.r;
  }
  get status() {
    return this.safe
      ? 'Safehouse'
      : this.robots.chasers
        ? 'Chased'
        : this.hidden
          ? 'Ignored'
          : this.robots.meter > 0.05
            ? 'Suspicious'
            : 'Hidden';
  }
  say(who, line, secs) {
    this.ui.say(who, line, secs);
  }
  event(name) {
    if (name === 'pour' && this.s.story === 0) this.chat.line('firstTea');
    if (!advance(this.s, name)) return void this.save();
    this.ui.toast(this.s.story < STORY.length ? 'Sırada: ' + this.step.title : 'Brandium özgür', true);
    if (this.s.story >= STORY.length && !this.s.storyDone) {
      this.s.storyDone = true;
      this.finale = 4;
    }
    this.save();
  }
  give(r) {
    const out = reward(this.s, r);
    this.ui.reward(out);
    return out;
  }
  trace(n) {
    this.s.trace = clamp(this.s.trace + n, 0, 100);
  }
  spend(n) {
    if (this.s.energy < n) {
      this.ui.toast(
        this.s.hands.R
          ? 'Enerjin yetmiyor. Elindekini iç: X.'
          : this.s.hands.L
            ? 'Enerjin yetmiyor. Elindekini ye: X.'
            : 'Enerjin yetmiyor. Bir kahve ya da çay iç.',
      );
      return false;
    }
    this.s.energy -= n;
    return true;
  }

  // ---- Frame -------------------------------------------------------------
  update(dt, held, axis) {
    this.chat.update(dt);
    this.hands.update(dt);
    this.desk.animate(dt);
    this.watchQueue();
    const playing = !this.ui.kind || this.ui.kind === 'game';
    this.ops.update(dt, playing);
    this.trials.update(dt, playing);
    this.devices.update(dt, playing);
    this.home.update(dt);
    this.mall.update(dt);
    const s = this.s,
      c = this.calm;
    if (Math.hypot(this.p.pos.x - c.x, this.p.pos.z - c.z) > 1.2) Object.assign(c, { x: this.p.pos.x, z: this.p.pos.z, t: 0 });
    c.t += dt;
    this.scanCool = Math.max(0, this.scanCool - dt);
    this.grace = Math.max(0, this.grace - dt);
    if (this.p.mode !== 'sit') this.trace((this.robots.chasers ? 5 : this.robots.meter > 0.3 ? 1 : -0.7) * dt);
    if (this.finale && (this.finale -= dt) <= 0) {
      this.finale = 0;
      this.openPanel(() => this.ui.summary(s, this.closePanel));
    }
    if (this.crouch && (this.crouch -= dt) <= 0) {
      this.crouch = 0;
      this.p.mode = 'walk';
    }
    if (this.activity) {
      this.activity(dt, held, axis);
      this.near = this.target_ = null;
      this.ui.prompt();
      return;
    }
    if (this.desk.chair) {
      this.canDrive = this.canMount = false;
      this.target_ = null;
      this.near = this.desk.update(axis.walk);
      const w = this.near && this.crew.asking;
      if (w) this.near = { text: () => 'Cevap ver', act: () => this.answer(w) };
      else if (this.near && this.ceyda.asking) this.near = { text: () => `${CEYDA}: cevap ver`, act: () => this.talkToCeyda() };
      return void (this.near ? this.ui.prompt('E', this.near.text()) : this.ui.prompt());
    }
    const p = this.p.pos;
    if (this.indoors) {
      this.canDrive = this.canMount = false;
      this.target_ = this.wheels = null;
      this.near = (this.home.in ? this.home : this.mall).near(p, axis.walk);
      return void (this.near ? this.ui.prompt('E', this.near.text()) : this.ui.prompt());
    }
    let best = null;
    if (!this.p.aboard && !this.crouch)
      for (const q of this.spots) {
        if (q.on && !q.on()) continue;
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        const k = q.ceyda && this.ceyda.asking ? -1 : d / q.r;
        if (d < q.r && (!best || k < best.k)) best = { q, k };
      }
    this.near = best?.q ?? null;
    const asked = best?.q.staff || (this.ceyda.asking && best?.q.ceyda), // her question, or a worker you look at, goes before a free chair
      seat = !asked && !this.p.aboard && !this.crouch && !this.cafe.mine && this.desk.find(p);
    if (seat && (!best || seat.d < Math.hypot(best.q.x - p.x, best.q.z - p.z)))
      this.near = { text: () => 'Otur', act: () => this.desk.sit(seat.c) };
    if (this.p.driving && Math.abs(this.car.v) < 1.2 && this.chat.pump())
      this.near = { text: () => 'Pompacıdan yakıt iste', act: () => this.chat.atPump() };
    const trial = !this.near && this.trials.here();
    if (trial) this.near = this.trials.offer(trial);
    const sd = Math.hypot(this.p.scooter.position.x - p.x, this.p.scooter.position.z - p.z);
    const cd = this.car.dist(p.x, p.z);
    this.canDrive = !this.p.aboard && cd < 1.7 && !(s.scooter && sd < cd);
    this.canMount = s.scooter && !this.p.aboard && sd < 3 && !this.canDrive;
    this.target_ = this.crouch ? null : this.aim();
    this.wheels = this.target_ || this.near || this.p.aboard || this.crouch ? null : this.devices.aimCar();
    if (!this.near && !this.p.aboard && !this.crouch && !this.canDrive && !this.canMount) {
      const q = this.crowd.closest(p.x, p.z, 1.9),
        w = q ? null : this.crew.closest(p.x, p.z, 1.5),
        g = q || w ? null : this.cafe.closest(p.x, p.z, 1.5);
      if (q || w || g)
        this.near = { text: () => 'Konuş', act: () => this.chat.passer(q ?? w ?? g, q ? 'passer' : w ? 'crew' : 'guest') };
    }
    if (this.near) this.ui.prompt('E', this.near.text());
    else if (this.canDrive) this.ui.prompt('E', this.car.board);
    else if (this.canMount) this.ui.prompt('E', 'Scooter’a bin');
    else if (this.p.driving) {
      if (Math.abs(this.p.v) < 1.5) this.ui.prompt('E', 'Arabadan in');
      else this.ui.prompt();
    } else if (this.p.riding && Math.abs(this.p.v) < 0.5) this.ui.prompt('E', 'Scooter’dan in');
    else this.ui.prompt();
  }
  /** Whether the player is turned towards a point, or stands right beside it. */
  faces(q) {
    const dx = q.x - this.p.pos.x,
      dz = q.z - this.p.pos.z;
    return Math.hypot(dx, dz) < 0.75 || Math.abs(wrapAngle(Math.atan2(dx, dz) - this.p.yaw)) < 0.8;
  }
  /** The robot nearest the middle of the view, in hacking range with a clear line. */
  aim() {
    const p = this.p.pos;
    let best = null;
    for (const r of this.robots.list) {
      if (r.ours) continue;
      const dx = r.x - p.x,
        dz = r.z - p.z,
        d = Math.hypot(dx, dz);
      if (d > hackRange(this.s)) continue;
      const off = Math.abs(wrapAngle(Math.atan2(dx, dz) - this.cam.yaw));
      if (off > 0.62 + 0.9 / Math.max(d, 1) || !this.robots.sees(p.x, p.z, r.x, r.z, r.type === 'watcher' ? 3 : 1)) continue;
      const score = off + d * 0.02;
      if (!best || score < best.score) best = { r, score };
    }
    return best?.r ?? null;
  }
  key(code) {
    if (code === 'KeyE') this.interact();
    else if (code === 'KeyX') this.hands.any();
    else if (code === 'KeyV') this.p.driving ? this.nextView() : this.hands.use('L');
    else if (code === 'KeyT') this.nextStation();
    else if (code === 'KeyG') this.nextPage();
    else if (code === 'KeyB') this.chat.find();
    else if (code === 'KeyF') this.toggleScooter();
    else if (code === 'KeyQ') this.scan();
    else if (code === 'KeyR') this.wheels ? this.devices.hackCar(this.wheels) : this.breach();
    else if (code === 'Digit1') this.lure();
    else if (code === 'Digit2') this.freeze();
    else if (code === 'Digit3') this.blackout();
    else if (code === 'KeyH') {
      if (this.p.driving) this.horn();
    } else if (code === 'KeyC' && !this.p.aboard && this.p.mode === 'walk') {
      this.p.sneak = !this.p.sneak;
    }
  }
  /** E or a click does whatever the prompt on screen says; with no prompt, it hacks the robot you look at. */
  interact(click = false) {
    if (this.near) {
      this.audio.click();
      this.near.act();
    } else if (this.canDrive || this.canMount || (this.p.aboard && !click)) this.toggleScooter();
    else if (this.target_) this.breach();
  }
  get hackKey() {
    return this.near || this.canDrive || this.canMount || this.p.aboard ? 'R' : 'E';
  }

  // ---- The café's workers --------------------------------------------------
  /** An empty cup in front of the player, or a drink nearly gone: what a worker may ask for (see crew.js). */
  finished() {
    const { chair: c } = this.desk,
      t = this.s.hands.R;
    if (!c || this.activity || this.hands.busy || this.indoors) return null;
    if (c.cup) return { c, tag: c.tag, model: c.cup, take: () => this.service.take(c) };
    if (!t || t.left / t.of > 0.35) return null;
    const take = () => {
      this.s.hands.R = null;
      this.hands.show('R');
      this.save();
    };
    return { c, tag: t, model: t.model, take };
  }
  answer(w) {
    const { ask } = w,
      { cup } = w.who;
    ask.open = true;
    this.chat.open('cup', {
      voice: cup.voice,
      who: cup,
      h: w.h,
      at: w,
      asked: true,
      take: () => (ask.answer = 'take'),
      end: () => {
        ask.answer ??= 'keep';
        this.desk.armed = false;
      },
    });
  }

  /** Whether Ceyda may come over: the player sits or stands in the café for a while with nothing on. */
  idle() {
    const { pos } = this.p,
      free = !this.activity && (!this.ui.kind || this.ui.kind === 'game') && !this.indoors && !this.p.aboard && !this.cafe.mine;
    if (!free || this.calm.t < 6 || this.crew.asking || this.robots.chasers || !indoors(pos.x, pos.z)) return null;
    return { x: pos.x, z: pos.z, drink: !!this.s.hands.R };
  }
  /** At her counter, on her rounds, or in answer to what she asked you. */
  talkToCeyda() {
    const q = this.ceyda,
      { ask } = q;
    if (ask) ask.open = true;
    this.chat.open(ask ? 'visit' : 'ceyda', {
      voice: 'ceyda',
      h: q.h,
      at: q,
      who: ask && { hello: ask.line },
      asked: !!ask,
      tick: () => (q.hold = 0.5),
      end: () => {
        if (ask) ask.done = true;
        this.desk.armed = false;
      },
    });
  }

  // ---- The queue at the till ---------------------------------------------
  queueText() {
    const c = this.cafe,
      n = c.ahead;
    return !n ? 'Sipariş ver' : c.mine ? `Sıradasın, önünde ${n} kişi var` : `Sıraya gir (önünde ${n} kişi)`;
  }
  queue() {
    const c = this.cafe,
      n = c.ahead;
    if (c.mine && n) return;
    c.joinMe();
    this.turn = !n;
    if (n) return this.ui.toast('Sıradasın. Turuncu halkada bekle, sıra ilerledikçe yürü.');
    this.chat.open('barista', {
      voice: 'barista',
      h: this.people.barista,
      at: PLACES.cafe,
      end: () => {
        c.served = true;
      },
    });
  }
  watchQueue() {
    const c = this.cafe;
    if (c.lost) {
      c.lost = false;
      this.ui.toast('Uzaklaştın, sıranı kaybettin');
    }
    if (c.mine && !c.ahead && !this.turn) {
      this.turn = true;
      this.audio.chime();
      this.ui.toast('Sıra sende', true);
    }
  }
  horn() {
    this.audio.horn();
    const n = this.robots.noise(this.p.pos.x, this.p.pos.z, 18);
    if (n) this.trace(3);
  }
  /** The next camera while driving. */
  nextView() {
    this.s.view = (this.s.view + 1) % VIEWS.length;
    this.ui.toast(`Kamera: ${VIEWS[this.s.view]}`);
  }
  /** The next page on the car's screen. */
  nextPage() {
    if (!this.p.driving) return;
    this.s.carplay = (this.s.carplay + 1) % PAGES.length;
    this.audio.click();
    this.ui.toast(`CarPlay: ${PAGES[this.s.carplay]}`);
  }
  /** The next station; after the last one the radio is off. */
  nextStation() {
    if (!this.p.driving) return;
    const { s } = this;
    s.radio = (s.radio + 1) % (STATIONS.length + 1);
    this.audio.click();
    this.ui.toast(s.radio ? `Radyo: ${station(s.radio).name}` : 'Radyo kapalı');
    this.save();
  }
  toggleScooter() {
    if (this.activity || this.crouch || this.desk.chair) return;
    if (this.p.driving) {
      if (Math.abs(this.p.v) > 4) return this.ui.toast('İnmek için yavaşla');
      this.p.leave();
      this.audio.door();
      return this.save();
    }
    if (this.canDrive) {
      this.p.enter(this.car);
      this.cam.yaw = this.car.yaw;
      this.audio.door();
      if (!this.s.drove) {
        this.s.drove = true;
        this.ui.toast('W S gaz ve fren, A D direksiyon, Boşluk el freni. T radyo, V kamera, G CarPlay. İnmek için durup E’ye bas.');
      }
      return;
    }
    if (this.p.riding) this.p.dismount();
    else if (this.canMount) this.p.mount();
  }

  // ---- People, cats, places ----------------------------------------------
  pet(c) {
    const n = c.def.name,
      s = this.s,
      first = !s.cats.includes(n),
      again = s.catDay[n] === s.day;
    this.p.mode = 'crouch';
    this.crouch = 2.2;
    this.p.yaw = Math.atan2(c.def.x - this.p.pos.x, c.def.z - this.p.pos.z);
    c.happy = 3.5;
    this.audio.meow();
    if (first) {
      s.cats.push(n);
      this.say(n, `Mırr. Anahtar parçası ${s.cats.length} / ${CATS.length}: her hack için bir saniye daha.`, 6);
    } else this.say(n, 'Mırr.');
    if (!again) {
      s.catDay[n] = s.day;
      this.give({ xp: first ? 20 : 5, mood: first ? 14 : 6 });
    }
    this.event('cat');
  }
  petDog(q) {
    const { s, p } = this,
      { owner } = q,
      first = s.care[q.name] !== s.day;
    p.mode = 'crouch';
    this.crouch = 2.4;
    p.yaw = Math.atan2(q.x - p.pos.x, q.z - p.pos.z);
    q.happy = 4.5;
    q.owner.hold = 4.5;
    this.audio.dog();
    s.care[q.name] = s.day;
    if (first) this.give({ mood: 7 });
    const lines = q.lap ? KODA_LINES : owner.who.pet,
      text = named(lines[(this.dogTalk = (this.dogTalk ?? -1) + 1) % lines.length], s.handle, s.hero.woman);
    this.say(owner.name ?? owner.who.name, text, 4);
    this.voice.say([[owner.voice ?? owner.who.voice, text]]);
    this.save();
  }
  teyze() {
    const s = this.s;
    if (!s.carrying)
      return this.chat.open('teyze', {
        voice: 'teyze',
        h: this.people.teyze,
        at: PLACES.teyze,
        hello: s.deliveries ? null : LINES.waiting[2],
      });
    s.carrying = false;
    s.deliveries++;
    this.p.bag.visible = false;
    this.audio.chime();
    this.chat.line('delivered');
    this.give({ xp: 60, mood: 18 });
    this.event('deliver');
  }
  /** Run a change to the life log and announce any power that rose because of it. */
  levels(change) {
    const was = KINDS.map((k) => powerLevel(this.s, k.id));
    change();
    KINDS.forEach((k, i) => {
      const l = powerLevel(this.s, k.id);
      if (l > was[i]) this.ui.toast(`${k.power}, ${l}. seviye`, true);
    });
  }
  logApi() {
    const s = this.s;
    return {
      save: this.save,
      close: this.closePanel,
      add: (t) => {
        const h = addHabit(s, t);
        this.save();
        return h;
      },
      remove: (id) => {
        removeHabit(s, id);
        this.save();
      },
      rename: (id, t) => {
        renameHabit(s, id, t);
        this.save();
      },
      setKind: (id, k) => {
        this.levels(() => setKind(s, id, k));
        this.save();
      },
      tick: (id, done) => {
        if (done) {
          if (undoHabit(s, id)) this.audio.click();
          else this.ui.toast('O kıvılcım çoktan harcandı');
          this.save();
        } else {
          let r;
          this.levels(() => (r = completeHabit(s, id)));
          if (r) {
            this.audio.spark();
            this.ui.reward(r);
            this.ui.toast('+1 kalkan');
            this.event('habit');
          }
        }
      },
    };
  }
  /** For the maps: hostile robots show only when scanned or close. */
  blips() {
    const p = this.p.pos;
    return [
      ...this.ops.blips(),
      ...this.devices.blips(),
      ...this.robots.list
        .filter((r) => r.ours || this.robots.scan > 0 || Math.hypot(r.x - p.x, r.z - p.z) < 22 || this.devices.watches(r))
        .map((r) => ({ x: r.x, z: r.z, color: r.ours ? '#12b596' : r.type === 'courier' ? '#e8973a' : '#e5301f' })),
    ];
  }
}
Object.assign(Director.prototype, hacking, activities, market);
