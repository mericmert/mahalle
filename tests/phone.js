// The phone: in the pocket, in the hand while hacking, and what the hands held is back afterwards.
// On /?debug&fresh: (await import('/tests/phone.js')).phone()
import { treat } from '../src/game/treats.js';
import { ready } from './boot.js';

export async function phone() {
  await ready();
  const g = window.__game,
    d = g.director,
    log = [],
    check = (what, ok, more = '') => log.push([what, ok ? 'ok' : 'FAILED', more]),
    fill = (k, model) => {
      g.state.hands[k] = model && treat(model, model, { energy: 1, mood: 1 });
      d.hands.show(k);
    },
    /** What each hand shows: 'phone', 'treat' or '-'. */
    hands = () => ['L', 'R'].map((k) => ((q) => (!q ? '-' : q.phone ? 'phone' : 'treat'))(g.player.h[k].item)).join(' '),
    hack = () => (d.tune('Test', 1, 0, () => {}), g.step(0.6, 0.02));
  for (const [L, R, during] of [
    [null, null, 'phone -'],
    [null, 'ice', 'phone treat'],
    ['simit', null, 'treat phone'],
    ['simit', 'ice', 'phone treat'],
  ]) {
    fill('L', L);
    fill('R', R);
    const was = hands(),
      bag = g.player.bag.parent === g.player.h.hips;
    check(`${was}: nothing on the arm`, !was.includes('phone'));
    hack();
    check(`${was}: phone out`, hands() === during && d.hands.up === 1, hands());
    d.abort();
    g.step(1, 0.02);
    check(`${was}: back as before`, hands() === was && bag === (g.player.bag.parent === g.player.h.hips), hands());
  }
  fill('L', null);
  d.scanCool = 0;
  d.scan();
  g.step(0.5, 0.02);
  check('scan: a glance at the phone', hands() === 'phone treat', hands());
  d.hands.any();
  check('drinking puts it away', hands() === '- treat' && d.hands.busy, hands());
  g.step(4, 0.02);
  hack();
  d.activity = null; // whatever ends a hack, the phone goes away
  g.step(1, 0.02);
  check('ended from outside', hands() === '- treat', hands());
  d.closePanel();
  fill('R', null);
  return log;
}
