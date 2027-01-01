import test from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../src/core/collision.js';
import { RoadNet, sampleLine, stopSpot } from '../src/world/roadNet.js';
import { ROADS, BUILDINGS } from '../src/data/brandium.js';
import { PLACES, CATS, PED_LOOPS, PATHS, FUEL_ID, BUS_STOPS } from '../src/data/places.js';
import { pointInPolygon } from '../src/core/mathx.js';
import * as S from '../src/game/state.js';
import * as P from '../src/game/powers.js';
import { daysBefore } from '../src/game/days.js';
import { ZONES, ROBOTS, SAFEHOUSE } from '../src/data/takeover.js';
import * as H from '../src/game/hack.js';
import { STORY, advance } from '../src/game/story.js';
import { PourGame, BreathGame, FocusTimer } from '../src/game/minigames.js';

test('walls stop a walker, even one that starts inside', () => {
  const w = new CollisionWorld();
  w.addBox(0, 0, 10, 10, 0, 5);
  const p = { x: 5.1, z: 0 };
  w.resolve(p, 0.4);
  assert.ok(p.x >= 5.4);
  const q = { x: 4, z: 1 };
  w.resolve(q, 0.4);
  assert.ok(q.x >= 5.4);
});
test('low ledges are stepped on, not blocked', () => {
  const w = new CollisionWorld();
  w.addBox(0, 0, 4, 4, 0, 0.3);
  const p = { x: 0, z: 0 };
  assert.equal(w.resolve(p, 0.4, 0), false);
  assert.equal(w.groundAt(0, 0, 0), 0.3);
  w.addBox(10, 0, 4, 4, 0, 0.9);
  assert.equal(w.groundAt(10, 0, 0), 0);
  assert.equal(w.groundAt(10, 0, 1), 0.9);
});
test('camera ray stops at a wall and ignores lower ones', () => {
  const w = new CollisionWorld();
  w.addBox(0, 10, 10, 2, 0, 3);
  assert.ok(Math.abs(w.raycast(0, 0, 0, 1, 20, 1.5) - 9) < 1e-6);
  assert.equal(w.raycast(0, 0, 0, 1, 20, 4), 20);
});
test('rotated boxes match the rendering convention', () => {
  const w = new CollisionWorld();
  w.addBox(0, 0, 10, 1, Math.PI / 2, 3); // long axis now along z
  assert.ok(w.blocked(0, 4));
  assert.ok(!w.blocked(4, 0));
});

test('every gameplay place is reachable ground: off the road and outside buildings', () => {
  const net = new RoadNet(ROADS);
  const spots = [
    ...Object.entries(PLACES).map(([k, p]) => [k, p.x, p.z]),
    ...CATS.map((c) => [c.name, c.x, c.z]),
    ...ZONES.map((z) => [z.id, z.relay.x, z.relay.z]),
  ];
  for (const [k, x, z] of spots) {
    assert.ok(!net.onRoad(x, z, 0.5), `${k} is on a road`);
    for (const b of BUILDINGS)
      if (k !== 'fuel' || b.id !== FUEL_ID) assert.ok(!pointInPolygon(x, z, b.pts), `${k} is inside ${b.id}`); // Shell is an open canopy
  }
  for (const loop of [...PED_LOOPS, ...ROBOTS.map((r) => r.loop)])
    for (const s of sampleLine([...loop, loop[0]], 2)) {
      assert.ok(!net.onRoad(s.x, s.z), `loop is on a road at ${s.x},${s.z}`);
      for (const b of BUILDINGS) assert.ok(!pointInPolygon(s.x, s.z, b.pts), `loop crosses ${b.id} at ${s.x},${s.z}`);
    }
});
test('drivable graph respects one-way streets', () => {
  const g = new RoadNet([
    {
      id: 'a',
      cls: 'primary',
      oneway: true,
      lanes: 0,
      pts: [
        [0, 0],
        [10, 0],
      ],
    },
    {
      id: 'b',
      cls: 'tertiary',
      oneway: false,
      lanes: 0,
      pts: [
        [10, 0],
        [20, 0],
      ],
    },
  ]).graph();
  assert.equal(g.get('0,0').out.length, 1);
  assert.equal(g.get('10,0').out.length, 1);
  assert.equal(g.get('20,0').out[0].to, '10,0');
});

