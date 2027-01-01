/**
 * Traffic lights and service vehicles. On /?debug:
 *   (await import('/tests/traffic.js')).lights()   cars must stop on red; returns how many crossed a stop line, by colour
 *   (await import('/tests/traffic.js')).park()     lines the four service vehicles up in the square, for a picture
 */
export async function lights(seconds = 120) {
  const g = window.__game,
    { traffic: t, signals: s } = g,
    out = { crossed: {}, callers: 0, waitedMost: 0, heads: s.heads.length, poles: s.heads.filter((h) => h.pole).length },
    was = new Map();
  const nobody = { x: 0, z: -40 };
  for (let i = 0; i < seconds * 30; i++) {
    s.update(1 / 30);
    t.update(1 / 30, nobody, 0.3, []);
    for (const c of t.cars) {
      if (c.dead) continue;
      const p = was.get(c);
      was.set(c, { x: c.x, z: c.z });
      out.waitedMost = Math.max(out.waitedMost, c.stuck ?? 0);
      if (!p || Math.hypot(c.x - p.x, c.z - p.z) > 3) continue;
      for (const h of s.heads) {
        const side = (q) => (h.x - q.x) * h.dx + (h.z - q.z) * h.dz;
        if (side(p) <= 0 || side(c) > 0 || Math.sin(c.yaw) * h.dx + Math.cos(c.yaw) * h.dz < 0.7) continue;
        if (Math.abs((h.x - c.x) * h.dz - (h.z - c.z) * h.dx) > h.w / 2 + 0.6) continue;
        if (c.call) out.callers++;
        else out.crossed[s.state(h)] = (out.crossed[s.state(h)] ?? 0) + 1;
      }
    }
    if (i % 600 === 0) await new Promise((r) => setTimeout(r));
  }
  return out;
}
export function park() {
  const { traffic: t } = window.__game,
    seen = new Set();
  let n = 0;
  for (const c of t.cars) {
    if (!c.m || seen.has(c.type)) continue;
    seen.add(c.type);
    c.m.root.userData.show = [88 + n * 8.5, 86.5 - n * 6.4];
    c.halt = 1e9;
    n++;
  }
  const old = t.update.bind(t);
  t.update = (...a) => {
    old(...a);
    for (const c of t.cars) {
      const q = c.m?.root.userData.show;
      if (q) {
        c.m.root.position.set(q[0], 0.07, q[1]);
        c.m.root.rotation.y = 2.2;
        c.m.light(true, t.time, t.dark);
      }
    }
  };
}

/** Taxis: do people get in and out again? Returns rides begun and finished, and the first stop's place for a picture. */
export async function taxis(seconds = 240) {
  const g = window.__game,
    { taxis: t } = g,
    nobody = { x: 85, z: 65 },
    was = { ...t.count },
    at = [];
  for (let i = 0; i < seconds * 30; i++) {
    g.signals.update(1 / 30);
    g.traffic.update(1 / 30, nobody, 0.3, []);
    g.crowd.update(1 / 30, nobody, 1);
    t.update(1 / 30, nobody);
    for (const c of t.cars)
      if (c.fare && !at.some((q) => q.f === c.fare))
        at.push({ f: c.fare, t: +(i / 30).toFixed(0), x: +c.x.toFixed(0), z: +c.z.toFixed(0) });
    if (i % 600 === 0) await new Promise((r) => setTimeout(r));
  }
  if (t.count.in - was.in < 3) throw new Error(`only ${t.count.in - was.in} rides`);
  if (t.cars.some((c) => c.rider && !c.fare)) throw new Error('a passenger without a ride');
  return { in: t.count.in - was.in, out: t.count.out - was.out, hails: at.map(({ f, ...q }) => q) };
}
