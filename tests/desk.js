/** Sits on every chair of the café, then takes the laptop out, codes and gets up. On /?debug&fresh: await (await import('/tests/desk.js')).desk() */
import { bot, press, wait } from './playthrough.js';
import { CHAIRS, indoors } from '/src/world/cafeMap.js';

export async function desk() {
  const { g, p, s, d, keys, step, expect, log } = bot(),
    c = (x) => `chair at ${x.x.toFixed(1)}, ${x.z.toFixed(1)}`;
  let tried = 0;
  for (const q of CHAIRS) {
    if (q.by) continue; // a guest sits there
    tried++;
    const at = q.step ?? { x: q.x - Math.sin(q.yaw) * 0.7, z: q.z - Math.cos(q.yaw) * 0.7 };
    p.teleport(at.x, at.z, q.yaw);
    step(0.3);
    const text = document.querySelector('#prompt span').textContent;
    if (d.near?.text() !== 'Otur') {
      log.push(['no seat offered', `${c(q)}: ${text}`]);
      continue;
    }
    press('KeyE');
    step(0.5);
    expect(`sits: ${c(q)}`, p.mode === 'sit');
    keys.add('KeyW');
    step(0.4);
    keys.clear();
    step(0.3);
    expect(
      `gets up inside: ${c(q)}`,
      p.mode === 'walk' && indoors(p.pos.x, p.pos.z) && !g.world.blocked(p.pos.x, p.pos.z, 0.1, p.pos.y + 0.4),
    );
  }
  log.push(['chairs tried', tried]);
  const w = CHAIRS.find((q) => q.work && !q.by);
  d.desk.sit(w);
  step(0.5);
  press('KeyE');
  step(1);
  expect('laptop is out', d.desk.out);
  press('KeyE');
  await wait();
  expect('work menu', g.ui.kind === 'choose');
  press('Digit1');
  await wait();
  expect('coding', g.ui.kind === 'code');
  const before = s.code;
  for (let n = 0; g.ui.kind === 'code' && n < 200; n++) {
    const game = d.desk.game;
    if (game.picked === null) press(`Digit${game.q.answer + 1}`);
    step(0.5);
  }
  expect('code points earned', s.code > before);
  keys.add('KeyS');
  step(0.5);
  keys.clear();
  expect('up again, laptop put away', p.mode === 'walk' && !d.desk.out);
  return log;
}
