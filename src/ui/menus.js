import { NAME } from '../data/dialogue.js';
import { KINDS, DAYS_FOR, daysOf, powerLevel } from '../game/powers.js';
import { codeInfo, codeBonus } from '../game/code.js';
import { levelInfo, liveStreak, doneToday, dayKey, MAX_HABITS } from '../game/state.js';
import { el } from './dom.js';

const KEYS = [
  ['W A S D', 'Yürü, arabayı sür'],
  ['Fare', 'Etrafa bak'],
  ['E ya da tık', 'Ekranda ne yazıyorsa: konuş, sipariş ver, sıraya gir, bin, in, hackle'],
  ['X', 'Elindekini iç ya da ye'],
  ['Shift', 'Koş'],
  ['Boşluk', 'Zıpla; arabada el freni'],
  ['O', 'Bugünün operasyonu ve meydan okumalar'],
  ['J, M, Esc', 'Günlük, harita, menü'],
];
const MORE = [
  ['C', 'Sessizce yürü'],
  ['Q', 'Duvarların arkasını tara'],
  ['1 2 3', 'Oyala, dondur, karart'],
  ['K', 'Cihaz ve dükkân: geliştirmeler, Polo, ev'],
  ['B', 'Arabam nerede; iki araban varsa bir daha basınca öbürü'],
  ['Arabada', 'T radyo, V kamera, G CarPlay ekranı, Shift hızlı, H korna. Drift: hızlıyken dön ve Boşluk’a kısaca bas'],
  ['F, R, V', 'E’yi beklemeden bin ya da in, robot ya da araç hackle, yiyecekten ısır'],
  ['Ok tuşları', 'Fare yerine etrafa bak'],
];
const FINGERS = [
  ['Sol başparmak', 'Ekranın soluna koy ve it: yürü, arabayı sür'],
  ['Sağ başparmak', 'Kaydır: etrafa bak. İki parmakla yakınlaş, uzaklaş'],
  ['Çıkan düğme', 'Ne yazıyorsa onu yapar: konuş, sipariş ver, bin, in'],
  ['Koş, Hızlı', 'Bir dokunuş açar, bir dokunuş kapatır'],
  ['Radyo, Kamera, CarPlay', 'Arabada yukarıda: her dokunuş sıradakine geçer'],
  ['El freni', 'Hızlıyken dön ve kısaca dokun: drift'],
  ['Hackle', 'Önündeki robot için. Araçlarda Durdur yazar'],
  ['Elindeki', 'Adına dokun: bir yudum ya da bir ısırık'],
  ['Küçük harita', 'Dokun, büyüsün'],
];
const keyList = (list) => {
  const d = el('div', { className: 'controls' });
  for (const [k, t] of list) d.append(el('kbd', { textContent: k }), el('span', { textContent: t }));
  return d;
};
const controls = (touch) =>
  touch
    ? keyList(FINGERS)
    : el(
        'div',
        {},
        keyList(KEYS),
        el('details', { className: 'more' }, el('summary', { textContent: 'Diğer tuşlar' }), keyList(MORE)),
      );

