import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, loadState, completeHabit } from '../src/game/state.js';
import * as O from '../src/game/operation.js';
import { RingGame, EchoGame, RouteGame } from '../src/game/breakers.js';
import { SITES, SHOP, PLANTERS, NODES } from '../src/data/operations.js';
import { phase, CYCLE } from '../src/core/signalPhase.js';
import { rng } from '../src/core/mathx.js';
import { wrapAngle } from '../src/core/mathx.js';

const day = (i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);

test('the plan is the same all day and changes place and rule every day', () => {
  for (let i = 0; i < 400; i++) {
    const a = O.planFor(day(i)),
      b = O.planFor(day(i + 1));
    assert.deepEqual(a, O.planFor(day(i)));
    assert.notEqual(a.site.id, b.site.id);
    assert.notEqual(a.rule.id, b.rule.id);
  }
  assert.equal(new Set(Array.from({ length: 30 }, (_, i) => O.planFor(day(i)).name)).size, 30);
});
test('staying pays more and more, and getting caught costs the bag', () => {
  const r = new O.Run(O.planFor(day(0)));
  let last = 0;
  for (let i = 0; i < NODES.length; i++) {
    assert.ok(r.next > last);
    last = r.take();
  }
  assert.equal(r.next, 0);
  assert.equal(r.bag, O.fullBag(r.plan));
  assert.equal(r.guards, 6);
  assert.equal(r.caught(), 0);
  const p = new O.Run(O.planFor(day(0)), ['people']);
  p.take();
  p.take();
  const b = p.bag;
  assert.equal(p.caught(), Math.floor(b / 2));
});
test('a timed operation ends once and empties the bag', () => {
  const plan = { ...O.planFor(day(0)), rule: { loot: 1, limit: 2 } },
    r = new O.Run(plan);
  r.take();
  assert.equal(r.tick(1), null);
  assert.equal(r.tick(1.1), 'late');
  assert.equal(r.tick(1), null);
  assert.equal(r.bag, 0);
});
test('repeating on the same day pays only what beats your best', () => {
  const s = freshState();
  assert.equal(O.bank(s, 50, day(0)).pays, 50);
  assert.equal(O.bank(s, 40, day(0)).pays, 0);
  assert.equal(O.bank(s, 70, day(0)).pays, 20);
  assert.equal(s.data, 70);
  assert.equal(O.bank(s, 30, day(1)).pays, 30);
  assert.equal(s.opRecord, 70);
});
test('real habits done today are advantages today only', () => {
  const s = freshState();
  completeHabit(s, 'h2', day(0));
  assert.deepEqual(O.perksToday(s, day(0)), [s.habits[1].kind]);
  assert.deepEqual(O.perksToday(s, day(1)), []);
});
test('medals pay once, records follow better scores', () => {
  const s = freshState(),
    lap = O.trialOf('lap');
  let r = O.finishTrial(s, 'lap', lap.medals[0]);
  assert.equal(r.medal, 1);
  const first = s.data;
  assert.ok(first > 0);
  O.finishTrial(s, 'lap', lap.medals[0] + 50);
  assert.equal(s.data, first);
  assert.equal(s.records.lap, lap.medals[0]);
  r = O.finishTrial(s, 'lap', lap.medals[2] - 1);
  assert.equal(r.medal, 3);
  const all = s.data;
  O.finishTrial(s, 'lap', 10);
  assert.equal(s.data, all);
  assert.ok(O.finishTrial(s, 'drift', 400).record);
});
test('the shop takes data and sparks, never below zero, and paint can go back to white', () => {
  const s = freshState();
  assert.equal(O.wearing(s, 'paint').id, 'paint-white');
  assert.equal(O.buy(s, 'paint-red'), false);
  s.data = 100;
  assert.equal(O.buy(s, 'paint-red'), false);
  s.sparks = 1;
  assert.ok(O.buy(s, 'paint-red'));
  assert.equal(O.buy(s, 'paint-red'), false);
  assert.deepEqual([s.data, s.sparks, O.wearing(s, 'paint').id], [20, 0, 'paint-red']);
  assert.ok(O.wear(s, 'paint-white'));
  assert.equal(O.wear(s, 'rim-black'), false);
  s.sparks = PLANTERS + 5;
  while (O.plant(s));
  assert.deepEqual([s.planted, s.sparks], [PLANTERS, 5]);
  assert.equal(new Set(SHOP.map((q) => q.id)).size, SHOP.length);
});
test('depots and cameras open once a day', () => {
  const s = freshState();
  assert.ok(O.openDepot(s, 'box-1', day(0)) > 0);
  assert.equal(O.openDepot(s, 'box-1', day(0)), 0);
  assert.ok(O.openDepot(s, 'box-1', day(1)) > 0);
  const c = { id: 'cam-1', zone: 'forecourt' };
  assert.equal(O.cameraOurs(s, c, day(1)), false);
  s.freed.push('forecourt');
  assert.ok(O.cameraOurs(s, c, day(1)));
});
test('damaged new fields are repaired, old saves get them', () => {
  const s = loadState(JSON.stringify({ ...freshState(), data: 'x', records: [1], look: null, owned: 3, planted: -4 }));
  assert.deepEqual([s.data, s.records, s.look, s.owned, s.planted], [0, {}, {}, [], 0]);
  const old = freshState();
  for (const k of ['data', 'records', 'look', 'owned', 'planted', 'tapped']) delete old[k];
  assert.deepEqual(loadState(JSON.stringify(old)).records, {});
  assert.deepEqual(loadState(JSON.stringify({ ...freshState(), records: { lap: 'a', drift: 5 } })).records, { drift: 5 });
});
test('nodes stand apart and patrols only walk free lines', () => {
  const wall = (x) => x > 110 && x < 112,
    free = (x) => !wall(x),
    ground = O.reachable(SITES[0], free);
  assert.ok(ground.length > 300 && ground.every(([x]) => x <= 110));
  const clear = (a, b) => {
      for (let t = 0; t <= 1; t += 0.02) if (!free(a[0] + (b[0] - a[0]) * t)) return false;
      return true;
    },
    l = O.layout(O.planFor(day(3)), ground, clear);
  assert.equal(l.nodes.length, NODES.length);
  for (const a of l.nodes) for (const b of l.nodes) if (a !== b) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 4);
  for (const q of l.loops) for (let i = 0; i < q.length; i++) assert.ok(q.length === 1 || clear(q[i], q[(i + 1) % q.length]));
});

