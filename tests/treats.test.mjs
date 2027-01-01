import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODELS, treat, bite, savedHands, handOf } from '../src/game/treats.js';
import { MENU } from '../src/data/dialogue.js';
import { freshState, loadState } from '../src/game/state.js';
test('everything on the menu can be drunk or eaten, and gives exactly what it promises', () => {
  for (const m of [
    ...MENU,
    { model: 'tea', name: 'Çay', energy: 57, mood: 4 },
    { model: 'simit', name: 'Simit', energy: 22, mood: 8 },
    { model: 'toast', name: 'Kaşarlı tost', energy: 22, mood: 6 },
    { model: 'water', name: 'Su', energy: 5, mood: 3 },
  ]) {
    assert.ok(MODELS[m.model], m.name);
    const t = treat(m.model, m.name, { ...m, xp: 10 });
    let e = 0,
      k = 0,
      x = 0,
      n = 0,
      r;
    while ((r = bite(t))) {
      assert.ok(r.energy >= 0);
      e += r.energy;
      k += r.mood;
      x += r.xp;
      n++;
      assert.equal(r.done, n === t.of);
    }
    assert.deepEqual([e, k, x, n], [m.energy, m.mood, 10, t.of], m.name);
  }
});
test('drinks and food use different hands', () => {
  assert.equal(handOf(treat('tea', 'Çay')), 'R');
  assert.equal(handOf(treat('simit', 'Simit')), 'L');
  for (const m of MENU) assert.equal(handOf(treat(m.model, m.name)), ['cheesecake', 'kruvasan'].includes(m.id) ? 'L' : 'R');
});
test('a half-finished drink survives saving; damaged ones are dropped', () => {
  const s = freshState(),
    t = treat('ice', 'Ice Americano', { energy: 42 });
  bite(t);
  s.hands = { R: t, L: null };
  assert.deepEqual(savedHands(loadState(JSON.stringify(s)).hands).R, t);
  assert.deepEqual(savedHands(undefined), { R: null, L: null });
  assert.deepEqual(
    savedHands({ R: { model: 'simit', left: 2, of: 6, name: 'x' }, L: { model: 'nope', left: 1, of: 2, name: 'x' } }),
    { R: null, L: null },
  );
  const old = { ...freshState() };
  delete old.hands;
  assert.equal(loadState(JSON.stringify(old)).hands, null);
});
