import { dayKey, prevDay } from './days.js';
import { NAME } from '../data/dialogue.js';
import { guessKind, addDeed, dropDeed, deedsFromStreaks } from './powers.js';
export { dayKey };

/**
 * All progress lives here as plain data, with no rendering or DOM, so it can be
 * unit-tested, saved, and later synced with a real habit source.
 */
const bound = (v) => Math.min(100, Math.max(0, v));
export const SAVE_VERSION = 3;
export const MAX_HABITS = 8;

/** PLACEHOLDER habits. They are examples, not facts about the player. */
export const EXAMPLE_HABITS = ['Bir bardak su iç', '10 dakika yürü', 'Birkaç sayfa oku'];
const OLD_EXAMPLES = ['Drink a glass of water', 'Walk for 10 minutes', 'Read a few pages'];
/** Saves from before the Turkish version: untouched example habits are translated, and the player gets a name. */
function localise(s) {
  for (const h of s.habits) {
    const i = h.example ? OLD_EXAMPLES.indexOf(h.text) : -1;
    if (i >= 0) h.text = EXAMPLE_HABITS[i];
  }
  s.handle ||= NAME;
  return s;
}

export function freshState() {
  return {
    v: SAVE_VERSION,
    xp: 0,
    sparks: 0,
    energy: 45,
    mood: 40,
    steps: 0,
    hour: 18.2,
    day: 1,
    story: 0,
    storyDone: false,
    scooter: false,
    carrying: false,
    car: null,
    drove: false,
    fuel: 14,
    merc: { won: false, at: null, fuel: 26 }, // the car from the mall: where it stands, once it is yours
    radio: 0, // station in the car, 0 for off: nothing is fetched from the internet before you choose one
    view: 0, // camera while driving, see VIEWS
    carplay: 0, // page on the car's screen, see PAGES
    orders: 0,
    stamps: 0, // coffees on the card in the café's app, 0 to 9
    treatDay: null,
    simitDay: null,
    hands: null,
    treats: 0,
    handle: NAME,
    hero: { woman: false, blonde: false }, // how the player looks, chosen on the title screen
    trace: 0,
    shields: 0,
    upgrades: [],
    turned: [],
    freed: [],
    coreDown: false,
    raidDay: null,
    caught: 0,
    cats: [],
    catDay: {},
    pours: 0,
    bestPour: 0,
    focusMinutes: 0,
    deliveries: 0,
    habits: EXAMPLE_HABITS.map((text, i) => ({
      id: `h${i + 1}`,
      text,
      kind: guessKind(text),
      streak: 0,
      last: null,
      example: true,
    })),
    deeds: [],
    code: 0,
    codeDay: null,
    sat: false,
    care: {}, // game day of the last shower, wash and watering at home
    data: 0, // won in operations and trials, spent in the shop
    opDay: null,
    opBest: 0, // today's best bag
    opRecord: 0,
    opRuns: 0,
    opCare: null, // day the energy advantage was used
    records: {}, // trial id: best score
    owned: [],
    look: {}, // paint and rims on the Polo
    planted: 0, // flower boxes in the street
    mall: { seen: false, screens: [], arcade: 0, plays: 0 }, // ZİFİR's screens you took over, levels won in the arcade
    tapDay: null,
    tapped: [], // cameras and depots hacked on tapDay
    nextHabit: EXAMPLE_HABITS.length + 1,
  };
}

/** Can this text be read as a saved game? */
export function readable(json) {
  try {
    const s = JSON.parse(json);
    return !!s && Array.isArray(s.habits) && s.v >= 1 && s.v <= SAVE_VERSION;
  } catch {
    return false;
  }
}
/** Replace values of the wrong type or outside their range, so a damaged save can never break the game. */
function repair(s) {
  const fresh = freshState();
  for (const [k, v] of Object.entries(fresh)) {
    if (typeof v === 'number' && !Number.isFinite(s[k])) s[k] = v;
    else if (typeof v === 'boolean') s[k] = !!s[k];
    else if (Array.isArray(v) && !Array.isArray(s[k])) s[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v) && (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])))
      s[k] = v;
  }
  for (const k of ['energy', 'mood', 'trace']) s[k] = bound(s[k]);
  for (const k of ['xp', 'sparks', 'shields', 'story', 'code', 'fuel', 'steps', 'day', 'data', 'opBest', 'opRecord', 'planted'])
    s[k] = Math.max(0, s[k]);
  for (const [k, v] of Object.entries(s.records)) if (!Number.isFinite(v)) delete s.records[k];
  s.mall = {
    seen: !!s.mall.seen,
    screens: Array.isArray(s.mall.screens) ? [...new Set(s.mall.screens)] : [],
    arcade: Math.max(0, s.mall.arcade | 0),
    plays: Math.max(0, s.mall.plays | 0),
  };
  s.hero = { woman: s.hero.woman === true, blonde: s.hero.blonde === true };
  s.hour = ((s.hour % 24) + 24) % 24;
  s.habits = s.habits.filter((h) => h && typeof h.text === 'string').slice(0, MAX_HABITS);
  const placed = (q) => (q && ['x', 'z', 'yaw'].every((k) => Number.isFinite(q[k])) ? q : null);
  s.car = placed(s.car);
  s.merc = { won: s.merc.won === true, at: placed(s.merc.at), fuel: Number.isFinite(s.merc.fuel) ? Math.max(0, s.merc.fuel) : 26 };
  for (const [k, most] of Object.entries({ radio: 5, view: 4, carplay: 3, stamps: 9 })) s[k] = Math.min(most, Math.max(0, Math.floor(s[k])));
  return s;
}