test('habit: once a day, streak grows on consecutive days and resets after a gap', () => {
  const s = S.freshState();
  assert.equal(S.completeHabit(s, 'h1', '2027-01-31').sparks, 1);
  assert.equal(S.completeHabit(s, 'h1', '2027-01-31'), null);
  assert.equal(s.sparks, 1);
  S.completeHabit(s, 'h1', '2027-02-01');
  assert.equal(s.habits[0].streak, 2);
  assert.equal(S.liveStreak(s.habits[0], '2027-02-02'), 2);
  assert.equal(S.liveStreak(s.habits[0], '2027-02-03'), 0);
  S.completeHabit(s, 'h1', '2027-02-05');
  assert.equal(s.habits[0].streak, 1);
});
test('habit undo restores everything, but not after the spark is spent', () => {
  const s = S.freshState(),
    before = JSON.stringify(s);
  S.completeHabit(s, 'h2', '2027-01-01');
  assert.ok(S.undoHabit(s, 'h2', '2027-01-01'));
  assert.equal(JSON.stringify(s), before);
  S.completeHabit(s, 'h2', '2027-01-01');
  S.spendSpark(s);
  assert.equal(S.undoHabit(s, 'h2', '2027-01-01'), false);
});
test('levels, bounded stats, and corrupt saves', () => {
  assert.equal(S.levelInfo(99).level, 1);
  assert.equal(S.levelInfo(100).level, 2);
  assert.equal(S.levelInfo(300).level, 3);
  const s = S.freshState();
  S.reward(s, { energy: 500, mood: -500 });
  assert.equal(s.energy, 100);
  assert.equal(s.mood, 0);
  assert.equal(S.loadState('{nope').xp, 0);
  assert.equal(S.loadState(null).xp, 0);
  s.xp = 70;
  assert.equal(S.loadState(JSON.stringify(s)).xp, 70);
});

const pour = (targets) => {
  const g = new PourGame();
  for (const t of targets) {
    while (g.level < t && !g.done) g.update(1 / 60, true);
    g.update(1 / 60, false);
  }
  return g;
};
test('pour game rewards hitting both bands', () => {
  assert.equal(pour([0.31, 0.86]).score, 100);
  assert.ok(pour([0.6, 0.86]).score < 60);
  const flood = pour([1]);
  assert.ok(flood.done);
  assert.ok(flood.score < 20);
});
test('breath game: following the ring scores high, ignoring it scores zero', () => {
  const run = (f) => {
    const g = new BreathGame(3);
    while (!g.done) g.update(1 / 60, f(g));
    return g.score;
  };
  assert.ok(run((g) => g.phase().name === 'in') > 98);
  assert.equal(
    run(() => false),
    0,
  );
  assert.ok(run(() => true) < 60);
});
test('focus timer follows the wall clock', () => {
  const t = new FocusTimer(10, 1000);
  assert.ok(!t.done(600999));
  assert.ok(t.done(601000));
});
test('footpaths stay clear of buildings', () => {
  for (const [, pts] of PATHS)
    for (const s of sampleLine(pts, 1))
      for (const b of BUILDINGS) assert.ok(!pointInPolygon(s.x, s.z, b.pts), `path crosses ${b.id}`);
});

