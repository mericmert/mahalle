/** Time per frame in fixed places: `gpu` is the whole frame including the graphics chip, `cpu` only the JavaScript part (ms). */
export const PLACES = {
  cadde: [40, 104, 2.2, 12],
  schutz: [22, 90, 3.9, 12],
  workinn: [18, 103, 3.9, 12],
  avlu: [-60, -60, 0.3, 12],
  kort: [34, -98, 0, 12],
  gece: [40, 104, 2.2, 22],
  yol: [30, 134, 0.3, 17],
};
export async function bench(n = 24, only = Object.keys(PLACES)) {
  const g = window.__game,
    gl = g.renderer.getContext(),
    px = new Uint8Array(4),
    out = {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  window.VIEW = null;
  g.hold(1);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const k of only) {
    const [x, z, yaw, hour] = PLACES[k];
    g.state.hour = hour;
    g.player.teleport(x, z, yaw);
    g.cam.yaw = yaw;
    g.cam.pitch = 0.15;
    g.step(1);
    sync();
    const all = [],
      js = []; // whole batches: waiting for the graphics chip after every frame lets it clock down
    for (let r = 0; r < 4; r++) {
      const t = performance.now();
      for (let i = 0; i < n; i++) g.step(1 / 60);
      const c = performance.now();
      sync();
      all.push((performance.now() - t) / n);
      js.push((c - t) / n);
      await new Promise((q) => setTimeout(q));
    }
    out[k] = { gpu: +Math.min(...all).toFixed(2), cpu: +Math.min(...js).toFixed(2), ...g.post.stats };
  }
  return out;
}
