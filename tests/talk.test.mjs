import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Talk, fresh, norm, partOf } from '../src/game/talk.js';
import { EVERYONE } from '../src/data/people.js';
import { PEOPLE, MENU, YES, CARD, CODES, GUEST_CODES, VOICES, LINES, ROUNDS, VISITS, codeLine, recordings, voiceKey } from '../src/data/dialogue.js';
const at = (id, o) => new Talk(id, { hour: 9, pick: (a) => a[0], ...o });
test('Turkish letters and case do not matter', () => {
  assert.equal(norm('Bir ICE Americano, ŞEKERLİ!'), 'bir ice americano sekerli');
  assert.equal(partOf(9), 0);
  assert.equal(partOf(14), 1);
  assert.equal(partOf(23), 2);
});
test('ordering in your own words', () => {
  for (const [said, id] of [
    ['Bir Ice Americano alabilir miyim?', 'ice-americano'],
    ['buzlu amerikano lütfen', 'ice-americano'],
    ['americano alabilir miyim', 'americano'],
    ['bana bir latte', 'latte'],
    ['buzlu latte olsun', 'ice-latte'],
    ['soğuk demleme var mı', 'cold-brew'],
    ['kapuçino', 'cappuccino'],
    ['bir su', 'su'],
    ['chai latte', 'chai'],
  ]) {
    const t = at('barista');
    let r = t.reply(said);
    if (MENU.find((m) => m.id === id).coffee) {
      assert.deepEqual([r.act, r.lines.at(-1)], [undefined, CARD.ask[0]], said);
      r = t.reply('Uygulamam yok.');
    }
    assert.equal(r.item?.id, id, said);
    assert.equal(r.act, 'order');
  }
  assert.deepEqual(at('barista').reply('Bir Limonata alabilir miyim?').lines, [YES[0], 'Hemen bir Limonata hazırlıyorum.']);
  assert.equal(at('barista').reply('çay alabilir miyim').act, 'pour');
});
test('Turkish coffee asks about sugar first', () => {
  const t = at('barista');
  assert.equal(t.reply('türk kahvesi').act, undefined);
  assert.equal(t.options.length, 3);
  assert.deepEqual(t.reply('orta olsun').lines, [CARD.ask[0]]);
  assert.equal(t.reply('yok').item.id, 'turk');
});
test('only coffee asks for the code from the app', () => {
  const asks = (m) => {
    const t = at('barista'),
      r = t.reply(m.want);
    return (m.ask ? t.reply('sade') : r).act !== 'order';
  };
  assert.deepEqual(
    MENU.filter((m) => !asks(m)).map((m) => m.id),
    ['chai', 'cikolata', 'limonata', 'su', 'cheesecake', 'kruvasan'],
  );
  const t = at('barista');
  t.reply('bir latte');
  assert.deepEqual(t.options, CARD.options.map((q) => q.ask));
  const { act, code } = t.reply(t.options[0]);
  assert.equal(act, 'app');
  assert.match(code, /^[1-9]\d{3}$/);
  assert.deepEqual(t.reply('kodum 1111').lines, CARD.wrong);
  assert.equal(t.reply('bir şaka yap').act, undefined); // she still waits for the code
  const r = t.reply(code);
  assert.deepEqual([r.act, r.item.id, r.said, r.stamp], ['order', 'latte', codeLine(code), true]);
  assert.notDeepEqual(t.options, CARD.options.map((q) => q.ask));
  // without the app, in several words; and changing your mind
  for (const no of ['yok', 'hayır', 'uygulamam yok maalesef', 'daha indirmedim']) {
    const k = at('barista');
    k.reply('espresso');
    const a = k.reply(no);
    assert.deepEqual([a.act, a.stamp], ['order', undefined], no);
  }
  const k = at('barista');
  k.reply('espresso');
  assert.equal(k.reply('vazgeçtim, limonata olsun').item.id, 'limonata');
  k.reply('espresso');
  assert.equal(k.reply('Teşekkürler, görüşürüz.').end, true);
});
test('no code is used twice, and every guest who drinks coffee has some', () => {
  const all = [...CODES.map(codeLine), ...Object.values(GUEST_CODES).flatMap((q) => q.yes)].map((t) => t.replace(/\D/g, ''));
  assert.ok(all.every((c) => c.length === 4));
  assert.equal(new Set(all).size, all.length);
  for (const [, q] of EVERYONE)
    if (q.orders?.some((id) => MENU.find((m) => m.id === id).coffee)) assert.equal(GUEST_CODES[q.voice].yes.length, 3, q.name);
});
test('fuel in litres, full, half or the wrong kind', () => {
  assert.equal(at('pump').reply('15 litre benzin').litres, 15);
  assert.equal(at('pump').reply('fulle abi').litres, 99);
  assert.equal(at('pump').reply('yarım depo').litres, 'half');
  assert.equal(at('pump').reply('20 litre motorin').act, undefined);
  assert.equal(at('pump', { foot: true }).reply('fulle').act, undefined);
});
test('every shown option is understood and nobody is left without an answer', () => {
  for (const id of Object.keys(PEOPLE))
    for (const foot of [false, true]) {
      const n = at(id, { foot }).options.length;
      for (let i = 0; i < n; i++) {
        const t = at(id, { foot }),
          said = t.options[i],
          r = t.reply(said);
        assert.ok(said && r.lines?.length, `${id}: ${said}`);
        assert.ok(!PEOPLE[id].lost.includes(r.lines[0]), said);
      }
      assert.ok(PEOPLE[id].lost.includes(at(id).reply('zzz qqq').lines[0]));
    }
});
test('questions behind questions: all exist, fit on the screen, are understood and can be reached', () => {
  for (const [id, p] of Object.entries(PEOPLE)) {
    const seen = new Set(),
      open = [...p.first];
    while (open.length) {
      const k = open.pop(),
        q = [...p.topics, ...(p.menu ? MENU : [])].find((n) => n.id === k);
      assert.ok(q?.want ?? q?.ask, `${id}: ${k}`);
      if (seen.has(k)) continue;
      seen.add(k);
      if (!q.options) continue;
      const t = at(id);
      t.reply(q.ask);
      assert.ok(t.options.length <= (p.menu ? 7 : 6), `${id}: ${k} shows ${t.options.length}`);
      assert.equal(new Set(t.options).size, t.options.length);
      open.push(...q.options);
    }
    if (id === 'ceyda') for (const q of p.topics) if (q.ask) assert.ok(seen.has(q.id), `nobody is shown ${q.id}`);
    assert.equal(new Set(p.topics.map((q) => q.id)).size, p.topics.length, id);
  }
});
test('Ceyda understands typed questions', () => {
  for (const [said, id] of [
    ['espresso nasıl yapılır', 'espresso'],
    ['Türk kahvesi yapmayı öğretir misin', 'turk'],
    ['schütz nereden geliyor', 'origin'],
    ['schütz ne demek', 'name'],
    ['kahveler nasıl yapılıyor', 'coffee'],
    ['cold brew nedir', 'cold'],
    ['Nasılsın?', 'how'],
    ['bir latte alabilir miyim', 'order'],
    ['evde nasıl saklarım', 'store'],
    ['teşekkürler', 'thanks'],
  ])
    assert.deepEqual(at('ceyda').reply(said).lines, PEOPLE.ceyda.topics.find((q) => q.id === id).say, said);
});
test('Ceyda names everyone who works for her, and can be asked about each', () => {
  const names = ['Melda', 'Evrim', 'Ahmet', 'Ebru', 'Tuğba'];
  for (const said of ['Ekibin kimlerden oluşuyor?', 'çalışanların isimleri ne', 'burada kimler çalışıyor', 'garsonların adı ne']) {
    const t = at('ceyda'),
      text = t.reply(said).lines.join(' ');
    for (const n of names) {
      assert.ok(text.includes(n), `${said}: ${n}`);
      assert.ok(t.options.some((o) => o.includes(n)), n);
    }
  }
  for (const n of names) assert.equal(at('ceyda').reply(`${n} kim`).lines[0], PEOPLE.ceyda.topics.find((q) => q.id === norm(n)).say[0]);
});
test('Ceyda on her rounds: every guest has an answer, and every opening of hers can be answered', () => {
  for (const [id, q] of EVERYONE) if (id === 'guest') for (const k of ['well', 'drink', 'busy', 'robots']) assert.ok(q[k], `${q.name}: ${k}`);
  for (const k of ['well', 'drink', 'busy', 'robots']) assert.ok(ROUNDS[k].ask.length && ROUNDS[k].close.length, k);
  for (const { say } of VISITS) {
    const t = at('visit', { who: { hello: say } });
    assert.equal(t.open().lines[0], say);
    assert.equal(t.options.length, 6);
  }
  assert.ok(VISITS.some((q) => !q.drink));
  // what she can be asked at her counter works at the table too
  assert.deepEqual(at('visit').reply('espresso nasıl yapılır').lines, at('ceyda').reply('espresso nasıl yapılır').lines);
});
test('no two people give the same answer', () => {
  const said = new Map(),
    add = (name, t) => {
      assert.ok(!said.has(t), `${name} and ${said.get(t)} both say: ${t}`);
      said.set(t, name);
    };
  for (const [id, q] of EVERYONE) {
    assert.ok(VOICES[q.voice], q.name);
    const own = Object.entries(q).filter(([k]) => !['name', 'voice', 'woman', 'orders'].includes(k));
    for (const [k, t] of own) {
      assert.ok(
        ['hello', 'lost', 'again', 'pet', 'ash', 'well'].includes(k) || PEOPLE[id].topics.some((n) => n.id === k),
        `${q.name}: nobody can ask for ${k}`,
      );
      for (const line of [t].flat()) add(q.name, line);
    }
    // every question on their screen has an answer of their own, and asking twice does not repeat it
    for (const topic of PEOPLE[id].first) {
      const t = at(id, { who: q }),
        ask = PEOPLE[id].topics.find((n) => n.id === topic);
      if (ask.fuel || ask.act === 'glass' || ask.id === 'blocks') continue;
      assert.equal(t.reply(ask.ask).lines[0], [q[topic]].flat()[0], `${q.name}: ${topic}`);
      if (q.again && !ask.end && !ask.any) assert.equal(t.reply(ask.ask).lines[0], q.again);
    }
    for (const o of q.orders ?? [])
      assert.ok(
        MENU.some((m) => m.id === o),
        o,
      );
  }
});
test('the till and the staff do not repeat themselves', () => {
  const list = ['a', 'b', 'c', 'd'];
  for (let n = 0, last; n < 50; n++) {
    const round = list.map(() => fresh(list));
    assert.equal(new Set(round).size, 4);
    assert.notEqual(round[0], last);
    last = round[3];
  }
  for (const m of MENU) assert.ok(m.says.length >= 3 && new Set(m.says).size === m.says.length, m.id);
  const hello = new Set(Array.from({ length: 8 }, () => new Talk('barista', { hour: 9 }).open().lines[0]));
  assert.equal(hello.size, 8);
  for (const [id, q] of EVERYONE)
    if (id === 'bar' || id === 'crew') {
      const t = new Talk(id, { who: q }),
        jokes = new Set(q.joke.map(() => t.reply('bir şaka yap').lines[0]));
      assert.ok(jokes.size >= 4 && jokes.size === q.joke.length, q.name);
    }
});
test('every line has a recording', () => {
  const index = JSON.parse(fs.readFileSync(new URL('../assets/voice/index.json', import.meta.url)));
  for (const [who, t] of recordings()) {
    const f = index[voiceKey(who, t)];
    assert.ok(f, t);
    assert.ok(fs.statSync(new URL(`../assets/voice/${f}`, import.meta.url)).size > 1500, t);
  }
  for (const [, v] of Object.values(LINES)) assert.ok(VOICES[v]);
  assert.equal(new Set(MENU.map((m) => m.id)).size, MENU.length);
});

