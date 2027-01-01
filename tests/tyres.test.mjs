import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCar } from '../src/core/tyres.js';
const car = (u = 0) => ({ u, w: 0, r: 0, steer: 0 }),
  run = (c, input, s, log) => {
    let slide = 0;
    for (let t = 0; t < s; t += 1 / 60) {
      slide = Math.max(slide, stepCar(c, input, 1 / 60));
      log?.(c, t);
    }
    return slide;
  };
const angle = (c) => Math.abs(Math.atan2(c.w, Math.abs(c.u))) * 57.3;
test('pulls away, coasts and brakes to a stop in a straight line', () => {
  const c = car();
  run(c, { gas: 1 }, 6);
  assert.ok(c.u > 13 && c.u < 17.1, `${c.u}`);
  assert.ok(Math.abs(c.w) < 1e-9);
  run(c, { brake: 1 }, 1.5);
  assert.ok(c.u < 2);
  const q = car(12);
  run(q, { hand: true }, 4);
  assert.ok(Math.abs(q.u) < 1e-9, `${q.u}`);
});
test('reverses slowly and steers while doing it', () => {
  const c = car();
  run(c, { brake: 1, turn: 1 }, 3);
  assert.ok(c.u < -3 && c.u > -5.2);
  assert.ok(c.r < 0);
});
test('holds the road in an ordinary bend, at town speed and flat out', () => {
  for (const [u, top] of [
    [10, 17],
    [16, 17],
    [24, 25],
  ]) {
    const c = car(u);
    let worst = 0;
    const s = run(c, { gas: 1, turn: 1, top }, 4, (q) => {
      worst = Math.max(worst, angle(q));
    });
    assert.ok(worst < 8, `${u}: ${worst.toFixed(1)} deg`);
    assert.ok(s < 0.3, `${s}`);
    assert.ok(c.r > 0.2);
  }
});
test('the handbrake starts a drift, throttle and steering hold it, letting go ends it', () => {
  for (const d of [1, -1])
    for (const u of [11, 16]) {
      const c = car(u);
      run(c, { turn: d, hand: true }, 0.55);
      assert.ok(angle(c) > 12, `start ${u}: ${angle(c).toFixed(1)}`);
      let low = 99,
        high = 0;
      run(c, { turn: d, gas: 1 }, 2.5, (q, t) => {
        if (t > 0.4) {
          low = Math.min(low, angle(q));
          high = Math.max(high, angle(q));
        }
      });
      assert.ok(low > 9 && high < 62, `held ${u}: ${low.toFixed(0)} to ${high.toFixed(0)} deg, ${c.u.toFixed(1)} m/s`);
      assert.ok(c.u > 4, `${c.u}`);
      run(c, { gas: 0.6 }, 1.6);
      assert.ok(angle(c) < 6, `after ${u}: ${angle(c).toFixed(1)}`);
    }
});
test('countersteer and a longer pull of the handbrake do not blow up', () => {
  const c = car(20);
  run(c, { turn: 1, hand: true }, 2);
  run(c, { turn: -1, gas: 1 }, 2);
  for (const v of Object.values(c)) assert.ok(Number.isFinite(v));
  assert.ok(Math.abs(c.r) < 3);
});

test('letting go of the keys stops it soon, and braking does not turn into reversing at once', () => {
  const back = car(-5);
  let m = 0;
  run(back, {}, 1.2, (q) => {
    m += q.u / 60;
  });
  assert.ok(Math.abs(back.u) < 0.05, `${back.u}`);
  assert.ok(m > -3, `${m}`);
  const c = car(12);
  let least = 9;
  run(c, { brake: 1 }, 1.5, (q) => {
    least = Math.min(least, q.u);
  });
  assert.ok(least > -0.1, `${least}`);
  run(c, { brake: 1 }, 1.5);
  assert.ok(c.u < -2);
});
