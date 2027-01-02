import { TRIALS, MEDALS } from '../data/operations.js';
import { TrialSigns } from '../world/holo.js';
import { trialOf, medalFor, finishTrial, driftPoints } from './operation.js';

export const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const showScore = (t, v) => (t.unit === 'sn' ? `${v.toFixed(1).replace('.', ',')} sn` : `${Math.round(v)} puan`);

/** Plays the time trials: drift show, lap around Brandium, hot simit. Rules in operation.js, places in data/operations.js. */
export class Trials {
  constructor(d) {
    this.d = d;
    this.signs = new TrialSigns(d.scene, TRIALS);
    this.on = null; // { t: the trial, time, i: next gate, points, wait: countdown }
    this.goal = null; // a trial the player asked to be shown on the map
    this.time = 0;
  }
  /** The trial whose start circle the player stands in, if it can be started now. */
  here() {
    if (this.on || this.d.ops.inside) return null;
    const { p, car } = this.d,
      q = p.driving ? car.pos : p.pos;
    if (p.driving && Math.abs(car.v) > 2.5) return null;
    return TRIALS.find((t) => Math.hypot(t.x - q.x, t.z - q.z) < (t.car ? 3.4 : 2) && Math.abs(q.y) < 1) ?? null;
  }
  /** What E offers in a start circle. */
  offer(t) {
    const ready = !t.car || this.d.p.driving;
    return { text: () => (ready ? `Başlat: ${t.name}` : `${t.name}: arabayla gel`), act: () => this.brief(t) };
  }
  brief(t) {
    const { d } = this,
      best = d.s.records[t.id],
      goals = t.medals.map((m, i) => `${MEDALS[i]} ${showScore(t, m)}`).join(', '),
      ready = !t.car || d.p.driving;
    d.openPanel(() =>
      d.ui.choose(
        t.name,
        `${t.text} ${goals}. ${best === undefined ? 'Henüz rekorun yok.' : `Rekorun ${showScore(t, best)}.`}`,
        ready
          ? [
              [
                'Başla',
                () => {
                  d.closePanel();
                  this.start(t.id);
                },
              ],
            ]
          : [
              [
                'Arabam nerede?',
                () => {
                  d.closePanel();
                  this.goal = t;
                  d.chat.find();
                },
              ],
            ],
        d.closePanel,
      ),
    );
  }
  start(id) {
    const t = trialOf(id);
    this.goal = null;
    this.on = { t, time: 0, i: 0, points: 0, wait: 3, beep: 4, still: 0 };
    this.signs.gates(t.points, 0, t.reach);
    this.d.car.drifted = null;
  }
  stop(why) {
    this.on = null;
    this.signs.gates(null);
    if (why) this.d.ui.toast(why, true);
  }
  /** The player's car finished a slide. */
  drifted(m, deg) {
    const { on } = this;
    if (on?.t.id !== 'drift' || on.wait > 0) return false;
    const n = driftPoints(m, deg);
    on.points += n;
    this.d.ui.toast(`+${n} puan: ${m} m, ${deg}°`);
    return true;
  }
  ranRed() {
    const { on } = this;
    if (on?.t.id !== 'lap') return;
    on.time += 5;
    this.d.ui.toast('Kırmızı ışık: +5 saniye');
  }
  update(dt, playing) {
    this.time += dt;
    this.signs.update(this.time, !!this.on || this.d.ops.inside);
    const { on, d } = this;
    if (!on || !playing) return;
    const { t } = on,
      q = d.p.driving ? d.car.pos : d.p.pos;
    if (on.wait > 0) {
      on.wait -= dt;
      const n = Math.ceil(on.wait);
      if (n < on.beep) {
        on.beep = n;
        d.audio.tone(n ? 660 : 990, n ? 660 : 990, n ? 0.12 : 0.35, 0.1, 'square');
        d.ui.toast(n ? String(n) : 'Başla!', true);
      }
      return;
    }
    on.time += dt;
    if (t.car && !d.p.driving) return this.stop('Arabadan indin, deneme bitti');
    if (t.time) {
      if (on.time < t.time) return;
      const { drift } = d.car;
      if (drift?.m > 7) on.points += driftPoints(drift.m, drift.deg);
      return this.finish(on.points);
    }
    if (on.time > t.medals[0] * 2) return this.stop('Çok geç oldu, deneme bitti');
    const [x, z] = t.points[on.i];
    if (Math.hypot(x - q.x, z - q.z) > t.reach || Math.abs(q.y) > 2) return;
    on.i++;
    d.audio.lock(Math.min(4, on.i));
    this.signs.gates(t.points, on.i, t.reach);
    if (on.i >= t.points.length) this.finish(on.time);
    else if (!t.car) d.ui.toast(`Teslim edildi: ${on.i} / ${t.points.length}`);
  }
  finish(score) {
    const { d, on } = this,
      { t } = on;
    this.stop();
    if (t.best === 'high' && score <= 0)
      return d.ui.toast('Bu sefer puan yok. Hızlan, direksiyonu kır, Boşluk’a kısaca bas.', true);
    const r = finishTrial(d.s, t.id, score);
    d.ui.toast(
      `${t.name}: ${showScore(t, score)}${r.medal ? `, ${MEDALS[r.medal - 1].toLocaleLowerCase('tr')} madalya` : ''}`,
      true,
    );
    if (r.record && r.old !== undefined) d.ui.toast(`Yeni rekor! Eskisi ${showScore(t, r.old)}`, true);
    if (r.data) d.ui.toast(`+${r.data} veri`, true);
    d.give({ xp: r.up ? 30 : r.record ? 15 : 5, mood: r.record ? 8 : 3 });
    r.record || r.up ? d.audio.spark() : d.audio.chime();
    if (r.up && r.medal === 3) d.chat.line('gold');
    d.save();
  }
  get step() {
    const { on, goal } = this;
    if (!on)
      return (
        goal && { title: goal.name, hint: goal.car ? 'Polo’yla turuncu daireye gel.' : 'Turuncu daireye gel.', target: goal }
      );
    const { t } = on;
    if (!t.points) return { title: t.name, hint: 'Hızlan, direksiyonu kır, Boşluk’a kısaca bas, gazı bırakma.', target: null };
    const [x, z] = t.points[on.i];
    return { title: t.name, hint: `Sıradaki: ${on.i + 1} / ${t.points.length}`, target: { x, z } };
  }
  get hud() {
    const { on, d } = this;
    if (!on) return null;
    const { t } = on,
      best = d.s.records[t.id],
      score = t.time ? on.points : on.time,
      medal = t.best === 'low' ? medalFor(t, on.time) : medalFor(t, on.points);
    return {
      score: t.time ? `${score} puan` : clock(score),
      left: t.time ? t.time - on.time : null,
      note: `${best === undefined ? '' : `rekor ${showScore(t, best)}, `}${t.best === 'low' ? (medal ? `şu an ${MEDALS[medal - 1].toLocaleLowerCase('tr')}` : 'madalya kaçtı') : medal < 3 ? `${MEDALS[medal].toLocaleLowerCase('tr')}: ${t.medals[medal]}` : 'altın'}`,
    };
  }
}
