import test from 'node:test';
import assert from 'node:assert/strict';
import { stride, sole, bob, leg, arm } from '../src/actors/gait.js';
const SPEEDS = [0.6, 1.2, 1.75, 2.4, 3.1, 4, 5, 6.4, 8.5];

test('a foot on the ground stays where it landed', () => {
  for (const v of SPEEDS) {
    const g = stride(v);
    for (let i = 20; i <= 100; i++) {
      const u = (g.down * i) / 100.01,
        s = sole(g, u);
      // the body moves on by 2 steps per cycle, so the foot must move back by just as much
      assert.ok(Math.abs(s.ball[0] + 2 * g.step * u - g.front) < 0.03, `slides at ${v} m/s, ${u}`);
      assert.ok(Math.abs(Math.min(s.ball[1], s.heel[1])) < 0.03, `off the ground at ${v} m/s, ${u}`);
    }
  }
});
test('the other foot swings past above the ground, without a jump anywhere', () => {
  for (const v of SPEEDS) {
    const g = stride(v);
    let a = sole(g, 0);
    for (let i = 1; i <= 400; i++) {
      const s = sole(g, i / 400);
      assert.ok(Math.min(s.ball[1], s.heel[1]) > -0.025, `through the ground at ${v} m/s, ${i / 400}`);
      for (const k of ['thigh', 'knee', 'foot']) assert.ok(Math.abs(s[k] - a[k]) < 0.12, `${k} jumps at ${v} m/s, ${i / 400}`);
      assert.ok(s.knee > -0.09, `knee bends backwards at ${v} m/s, ${i / 400}`);
      a = s;
    }
  }
});
test('walking keeps a foot down, running has both in the air', () => {
  assert.equal(stride(1.3).air, 0);
  assert.ok(stride(6.4).air > 0.2);
  const g = stride(6.4);
  assert.ok(bob(g, g.down / 2) < bob(g, (g.down + 0.5) / 2) - 0.05, 'lowest on one leg, highest in flight');
  assert.ok(leg(g, 0.45, {}).knee > 1.6, 'the heel comes up behind');
});

test('a runner drives the elbow back and keeps the hands on their own side', () => {
  for (const v of [3.1, 4.5, 6.4, 8.5]) {
    const g = stride(v),
      hand = (u) => {
        const o = arm(g, u, {}),
          fore = o.swing + o.bend; // both seen from straight down, forward positive
        return {
          ...o,
          z: 0.26 * Math.sin(o.swing) + 0.28 * Math.sin(fore),
          y: -0.26 * Math.cos(o.swing) - 0.28 * Math.cos(fore),
        };
      },
      all = Array.from({ length: 100 }, (_, i) => hand(i / 100)),
      front = all.reduce((a, b) => (b.z > a.z ? b : a)),
      back = all.reduce((a, b) => (b.z < a.z ? b : a));
    assert.ok(back.swing < -0.4, `elbow goes well behind the back at ${v}`);
    assert.ok(back.z > -0.12 && back.z < 0.16, `hand comes back to the hip at ${v}: ${back.z}`);
    assert.ok(front.y > -0.25 && front.y < 0, `hand comes up to the chest at ${v}: ${front.y}`);
    for (const o of all) assert.ok(o.bend > 1.05 && o.bend < 1.95 && o.turn < 0.32, `elbow about square at ${v}: ${o.bend}`);
    all.forEach((o, i) =>
      assert.ok(Math.abs(o.bend - all.at(i - 1).bend) < 0.05 && Math.abs(o.swing - all.at(i - 1).swing) < 0.08),
    );
  }
  const w = stride(1.3);
  for (let u = 0; u < 1; u += 0.05) assert.ok(arm(w, u, {}).bend < 0.5, 'arms hang loose in a walk');
});