test('the name finds its recording however it was typed', async () => {
  const { named } = await import('../src/data/dialogue.js');
  assert.equal(named('{ad}, hazır.', 'melih'), 'Melih, hazır.');
  assert.equal(named('{ad}, hazır.', ''), 'Melih, hazır.');
  assert.equal(named('{ad}, hazır.', 'Neo'), 'Neo, hazır.');
});

test('with any name everybody still has a voice', async () => {
  const { named, nameless, tidyName } = await import('../src/data/dialogue.js'),
    { Voice } = await import('../src/core/voice.js'),
    v = new Voice({});
  v.index = JSON.parse(fs.readFileSync(new URL('../assets/voice/index.json', import.meta.url)));
  assert.equal(nameless('Hoş geldin {ad}! Gel, otur.'), 'Hoş geldin! Gel, otur.');
  assert.equal(nameless('{ad}, iyi misin?'), 'İyi misin?');
  assert.equal(nameless('Tamam, {ad} bir yere gitmiyor.'), 'Tamam, bir yere gitmiyor.');
  assert.equal(nameless('Hoş geldin {ad} evladım.'), 'Hoş geldin evladım.');
  assert.equal(nameless('Sen bir kişisin, {ad}.'), 'Sen bir kişisin.');
  assert.equal(named('Buyur abi, nereye?', 'Ece', true), 'Buyur abla, nereye?');
  assert.equal(tidyName('  ışıl  su<b>'), 'Işıl Sub');
  const lines = recordings('Ahmet');
  assert.ok(lines.length > 40);
  for (const [who, t] of lines) assert.ok(t.includes('Ahmet') && v.file(who, t), t);
  for (const [who, t] of recordings()) if (who === 'hero') assert.ok(v.file('heroine', t), t);
});
