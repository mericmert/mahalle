/**
 * End-to-end bot for the takeover story. Open http://localhost:5178/?debug (which uses
 * its own save slot), then in the console:
 *   const { playthrough } = await import('/tests/playthrough.js'); await playthrough()
 * It walks, sneaks and hacks through real key events and never teleports. Needs a fresh
 * debug save: localStorage.removeItem('mahalle.debug') and reload first.
 */
import { indoors, onTerrace, toWorld, INNER_DOOR } from '/src/world/cafeMap.js';
import { ZONES, ROBOTS } from '/src/data/takeover.js';
import { PLACES, CATS } from '/src/data/places.js';
import { solve } from './solve.js';

const front = (q, d) => [q.x + Math.sin(q.yaw) * d, q.z + Math.cos(q.yaw) * d];

export const press = (code) => {
  dispatchEvent(new KeyboardEvent('keydown', { code }));
  dispatchEvent(new KeyboardEvent('keyup', { code }));
};
export const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
export function bot(log = []) {
  const g = window.__game,
    { player: p, state: s, director: d, cam, keys, world, robots } = g;
  let clock = 0,
    frames = 0;
  document.querySelector('#view').requestPointerLock = () => {};
  if (!window.BOT) {
    // a hand on the real keyboard or mouse must not steer the bot
    window.BOT = true;
    for (const k of ['keydown', 'keyup', 'mousedown', 'mousemove', 'click'])
      addEventListener(k, (e) => e.isTrusted && (e.stopImmediatePropagation(), e.preventDefault()), true);
  }
  if (g.mode === 'title') [...document.querySelectorAll('.titlebox .acts button')][0].click();
  const began = performance.now(),
    step = (t) => {
      if (performance.now() - began > 420000)
        throw new Error(`too slow after ${clock.toFixed(0)} s of play | ${JSON.stringify(log)}`);
      g.step(t, 1 / 60, ++frames % 12 === 0); // the picture matters little here and takes half the time
      clock += t;
    },
    free = new Map(),
    ok = (x, z) => {
      const k = x + ',' + z;
      if (!free.has(k)) free.set(k, Math.hypot(x, z) < 340 && !world.blocked(x, z, 0.5, 0.35));
      return free.get(k);
    };
  let asked = 0;
  const way = (x, z, tx, tz) => {
    if (performance.now() - began > 420000)
      throw new Error(`too slow: ${asked} paths, ${clock.toFixed(0)} s of play | ${JSON.stringify(log)}`);
    if (++asked % 50 === 0)
      console.info(
        `bot: ${asked} paths, ${clock.toFixed(0)} s, now ${x.toFixed(0)},${z.toFixed(0)} to ${tx.toFixed(0)},${tz.toFixed(0)}, story ${s.story}`,
      );
    // A* on a 1 m grid
    const snap = (x, z) => {
      for (let r = 0; r < 6; r++)
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++)
            if (Math.max(Math.abs(a), Math.abs(b)) === r && ok(Math.round(x) + a, Math.round(z) + b))
              return [Math.round(x) + a, Math.round(z) + b];
      throw new Error(`no free ground at ${x},${z}`);
    };
    const [sx, sz] = snap(x, z),
      [ex, ez] = snap(tx, tz),
      from = new Map([[`${sx},${sz}`, null]]),
      cost = new Map([[`${sx},${sz}`, 0]]),
      q = [[0, sx, sz]];
    const push = (e) => {
        q.push(e);
        let i = q.length - 1;
        while (i) {
          const j = (i - 1) >> 1;
          if (q[j][0] <= q[i][0]) break;
          [q[i], q[j]] = [q[j], q[i]];
          i = j;
        }
      },
      pop = () => {
        const top = q[0],
          e = q.pop();
        if (q.length) {
          q[0] = e;
          let i = 0;
          for (;;) {
            let k = i,
              l = 2 * i + 1;
            if (l < q.length && q[l][0] < q[k][0]) k = l;
            if (l + 1 < q.length && q[l + 1][0] < q[k][0]) k = l + 1;
            if (k === i) break;
            [q[i], q[k]] = [q[k], q[i]];
            i = k;
          }
        }
        return top;
      };
    while (q.length) {
      const [, x, z] = pop();
      if (x === ex && z === ez) {
        const out = [];
        let k = `${x},${z}`;
        while (k) {
          out.push(k.split(',').map(Number));
          k = from.get(k);
        }
        return out.reverse();
      }
      const c = cost.get(`${x},${z}`);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        if (!ok(x + a, z + b) || (a && b && (!ok(x + a, z) || !ok(x, z + b)))) continue;
        const k = `${x + a},${z + b}`,
          n = c + Math.hypot(a, b);
        if (n < (cost.get(k) ?? 1e9)) {
          cost.set(k, n);
          from.set(k, `${x},${z}`);
          push([n + Math.hypot(ex - x - a, ez - z - b), x + a, z + b]);
        }
      }
    }
    throw new Error(`no path to ${tx},${tz}`);
  };
  /** The café's inner door is narrower than the grid can see, so cross it in a straight line. */
  const room = (x, z) => indoors(x, z) && !onTerrace(x, z),
    path = (tx, tz) => {
      const { x, z } = p.pos;
      if (room(x, z) === room(tx, tz)) return way(x, z, tx, tz);
      const out = toWorld(INNER_DOOR.x, 1.7),
        into = toWorld(INNER_DOOR.x, -1.7),
        [a, b] = room(x, z) ? [into, out] : [out, into];
      return [...way(x, z, ...a), a, b, ...way(...b, tx, tz).slice(1)];
    };
  /** Follow a path. stop() can end it early; sneak may be a function. */
  const go = (x, z, { near = 0.9, stop = () => false, sneak = () => false, limit = 150, repath = 0 } = {}) => {
    const t0 = clock;
    let pts = path(x, z),
      i = 1,
      still = 0,
      dodge = 1;
    while (Math.hypot(x - p.pos.x, z - p.pos.z) > near) {
      if (stop()) break;
      if (clock - t0 > limit)
        throw new Error(`too slow: at ${p.pos.x.toFixed(0)},${p.pos.z.toFixed(0)} to ${x},${z}, story ${s.story}`);
      if (repath && clock - t0 > repath) break;
      while (i < pts.length - 1 && Math.hypot(pts[i][0] - p.pos.x, pts[i][1] - p.pos.z) < 1) i++;
      const q = i >= pts.length - 1 ? [x, z] : pts[i];
      cam.yaw = Math.atan2(q[0] - p.pos.x, q[1] - p.pos.z);
      if (!!sneak() !== p.sneak) press('KeyC');
      keys.clear();
      keys.add('KeyW');
      if (!p.sneak && s.energy > 12) keys.add('ShiftLeft');
      const a = p.pos.clone();
      step(0.1);
      const m = p.pos.distanceTo(a);
      if (m > 8) {
        pts = path(x, z);
        i = 1;
      }
      still = m < 0.03 ? still + 0.1 : 0;
      if (still > 1.5) {
        pts = path(x, z);
        i = 1;
        still = 0;
        press('Space');
        // a car that stopped for us is not on the map of ways: walk round it, left and right in turn
        cam.yaw += (dodge = -dodge) * 1.7;
        for (let k = 0; k < 12; k++) step(0.1);
      }
    }
    keys.clear();
    return +(clock - t0).toFixed(1);
  };
  const expect = (what, v) => {
    log.push([what, v === true ? 'ok' : v || 'FAILED']);
    if (!v) throw new Error(`failed: ${what} | ${JSON.stringify(log)}`);
  };
  const tune = () => solve(g, step);
  const hack = (id) => {
    const r = robots.get(id),
      t0 = clock;
    let tries = 0;
    while (!r.ours) {
      if (clock - t0 > 260) throw new Error(`could not hack ${id}; caught ${s.caught}, story ${s.story}`);
      if (robots.chasers) {
        let bx = p.pos.x,
          bz = p.pos.z;
        const c = robots.list.find((q) => q.state === 'chase');
        for (let k = 0; k < 10; k++) {
          const a = Math.atan2(bx - c.x, bz - c.z) + (Math.random() - 0.5) * 2;
          const nx = p.pos.x + Math.sin(a) * 18,
            nz = p.pos.z + Math.cos(a) * 18;
          if (ok(Math.round(nx), Math.round(nz))) {
            bx = nx;
            bz = nz;
            break;
          }
        }
        go(bx, bz, { repath: 3, near: 2 });
        continue;
      }
      const back = 6,
        tx = r.x - Math.sin(r.yaw) * back,
        tz = r.z - Math.cos(r.yaw) * back,
        aim = () => {
          const y = cam.yaw;
          cam.yaw = Math.atan2(r.x - p.pos.x, r.z - p.pos.z);
          const hit = d.aim() === r;
          cam.yaw = y;
          return hit;
        };
      go(tx, tz, {
        near: 1.2,
        repath: 1.2,
        sneak: () => Math.hypot(r.x - p.pos.x, r.z - p.pos.z) < 24,
        stop: () => aim() || robots.chasers > 0,
      });
      if (aim() && !robots.chasers) {
        cam.yaw = Math.atan2(r.x - p.pos.x, r.z - p.pos.z);
        step(0.05);
        if (r.type === 'warden' && s.upgrades.includes('freeze') && s.energy > 30) press('Digit2');
        press('KeyR');
        if (g.ui.kind === 'game') {
          tries++;
          tune();
        }
      }
    }
    return tries;
  };
  /** Join the queue in Kaffee Schütz and move up with it until the barista asks. Returns the seconds waited. */
  const order = () => {
    const c = g.cafe;
    let t = 0;
    for (let n = 0; n < 20 && g.ui.kind !== 'talk' && !c.mine; n++) {
      const q = c.tail;
      go(q.x, q.z, { near: 0.8 });
      step(0.05);
      if (d.near?.text() === d.queueText()) press('KeyE'); // the queue may just have moved, and E would greet a guest
    }
    while (g.ui.kind !== 'talk' && t < 90) {
      const q = c.slot ?? c.tail,
        far = Math.hypot(q.x - p.pos.x, q.z - p.pos.z);
      keys.clear();
      if (far > 0.3) {
        cam.yaw = Math.atan2(q.x - p.pos.x, q.z - p.pos.z);
        keys.add('KeyW');
      }
      step(0.1);
      t += 0.1;
      if (!c.ahead && far < 1) {
        keys.clear();
        press('KeyE');
      }
    }
    keys.clear();
    return +t.toFixed(1);
  };
  return { g, p, s, d, cam, keys, step, go, order, hack, tune, expect, log, time: () => +clock.toFixed(0) };
}

