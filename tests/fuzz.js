/**
 * A careless player: presses random keys, opens every panel, drives, sits, orders, and is thrown to random places,
 * hour and light included. After every half second the game must still make sense. Returns what broke, with the seed.
 * window.FUZZ shows progress while it runs.
 */
import { CHAIRS } from '/src/world/cafeMap.js';
import { PLACES } from '/src/data/places.js';
import { SITES, TRIALS, DEVICES } from '/src/data/operations.js';
const KEYS = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'Space',
  'KeyE',
  'KeyF',
  'KeyR',
  'KeyQ',
  'KeyC',
  'KeyX',
  'KeyV',
  'KeyT',
  'KeyG',
  'KeyB',
  'KeyH',
  'KeyJ',
  'KeyM',
  'KeyK',
  'KeyO',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Escape',
  'Enter',
  'ArrowLeft',
  'ArrowRight',
];
export async function fuzz(rounds = 400, seed = 1) {
  const g = window.__game,
    p = g.player,
    s = g.state,
    out = { seed, rounds: 0, problems: {}, modes: {} };
  let a = seed * 7919;
  const r = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    pick = (l) => l[Math.floor(r() * l.length)];
  document.querySelector('#view').requestPointerLock = () => {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  const key = (type, code) =>
    window.dispatchEvent(
      new KeyboardEvent(type, { code, key: code.replace(/^Key|^Digit/, ''), bubbles: true, cancelable: true }),
    );
  const bad = (what, info) => {
    const e = (out.problems[what] ??= { n: 0, first: info, round: out.rounds });
    e.n++;
  };
  const spots = [
    ...Object.values(PLACES).filter((q) => typeof q.x === 'number'),
    ...CHAIRS,
    ...g.robots.list,
    ...SITES,
    ...TRIALS,
    ...DEVICES,
    PLACES.home,
    PLACES.home,
    { x: 34, z: -74 },
    g.polo.home,
    g.merc.home,
    g.player.scooter.position,
    { x: -60, z: -30 },
    { x: 150, z: -200 },
  ];
  const numbers = (o, path = '') => {
    for (const [k, v] of Object.entries(o))
      if (typeof v === 'number' && !Number.isFinite(v)) bad(`not a number: ${path}${k}`, v);
      else if (v && typeof v === 'object' && !Array.isArray(v) && path.length < 30) numbers(v, `${path}${k}.`);
  };
  const oops = (e) =>
    bad(`error: ${e.message ?? e.reason?.message ?? e}`, (e.error ?? e.reason)?.stack?.split('\n').slice(0, 4).join(' | '));
  addEventListener('error', oops);
  addEventListener('unhandledrejection', oops);
  let last = '';
  const tell = g.rescue.tell;
  g.rescue.tell = (t, why) => {
    if (why) {
      bad('player had to be rescued', `${why} | ${last}`);
      (out.where ??= []).push(why);
    }
    tell(t);
  }; // rescues must be rare: each one hides a bug
  const down = new Set();
  for (let i = 0; i < rounds; i++) {
    out.rounds = i;
    window.FUZZ = out;
    const what = [];
    try {
      if (r() < 0.07 && g.mode === 'play' && !p.aboard && p.mode === 'walk' && !g.director.home.in) {
        const q = pick(spots);
        p.teleport(q.x + (r() - 0.5) * 2, q.z + (r() - 0.5) * 2, r() * 6.28);
        g.step(0.1); // the game needs a moment to push the player out of a wall
        what.push('teleport');
      }
      if (r() < 0.05 && g.mode === 'play' && !p.aboard && p.mode === 'walk' && !g.director.home.in) {
        const c = s.merc.won && r() < 0.5 ? g.merc : g.polo;
        p.teleport(c.pos.x + 1.9, c.pos.z, 0);
        g.step(0.1);
        key('keydown', 'KeyF');
        key('keyup', 'KeyF');
        what.push('to the car');
      }
      if (g.mode !== 'play' && r() < 0.3) {
        key('keydown', 'Escape');
        key('keyup', 'Escape');
        what.push('Escape');
      }
      if (i === 5) s.scooter = true;
      if (i === 9 && !s.merc.won) g.director.claim();
      if (r() < 0.05) s.hour = r() * 24;
      if (r() < 0.03) s.energy = r() * 100;
      if (r() < 0.03) s.sparks += 1;
      if (r() < 0.03) s.data += 60;
      for (let k = 0; k < 1 + r() * 3; k++) {
        const c = pick(KEYS);
        if (down.has(c) && r() < 0.7) {
          key('keyup', c);
          down.delete(c);
        } else {
          key('keydown', c);
          down.add(c);
        }
        what.push(c);
      }
      if (r() < 0.15) {
        for (const c of down) key('keyup', c);
        down.clear();
      }
      if (r() < 0.25) {
        const b = [...document.querySelectorAll('#overlay button')].filter(
          (q) => !/sıfırla|silmek/i.test(q.textContent) && q.offsetParent,
        );
        if (b.length) {
          const q = pick(b);
          what.push(`[${q.textContent.slice(0, 20)}]`);
          q.click();
        }
      }
      if (r() < 0.02) window.dispatchEvent(new Event('blur'));
      g.step(0.5, r() < 0.1 ? 0.05 : 1 / 60);
    } catch (e) {
      bad(`error: ${e.message}`, `${what.join(' ')} :: ${e.stack.split('\n').slice(0, 4).join(' | ')}`);
    }
    for (const m of [
      g.mode,
      `panel ${g.ui.kind}`,
      p.driving ? 'driving' : p.riding ? 'riding' : p.mode,
      g.director.desk.out && 'laptop',
      p.pos.y < -2 && 'car park',
      g.director.home.in && 'at home',
      g.director.ops.inside && 'operation',
      g.director.trials.on && 'trial',
    ])
      if (m) out.modes[m] = (out.modes[m] ?? 0) + 1; // what was covered
    const q = p.pos,
      at = `${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)} mode ${p.mode} ${g.mode} after ${what.join(' ')}`;
    last = at;
    numbers(s);
    for (const k of ['x', 'y', 'z']) {
      if (!Number.isFinite(q[k])) bad(`player.${k}`, at);
      for (const c of [g.polo, g.merc]) if (!Number.isFinite(c.pos[k])) bad(`car.${k}`, at);
      if (!Number.isFinite(g.camera.position[k])) bad(`camera.${k}`, at);
    }
    if (!p.aboard && p.mode === 'walk' && g.world.blocked(q.x, q.z, 0, q.y + 0.4) && q.y > -0.5)
      bad('player inside something solid', at);
    if (q.y < -6 || (q.y > 40 && !g.director.home.in)) bad('player fell or flew', at);
    if (s.energy < 0 || s.energy > 100 || s.mood < 0 || s.mood > 100 || s.sparks < 0 || s.data < 0)
      bad('meter out of range', `${s.energy} ${s.mood} ${s.sparks}`);
    const shown = !!document.querySelector('#overlay')?.childElementCount && !document.querySelector('#overlay').hidden;
    if (g.mode === 'play' && shown) bad('panel left open while playing', at);
    if (g.mode !== 'play' && !shown) bad('stuck without a panel', at);
    if (CHAIRS.filter((c) => c.by === 'me').length !== (g.director.desk.chair ? 1 : 0)) bad('chair not given back', at);
    if (g.director.desk.chair && p.mode !== 'sit') bad('has a chair but is not sitting', at);
    for (const c of g.robots.list) if (!Number.isFinite(c.x + c.z)) bad(`robot ${c.id}`, at);
    if (i % 20 === 0) await new Promise((t) => setTimeout(t));
  }
  for (const c of down) key('keyup', c);
  g.rescue.tell = tell;
  removeEventListener('error', oops);
  removeEventListener('unhandledrejection', oops);
  out.rounds = rounds;
  out.done = true;
  return out;
}