/** Methods of UI (see the end of ui.js): title, pause, messages, life log, deck, map, summary. */
export const menus = {
  title(onStart, returning, handle, hero, onLook) {
    const go = el('button', { textContent: returning ? 'Devam et' : 'Başla' }),
      name = el('input', { value: handle, placeholder: NAME, maxLength: 16, id: 'handle' }),
      start = () => onStart(name.value.trim());
    go.onclick = start;
    name.onkeydown = (e) => {
      if (e.key === 'Enter') start();
    };
    go.setAttribute('autofocus', '');
    /** Two buttons of which one is on. */
    const pair = (label, key, words) => {
      const all = words.map((t, i) => {
        const b = el('button', { type: 'button', className: 'pick', textContent: t, ariaPressed: String(!!hero[key] === !!i) });
        b.onclick = () => {
          all.forEach((q) => (q.ariaPressed = String(q === b)));
          onLook({ [key]: !!i });
        };
        return b;
      });
      return el('div', { className: 'picks', role: 'group', ariaLabel: label }, ...all);
    };
    this.show(
      'title',
      el(
        'div',
        { className: 'titlebox' },
        el('h1', { textContent: 'Mahalle' }),
        el('p', {
          textContent:
            'ZİFİR adlı bir yapay zekâ Brandium’u ele geçirdi. Robotları sokaklarda devriye geziyor. Sen burada yaşayan hackersın.',
        }),
        el('p', {
          textContent:
            'ZİFİR her veriyi uydurabilir, bir insanın gerçekten yaptığı şey hariç. Gerçek alışkanlıkların kıvılcıma, kıvılcımlar da hack gücüne dönüşür.',
        }),
        el('label', { className: 'handle' }, 'Adın', name),
        el(
          'div',
          { className: 'handle' },
          'Karakterin',
          pair('Kadın ya da erkek', 'woman', ['Erkek', 'Kadın']),
          pair('Saç rengi', 'blonde', ['Esmer', 'Sarışın']),
        ),
        el('div', { className: 'acts' }, go),
        el('p', {
          className: 'fine',
          textContent: this.word(
            'Tuşlar menüde (Esc). Prototip: sokaklar ve bina sınırları © OpenStreetMap katkıcıları. AVM cephesi ve Kaffee Schütz, herkese açık fotoğraflara bakılarak modellendi. Yapay zekâ, robotlar, insanlar ve hikâye uydurma.',
          ),
        }),
      ),
      'title',
    );
  },
  pause({ resume, reset, free, findCar, full, mute, muted, picture, cyclePicture }) {
    let armed = false;
    const r = el('button', { className: 'link', textContent: 'İlerlemeyi sıfırla' });
    r.onclick = () => {
      if (!armed) {
        armed = true;
        r.textContent = this.word('Bütün ilerlemeyi ve alışkanlıkları silmek için yeniden tıkla');
      } else reset();
    };
    const snd = el('button', { className: 'alt', textContent: muted ? 'Ses: kapalı' : 'Ses: açık' });
    snd.onclick = () => (snd.textContent = mute() ? 'Ses: kapalı' : 'Ses: açık');
    const PIC = { auto: 'Görüntü: otomatik', fast: 'Görüntü: hızlı', best: 'Görüntü: en iyi' },
      pic = el('button', { className: 'alt', textContent: PIC[picture] });
    pic.onclick = () => (pic.textContent = PIC[cyclePicture()]);
    const keys = controls(this.touch),
      acts = el(
        'div',
        { className: 'acts' },
        el('button', { textContent: 'Devam et', onclick: resume }),
        snd,
        pic,
        ...(this.touch ? [el('button', { className: 'alt', textContent: 'Arabam nerede', onclick: findCar })] : []),
        ...(this.touch && full ? [el('button', { className: 'alt', textContent: 'Tam ekran', onclick: full })] : []),
        el('button', { className: 'alt', textContent: 'Takıldım, beni çıkar', onclick: free }),
        r,
      );
    // A phone lying down has no room for both: there the buttons come first
    this.show(
      'pause',
      el('div', { className: 'card' }, el('h1', { textContent: 'Oyun durdu' }), ...(this.touch ? [acts, keys] : [keys, acts])),
    );
  },
  /** A message with one button, over everything else. */
  notice(title, text, label, act) {
    this.show(
      'notice',
      el(
        'div',
        { className: 'card' },
        el('h1', { textContent: title }),
        el('p', { textContent: text }),
        el('div', { className: 'acts' }, el('button', { textContent: label, onclick: act })),
      ),
    );
  },
  log(s, api) {
    const draw = () => {
      const old = this.kind === 'log' && document.querySelector('.logcard'),
        top = old ? old.scrollTop : 0,
        today = dayKey(),
        list = el('ul', { className: 'habits' });
      for (const h of s.habits) {
        const done = doneToday(h, today),
          n = liveStreak(h, today),
          tick = el('button', { className: 'tick', textContent: done ? '✓' : '', title: done ? 'Geri al' : 'Bugün bunu yaptım' });
        tick.setAttribute('aria-label', `${done ? 'Geri al' : 'Yapıldı'}: ${h.text}`);
        tick.setAttribute('aria-pressed', done);
        tick.onclick = () => {
          api.tick(h.id, done);
          draw();
        };
        const inp = el('input', { value: h.text, maxLength: 60 });
        inp.setAttribute('aria-label', 'Alışkanlık');
        inp.onchange = () => {
          api.rename(h.id, inp.value);
          draw();
        };
        const kind = el('select', {}, ...KINDS.map((k) => el('option', { value: k.id, textContent: k.label })));
        kind.value = h.kind;
        kind.setAttribute('aria-label', `Alışkanlık türü: ${h.text}`);
        kind.title = 'Hangi gücü beslediği';
        kind.onchange = () => {
          api.setKind(h.id, kind.value);
          draw();
        };
        const del = el('button', { className: 'link', textContent: 'Kaldır' });
        del.setAttribute('aria-label', `Kaldır: ${h.text}`);
        del.onclick = () => {
          api.remove(h.id);
          draw();
        };
        list.append(
          el(
            'li',
            { className: done ? 'done' : '' },
            tick,
            inp,
            kind,
            el('span', { className: 'meta', textContent: n ? `${n} gün üst üste` : h.example ? 'örnek' : '' }),
            del,
          ),
        );
      }
      const add = el('input', { placeholder: 'Daha sık yapmak istediğin bir şey ekle', maxLength: 60 }),
        addNow = () => {
          if (api.add(add.value)) draw();
        };
      add.onkeydown = (e) => {
        if (e.key === 'Enter') addNow();
      };
      const full = s.habits.length >= MAX_HABITS;
      const powers = el('ul', { className: 'powers' });
      for (const k of KINDS) {
        const l = powerLevel(s, k.id, today),
          n = daysOf(s, k.id, today),
          need = DAYS_FOR[l] - n,
          pips = el('span', { className: 'pips' }, ...DAYS_FOR.map((_, i) => el('i', { className: i < l ? 'on' : '' })));
        pips.setAttribute('role', 'img');
        pips.setAttribute('aria-label', `Seviye ${l} / ${DAYS_FOR.length}`);
        powers.append(
          el(
            'li',
            { className: l ? 'on' : '' },
            el('b', { textContent: k.power }),
            pips,
            el('span', { textContent: l ? k.effect(l) : k.effect(1) }),
            el('small', {
              textContent:
                l === DAYS_FOR.length
                  ? `${k.label}: son 7 günün ${n} günü. Tam güç.`
                  : `${k.label}: son 7 günün ${n} günü. ${l + 1}. seviye için ${need} gün daha.`,
            }),
          ),
        );
      }
      const card = el(
        'div',
        { className: 'card logcard' },
        el(
          'div',
          {},
          el('h1', { textContent: 'Günlük' }),
          el('p', {
            textContent: `Bugün gerçekten yaptıklarını işaretle. Her biri, geliştirmeler için bir kıvılcım ve yakalanınca seni bir kez kurtaran bir kalkan kazandırır. Şu an ${s.sparks} kıvılcımın ve ${s.shields} kalkanın var.`,
          }),
          list,
          full
            ? el('p', {
                className: 'note',
                textContent: `En fazla ${MAX_HABITS} alışkanlık olabilir. Yenisi için birini kaldır.`,
              })
            : el('div', { className: 'add' }, add, el('button', { className: 'alt', textContent: 'Ekle', onclick: addNow })),
          el('p', { className: 'note', textContent: 'Yalnızca bu cihazda, bu tarayıcıda saklanır. Hiçbir yere gönderilmez.' }),
          el('div', { className: 'acts' }, el('button', { textContent: 'Sokağa dön', onclick: api.close })),
        ),
        el(
          'div',
          {},
          el('h2', { textContent: 'Alışkanlık güçleri' }),
          el('p', {
            className: 'note',
            textContent: 'Her alışkanlık türü bir gücü besler. Seviye son 7 güne bakar; bir gün kaçırmak onu sıfırlamaz.',
          }),
          powers,
        ),
      );
      this.show('log', card);
      card.scrollTop = top;
    };
    draw();
  },
  /** K: hacking upgrades for sparks, and the shop for data. */
  deck(s, api) {
    const price = (q) =>
      [q.data && `${q.data} veri`, q.sparks && `${q.sparks} kıvılcım`].filter(Boolean).join(' + ') || 'Ücretsiz';
    const draw = () => {
      const old = this.kind === 'deck' && document.querySelector('.deckcard'),
        top = old ? old.scrollTop : 0,
        row = (name, text, label, on, act, own = false) => {
          const b = el('button', { textContent: label, disabled: !on });
          b.setAttribute('aria-label', `${name}: ${label}`);
          b.onclick = () => {
            if (act()) draw();
          };
          return el(
            'li',
            { className: own ? 'done' : '' },
            el('div', {}, el('b', { textContent: name }), el('span', { textContent: this.word(text) })),
            b,
          );
        },
        ups = el('ul', { className: 'ups' }),
        goods = (group) => {
          const list = el('ul', { className: 'ups small' });
          for (const q of api.shop.filter((i) => i.group === group)) {
            const own = api.owns(q.id),
              worn = api.worn(q),
              label = !own ? price(q) : group === 'home' ? 'Evinde' : worn ? 'Takılı' : 'Tak';
            const li = row(
              q.name,
              q.text ?? '',
              label,
              own ? group !== 'home' && !worn : api.can(q),
              () => (own ? api.wear(q) : api.take(q)),
              own && (group === 'home' || worn),
            );
            if (q.color !== undefined) {
              const dot = el('i', { className: 'swatch' });
              dot.style.background = `#${q.color.toString(16).padStart(6, '0')}`;
              li.querySelector('b').prepend(dot);
            }
            list.append(li);
          }
          return list;
        };
      for (const u of api.list) {
        const own = api.has(u.id);
        ups.append(
          row(u.name, u.text, own ? 'Kurulu' : `${u.cost} kıvılcım`, !own && s.sparks >= u.cost, () => api.buy(u.id), own),
        );
      }
      const card = el(
        'div',
        { className: 'card logcard deckcard' },
        el(
          'div',
          {},
          el('h1', { textContent: 'Cihazın' }),
          el('p', {
            textContent: this.word(
              s.sparks
                ? `Harcayabileceğin ${s.sparks} kıvılcım ve ${s.data} veri var.`
                : `${s.data} verin var, kıvılcımın yok. Kıvılcım için gerçek bir şey yapıp günlüğünde (J) işaretle ya da bir bankta ya da Kaffee Schütz’de bilgisayarının başında odaklanma sayacını bitir.`,
            ),
          }),
          ups,
          el('p', {
            className: 'note',
            textContent: `Kod seviyesi ${codeInfo(s.code).level}: her hack için ${codeBonus(s).toLocaleString('tr')} saniye daha. Kaffee Schütz’de bir sandalyeye otur, bilgisayarını çıkar ve çalış.`,
          }),
          el('h2', { textContent: 'Mahalle' }),
          el(
            'ul',
            { className: 'ups small' },
            row(
              'Saksıya çiçek dik',
              `${s.planted} / ${api.planters} saksı çiçekli. Verici direklerinin çevresinde, kalıcı.`,
              s.planted >= api.planters ? 'Hepsi dolu' : '1 kıvılcım',
              s.sparks > 0 && s.planted < api.planters,
              api.plant,
              s.planted >= api.planters,
            ),
          ),
          el('div', { className: 'acts' }, el('button', { textContent: 'Sokağa dön', onclick: api.close })),
        ),
        el(
          'div',
          {},
          el('h2', { textContent: 'Dükkân' }),
          el('p', {
            className: 'note',
            textContent: this.word('Veriyi operasyonlardan (O), meydan okumalardan ve veri depolarından kazanırsın.'),
          }),
          el('h3', { textContent: 'Polo’nun rengi' }),
          goods('paint'),
          el('h3', { textContent: 'Jantlar' }),
          goods('rim'),
          el('h3', { textContent: 'Evin, R1' }),
          goods('home'),
        ),
      );
      this.show('deck', card);
      card.scrollTop = top;
    };
    draw();
  },
  /** O: today's operation and the trials. a: see opsApi in game/market.js. */
  ops(a) {
    const perks = el('ul', { className: 'perks' }),
      trials = el('ul', { className: 'ups small' });
    for (const p of a.perks)
      perks.append(
        el(
          'li',
          { className: p.on ? 'on' : '' },
          el('b', { textContent: p.on ? '✓' : '·' }),
          el('span', { textContent: p.text }),
        ),
      );
    for (const t of a.trials)
      trials.append(
        el(
          'li',
          { className: t.medal === 3 ? 'done' : '' },
          el(
            'div',
            {},
            el('b', {}, ...[1, 2, 3].map((m) => el('i', { className: `medal m${m}${t.medal >= m ? ' on' : ''}` })), t.name),
            el('span', { textContent: `${t.record}. ${t.next}${t.car ? '. Arabayla' : ''}` }),
          ),
          el('button', { className: 'alt', textContent: 'Yerini göster', onclick: t.show }),
        ),
      );
    this.show(
      'ops',
      el(
        'div',
        { className: 'card logcard' },
        el(
          'div',
          {},
          el('h1', { textContent: 'Bugünün operasyonu' }),
          el('p', {}, el('b', { textContent: a.name })),
          el('p', { textContent: `${this.word(a.rule)} Ödül çarpanı ${a.loot.toLocaleString('tr')}.` }),
          el('p', {
            textContent:
              'Kırmızı daireye gir, küplerden veri al, daireden çık. Her küp öncekinden değerli, ama her birinde robotlar uyanır. Yakalanırsan çantan gider, başka hiçbir şey kaybetmezsin. Gün içinde istediğin kadar deneyebilirsin; yalnızca en iyi çantan sayılır.',
          }),
          el('p', {
            className: 'note',
            textContent: `Bugünkü en iyin ${a.best} / ${a.full} veri. Rekorun ${a.record}. Hesabında ${a.data} veri var.`,
          }),
          el('h2', { textContent: 'Bugün gerçekten yaptıkların' }),
          perks,
          el(
            'div',
            { className: 'acts' },
            a.running
              ? el('button', { textContent: 'Operasyonu bırak', onclick: a.quit })
              : el('button', { textContent: 'Operasyonu başlat', onclick: a.start }),
            el('button', { className: 'alt', textContent: 'Günlüğü aç', onclick: a.log }),
            el('button', { className: 'alt', textContent: 'Kapat', onclick: a.close }),
          ),
        ),
        el(
          'div',
          {},
          el('h2', { textContent: 'Meydan okumalar' }),
          el('p', { className: 'note', textContent: 'Her madalya bir kez veri kazandırır. Sonrası rekorun için.' }),
          trials,
        ),
      ),
    );
  },
  /** The mall's floors. draw(canvas, floor); floors: [[number, name]]; shops(floor): names in the order of their numbers. */
  mallMap(draw, floors, shops, at, close) {
    const c = el('canvas'),
      list = el('ol', { className: 'shops' }),
      title = el('h1'),
      tabs = floors.map(([f, name]) => el('button', { textContent: name.split(',')[0], onclick: () => pick(f) })),
      pick = (f) => {
        draw(c, f);
        title.textContent = floors.find((q) => q[0] === f)[1];
        list.replaceChildren(...shops(f).map((t) => el('li', { textContent: t })));
        tabs.forEach((b, i) => {
          b.className = floors[i][0] === f ? '' : 'alt';
          b.setAttribute('aria-pressed', floors[i][0] === f);
        });
      };
    c.setAttribute('aria-label', 'AVM kat planı');
    this.show(
      'map',
      el(
        'div',
        { className: 'card mallcard' },
        title,
        el('div', { className: 'acts' }, ...tabs),
        c,
        list,
        el('p', {
          textContent:
            'Mağazalar AVM’nin resmî listesinden. Yerleri ve büyüklükleri tahmin. Turuncu: yiyecek. Kırmızı nokta: ZİFİR’in ekranı.',
        }),
        el('div', { className: 'acts' }, el('button', { textContent: 'Planı kapat', onclick: close })),
      ),
    );
    pick(at);
  },
  map(draw, close) {
    const c = el('canvas'),
      li = (st, t) => {
        const i = el('i');
        i.style.cssText = st;
        return el('li', {}, i, el('span', { textContent: t }));
      };
    c.setAttribute('aria-label', 'Mahalle haritası');
    this.show(
      'map',
      el(
        'div',
        { className: 'card mapcard' },
        c,
        el(
          'div',
          {},
          el('h1', { textContent: 'Ne kadarı gerçek?' }),
          el(
            'ul',
            { className: 'legend' },
            li('background:#fbe3a6;border:2px solid #b3ab97', 'OpenStreetMap’ten: sokakların yeri, adları ve tek yönler'),
            li(
              'background:#a79d8c;border:2px solid #5a5348',
              'OpenStreetMap’ten: bina sınırları. 21 katlı otel dışında yükseklikler tahmin',
            ),
            li(
              'background:#b9cc97;border:2px dashed #7f9a58',
              'Yaklaşık: park, avlu ve ön meydan sınırları, bütün yol genişlikleri',
            ),
            li(
              'background:#f2a541;border:2px solid #4b3310;border-radius:50%;width:16px',
              'Yer tutucu: oyundaki noktalar ve insanlar. Kaffee Schütz gerçek bir kafe',
            ),
            li('background:#fff;border:2px solid #1463a5', 'Arabaların: Polo ve kazandıysan Mercedes'),
            li(
              'background:#ff3d2e;border:2px solid #20262b;border-radius:50%;width:16px',
              'Uydurma: robotlar, kameralar, veri depoları ve ZİFİR vericileri (kurtarana kadar kırmızı)',
            ),
            li(
              'background:repeating-linear-gradient(45deg,#8d8778 0 3px,#d8d3c4 3px 6px)',
              'Haritada çizili değil. 2025 ve 2026 fotoğraflarından, ölçüler tahmini: AVM’nin cadde cephesi, Kaffee Schütz, ön meydan, otopark girişi. Trafik ışıklarının yeri tahmin. Uydurma: evinin içi, otoparkın alt katı, avlu ve Karaca Sokağı cepheleri, diğer cepheler, ağaçlar, arabalar, ufuktaki binalar',
            ),
          ),
          el('div', { className: 'acts' }, el('button', { textContent: 'Haritayı kapat', onclick: close })),
        ),
      ),
    );
    draw(c);
  },
  summary(s, close) {
    const box = (b, t) => el('div', {}, el('b', { textContent: b }), t),
      done = s.habits.filter((h) => doneToday(h, dayKey())).length;
    this.show(
      'summary',
      el(
        'div',
        { className: 'card' },
        el('h1', { textContent: 'Brandium özgür' }),
        el('p', {
          textContent:
            'ZİFİR pes etmeyecek. Her gerçek günde bir bölgeyi geri alır, o yüzden yarın yeni kıvılcımlarla gel. Şimdilik sokaklar senin.',
        }),
        el(
          'div',
          { className: 'stats' },
          box(`${levelInfo(s.xp).level}`, 'seviye'),
          box(`${s.turned.length}`, 'robot senin tarafında'),
          box(`${done}`, 'bugün gerçekten yaptığın'),
          box(`${s.upgrades.length}/5`, 'cihaz geliştirmesi'),
          box(`${s.cats.length}/6`, 'anahtar parçası'),
          box(`${codeInfo(s.code).level}`, 'kod seviyesi'),
          box(`${s.caught}`, 'kez yakalandın'),
        ),
        el('div', { className: 'acts' }, el('button', { textContent: 'Keşfetmeye devam et', onclick: close })),
      ),
    );
  },
};
