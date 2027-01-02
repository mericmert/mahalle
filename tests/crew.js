// Ceyda and the three who clear the tables. On /?debug&fresh: (await import('/tests/crew.js')).crew()
import { PEOPLE } from '../src/data/dialogue.js';
import { FULL } from '../src/world/service.js';
import { treat } from '../src/game/hands.js';

const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
function setup() {
  const g = window.__game,
    log = [];
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.voice.instant = true;
  return {
    g,
    log,
    d: g.director,
    check(what, ok, more = '') {
      log.push([what, ok ? 'ok' : 'FAILED', more]);
      if (!ok) throw new Error(`failed: ${what} ${more} | ${JSON.stringify(log)}`);
    },
  };
}
/** Every question Ceyda can be asked. */
export async function ceyda() {
  const { g, d, log, check } = setup(),
    q = d.ceyda;
  g.player.teleport(q.x + Math.sin(q.yaw) * 1.2, q.z + Math.cos(q.yaw) * 1.2, q.yaw + Math.PI);
  g.step(0.2);
  check('prompt', d.near?.text() === 'Ceyda (Müdür): konuş', d.near?.text());
  for (const t of PEOPLE.ceyda.topics) {
    d.chat.open('ceyda', { voice: 'ceyda', h: q.h, at: q });
    await tick();
    d.chat.said(t.ask ?? t.keys[0]);
    await tick();
    await tick();
    check(t.id, t.end ? g.ui.kind !== 'talk' : g.ui.kind === 'talk');
    if (g.ui.kind === 'talk') d.chat.leave();
    g.step(0.1);
  }
  return log;
}
/** All five of the staff: the prompt appears, also beside a free chair, and every question gets an answer. Then every cup on a desk stands on it. */
export async function staff() {
  const { g, d, log, check } = setup(),
    { player } = g,
    { cafe } = d,
    { toWorld, TILL } = await import('/src/world/cafeMap.js'),
    { underside } = await import('/src/actors/treats.js'),
    { MENU } = await import('/src/data/dialogue.js'),
    stand = (x, z, at) => {
      player.teleport(x, z, Math.atan2(at.x - x, at.z - z));
      g.step(0.05);
    },
    all = [
      ['bar', 'Melda', () => stand(...toWorld(-15.35, -7.3), TILL)],
      ['bar', 'Evrim', () => stand(...toWorld(cafe.maker.lx, -7.3), cafe.maker)],
      ...d.crew.list.map((w) => [
        'crew',
        w.who.name.split(',')[0],
        () => {
          for (let a = 0; a < 6; a++) {
            stand(w.x + Math.sin(a) * 1, w.z + Math.cos(a) * 1, w);
            if (d.near?.text().startsWith(w.who.name.split(',')[0])) return;
          }
        },
      ]),
    ];
  for (const [id, name, go] of all) {
    const said = new Set();
    for (const t of [...PEOPLE[id].topics, { id: 'joke', ask: 'Bir espri patlatsana.' }]) {
      go();
      check(`${name}: prompt`, d.near?.text().startsWith(name), d.near?.text());
      d.key('KeyE');
      await tick();
      d.chat.said(t.ask ?? t.keys[0]);
      await tick();
      await tick();
      const line = [...document.querySelectorAll('.talk .lines p')].at(-1)?.textContent;
      if (!t.end) check(`${name}: ${t.id}`, line?.startsWith(name), line);
      if (t.id === 'joke') said.add(line);
      if (g.ui.kind === 'talk') d.chat.leave();
      g.step(0.1);
    }
    check(`${name}: another joke`, said.size === 2, [...said].join(' | '));
  }
  const desks = cafe.chairs.filter((c) => c.work && !c.by);
  for (const m of MENU.filter((q) => !['cheesecake', 'kruvasan'].includes(q.model))) {
    const w = cafe.list.find((q) => q.state === 'sit' && !q.cup),
      c = desks.pop();
    if (!w || !c) break;
    w.seat.by = null;
    cafe.stub(w);
    cafe.drop(w);
    w.order = m;
    cafe.serve(w);
    cafe.sit(w, c);
    const gap = w.cup.group.position.y + underside(w.cup) - c.top;
    check(`${m.id} stands on the desk`, Math.abs(gap) < 0.004, gap.toFixed(3));
  }
  return log;
}
/** Cold on the terrace: complaints, the remote control, the stick at all four buttons, warm guests, and everything back in its place. */
export async function warm() {
  const { g, d, log, check } = setup(),
    { toWorld } = await import('/src/world/cafeMap.js'),
    { HEATING } = await import('/src/data/dialogue.js'),
    { warmth } = d.crew,
    { units, stick } = warmth.heaters,
    ebru = d.crew.list[2],
    { cafe } = d,
    said = [],
    bad = [],
    speak = cafe.speak,
    lines = (k) => Object.values(HEATING[k] ?? HEATING.ebru[k]).flat(),
    heard = (k) => said.some((t) => lines(k).includes(t)),
    tip = stick.position.clone();
  cafe.speak = function (who, text, ...more) {
    said.push(text);
    return speak.call(this, who, text, ...more);
  };
  g.voice.stop(); // a line that is still playing takes real seconds
  let was = { x: ebru.x, z: ebru.z },
    secs = 0;
  const run = async (s, until = () => false) => {
    for (let t = 0; t < s; t += 0.05) {
      const before = units.filter((u) => u.on).length;
      g.step(0.05, 0.05, false);
      secs += 0.05;
      if (d.world.blocked(ebru.x, ebru.z, 0.12, 0.4)) bad.push(['in the furniture', +ebru.x.toFixed(2), +ebru.z.toFixed(2)]);
      if (Math.hypot(ebru.x - was.x, ebru.z - was.z) > 0.2) bad.push(['jumped']);
      was = { x: ebru.x, z: ebru.z };
      const u = units.find((q) => q.on && q.t < 0.06);
      if (u && units.filter((q) => q.on).length > before) {
        // the tip of the stick is at the button the moment it goes on
        const rod = warmth.stick.group.children[0];
        rod.localToWorld(tip.set(0, 0.75, 0));
        const gap = Math.hypot(tip.x - u.x, tip.y - u.y, tip.z - u.z);
        if (gap > 0.06) bad.push(['stick beside the button', u.i, +gap.toFixed(3)]);
      }
      if (until()) return true;
      if (Math.round(t * 20) % 200 === 0) await tick(0);
    }
    return false;
  };
  try {
    for (const round of [1, 2]) {
      said.length = 0;
      g.player.teleport(...toWorld(-9.6, 3), 0);
      check(`${round}: off at first`, units.every((u) => !u.on));
      check(`${round}: somebody is cold`, await run(40, () => heard('cold')));
      check(`${round}: remote`, await run(60, () => ebru.h.R.item === warmth.remote));
      check(`${round}: it does nothing`, await run(60, () => heard('plan')) && units.every((u) => !u.on) && heard('dead'));
      check(`${round}: stick fetched`, (await run(40, () => ebru.h.R.item === warmth.stick)) && !stick.visible);
      check(`${round}: all four glow`, await run(90, () => warmth.heaters.lit), units.map((u) => u.on).join());
      check(`${round}: a guest is warm`, await run(30, () => heard('warm')));
      check(`${round}: stick back, hands free`, (await run(40, () => !warmth.running)) && stick.visible && !ebru.h.R.item && !ebru.busy);
      check(`${round}: nobody shivers`, cafe.list.every((q) => !q.cold));
      log.push(['seconds so far', Math.round(secs)]);
      g.player.teleport(...toWorld(-14, -4), 0);
      if (round === 1) check('they go off again', await run(700, () => units.every((u) => !u.on)));
    }
    check('no slips', !bad.length, JSON.stringify(bad.slice(0, 8)) + bad.length);
  } finally {
    cafe.speak = speak;
  }
  return log;
}
/** Ceyda on her rounds for some minutes: whom she talks to, and whether she comes to the player, seated and standing. */
export async function host(minutes = 8) {
  const { g, d, log, check } = setup(),
    { ceyda: q, cafe } = d,
    bad = [],
    said = [],
    speak = cafe.speak;
  cafe.speak = function (who, text, at, name, ...more) {
    if (who === 'ceyda' || at.with === q) said.push(`${name}: ${text}`);
    return speak.call(this, who, text, at, name, ...more);
  };
  let was = { x: q.x, z: q.z },
    homes = 0,
    home = true;
  const run = async (s, until = () => false) => {
    was = { x: q.x, z: q.z };
    for (let t = 0; t < s; t += 0.05) {
      g.step(0.05, 0.05, false);
      if (!q.atHome && d.world.blocked(q.x, q.z, 0.12, 0.4)) bad.push(['in the furniture', +q.x.toFixed(2), +q.z.toFixed(2)]);
      if (Math.hypot(q.x - was.x, q.z - was.z) > 0.2) bad.push(['jumped', +q.x.toFixed(2), +q.z.toFixed(2)]);
      was = { x: q.x, z: q.z };
      if (q.atHome && !home) homes++;
      home = q.atHome;
      if (until()) return true;
      if (Math.round(t * 20) % 200 === 0) await tick(0);
    }
    return false;
  };
  try {
    g.player.teleport(q.x + 3, q.z - 1, 0);
    d.ceyda.guest = () => null; // first without the player
    await run(minutes * 60);
    check('visits', q.last.size >= minutes, q.last.size);
    check('goes back to her place', homes > 1, homes);
    check('says goodbye', said.some((t) => /bekleriz|buyurun|bakın!/.test(t)), said.length);
    d.ceyda.guest = () => d.idle();
    for (const [where, smoke, work] of [
      ['standing', null],
      ['inside', false, false],
      ['terrace', true, false],
      ['work area', false, true],
    ]) {
      const seat = smoke === null ? null : d.cafe.chairs.find((k) => !k.by && !k.cup && !k.crew && k.smoke === smoke && k.work === work);
      if (seat) {
        g.player.teleport(seat.x, seat.z, 0);
        d.desk.sit(seat);
      } else g.player.teleport(q.x + 2.5, q.z + 3, 0);
      for (const answer of ['İyiyim, sağ ol. Sen nasılsın?', null]) {
        q.next = 0;
        check(`${where}: she comes`, await run(120, () => !!q.asking));
        const far = Math.hypot(q.x - g.player.pos.x, q.z - g.player.pos.z);
        check(`${where}: stands beside you`, far > 0.5 && far < 1.7, far.toFixed(2));
        g.step(0.1);
        check(`${where}: prompt`, d.near?.text() === 'Ceyda (Müdür): cevap ver', d.near?.text());
        if (answer) {
          d.near.act();
          await tick();
          d.chat.said(answer);
          await tick();
          await tick();
          check(`${where}: talking`, g.ui.kind === 'talk');
          d.chat.said('Sonra konuşuruz Ceyda.');
          await tick();
          await tick();
        }
        check(`${where}: lets you be`, await run(25, () => !q.ask) && g.ui.kind !== 'talk' && (!seat || d.desk.chair === seat));
      }
      if (seat) d.desk.stand();
      g.step(0.5);
    }
  } finally {
    cafe.speak = speak;
    d.ceyda.guest = () => d.idle();
  }
  check('not in the furniture, no jumps', !bad.length, JSON.stringify(bad.slice(0, 8)) + bad.length);
  return { visits: q.last.size, homes, said: said.slice(0, 24), log };
}
/** Watches the workers for some minutes, then drinks up at a table and answers them both ways. */
export async function crew(minutes = 5) {
  const { g, d, log, check } = setup(),
    { service, crew: c } = d,
    { chairs } = d.cafe,
    bad = [];
  let cups = 0,
    emptied = 0;
  const take = service.take.bind(service),
    was = c.list.map(() => ({ x: 0, z: 0 }));
  service.take = (q) => (cups++, take(q));
  const run = async (s, until = () => false) => {
    was.forEach((p) => (p.x = 0)); // they walked on unwatched since the last run: that is no jump
    for (let t = 0; t < s; t += 0.05) {
      const before = service.trays.map((q) => q.butts);
      g.step(0.05, 0.05, false);
      service.trays.forEach((q, i) => before[i] >= FULL && !q.butts && emptied++);
      c.list.forEach((w, i) => {
        if (d.world.blocked(w.x, w.z, 0.12, 0.4)) bad.push([w.who.name, +w.x.toFixed(2), +w.z.toFixed(2)]);
        if (was[i].x && Math.hypot(w.x - was[i].x, w.z - was[i].z) > 0.2) bad.push([w.who.name, 'jumped']);
        was[i] = { x: w.x, z: w.z };
      });
      if (until()) return true;
      if (Math.round(t * 20) % 200 === 0) await tick(0);
    }
    return false;
  };
  const q = d.ceyda;
  g.player.teleport(q.x + 1, q.z + 1, 0);
  await run(minutes * 60);
  check('cups carried off', cups > minutes, cups);
  check('ashtrays emptied', emptied > 0, emptied);
  check('no heap of old cups', chairs.filter((k) => k.cup && !k.by).length < 12, chairs.filter((k) => k.cup && !k.by).length);
  check('nobody in the furniture', bad.length < 5, JSON.stringify(bad.slice(0, 8)) + bad.length);
  for (const [where, smoke, work] of [
    ['inside', false, false],
    ['terrace', true, false],
    ['work area', false, true],
  ]) {
    const seat = chairs.find((k) => !k.by && !k.cup && !k.crew && k.smoke === smoke && k.work === work);
    g.player.teleport(seat.x, seat.z, 0);
    d.desk.sit(seat);
    const t = treat('mug', 'Latte', {});
    t.left = 1;
    t.heat = 0;
    d.hands.take(t);
    d.hands.use('R');
    await run(3);
    check(`${where}: empty cup on the table`, seat.cup === 'mug' && !d.s.hands.R);
    for (const say of ['Kalsın, daha bitmedi.', 'Tabii, alabilirsin. Teşekkürler.']) {
      check(`${where}: somebody asks`, await run(90, () => !!c.asking));
      g.step(0.1);
      check(`${where}: prompt`, d.near?.text() === 'Cevap ver', d.near?.text());
      d.near.act();
      await tick();
      d.chat.said(say);
      await tick();
      await tick();
      check(`${where}: talk over`, g.ui.kind !== 'talk' && d.desk.chair === seat);
      await run(8);
      const gone = !seat.cup;
      check(`${where}: ${say}`, gone === say.startsWith('Tabii'));
      if (!gone) {
        check(`${where}: not asked twice`, !(await run(40, () => !!c.asking)));
        service.put(seat, 'mug');
      }
    }
    d.desk.stand();
    g.step(0.5);
  }
  service.take = take;
  check('nobody in the furniture, no jumps', !bad.length, JSON.stringify(bad.slice(0, 8)) + bad.length);
  return { cups, emptied, log };
}
