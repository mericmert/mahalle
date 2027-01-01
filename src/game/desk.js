import { indoors, deskAt } from '../world/cafeMap.js';
import { Laptop } from '../actors/laptop.js';
import { CodeGame, codeInfo, codeBonus, learn, sessionWorth, countSession, SECONDS_PER_LEVEL } from './code.js';
import { clamp } from '../core/mathx.js';

const REACH = 1.05,
  COST = 6;

/** Sitting down in the café and working on the laptop. Runs on top of the director, like Chat and Hands. */
export class Desk {
  constructor(d, scene) {
    this.d = d;
    this.chair = null;
    this.laptop = new Laptop();
    this.out = false;
    this.k = 0;
    this.armed = false;
    this.recent = [];
    scene.add(this.laptop.root);
  }

  /** The nearest free chair in reach, with its distance. */
  find(p) {
    if (!indoors(p.x, p.z)) return null;
    let best = null;
    for (const c of this.d.cafe.chairs) {
      if (c.by) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < Math.min(best?.d ?? 9, c.step ? 1.3 : REACH)) best = { c, d };
    }
    return best;
  }
  sit(c) {
    const { p, cam } = this.d;
    if (c.by) return;
    c.by = 'me';
    this.chair = c;
    this.armed = false;
    p.sitOn(c);
    cam.yaw = c.yaw - 0.35;
    cam.pitch = 0.3;
    this.d.hands.stop();
    if (!this.d.s.sat) {
      this.d.s.sat = true;
      this.d.ui.toast('Kalkmak için W A S D. Oturunca robotlar sana bakmaz.');
    }
  }
  /** Get up: to the side of the chair, or behind it, wherever there is room. */
  stand() {
    const c = this.chair;
    if (!c) return;
    const { p, world } = this.d;
    this.clear();
    let spot = { x: c.x, z: c.z };
    for (const [side, back] of [
      [0.62, 0],
      [-0.62, 0],
      [0, 0.75],
      [0.6, 0.6],
      [-0.6, 0.6],
      [0.85, -0.78], // from the bench: out between the tables
      [-0.85, -0.78],
    ]) {
      const x = c.x - Math.cos(c.yaw) * side - Math.sin(c.yaw) * back,
        z = c.z + Math.sin(c.yaw) * side - Math.cos(c.yaw) * back;
      if (indoors(x, z) && !world.blocked(x, z, p.radius, c.floor + 0.3)) {
        spot = { x, z };
        break;
      }
    }
    p.mode = 'walk';
    p.teleport(spot.x, spot.z, c.yaw);
    p.pos.y = c.floor;
    this.d.grace = 1;
  }
  /** Let go of chair and laptop without moving the player. */
  clear() {
    if (this.chair?.by === 'me') this.chair.by = null;
    this.chair = null;
    this.d.p.chair = null;
    this.d.p.typing = null;
    this.out = false;
    this.k = 0;
    this.laptop.hide();
  }

  /** Runs while seated and no panel is open. Returns what E does. */
  update(walking) {
    if (!walking) this.armed = true;
    else if (this.armed) {
      this.stand();
      return null;
    }
    return this.out
      ? { text: () => 'Çalış', act: () => this.menu() }
      : { text: () => 'Bilgisayarı çıkar', act: () => this.take() };
  }
  animate(dt) {
    const want = this.out ? 1 : 0;
    if (this.k === want) return;
    this.k = clamp(this.k + Math.sign(want - this.k) * dt * 2.2, 0, 1);
    this.laptop.open(this.k * this.k * (3 - 2 * this.k));
    if (!this.k) this.laptop.hide();
    this.d.p.typing = this.k > 0.6 ? this.laptop : null;
  }
  take() {
    const c = this.chair;
    this.out = true;
    this.laptop.place(deskAt(c), c.yaw);
    this.d.cam.yaw = c.yaw - 0.95;
    this.d.cam.pitch = 0.42;
    this.d.audio.click();
    this.d.audio.step(false);
  }
  put() {
    this.out = false;
    this.d.p.typing = null;
    this.d.audio.click();
  }

  // ---- Work ---------------------------------------------------------------
  back() {
    this.d.activity = null;
    document.title = 'Mahalle';
    this.d.closePanel();
    this.armed = false;
  }
  menu() {
    const d = this.d,
      i = codeInfo(d.s.code),
      here = this.chair.work ? ' WorkInn’de %25 daha çok kod puanı kazanırsın.' : '';
    const level = i.level
      ? `Kod seviyen ${i.level}: her hack için ${codeBonus(d.s).toLocaleString('tr')} saniye daha.`
      : `Kod seviyen 0. Her seviye, hackler için ${SECONDS_PER_LEVEL.toLocaleString('tr')} saniye kazandırır.`;
    d.activity = () => {};
    d.openPanel(
      () =>
        d.ui.choose(
          'Bilgisayar',
          `${level}${i.left ? ` Sonraki seviyeye ${i.left} puan var.` : ''}${here} Gerçekten çalışmak çok daha fazlasını verir: kıvılcım, XP ve kod puanı.`,
          [
            ['Kod yaz (2 dakikalık oyun)', () => this.code()],
            ['Gerçekten çalış, 10 dk', () => this.real(10)],
            ['Gerçekten çalış, 25 dk', () => this.real(25)],
            [
              'Bilgisayarı kaldır',
              () => {
                this.put();
                this.back();
              },
            ],
          ],
          () => this.back(),
        ),
      () => this.back(),
    );
  }
  code() {
    const d = this.d;
    if (!d.spend(COST)) return this.back();
    const g = (this.game = new CodeGame({ skip: this.recent })),
      worth = sessionWorth(d.s);
    let v;
    const show = () => v.ask(g.q, g.round + 1, g.list.length),
      mark = (i) => {
        const ok = g.pick(i);
        if (ok === null) return;
        v.mark(g.q, i, ok);
        ok ? d.audio.lock(g.right) : d.audio.down();
      };
    d.openPanel(
      () => {
        v = d.ui.code(mark, () => this.back());
        show();
      },
      () => this.back(),
    );
    d.activity = (dt) => {
      const e = g.update(dt);
      v.time(g.picked === null ? g.left : null);
      if (e === 'late') {
        v.mark(g.q, -1, false);
        d.audio.down();
      } else if (e === 'next') show();
      if (e !== 'end') return;
      this.recent = [...this.recent, ...g.list.map((q) => q.id)].slice(-15);
      countSession(d.s);
      const boost = this.chair?.work;
      this.back();
      d.ui.toast(`${g.right} / ${g.list.length} doğru${worth < 1 ? '. Bugünlük yoruldun, puan azaldı' : ''}`);
      this.gain((g.right * 6 + (g.right === g.list.length ? 5 : 0)) * worth, boost);
      d.give({ xp: (5 + g.right * 5) * worth, mood: g.right });
      d.save();
    };
  }
  real(min) {
    const boost = this.chair.work;
    this.d.focus(null, min, { stop: () => this.back(), won: () => this.gain(min * 3, boost) });
  }
  gain(points, boost) {
    const d = this.d,
      r = learn(d.s, points, boost);
    if (r.gained) d.ui.toast(`+${r.gained} kod puanı`);
    if (r.levelUp) {
      d.audio.spark();
      d.ui.toast(`Kod seviyesi ${r.levelUp}: hack süren uzadı`, true);
    }
  }
}
