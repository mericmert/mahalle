import { PEOPLE, MENU, YES, SUGAR, FUEL, timeLine } from '../data/dialogue.js';

/** Lower case without Turkish accents, so "Buzlu AMERİCANO" and "buzlu americano" match. */
export const norm = (t) =>
  t
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const score = (words, key) => {
  const k = key.split(' ');
  return k.every((q) => words.some((w) => (q.length < 3 ? w === q : w.startsWith(q)))) ? key.length : 0;
};
export function best(text, list) {
  const words = norm(text).split(' ');
  let top = null,
    n = 0;
  for (const q of list)
    for (const key of q.keys) {
      const s = score(words, key);
      if (s > n) {
        n = s;
        top = q;
      }
    }
  return top;
}
export const partOf = (hour) => (hour >= 5 && hour < 11 ? 0 : hour >= 11 && hour < 18 ? 1 : 2);

const left = new WeakMap();
/** One line out of a list, in a new order each time round: none comes back before all were heard, or twice running. */
export function fresh(list) {
  let q = left.get(list);
  if (!q?.rest.length) {
    const rest = list.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]);
    q = { rest: rest.map(([, t]) => t), last: q?.last };
    if (q.rest.length > 1 && q.rest.at(-1) === q.last) q.rest.unshift(q.rest.pop());
    left.set(list, q);
  }
  return (q.last = q.rest.pop());
}

/**
 * One conversation. `open()` and `reply(text)` return { lines, options, act, item, litres, end }.
 * No screen or sound in here; the director carries out what comes back.
 */
export class Talk {
  constructor(id, { hour = 12, foot = false, who = null, pick = fresh } = {}) {
    this.p = PEOPLE[id];
    this.hour = hour;
    this.who = who; // the character from data/people.js, with their own answers
    this.asked = new Set();
    this.foot = foot;
    this.pick = pick;
    this.greeted = false;
    this.wait = null;
    this.shown = (foot && this.p.firstFoot) || this.p.first;
    this.topics = [...this.p.topics, ...(this.p.menu ? MENU : [])];
  }
  get options() {
    return this.wait
      ? SUGAR.options.map(([t]) => t)
      : this.shown.map((id) => this.topics.find((q) => q.id === id)).map((q) => q.want ?? q.ask);
  }
  open() {
    const hello = this.who?.hello ?? (this.foot && this.p.helloFoot ? this.p.helloFoot : this.p.hello)[partOf(this.hour)];
    return {
      lines: [Array.isArray(hello) ? this.pick(hello) : hello],
      options: this.options,
    };
  }
  reply(text) {
    if (this.wait) {
      const m = this.wait,
        sweet = best(
          text,
          SUGAR.options.map(([t, keys]) => ({ t, keys })),
        ),
        other = best(text, this.topics);
      this.wait = null;
      if (sweet || !other) return this.order(m);
    }
    const exact = this.topics.find((q) => (q.want ?? q.ask) === text),
      litres = !this.p.menu && this.p === PEOPLE.pump && !this.foot ? Number((norm(text).match(/\b(\d{1,2})\b/) ?? [])[1]) : 0;
    const q = exact ?? best(text, this.topics);
    if (litres && q?.id !== 'diesel') return this.fill(litres);
    if (!q) return { lines: [this.who?.lost ?? this.pick(this.p.lost)], options: this.options };
    if (q.want)
      return q.ask
        ? ((this.wait = q),
          { lines: this.greeted ? [SUGAR.ask] : ((this.greeted = true), [this.yes(), SUGAR.ask]), options: this.options })
        : this.order(q);
    if (q.fuel) return this.foot ? { lines: [this.p.helloFoot[partOf(this.hour)]], options: this.options } : this.fill(q.fuel);
    if (q.options) this.shown = [...q.options, 'bye'];
    return { lines: this.answer(q), options: this.options, act: q.act, end: !!q.end };
  }
  /** What this person says to a topic; asked again in the same talk, they notice. */
  answer(q) {
    const { who } = this,
      own = who?.[q.id];
    if (q.any) return [this.pick(own ?? q.say)];
    if (who?.again && q.ask && !q.end && this.asked.has(q.id)) return [who.again];
    this.asked.add(q.id);
    if (q.act === 'time') return [own, timeLine(this.hour)].filter(Boolean);
    return own ? [own] : q.say;
  }
  yes() {
    return this.pick(YES);
  }
  order(m) {
    this.shown = this.p.first;
    return {
      lines: this.greeted ? [this.pick(m.says)] : ((this.greeted = true), [this.yes(), this.pick(m.says)]),
      options: this.options,
      act: 'order',
      item: m,
    };
  }
  fill(litres) {
    return { lines: [FUEL.ok], options: this.options, act: 'fuel', litres };
  }
}
