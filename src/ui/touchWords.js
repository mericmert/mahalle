/**
 * Texts that name a key or the mouse, and what they say on a touch screen. Texts are written for the keyboard everywhere
 * else; UI passes them through here while `ui.touch` is on. Longer entries come first, because they are replaced in order.
 * tests/touch.test.mjs fails when a text names a key that nothing here covers.
 */
const WORDS = [
  // Whole texts
  [
    'W S gaz ve fren, A D direksiyon, Boşluk el freni. T radyo, V kamera, G CarPlay. İnmek için durup E’ye bas.',
    'Çubuk ileri gaz, geri fren, yanlara direksiyon. Radyo, kamera ve CarPlay yukarıda. İnmek için dur, düğmesi çıkar.',
  ],
  ['Fareyi oynat: sağ sol', 'Parmağını kaydır: sağ sol'],
  [' W A S D de olur.', ''],
  ['tıkla ya da Boşluk’a bas. Erken ya da geç basarsan', 'ekrana dokun. Erken ya da geç dokunursan'],
  ['sonra aynı sırayla bas: W A S D, ok tuşları ya da tıkla.', 'sonra aynı sırayla oklara dokun.'],
  ['W A S D, ok tuşları ya da gideceğin yöne tıkla.', 'Gideceğin yöne dokun.'],
  ['Dem koymak için E, Boşluk ya da fareyi basılı tut.', 'Dem koymak için parmağını ekranda tut.'],
  ['Boşluk tuşunu ya da fareyi basılı tut.', 'parmağını ekranda tut.'],
  ['Durmak için Esc.', 'Durmak için Çık.'],
  ['silmek için yeniden tıkla', 'silmek için yeniden dokun'],
  ['Tuşlar menüde (Esc).', 'Nasıl oynandığı Menü’de.'],
  // Phrases used in several texts
  ['Kalkmak için W A S D', 'Kalkmak için çubuğu it'],
  ['Boşluk’a kısaca bas', 'El freni’ne kısaca dokun'],
  ['E’ye bas', 'çıkan düğmeye dokun'],
  ['J’ye bas', 'Günlük’e dokun'],
  ['K’ye bas', 'Cihaz’a dokun'],
  ['X’e bas', 'ekrandaki adına dokun'],
  ['2’ye bas', 'Dondur’a dokun'],
  ['3’e bas', 'Karart’a dokun'],
  ['C ile sessizce yürü', 'Sessiz’e dokunup yürü'],
  ['J ile işaretle', 'Günlük’te işaretle'],
  [': X.', '.'],
];
const IN_BRACKETS = / \((?:Esc|Enter|[A-Z])\)/g, // "Ayrıl (Esc)"
  LABEL = /(^| {3})[A-Z0-9] {2}\S+(?: \S+)*/g; // "E  Hackle   2  Dondur" over a robot: both have a button

export function touchWords(text) {
  for (const [key, touch] of WORDS) text = text.replaceAll(key, touch);
  return text.replace(IN_BRACKETS, '').replace(LABEL, '').trim();
}
