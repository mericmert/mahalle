/** Real frames while walking, turning and driving: average rate and the slow ones you notice as stutter. */
export async function smooth(seconds = 6, hold = 1) {
  const g = window.__game,
    p = g.player,
    out = {};
  document.querySelector('#view').requestPointerLock = () => {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  if (hold) g.hold(hold);
  const run = async (tick) => {
    const t = [];
    let last = await new Promise(requestAnimationFrame);
    const end = last + seconds * 1000;
    while (last < end) {
      const n = await new Promise(requestAnimationFrame);
      t.push(n - last);
      last = n;
      tick?.(n);
    }
    t.sort((a, b) => a - b);
    const q = (f) => +t[Math.floor(t.length * f)].toFixed(1);
    return {
      fps: +((1000 * t.length) / t.reduce((a, b) => a + b)).toFixed(0),
      median: q(0.5),
      p99: q(0.99),
      worst: +t.at(-1).toFixed(0),
    };
  };
  const walk = async (x, z, yaw, hour = 12) => {
    g.state.hour = hour;
    if (p.driving) p.leave();
    g.keys.clear();
    p.teleport(x, z, yaw);
    g.cam.yaw = yaw;
    g.keys.add('KeyW');
    const r = await run(() => {
      g.cam.yaw += 0.006;
    });
    g.keys.clear();
    return r;
  };
  out.cadde = await walk(30, 134, 0.3);
  out.schutz = await walk(20, 110, -2.6);
  out.park = await walk(135, -225, -0.9);
  out.gece = await walk(30, 134, 0.3, 22);
  g.state.hour = 12;
  const main = g.net.roads
      .filter((r) => /Dudullu/.test(r.name ?? ''))
      .flatMap((r) => r.pts)
      .filter((q) => Math.hypot(...q) < 250)
      .sort((a, b) => a[0] - b[0]),
    a = main[0],
    b = main.find((m) => Math.hypot(m[0] - a[0], m[1] - a[1]) > 30);
  g.polo.put({ x: a[0], z: a[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) });
  p.enter(g.polo);
  g.keys.add('KeyW');
  out.surus = await run(() => {
    let i = main.findIndex((m) => m[0] > g.polo.pos.x + 12);
    const q = main[i] ?? main.at(-1);
    let e = Math.atan2(q[0] - g.polo.pos.x, q[1] - g.polo.pos.z) - g.polo.yaw;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    g.keys.delete('KeyA');
    g.keys.delete('KeyD');
    if (Math.abs(e) > 0.05) g.keys.add(e > 0 ? 'KeyA' : 'KeyD');
  });
  g.keys.clear();
  p.leave();
  return out;
}
