/**
 * Plays the inside of the mall on /?debug&fresh: (await import('/tests/mallBot.js')).mall() tries everything there is to do,
 * mallFuzz(seconds) walks about with random keys. Both return { ok, bugs, … }.
 */
import { solve } from '/tests/solve.js';
import { ORIGIN as O, STOREY, LANE, CHAIRS, BENCHES, SCREENS, NODES, floorOf } from '/src/world/mallPlan.js';

const g = () => window.__game;
function start() {
  const { mallInside, director, state } = g();
  document.querySelector('#view').requestPointerLock = () => {};
  document.querySelector('.titlebox .acts button')?.click();
  mallInside.prepare(60000);
  state.energy = 100;
  if (!director.mall.in) director.mall.enter();
  g().step(0.2, 1 / 60, false);
}
function put(f, x, z, yaw = 0) {
  const { player, cam } = g();
  player.teleport(O.x + x, O.z + z, yaw);
  player.pos.y = O.y + f * STOREY;
  player.grounded = true;
  cam.yaw = yaw;
}
const step = (t) => g().step(t, 1 / 60, false),
  press = (code) => g().director.key(code);
export function mall() {
  start();
  const bugs = [],
    { director: d, player, state, screens, ui, rescue } = g(),
    M = d.mall,
    done = {},
    check = (ok, text) => ok || bugs.push(text),
    close = () => screens.close();
  // up and down the three escalators, without touching a key
  for (const s of [1, -1])
    for (let f = -1; f < 2; f++) {
      put(f + (s < 0 ? 1 : 0), s > 0 ? LANE.x0 + 0.5 : LANE.x1 - 0.5, s * 0.7, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      if (s < 0) player.pos.y -= 0.2;
      step(18);
      const to = f + (s > 0 ? 1 : 0);
      check(
        floorOf(player.pos.y - O.y) === to && Math.abs(player.pos.y - O.y - to * STOREY) < 0.3,
        `escalator ${s > 0 ? 'up' : 'down'} from ${f}: ${(player.pos.y - O.y).toFixed(2)}`,
      );
    }
  // everything with a prompt: stand as close as the walls allow and press E
  for (const q of M.spots) {
    const text = q.text();
    if (/Sokağa|Asansör/.test(text)) continue;
    if (q.on && !q.on()) continue;
    let at = null;
    for (let r = 0; r < q.r && !at; r += 0.15)
      for (let a = 0; a < 6.3 && !at; a += 0.4) {
        const x = q.x + Math.sin(a) * r,
          z = q.z + Math.cos(a) * r;
        if (!g().mallInside.world.blocked(x, z, 0.36, O.y + q.f * STOREY + 0.5)) at = [x, z];
      }
    if (!at) {
      bugs.push(`no room at: ${text}`);
      continue;
    }
    put(q.f, at[0] - O.x, at[1] - O.z);
    step(0.1);
    if (d.near !== q) {
      bugs.push(`prompt at "${text}" says "${d.near?.text() ?? 'nothing'}"`);
      continue;
    }
    state.energy = 100;
    press('KeyE');
    step(0.1);
    if (/^Sipariş/.test(text)) {
      check(ui.kind === 'choose', `no menu at ${text}`);
      const n = document.querySelectorAll('.card .acts button').length - 1;
      check(n > 0, `empty menu at ${text}`);
      document.querySelectorAll('.card .acts button')[(done.food ?? 0) % n].click();
      done.food = (done.food ?? 0) + 1;
      step(0.1);
      check(state.hands.R || state.hands.L, `nothing in hand after ${text}`);
      for (let i = 0; i < 9 && (state.hands.R || state.hands.L); i++) {
        press('KeyX');
        step(2.6);
      }
      check(!state.hands.R && !state.hands.L, `could not finish what ${text} sold`);
      state.hands = { R: null, L: null };
    } else if (/hackle|Oyna/.test(text)) {
      solve(g(), (t) => step(t));
      done.games = (done.games ?? 0) + 1;
      check(!d.activity, `still hacking: ${text}`);
    } else {
      check(!!ui.kind, `nothing opened at ${text}`);
      close();
    }
    step(0.1);
    if (ui.kind) close();
  }
  check(state.mall.screens.length === SCREENS.length, `screens: ${state.mall.screens.length}`);
  check(state.mall.arcade > 0, 'arcade not won');
  // seats: one in five chairs, every bench
  for (const c of [...CHAIRS.filter((q, i) => !(i % 5) && !q.taken), ...BENCHES]) {
    M.sit({ up: 0.02, ...c });
    step(0.3);
    M.stand();
    step(0.3);
    const y = O.y + c.f * STOREY;
    if (g().mallInside.world.blocked(player.pos.x, player.pos.z, 0.2, y + 0.5) || Math.abs(player.pos.y - y) > 0.3)
      bugs.push(`stuck after sitting at ${c.f}: ${c.x}, ${c.z}`);
    done.seats = (done.seats ?? 0) + 1;
  }
  // the lift, every floor and the car park
  for (const f of [2, 1, -1, 0]) {
    M.lift();
    [...document.querySelectorAll('.card .acts button')]
      .find((b) => b.textContent.startsWith(f === 0 ? 'Zemin' : `${f}. kat`))
      .click();
    step(0.5);
    check(M.floor === f, `lift to ${f} ended on ${M.floor}`);
  }
  M.lift();
  [...document.querySelectorAll('.card .acts button')].find((b) => b.textContent === 'Otopark').click();
  step(1);
  check(!M.in && Math.abs(player.pos.y + 3.25) < 0.2, `car park: ${player.pos.y}`);
  check(d.near?.text().startsWith('Asansörle'), `in the car park E says ${d.near?.text()}`);
  press('KeyE');
  step(0.5);
  check(M.in, 'the lift does not lead back in');
  // talk to three visitors
  for (const q of g().mallInside.people.walkers.slice(0, 3)) {
    d.chat.passer(q);
    step(0.3);
    check(ui.kind === 'talk', `no talk with ${q.who.name}`);
    d.chat.leave();
    step(0.1);
  }
  M.leave();
  step(1);
  check(!M.in && !player.inside && player.pos.y < 0.5, 'not back in the street');
  step(2);
  return { ok: !bugs.length && !rescue.errors.length, ...done, bugs, errors: rescue.errors };
}
export function mallFuzz(seconds = 300, seed = 5) {
  start();
  const { keys, director: d, player, mallInside, rescue, ui, cam, screens } = g(),
    bugs = [],
    R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646,
    codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space'],
    floors = {};
  let stuck = 0,
    left = 0,
    metres = 0;
  for (let t = 0; t < seconds; t += 0.25) {
    if (t % 15 === 0 && d.mall.in && player.mode === 'walk') {
      const spots = NODES.filter((q) => q.to.length),
        q = spots[Math.floor(R() * spots.length)];
      put(q.f, q.x, q.z, R() * 6);
    }
    const was = player.pos.clone();
    keys.clear();
    for (const c of codes) if (R() < (c === 'KeyW' ? 0.75 : 0.22)) keys.add(c);
    if (R() < 0.3) cam.yaw += (R() - 0.5) * 2.4;
    if (!ui.kind && R() < 0.12) press(['KeyE', 'KeyX', 'KeyC', 'KeyQ', 'KeyF', 'KeyB', 'KeyR', 'Digit1'][Math.floor(R() * 8)]);
    if (ui.kind && R() < 0.4) {
      const b = [...document.querySelectorAll('#overlay button')];
      if (ui.kind === 'choose' && b.length) b[Math.floor(R() * b.length)].click();
      else if (d.abort) d.abort();
      else if (ui.kind === 'talk') d.chat.leave();
      else screens.close();
    }
    step(0.25);
    if (!d.mall.in) {
      left++;
      d.activity = null;
      if (ui.kind) screens.close();
      d.mall.enter();
      step(0.2);
      continue;
    }
    metres += Math.hypot(player.pos.x - was.x, player.pos.z - was.z);
    const p = player.pos,
      x = p.x - O.x,
      z = p.z - O.z,
      y = p.y - O.y;
    floors[floorOf(y)] = (floors[floorOf(y)] ?? 0) + 1;
    if (!Number.isFinite(x + y + z) || y < -STOREY - 0.2 || y > 2 * STOREY + 2.5 || Math.abs(x) > 44 || Math.abs(z) > 21)
      bugs.push(`outside: ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
    stuck = player.mode === 'walk' && mallInside.world.blocked(p.x, p.z, 0.05, p.y + 0.5) ? stuck + 1 : 0;
    if (stuck === 6) bugs.push(`inside a wall: ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
  }
  keys.clear();
  return {
    ok: !bugs.length && !rescue.errors.length,
    floors,
    left,
    metres: Math.round(metres),
    bugs: bugs.slice(0, 10),
    errors: rescue.errors,
  };
}
