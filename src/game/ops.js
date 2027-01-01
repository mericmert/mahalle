import { dayKey } from './days.js';
import { OpSite } from '../world/holo.js';
import { planFor, perksToday, Run, bank, bestToday, reachable, layout } from './operation.js';

const KINDS = ['route', 'ring', 'tune', 'echo'];

/**
 * Plays today's operation: start it from the panel (O), walk into the circle, empty nodes, walk out to keep the data.
 * Rules and numbers are in operation.js, places in data/operations.js, looks in world/holo.js.
 */
export class Ops {
  constructor(d) {
    this.d = d;
    this.site = new OpSite(d.scene);
    this.run = null;
    this.inside = false;
    this.taken = new Set();
    this.time = 0;
  }
  get plan() {
    const today = dayKey();
    return this.cached?.day === today ? this.cached : (this.cached = planFor(today));
  }
  /** Ground plan of the site, worked out the first time it is needed. */
  places(plan) {
    if (this.made?.plan === plan) return this.made;
    const { world, net } = this.d,
      free = (x, z) => !world.blocked(x, z, 0.6, 0.35) && !net.onRoad(x, z, 0.4),
      clear = ([ax, az], [bx, bz]) => {
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
        for (let i = 0; i <= n; i++) if (!free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
        return true;
      };
    return (this.made = { plan, ...layout(plan, reachable(plan.site, free), clear) });
  }
  start() {
    const { d, plan } = this;
    this.stop();
    this.run = new Run(plan, perksToday(d.s, dayKey()));
    const { nodes } = this.places(plan);
    this.taken.clear();
    this.site.place(plan.site, nodes);
    d.chat.line('opIntro');
  }
  stop() {
    this.run = null;
    this.inside = false;
    this.site.hide();
    this.d.robots.standDown();
  }
  get distance() {
    const { site } = this.run.plan,
      p = this.d.p.pos;
    return Math.hypot(p.x - site.x, p.z - site.z);
  }
  /** The nearest node that still holds data: { i, x, z, d }, or null. */
  get node() {
    if (!this.inside) return null;
    const p = this.d.p.pos;
    let best = null;
    this.made.nodes.forEach(([x, z], i) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (!this.taken.has(i) && (!best || d < best.d)) best = { i, x, z, d };
    });
    return best;
  }
  enter() {
    const { d, run } = this,
      { robots } = d;
    this.inside = true;
    if (run.has('care') && d.s.opCare !== dayKey()) {
      d.s.opCare = dayKey();
      d.s.energy = 100;
    }
    // Robots that already patrol here count as guards
    this.locals = Math.min(
      2,
      robots.list.filter((r) => r.hostile && Math.hypot(r.x - run.plan.site.x, r.z - run.plan.site.z) < run.plan.site.R).length,
    );
    this.guard();
    d.ui.toast('İçeridesin. Dairenin dışına çıkana kadar hiçbir veri senin değil.', true);
  }
  guard() {
    const { d, run } = this,
      { loops } = this.places(run.plan);
    for (const r of d.robots.standUp(run.guards - this.locals, loops, d.p.pos, {
      pace: run.speed,
      far: run.plan.rule.range ?? 1,
    }))
      d.takeover.pulse(r.x, r.z, 5, 0xff3d2e);
  }
  hack() {
    const { d, run } = this,
      n = this.node;
    if (!n) return;
    const kind = KINDS[(n.i + (run.plan.seed % 4)) % 4];
    d.tune(
      `Veri küpü: ${run.next} veri`,
      run.layers,
      0.02,
      (won, left) => {
        if (this.run !== run || run.over) return;
        if (!won) return d.failed(left);
        const v = run.take();
        this.taken.add(n.i);
        d.takeover.pulse(n.x, n.z, 10);
        d.give({ xp: 8 });
        d.robots.noise(n.x, n.z, 16);
        this.guard();
        d.ui.toast(
          run.next
            ? `+${v} veri. Sıradaki küpte ${run.next} var, ama robotlar uyanıyor.`
            : `+${v} veri. Hepsini aldın, şimdi çık!`,
          true,
        );
        if (run.taken === 4) d.chat.line('opMore');
      },
      kind,
    );
  }
  /** playing: false while a menu is open, when the robots stand still too. */
  update(dt, playing) {
    this.time += dt;
    const { run, d } = this;
    if (!run) return;
    this.site.update(this.time, this.taken);
    if (!playing) return;
    const out = this.distance,
      { R } = run.plan.site;
    if (!this.inside) {
      if (out < R - 1 && d.p.pos.y > -1 && d.p.pos.y < 5) this.enter();
      return;
    }
    if (run.tick(dt) === 'late') {
      d.abort?.();
      d.ui.toast('Süre bitti. Çantandaki veri silindi, istersen yeniden dene (O).', true);
      d.audio.down();
      return this.stop();
    }
    if (out < R + 1) return;
    if (!run.bag) {
      // Walked out with nothing: the operation waits for you
      this.inside = false;
      run.t = 0;
      d.robots.standDown();
      return;
    }
    run.over = 'banked';
    this.keep(run.bag);
    d.chat.line('opBank');
    this.stop();
  }
  keep(bag) {
    const { d } = this,
      first = !bestToday(d.s, dayKey()),
      { pays, record } = bank(d.s, bag, dayKey());
    d.audio.spark();
    d.ui.toast(
      pays ? `+${pays} veri hesabında` : `Çantan ${bag} veri. Bugünkü en iyin ${d.s.opBest}, o yüzden yeni veri yazılmadı.`,
      true,
    );
    if (record) d.ui.toast('Yeni rekorun', true);
    d.give({ xp: first ? 40 : 10, mood: first ? 10 : 2 });
    if (first) d.ui.toast('Bugünlük iş tamam. Şimdi gerçekten bir şey yap, sonra J ile işaretle.');
    d.save();
  }
  /** Called when a robot caught the player and no shield was left. */
  caught() {
    const { run, d } = this;
    if (!run || !this.inside) return;
    const had = run.bag,
      kept = run.caught();
    if (kept) this.keep(kept);
    if (had) d.ui.toast(kept ? `Yakalandın. Çantanın yarısı kaldı.` : `Yakalandın. Çantandaki ${had} veri gitti.`, true);
    this.stop();
    return had > 0;
  }
  // ---- What the HUD shows -------------------------------------------------
  get step() {
    const { run } = this;
    if (!run) return null;
    const { site, rule } = run.plan,
      title = `Operasyon: ${site.name}`;
    if (!this.inside) return { title, hint: `${rule.name}. ${rule.text} Kırmızı daireye gir.`, target: { x: site.x, z: site.z } };
    const n = this.node;
    return {
      title,
      hint: !n
        ? 'Küpler boş. Daireden çık, veri senin olsun.'
        : run.bag
          ? 'Kaçmak için daireden çık. Ya da bir küp daha.'
          : 'Kırmızı küplerden veri al. Her biri öncekinden değerli.',
      target: rule.dark ? null : n,
    };
  }
  get hud() {
    const { run } = this;
    if (!run || !this.inside) return null;
    return { bag: run.bag, next: run.next, alarm: run.guards, left: run.left };
  }
  blips() {
    if (!this.run) return [];
    const { x, z, R } = this.run.plan.site,
      edge = { x, z, R }; // drawn as a circle
    if (!this.inside || this.run.plan.rule.dark) return [edge];
    return [edge, ...this.made.nodes.filter((_, i) => !this.taken.has(i)).map(([x, z]) => ({ x, z, color: '#ff3d2e' }))];
  }
}
