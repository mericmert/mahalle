// Start a test page in one line: const t = await import('/tests/boot.js'); await t.ready();
// at(x, z): café metres (cafeMap.js) to the world. look(from, to, fov, player): hold the camera there, all in café metres.
import { toWorld } from '../src/world/cafeMap.js';
export async function ready() {
  while (!window.__game || !document.querySelector('.titlebox .acts button')) await new Promise((r) => setTimeout(r, 200));
  if (__game.mode === 'title') document.querySelector('.titlebox .acts button').click();
  return window.__game;
}
export function look(from, to, fov = 40, player = null) {
  const [ax, az] = toWorld(from[0], from[2]),
    [bx, bz] = toWorld(to[0], to[2]),
    [px, pz] = player ? toWorld(...player) : [ax, az];
  __game.player.teleport(px, pz, 0);
  window.VIEW = [[ax, from[1], az], [bx, to[1], bz], fov];
}
/** Stop the clock and run the game until test(worker) holds for one of the café's three workers; then look at them. */
export function catchWorker(test, { side = 1.3, ahead = 0.9, h = 1.5, fov = 50, max = 200, hour = 11 } = {}) {
  window.requestAnimationFrame = () => 0;
  document.querySelector('#hud').style.display = 'none';
  const g = window.__game;
  for (let t = 0; t < max; t += 0.05) {
    g.step(0.05, 0.05, false);
    const w = g.director.crew.list.find(test);
    if (!w) continue;
    const s = Math.sin(w.yaw),
      c = Math.cos(w.yaw);
    g.state.hour = hour;
    window.VIEW = [[w.x + s * ahead + c * side, h, w.z + c * ahead - s * side], [w.x + s * 0.3, 0.95, w.z + c * 0.3], fov];
    g.step(0.04, 0.02);
    return w.who.name;
  }
  return null;
}
