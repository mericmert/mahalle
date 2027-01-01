/** Plays any hacking game like a person: looks, decides, presses. Returns whether it was won. */
import { RouteGame } from '/src/game/breakers.js';

export function solve(g, step) {
  const { keys, director: d } = g,
    m = d.lastTune,
    hold = (list, t = 0.05) => {
      keys.clear();
      for (const k of list) keys.add(k);
      step(t);
      keys.clear();
    };
  let n = 0;
  while (g.ui.kind === 'game' && d.lastTune === m && n++ < 4000) {
    if (m.done) {
      hold([], 0.2);
      continue;
    }
    if (m.target) {
      const q = m.target,
        k = [];
      if (Math.abs(q.f - m.f) > 0.035) k.push(q.f > m.f ? 'KeyD' : 'KeyA');
      if (Math.abs(q.a - m.a) > 0.035) k.push(q.a > m.a ? 'KeyW' : 'KeyS');
      hold(k, 0.12);
    } else if (m.half) {
      hold(m.inside ? ['Space'] : [], 1 / 30);
      if (!m.inside) hold([], 1 / 60);
    } else if (m.list) {
      if (m.showing) hold([], 0.1);
      else {
        hold([['KeyW', 'KeyD', 'KeyS', 'KeyA'][m.list[m.at]]], 1 / 30);
        hold([], 0.12);
      }
    } else if (m.walls) {
      const way = m.path(m)?.[1],
        danger = (x, y) => m.guards.some((q) => q.x === x && Math.abs(q.y - y) <= 1);
      if (!way) throw new Error('maze without a way out');
      if (danger(way.x, way.y) && !RouteGame.GUARDS.includes(m.x)) hold([], 0.05);
      else {
        hold([way.y < m.y ? 'KeyW' : way.x > m.x ? 'KeyD' : way.y > m.y ? 'KeyS' : 'KeyA'], 1 / 30);
        hold([], 1 / 30);
      }
    }
  }
  keys.clear();
  step(0.1);
  return m.won;
}
