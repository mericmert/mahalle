import { UPGRADES } from '../data/takeover.js';
import { SHOP, TRIALS, MEDALS, PERKS, PLANTERS } from '../data/operations.js';
import { KINDS } from './powers.js';
import { dayKey } from './days.js';
import { has, buyUpgrade } from './hack.js';
import { buy, wear, wearing, owns, canBuy, plant, perksToday, fullBag, bestToday, medalFor, trialOf } from './operation.js';
import { showScore } from './trials.js';

/** Methods of the Director: what the panels K (upgrades and shop) and O (operation and trials) show and do. */
export const market = {
  /** Make the world match what has been bought. */
  applyLooks() {
    const { s } = this;
    this.polo.dress(wearing(s, 'paint').color, wearing(s, 'rim').color);
    this.home.refresh();
    this.revival.show(s);
  },
  openDeck() {
    this.openPanel(() => this.ui.deck(this.s, this.deckApi()));
  },
  deckApi() {
    const s = this.s,
      done = (text) => {
        this.audio.spark();
        this.ui.toast(text, true);
        this.applyLooks();
        this.save();
        return true;
      };
    return {
      list: UPGRADES,
      shop: SHOP,
      planters: PLANTERS,
      close: this.closePanel,
      has: (id) => has(s, id),
      owns: (id) => owns(s, id),
      can: (q) => canBuy(s, q),
      worn: (q) => q.group !== 'home' && wearing(s, q.group).id === q.id,
      buy: (id) => {
        if (!buyUpgrade(s, id)) return false;
        this.audio.spark();
        this.ui.toast(`${UPGRADES.find((u) => u.id === id).name} kuruldu`, true);
        this.event('upgrade');
        return true;
      },
      take: (q) => buy(s, q.id) && done(`${q.name} artık senin`),
      wear: (q) => wear(s, q.id) && done(`Polo: ${q.name}`),
      plant: () => plant(s) && done(`${s.planted}. saksı çiçek açtı`),
    };
  },
  openOps() {
    this.openPanel(() => this.ui.ops(this.opsApi()));
  },
  opsApi() {
    const s = this.s,
      day = dayKey(),
      { plan, run } = this.ops,
      mine = perksToday(s, day);
    return {
      name: plan.name,
      rule: plan.rule.text,
      loot: plan.rule.loot,
      running: !!run,
      best: bestToday(s, day),
      full: fullBag(plan),
      record: s.opRecord,
      data: s.data,
      perks: KINDS.map((k) => ({ on: mine.includes(k.id), label: k.label, text: PERKS[k.id] })),
      start: () => {
        this.closePanel();
        if (this.home.in) this.home.leave();
        this.trials.stop();
        this.ops.start();
      },
      quit: () => {
        this.closePanel();
        this.ops.stop();
        this.ui.toast('Operasyon bırakıldı');
      },
      trials: TRIALS.map((t) => {
        const r = s.records[t.id],
          m = r === undefined ? 0 : medalFor(trialOf(t.id), r);
        return {
          name: t.name,
          car: !!t.car,
          record: r === undefined ? 'Rekor yok' : `Rekor ${showScore(t, r)}`,
          medal: m,
          next: m < 3 ? `${MEDALS[m]}: ${showScore(t, t.medals[m])}` : 'Üç madalya da senin',
          show: () => {
            this.closePanel();
            this.trials.goal = t;
            this.ui.toast(`${t.name}: turuncu ışığa git`);
          },
        };
      }),
      log: () => {
        this.closePanel();
        this.openPanel(() => this.ui.log(s, this.logApi()));
      },
      close: this.closePanel,
    };
  },
};
