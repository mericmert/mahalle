/**
 * The player's two cars on /?debug&fresh: const t = await import('/tests/car.js');
 * cars(): every camera in both cars, nobody's feet through the floor, hands on the wheel, which car E means, saving.
 * radio(seconds): waits for each station's live stream; needs the internet.
 */
import { VIEWS } from '/src/data/places.js';
import { STATIONS } from '/src/data/radio.js';
import { wrapAngle } from '/src/core/mathx.js';
import { loadState } from '/src/game/state.js';

const g = () => window.__game,
  step = (t) => g().step(t, 1 / 60, false);
function start() {
  document.querySelector('#view').requestPointerLock = () => {};
  document.querySelector('.titlebox .acts button')?.click();
  const { polo, merc, player, state, robots } = g();
  for (const r of robots.list) r.stun = 1e6;
  if (player.driving) player.leave();
  polo.put(polo.home);
  state.merc.won = true;
  merc.put(merc.home);
  step(0.2);
}
function board(c) {
  const { player, director } = g();
  if (player.driving) player.leave();
  player.teleport(c.pos.x + Math.cos(c.yaw) * 1.9, c.pos.z - Math.sin(c.yaw) * 1.9, c.yaw);
  step(0.3);
  director.key('KeyE');
  step(0.3);
}
/** Lowest point and hands of the driver, in the car's own space. */
function driver(c) {
  const { h, root } = g().player;
  root.updateMatrixWorld(true);
  const inv = c.m.body.matrixWorld.clone().invert(),
    v = root.position.clone();
  let low = 9;
  h.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.visible) return;
    for (let i = 0; i < o.geometry.attributes.position.count; i += 2) {
      o.getVertexPosition(i, v);
      low = Math.min(low, v.applyMatrix4(o.matrixWorld).applyMatrix4(inv).y);
    }
  });
  const rim = c.m.wheelRim.getWorldPosition(v.clone()),
    far = [h.L, h.R].map((l) => {
      v.set(0, -0.285, 0).applyMatrix4(l.fore.matrixWorld);
      return Math.abs(v.distanceTo(rim) - 0.18);
    });
  return { low, far: Math.max(...far) };
}
export function cars() {
  start();
  const { polo, merc, player, state, director: d, cam, store, input } = g(),
    bugs = [],
    seen = {},
    check = (ok, text) => ok || bugs.push(text),
    camera = g().follow.camera;
  for (const c of [polo, merc]) {
    for (const hero of [0, 1, 2, 3]) {
      if (player.driving) player.leave();
      player.become({ woman: hero > 1, blonde: !!(hero % 2) });
      board(c);
      check(player.driving === c, `E did not open the ${c.name}`);
      const q = driver(c);
      check(q.low > 0.28, `${c.name}, look ${hero}: feet at ${q.low.toFixed(3)} m`);
      check(q.far < 0.08, `${c.name}, look ${hero}: hands ${q.far.toFixed(3)} m off the wheel`);
    }
    check(d.car === c, `the game means the other car in the ${c.name}`);
    state.view = 0;
    for (let i = 0; i < VIEWS.length; i++) {
      check(state.view === i, `camera ${state.view} instead of ${i}`);
      c.put(c.home);
      input.keys.add('KeyW');
      if (i % 2) input.keys.add('KeyA');
      step(1.2);
      input.keys.clear();
      const far = camera.position.distanceTo(c.pos),
        off = Math.abs(wrapAngle(cam.yaw - c.yaw));
      (seen[VIEWS[i]] ??= []).push(+far.toFixed(2));
      check(Number.isFinite(far) && (i < 2 ? far > 2 : far < 3), `${VIEWS[i]} in the ${c.name}: camera ${far.toFixed(2)} m away`);
      check(player.h.head.visible === (i !== 2), `${VIEWS[i]}: head ${player.h.head.visible ? 'in the way' : 'missing'}`);
      if (i > 1) check(off < 0.6, `${VIEWS[i]}: looks ${off.toFixed(2)} away from the road`);
      c.v = 0;
      step(0.1);
      d.key('KeyV');
    }
    check(state.view === 0, 'the cameras do not come round');
    state.view = 2;
    step(0.2);
    c.put(c.home);
    step(0.1);
    const here = d.near?.text();
    d.key(here ? 'KeyF' : 'KeyE');
    step(0.4);
    check(!player.driving, `could not get out of the ${c.name}: ${here}`);
    check(player.h.head.visible, 'headless after getting out');
    check(camera.position.distanceTo(player.pos) > 1, 'camera still in the car after getting out');
    state.view = 0;
    c.put(c.home);
  }
  d.save();
  const s = loadState(JSON.stringify(state));
  check(s.merc.won && s.merc.fuel >= 0, 'the Mercedes is not kept');
  player.become(state.hero);
  return { ok: !bugs.length, bugs, seen, lamps: [polo, merc].map((c) => c.m.beams.length), kept: !!store };
}
export async function radio(seconds = 14) {
  start();
  const { polo, state, director: d, radio: r, player } = g(),
    out = {};
  board(polo);
  state.radio = 0;
  for (const s of STATIONS) {
    d.key('KeyT');
    step(0.1);
    let t = 0;
    for (; t < seconds && !(r.state === 'on' && r.el.currentTime > 1); t += 0.25) {
      step(0.25);
      await new Promise((go) => setTimeout(go, 250));
    }
    out[s.name] = { state: r.state, after: t, volume: +r.el.volume.toFixed(2), text: document.querySelector('#radio span').textContent };
  }
  d.key('KeyT');
  step(0.2);
  out.off = { state: r.state, src: r.el.getAttribute('src') };
  d.key('KeyT');
  step(0.2);
  player.leave();
  step(0.2);
  out.outside = { state: r.state, src: r.el.getAttribute('src') };
  state.radio = 0;
  return out;
}
