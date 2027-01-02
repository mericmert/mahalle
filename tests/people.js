/**
 * Conversation bot. Open http://localhost:5178/?debug, then in the console:
 *   const { people } = await import('/tests/people.js'); await people()
 * It walks up to people, orders by typing and by number, and checks what comes back.
 */
import { bot, press, wait } from './playthrough.js';
import { PLACES } from '/src/data/places.js';
import { MENU, PEOPLE } from '/src/data/dialogue.js';
export async function people() {
  const { g, p, s, d, keys, step, go, order, expect, log } = bot(),
    lines = [];
  g.voice.instant = true;
  const say = g.ui.talk.bind(g.ui);
  g.ui.talk = (...a) => {
    const v = say(...a),
      line = v.line;
    v.line = (w, t, me) => {
      lines.push(`${w}: ${t}`);
      line(w, t, me);
    };
    return v;
  };
  const near = async (x, z, r = 0.9) => {
      for (let n = 0; g.ui.kind !== 'talk' && n < 5; n++) {
        go(x, z, { near: r, sneak: () => false });
        step(0.1);
        press('KeyE');
      }
      await wait();
      expect('someone to talk to', g.ui.kind === 'talk');
    },
    type = async (t) => {
      const box = document.querySelector('.talk input');
      box.value = t;
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter' }));
      await wait();
      step(0.2);
    },
    leave = () => {
      press('Escape');
      step(0.2);
      expect('conversation closed', g.mode === 'play');
    };
  const waits = [],
    till = async () => {
      waits.push(order());
      await wait();
      expect('our turn at the till', g.ui.kind === 'talk');
    };
  const eat = (side, t) => {
    for (let n = t.left; n > 0; n--) {
      press(side === 'R' ? 'KeyX' : 'KeyV');
      step(2.6);
      expect(`${t.name}: ${n - 1} left`, t.left === n - 1);
    }
    step(1);
  };
  s.hour = 9;
  await till();
  s.energy = 20;
  await type('Bir Ice Americano alabilir miyim?');
  {
    const asked = g.state.orders,
      app = () => document.querySelector('.cafeapp');
    expect('asks for the code first', asked === 0 && document.querySelectorAll('.talk .opts button').length === 2);
    press('Digit1');
    await wait();
    step(0.6);
    expect('app open, phone in the hand', !!app() && (p.h.L.item?.phone || p.h.R.item?.phone));
    press('Escape');
    step(0.6);
    expect('Esc closes only the app', !app() && g.ui.kind === 'talk' && !p.h.L.item?.phone);
    press('Digit1');
    await wait();
    press('Digit1');
    expect('the code is shown', /^\d \d \d \d$/.test(app().querySelector('.paper > b').textContent));
    press('Digit1');
    await wait();
    step(0.6);
    expect('code said, app gone, on the card', !app() && lines.some((t) => /Kodum \d \d \d \d\./.test(t)) && s.stamps === 1);
  }
  expect('iced americano in hand', p.h.R.item?.straw && s.hands.R.left === 6 && s.energy < 22 && s.orders === 1);
  await type('türk kahvesi lütfen');
  await type('orta');
  await type('uygulamam yok');
  expect('second order', s.orders === 2 && s.hands.R.model === 'turk');
  for (const m of MENU) {
    await type(m.want);
    if (m.ask) await type('sade');
    if (m.coffee) await type('yok');
    leave();
    const side = ['simit', 'kruvasan', 'cheesecake'].includes(m.model) ? 'L' : 'R',
      t = s.hands[side];
    expect(`${m.name} in hand`, t?.name === m.name);
    s.energy = 10;
    eat(side, t);
    expect(`${m.name} finished`, Math.abs(s.energy - 10 - m.energy) < 8 && !p.h[side].item);
    await till();
  }
  leave();
  s.story = 12;
  await near(PLACES.cart.x + Math.sin(PLACES.cart.yaw) * 1.1, PLACES.cart.z + Math.cos(PLACES.cart.yaw) * 1.1);
  press('Digit1');
  await wait();
  leave();
  expect('simit in hand', s.hands.L?.model === 'simit');
  s.energy = 10;
  p.sneak = false;
  keys.add('KeyW');
  eat('L', s.hands.L);
  keys.clear();
  expect('simit eaten while walking', !s.hands.L && s.energy > 26);
  log.push(['seconds in the queue', waits.join(' ')]);
  const sat = g.cafe.list.find((q) => q.state === 'sit');
  expect('guests sit down', !!sat);
  for (const q of g.guards) {
    go(q.staff.x + Math.sin(q.staff.yaw) * 1.2, q.staff.z + Math.cos(q.staff.yaw) * 1.2, { near: 1, limit: 200 });
    step(0.1);
    press('KeyE');
    await wait();
    expect('guard to talk to', g.ui.kind === 'talk');
    await type('robot gördünüz mü');
    expect('guard answers', lines.at(-1).includes(q.who.robots));
    leave();
  }
  const a = g.staff[0];
  await near(a.x, a.z + 1, 1.6);
  await type('kolay gelsin');
  leave();
  let q = null,
    who = null;
  const pass = d.chat.passer.bind(d.chat);
  d.chat.passer = (k, id) => {
    who = k;
    pass(k, id);
  };
  for (let n = 0; g.ui.kind !== 'talk' && n < 30; n++) {
    q = g.crowd.people
      .filter((k) => !k.home && !k.dog) // beside a dog, E pets the dog
      .sort((m, k) => Math.hypot(m.x - p.pos.x, m.z - p.pos.z) - Math.hypot(k.x - p.pos.x, k.z - p.pos.z))[0];
    go(q.x, q.z, { near: 1.5, repath: 2 });
    step(0.02);
    if (d.near?.text() === 'Konuş') press('KeyE');
  }
  await wait();
  expect('passer-by stops', g.ui.kind === 'talk');
  await type('saat kaç');
  const x = who.x;
  step(1);
  expect('stands still while talking', Math.abs(who.x - x) < 0.3);
  leave();
  press('KeyB');
  step(0.1);
  expect('car finder on', d.chat.finding > 0);
  return { log, lines };
}
/** Every dog: it keeps up with its owner for a while, and can be petted where it stands. */
export async function dogs(secs = 60) {
  const g = window.__game,
    { dogs, director: d, player: p } = g,
    log = [];
  for (const q of dogs) {
    let worst = 0;
    const o = q.owner.h.root.position;
    for (let t = 0; t < secs; t += 1) {
      p.teleport(o.x + 9, o.z + 2);
      g.step(1);
      if (q.root.visible) worst = Math.max(worst, Math.hypot(q.x - o.x, q.z - o.z));
    }
    if (!q.root.visible) {
      log.push([q.name, 'owner is away']);
      continue;
    }
    const away = Math.hypot(q.x - o.x, q.z - o.z) || 1,
      side = q.owner.h.root.rotation.y - 1.2; // a dog on a lap has the table in front of it
    if (q.lap) p.teleport(q.x + Math.sin(side) * 0.75, q.z + Math.cos(side) * 0.75);
    else p.teleport(q.x + ((q.x - o.x) / away) * 0.7, q.z + ((q.z - o.z) / away) * 0.7);
    p.pos.y = o.y;
    g.step(0.1);
    const text = d.near?.text(),
      spot = d.spots.find((k) => (!k.on || k.on()) && k.text() === `Sev: ${q.name}`);
    spot.act();
    g.step(0.5);
    if (!q.happy || p.mode !== 'crouch') throw new Error(`${q.name} was not petted`);
    g.step(3);
    if (p.mode !== 'walk') throw new Error('still crouching');
    if (worst > 3.5) throw new Error(`${q.name} fell behind: ${worst.toFixed(1)} m`);
    log.push([q.name, `${text}, at most ${worst.toFixed(1)} m away`]);
  }
  return log;
}

