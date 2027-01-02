/** Look at held items up close. In the console of /?debug: const t = await import('/tests/taste.js'); t.pose(['tea','Çay'], ['simit','Simit'], 'R', 1) */
import { treat } from '/src/game/treats.js';
const g = window.__game;
export function start(x = 40, z = 82, yaw = 0.75, hour = 11) {
  document.querySelector('#view').requestPointerLock = () => {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.state.hour = hour;
  g.player.teleport(x, z, yaw);
  g.step(0.5, 1 / 60);
}
/** r, l: [model, name, tone, left]; k: which hand is at the mouth; ang: camera angle round the face. */
export function pose(r, l, k = null, sip = 0, ang = 0, dist = 1.1, y1 = 1.5) {
  const h = g.director.hands,
    H = g.state.hands,
    p = g.player;
  for (const [s, m] of [
    ['R', r],
    ['L', l],
  ]) {
    H[s] = m ? { ...treat(m[0], m[1], { tone: m[2] }) } : null;
    if (m?.[3]) H[s].left = m[3];
    h.show(s);
  }
  g.step(0.3, 1 / 60);
  const it = k && h.items[k];
  if (it) {
    it.k = 1;
    it.sip = sip;
  }
  p.h.nod = !it ? 0 : k === 'L' ? 0.12 : it.straw ? 0.14 : -0.24 * sip;
  for (let i = 0; i < 4; i++) p.h.animate(1e-5, 0, 'walk', false, 0);
  const a = p.yaw + ang;
  window.VIEW = [
    [p.pos.x + Math.sin(a) * dist, p.pos.y + y1, p.pos.z + Math.cos(a) * dist],
    [p.pos.x, p.pos.y + 1.36, p.pos.z],
    42,
  ];
}
/** After pose(): a camera 30 cm from the item in hand k, from direction ang and height up. */
export function close(k, ang = 0, up = 0.14, dist = 0.3) {
  const v = g.player.pos.clone();
  g.player.root.updateMatrixWorld(true);
  g.director.hands.items[k].group.getWorldPosition(v);
  const a = g.player.yaw + ang;
  window.VIEW = [[v.x + Math.sin(a) * dist, v.y + up, v.z + Math.cos(a) * dist], [v.x, v.y + 0.03, v.z], 40];
}