export function loadState(json) {
  return repair(read(json));
}
function read(json) {
  try {
    const s = JSON.parse(json);
    if (!s || !Array.isArray(s.habits)) return freshState();
    if (s.v === 1) return localise(migrate2(migrate1(s)));
    if (s.v === 2) return localise(migrate2(s));
    return s.v === SAVE_VERSION ? localise({ ...freshState(), ...s }) : freshState();
  } catch {
    return freshState();
  }
}

/**
 * v1 was the peaceful morning. Habits, streaks, level, cats and scooter carry over; the
 * first two story steps are shared. The scooter used to cost a spark, so that is refunded.
 */
function migrate1(s) {
  return {
    ...freshState(),
    ...s,
    v: SAVE_VERSION,
    story: Math.min(s.story ?? 0, 2),
    storyDone: false,
    carrying: false,
    sparks: (s.sparks ?? 0) + (s.scooter ? 1 : 0),
    hour: 18.2,
  };
}

/** v3 gave habits a kind that feeds a power. Streaks turn into the powers they would have earned. */
function migrate2(s) {
  const habits = s.habits.map((h) => ({ ...h, kind: guessKind(h.text) }));
  return { ...freshState(), ...s, v: SAVE_VERSION, habits, deeds: deedsFromStreaks(habits) };
}

export const xpForLevel = (l) => 50 * l * (l - 1); // 0, 100, 300, 600…
export function levelInfo(xp) {
  let l = 1;
  while (xp >= xpForLevel(l + 1)) l++;
  const a = xpForLevel(l),
    b = xpForLevel(l + 1);
  return { level: l, into: xp - a, need: b - a, frac: (xp - a) / (b - a) };
}

/** Good mood gives up to +25% XP. */
export const moodBonus = (s) => 1 + 0.25 * (s.mood / 100);

export function reward(s, { xp = 0, energy = 0, mood = 0, sparks = 0 }) {
  const before = levelInfo(s.xp).level,
    gained = Math.round(xp * moodBonus(s));
  s.xp += gained;
  s.energy = bound(s.energy + energy);
  s.mood = bound(s.mood + mood);
  s.sparks += sparks;
  const after = levelInfo(s.xp).level;
  return { xp: gained, energy, mood, sparks, levelUp: after > before ? after : 0 };
}

export function spendSpark(s, n = 1) {
  if (s.sparks < n) return false;
  s.sparks -= n;
  return true;
}

// ---- Life log: the bridge from real actions to the game -------------------

export const doneToday = (h, today) => h.last === today;
/** A streak survives until a full calendar day has been missed. */
export const liveStreak = (h, today) => (h.last === today || h.last === prevDay(today) ? h.streak : 0);

export function completeHabit(s, id, today = dayKey()) {
  const h = s.habits.find((x) => x.id === id);
  if (!h || doneToday(h, today)) return null;
  h.undo = { streak: h.streak, last: h.last };
  h.streak = h.last === prevDay(today) ? h.streak + 1 : 1;
  h.last = today;
  addDeed(s, id, h.kind, today);
  s.shields = Math.min(MAX_HABITS, s.shields + 1);
  const r = reward(s, { xp: 25 + Math.min(h.streak, 7) * 5, mood: 6, sparks: 1 });
  h.undo.xp = r.xp;
  return r;
}

/** Undo a mis-click the same day, unless its spark was already spent. */
export function undoHabit(s, id, today = dayKey()) {
  const h = s.habits.find((x) => x.id === id);
  if (!h || !doneToday(h, today) || !h.undo || s.sparks < 1) return false;
  s.sparks -= 1;
  s.shields = Math.max(0, s.shields - 1);
  s.xp = Math.max(0, s.xp - h.undo.xp);
  s.mood = bound(s.mood - 6);
  h.streak = h.undo.streak;
  h.last = h.undo.last;
  delete h.undo;
  dropDeed(s, id, today);
  return true;
}

export function addHabit(s, text) {
  text = text.trim().slice(0, 60);
  if (!text || s.habits.length >= MAX_HABITS) return null;
  const h = { id: `h${s.nextHabit++}`, text, kind: guessKind(text), streak: 0, last: null };
  s.habits.push(h);
  return h;
}
/** Renaming guesses the kind again unless the player chose it. Days already logged stay as they were. */
export function renameHabit(s, id, text) {
  const h = s.habits.find((x) => x.id === id);
  text = text.trim().slice(0, 60);
  if (!h || !text || text === h.text) return false;
  h.text = text;
  delete h.example;
  if (!h.picked) h.kind = guessKind(text);
  return true;
}
export function removeHabit(s, id) {
  s.habits = s.habits.filter((h) => h.id !== id);
}
