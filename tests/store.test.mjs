import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/core/store.js';
import { freshState, loadState, readable } from '../src/game/state.js';
import { Rescue } from '../src/core/rescue.js';
const box = (o = {}) => ({
  o,
  getItem: (k) => o[k] ?? null,
  setItem: (k, v) => {
    o[k] = String(v);
  },
  removeItem: (k) => {
    delete o[k];
  },
});
test('a damaged save falls back to the backup of the last session', () => {
  const b = box(),
    a = new Store('k', undefined, b),
    s = a.load();
  s.xp = 500;
  a.save(s);
  new Store('k', undefined, b).load(); // second session makes the backup
  b.o.k = b.o.k.slice(0, 60);
  const c = new Store('k', undefined, b),
    t = c.load();
  assert.equal(t.xp, 500);
  assert.ok(c.restored);
  assert.ok(b.o['k.broken']);
  assert.equal(readable('{"v":3}'), false);
  assert.equal(readable(null), false);
});
test('wrong values in a save are repaired, good ones stay', () => {
  const s = loadState(
    JSON.stringify({
      ...freshState(),
      energy: 900,
      hour: 31,
      xp: 768,
      sparks: null,
      cats: 'x',
      fuel: -4,
      car: { x: 1 },
      turned: null,
    }),
  );
  assert.deepEqual([s.energy, s.hour, s.xp, s.sparks, s.cats, s.fuel, s.car, s.turned], [100, 7, 768, 0, [], 0, null, []]);
});
test('a store that was closed never writes', () => {
  const b = box(),
    a = new Store('k', undefined, b);
  a.closed = true;
  assert.equal(a.save({}), false);
  assert.equal(b.o.k, undefined);
});
test('the player is brought back from nowhere, and errors do not stop the game', () => {
  const p = {
    pos: { x: 0, y: 0, z: 0 },
    yaw: 0,
    v: 0,
    mode: 'walk',
    grounded: true,
    aboard: false,
    teleport(x, z) {
      Object.assign(this.pos, { x, y: 0, z });
      this.yaw = this.v = 0;
    },
  };
  let wall = false,
    told = 0;
  const r = new Rescue({
    player: p,
    cars: [{ pos: { x: 0, y: 0, z: 0 }, yaw: 0, home: { x: 9, z: 9, yaw: 0 } }],
    world: { blocked: () => wall },
    tell: () => told++,
  });
  p.pos.x = 4;
  r.update(1.1);
  p.pos.x = NaN;
  r.update(0.1);
  assert.equal(p.pos.x, 4);
  r.update(1.1);
  p.pos.x = 7;
  wall = true;
  for (let i = 0; i < 20; i++) r.update(0.1);
  assert.equal(p.pos.x, 4);
  assert.equal(told, 2);
  const say = console.error;
  console.error = () => {};
  assert.equal(
    r.run(() => {
      throw new Error('x');
    }),
    false,
  );
  let many;
  for (let i = 0; i < 50; i++)
    many = r.run(() => {
      throw new Error('x');
    });
  console.error = say;
  assert.ok(many);
  assert.equal(
    r.run(() => {}),
    false,
  );
});
