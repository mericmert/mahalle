/**
 * Everything people say, in Turkish. Invented, except what Ceyda tells about the real company (see there) and about making
 * coffee; menu items are common café drinks, not the real Kaffee Schütz list. After changing a line, run `node tools/make-voices.mjs`
 * so that it gets a voice. A line without a recording is silent.
 */
import { EVERYONE, CASHIERS, MELDA } from './people.js';
/** The player's name. Lines say {ad}; recordings exist for this name, lines with any other name are silent. */
export const NAME = 'Melih';
/** However the name was typed ("melih"), use the spelling the recordings were made with. */
export const named = (t, who, woman = false) => {
  const raw = woman ? toHer(t) : t;
  if (!raw.includes('{ad}')) return raw;
  const out = raw.replaceAll('{ad}', !who || who.toLocaleLowerCase('tr') === NAME.toLocaleLowerCase('tr') ? NAME : who);
  plain.set(out, nameless(raw));
  return out;
};
/** What people call a man, as they would say it to a woman. */
const toHer = (t) =>
  t
    .replace(/(?<!\p{L})abi(?!\p{L})/gu, 'abla')
    .replace(/(?<!\p{L})Abi(?!\p{L})/gu, 'Abla')
    .replace(/(?<!\p{L})delikanlı(?!\p{L})/gu, 'kızım');
/** The line without the name, for names nobody has recorded: "Hoş geldin {ad}! Gel." becomes "Hoş geldin! Gel." */
export const nameless = (t) =>
  t
    .replace(/^\{ad\},\s*(.)/u, (_, c) => c.toLocaleUpperCase('tr'))
    .replace(/,?\s*\{ad\}(?=[.,!?:]|$)/gu, '')
    .replace(/\{ad\}\s+/gu, '');