/** Aleyna, Meriç, Mehmet and Koda: always there, all can be talked to, Koda can be petted by E and by asking. */
export async function friends() {
  const g = window.__game,
    { director: d, player: p, state: s } = g,
    { aleyna, meric, mehmet, koda } = d.friends,
    log = [],
    check = (what, ok) => {
      log.push([what, ok ? 'ok' : 'FAILED']);
      if (!ok) throw new Error(`failed: ${what} | ${JSON.stringify(log)}`);
    },
    tick = () => new Promise((r) => setTimeout(r, 30)),
    stand = (q, a, r) => {
      p.teleport(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, a + Math.PI);
      g.step(0.1);
    };
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.voice.instant = true;
  for (const hour of [4, 9, 15, 23]) {
    s.hour = hour;
    stand(meric, meric.yaw + 2.2, 3);
    check(`there at ${hour}`, aleyna.h.root.visible && meric.h.root.visible && mehmet.h.root.visible && koda.root.visible);
  }
  for (const q of [aleyna, meric, mehmet]) {
    stand(q, q.yaw + 1.9, 0.95); // at their left elbow, away from Koda and the next table
    check(`${q.name}: prompt`, d.near?.text() === `${q.with} konuş`);
    for (const topic of PEOPLE[q.id].topics) {
      d.chat.open(q.id, { voice: q.voice, h: q.h, at: q });
      await tick();
      d.chat.said(topic.ask ?? topic.keys[0]);
      await tick();
      await tick();
      check(
        `${q.name}: ${topic.id}`,
        topic.act === 'koda' ? koda.happy > 0 : topic.end ? g.ui.kind !== 'talk' : g.ui.kind === 'talk',
      );
      if (g.ui.kind === 'talk') d.chat.leave();
      g.step(3);
    }
  }
  koda.happy = 0;
  stand(koda, aleyna.yaw - 1.2, 0.75);
  check('Koda: prompt', d.near?.text() === 'Sev: Koda');
  d.near.act();
  g.step(0.3);
  check('Koda: petted', koda.happy > 0);
  const c = g.cafe.chairs.filter((k) => [aleyna, meric, mehmet].some((q) => Math.hypot(k.x - q.x, k.z - q.z) < 0.5));
  check('nobody else can take their chairs', !c.length);
  const apart = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  check('Meriç and Mehmet face each other', apart(meric, mehmet) < 1.6 && Math.cos(meric.yaw - mehmet.yaw) < -0.99);
  check('Aleyna has a table of her own', apart(aleyna, meric) > 2 && apart(aleyna, mehmet) > 2);
  const kept = g.cafe.chairs.filter((k) => k.kept);
  check('one chair at her table, for the player', kept.length === 1 && apart(kept[0], aleyna) < 1.6);
  for (let t = 0; t < 400; t++) {
    g.step(1, 0.05, false);
    if (kept[0].by) check('no guest sits there', false);
  }
  return log;
}

/** Ask several passers-by and guests the same question: nobody may repeat another's answer. */
export async function answers() {
  const g = window.__game,
    { director: d } = g,
    tick = () => new Promise((r) => setTimeout(r, 20)),
    heard = new Map(),
    names = new Set(),
    log = [];
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.voice.instant = true;
  const all = [
    ...g.crowd.people.map((q) => [q, 'passer']),
    ...g.cafe.list.map((q) => [q, 'guest']),
    ...d.regulars.map((q) => [q, 'guest']),
  ];
  for (const [q, id] of all) {
    d.chat.passer(q, id);
    await tick();
    d.chat.said('Robotları gördünüz mü?');
    await tick();
    const line = [...document.querySelectorAll('.talk .lines > *')].at(-1)?.textContent ?? '';
    d.chat.leave();
    const by = heard.get(line);
    if (by && by !== q.who) throw new Error(`${q.who.name} and ${by.name} both say ${line}`);
    heard.set(line, q.who);
    if (names.has(q.who.name)) throw new Error(`two people are ${q.who.name}`);
    names.add(q.who.name);
    log.push(`${q.who.name}: ${line}`);
  }
  return { people: all.length, answers: heard.size, log };
}
