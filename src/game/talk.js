import { PEOPLE, MENU, YES, SUGAR, FUEL, CARD, CODES, codeLine, timeLine } from '../data/dialogue.js';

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
 * One conversation. `open()` and `reply(text)` return { lines, options, act, item, litres, end, code, said, stamp }.
 * said: what the player says instead of what was typed; stamp: a code was given, so the coffee counts on the card.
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
    this.card = null; // { item, code }: a coffee that waits for the code from the app
    this.shown = (foot && this.p.firstFoot) || this.p.first;
    this.topics = [...this.p.topics, ...(this.p.menu ? MENU : [])];
  }
  get options() {
    if (this.card) return CARD.options.map((q) => q.ask);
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
    const answer = this.card && this.withCode(text);
    if (answer) return answer;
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
  /** A coffee is made once the question about the app is answered, everything else at once. */
  order(m) {
    const first = this.greeted ? [] : ((this.greeted = true), [this.yes()]);
    if (!m.coffee) return this.make(m, first);
    this.card = { item: m, code: this.pick(CODES) };
    return { lines: [...first, this.pick(CARD.ask)], options: this.options };
  }
  make(m, first) {
    this.card = null;
    this.shown = this.p.first;
    return { lines: [...first, this.pick(m.says)], options: this.options, act: 'order', item: m };
  }
  /** The answer to "do you have the app?", or null if the player is talking about something else. */
  withCode(text) {
    const { item, code } = this.card,
      digits = text.replace(/\D/g, '');
    if (digits === code) return { ...this.make(item, [this.pick(CARD.ok)]), said: codeLine(code), stamp: true };
    if (digits.length > 2) return { lines: [this.pick(CARD.wrong)], options: this.options };
    const q = CARD.options.find((o) => o.ask === text) ?? best(text, [...CARD.options, ...this.topics]);
    if (q?.id === 'app') return { lines: [], options: this.options, act: 'app', code };
    if (q?.id === 'none') return this.make(item, [this.pick(CARD.none)]);
    if (!q) return { lines: [this.pick(CARD.ask)], options: this.options };
    if (q.want || q.act) this.card = null; // something else instead
    return null;
  }
  fill(litres) {
    return { lines: [FUEL.ok], options: this.options, act: 'fuel', litres };
  }
}
