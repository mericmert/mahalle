import { PLACES } from '../data/places.js';
import { PUMPS, MELDA } from '../data/people.js';
import { toWorld } from '../world/cafeMap.js';
import { CEYDA } from '../data/dialogue.js';
import { ZONES } from '../data/takeover.js';
import { STORY } from './story.js';
import { STREET } from './mall.js';
import { relayOpen, keysHeld, isFreed, allFreed } from './hack.js';

const stepIndex = (on) => STORY.findIndex((q) => q.on === on);
/** The point d metres in front of a place. */
export const front = (p, d) => ({ x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d });

const [mx, mz] = toWorld(-15.35, -7.55);
/**
 * Everything on the map that E does something at. A spot is { x, z, r, text(), act(), on?() }:
 * within r metres the prompt shows text(), and E calls act(). Spots whose on() is false do not count.
 * Of several the relatively closest wins. staff: goes before a free chair. To add an activity, add a spot here.
 * d: the Director.
 */
export function buildSpots(d) {
  const { state: s, cafe } = d;
  return [
    { ...front(PLACES.cafe, 0.9), r: 2.1, text: () => d.queueText(), act: () => d.queue() },
    {
      get x() {
        return cafe.tail.x;
      },
      get z() {
        return cafe.tail.z;
      },
      r: 2,
      text: () => d.queueText(),
      on: () => cafe.ahead > 0,
      act: () => d.queue(),
    },
    ...d.guards.map(({ staff: q, who }) => ({
      get x() {
        return q.x;
      },
      get z() {
        return q.z;
      },
      r: 2.3,
      text: () => 'Güvenlikle konuş',
      act: () => d.chat.open('guard', { voice: who.voice, who, h: q.h, at: q }),
    })),
    // Left of the till, clear of the queue: a word with Melda. Evrim is wherever the coffee takes him.
    {
      x: mx,
      z: mz,
      r: 0.95,
      staff: true,
      text: () => 'Melda’yla konuş',
      on: () => !cafe.mine,
      act: () => d.chat.open('bar', { voice: MELDA.voice, who: MELDA, h: d.people.barista, at: PLACES.cafe }),
    },
    {
      get x() {
        return toWorld(cafe.maker.lx, -7.5)[0];
      },
      get z() {
        return toWorld(cafe.maker.lx, -7.5)[1];
      },
      r: 1.5,
      staff: true,
      text: () => 'Evrim’le konuş',
      on: () => !cafe.mine,
      act: () => d.chat.passer(cafe.maker, 'bar'),
    },
    ...d.crew.list.map((w, i) => ({
      get x() {
        return w.x;
      },
      get z() {
        return w.z;
      },
      r: 1.7,
      staff: true,
      text: () => `${['Ahmet’le', 'Tuğba’yla', 'Ebru’yla'][i]} konuş`,
      on: () => !w.ask && !w.busy && d.faces(w),
      act: () => d.chat.passer(w, 'crew'),
    })),
    {
      ...front(PLACES.cart, 1.1),
      r: 2.6,
      text: () => 'Mesajı al',
      on: () => s.story >= stepIndex('pickup') && s.deliveries === 0 && !s.carrying,
      act: () => {
        s.carrying = true;
        d.player.bag.visible = true;
        d.audio.chime();
        d.chat.line('message');
        d.event('pickup');
      },
    },
    {
      ...front(PLACES.cart, 1.1),
      r: 2.4,
      text: () => 'Simitçiyle konuş',
      on: () => s.carrying || s.deliveries > 0 || s.story < stepIndex('pickup'),
      act: () => d.chat.open('simitci', { voice: 'simitci', h: d.people.simitci, at: PLACES.cart }),
    },
    ...d.staff.map((q, i) => ({
      get x() {
        return q.x;
      },
      get z() {
        return q.z;
      },
      r: 2.3,
      text: () => 'Pompacıyla konuş',
      act: () => d.chat.open('pump', { voice: PUMPS[i].voice, who: PUMPS[i], h: q.h, at: q, foot: true }),
    })),
    ...d.regulars.map((q) => ({
      x: q.x,
      z: q.z,
      r: 1.7,
      text: () => 'Konuş',
      act: () => d.chat.open('guest', { voice: q.who.voice, who: q.who, h: q.h, at: q }),
    })),
    ...d.friends.list.map((q) => ({
      x: q.x,
      z: q.z,
      r: 1.7,
      text: () => `${q.with} konuş`,
      act: () => d.chat.open(q.id, { voice: q.voice, h: q.h, at: q }),
    })),
    {
      get x() {
        return d.ceyda.x;
      },
      get z() {
        return d.ceyda.z;
      },
      r: 1.9,
      ceyda: true,
      text: () => `${CEYDA}: ${d.ceyda.asking ? 'cevap ver' : 'konuş'}`,
      act: () => d.talkToCeyda(),
    },
    { ...PLACES.dock, r: 2.6, text: () => 'Scooter istasyonunu hackle', on: () => !s.scooter, act: () => d.hackDock() },
    {
      ...PLACES.dock,
      r: 2.6,
      text: () => 'Scooter’ımı buraya getir',
      on: () =>
        s.scooter && Math.hypot(d.player.scooter.position.x - PLACES.dock.x, d.player.scooter.position.z - PLACES.dock.z) > 6,
      act: () => {
        d.player.parkScooter(PLACES.dock.x, PLACES.dock.z, PLACES.dock.yaw);
        d.audio.click();
      },
    },
    { ...d.booth, r: 2.9, text: () => (s.merc.won ? 'Vale: araba çağır' : `Vale: ${d.polo.fetch}`), act: () => d.valet() },
    {
      ...front(PLACES.teyze, 0.9),
      r: 1.9,
      text: () => (s.carrying ? 'Mesajı ver' : 'Nermin Teyze’yle konuş'),
      act: () => d.teyze(),
    },
    ...[PLACES.bench, PLACES.bench2].map((b) => ({
      ...front(b, 0.6),
      r: 1.7,
      text: () => 'Otur (robotlar sana bakmaz)',
      act: () => d.sit(b),
    })),
    {
      ...PLACES.home,
      r: 2.2,
      text: () => 'Eve çık (R1)',
      on: () => !d.ops.inside && !d.robots.chasers,
      act: () => d.home.enter(),
    },
    {
      ...STREET,
      r: 2.4,
      text: () => 'AVM’ye gir',
      on: () => !d.ops.inside && !d.robots.chasers,
      act: () => d.mall.enter(),
    },
    {
      ...PLACES.garageLift,
      r: 2,
      text: () => 'Asansörle AVM’ye çık',
      on: () => d.player.pos.y < -2,
      act: () => d.mall.enter(),
    },
    {
      ...PLACES.entrance,
      r: 3.2,
      text: () =>
        s.coreDown
          ? 'Çekirdek sessiz'
          : allFreed(s)
            ? 'Çekirdeği hackle'
            : `Çekirdek kapalı: ${ZONES.length - s.freed.length} verici hâlâ açık`,
      act: () => d.core(),
    },
    ...ZONES.map((z) => ({
      x: z.relay.x,
      z: z.relay.z,
      r: 2.9,
      text: () => (relayOpen(s, z.id) ? 'Vericiyi hackle' : `Korumalı: ${z.need} robottan ${keysHeld(s, z.id)} tanesi senin`),
      on: () => !isFreed(s, z.id),
      act: () => d.hackRelay(z),
    })),
    {
      get x() {
        return d.ops.node?.x ?? 1e6;
      },
      get z() {
        return d.ops.node?.z ?? 1e6;
      },
      r: 2,
      text: () => `Veriyi al: ${d.ops.run.next} (çantanda ${d.ops.run.bag})`,
      on: () => !!d.ops.node,
      act: () => d.ops.hack(),
    },
    ...d.devices.spots(),
    ...d.dogs.map((q) => ({
      get x() {
        return q.x;
      },
      get z() {
        return q.z;
      },
      r: 2.1,
      text: () => `Sev: ${q.name}`,
      // the queue at the till comes first, and standing closer to the owner than to the dog means you want to talk
      on: () => q.root.visible && !d.indoors && !cafe.mine && q.owner.state !== 'line' && q.nearerThanOwner(d.player.pos),
      act: () => d.petDog(q),
    })),
    ...d.cats.map((c) => ({
      x: c.def.x,
      z: c.def.z,
      r: 1.7,
      text: () => (s.cats.includes(c.def.name) ? `Sev: ${c.def.name}` : 'Kediyi sev'),
      act: () => d.pet(c),
    })),
  ];
}
