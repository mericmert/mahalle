/**
 * Driving bot for the Polo. Open http://localhost:5178/?debug, then in the console:
 *   const { drive } = await import('/tests/drive.js'); await drive()
 * It gets in with F, steers with real key state to the main road and along it, crashes
 * into a wall, hits a robot, parks and gets out. Nothing is teleported except the last checks.
 */
import { press, wait } from './playthrough.js';
import { at, RAMP } from '../src/world/garage.js';
export async function drive() {
  const g = window.__game,
    { player: p, polo: c, keys, world, net, director: d, state: s } = g,
    log = {};
  document.querySelector('#view').requestPointerLock = () => {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  const expect = (k, v) => {
      log[k] = v === true ? 'ok' : v;
      if (!v) throw new Error(`failed: ${k} ${JSON.stringify(log)}`);
    },
    G = 2,
    free = new Map();
  const ok = (x, z) => {
    const k = x + ',' + z;
    if (!free.has(k)) free.set(k, Math.hypot(x, z) < 330 && !world.blocked(x, z, 1.35, 0.3));
    return free.get(k);
  };
  const route = (tx, tz) => {
    const snap = (x, z) => {
        let b = null,
          D = 1e9;
        for (let i = -4; i <= 4; i++)
          for (let j = -4; j <= 4; j++) {
            const X = (Math.round(x / G) + i) * G,
              Z = (Math.round(z / G) + j) * G,
              q = Math.hypot(X - x, Z - z);
            if (q < D && ok(X, Z)) {
              D = q;
              b = [X, Z];
            }
          }
        return b;
      },
      a = snap(c.pos.x, c.pos.z),
      e = snap(tx, tz),
      from = new Map([[a + '', null]]);
    let q = [a];
    while (q.length) {
      const n = [];
      for (const [x, z] of q) {
        if (x === e[0] && z === e[1]) {
          const out = [];
          let k = x + ',' + z;
          while (k) {
            out.push(k.split(',').map(Number));
            k = from.get(k);
          }
          return out.reverse();
        }
        for (const [i, j] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ]) {
          const X = x + i * G,
            Z = z + j * G,
            k = X + ',' + Z;
          if (!from.has(k) && ok(X, Z)) {
            from.set(k, x + ',' + z);
            n.push([X, Z]);
          }
        }
      }
      q = n;
    }
    return null;
  };
  const follow = (pts, max = 9, limit = 90, each) => {
    let i = 0,
      t = 0,
      top = 0,
      back = 0;
    const end = pts[pts.length - 1];
    while (Math.hypot(end[0] - c.pos.x, end[1] - c.pos.z) > 4) {
      while (i < pts.length - 1 && Math.hypot(pts[i][0] - c.pos.x, pts[i][1] - c.pos.z) < 5) i++;
      let a = Math.atan2(pts[i][0] - c.pos.x, pts[i][1] - c.pos.z) - c.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      keys.clear();
      if (back <= 0 && Math.abs(a) > 1.3 && Math.abs(c.v) < 3) back = 1.2;
      if (back > 0) {
        back -= 0.1;
        keys.add('KeyS');
        keys.add(a > 0 ? 'KeyD' : 'KeyA');
      } else {
        if (Math.abs(a) > 0.07) keys.add(a > 0 ? 'KeyA' : 'KeyD');
        const want = Math.abs(a) > 0.5 ? 4 : max;
        if (c.v < want) keys.add('KeyW');
        else if (c.v > want + 2) keys.add('KeyS');
      }
      g.step(0.1);
      each?.();
      t += 0.1;
      top = Math.max(top, c.v);
      if (t > limit) {
        keys.clear();
        throw new Error(
          `stuck at ${c.pos.x.toFixed(1)},${c.pos.z.toFixed(1)} yaw ${c.yaw.toFixed(2)} v ${c.v.toFixed(1)}, to ${pts[i]} ${JSON.stringify(log)}`,
        );
      }
    }
    keys.clear();
    return { t: +t.toFixed(1), top: +(top * 3.6).toFixed(0) };
  };
  p.teleport(c.pos.x + Math.cos(c.yaw) * 1.7, c.pos.z - Math.sin(c.yaw) * 1.7, 0);
  g.step(0.3);
  press('KeyF');
  g.step(0.5);
  expect('in the car', p.driving === c);
  const main = net.roads
    .filter((r) => /Dudullu/.test(r.name ?? ''))
    .flatMap((r) => r.pts)
    .sort((a, b) => Math.hypot(a[0] - c.pos.x, a[1] - c.pos.z) - Math.hypot(b[0] - c.pos.x, b[1] - c.pos.z));
  expect('main road on the map', main.length > 2);
  let r = route(...main[0]);
  expect('a way out of the parking spot', !!r);
  log.out = follow(r, 6);
  const far = main.filter((q) => Math.hypot(q[0] - c.pos.x, q[1] - c.pos.z) > 130 && Math.hypot(...q) < 300)[0];
  r = route(...far);
  expect('a way along the road', !!r);
  log.road = follow(r, 15, 120);
  // Shell: drive in beside a pump, stop, and have the tank filled.
  g.voice.instant = true;
  c.fuel = 6;
  for (const [u, w] of [
    [-5.9, 1],
    [5.9, 1],
    [-10.6, 1],
    [10.6, 1],
  ]) {
    const q = d.station(u, w);
    r = route(q.x, q.z);
    if (!r) continue;
    try {
      log.toShell = follow(r, 5, 120);
    } catch {
      continue;
    }
    keys.add('Space');
    for (let n = 0; Math.abs(c.v) > 0.2 && n < 80; n++) g.step(0.05);
    keys.clear();
    if (d.chat.pump()) break;
  }
  expect('stopped at a pump', !!d.chat.pump());
  g.step(0.2);
  press('KeyE');
  expect('attendant answers', g.ui.kind === 'talk');
  await wait();
  press('Digit1');
  await wait();
  let n = 0;
  while (c.fuel < 39.9 && n++ < 300) g.step(0.1);
  log.fillSeconds = n / 10;
  expect('tank full', c.fuel > 39.9);
  await wait();
  press('Escape');
  g.step(0.1);
  expect('back at the wheel', g.mode === 'play' && p.driving === c);
  // The car park: down the ramp, get out and walk in the hall, back in, turn round, up again.
  const down = [at(0, -7), at(0, -3), at(0, 8), at(0, 20), at(0, 33), at(0, 46)],
    up = [at(0, 40), at(0, 33), at(0, 20), at(0, 8), at(0, -3), at(0, -8)];
  r = route(...down[0]);
  expect('a way to the car park', !!r);
  log.toRamp = follow(r, 6, 120);
  let low = 0,
    high = -9;
  const watch = () => {
    low = Math.min(low, c.floor);
    high = Math.max(high, c.floor);
  };
  log.down = follow(down, 5, 60, watch);
  expect('car is on the lower floor', Math.abs(c.floor + RAMP.D) < 0.02);
  keys.clear();
  keys.add('Space');
  g.step(2);
  keys.clear();
  press('KeyF');
  g.step(0.5);
  expect('driver stands on the lower floor', !p.driving && Math.abs(p.pos.y + RAMP.D) < 0.05);
  const q0 = p.pos.clone();
  keys.add('KeyW');
  g.step(1.2);
  keys.clear();
  expect('can walk there', p.pos.distanceTo(q0) > 1 && Math.abs(p.pos.y + RAMP.D) < 0.05);
  p.teleport(c.pos.x + Math.cos(c.yaw) * 1.7, c.pos.z - Math.sin(c.yaw) * 1.7, 0);
  p.pos.y = -RAMP.D;
  g.step(0.3);
  press('KeyF');
  g.step(0.3);
  expect('back in below ground', p.driving === c);
  high = -9;
  log.up = follow(up, 5, 90, watch);
  expect('back at street level', Math.abs(c.floor) < 0.02);
  log.floors = [low, high];
  // Handbrake drift on the empty part of the road, with real keys.
  {
    const a = far,
      b = main.find((m) => Math.hypot(m[0] - a[0], m[1] - a[1]) > 25) ?? main[0];
    c.put({ x: a[0], z: a[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) });
    let deg = 0,
      met = 0;
    keys.add('KeyW');
    for (let i = 0; i < 50 && c.v < 12; i++) g.step(0.05);
    const v = c.v;
    keys.add('KeyA');
    keys.add('Space');
    for (let i = 0; i < 9; i++) g.step(0.05);
    keys.delete('Space');
    for (let i = 0; i < 24; i++) {
      g.step(0.05);
      deg = Math.max(deg, Math.abs(c.slip) * 57.3);
      met = Math.max(met, c.drift.m);
    }
    keys.clear();
    keys.add('KeyW');
    g.step(1.5);
    keys.clear();
    log.drift = {
      from: +v.toFixed(1),
      deg: Math.round(deg),
      metres: Math.round(met),
      after: +(Math.abs(c.slip) * 57.3).toFixed(1),
    };
    expect('handbrake makes it drift', deg > 15);
    expect('and it grips again', Math.abs(c.slip) < 0.15);
  }
  s.hour = 11;
  const v0 = (() => {
    let n = 0;
    keys.add('KeyS');
    while (c.v > 0.2 && n++ < 100) g.step(0.05);
    keys.clear();
    return n;
  })();
  expect('brakes stop it', v0 < 100);
  press('KeyH');
  g.step(0.5);
  press('KeyF');
  g.step(0.5);
  expect(
    'out of the car',
    !p.driving && Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z) > 1 && !world.blocked(p.pos.x, p.pos.z, 0.25, 0.2),
  );
  expect('pack is back', p.h.pack.visible);
  // A wall: aim at the nearest building and keep the throttle down; the car must stop outside it.
  const home = { ...c.home };
  c.put(home);
  p.teleport(home.x, home.z, 0);
  p.enter(c);
  let wall = null;
  for (let d2 = 6; d2 < 40 && !wall; d2++)
    for (let k = 0; k < 48 && !wall; k++) {
      const a = (k / 48) * 6.283;
      if (world.blocked(home.x + Math.sin(a) * d2, home.z + Math.cos(a) * d2, 0.1, 3)) wall = a;
    }
  c.yaw = wall;
  let inside = 0,
    fastest = 0;
  keys.add('KeyW');
  for (let i = 0; i < 160; i++) {
    g.step(0.05);
    fastest = Math.max(fastest, c.v);
    if (world.blocked(c.pos.x, c.pos.z, 0.6, 1)) inside++;
  }
  keys.clear();
  log.wall = {
    fastest: +fastest.toFixed(1),
    endSpeed: +c.v.toFixed(1),
    moved: +Math.hypot(c.pos.x - home.x, c.pos.z - home.z).toFixed(1),
  };
  expect('never inside a wall', inside === 0);
  const w = g.robots.list.find((q) => q.type === 'warden' && !q.ours);
  expect('a hostile robot to hit (needs a fresh debug save)', !!w);
  c.put({ x: w.x - Math.sin(w.yaw) * 9, z: w.z - Math.cos(w.yaw) * 9, yaw: w.yaw });
  keys.add('KeyW');
  let hit = false;
  for (let i = 0; i < 60 && !hit; i++) {
    c.yaw = Math.atan2(w.x - c.pos.x, w.z - c.pos.z);
    g.step(0.05);
    hit = w.stun > 0 || w.state === 'off' || w.state === 'stun' || w.frozen > 0;
  }
  keys.clear();
  log.robotHit =
    hit || Object.fromEntries(Object.entries(w).filter(([, v]) => ['number', 'string', 'boolean'].includes(typeof v)));
  p.leave();
  c.put(home);
  p.teleport(home.x + 2.4, home.z, 0);
  g.step(0.2);
  return log;
}