test('ring: pressing in the gap opens it, outside costs time', () => {
  const g = new RingGame(3, 30, { rand: rng(1) });
  assert.equal(g.update(0.01, { press: true }), 'miss');
  let n = 0;
  while (!g.done && n++ < 5000) g.update(1 / 60, { press: Math.abs(wrapAngle(g.angle - g.gap)) < g.half * 0.6 });
  assert.ok(g.won);
  const idle = new RingGame(1, 2);
  for (let i = 0; i < 200; i++) idle.update(1 / 60);
  assert.ok(idle.done && !idle.won);
});
test('echo: repeating the arrows wins, a wrong one shows them again', () => {
  const KEY = [{ y: 1 }, { x: 1 }, { y: -1 }, { x: -1 }],
    g = new EchoGame(3, 40, { rand: rng(4) });
  let n = 0,
    wrong = true;
  while (!g.done && n++ < 9000) {
    if (g.showing) g.update(1 / 60, {});
    else {
      const d = wrong ? (g.list[g.at] + 1) % 4 : g.list[g.at],
        e = g.update(1 / 60, KEY[d]);
      if (wrong) {
        assert.equal(e, 'miss');
        assert.ok(g.showing);
        wrong = false;
      }
      g.update(1 / 60, {});
    }
  }
  assert.ok(g.won);
  const m = new EchoGame(1, 20, { rand: rng(4) });
  while (m.showing) m.update(1 / 60, {});
  const at = [
    { u: 0.5, v: 0.1 },
    { u: 0.9, v: 0.5 },
    { u: 0.5, v: 0.9 },
    { u: 0.1, v: 0.5 },
  ];
  while (!m.done) m.update(1 / 60, { press: true, to: at[m.list[m.at]] });
  assert.ok(m.won);
});
test('route: every maze can be solved, by keys and by mouse', () => {
  for (let seed = 1; seed < 60; seed++) {
    const g = new RouteGame(2, 60, { rand: rng(seed) });
    let n = 0;
    while (!g.done && n++ < 20000) {
      const next = g.path(g)?.[1];
      assert.ok(next);
      const risky =
        g.guards.some((q) => q.x === next.x && Math.abs(q.y - next.y) <= 1) ||
        g.guards.some((q) => q.x === g.x && Math.abs(q.y - g.y) <= 1);
      if (risky && !g.guards.some((q) => q.x === g.x)) g.update(1 / 60, {});
      else if (seed % 2) {
        g.update(1 / 60, { x: next.x - g.x, y: g.y - next.y });
        g.update(1 / 60, {});
      } else
        g.update(1 / 60, { press: true, to: { u: 0.06 + ((next.x + 0.5) / 7) * 0.88, v: 0.06 + ((next.y + 0.5) / 7) * 0.88 } });
    }
    assert.ok(g.won, `seed ${seed}`);
  }
});

test('lights: never green both ways, always red in between', () => {
  for (let t = 0; t < CYCLE * 2; t += 0.05) {
    const a = phase(t, 'junction', 0),
      b = phase(t, 'junction', 1);
    assert.ok(a === 'red' || b === 'red' || a === 'ready' || b === 'ready', `${t} ${a} ${b}`);
    assert.ok(!(a === 'green' && b !== 'red') || b === 'red', `${t}`);
  }
  for (const k of ['green', 'amber', 'red', 'ready'])
    assert.ok(Array.from({ length: 340 }, (_, i) => phase(i / 10, 'crossing', 0)).includes(k), k);
});
