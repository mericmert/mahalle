import { PLACES, CATS } from '../data/places.js';
import { ZONES, ROBOTS } from '../data/takeover.js';
import { isFreed, keysHeld, relayOpen, allFreed } from './hack.js';

const relay = (id) => ZONES.find((z) => z.id === id).relay;
const zoneHint = (s, z) =>
  relayOpen(s, z.id)
    ? 'Verici savunmasız. Yanına git ve E’ye bas.'
    : `Vericiyi açığa çıkarmak için orada ${z.need - keysHeld(s, z.id)} robot daha çevir.`;
const nextZone = (s) => ZONES.find((z) => !isFreed(s, z.id));

/**
 * The placeholder story. To add a step, append an entry: `on` is the event that
 * completes it, `target` drives the marker (object, or function of the state and the
 * live robots), `skip` handles things already done.
 */
export const STORY = [
  {
    on: 'pour',
    title: 'Güvenli eve ulaş',
    hint: 'ZİFİR, Kaffee Schütz’ün içini göremiyor. Kasaya git, bir içecek söyle ya da çayını kendin doldur. Cihazın böyle çalışacak.',
    target: PLACES.cafe,
  },
  {
    on: 'cat',
    title: 'Duman’ı bul',
    hint: 'Robotlar kedilere bakmaz. Masaların yanındaki gri kedinin tasmasında bir anahtar parçası var.',
    target: CATS[0],
    skip: (s) => s.cats.length > 0,
  },
  {
    on: 'turn:K-01',
    title: 'Kuryeyi hackle',
    hint: 'Küçük teslimat robotu zararsız, onunla alıştırma yap. Yaklaş, ona bak ve E’ye bas.',
    target: (s, live) => live?.('K-01') ?? { x: 0, z: 108 },
    skip: (s) => s.turned.includes('K-01'),
  },
  {
    on: 'habit',
    title: 'Bir kıvılcım yarat',
    hint: 'ZİFİR her veriyi uydurabilir, bir insanın gerçekten yaptığı şey hariç. J’ye bas ve bugün gerçekten yaptığın bir şeyi işaretle.',
    target: null,
    skip: (s) => s.sparks > 0 || s.upgrades.length > 0,
  },
  {
    on: 'upgrade',
    title: 'Cihazını geliştir',
    hint: 'K’ye bas ve kıvılcımını yeni bir güce harca.',
    target: null,
    skip: (s) => s.upgrades.length > 0,
  },
  {
    on: 'zone:forecourt',
    title: 'Ön Meydan’ı kurtar',
    hint: (s) => `${zoneHint(s, ZONES[0])} Kırmızı ışığa girme. C ile sessizce yürü.`,
    target: relay('forecourt'),
    skip: (s) => isFreed(s, 'forecourt'),
  },
  {
    on: 'scooter',
    title: 'Scooter’ı al',
    hint: 'Ön Meydan kurtuldu, scooter istasyonu korumasız. Hackle.',
    target: PLACES.dock,
    skip: (s) => s.scooter,
  },
  {
    on: 'pickup',
    title: 'Simidin içinde bir mesaj',
    hint: 'Simitçide Nermin Teyze için bir şey var. Kâğıt hacklenemez.',
    target: PLACES.cart,
    skip: (s) => s.carrying,
  },
  {
    on: 'deliver',
    title: 'Nermin Teyze’ye ulaş',
    hint: 'Direniş radyosunu Ilgın Parkı’ndan yayınlıyor. Park devriye altında, sessizce gir.',
    target: PLACES.teyze,
  },
  {
    on: 'focus',
    title: 'İzini sil',
    hint: 'ZİFİR kıpırdamadan oturanlara bakmaz. Parktaki bankta izin silinene kadar nefes al.',
    target: PLACES.bench,
  },
  {
    on: 'allzones',
    title: (s) => `Sıradaki bölge: ${nextZone(s)?.name ?? 'sonuncusu'}`,
    hint: (s) => (nextZone(s) ? `${zoneHint(s, nextZone(s))} ${ZONES.length} bölgeden ${s.freed.length} tanesi özgür.` : ''),
    target: (s) => nextZone(s)?.relay ?? null,
    skip: allFreed,
  },
  {
    on: 'core',
    title: 'Çekirdeği kapat',
    hint: 'Dört verici de sustu. Brandium’un yolu açık.',
    target: PLACES.entrance,
    skip: (s) => s.coreDown,
  },
];
export function currentStep(s) {
  if (s.story < STORY.length) return STORY[s.story];
  const z = nextZone(s);
  if (z) return { title: `ZİFİR geri döndü: ${z.name}`, hint: zoneHint(s, z), target: z.relay };
  if (!s.coreDown)
    return {
      title: 'Çekirdeği yeniden kapat',
      hint: 'ZİFİR yeniden başladı. İşini AVM girişinde bitir.',
      target: PLACES.entrance,
    };
  return {
    title: 'Brandium bugünlük özgür',
    hint: 'ZİFİR yarın bir bölgeyi yeniden deneyecek. Altı kediyi bul ya da bir bankta gerçek bir odaklanma seansıyla kıvılcım kazan.',
    target: null,
  };
}
export const resolve = (v, ...a) => (typeof v === 'function' ? v(...a) : v);

/** Returns true when the event finished the current step. Also skips steps already satisfied. */
export function advance(s, event) {
  let moved = false;
  if (STORY[s.story]?.on === event) {
    s.story++;
    moved = true;
  }
  while (STORY[s.story]?.skip?.(s)) {
    s.story++;
    moved = true;
  }
  return moved;
}
export const COURIER = ROBOTS[0].id;
