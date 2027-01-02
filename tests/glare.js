/**
 * Looks for pixels that are far too bright, or not numbers at all, in the scene before tone mapping.
 * Walks past glass at several hours and returns, per hour, the worst value and how many pixels were bad.
 */
import * as THREE from 'three';
export const SPOTS = [
  [36, 97, 2.4],
  [30, 103, 2.9],
  [44, 92, 2.2],
  [52, 100, 2.6],
  [20, 110, 2.2],
  [12, 104, 1.6],
  [60, 84, 3.4],
  [28, 128, 2.8],
  [4, 62, 1.4],
  [0, 96, 1.7],
];
export async function glare(hours = [7, 9, 12, 16, 18.5, 20, 23], spots = SPOTS, turns = 3) {
  const g = window.__game,
    r = g.renderer,
    main = g.post.main,
    out = {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.hold(1);
  const half = THREE.DataUtils.fromHalfFloat;
  for (const hour of hours) {
    const o = (out[hour] = { max: 0, bad: 0, over50: 0, white: 0, where: null });
    for (const [x, z, yaw] of spots)
      for (let i = 0; i < turns; i++) {
        g.state.hour = hour;
        g.player.teleport(x, z, yaw + (i - 1) * 0.5);
        g.cam.yaw = yaw + (i - 1) * 0.5;
        g.cam.pitch = 0.12;
        g.step(0.15);
        const w = main.width,
          h = main.height,
          px = new Uint16Array(w * h * 4);
        r.readRenderTargetPixels(main, 0, 0, w, h, px);
        let big = 0;
        for (let k = 0; k < px.length; k += 4) {
          const a = px[k],
            b = px[k + 1],
            c = px[k + 2];
          if ((a & 0x7c00) === 0x7c00 || (b & 0x7c00) === 0x7c00 || (c & 0x7c00) === 0x7c00) {
            o.bad++;
            o.badAt ??= [x, z, i];
            continue;
          }
          const m = Math.max(a & 0x8000 ? 0 : a, b & 0x8000 ? 0 : b, c & 0x8000 ? 0 : c); // half floats sort like integers
          if (m > big) big = m;
          if (m > 0x5240) o.over50++;
          if (m > 0x4880) o.white++; // above 50 and above 9
        }
        const v = half(big);
        if (v > o.max) {
          o.max = Math.round(v);
          o.where = [x, z, i];
        }
        await new Promise((q) => setTimeout(q));
      }
  }
  return out;
}
