// The way to the goal on the car's screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoadNet } from '../src/world/roadNet.js';
import { Navi } from '../src/core/navi.js';

const road = (id, oneway, ...pts) => ({ id, name: id, cls: 'residential', oneway, pts });
// A block: south along A, then B to the left (east); C is one-way against you
const net = new RoadNet([
  road('A', false, [0, 0], [0, 100]),
  road('B', false, [0, 100], [100, 100]),
  road('C', true, [100, 0], [0, 0]),
  road('D', false, [100, 100], [100, 0]),
]);

test('follows the streets, tells the next corner and the whole length', () => {
  const r = new Navi(net).find({ x: 0, z: 10 }, { x: 60, z: 100 });
  assert.equal(r.turn.side, 'sola'); // +z is south: from south to east is a left turn
  assert.equal(r.turn.name, 'B');
  assert.ok(Math.abs(r.turn.metres - 90) < 1);
  assert.ok(Math.abs(r.metres - 150) < 1);
});

test('keeps to a one-way street where it can, and still finds a way where it cannot', () => {
  const far = new Navi(net).find({ x: 2, z: 5 }, { x: 98, z: 5 });
  assert.ok(far.metres > 250, 'went against C');
  const only = new Navi(new RoadNet([road('C', true, [100, 0], [50, 0], [0, 0])])).find({ x: 10, z: 0 }, { x: 90, z: 0 });
  assert.ok(Math.abs(only.metres - 80) < 1);
});

test('the length never falls short of the straight line, and no goal means no route', () => {
  const n = new Navi(net),
    r = n.find({ x: 0, z: 50 }, { x: 30, z: 52 });
  assert.ok(r.metres >= 30);
  n.update(1, { x: 0, z: 0 }, { x: 50, z: 100 });
  assert.ok(n.route);
  n.update(0.1, { x: 0, z: 0 }, null);
  assert.equal(n.route, null);
});