const seeded = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
test('tuning: steering onto the wave wins, idling loses, drift stays beatable', () => {
  const steer = (g) => {
    const q = g.target,
      k = (d) => (Math.abs(d) < 0.015 ? 0 : Math.sign(d));
    return [k(q.f - g.f), k(q.a - g.a)];
  };
  for (let n = 1; n < 40; n++)
    for (const [layers, drift] of [
      [1, 0],
      [2, 0],
      [3, 0.05],
      [4, 0.07],
    ]) {
      const g = new H.TuneGame(layers, H.hackTime(S.freshState(), layers), { drift, rand: seeded(n * 77) });
      while (!g.done) g.update(1 / 60, ...steer(g));
      assert.ok(g.won, `seed ${n}, ${layers} layers`);
      assert.ok(g.left > 0.3, 'leaves room for a human');
    }
  const idle = new H.TuneGame(2, 10, { rand: seeded(5) });
  while (!idle.done) idle.update(1 / 60, 0, 0);
  assert.ok(!idle.won);
});
test('sight: distance, angle, walls, sneaking and night all matter', () => {
  const base = { dist: 8, angle: 0.1 };
  const v = H.sight(base);
  assert.ok(v > 0);
  assert.equal(H.sight({ ...base, los: false }), 0);
  assert.equal(H.sight({ ...base, angle: 1.5 }), 0);
  assert.ok(H.sight({ ...base, sneak: true }) < v);
  assert.ok(H.sight({ ...base, night: 1 }) < v);
  assert.ok(H.sight({ ...base, trace: 100 }) > v);
  assert.ok(H.sight({ dist: 1.5, angle: 3 }) > 0);
  assert.equal(H.sight({ dist: 1.5, angle: 3, sneak: true }), 0);
});
test('zones: a relay opens after enough robots are turned, and freeing turns the rest', () => {
  const s = S.freshState();
  assert.ok(!H.relayOpen(s, 'forecourt'));
  s.turned.push('B-11', 'G-13');
  assert.ok(H.relayOpen(s, 'forecourt'));
  H.freeZone(s, 'forecourt');
  assert.ok(
    H.isTurned(
      s,
      ROBOTS.find((r) => r.id === 'B-12'),
    ),
  );
  assert.ok(!H.freeZone(s, 'forecourt'));
  for (const z of ZONES) assert.ok(ROBOTS.filter((r) => r.zone === z.id).length >= z.need);
});
test('daily raid takes one zone per real day at most and never the last', () => {
  const s = S.freshState();
  s.freed = ['forecourt', 'park', 'karaca'];
  s.turned = ['B-11', 'B-41', 'B-31', 'K-01'];
  const first = () => 0;
  assert.equal(H.dailyRaid(s, '2027-01-01', first), null);
  assert.equal(H.dailyRaid(s, '2027-01-01', first), null);
  assert.equal(H.dailyRaid(s, '2027-01-20', first), 'forecourt');
  assert.deepEqual(s.turned, ['B-41', 'B-31', 'K-01']);
  H.dailyRaid(s, '2027-01-21', first);
  assert.equal(s.freed.length, 1);
  assert.equal(H.dailyRaid(s, '2027-01-22', first), null);
});
test('upgrades cost sparks, once', () => {
  const s = S.freshState();
  assert.ok(!H.buyUpgrade(s, 'freeze'));
  s.sparks = 2;
  assert.ok(H.buyUpgrade(s, 'freeze'));
  assert.ok(!H.buyUpgrade(s, 'freeze'));
  assert.equal(s.sparks, 1);
  assert.ok(!H.buyUpgrade(s, 'quiet'));
});
test('robots never patrol into the safehouse, and the courier is in reach of it', () => {
  for (const r of ROBOTS)
    if (r.type !== 'courier')
      for (const q of sampleLine([...r.loop, r.loop[0]], 1))
        assert.ok(Math.hypot(q.x - SAFEHOUSE.x, q.z - SAFEHOUSE.z) > SAFEHOUSE.r + 4, r.id);
});
test('a version 1 save keeps habits, streaks, level, cats and progress', () => {
  const old = {
    v: 1,
    xp: 112,
    sparks: 0,
    energy: 94,
    mood: 65,
    steps: 116,
    hour: 9.7,
    day: 1,
    story: 2,
    storyDone: false,
    scooter: true,
    carrying: true,
    cats: ['Duman'],
    catDay: { Duman: 1 },
    pours: 3,
    bestPour: 100,
    habits: [{ id: 'h1', text: 'Swim', streak: 4, last: '2027-01-01' }],
    nextHabit: 4,
  };
  const s = S.loadState(JSON.stringify(old));
  assert.equal(s.v, S.SAVE_VERSION);
  assert.equal(s.xp, 112);
  assert.equal(s.habits[0].streak, 4);
  assert.deepEqual(s.cats, ['Duman']);
  assert.equal(s.story, 2);
  assert.equal(s.bestPour, 100);
  assert.equal(s.sparks, 1);
  assert.ok(!s.carrying);
  assert.deepEqual(S.loadState(JSON.stringify(s)), s);
  assert.equal(S.loadState(JSON.stringify({ ...old, story: 7 })).story, 2);
});
test('story can always move on, even when steps were done early', () => {
  const s = S.freshState();
  s.cats = ['Duman'];
  s.turned = ['K-01'];
  s.upgrades = ['freeze'];
  s.freed = ZONES.map((z) => z.id);
  s.scooter = true;
  for (const e of ['pour', 'pickup', 'deliver', 'focus', 'core']) advance(s, e);
  assert.equal(s.story, STORY.length);
});