/** Line with a name in it: the same line without. */
export const plain = new Map();
/** Folder of the recordings made for one name, in assets/voice/names. Short, because Windows allows 260 characters for a path. */
export const nameId = (name) => {
  let h = 2166136261;
  for (const c of new TextEncoder().encode(name.toLocaleLowerCase('tr'))) h = Math.imul(h ^ c, 16777619) >>> 0;
  return h.toString(16).padStart(8, '0');
};
/** "ahmet can" becomes "Ahmet Can"; only what a voice can say stays. */
export const tidyName = (t) =>
  (t ?? '')
    .replace(/[^\p{L}\p{M} '’-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
    .replace(/(^|[ -])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr'));
/** How her name is shown: over what she says and in the prompts. */
export const CEYDA = 'Ceyda (Müdür)';
/** Who takes your order; the same voice also speaks for the café in the story. */
const TILL_NAME = 'Melda, barista';
export const VOICES = {
  // rec: the voice in tools/voices.json that records the lines; k shifts pitch and tempo together on playback; fx: what the sound goes through
  hero: { rec: 'hero', k: 1 },
  heroine: { rec: 'heroine', k: 1 },
  barista: { rec: 'barista', k: 1 },
  pump1: { rec: 'pump1', k: 1 },
  pump2: { rec: 'pump2', k: 1 },
  simitci: { rec: 'simitci', k: 1 },
  teyze: { rec: 'teyze', k: 1 },
  guard1: { rec: 'guard1', k: 1 },
  guard2: { rec: 'guard2', k: 1 },
  guard3: { rec: 'guard3', k: 1 },
  guard4: { rec: 'guard4', k: 1 },
  // Voices of the characters in people.js
  m1: { rec: 'm1', k: 1 },
  m2: { rec: 'm2', k: 1 },
  m3: { rec: 'm3', k: 1 },
  m4: { rec: 'm4', k: 1 },
  m5: { rec: 'm5', k: 1 },
  m6: { rec: 'm6', k: 1 },
  w1: { rec: 'w1', k: 1 },
  w2: { rec: 'w2', k: 1 },
  w3: { rec: 'w3', k: 1 },
  w4: { rec: 'w4', k: 1 },
  w5: { rec: 'w5', k: 1 },
  w6: { rec: 'w6', k: 1 },
  mehmet: { rec: 'mehmet', k: 1 },
  aleyna: { rec: 'aleyna', k: 1 },
  meric: { rec: 'meric', k: 1 },
  ceyda: { rec: 'ceyda', k: 1 },
  robot: { rec: 'robot', k: 1, fx: 'robot' },
  zifir: { rec: 'zifir', k: 0.9, fx: 'robot' },
  radio: { rec: 'radio', k: 1, fx: 'radio' },
  deck: { rec: 'deck', k: 1, fx: 'radio' },
};
/** Recordings belong to a voice, so characters with the same voice share them. */
export const voiceKey = (who, text) => `${VOICES[who].rec}|${text}`;
/** How English names should be read aloud by a Turkish voice. */
export const SPOKEN = [
  ['Ice ', 'Ays '],
  ['Cold Brew', 'Kold Bru'],
  ['Cappuccino', 'Kapuçino'],
  ['Americano', 'Amerikano'],
  ['Flat White', 'Flet Vayt'],
  ['Chai Tea', 'Çay Ti'],
  ['Mocha', 'Moka'],
  ['Latte', 'latte'], // read as it is written: lat-te
  ['French Press', 'Frenç Pres'],
  ['Fairtrade', 'Fertreyd'],
  ['Bio', 'Biyo'],
  ['WorkInn', 'Vörk İn'],
  ['shot', 'şat'],
  ['Cheesecake', 'Çizkeyk'],
  ['Schütz', 'Şüts'],
  ['Shell', 'Şel'],
  ['Brandium', 'Brandiyum'],
  ['ZİFİR', 'Zifir'],
  ['AVM', 'avm'],
  ['R1', 'Re bir'],
  ['R2', 'Re iki'],
  ['R3', 'Re üç'],
  ['R4', 'Re dört'],
  // Codes at the till, digit by digit: "5 8 6 7"
  ...['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'].flatMap((w, n) => [
    [`${n} `, `${w}, `],
    [String(n), w],
  ]),
];

const item = (id, name, yours, keys, o = {}) => ({ id, name, yours, keys, energy: 30, mood: 6, model: 'paper', ...o });
export const MENU = [
  item(
    'ice-americano',
    'Ice Americano',
    "Ice Americano'nuz",
    [
      'ice americano',
      'buzlu americano',
      'soguk americano',
      'ays amerikano',
      'ice amerikano',
      'buzlu amerikano',
      'iced americano',
    ],
    { model: 'ice', energy: 42 },
  ),
  item('americano', 'Americano', "Americano'nuz", ['americano', 'amerikano'], { energy: 42 }),
  item('ice-latte', 'Ice Latte', "Ice Latte'niz", ['ice latte', 'buzlu latte', 'soguk latte', 'iced latte', 'ays latte'], {
    model: 'milk',
    energy: 36,
  }),
  item('latte', 'Latte', "Latte'niz", ['latte'], { energy: 36 }),
  item('cold-brew', 'Cold Brew', "Cold Brew'unuz", ['cold brew', 'soguk demleme'], { model: 'ice', energy: 46 }),
  item('filtre', 'Filtre kahve', 'Filtre kahveniz', ['filtre', 'filter'], { energy: 42 }),
  item('turk', 'Türk kahvesi', 'Türk kahveniz', ['turk kahve'], { model: 'turk', energy: 34, mood: 12, ask: 'sugar' }),
  item('cappuccino', 'Cappuccino', "Cappuccino'nuz", ['cappuccino', 'kapucino', 'capuccino', 'kapucino'], {
    model: 'mug',
    tone: 0xb98557,
    energy: 36,
  }),
  item('espresso', 'Espresso', "Espresso'nuz", ['espresso', 'ekspresso'], { model: 'espresso', energy: 44 }),
  item('flat-white', 'Flat White', "Flat White'ınız", ['flat white', 'flet vayt'], { model: 'mug', tone: 0xc49468, energy: 38 }),
  item('mocha', 'Mocha', "Mocha'nız", ['mocha', 'moka'], { model: 'mug', tone: 0x6b3e22, energy: 38, mood: 10 }),
  item('chai', 'Chai Tea Latte', "Chai Tea Latte'niz", ['chai', 'cai', 'chai latte', 'chai tea latte', 'cai tea latte', 'cay tea latte'], {
    model: 'mug',
    tone: 0xc08d55,
    energy: 26,
    mood: 12,
  }),
  item('cikolata', 'Sıcak çikolata', 'Sıcak çikolatanız', ['sicak cikolata'], {
    model: 'mug',
    tone: 0x4a2413,
    energy: 24,
    mood: 16,
  }),
  item('limonata', 'Limonata', 'Limonatanız', ['limonata'], { model: 'lemon', energy: 20, mood: 12 }),
  item('su', 'Su', 'Suyunuz', ['su', 'sise su'], { model: 'water', energy: 12 }),
  item('cheesecake', 'Cheesecake', "Cheesecake'iniz", ['cheesecake', 'cizkek', 'cizkeyk'], {
    model: 'cheesecake',
    energy: 22,
    mood: 20,
  }),
  item('kruvasan', 'Kruvasan', 'Kruvasanınız', ['kruvasan', 'croissant'], { model: 'kruvasan', energy: 28, mood: 12 }),
];
/** Only for these does Melda ask for a code from the café's app (the owner's wish). */
const COFFEE = new Set(
  'ice-americano americano ice-latte latte cold-brew filtre turk cappuccino espresso flat-white mocha'.split(' '),
);
/** What Melda says about an order, instead of always the same sentence. */
const QUIPS = {
  'ice-americano': [
    'Bir Ice Americano. Buzları tek tek seçiyorum, şımarık değiller.',
    'Ice Americano geliyor. Kahve serin, siz havalı.',
  ],
  americano: [
    'Americano hazırlanıyor. Espresso suyla tanıştı, iyi anlaştılar.',
    'Bir Americano. Sade insanların sade zevki, saygı duyarım.',
  ],
  'ice-latte': [
    'Ice Latte geliyor. Süt üşüdü ama mızmızlanmıyor.',
    'Bir Ice Latte. Dışı soğuk, içi yumuşacık, tam bir kedi.',
  ],
  latte: [
    'Latte yapıyoruz. Köpüğe kalp çizeceğiz, patates çıkarsa kusura bakmayın.',
    'Bir Latte. Sütü bol, derdi az.',
  ],
  'cold-brew': [
    'Cold Brew on sekiz saat demlendi. Siz iki dakikada içeceksiniz, olsun.',
    'Bir Cold Brew. Sabrın kahve hâli.',
  ],
  filtre: [
    'Filtre kahve damla damla geliyor. Acelesi yok, karakteri böyle.',
    'Bir filtre kahve. Ben filtresiz konuşurum, kahvem filtreli.',
  ],
  turk: [
    'Türk kahvesi cezvede. Kırk yıl hatırı var, süreyi şimdi başlatıyorum.',
    'Cezveden gözümü ayırmıyorum. Bir an başka yere baksam taşıyor.',
  ],
  cappuccino: [
    'Cappuccino geliyor. Köpükten bıyık yapmak serbest.',
    'Bir Cappuccino. Köpüğü bulutlardan aldık, kimseye söylemeyin.',
  ],
  espresso: [
    'Espresso geliyor. Boyu kısa, sesi yüksek.',
    'Bir Espresso. Gözünüzü kırpmadan için, sonra zaten kırpamazsınız.',
  ],
  'flat-white': [
    'Flat White yapıyoruz. Adı düz ama kendisi pek derin.',
    'Bir Flat White. Kahvelerin spor yapanı.',
  ],
  mocha: [
    'Mocha geliyor. Kahve mi tatlı mı, o da karar veremedi.',
    'Bir Mocha. Çikolatayı ölçüyle koyuyorum, ölçüm biraz bozuk.',
  ],
  chai: [
    'Chai Tea Latte geliyor. Tarçın, zencefil, biraz da hava.',
    'Bir Chai Tea Latte. Çay kahveciye girmiş, çok da sevmiş.',
  ],
  cikolata: [
    'Sıcak çikolata geliyor. Yaş sınırı yok, sormadım bile.',
    'Bir sıcak çikolata. Battaniyesi yok ama etkisi aynı.',
  ],
  limonata: [
    'Limonata geliyor. Limonları biz sıktık, onlar bizi sıkmadı.',
    'Bir limonata. Hayat limon verdi, biz de menüye koyduk.',
  ],
  su: [
    'Su geliyor. Tarifi çok zor, dükkânın sırrı.',
    'Bir su. En iddialı ürünümüz, şikâyet eden olmadı.',
  ],
  cheesecake: [
    'Cheesecake geliyor. Diyet pazartesi başlıyor, hangi pazartesi demedim.',
    'Bir dilim Cheesecake. Bölüşmek isteyen olursa tanımıyorum deyin.',
  ],
  kruvasan: [
    'Kruvasan geliyor. Kırıntısı üstünüzde kalırsa aksesuar sayılır.',
    'Bir kruvasan. Fransız ama Türkçe anlıyor.',
  ],
};
const one = (m) => (/^(Ice|Filtre|Türk|Sıcak)/.test(m.name) ? m.name : m.name.charAt(0) + m.name.slice(1));
for (const m of MENU) {
  m.want = `Bir ${one(m)} alabilir miyim?`;
  m.making = `Hemen bir ${one(m)} hazırlıyorum.`;
  m.done = `{ad}, ${m.yours} hazır. Afiyet olsun.`;
  m.says = [m.making, ...QUIPS[m.id]];
  m.coffee = COFFEE.has(m.id);
}

/** part: 0 morning, 1 day, 2 evening */
export const GREET = ['Günaydın', 'İyi günler', 'İyi akşamlar'];
/** Melda takes an order, and adds something when it is ready. Talk and the café draw from these without repeating one (fresh in game/talk.js). */
export const YES = [
  'Aldım siparişi, siz bir nefes alın.',
  'Güzel seçim! Ben de olsam onu alırdım.',
  'Not aldım. Aslında almadım ama aklımda.',
  'Oldu bilin!',
  'Siz isteyin yeter, gerisi bizim işimiz.',
  'Derhal! Bu tezgâhta bekleyen tek şey fincanlar.',
  'Bayıldım bu siparişe, hiç zorlanmayacağım.',
  'Şak diye hazır. Şakası yok, gerçekten hızlıyız.',
  'Evrim, duydun mu? Duymuş, başını salladı.',
  'Siparişinizde güzel bir gün görüyorum.',
  'Tamamdır! Bir kaşık da neşe ekliyorum, o bizden.',
  'Bunu bugün yedinci kez duyuyorum, demek ki bir bildiğiniz var.',
];
export const ENJOY = [
  'Dökmeden masaya varırsanız madalya veriyoruz.',
  'Göz teması kurmayın, hemen bitiyor.',
  'Beğenmezseniz bana söyleyin, beğenirseniz herkese.',
  'Yavaş yavaş tadını çıkarın. Kaçmıyor, denedik.',
  'Fotoğrafını çekecekseniz iyi profili sol taraf.',
  'Bunu bitirince dünyayı kurtarabilirsiniz, acelesi yok.',
  'Tarifi sır. Evrim bile bazen unutuyor.',
];
/** The n-th of 9000 four-digit codes, each used once. Made up: a real one comes from the real app and works there only. */
const codeNo = (n) => String(((n * 7919 + 1307) % 9000) + 1000);
/** The player's codes: one is drawn for every coffee. As many as there are recordings of. */
const MINE = 30;
export const CODES = Array.from({ length: MINE }, (_, n) => codeNo(n)).filter((c) => new Set(c).size > 1); // not 4444
export const codeLine = (code) => `Kodum ${[...code].join(' ')}.`;
/** The café's app at the till. ok: the code is right; none: no app; free: the card was full. */
export const CARD = {
  ask: [
    'Schütz uygulamanız var mı? Varsa kodunuzu alabilir miyim?',
    'Uygulamamız telefonunuzda var mı? Varsa dört haneli kodu alayım.',
    'Kahve kartınıza işleyeyim. Schütz uygulamanızdan kodu söyler misiniz?',
    'Schütz uygulaması var mı sizde? Kodu söyleyin, kahveniz karta yazılsın.',
  ],
  ok: [
    'Teşekkürler, kodunuz tamam. Kahve kartınıza işledim.',
    'Süper, kod tuttu. Bilgisayar bile gülümsedi.',
    'Kod geçti! Kartınıza bir kahve daha yazıldı.',
    'Aldım kodu. Bir daha sormam, zaten tek kullanımlık.',
  ],
  none: [
    'Olsun, kahve uygulamasız da güzel.',
    'Sorun değil. Bir gün indirirseniz kahve kartınız da dolar.',
    'Hiç dert değil, ben sizi yüzünüzden tanırım.',
  ],
  wrong: ['Bu kod geçmedi. Ekrandaki dört haneyi bir daha okur musunuz?'],
  free: 'Kahve kartınız dolmuş, bu kahve bizden!',
  options: [
    { id: 'app', ask: 'Var, hemen açıyorum.', keys: ['var', 'evet', 'tabii', 'kod', 'uygulama', 'aciyorum', 'bir saniye'] },
    {
      id: 'none',
      ask: 'Uygulamam yok.',
      keys: ['yok', 'hayir', 'indirmedim', 'uygulama yok', 'uygulamam yok', 'kod yok', 'kodum yok', 'istemiyorum'],
    },
  ],
};
/** What each voice among the guests answers: [with a code, ...] and one without the app. */
export const GUEST_CODES = {};
const WELCOME = [
  'Hoş geldiniz! Kahve içmeden önemli karar vermeyin, önce siparişi alayım.',
  'Hoş geldiniz. Yüzünüz kahve istiyor, hangisini istediğini siz söyleyin.',
  'Sıra sizde, sahne sizin. Ne alırsınız?',
  'Hoş geldiniz! Dışarıda robot, içeride köpük. Ne alırsınız?',
  'Merhaba! Ben Melda, uykunuzun baş düşmanıyım. Ne içersiniz?',
  'Bekliyordum sizi! Kime desem inanmıyor ama bekliyordum. Ne yapalım?',
  'Hoş geldiniz! Uykuyla aranız nasıl, ona göre hazırlayayım.',
];
const HOURS = ['on iki', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir'];
export const timeLine = (h) => `Saat ${HOURS[Math.floor(h) % 12]} civarı.`;

const bye = {
  id: 'bye',
  ask: 'Teşekkürler, görüşürüz.',
  keys: ['gorusuruz', 'hosca kal', 'iyi gunler dilerim', 'bay bay', 'kolay gelsin gorusuruz'],
  end: true,
};
/** any: one line out of `say` each time, a new one when asked again. */
const joke = {
  id: 'joke',
  ask: 'Bir espri patlatsana.',
  keys: ['espri', 'saka', 'fikra', 'guldur', 'komik'],
  any: true,
};
const thanks = { id: 'thanks', keys: ['tesekkur', 'sagol', 'sag ol', 'eyvallah'], say: ['Rica ederim.'] };
/** keys: every word of a key must begin some word of the sentence; the longest match wins. */
export const PEOPLE = {
  barista: {
    name: TILL_NAME,
    hello: GREET.map((g) => [`${g}, Kaffee Schütz'e hoş geldiniz. Ne alırsınız?`, ...WELCOME]),
    lost: [
      'Kusura bakmayın, tam anlayamadım. Ne hazırlayayım?',
      'Bir daha söyler misiniz efendim?',
      'Makine tam o anda fışırdadı. Ne demiştiniz?',
      'Bunu menüde bulamadım ama kulağa lezzetli geliyor. Kahve yapayım mı?',
    ],
    menu: true,
    first: ['ice-americano', 'americano', 'latte', 'tea', 'menu', 'joke', 'bye'],
    topics: [
      { ...joke, say: MELDA.joke },
      {
        id: 'tea',
        ask: 'Kendi çayımı doldurabilir miyim?',
        keys: ['cay', 'cayimi'],
        say: ['Tabii ki, demlik orada. Buyurun.'],
        act: 'pour',
      },
      {
        id: 'menu',
        ask: 'Başka neler var?',
        keys: ['menu', 'neler var', 'baska ne', 'ne var', 'onerir', 'tavsiye'],
        say: ['Sıcak ve soğuk kahvelerimiz, limonatamız, cheesecake ve kruvasanımız var.'],
        options: ['cold-brew', 'filtre', 'turk', 'mocha', 'limonata', 'cheesecake'],
      },
      {
        id: 'hi',
        keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'],
        say: ['Merhaba, hoş geldiniz. Ne hazırlayayım?'],
      },
      {
        id: 'how',
        keys: ['nasilsin', 'nasil gidiyor', 'naber', 'ne haber'],
        say: ['İyiyim efendim, teşekkür ederim. Kahve makinesi çalıştığı sürece sorun yok.'],
      },
      {
        id: 'robots',
        keys: ['robot', 'zifir', 'yapay zeka'],
        say: ['Buraya giremiyorlar. Makineyi ve ışıkları fişten çektik, ZİFİR içeriyi göremiyor.'],
      },
      {
        id: 'pay',
        keys: ['hesap', 'odeme', 'ne kadar', 'kac para', 'fiyat', 'kart'],
        say: ['Direnişe yardım edenlerden para almıyoruz. İkramımız olsun.'],
      },
      { id: 'wifi', keys: ['wifi', 'internet', 'sifre'], say: ['İnternet yok, ZİFİR dinliyor. Ama sohbet serbest.'] },
      { id: 'toilet', keys: ['tuvalet', 'lavabo'], say: ['Lavabo arka tarafta, sağda.'] },
      thanks,
      { ...bye, say: ['İyi günler, yine bekleriz.'] },
    ],
  },
  pump: {
    name: 'Pompacı',
    hello: GREET.map((g) => `${g}, Shell'e hoş geldiniz. Ne kadar koyalım?`),
    helloFoot: GREET.map((g) => `${g}, hoş geldiniz. Aracınızı pompaya yanaştırın, hemen dolduralım.`),
    lost: ['Tam anlayamadım. Fulleyelim mi, litre mi söylersiniz?', 'Kusura bakmayın, pompanın sesinden duyamadım.'],
    first: ['full', 'l20', 'l10', 'glass', 'how', 'bye'],
    firstFoot: ['how', 'robots', 'glassfoot', 'bye'],
    topics: [
      { id: 'full', ask: 'Fulle lütfen.', keys: ['fulle', 'ful', 'full', 'doldur', 'dolu', 'depo'], fuel: 99 },
      { id: 'l20', ask: 'Yirmi litre kurşunsuz lütfen.', keys: ['yirmi'], fuel: 20 },
      { id: 'l10', ask: 'On litre yeter.', keys: ['on litre'], fuel: 10 },
      { id: 'half', keys: ['yarim depo', 'yarisi', 'yarim'], fuel: 'half' },
      { id: 'petrol', keys: ['benzin', 'yakit', 'kursunsuz', 'litre'], fuel: 99 },
      {
        id: 'diesel',
        keys: ['motorin', 'mazot', 'dizel'],
        say: ['Aman, bu araç benzinli. Motorin koymayalım, kurşunsuz koyalım.'],
      },
      {
        id: 'glass',
        ask: 'Camları da siler misiniz?',
        keys: ['cam', 'sil'],
        say: ['Tabii ki, hemen siliyorum.', 'Buyurun, pırıl pırıl oldu.'],
        act: 'glass',
      },
      { id: 'glassfoot', ask: 'Camları da siliyor musunuz?', keys: ['cam siliyor'], say: ['Tabii ki, aracı getirin yeter.'] },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba, hoş geldiniz.'] },
      {
        id: 'how',
        ask: 'Kolay gelsin, nasıl gidiyor?',
        keys: ['nasilsin', 'nasil gidiyor', 'kolay gelsin', 'naber'],
        say: ['Sağ olun, yuvarlanıp gidiyoruz. Robotlar benzin almıyor ki.'],
      },
      {
        id: 'robots',
        ask: 'Buralarda robot var mı?',
        keys: ['robot', 'zifir'],
        say: ['Ara sıra geçiyorlar. Korna çalarsanız dönüp bakıyorlar, aman dikkat.'],
      },
      {
        id: 'pay',
        keys: ['hesap', 'odeme', 'ne kadar', 'borc', 'fiyat', 'kart', 'para'],
        say: ['Borcunuz yok. ZİFİR ödeme sistemini kilitledi, bu dolum bizden.'],
      },
      thanks,
      { ...bye, say: ['İyi yolculuklar, yolunuz açık olsun.'] },
    ],
  },
  simitci: {
    name: 'Simitçi',
    hello: GREET.map((g) => `${g} {ad}! Taze simit, yeni çıktı.`),
    lost: ['Simit mi dediniz? Taze, çıtır çıtır.'],
    first: ['simit', 'how', 'robots', 'bye'],
    topics: [
      {
        id: 'simit',
        ask: 'Bir simit alabilir miyim?',
        keys: ['simit', 'acma', 'pogaca'],
        say: ['Buyurun, susamı bol. Afiyet olsun.'],
        act: 'simit',
      },
      {
        id: 'how',
        ask: 'İşler nasıl?',
        keys: ['nasil', 'isler', 'naber'],
        say: ['Bereket versin. İnsanlar sokağa çıktıkça simit de satılıyor.'],
      },
      {
        id: 'robots',
        ask: 'Robotlar sana karışıyor mu?',
        keys: ['robot', 'zifir'],
        say: ['Simit tablasını tarayamıyorlar. Susamı sayarken kilitleniyorlar.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba, buyurun!'] },
      thanks,
      { ...bye, say: ['Güle güle, yine beklerim.'] },
    ],
  },
  teyze: {
    name: 'Nermin Teyze',
    hello: GREET.map(() => 'Hoş geldin {ad} evladım. Alçak sesle konuş.'),
    lost: ['Kulağım ağır işitiyor evladım, bir daha söyle.'],
    first: ['how', 'radio', 'robots', 'bye'],
    topics: [
      { id: 'how', ask: 'Nasılsın teyzeciğim?', keys: ['nasil', 'iyi misin'], say: ['İyiyim evladım. Park havası iyi geliyor.'] },
      {
        id: 'radio',
        ask: 'Radyoda ne duydun?',
        keys: ['radyo', 'haber', 'ne duydun'],
        say: ['Bu radyoda her şeyi duyuyorum. Bölgeler kurtuldukça sesler çoğalıyor.'],
      },
      {
        id: 'robots',
        ask: 'Robotlardan nasıl kaçarım?',
        keys: ['robot', 'zifir', 'kac'],
        say: ['Yaklaştıklarında bir banka otur. Onlar yalnızca acelesi olanı kovalar.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba evladım.'] },
      thanks,
      { ...bye, say: ['Güle güle evladım, dikkatli ol.'] },
    ],
  },
  guard: {
    name: 'Güvenlik',
    hello: GREET.map((g) => `${g}, Brandium Rezidans'a hoş geldiniz.`),
    lost: ['Kusura bakmayın, anlayamadım.', 'Onu yönetime sormanız gerekir.'],
    first: ['how', 'blocks', 'parcel', 'robots', 'car', 'bye'],
    topics: [
      {
        id: 'how',
        ask: 'Kolay gelsin, nasıl gidiyor?',
        keys: ['kolay gelsin', 'nasilsin', 'nasil gidiyor', 'naber'],
        say: ['Sağ olun. Nöbet sakin, umarım böyle kalır.'],
      },
      {
        id: 'blocks',
        ask: 'Bloklar nerede?',
        keys: ['blok', 'nerede', 'r1', 'r2', 'r3', 'r4'],
        say: [
          "R4, Schütz'ün üstündeki kahverengi bina. R1 onun arkasındaki kiremit rengi blok.",
          'R2 ve R3, Karaca Sokağı tarafındaki gri bloklar.',
        ],
      },
      {
        id: 'parcel',
        ask: 'Bana kargo geldi mi?',
        keys: ['kargo', 'paket', 'kurye'],
        say: ['Şu an görünmüyor. Gelirse danışmada saklarız.'],
      },
      {
        id: 'robots',
        ask: 'Robot gördünüz mü?',
        keys: ['robot', 'zifir', 'kamera'],
        say: ['Kameraları ZİFİR kapattı, biz de elle nöbet tutuyoruz. Avluda devriye var, dikkat edin.'],
      },
      {
        id: 'car',
        ask: 'Arabayla girebilir miyim?',
        keys: ['araba', 'arac', 'bariyer', 'girebilir'],
        say: ['Tabii, yaklaşınca bariyer kendisi açılır.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba, buyurun.'] },
      thanks,
      { ...bye, say: ['İyi günler, dikkatli olun.'] },
    ],
  },
  guest: {
    name: 'Müşteri',
    hello: GREET.map(() => 'Merhaba, buyurun?'),
    lost: ['Pardon, duyamadım. İçerisi biraz kalabalık.'],
    first: ['drink', 'busy', 'robots', 'bye'],
    topics: [
      {
        id: 'drink',
        ask: 'Burada ne içilir?',
        keys: ['ne icilir', 'oneri', 'tavsiye', 'kahve', 'ne iciyorsun'],
        say: ['Ben hep Americano içerim. Cheesecake de güzel.'],
      },
      { id: 'time', keys: ['saat'], act: 'time' },
      {
        id: 'busy',
        ask: 'Burası hep böyle kalabalık mı?',
        keys: ['kalabalik', 'sira', 'kuyruk'],
        say: ['Robotlar giremediği için herkes buraya geliyor. Ama sıra çabuk ilerliyor.'],
      },
      {
        id: 'robots',
        ask: 'Robotlardan korkmuyor musunuz?',
        keys: ['robot', 'zifir', 'kork'],
        say: ['Burada güvendeyiz. Kahvemi de onlara bırakmam.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba!'] },
      { ...thanks, say: ['Ne demek, rica ederim.'] },
      { ...bye, say: ['Görüşürüz, kendinize iyi bakın.'] },
    ],
  },
  // Ceyda is someone the player knows too. That she owns the café is part of the game's story and so is everything she says about
  // herself, the shop and her staff. From kaffeeschutz.com (read January 2027): the head office in Mödling, the first Turkish branch in
  // Koşuyolu in 2020, 19 branches in January 2026, Bio Fairtrade coffee, their own roasting. How the drinks are made is general coffee knowledge.
  ceyda: {
    name: CEYDA,
    hello: [
      'Günaydın {ad}! Günün ilk kahvesi hep en güzelidir.',
      'Hoş geldin {ad}! Gözün masada, aklın kahvede, belli.',
      'İyi akşamlar {ad}! Işıklar yanıyor, makine sıcak, keyfine bak.',
    ],
    lost: [
      'Değirmen çalışıyordu, duyamadım. Bir daha söyler misin?',
      'Onu bilemedim {ad}. Ama kahve sorarsan saatlerce anlatırım.',
      'Nasıl yani? Başka türlü sorsana.',
    ],
    first: ['about', 'coffee', 'home', 'staff', 'how', 'bye'],
    topics: [
      {
        id: 'back',
        ask: 'Başka bir şey soracağım.',
        keys: ['baska bir sey', 'baska soru', 'bir sey soracagim'],
        say: ['Sor bakalım, vaktim var.'],
        options: ['about', 'coffee', 'home', 'staff', 'how'],
      },

      // ---- The café
      {
        id: 'about',
        ask: 'Bana Schütz’ü anlatır mısın?',
        keys: ['schutz', 'suts', 'dukkan', 'burasi', 'burayi anlat', 'mekan'],
        say: ['Seve seve. Nereden başlayayım: hikâyesi mi, çekirdekleri mi, köşeleri mi?'],
        options: ['origin', 'roast', 'rooms', 'branches', 'back'],
      },
      {
        id: 'origin',
        ask: 'Schütz nereden geliyor?',
        keys: ['nereden geliyor', 'nereli', 'avusturya', 'viyana', 'almanya', 'modling', 'hikaye', 'ne zaman acildi'],
        say: [
          'Merkezi Avusturya’da, Mödling’de. Viyana’nın hemen güneyinde küçük bir şehir.',
          'Türkiye’deki ilk şube iki bin yirmide Koşuyolu’nda açıldı.',
        ],
        options: ['name', 'branches', 'roast', 'friends', 'back'],
      },
      {
        id: 'branches',
        ask: 'Kaç şubeniz var?',
        keys: ['kac sube', 'sube', 'baska nerede'],
        say: [
          'İki bin yirmi altının başında on dokuz şube vardı.',
          'Ama zırhlı robotların kuşattığı tek şube burası, o da bize denk geldi.',
        ],
      },
      {
        id: 'name',
        ask: 'Schütz ne demek?',
        keys: ['schutz ne demek', 'ne demek', 'isim nereden', 'anlami ne'],
        say: ['Almancada “Schutz” koruma demek. ZİFİR geldiğinden beri adımızın hakkını veriyoruz.'],
      },
      {
        id: 'roast',
        ask: 'Çekirdekleri kim kavuruyor?',
        keys: ['kim kavuruyor', 'kavur', 'cekirdek nereden', 'fairtrade', 'organik', 'bio'],
        say: [
          'Schütz kendi kavuruyor, kendi paketliyor. Bio ve Fairtrade sertifikalı kahveler.',
          'Kavururken sıcaklıkla süre dengede olacak. Acele edersen dışı yanar, içi çiğ kalır.',
        ],
      },
      {
        id: 'rooms',
        ask: 'Nerede oturmamı önerirsin?',
        keys: ['nerede oturayim', 'nereye otur', 'oturayim', 'masa oner', 'kose'],
        say: ['Keyfine göre. Hava mı istersin, sessizlik mi, yoksa herkesi görmek mi?'],
        options: ['terrace', 'workinn', 'bar', 'mural', 'back'],
      },
      {
        id: 'terrace',
        ask: 'Teras nasıl?',
        keys: ['teras', 'sigara', 'kulluk', 'disarisi'],
        say: [
          'Camlı, pergolalı, kışın da oturulur. Sigara yalnızca orada içiliyor.',
          'Küllükler dolunca çocuklar hemen boşaltıyor.',
        ],
      },
      {
        id: 'workinn',
        ask: 'Arka taraf ne için?',
        keys: ['workinn', 'work', 'arka taraf', 'calisma', 'priz', 'ders calis', 'internet', 'wifi'],
        say: [
          'Orası WorkInn. Priz bol, mavi koltuklar rahat, kimse yüksek sesle konuşmaz.',
          'Bilgisayarınla otur, orada daha çok kod puanı kazanırsın.',
        ],
      },
      {
        id: 'bar',
        ask: 'Camın önü boş mu?',
        keys: ['camin onu', 'tabure', 'yuksek masa', 'cam kenari'],
        say: ['Yüksek tabureler mi? Tek başına gelenlerin yeri orası. Terası oradan seyredersin.'],
      },
      {
        id: 'mural',
        ask: 'Duvardaki resimler güzelmiş.',
        keys: ['resim', 'duvar', 'neon', 'tablo', 'dekor'],
        say: ['Değil mi? Neonun önünde fotoğraf çekilmeyen gün olmadı.'],
      },

      // ---- How the drinks are made
      {
        id: 'coffee',
        ask: 'Kahveleri nasıl yapıyorsunuz?',
        keys: ['kahve nasil', 'kahveleri nasil', 'nasil yapiliyor', 'nasil yapiyorsunuz', 'kahve', 'tarif'],
        say: ['En sevdiğim konu. Hepsinin başı espresso, gerisi süt, su ve sabır.'],
        options: ['espresso', 'milk', 'filter', 'more', 'back'],
      },
      {
        id: 'espresso',
        ask: 'Espresso nasıl yapılır?',
        keys: ['espresso', 'ekspresso', 'crema', 'krema'],
        say: [
          'On sekiz gram taze çekilmiş kahveyi düz ve sıkı bastırırsın.',
          'Doksan üç derece su, dokuz bar basınç, yirmi beş otuz saniye. Fincana otuz altı gram kadar iner.',
          'Üstündeki fındık rengi köpük krema. Çok hızlı akarsa ekşi, çok yavaş akarsa acı olur.',
        ],
      },
      {
        id: 'milk',
        ask: 'Sütlü kahvelerin farkı ne?',
        keys: ['sutlu', 'sut', 'fark ne', 'farki ne'],
        say: ['Hepsinde aynı espresso var. Farkı sütün miktarı ve köpüğün kalınlığı yaratıyor.'],
        options: ['latte', 'cappuccino', 'flat', 'mocha', 'back'],
      },
      {
        id: 'latte',
        ask: 'İyi bir latte nasıl olur?',
        keys: ['latte', 'latte art', 'kopuk'],
        say: [
          'Sütü altmış, altmış beş dereceye kadar ısıtırsın. Yetmişi geçerse tatlılığı gider.',
          'Espressonun üstüne ince ince dökersin, en üste bir parmak köpük kalır. Kalbi de bileğinle çizersin.',
        ],
      },
      {
        id: 'cappuccino',
        ask: 'Cappuccino’nun sırrı ne?',
        keys: ['cappuccino', 'kapucino', 'capuccino'],
        say: ['Üçte bir espresso, üçte bir süt, üçte bir köpük. Köpük kalın ama ipek gibi olacak, baloncuk istemem.'],
      },
      {
        id: 'flat',
        ask: 'Flat White latteden farklı mı?',
        keys: ['flat white', 'flet vayt', 'flat'],
        say: ['Evet. İki shot espresso, daha az süt, incecik köpük. Kahvenin tadı sütün önüne geçer.'],
      },
      {
        id: 'mocha',
        ask: 'Mocha’ya ne koyuyorsunuz?',
        keys: ['mocha', 'moka', 'cikolatali', 'cikolata'],
        say: ['Önce çikolatayı sıcak espressoyla eritiriz, sonra sütü ekleriz. Tatlı krizine birebir.'],
      },
      {
        id: 'filter',
        ask: 'Filtre kahve nasıl demlenir?',
        keys: ['filtre', 'filter', 'demleme', 'demle', 'v60'],
        say: [
          'Bir litre suya altmış gram kahve. Çekim toz şeker iriliğinde olacak.',
          'Önce azıcık su döküp otuz saniye beklersin, kahve kabarır, gazını atar. Sonra üç dakikada yavaş yavaş tamamlarsın.',
        ],
      },
      {
        id: 'more',
        ask: 'Başka neler yapıyorsunuz?',
        keys: ['baska neler', 'baska ne var', 'menude ne var', 'menu'],
        say: ['Cezvemiz de var, soğuk demlememiz de. Hangisini anlatayım?'],
        options: ['turk', 'cold', 'americano', 'chai', 'back'],
      },
      {
        id: 'turk',
        ask: 'Türk kahvesini nasıl yapıyorsunuz?',
        keys: ['turk kahve', 'cezve', 'telve'],
        say: [
          'Fincan başına yedi gram, pudra gibi çekilmiş kahve. Soğuk suyla karıştır, kısık ateşe koy, bir daha karıştırma.',
          'Köpük yükselince fincanlara paylaştır. Fokur fokur kaynatırsan köpüğü kaçar.',
        ],
      },
      {
        id: 'cold',
        ask: 'Cold Brew neden bu kadar yumuşak?',
        keys: ['cold brew', 'soguk demleme', 'soguk kahve', 'kold bru'],
        say: [
          'Çünkü hiç sıcak su görmüyor. İri çekilmiş kahve soğuk suda on iki ile on sekiz saat bekliyor.',
          'Acısı az, kafeini çok. Akşam içeceksen küçük iç.',
        ],
      },
      {
        id: 'americano',
        ask: 'Americano sulu espresso mu?',
        keys: ['americano', 'amerikano'],
        say: [
          'Aynen öyle. Önce sıcak su, üstüne espresso. Böyle dökünce kreması dağılmaz.',
          'Buzlusunda da bardağı buzla doldur, su az olsun.',
        ],
      },
      {
        id: 'chai',
        ask: 'Chai Tea Latte’de kahve var mı?',
        keys: ['chai', 'tarcin', 'baharat'],
        say: ['Yok. Siyah çay, tarçın, kakule, zencefil ve karanfil, üstüne sıcak süt.'],
      },

      // ---- At home
      {
        id: 'home',
        ask: 'Evde iyi kahve yapmak istiyorum.',
        keys: ['evde', 'ev icin', 'kendim yapayim', 'puf nokta', 'tavsiye'],
        say: ['Çok kolay. Taze çekirdek, doğru çekim, temiz su. Makinen pahalı olmasa da olur.'],
        options: ['beans', 'grind', 'water', 'store', 'back'],
      },
      {
        id: 'beans',
        ask: 'Hangi çekirdeği almalıyım?',
        keys: ['hangi cekirdek', 'cekirdek', 'arabica', 'robusta', 'acik kavrum', 'koyu kavrum'],
        say: [
          'Arabica yumuşak ve meyvemsidir. Robusta serttir, kafeini de iki katına yakın.',
          'Açık kavrulmuşu meyveli ve ekşi, koyusu çikolatalı ve acı olur. Paketin üstündeki kavurma tarihine bak.',
        ],
      },
      {
        id: 'grind',
        ask: 'Kahveyi ne kadar ince çekeyim?',
        keys: ['ince cek', 'cekim', 'ogut', 'degirmen', 'kalin'],
        say: [
          'Türk kahvesine pudra, espressoya ince, filtreye orta, French Press’e iri.',
          'Kahven acıysa biraz kalın çek, ekşiyse biraz ince. Başka sır yok.',
        ],
      },
      {
        id: 'water',
        ask: 'Su fark eder mi?',
        keys: ['su fark', 'suyu', 'hangi su', 'kac derece', 'sicaklik'],
        say: [
          'Hem de nasıl! Filtre kahvenin yüzde doksan sekizi su.',
          'Kireçsiz, temiz su kullan. Kaynayınca yarım dakika bekle, sonra dök.',
        ],
      },
      {
        id: 'store',
        ask: 'Kahveyi nasıl saklayayım?',
        keys: ['sakla', 'bayat', 'buzdolabi', 'kavanoz', 'taze'],
        say: [
          'Hava, ışık ve nemden uzakta, ağzı sıkı kapalı bir kapta. Buzdolabına koyma, koku çeker.',
          'Çekirdek al, içeceğin kadarını o an çek.',
        ],
      },

      // ---- The people
      {
        id: 'staff',
        ask: 'Ekibin kimlerden oluşuyor?',
        keys: ['ekip', 'calisan', 'garson', 'barista', 'personel', 'eleman', 'isimleri', 'kim calis', 'kimler calis'],
        say: ['Kasada Melda, kahve makinesinde Evrim var. Salonda da Ahmet, Ebru ve Tuğba.', 'Beş kişiler, on kişilik iş çıkarıyorlar.'],
        options: ['melda', 'evrim', 'ahmet', 'ebru', 'tugba'],
      },
      {
        id: 'melda',
        ask: 'Melda nerede duruyor?',
        keys: ['melda'],
        say: ['Kasada seni ilk o karşılar. Siparişini söyle, gerisini dert etme.'],
        options: ['evrim', 'ahmet', 'ebru', 'tugba', 'back'],
      },
      {
        id: 'evrim',
        ask: 'Evrim ne yapıyor?',
        keys: ['evrim'],
        say: ['Kahve makinesinin başında. İçtiğin kahve onun elinden çıktı.'],
        options: ['melda', 'ahmet', 'ebru', 'tugba', 'back'],
      },
      {
        id: 'ahmet',
        ask: 'Ahmet nasıl biri?',
        keys: ['ahmet'],
        say: ['En hızlımız. Masayı sen kalkmadan silmeye başlar, alınma sakın.'],
        options: ['melda', 'evrim', 'ebru', 'tugba', 'back'],
      },
      {
        id: 'ebru',
        ask: 'Ebru nasıl biri?',
        keys: ['ebru'],
        say: ['Terasın düzeni ondan sorulur. O varken küllükler hiç dolmaz.'],
        options: ['melda', 'evrim', 'ahmet', 'tugba', 'back'],
      },
      {
        id: 'tugba',
        ask: 'Tuğba ne yapıyor?',
        keys: ['tugba'],
        say: ['Tuğba kimin ne içtiğini unutmaz. Bardağın boşaldığını senden önce görür.'],
        options: ['melda', 'evrim', 'ahmet', 'ebru', 'back'],
      },
      {
        id: 'friends',
        ask: 'Bizimkiler bugün burada mı?',
        keys: ['bizimkiler', 'aleyna', 'meric', 'mehmet', 'babam', 'arkadas'],
        say: ['Her zamanki masalarındalar. Koda için de bir kâse su koyduk.'],
      },
      {
        id: 'koda',
        keys: ['koda', 'kopek'],
        say: ['Koda buranın en kibar müşterisi. Hiç şikâyet etmiyor, hep kuyruk sallıyor.'],
      },

      // ---- Small talk
      {
        id: 'how',
        ask: 'Nasılsın Ceyda?',
        keys: ['nasilsin', 'nasil gidiyor', 'naber', 'ne haber', 'iyi misin'],
        say: ['İyiyim, sağ ol. Makine çalışıyor, masalar doluyor, daha ne isteyeyim?'],
        options: ['hard', 'fav', 'robots', 'help', 'back'],
      },
      {
        id: 'hard',
        ask: 'İşin en zor yanı ne?',
        keys: ['zor', 'yoruluyor', 'isin en'],
        say: ['Aynı anda on kişiye “birazdan hazır” demek. Ama ilk yudumdaki o yüz ifadesi her şeye değer.'],
      },
      {
        id: 'fav',
        ask: 'Sen hangisini içersin?',
        keys: ['sen ne ic', 'sen hangi', 'favori', 'en sevdigin', 'ne oner', 'ne iceyim'],
        say: ['Bugün canım Flat White istiyor. Sana ise yorgunsan Cold Brew, keyif yapacaksan Türk kahvesi öneririm.'],
      },
      {
        id: 'robots',
        ask: 'Robotlar buraya giriyor mu?',
        keys: ['robot', 'zifir', 'kork'],
        say: ['Kapıdan döndüler. Bir tanesi sıraya girdi, kartı olmayınca gitti.', 'İçeride otururken sana bakmazlar, rahat ol.'],
      },
      {
        id: 'help',
        ask: 'Sana nasıl yardım edebilirim?',
        keys: ['yardim', 'bir sey lazim', 'ne yapabilirim'],
        say: ['Sen mahalleyi ZİFİR’den kurtar, kahvesi benden. Anlaştık mı?'],
      },
      { id: 'deal', keys: ['anlastik', 'tamam', 'olur', 'soz'], say: ['İşte bu! Robotlar düşünsün artık.'] },
      {
        id: 'good',
        keys: ['iyiyim', 'sen sor', 'yorgunum', 'yorgun', 'fena degil'],
        say: ['Otur biraz, soluklan. Dünya bir kahve kadar bekler.'],
      },
      {
        id: 'order',
        keys: ['siparis', 'alabilir miyim', 'bir tane', 'ne kadar', 'fiyat', 'hesap'],
        say: ['Siparişi kasada Melda alıyor. Sıraya gir, hızlı ilerler.'],
      },
      {
        id: 'tea',
        keys: ['cay', 'bitki cayi', 'demlik'],
        say: ['Çayı kısık ateşte on beş dakika demleriz. Aceleye gelen çay küser.'],
      },
      {
        id: 'caffeine',
        keys: ['kafein', 'uyku', 'uyuyam', 'kac fincan'],
        say: ['Kafein saatlerce vücutta kalır. Uykunu seviyorsan öğleden sonra yavaşla.'],
      },
      {
        id: 'sweet',
        keys: ['tatli', 'cheesecake', 'kruvasan', 'kek', 'pasta', 'aciktim', 'yemek'],
        say: ['Dolapta cheesecake ve kruvasan var. Kruvasan sütlü kahveyle, cheesecake sade kahveyle güzel gider.'],
      },
      {
        id: 'sugar',
        keys: ['seker', 'sekerli', 'sekersiz'],
        say: ['Önce şekersiz bir yudum al. İyi kahve zaten biraz tatlıdır.'],
      },
      {
        id: 'nice',
        keys: ['guzel olmus', 'eline saglik', 'cok guzel', 'harika', 'begendim'],
        say: ['Afiyet olsun! Bunu ekibe de söyleyeceğim, çok sevinirler.'],
      },
      {
        id: 'owner',
        keys: ['sahibi', 'patron', 'sen mi acti'],
        say: ['Evet, burası bana emanet. Patron dediğin burada bardak da yıkar.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba {ad}, hoş geldin!'] },
      { ...thanks, say: ['Rica ederim, ne zaman istersen.'] },
      { ...bye, ask: 'Görüşürüz Ceyda.', say: ['Görüşürüz {ad}! Yolun hep kahve koksun.'] },
    ],
  },
  /** The three who clear the tables (CREW in people.js); each has answers of their own. */
  crew: {
    name: 'Salon ekibi',
    hello: ['Günaydın, hoş geldiniz!', 'Hoş geldiniz!', 'İyi akşamlar, hoş geldiniz!'],
    lost: ['Efendim?', 'Kusura bakmayın, anlayamadım.'],
    first: ['how', 'job', 'boss', 'coffee', 'robots', 'joke', 'bye'],
    topics: [
      {
        id: 'how',
        ask: 'Kolay gelsin, nasıl gidiyor?',
        keys: ['nasil', 'naber', 'kolay gelsin', 'yogun'],
        say: ['Sağ olun, iyi gidiyor.'],
      },
      {
        id: 'job',
        ask: 'Bütün gün masa mı siliyorsun?',
        keys: ['masa', 'sil', 'kulluk', 'is', 'temiz'],
        say: ['Masa, bardak, küllük. Sırayla.'],
      },
      { id: 'boss', ask: 'Ceyda nasıl bir patron?', keys: ['ceyda', 'patron', 'sahibi'], say: ['Çok iyi bir patron.'] },
      { id: 'coffee', ask: 'Ne içmemi önerirsin?', keys: ['oner', 'kahve', 'ne ic'], say: ['Latte güzeldir.'] },
      { ...joke, say: ['Espriler molada.'] },
      { id: 'robots', ask: 'Robotlardan korkmuyor musun?', keys: ['robot', 'zifir', 'kork'], say: ['İçeride rahatız.'] },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba!'] },
      { ...thanks, say: ['Rica ederim, afiyet olsun.'] },
      { ...bye, say: ['Görüşmek üzere!'] },
    ],
  },
  /** A chat across the counter with Melda or Evrim, without queueing (MELDA and EVRIM in people.js). */
  bar: {
    name: 'Tezgâh ekibi',
    hello: ['Günaydın!', 'Merhaba!', 'İyi akşamlar!'],
    lost: ['Efendim, duyamadım?'],
    first: ['how', 'machine', 'art', 'coffee', 'robots', 'joke', 'bye'],
    topics: [
      { id: 'how', ask: 'Kolay gelsin, nasıl gidiyor?', keys: ['nasil', 'naber', 'kolay gelsin', 'yogun'], say: ['İyi gidiyor.'] },
      { id: 'machine', ask: 'Kahve makinesiyle aran nasıl?', keys: ['makine', 'buhar'], say: ['Aramız iyi.'] },
      { id: 'art', ask: 'Köpüğe şekil yapabiliyor musun?', keys: ['kopuk', 'kopuge', 'sekil', 'kalp', 'desen'], say: ['Bazen.'] },
      { id: 'coffee', ask: 'Ne içmemi önerirsin?', keys: ['oner', 'tavsiye', 'ne ic'], say: ['Canınız ne isterse.'] },
      { id: 'robots', ask: 'Robotlardan korkmuyor musun?', keys: ['robot', 'zifir', 'kork'], say: ['İçeride rahatız.'] },
      { id: 'boss', ask: 'Ceyda nasıl bir patron?', keys: ['ceyda', 'patron', 'mudur'], say: ['Çok iyi bir patron.'] },
      { id: 'order', keys: ['siparis', 'alabilir miyim', 'istiyorum', 'kahve', 'latte', 'americano'], say: ['Siparişler kasada.'] },
      { ...joke, say: ['Espriler molada.'] },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba, hoş geldiniz!'] },
      { ...thanks, say: ['Rica ederim.'] },
      { ...bye, say: ['Görüşürüz!'] },
    ],
  },
  /** One of them at your table: may they take the glass? */
  cup: {
    name: 'Salon ekibi',
    hello: Array(3).fill('İçeceğiniz bittiyse alabilir miyim?'),
    lost: ['Alayım mı, kalsın mı?'],
    first: ['take', 'keep'],
    topics: [
      {
        id: 'take',
        ask: 'Tabii, alabilirsin. Teşekkürler.',
        keys: ['tabii', 'evet', 'al', 'alabilirsin', 'bitti', 'olur', 'tamam', 'tesekkur', 'buyur'],
        say: ['Afiyet olsun.'],
        act: 'cup',
        end: true,
      },
      {
        id: 'keep',
        ask: 'Kalsın, daha bitmedi.',
        keys: ['kalsin', 'hayir', 'yok', 'bitmedi', 'daha', 'dursun', 'icecegim'],
        say: ['Tabii, keyfinize bakın.'],
        end: true,
      },
    ],
  },
  // Aleyna, Meriç and Mehmet are people the player knows. Their lines stay inside the game's story: nothing here claims anything about them.
  aleyna: {
    name: 'Aleyna',
    hello: [
      'Günaydın {ad}! Koda seni görünce yerinde duramadı.',
      'Merhaba {ad}! Gel, Koda da seni bekliyordu.',
      'İyi akşamlar {ad}! Koda hâlâ uyumadı, seni bekledi.',
    ],
    lost: ['Pardon {ad}, Koda kıpırdanınca duyamadım.', 'Bir daha söylesene, kahve makinesi çalışıyordu.'],
    first: ['pet', 'how', 'koda', 'robots', 'meric', 'bye'],
    topics: [
      {
        id: 'pet',
        ask: 'Koda’yı sevebilir miyim?',
        keys: ['sev', 'oksa', 'sevebilir'],
        say: ['Tabii ki, bayılır. Kulağının arkasını kaşı.'],
        act: 'koda',
      },
      {
        id: 'how',
        ask: 'Nasılsın?',
        keys: ['nasil', 'naber', 'ne haber', 'iyi misin'],
        say: ['İyiyim, teşekkür ederim. Koda kucağımda, kahvem önümde. Sen nasılsın?'],
      },
      {
        id: 'koda',
        ask: 'Koda bugün nasıl?',
        keys: ['koda', 'kopek'],
        say: ['Keyfi yerinde. Kapı her açıldığında kuyruğunu sallıyor.'],
      },
      {
        id: 'good',
        keys: ['iyiyim', 'fena degil', 'sen nasilsin', 'yorgun'],
        say: ['Otur biraz, bir kahve iç. Robotlar bekler.'],
      },
      {
        id: 'robots',
        ask: 'Robotlardan korkuyor musun?',
        keys: ['robot', 'zifir', 'kork'],
        say: ['Burada değil. Koda onları senden önce duyuyor, kulaklarını dikiyor.'],
      },
      {
        id: 'meric',
        ask: 'Meriç ne anlatıyor?',
        keys: ['meric', 'ne anlat', 'ne konus'],
        say: ['Babana ZİFİR’i nasıl kapatacağını anlatıyor. Üçüncü planı bu.'],
      },
      { id: 'coffee', keys: ['kahve', 'ne iciyorsun', 'latte'], say: ['Buzlu latte. Koda’ya da bir kâse su getirdiler.'] },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba {ad}!'] },
      { ...thanks, say: ['Ne demek, her zaman.'] },
      { ...bye, ask: 'Görüşürüz Aleyna.', say: ['Görüşürüz {ad}! Koda da el sallıyor.'] },
    ],
  },
  meric: {
    name: 'Meriç',
    hello: ['Günaydın {ad}! Erkencisin.', 'Hoş geldin {ad}! Gel, otur.', 'İyi akşamlar {ad}! Yine mi robot peşindesin?'],
    lost: ['Anlamadım, bir daha söyle.', 'Kahve makinesinden duyamadım, ne dedin?'],
    first: ['how', 'plan', 'robots', 'help', 'koda', 'bye'],
    topics: [
      {
        id: 'how',
        ask: 'Nasıl gidiyor kardeşim?',
        keys: ['nasil', 'naber', 'ne haber', 'iyi misin'],
        say: ['İyi gidiyor. Buradan bütün meydanı görüyorum, gözüm sende.'],
      },
      {
        id: 'plan',
        ask: 'Ne yapıyorsunuz burada?',
        keys: ['ne yapiyor', 'plan', 'aleyna'],
        say: ['Kahve içip plan yapıyoruz. Daha çok kahve içiyoruz.'],
      },
      {
        id: 'robots',
        ask: 'Dışarıda robot var mı?',
        keys: ['robot', 'zifir', 'disari'],
        say: ['Eksik olmuyorlar. Kırmızı ışıklarına girme, arkalarından yaklaş.'],
      },
      {
        id: 'help',
        ask: 'Bana bir tavsiyen var mı?',
        keys: ['tavsiye', 'yardim', 'ne yapayim', 'ipucu'],
        say: ['Bilgisayarını aç, biraz kod çalış. Seviyen arttıkça hack süren uzuyor.'],
      },
      { id: 'koda', ask: 'Koda seni de seviyor mu?', keys: ['koda', 'kopek'], say: ['Simit varsa beni de çok seviyor.'] },
      {
        id: 'coffee',
        keys: ['kahve', 'ne iciyorsun', 'americano'],
        say: ['Americano. Sana da söyleyelim, kasada sıra var ama hızlı ilerliyor.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Selam {ad}!'] },
      { ...thanks, say: ['Ne demek kardeşim.'] },
      { ...bye, ask: 'Görüşürüz Meriç.', say: ['Görüşürüz {ad}, dikkat et kendine.'] },
    ],
  },
  mehmet: {
    name: 'Mehmet',
    hello: [
      'Günaydın evladım! Gel otur, çay sıcak.',
      'Hoş geldin {ad}! Otur iki dakika, soluklan.',
      'İyi akşamlar evladım. Geç oldu, üşütme.',
    ],
    lost: ['Bir daha söyle evladım, kalabalıktan duyamadım.', 'Ne dedin {ad}? Biraz yüksek konuş.'],
    first: ['how', 'tea', 'robots', 'advice', 'friends', 'bye'],
    topics: [
      {
        id: 'how',
        ask: 'Nasılsın baba?',
        keys: ['nasil', 'naber', 'ne haber', 'iyi misin'],
        say: ['İyiyim evladım, seni gördüm daha iyi oldum.'],
      },
      {
        id: 'tea',
        ask: 'Ne içiyorsun baba?',
        keys: ['cay', 'ne iciyorsun', 'kahve'],
        say: ['Çay tabii. O buzlu kahveleri siz için, bana ince belli yeter.'],
      },
      {
        id: 'robots',
        ask: 'Robotlar seni rahatsız ediyor mu?',
        keys: ['robot', 'zifir', 'kork'],
        say: ['Kapının önünden geçiyorlar, ben bakınca yollarını değiştiriyorlar.'],
      },
      {
        id: 'advice',
        ask: 'Bana bir öğüt ver.',
        keys: ['ogut', 'tavsiye', 'ne yapayim', 'yardim'],
        say: ['Acele etme. Önce nefes al, sonra arkasından dolan. Her iş böyle.'],
      },
      {
        id: 'friends',
        ask: 'Meriç ile Aleyna ne yapıyor?',
        keys: ['meric', 'aleyna', 'koda', 'kopek'],
        say: ['Meriç bana plan anlatıyor, Aleyna yan masada. En akıllımız Koda.'],
      },
      {
        id: 'hungry',
        keys: ['aciktim', 'yemek', 'simit'],
        say: ['Aç aç dolaşma. Simitçi yolun orada, al bir tane.'],
      },
      { id: 'good', keys: ['iyiyim', 'yorgun', 'fena degil'], say: ['Dinlenmeyi de bil evladım, dünya kaçmıyor.'] },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba {ad}, hoş geldin.'] },
      { ...thanks, say: ['Ne demek evladım.'] },
      { ...bye, ask: 'Görüşürüz baba.', say: ['Güle güle {ad}. Dikkatli sür o arabayı.'] },
    ],
  },
  passer: {
    name: 'Mahalleli',
    hello: GREET.map((g) => `${g}, buyurun?`),
    lost: ['Pardon, tam anlayamadım.', 'Bunu ben de bilmiyorum, kusura bakmayın.'],
    first: ['time', 'coffee', 'robots', 'how', 'bye'],
    topics: [
      { id: 'time', ask: 'Pardon, saat kaç?', keys: ['saat'], act: 'time' },
      {
        id: 'coffee',
        ask: 'Buralarda iyi bir kahve nerede içilir?',
        keys: ['kahve', 'schutz', 'kafe', 'cay'],
        say: ['Kaffee Schütz var, AVM’nin köşesinde. Ben hep oraya giderim.'],
      },
      { id: 'fuel', keys: ['benzin', 'shell', 'petrol'], say: ['Shell caddenin karşı ucunda, Schütz’ün biraz ilerisinde.'] },
      { id: 'mall', keys: ['brandium', 'avm', 'magaza'], say: ['Brandium hemen şurada, mavi camlı bina.'] },
      {
        id: 'robots',
        ask: 'Robotları gördünüz mü?',
        keys: ['robot', 'zifir'],
        say: ['Görmez olur muyum! Kırmızı ışığa girmeyin, hemen peşinize takılıyorlar.'],
      },
      {
        id: 'how',
        ask: 'Nasılsınız?',
        keys: ['nasil', 'naber'],
        say: ['İyiyim, teşekkür ederim. Sokağa çıkabilmek bile güzel.'],
      },
      { id: 'hi', keys: ['merhaba', 'selam', 'gunaydin', 'iyi gunler', 'iyi aksamlar'], say: ['Merhaba!'] },
      { ...thanks, say: ['Ne demek, rica ederim.'] },
      { ...bye, say: ['Görüşürüz, kendinize iyi bakın.'] },
    ],
  },
};
export const SUGAR = {
  ask: 'Nasıl olsun? Sade, orta, şekerli?',
  options: [
    ['Sade lütfen.', ['sade']],
    ['Orta lütfen.', ['orta']],
    ['Şekerli lütfen.', ['sekerli', 'cok seker']],
  ],
};
export const FUEL = {
  ok: 'Tabii ki efendim, hemen koyuyorum.',
  full: 'Deponuz zaten dolu efendim.',
  done: 'Tamamdır, deponuz doldu. İyi yolculuklar!',
  part: 'Tamamdır, yakıtınızı koydum. İyi yolculuklar!',
  low: 'Yakıt azaldı. Shell hemen yakında.',
  none: 'Yakıt bitti. Yavaş yavaş Shell’e kadar gidebilirsin.',
};

/** Story and system lines: [name on screen, voice, line, seconds]. */
export const LINES = {
  mall: ['Radyo', 'radio', 'İçerideki robotlar çekildi ama reklam ekranları hâlâ ZİFİR’in. Her katta bir tane var.', 8],
  mallFree: ['Radyo', 'radio', 'AVM ekranları sustu. ZİFİR içeride artık kör.', 6],
  intro: ['Radyo', 'radio', '{ad}, beni duyuyorsan: Schütz hâlâ bizim. AVM’nin köşesinde, turkuaz halkanın içinde.', 9],
  raid: ['Radyo', 'radio', 'ZİFİR gece bir bölgeyi geri aldı. Sıra sende.', 7],
  firstTea: [
    TILL_NAME,
    'barista',
    'Önce ışıklar, sonra kapılar, sonra AVM. Artık her şeyi ZİFİR yönetiyor. Ama burayı göremiyor.',
    8,
  ],
  caught: [
    TILL_NAME,
    'barista',
    'Seni dışarı atmışlar, biz de içeri aldık. Bir şeyler iç. Günlüğüne yazdığın gerçek bir alışkanlık sana kalkan verir.',
    9,
  ],
  caughtAgain: [TILL_NAME, 'barista', 'Yine mi? Eğilerek yürü, duvarların arkasını tara, onları yanlış yere gönder.', 7],
  message: ['Simitçi', 'simitci', 'Mesaj simidin içinde. Sinyal yok, iz yok. Nermin Teyze’ye götür.', 6],
  delivered: [
    'Nermin Teyze',
    'teyze',
    'Dört vericinin de yeri burada! O simitçi on antene bedel. Şimdi otur, nefes al, izin parlıyor.',
    8,
  ],
  waiting: ['Nermin Teyze', 'teyze', 'Yavaş konuş. Simitçiden bana bir şey getirdin mi?', 5],
  hello: ['Robot', 'robot', 'Bip. Yeni sahip tanındı. Merhaba {ad}.', 5],
  ally: ['Robot', 'robot', 'Rotamda kalıyorum. Yanımda seni kovalarlarsa araya girerim.', 6],
  shield: ['Cihaz', 'deck', 'Kalkan açık. Önce bu bölgedeki robotları çevir.', 5],
  focus: ['Cihaz', 'deck', 'Gerçek bir odaklanma. ZİFİR bu kıvılcımın nereden geldiğini bilmiyor.', 6],
  relay1: ['Radyo', 'radio', 'Bir verici sustu. İnsanlar perdelerini açıyor.', 6],
  relay2: ['Radyo', 'radio', 'İki oldu. Biri balkonda müzik çalıyor.', 6],
  relay3: ['Radyo', 'radio', 'Üç. ZİFİR tedirgin olmaya başladı.', 6],
  relay4: ['Radyo', 'radio', 'Bu son vericiydi. Çekirdek açıkta!', 6],
  opIntro: ['Radyo', 'radio', 'Bugünün planı belli oldu. Gir, veriyi al ve çık. Çıkana kadar hiçbir şey senin değil.', 8],
  opMore: ['ZİFİR', 'zifir', 'Çantan doldu. Bir tane daha al. Ne olabilir ki?', 6],
  opBank: ['Radyo', 'radio', 'Veri bizde. ZİFİR bugün eli boş kaldı.', 6],
  opCaught: [TILL_NAME, 'barista', 'Çanta gitti ama sen buradasın. Nefes al, istersen yeniden denersin.', 7],
  gold: ['Radyo', 'radio', 'Bütün mahalle bunu konuşuyor. Altın sende, {ad}!', 6],
  home: ['Cihaz', 'deck', 'Evdesin. Burada seni kimse görmüyor.', 5],
  idle: ['ZİFİR', 'zifir', 'Sistem beklemede. Sakinler bensiz idare ediyor. Büyüleyici.', 6],
  denied: ['ZİFİR', 'zifir', 'Erişim reddedildi. Karanlık sizin rahatınız için.', 5],
  alone: ['ZİFİR', 'zifir', 'Sen yalnızca bir kişisin, {ad}.', 4],
  down: ['ZİFİR', 'zifir', 'Tıkladığın her şeyi tahmin ettim. Yaptıklarını tahmin edemedim.', 8],
};

/** What Aleyna says when you pet Koda. */
export const KODA_LINES = [
  'Kuyruğuna bak, seni çok özlemiş!',
  'Koda, bak kim gelmiş!',
  'Elini çekme, hemen patisini uzatıyor.',
  'Tamam Koda, tamam, {ad} bir yere gitmiyor.',
];

/**
 * Ceyda's rounds of the tables (src/actors/ceyda.js). Each entry is a question, which the guest answers with their own line of
 * that name in people.js, and a friendly word at the end. bye: to guests who leave. later: when you do not answer her.
 */
export const ROUNDS = {
  well: {
    ask: [
      'Merhaba, nasılsınız, iyi misiniz?',
      'Hoş geldiniz! Keyfiniz yerinde mi?',
      'Sizi görmek ne güzel. Bugün nasılsınız?',
      'Nasıl gidiyor, rahat mısınız?',
      'İyi misiniz, her şey yolunda mı?',
    ],
    close: [
      'Duyduğuma sevindim. Bir şey lazım olursa buradayım.',
      'Çok yaşayın! Keyfinize bakın.',
      'Ne güzel. Rahatınıza bakın, acelemiz yok.',
      'Sohbetiniz de kahve kadar güzel. Yine uğrarım.',
    ],
  },
  drink: {
    ask: ['Bugün ne içiyorsunuz?', 'Merak ettim, ne aldınız bugün?', 'Afiyet olsun! Seçiminiz ne oldu?'],
    close: ['Güzel seçim, afiyet şeker olsun.', 'Ekibe söyleyeyim, çok sevinirler.', 'Bir dahaki sefere yenisini de denetirim size.'],
  },
  busy: {
    ask: ['Bugün biraz kalabalığız, rahat edebildiniz mi?', 'Yer bulmakta zorlanmadınız umarım?'],
    close: ['Anlayışınız için teşekkür ederim.', 'Size her zaman bir masa buluruz.'],
  },
  robots: {
    ask: ['Yolda robotlarla karşılaştınız mı?', 'Dışarıdaki robotlar canınızı sıkmadı ya?'],
    close: ['Burada güvendesiniz, içiniz rahat olsun.', 'Kapıdan içeri giremiyorlar, siz kahvenize bakın.'],
  },
  bye: [
    'Güle güle, yine bekleriz!',
    'Ayağınıza sağlık, yine bekleriz.',
    'Yolunuz açık olsun, yine buyurun!',
    'Görüşmek üzere, kendinize iyi bakın!',
    'Teşekkür ederiz, yarın da bekleriz.',
  ],
  later: ['Sen keyfine bak, sonra konuşuruz.', 'Rahatını bozmayayım, ben buralardayım.'],
};
/**
 * Cold on the café terrace (src/actors/warmth.js). cold, tip, warm: what guests say, by voice, before, while the remote control
 * fails and when the heaters glow. Not w1, which is Ebru's own. ebru: her lines in the order of the scene.
 */
export const HEATING = {
  cold: {
    m1: ['Üşüdüm ya, ısıtıcılar niye kapalı?', 'Kahve sıcak ama ben üşüdüm.'],
    m2: ['Üşüdüm evladım, şu ısıtıcıyı açıverin.', 'Dizlerim üşüdü, bana bir sıcaklık lazım.'],
    m3: ['Dondum burada, kaşığı tutamıyorum!', 'Üşüdüm. Kahveyi içmiyorum, elimi ısıtıyorum.'],
    m4: ['Çok üşüdüm, burnum kızardı mı?', 'Montu evde bırakmayacaktım, buz gibi oldum.'],
    m5: ['Açık konuşayım, üşüdüm.', 'Isıtıcıları açsak mı? Ellerim üşüdü.'],
    m6: ['Hava birden serinledi, üşüdüm.', 'Terası severim ama bugün soğuk içime işledi.'],
    w2: ['Ay çok üşüdüm, dişlerim takırdıyor!', 'Üşüdüm ama içeri de geçmek istemiyorum.'],
    w3: ['Pardon, ısıtıcıları açabilir miyiz? Üşüdüm.', 'Şalımı almalıydım, epey üşüdüm.'],
    w4: ['Burası esiyor, üşüdüm.', 'Ellerim buz gibi oldu, ısıtıcı yok mu?'],
    w5: ['Üşüdüm yavrum, sırtım tutulacak.', 'Bir battaniye olsa ne güzel olurdu, üşüdüm.'],
    w6: ['Üşüdüm ben, kahveme sarılıyorum.', 'Parmaklarım dondu, telefona basamıyorum.'],
  },
  tip: {
    m1: 'Doğru ısıtıcıya mı tutuyorsunuz?',
    m2: 'Üstüne bir vur kızım, bizim televizyon öyle açılırdı.',
    m3: 'Kumandaya bir de üfleyin, belki çalışır.',
    m4: 'Pili ters takmış olmayın?',
    m5: 'Kumandalar bozulmak için hep en soğuk günü bekler.',
    m6: 'Acele etmeyin, belki düşünüyordur.',
    w2: 'Belki küsmüştür, güzel konuşun!',
    w3: 'Bizim klima da böyle, canı isteyince çalışıyor.',
    w4: 'Kızım fişe baktın mı, fişe?',
    w5: 'Ben gidip sıcak su torbamı getireyim bari.',
    w6: 'Benim telefonum da burada hiç çekmiyor.',
  },
  warm: {
    m1: 'Oh be, şimdi oldu. Isındım.',
    m2: 'Hah, kemiklerim bayram etti. Sağ ol kızım.',
    m3: 'Sopaya bak, kumandadan akıllı çıktı!',
    m4: 'Vay, sopayla açtı! Çok iyiydi.',
    m5: 'İşte şimdi keyfim yerine geldi. Elinize sağlık.',
    m6: 'Sıcacık oldu, teşekkür ederim.',
    w2: 'Yaşasın, ısındım! Alkışlar sopaya gelsin.',
    w3: 'Çok teşekkürler, tam zamanında yetiştiniz.',
    w4: 'Ellerin dert görmesin kızım, ısındık.',
    w5: 'Oh, soba başı gibi oldu yavrum.',
    w6: 'Isındım! O sopadan eve de istiyorum.',
  },
  ebru: {
    go: ['Üşüyen misafirim varmış, duydum! Kumandayı çıkarıyorum.', 'Hemen ısıtıyoruz terası. Kumanda cebimde, bir saniye.'],
    dead: ['Basıyorum, tık yok. Hadi ama!', 'Açıl bakalım. Açılmıyor.'],
    again: ['Salladım, rica ettim, yine çalışmıyor.', 'Pilini dün değiştirdim, bu resmen inat.'],
    plan: ['Bu iş kumandayla olmayacak. Sopayı getiriyorum!', 'Eski usule dönüyoruz. Bekleyin, sopayı alıp geliyorum.'],
    poke: ['Düğmesi yan tarafta. Şöyle bir dürtelim.', 'Kıpırdama, düğmene basacağım.'],
    one: ['İşte bu! Sopa bir, kumanda sıfır.', 'Yandı! Teknoloji dediğin bir sopaya bakar.'],
    miss: ['Kaçırdım. Düğme küçük, sopa uzun.', 'Iska! Bir daha.'],
    done: ['Dördü de yandı. Üşüyen kalmasın!', 'Dört ısıtıcı, bir sopa. Kumanda emekli oldu.'],
  },
};
/** What Ceyda says when she comes to you; drink: only while you have one in your hand. Your answers: PEOPLE.visit. */
export const VISITS = [
  { say: 'Nasılsın {ad}, keyfin yerinde mi?' },
  { say: 'Bir merhaba diyeyim dedim. Günün nasıl geçiyor {ad}?' },
  { say: 'Kahven nasıl olmuş {ad}? Doğruyu söyle, alınmam.', drink: true },
  { say: 'Dalıp gitmişsin {ad}. Ne düşünüyorsun?' },
  { say: 'Yine bizdesin, çok sevindim. Nasıl gidiyor?' },
  { say: '{ad}, rahat mısın, bir eksiğin var mı?' },
];
/** The talk that follows. Whatever you can ask Ceyda at her counter works here too. */
const visit = [
  {
    id: 'fine',
    ask: 'İyiyim, sağ ol. Sen nasılsın?',
    keys: ['iyiyim', 'iyi', 'sen nasilsin', 'super', 'harika', 'fena degil'],
    say: ['Ben de iyiyim. Masalar dolu, makine sıcak, sen de buradasın.'],
    options: ['talk', 'taste', 'think', 'dream'],
  },
  {
    id: 'tired',
    ask: 'Biraz yorgunum aslında.',
    keys: ['yorgunum', 'yorgun', 'kotu', 'moralim', 'uykum', 'sikildim'],
    say: ['O zaman acele etme. Arkana yaslan, robotlar bir kahve boyu bekler.'],
    options: ['talk', 'joke', 'think', 'dream'],
  },
  {
    id: 'taste',
    ask: 'Kahveniz çok güzel olmuş.',
    keys: ['guzel olmus', 'cok guzel', 'eline saglik', 'begendim', 'lezzetli'],
    say: ['Afiyet olsun! Evrim’e söyleyeyim, bütün gün gülümser.'],
  },
  {
    id: 'think',
    ask: 'ZİFİR’i nasıl durduracağımı düşünüyorum.',
    keys: ['dusunuyorum', 'durdur', 'nasil yenerim'],
    say: ['Hepsini bir günde çözmek zorunda değilsin. Önce bir yudum, sonra bir robot.'],
  },
  {
    id: 'talk',
    ask: 'Vaktin varsa biraz sohbet edelim.',
    keys: ['sohbet', 'vaktin var', 'konusalim', 'otursana'],
    say: ['Sana her zaman iki dakikam var. Anlat bakalım.'],
    options: ['today', 'hood', 'best', 'joke', 'dream'],
  },
  {
    id: 'today',
    ask: 'Bugün ilginç bir şey oldu mu?',
    keys: ['ilginc', 'bugun ne oldu', 'ne var ne yok'],
    say: ['Bir robot kapıda yarım saat menüyü okudu. Sonra hiçbir şey almadan gitti.'],
  },
  {
    id: 'hood',
    ask: 'Mahalle sence nasıl gidiyor?',
    keys: ['mahalle', 'komsu', 'brandium'],
    say: ['Işıklar geri geldikçe insanlar masadan daha geç kalkıyor. Bence iyiye gidiyoruz.'],
  },
  {
    id: 'best',
    ask: 'En sevdiğin müşteri kim?',
    keys: ['en sevdigin musteri', 'musteri'],
    say: ['Koda. Ama öbürlerine söyleme, alınırlar.'],
  },
  {
    id: 'joke',
    ask: 'Bana bir kahve şakası yap.',
    keys: ['saka', 'fikra', 'guldur', 'komik'],
    say: ['Filtre kahve neden sır tutamaz? Çünkü ne varsa süzer, sonunda hepsini döker.'],
  },
  {
    id: 'dream',
    ask: 'ZİFİR gidince ilk ne yapacaksın?',
    keys: ['gidince', 'bitince', 'hayal'],
    say: ['Bütün masaları meydana çıkaracağım, kahveler benden. Sana da baş köşe ayrıldı.'],
  },
  {
    id: 'bye',
    ask: 'Sonra konuşuruz Ceyda.',
    keys: ['gorusuruz', 'sonra', 'hosca kal', 'bay', 'kolay gelsin'],
    say: ['Tabii {ad}, ben buralardayım. Bir şey lazım olursa seslen.'],
    end: true,
  },
];
PEOPLE.visit = {
  name: CEYDA,
  hello: [VISITS[0].say, VISITS[1].say, VISITS[4].say],
  lost: ['Makine tıslayınca kaçırdım. Ne dedin {ad}?', 'Anlayamadım, kalabalıktan herhâlde. Tekrar eder misin?'],
  first: ['fine', 'tired', 'taste', 'think', 'talk', 'bye'],
  topics: [...visit, ...PEOPLE.ceyda.topics.filter((q) => !visit.some((k) => k.id === q.id))],
};

for (const [, q] of EVERYONE) {
  if (GUEST_CODES[q.voice] || !q.orders?.some((id) => COFFEE.has(id))) continue;
  const n = Object.keys(GUEST_CODES).length,
    code = (k) => [...codeNo(MINE + n * 3 + k)].join(' ');
  GUEST_CODES[q.voice] = {
    yes: [`Var, kodum ${code(0)}.`, `Tabii, ${code(1)}.`, `Buyurun, kodum ${code(2)}.`],
    no: ['Yok, daha indirmedim.', 'Uygulamam yok, böyle alayım.', 'Yok, telefonumda yer kalmadı.'][n % 3],
  };
}

/** Every [character, line] that should have a recording. With a name: only the lines that say it. */
export function recordings(name) {
  const out = new Map(),
    put = (who, t) => out.set(voiceKey(who, t), [who, t]),
    add = (who, raw) => {
      if (!raw) return;
      if (name) return raw.includes('{ad}') && put(who, named(raw, name));
      for (const t of new Set([named(raw), nameless(raw), named(raw, '', true)])) put(who, t);
      if (who === 'hero') put('heroine', raw);
    },
    cast = {
      barista: ['barista'],
      simitci: ['simitci'],
      teyze: ['teyze'],
      aleyna: ['aleyna'],
      meric: ['meric'],
      mehmet: ['mehmet'],
      ceyda: ['ceyda'],
      visit: ['ceyda'],
    },
    /** The people of people.js say their own line, or the one everybody has. */
    members = (id) => EVERYONE.filter(([k]) => k === id).map(([, q]) => q);
  for (const t of KODA_LINES) add('aleyna', t);
  for (const q of Object.values(ROUNDS)) for (const t of Array.isArray(q) ? q : [...q.ask, ...q.close]) add('ceyda', t);
  for (const q of VISITS) add('ceyda', q.say);
  for (const k of ['cold', 'tip', 'warm']) for (const [who, t] of Object.entries(HEATING[k])) for (const line of [t].flat()) add(who, line);
  for (const t of Object.values(HEATING.ebru).flat()) add('w1', t);
  for (const [id, p] of Object.entries(PEOPLE)) {
    for (const q of members(id)) {
      for (const t of q.hello ? [] : [...p.hello.flat(), ...(p.helloFoot ?? [])]) add(q.voice, t);
      if (!q.lost) for (const t of p.lost) add(q.voice, t);
      for (const k of p.topics) for (const t of q[k.id] ? [] : (k.say ?? [])) add(q.voice, t);
      for (const k of ['hello', 'lost', 'again', 'well', ...p.topics.map((n) => n.id)]) for (const t of [q[k]].flat()) add(q.voice, t);
      for (const t of [q.pet ?? [], q.ash ?? []].flat()) add(q.voice, t);
      if (id === 'passer' || id === 'guest') for (let h = 0; h < 12; h++) add(q.voice, timeLine(h));
      for (const o of q.orders ?? []) add(q.voice, MENU.find((m) => m.id === o).want);
    }
    for (const who of cast[id] ?? [])
      for (const t of [...p.hello.flat(), ...(p.helloFoot ?? []), ...p.lost, ...p.topics.flatMap((q) => q.say ?? [])]) add(who, t);
    for (const q of p.topics) add('hero', q.ask);
  }
  for (const m of MENU) {
    add('hero', m.want);
    for (const t of m.says) add('barista', t);
    add('barista', m.done);
  }
  for (const t of [...YES, ...ENJOY, SUGAR.ask, ...CARD.ask, ...CARD.ok, ...CARD.none, ...CARD.wrong, CARD.free]) add('barista', t);
  for (const t of [...CARD.options.map((q) => q.ask), ...CODES.map(codeLine)]) add('hero', t);
  for (const [who, q] of Object.entries(GUEST_CODES)) for (const t of [...q.yes, q.no]) add(who, t);
  for (const [t] of SUGAR.options) add('hero', t);
  for (const { voice: who } of members('pump')) for (const k of ['ok', 'full', 'done', 'part']) add(who, FUEL[k]);
  for (const k of ['low', 'none']) add('deck', FUEL[k]);
  for (const c of CASHIERS) for (const t of [c.hello, c.done]) add(c.voice, t);
  for (const [, v, t] of Object.values(LINES)) add(v, t);
  return [...out.values()];
}
