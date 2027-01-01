import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOORS, MENUS } from '../src/data/mallShops.js';
import {
  UNITS,
  NODES,
  TABLES,
  BENCHES,
  KIOSK,
  LANE,
  STOREY,
  LIFT,
  ground,
  open,
  ceiling,
  unitAt,
  HALL,
} from '../src/world/mallPlan.js';
import { MODELS } from '../src/game/treats.js';

test('every side of every floor is filled exactly', () => {
  for (const fl of FLOORS)
    for (const [side, l] of [
      ['n', 72],
      ['s', 72],
      ['w', 28],
      ['e', 28],
    ]) {
      const sum = fl[side].reduce((n, q) => n + (q.gap ?? q.w), 0);
      assert.ok(Math.abs(sum - l) < 1e-6, `${fl.name} ${side}: ${sum}`);
    }
});
test('the shops of the official list are all there', () => {
  const n = (f) => UNITS.filter((u) => u.f === f && !u.empty && u.kind !== 'window').length;
  assert.deepEqual([n(-1), n(0), n(1), n(2)], [26, 36, 7, 16]); // ground floor: 38 with Laos (a stand) and Kaffee Schütz (own street door)
});
test('escalators join the floors without a step', () => {
  for (let f = -1; f < 2; f++) {
    assert.ok(Math.abs(ground(LANE.x0 + 0.01, 0.7, f * STOREY) - f * STOREY) < 0.01);
    assert.ok(Math.abs(ground(LANE.x1 - 0.01, 0.7, (f + 1) * STOREY) - (f + 1) * STOREY) < 0.01);
    let y = f * STOREY;
    for (let x = LANE.x0; x < LANE.x1 + 1; x += 0.05) {
      const g = ground(x, 0.7, y);
      assert.ok(Math.abs(g - y) < 0.1, `floor ${f}, x ${x}: ${y} to ${g}`);
      y = g;
    }
    assert.equal(y, (f + 1) * STOREY);
  }
});
test('nobody walks, sits or stands over an opening', () => {
  for (const q of [...NODES.filter((n) => n.to.length), ...BENCHES, ...KIOSK])
    assert.ok(!open(q.f, q.x, q.z), `${q.f} ${q.x} ${q.z}`);
  for (const t of TABLES) assert.ok(!open(2, t.x, t.z));
  for (let f = 0; f <= 2; f++) assert.ok(!open(f, ...LIFT.door));
});
test('visitors can reach every point from every other one', () => {
  for (const start of [0, NODES.length - 1]) {
    const seen = new Set([start]),
      q = [start];
    while (q.length) for (const n of NODES[q.pop()].to) if (!seen.has(n)) seen.add(n) && q.push(n);
    // the foot of the top floor and the head of the lowest lead nowhere
    assert.ok(NODES.every((n, i) => seen.has(i) || !n.to.length));
  }
});
test('ceilings are above heads, and what is sold can be held', () => {
  for (const q of NODES) assert.ok(ceiling(q.x, q.z, q.f * STOREY) - q.f * STOREY > 2.5);
  for (const [id, list] of Object.entries(MENUS)) for (const [m, name] of list) assert.ok(MODELS[m], `${id}: ${name} (${m})`);
  for (const u of UNITS) if (['food', 'deli', 'cafe'].includes(u.kind)) assert.ok(MENUS[u.menu], u.name);
  for (const u of UNITS) {
    const q = unitAt(u, 0, -1);
    assert.ok(Math.abs(q.x) > HALL.x || Math.abs(q.z) > HALL.z, u.name);
  }
});