test('walking robots keep clear of every relay mast', () => {
  for (const r of ROBOTS.filter((q) => q.type !== 'watcher'))
    r.loop.forEach((a, i) => {
      const b = r.loop[(i + 1) % r.loop.length];
      for (const z of ZONES)
        for (let k = 0; k <= 60; k++)
          assert.ok(
            Math.hypot(a[0] + ((b[0] - a[0]) * k) / 60 - z.relay.x, a[1] + ((b[1] - a[1]) * k) / 60 - z.relay.z) > 1.5,
            `${r.id} hits ${z.id}`,
          );
    });
});

test('habit powers: level follows distinct days in the last 7, and a missed day only softens it', () => {
  const s = S.freshState();
  s.habits = [];
  const a = S.addHabit(s, 'Swim'),
    b = S.addHabit(s, 'Walk home');
  assert.equal(a.kind, 'move');
  const L = (day) => P.powerLevel(s, 'move', `2027-01-${day}`);
  assert.equal(L('10'), 0);
  S.completeHabit(s, a.id, '2027-01-10');
  S.completeHabit(s, b.id, '2027-01-10');
  assert.equal(P.daysOf(s, 'move', '2027-01-10'), 1);
  assert.equal(L('10'), 1);
  S.completeHabit(s, a.id, '2027-01-11');
  S.completeHabit(s, a.id, '2027-01-13');
  assert.equal(L('13'), 2);
  assert.equal(L('14'), 2);
  S.completeHabit(s, a.id, '2027-01-14');
  S.completeHabit(s, a.id, '2027-01-15');
  assert.equal(L('15'), 3);
  assert.equal(L('17'), 2);
  assert.equal(L('22'), 0);
  assert.equal(P.powerLevel(s, 'learn', '2027-01-15'), 0);
});
test('habit powers: undo takes the day back, and a corrected kind moves its days', () => {
  const s = S.freshState();
  s.habits = [];
  const h = S.addHabit(s, 'Kettlebells');
  assert.equal(h.kind, 'care');
  S.completeHabit(s, h.id);
  assert.equal(P.powerLevel(s, 'care'), 1);
  P.setKind(s, h.id, 'move');
  assert.equal(P.powerLevel(s, 'care'), 0);
  assert.equal(P.powerLevel(s, 'move'), 1);
  assert.ok(!P.setKind(s, h.id, 'nope'));
  S.renameHabit(s, h.id, 'Read');
  assert.equal(h.kind, 'move');
  assert.ok(S.undoHabit(s, h.id));
  assert.equal(P.powerLevel(s, 'move'), 0);
});
test('habit powers change the numbers they promise', () => {
  const s = S.freshState(),
    t0 = H.hackTime(s, 2),
    today = S.dayKey();
  assert.deepEqual([P.runBoost(s), P.noticeRate(s), H.toolCost(s, 'blackout'), H.allyReach(s)], [1, 1, 35, 18]);
  for (const k of P.KINDS) for (let n = 0; n < 5; n++) s.deeds.push({ day: daysBefore(today, n), id: 'x', kind: k.id });
  assert.ok(Math.abs(P.runBoost(s) - 1.21) < 1e-9);
  assert.equal(H.hackTime(s, 2), t0 + 6);
  assert.ok(Math.abs(P.noticeRate(s) - 0.64) < 1e-9);
  assert.equal(H.toolCost(s, 'blackout'), 25);
  assert.equal(H.allyReach(s), 42);
});
test('kinds are guessed in English and Turkish', () => {
  for (const [t, k] of [
    ['Drink a glass of water', 'care'],
    ['Walk for 10 minutes', 'move'],
    ['Read a few pages', 'learn'],
    ['Kitap oku', 'learn'],
    ['Yürüyüş', 'move'],
    ['Annemi ara', 'people'],
    ['Sleep before midnight', 'rest'],
    ['8 saat uyku', 'rest'],
    ['Brunch', 'care'],
    ['Bread baking', 'care'],
  ])
    assert.equal(P.guessKind(t), k, t);
});
test('a version 2 save keeps everything and its streaks become powers', () => {
  const today = S.dayKey(),
    old = {
      ...S.freshState(),
      v: 2,
      xp: 500,
      freed: ['forecourt'],
      upgrades: ['freeze'],
      habits: [
        { id: 'h1', text: 'Swim', streak: 4, last: today },
        { id: 'h2', text: 'Read', streak: 9, last: daysBefore(today, 30) },
      ],
    };
  delete old.deeds;
  const s = S.loadState(JSON.stringify(old));
  assert.equal(s.xp, 500);
  assert.deepEqual(s.freed, ['forecourt']);
  assert.deepEqual(s.upgrades, ['freeze']);
  assert.equal(P.powerLevel(s, 'move'), 2);
  assert.equal(P.powerLevel(s, 'learn'), 0);
  assert.deepEqual(S.loadState(JSON.stringify(s)), s);
});

