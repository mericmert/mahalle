/**
 * Bots for everything around the daily operation. On /?debug&fresh, each on its own:
 *   const t = await import('/tests/operation.js')
 *   t.operation()  start with O, empty nodes, walk out with the bag, get caught once
 *   t.sites()      every site: nodes reachable on foot, patrols clear
 *   t.devices()    cameras, depots, a car on the road
 *   t.simit()      the delivery run on foot
 *   t.lap()        the lap by car, along the road
 *   t.drift()      the drift trial
 *   t.flat()       in and out of the flat, everything E does there, the shop
 *   t.indoorsFuzz()  random keys at home
 */
import { bot, press, wait } from './playthrough.js';
import { SITES, RULES, TRIALS, SHOP } from '/src/data/operations.js';
import { FLAT, FLAT_SPOTS, FLAT_SEATS, flatAt } from '/src/world/flat.js';
import { planFor } from '/src/game/operation.js';

const ready = () => {
  const b = bot();
  b.g.voice.instant = true;
  b.g.hold(0.3);
  return b;
};
const click = (text) => {
  const q = [...document.querySelectorAll('#overlay button')].find((x) => x.textContent.startsWith(text));
  if (!q) throw new Error(`no button ${text}`);
  q.click();
};
export async function operation(nodes = 4, site = null) {
  const { g, p, s, d, step, go, tune, expect, log } = ready(),
    { ops } = d;
  s.shields = 9;
  if (site) ops.cached = { ...planFor(ops.plan.day), site: SITES.find((q) => q.id === site) };
  press('KeyO');
  expect('panel', g.ui.kind === 'ops');
  click('Operasyonu başlat');
  expect('started', !!ops.run && g.mode === 'play');
  log.push(['plan', ops.plan.name]);
  const q = ops.plan.site;
  go(q.x, q.z, { near: q.R - 2, limit: 200 });
  step(0.2);
  expect('inside', ops.inside);
  for (let n = 0; ops.run && ops.run.taken < nodes && n < 30; n++) {
    await wait(0);
    const t = ops.node;
    try {
      go(t.x, t.z, { near: 1.2, limit: 60 });
    } catch (e) {
      log.push(['walk', e.message]);
      continue;
    }
    press('KeyE');
    if (g.ui.kind === 'game') {
      const kind = d.lastTune.constructor.name;
      log.push([`node ${ops.run.taken}`, `${kind} ${tune() ? 'won' : 'lost'}, bag ${ops.run?.bag}, guards ${ops.run?.guards}`]);
    }
  }
  if (!ops.run) {
    log.push(['caught inside, bag lost: this bot never runs away', s.caught]);
    return log;
  }
  const { bag } = ops.run;
  expect('bag', bag > 0);
  const before = s.data;
  const out = Math.atan2(p.pos.x - q.x, p.pos.z - q.z);
  for (let k = 0; ops.run && k < 8; k++) {
    const a = out + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7;
    try {
      go(q.x + Math.sin(a) * (q.R + 6), q.z + Math.cos(a) * (q.R + 6), { near: 2, limit: 60, stop: () => !ops.run });
    } catch {
      /* another way out */
    }
  }
  expect('banked', !ops.run && s.data === before + bag && g.robots.list.every((r) => !g.robots.reserve.includes(r)));
  // Again, and caught without a shield
  s.shields = 0;
  press('KeyO');
  click('Operasyonu başlat');
  d.grace = 0;
  go(q.x, q.z, { near: q.R - 3, limit: 200 });
  step(0.2);
  const r = g.robots.list.at(-1);
  if (ops.run) {
    ops.run.take();
    d.grace = 0;
    d.caught(r);
  }
  expect('caught: bag gone, data kept', !ops.run && s.data === before + bag);
  log.push(['caught before that', s.caught], ['data', s.data]);
  return log;
}
export async function sites() {
  const { g, d, log } = ready(),
    out = {};
  for (const site of SITES) {
    await wait(0);
    const plan = { day: 'x', site, rule: RULES[0], name: site.id, seed: 1234 },
      t = performance.now(),
      { nodes, loops } = d.ops.places(plan);
    out[site.id] = {
      ms: Math.round(performance.now() - t),
      nodes: nodes.length,
      closest: +Math.min(...nodes.flatMap((a, i) => nodes.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])))).toFixed(
        1,
      ),
      loops: loops.map((l) => l.length).join(),
      blocked: nodes.filter(([x, z]) => g.world.blocked(x, z, 0.4, 0.35)).length,
      fromMiddle: Math.round(Math.max(...nodes.map(([x, z]) => Math.hypot(x - site.x, z - site.z)))),
    };
  }
  d.ops.made = null;
  return [out, log];
}
export async function devices() {
  const { g, p, s, d, cam, step, go, tune, expect, log } = ready();
  s.shields = 20;
  const data = s.data;
  for (const q of d.devices.list) {
    await wait(0);
    const spot = d.spots.find((t) => Math.hypot(t.x - q.x, t.z - q.z) < 1 && t.r === 2);
    p.teleport(spot.x + 1, spot.z + 1);
    step(0.2);
    for (let n = 0; n < 8 && !d.devices.ours(q); n++) {
      go(spot.x, spot.z, { near: 1.3, limit: 60 });
      press('KeyE');
      if (g.ui.kind === 'game') tune();
    }
    expect(q.id, d.devices.ours(q));
  }
  expect('depot data', s.data === data + 60);
  let c = null;
  for (let n = 0; n < 900 && !c; n++) {
    const t = g.traffic.cars.find((v) => !v.dead && v.v > 3 && Math.hypot(v.x, v.z) < 250);
    if (!t) {
      step(0.2);
      continue;
    }
    const k = 8;
    p.teleport(t.x + Math.sin(t.yaw) * 6 + Math.cos(t.yaw) * k, t.z + Math.cos(t.yaw) * 6 - Math.sin(t.yaw) * k);
    cam.yaw = Math.atan2(t.x - p.pos.x, t.z - p.pos.z);
    step(0.05);
    c = d.wheels;
  }
  expect('a car in view', !!c);
  press('KeyR');
  expect('car hack opens', g.ui.kind === 'game');
  expect('car hacked', tune());
  step(3);
  expect('car stands still', c.halt > 8 && c.v < 0.3);
  return log;
}
export async function simit() {
  const { g, s, d, step, go, expect, log } = ready(),
    t = TRIALS.find((q) => q.id === 'simit');
  s.shields = 20;
  go(t.x, t.z, { near: 1, limit: 200 });
  step(0.1);
  press('KeyE');
  expect('offer', g.ui.kind === 'choose');
  click('Başla');
  step(3.2);
  const times = [];
  for (const [x, z] of t.points) {
    await wait(0);
    s.energy = Math.max(s.energy, 40);
    const i = d.trials.on.i;
    go(x, z, { near: 2.5, limit: 200, stop: () => !d.trials.on || d.trials.on.i > i });
    times.push(d.trials.on ? Math.round(d.trials.on.time) : 'end');
  }
  expect('record', s.records.simit > 0);
  log.push(['gates', times.join()], ['time', s.records.simit], ['data', s.data]);
  return log;
}
export async function lap(max = 15) {
  const { g, p, s, d, keys, step, expect, log } = ready(),
    c = g.polo,
    t = TRIALS.find((q) => q.id === 'lap'),
    G = g.net.graph();
  const near = (q) =>
      [...G].reduce((b, e) =>
        Math.hypot(e[1].p[0] - q[0], e[1].p[1] - q[1]) < Math.hypot(b[1].p[0] - q[0], b[1].p[1] - q[1]) ? e : b,
      )[0],
    road = (from, to) => {
      const D = new Map([[from, 0]]),
        F = new Map(),
        Q = new Set([from]);
      while (Q.size) {
        const k = [...Q].reduce((a, b) => (D.get(a) < D.get(b) ? a : b));
        Q.delete(k);
        if (k === to) break;
        for (const o of G.get(k).out) {
          const v = D.get(k) + Math.hypot(G.get(o.to).p[0] - G.get(k).p[0], G.get(o.to).p[1] - G.get(k).p[1]);
          if (v < (D.get(o.to) ?? 1e9)) {
            D.set(o.to, v);
            F.set(o.to, k);
            Q.add(o.to);
          }
        }
      }
      const r = [to];
      while (r[0] !== from && F.has(r[0])) r.unshift(F.get(r[0]));
      return { m: D.get(to), pts: r.map((k) => G.get(k).p) };
    };
  c.put({ x: t.x, z: t.z, yaw: Math.atan2(-27, 17) });
  p.teleport(c.pos.x + Math.cos(c.yaw) * 1.7, c.pos.z - Math.sin(c.yaw) * 1.7);
  step(0.3);
  press('KeyF');
  step(0.3);
  expect('in the car', p.driving === c);
  press('KeyE');
  expect('offer', g.ui.kind === 'choose');
  click('Başla');
  step(3.1);
  let at = near([t.x, t.z]),
    way = [],
    m = 0;
  for (const q of t.points) {
    const k = near(q),
      r = road(at, k);
    way.push(...r.pts);
    m += r.m;
    at = k;
  }
  log.push(['metres by road', Math.round(m)]);
  let i = 0,
    n = 0,
    back = 0;
  while (d.trials.on && n++ < 4000) {
    while (i < way.length - 1 && Math.hypot(way[i][0] - c.pos.x, way[i][1] - c.pos.z) < 7) i++;
    let a = Math.atan2(way[i][0] - c.pos.x, way[i][1] - c.pos.z) - c.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    keys.clear();
    if (back <= 0 && Math.abs(a) > 1.3 && Math.abs(c.v) < 3) back = 1.2;
    if (back > 0) {
      back -= 0.1;
      keys.add('KeyS');
      keys.add(a > 0 ? 'KeyD' : 'KeyA');
    } else {
      if (Math.abs(a) > 0.06) keys.add(a > 0 ? 'KeyA' : 'KeyD');
      const want = Math.abs(a) > 0.5 ? 5 : Math.abs(a) > 0.2 ? 9 : max;
      if (c.v < want) keys.add('KeyW');
      else if (c.v > want + 2) keys.add('KeyS');
    }
    step(0.1);
    if (n % 60 === 0) await wait(0);
  }
  keys.clear();
  log.push(['gate reached', d.trials.on ? `${d.trials.on.i} at ${c.pos.x | 0},${c.pos.z | 0}` : 'all']);
  expect('lap done', s.records.lap > 0);
  log.push(['lap', +s.records.lap.toFixed(1)], ['data', s.data]);
  return log;
}
export async function flat() {
  const { g, p, s, d, step, go, expect, log } = ready(),
    { home } = d;
  s.data = 2000;
  s.sparks = 50;
  const door = d.spots.find((q) => q.text?.() === 'Eve çık (R1)');
  go(door.x, door.z, { near: 1.2, limit: 200 });
  press('KeyE');
  step(1);
  expect('at home', home.in && p.pos.y > 98);
  press('KeyK');
  for (const q of SHOP) {
    const b = [...document.querySelectorAll('#overlay li')]
      .find((li) => li.querySelector('b')?.textContent === q.name)
      ?.querySelector('button');
    if (b && !b.disabled) b.click();
  }
  press('KeyK');
  expect(
    'everything bought',
    SHOP.every((q) => s.owned.includes(q.id) || q.data + q.sparks === 0),
  );
  for (const [k, xz] of Object.entries(FLAT_SPOTS)) {
    if (k === 'door') continue;
    s.hands.R = s.hands.L = null;
    const q = flatAt(...xz);
    p.teleport(q.x, q.z);
    p.pos.y = FLAT.y;
    step(0.3);
    const text = d.near?.text();
    press('KeyE');
    step(0.5);
    for (let i = 0; home.task && i < 20; i++) step(0.5);
    if (g.mode !== 'play') press('Escape');
    log.push([k, `${text} | y ${p.pos.y.toFixed(2)}`]);
    if (!text) throw new Error(`nothing to do at ${k}`);
  }
  // Every seat: sit down, get up again by walking, still in the flat and not stuck in the furniture
  for (const q of FLAT_SEATS) {
    const { x, z } = flatAt(...q.at);
    home.sit(q);
    step(0.4);
    expect(`seated at ${q.at}`, p.mode === 'sit' && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.1);
    g.keys.add('KeyW');
    step(0.4);
    g.keys.clear();
    expect(`up from ${q.at}`, p.mode === 'walk' && home.in && !home.seat);
    step(0.5);
    home.sit(q);
    home.stand();
    const was = p.pos.clone();
    step(0.3);
    expect(`free beside ${q.at}`, was.distanceTo(p.pos) < 0.15);
  }
  // Things that take a moment hand over what they promise
  for (const [fn, hand, name] of [
    ['water', 'R', 'Su'],
    ['tea', 'R', 'Ev çayı'],
    ['toast', 'L', 'Kaşarlı tost'],
    ['fridge', 'R', null],
  ]) {
    s.hands[hand] = null;
    home[fn]();
    step(3);
    expect(fn, s.hands[hand] && (!name || s.hands[hand].name === name) && !home.task);
  }
  while (s.hands.R || s.hands.L) {
    press('KeyX');
    step(3);
  }
  s.care = {};
  const mood = (s.mood = 20);
  home.shower();
  step(6);
  expect('showered', s.mood > mood && home.in && !home.task);
  // Run against every wall: nobody may leave through them
  for (let a = 0; a < 6.3; a += 0.5) {
    g.cam.yaw = a;
    g.keys.add('KeyW');
    g.keys.add('ShiftLeft');
    step(4);
    g.keys.clear();
    if (!home.in) throw new Error(`fell out of the flat at ${a}`);
  }
  for (const [x, z] of [[-6, -1.9], FLAT_SPOTS.door]) {
    const q = flatAt(x, z);
    p.teleport(q.x, q.z);
    p.pos.y = FLAT.y;
    step(0.3);
  }
  press('KeyE');
  step(0.5);
  expect('back in the street', !home.in && p.pos.y < 1);
  return log;
}
/** Random keys at home only: always in the rooms or back in the street, never stuck in something. */
export async function indoorsFuzz(rounds = 800, seed = 3) {
  const { g, p, s, d, step, expect } = ready(),
    { home } = d,
    seen = {};
  let n = seed;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  s.owned.push(...SHOP.filter((q) => q.group === 'home').map((q) => q.id));
  home.refresh();
  for (let i = 0; i < rounds; i++) {
    if (!home.in) home.enter();
    if (r() < 0.25 && !home.seat && !home.task && g.mode === 'play') {
      const q = flatAt(...Object.values(FLAT_SPOTS)[Math.floor(r() * Object.keys(FLAT_SPOTS).length)]);
      p.teleport(q.x, q.z);
      p.pos.y = FLAT.y;
      step(0.05);
    }
    g.cam.yaw += (r() - 0.5) * 3;
    for (const k of ['KeyW', 'KeyA', 'KeyD', 'ShiftLeft']) if (r() < 0.4) g.keys.add(k);
    const k = ['KeyE', 'KeyE', 'KeyE', 'KeyX', 'KeyV', 'Space', 'KeyC', 'KeyK', 'KeyJ', 'Escape'][Math.floor(r() * 10)];
    if (k === 'KeyE') seen[d.near?.text() ?? '-'] = (seen[d.near?.text() ?? '-'] ?? 0) + 1;
    press(k);
    step(0.4);
    g.keys.clear();
    for (let m = 0; g.mode !== 'play' && m < 4; m++) press('Escape');
    if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + s.mood + s.energy)) throw new Error(`numbers broke at ${i}`);
    if (home.in && !home.seat && !home.task && Math.abs(p.pos.y - FLAT.y) > 2.2) throw new Error(`height ${p.pos.y} at ${i}`);
    if (!home.in && p.pos.y > 1) throw new Error(`left upwards at ${i}`);
    if (i % 50 === 0) await wait(0);
  }
  if (home.in) home.leave();
  expect('out again', p.pos.y < 1 && p.mode === 'walk');
  return seen;
}
/** The drift trial: gather speed, throw the car round with the handbrake, hold it, again. */
export async function drift() {
  const { g, p, s, d, keys, step, expect, log } = ready(),
    c = g.polo,
    t = TRIALS.find((q) => q.id === 'drift');
  c.put({ x: t.x, z: t.z, yaw: -0.97 });
  p.teleport(c.pos.x + Math.cos(c.yaw) * 1.7, c.pos.z - Math.sin(c.yaw) * 1.7);
  step(0.3);
  press('KeyF');
  step(0.3);
  expect('in the car', p.driving === c);
  press('KeyE');
  expect('offer', g.ui.kind === 'choose');
  click('Başla');
  step(3.1);
  let n = 0;
  while (d.trials.on && n++ < 60) {
    await wait(0);
    const side = n % 2 ? 'KeyA' : 'KeyD';
    const hold = (list, sec) => {
      keys.clear();
      for (const k of list) keys.add(k);
      step(sec);
    };
    for (let k = 0; k < 40 && c.v < 12 && d.trials.on; k++) hold(c.v < 0.5 && k % 12 > 8 ? ['KeyS', side] : ['KeyW'], 0.15);
    hold(['KeyW', side], 0.2);
    hold(['KeyW', side, 'Space'], 0.5);
    hold(['KeyW', side], 1.4);
    hold(['KeyW'], 0.9);
  }
  keys.clear();
  log.push(['points', s.records.drift], ['data', s.data]);
  expect('record', s.records.drift > 0);
  return log;
}
