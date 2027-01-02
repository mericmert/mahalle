/**
 * Crash bot for the car park. Open http://localhost:5178/?debug&fresh, then in the console:
 *   (await import('/tests/garage.js')).garage()
 * Drives and walks at random into the lift, walls, columns and parked cars. Every number except `runs` must be 0.
 */
import { at, HALL, RAMP, CEIL } from '../src/world/garage.js';
import { PLACES } from '../src/data/places.js';

export function garage(runs = 24, seed = 5) {
  const g = window.__game,
    { player: p, polo: c, keys, cam, camera } = g,
    [ox, oz] = at(0, 0),
    [ax, az] = at(1, 0),
    [bx, bz] = at(0, 1),
    yaw = Math.atan2(bx - ox, bz - oz), // towards the lift
    local = (x, z) => [(x - ox) * (ax - ox) + (z - oz) * (az - oz), (x - ox) * (bx - ox) + (z - oz) * (bz - oz)],
    r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pick = (list) => list[Math.floor(r() * list.length)],
    /** Within m metres of a wall, or behind it? */
    out = ([u, v], m) => v > HALL.z1 - m || Math.abs(u) > HALL.x - m,
    floor = -RAMP.D,
    count = () => ({ lifted: 0, outside: 0, camera: 0 }),
    log = { drive: { runs, ...count() }, walk: { runs, ...count() }, bad: [] };
  document.querySelector('#view').requestPointerLock = () => {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.voice.instant = true;
  const check = (kind, start, each) => {
    const n = count(),
      car = kind === 'drive';
    for (let i = 0; i < 240; i++) {
      each(i);
      g.step(1 / 40, 1 / 40, false);
      const l = (car ? [-1.3, 0, 1.3].map((k) => c.local(0, k)) : [p.pos]).map((q) => local(q.x, q.z));
      if (l.some(([u, v]) => v < HALL.z0 + 1 && Math.abs(u) < RAMP.W / 2)) break; // back on the ramp
      n.lifted += p.pos.y > floor + (car ? 0.05 : 1.2);
      n.outside += l.some((q) => out(q, car ? 0.6 : 0.3));
      const { x, y, z } = camera.position;
      // With your back pressed against a wall the lens may sit up to 12 cm behind it: from there the wall is not drawn
      n.camera += i > 20 && (out(local(x, z), -0.12) || y > CEIL || y < floor);
    }
    for (const k in n) if (n[k]) log[kind][k]++;
    if ((n.lifted || n.outside || n.camera) && log.bad.length < 6)
      log.bad.push({ kind, start: start.map((v) => +v.toFixed(2)), ...n, end: local(p.pos.x, p.pos.z).map((v) => +v.toFixed(1)) });
  };
  const down = (x, z) => {
    p.teleport(x, z, yaw);
    p.pos.y = floor;
    p.grounded = true;
  };
  for (let n = 0; n < runs; n++) {
    const start = [(r() - 0.5) * 6, 42 + r() * 18, (r() - 0.5) * 1.8],
      back = n % 4 === 3,
      [x, z] = at(start[0], start[1]);
    c.put({ x, z, yaw: yaw + start[2] + (back ? Math.PI : 0), y: floor });
    if (!p.driving) {
      down(x, z);
      p.enter(c);
    }
    cam.yaw = c.yaw;
    cam.idle = 9;
    check('drive', start, (i) => {
      if (i % 50) return;
      keys.clear();
      keys.add(back ? 'KeyS' : 'KeyW');
      if (r() < 0.5) keys.add('ShiftLeft');
      if (r() < 0.6) keys.add(pick(['KeyA', 'KeyD']));
      if (r() < 0.15) keys.add('Space');
    });
  }
  const [x, z] = at(0, 46);
  c.put({ x, z, yaw, y: floor });
  p.leave();
  for (let n = 0; n < runs; n++) {
    const start = [(r() - 0.5) * 8, 60 + r() * 6];
    down(...at(...start));
    cam.yaw = r() * 6.28;
    cam.pitch = (r() - 0.3) * 0.8;
    cam.idle = 0;
    check('walk', start, (i) => {
      if (i % 40) return;
      keys.clear();
      keys.add(pick(['KeyW', 'KeyW', 'KeyA', 'KeyD', 'KeyS']));
      if (r() < 0.5) keys.add('ShiftLeft');
      if (r() < 0.4) keys.add('Space');
      if (r() < 0.4) cam.yaw += (r() - 0.5) * 3;
    });
  }
  keys.clear();
  return log;
}