test('older saves: the player gets a name and untouched example habits become Turkish', () => {
  const s = S.freshState();
  s.handle = '';
  s.xp = 371;
  s.habits[0].text = 'Drink a glass of water';
  s.habits[0].streak = 4;
  s.habits[1].text = 'Walk for 10 minutes';
  delete s.habits[1].example;
  const t = S.loadState(JSON.stringify(s));
  assert.equal(t.handle, 'Melih');
  assert.equal(t.xp, 371);
  assert.equal(t.habits[0].text, 'Bir bardak su iç');
  assert.equal(t.habits[0].streak, 4);
  assert.equal(t.habits[1].text, 'Walk for 10 minutes');
  s.handle = 'Neo';
  assert.equal(S.loadState(JSON.stringify(s)).handle, 'Neo');
  assert.deepEqual(
    S.freshState().habits.map((h) => h.kind),
    ['care', 'move', 'learn'],
  );
});

test('no bus shelter stands on a road', () => {
  const net = new RoadNet(ROADS),
    world = new CollisionWorld();
  for (const [x, z] of BUS_STOPS) {
    const q = stopSpot(net, world, x, z);
    assert.ok(q, `${x},${z}`);
    assert.ok(Math.hypot(q.x - x, q.z - z) < 12);
    for (const a of [-2.5, 0, 2.5])
      for (const b of [-0.8, 0.8])
        assert.ok(
          !net.onRoad(q.x + a * Math.cos(q.yaw) + b * Math.sin(q.yaw), q.z - a * Math.sin(q.yaw) + b * Math.cos(q.yaw)),
          `${x},${z}`,
        );
  }
});
