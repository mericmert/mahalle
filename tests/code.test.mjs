import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { QUESTIONS } from '../src/data/codeQuestions.js';
import { CodeGame, codeInfo, codeNeed, learn, sessionWorth, countSession, MAX_CODE } from '../src/game/code.js';
import { freshState, loadState } from '../src/game/state.js';
import { hackTime } from '../src/game/hack.js';
const run = (src) => {
  try {
    return JSON.parse(JSON.stringify(vm.runInNewContext(src)) ?? 'null');
  } catch {
    return 'ERROR';
  }
};
test('every question has one gap, four different options, and only the first gives the asked result', () => {
  for (const q of QUESTIONS) {
    assert.equal(q.code.split('___').length, 2, q.code);
    assert.equal(new Set(q.options).size, 4, q.code);
    if (!('check' in q)) continue;
    q.options.forEach((o, i) => {
      const out = run(q.code.replace('___', () => o));
      i === 0 ? assert.deepEqual(out, q.check, q.code) : assert.notDeepEqual(out, q.check, `${q.code} also works with ${o}`);
    });
  }
});
test('a session asks five different questions, marks answers and ends', () => {
  const g = new CodeGame();
  assert.equal(new Set(g.list.map((q) => q.id)).size, 5);
  let n = 0,
    e;
  for (let i = 0; i < 5; i++) {
    assert.equal(g.pick(i < 3 ? g.q.answer : (g.q.answer + 1) % 4), i < 3);
    assert.equal(g.pick(0), null);
    do e = g.update(0.1);
    while (e === null && ++n < 999);
  }
  assert.equal(e, 'end');
  assert.equal(g.right, 3);
  const late = new CodeGame();
  let r;
  do r = late.update(0.5);
  while (!r);
  assert.equal(r, 'late');
  assert.equal(late.right, 0);
});
test('coding skill lengthens hacks, is capped, and quick sessions wear off within a day', () => {
  const s = freshState(),
    was = hackTime(s, 2);
  assert.equal(learn(s, 40).levelUp, 1);
  assert.equal(hackTime(s, 2), was + 0.5);
  assert.equal(learn(s, 40, true).gained, 50);
  learn(s, 1e5);
  assert.equal(codeInfo(s.code).level, MAX_CODE);
  assert.ok(codeNeed(2) > codeNeed(1));
  assert.equal(sessionWorth(s), 1);
  for (let i = 0; i < 3; i++) countSession(s);
  assert.equal(sessionWorth(s), 0.25);
  s.day++;
  assert.equal(sessionWorth(s), 1);
  assert.equal(loadState(JSON.stringify({ v: 3, habits: [], xp: 5 })).code, 0);
});
