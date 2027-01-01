/**
 * Rules for eating and drinking, as plain data so they can be tested and saved.
 * Drinks are held in the right hand (X), food in the left (V), so tea and simit go together.
 * Names, portions and the energy they give are invented for play.
 */
const drink = (bites, hot = 0) => ({ hand: 'R', bites, hot }),
  food = (bites) => ({ hand: 'L', bites, hot: 0 });
export const MODELS = {
  tea: drink(5, 30),
  espresso: drink(3, 20),
  turk: drink(4, 30),
  mug: drink(6, 30),
  paper: drink(6, 40),
  ice: drink(6),
  milk: drink(6),
  lemon: drink(6),
  water: drink(4),
  simit: food(6),
  kruvasan: food(5),
  cheesecake: food(5),
  toast: food(5),
  cola: drink(6),
  burger: food(6),
  wrap: food(6),
  chicken: food(5),
  slice: food(5),
  kumpir: food(6),
  cone: food(6),
  corn: food(6),
  bowl: food(6),
};
/** Something to hold: what it looks like, how much is left, and what the whole of it gives. */
export function treat(model, name, { energy = 0, mood = 0, xp = 0, tone = null } = {}) {
  const m = MODELS[model];
  return { model, name, tone, left: m.bites, of: m.bites, heat: m.hot, energy, mood, xp };
}
export const handOf = (t) => MODELS[t.model].hand;
/** One sip or bite. The shares are whole numbers that add up to exactly what the item promised; XP comes with the last one. */
export function bite(t) {
  if (!t || t.left <= 0) return null;
  const n = t.of - t.left,
    share = (v) => Math.round((v * (n + 1)) / t.of) - Math.round((v * n) / t.of);
  t.left--;
  return { energy: share(t.energy), mood: share(t.mood), xp: t.left ? 0 : t.xp, done: !t.left };
}
/** Saved hands, or empty ones if the save is old or damaged. */
export function savedHands(h) {
  const ok = (t, side) =>
    t && MODELS[t.model]?.hand === side && t.left > 0 && t.left <= t.of && typeof t.name === 'string' ? t : null;
  return { R: ok(h?.R, 'R'), L: ok(h?.L, 'L') };
}