export async function playthrough() {
  const b = bot(),
    { g, p, s, d, keys, step, go, order, hack, tune, expect, log } = b;
  window.BOT_LOG = log; // progress, readable while it runs
  g.voice.instant = true;
  log.push(['waited in the queue', order()]);
  step(0.3);
  await wait();
  expect('barista answers', g.ui.kind === 'talk');
  press('Digit4');
  await wait();
  step(0.3);
  for (const goal of [0.3, 0.84]) {
    keys.add('Space');
    for (let i = 0; d.lastPour.level < goal; i++) {
      if (i > 3000) throw new Error(`the tea does not rise: ${d.lastPour.level}, near ${d.near?.text()}, mode ${g.mode}`);
      step(1 / 60);
    }
    keys.clear();
    step(0.3);
  }
  step(3);
  expect('çay poured', s.story === 1);
  {
    const e = s.energy;
    for (let n = 0; s.hands.R && n < 9; n++) {
      press('KeyX');
      step(3);
    }
    expect('çay drunk', !s.hands.R && !p.h.R.item && s.energy > e + 20);
  }
  go(CATS[0].x + 0.6, CATS[0].z + 0.8);
  press('KeyE');
  step(3);
  expect('Duman gives a key fragment', s.cats.length === 1 && s.story === 2);
  await wait();
  hack('K-01');
  await wait();
  expect('courier turned', s.story === 3);
  press('KeyJ');
  document.querySelector('.tick').click();
  press('KeyJ');
  expect('real habit makes a spark and a shield', s.sparks === 1 && s.shields === 1 && s.story === 4);
  press('KeyK');
  document.querySelector('.ups button').click();
  press('KeyK');
  expect('freeze installed', s.upgrades[0] === 'freeze' && s.sparks === 0 && s.story === 5 && g.mode === 'play');
  const zone = async (z) => {
    const t = b.time();
    for (const r of ROBOTS.filter((q) => q.zone === z.id && q.type === 'warden')) {
      hack(r.id);
      await wait(); // lets the page answer
    }
    let n = 0;
    while (!s.freed.includes(z.id)) {
      if (n++ > 8) throw new Error(`relay ${z.id} failed`);
      go(z.relay.x, z.relay.z, { near: 2.4 });
      press('KeyE');
      if (g.ui.kind === 'game') tune();
    }
    expect(`${z.name} free`, `${b.time() - t} s, caught ${s.caught}, trace ${s.trace.toFixed(0)}`);
  };
  await zone(ZONES[0]);
  expect('dock is next', s.story === 6);
  go(PLACES.dock.x, PLACES.dock.z, { near: 1.8 });
  press('KeyE');
  tune();
  expect('scooter hacked', s.scooter && s.story === 7);
  go(...front(PLACES.cart, 1.2), { near: 1.2 });
  press('KeyE');
  expect('message picked up', s.carrying && s.story === 8);
  for (let n = 0; s.story === 8 && n < 6; n++) {
    await wait();
    go(117.6, -265.2, { near: 1, limit: 200 });
    press('KeyE');
    step(0.2);
  }
  expect('message delivered', s.story === 9);
  for (let n = 0; g.ui.kind !== 'choose' && n < 6; n++) {
    go(140.5, -236.6, { near: 0.9 });
    press('KeyE');
  }
  document.querySelector('.acts button').click();
  let t = 0;
  const before = s.trace;
  while (g.ui.kind === 'game' && t < 40) {
    t % 10 < 4 ? keys.add('Space') : keys.delete('Space');
    step(1 / 60);
    t += 1 / 60;
  }
  keys.clear();
  expect('breathing clears the trace', s.story === 10 && s.trace <= before && s.trace < 5);
  for (const id of ['park', 'karaca', 'courtyard']) await zone(ZONES.find((z) => z.id === id));
  expect('core exposed', s.story === 11);
  for (let n = 0; !s.coreDown && n < 6; n++) {
    go(PLACES.entrance.x, PLACES.entrance.z, { near: 1.8, limit: 200 });
    press('KeyE');
    if (g.ui.kind === 'game') tune();
  }
  step(5);
  expect('core down, summary shown', s.coreDown && s.storyDone && g.ui.kind === 'summary');
  press('Escape');
  expect('free roam', g.mode === 'play');
  log.push(['played seconds', b.time()], ['caught', s.caught], ['xp', s.xp], ['energy', Math.round(s.energy)]);
  return log;
}
