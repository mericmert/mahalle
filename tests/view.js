// Look at any place in /?debug without playing there. In the console:
//   const v = await import('/tests/view.js'); v.start(); await v.shot('name', [x, y, z], [tx, ty, tz], { hour: 11, fov: 50 })
// Frames are posted to a receiver on port 5199 if one is running.
const g = () => window.__game;
export function start() {
  document.querySelector('#view').requestPointerLock = () => {};
  document.querySelector('.titlebox .acts button')?.click();
  window.requestAnimationFrame = () => 0;
}
export async function shot(name, from, to, { hour = 11, fov = 50, steps = 0.1, at = null } = {}) {
  const G = g();
  G.state.hour = hour;
  const p = at ?? [to[0], to[2]];
  G.player.teleport(p[0], p[1], Math.atan2(to[0] - from[0], to[2] - from[2]));
  window.VIEW = from ? [from, to, fov] : null;
  G.step(steps);
  G.step(0.05);
  G.step(0.05);
  const b = await new Promise((r) => G.renderer.domElement.toBlob(r, 'image/jpeg', 0.88));
  return (await fetch(`http://127.0.0.1:5199/${name}`, { method: 'POST', body: await b.arrayBuffer() })).text();
}
