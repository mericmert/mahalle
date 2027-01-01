import { QUESTIONS } from '../data/codeQuestions.js';
import { clamp } from '../core/mathx.js';

/** Coding skill, earned at the laptop. Every level gives a little more time for each hack. */
export const MAX_CODE = 10,
  SECONDS_PER_LEVEL = 0.5,
  FRESH_PER_DAY = 3;
export const codeNeed = (level) => 10 * level * (level + 3); // total points: 40, 100, 180, 280…
export function codeInfo(points) {
  let level = 0;
  while (level < MAX_CODE && points >= codeNeed(level + 1)) level++;
  const a = level ? codeNeed(level) : 0,
    b = codeNeed(Math.min(MAX_CODE, level + 1));
  return { level, frac: level >= MAX_CODE ? 1 : (points - a) / (b - a), left: Math.max(0, b - points) };
}
export const codeBonus = (s) => codeInfo(s.code).level * SECONDS_PER_LEVEL;

/** Add points; `boost` is for the work area. Returns what was gained and a new level, if any. */
export function learn(s, points, boost = false) {
  const was = codeInfo(s.code).level,
    gained = Math.round(points * (boost ? 1.25 : 1));
  s.code += gained;
  const now = codeInfo(s.code).level;
  return { gained, levelUp: now > was ? now : 0 };
}
/** The quick game pays fully a few times per game day, then a quarter, so it never beats real work. */
export function sessionWorth(s) {
  return s.codeDay?.day === s.day && s.codeDay.n >= FRESH_PER_DAY ? 0.25 : 1;
}
export function countSession(s) {
  s.codeDay = { day: s.day, n: s.codeDay?.day === s.day ? s.codeDay.n + 1 : 1 };
}

/** Five gaps to fill against the clock. No drawing in here. */
export class CodeGame {
  static TIME = 16;
  static ROUNDS = 5;
  static PAUSE = 1.5;
  static PAUSE_WRONG = 3.2;
  constructor({ rand = Math.random, skip = [] } = {}) {
    const pool = QUESTIONS.map((q, i) => ({ q, i, k: rand() + (skip.includes(i) ? 1 : 0) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, CodeGame.ROUNDS);
    this.list = pool.map(({ q, i }) => {
      const order = q.options.map((text, j) => ({ text, right: j === 0, k: rand() })).sort((a, b) => a.k - b.k);
      return { ...q, id: i, options: order.map((o) => o.text), answer: order.findIndex((o) => o.right) };
    });
    this.round = 0;
    this.right = 0;
    this.t = 0;
    this.picked = null;
    this.wait = 0;
    this.done = false;
  }
  get q() {
    return this.list[this.round];
  }
  get left() {
    return clamp(1 - this.t / CodeGame.TIME, 0, 1);
  }
  /** Choose option i; -1 is running out of time. Returns whether it was right, or null if it does not count. */
  pick(i) {
    if (this.done || this.picked !== null || i >= this.q.options.length) return null;
    this.picked = i;
    const ok = i === this.q.answer;
    if (ok) this.right++;
    this.wait = ok ? CodeGame.PAUSE : CodeGame.PAUSE_WRONG;
    return ok;
  }
  /** Returns 'late' when time runs out, 'next' when a new question is up, 'end' when finished. */
  update(dt) {
    if (this.done) return null;
    if (this.picked === null) {
      this.t += dt;
      if (this.t < CodeGame.TIME) return null;
      this.pick(-1);
      return 'late';
    }
    if ((this.wait -= dt) > 0) return null;
    if (this.round + 1 >= this.list.length) {
      this.done = true;
      return 'end';
    }
    this.round++;
    this.t = 0;
    this.picked = null;
    return 'next';
  }
}
