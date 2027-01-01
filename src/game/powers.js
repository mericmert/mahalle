import { dayKey, daysBefore } from './days.js';

/**
 * HABIT POWERS. Every real habit has a kind, and each kind feeds one power. The level is
 * how many of the last 7 days you did something of that kind, so a missed day only
 * softens a power. `effect` is the text for a level; the numbers are in the helpers below.
 */
export const KINDS = [
  { id: 'move', label: 'Hareket', power: 'Hızlı ayaklar', effect: (l) => `%${l * 7} daha hızlı koşarsın.` },
  { id: 'learn', label: 'Öğrenme', power: 'Sakin eller', effect: (l) => `Her hack için ${l * 2} saniye daha.` },
  {
    id: 'rest',
    label: 'Dinlenme',
    power: 'Sessiz adımlar',
    effect: (l) => `Robotlar seni %${Math.round((1 / (1 - l * 0.12) - 1) * 100)} daha geç fark eder.`,
  },
  {
    id: 'care',
    label: 'Bakım',
    power: 'Büyük pil',
    effect: (l) => `Oyalama, dondurma ve karartma %${l * 10} daha az enerji harcar.`,
  },
  {
    id: 'people',
    label: 'İnsanlar',
    power: 'İyi komşular',
    effect: (l) => `Robotların ${l * 8} metre daha uzaktan yardıma gelir.`,
  },
];
export const DAYS_FOR = [1, 3, 5]; // days out of the last 7 for levels 1, 2 and 3
const WINDOW = 7;

/** Only a first guess, in English and Turkish. The player can change it in the life log. */
const WORDS = {
  rest: 'sleep|nap|bed|meditat|breath|rest|relax|screen|uyu|uyku|dinlen|nefes|meditasyon',
  people: 'call|friend|famil|mum|mom|dad|parent|talk|chat|visit|help|thank|arkadaş|aile|anne|baba|telefon|ziyaret|yardım',
  learn:
    'read|book|study|learn|practi|write|journal|code|coding|course|language|lesson|homework|oku|kitap|çalış|öğren|yaz|ders|kod',
  move: 'walk|run|jog|gym|swim|stretch|exercis|workout|bike|cycl|yoga|dance|sport|train|push|climb|hike|steps|yürü|koş|spor|yüz|bisiklet|egzersiz|dans|antrenman',
};
const TESTS = Object.entries(WORDS).map(([id, w]) => [id, new RegExp(`(^|[^\\p{L}])(${w})`, 'iu')]);
export const guessKind = (text) => TESTS.find(([, re]) => re.test(text))?.[0] ?? 'care';

/** Real actions of the last week, as {day, id, kind}. */
export function addDeed(s, id, kind, today = dayKey()) {
  const from = daysBefore(today, WINDOW - 1);
  s.deeds = s.deeds.filter((d) => d.day >= from);
  if (!s.deeds.some((d) => d.id === id && d.day === today)) s.deeds.push({ day: today, id, kind });
}
export function dropDeed(s, id, today = dayKey()) {
  s.deeds = s.deeds.filter((d) => d.id !== id || d.day !== today);
}

/** Correcting a kind also corrects the days already logged under the wrong one. */
export function setKind(s, id, kind) {
  const h = s.habits.find((x) => x.id === id);
  if (!h || !KINDS.some((k) => k.id === kind)) return false;
  for (const d of s.deeds) if (d.id === id && d.kind === h.kind) d.kind = kind;
  h.kind = kind;
  h.picked = true;
  return true;
}

/** Streaks prove past days, so older saves start with the powers they already earned. */
export function deedsFromStreaks(habits, today = dayKey()) {
  const from = daysBefore(today, WINDOW - 1),
    out = [];
  for (const h of habits)
    for (let n = 0; h.last && n < Math.min(h.streak, WINDOW); n++) {
      const day = daysBefore(h.last, n);
      if (day >= from && day <= today) out.push({ day, id: h.id, kind: h.kind });
    }
  return out;
}

export function daysOf(s, kind, today = dayKey()) {
  const from = daysBefore(today, WINDOW - 1);
  return new Set(s.deeds.filter((d) => d.kind === kind && d.day >= from && d.day <= today).map((d) => d.day)).size;
}
export function powerLevel(s, kind, today) {
  const n = daysOf(s, kind, today);
  return DAYS_FOR.filter((d) => n >= d).length;
}

// What each power does. Keep in step with `effect` above.
export const runBoost = (s, today) => 1 + powerLevel(s, 'move', today) * 0.07;
export const hackBonus = (s, today) => powerLevel(s, 'learn', today) * 2;
export const noticeRate = (s, today) => 1 - powerLevel(s, 'rest', today) * 0.12;
export const costFactor = (s, today) => 1 - powerLevel(s, 'care', today) * 0.1;
export const helpReach = (s, today) => powerLevel(s, 'people', today) * 8;
