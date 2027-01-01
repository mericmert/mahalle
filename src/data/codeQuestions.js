/**
 * Fill-in-the-gap questions for working on the laptop. `___` is the gap.
 * The first option is the right one; the game shuffles them. Every answer is checked in tests/code.test.mjs,
 * which runs the snippet with the right option put in, wherever `check` gives the expected result.
 */
export const QUESTIONS = [
  {
    code: 'for (let i = 0; i ___ 5; i++) {\n  robotlar[i].dur();\n}',
    options: ['<', '=>', '&&', '='],
    why: 'i 5’ten küçükken döngü sürer: 0, 1, 2, 3, 4.',
  },
  {
    code: 'const sifre = "zifir";\nsifre.___',
    options: ['length', 'size()', 'count', 'len()'],
    why: 'Yazının uzunluğu length ile okunur.',
    check: 5,
  },
  {
    code: '[3, 1, 2].___((a, b) => a - b)',
    options: ['sort', 'order', 'map', 'filter'],
    why: 'sort, verdiğin karşılaştırmaya göre sıralar.',
    check: [1, 2, 3],
  },
  {
    code: '[4, 9, 12].___((x) => x > 5)',
    options: ['filter', 'map', 'push', 'join'],
    why: 'filter yalnızca koşulu sağlayanları tutar.',
    check: [9, 12],
  },
  {
    code: '[1, 2, 3].___((x) => x * 2)',
    options: ['map', 'filter', 'find', 'some'],
    why: 'map her elemanı değiştirip yeni bir dizi verir.',
    check: [2, 4, 6],
  },
  { code: '7 ___ 3', options: ['%', '/', '**', '|'], why: '% bölmeden kalanı verir: 7 = 2 × 3 + 1.', check: 1 },
  { code: 'let izin = 0;\nizin ___ 10;\nizin', options: ['+=', '==', '=>', '!='], why: '+= değişkenin üstüne ekler.', check: 10 },
  {
    code: 'const robot = { ad: "B-31" };\nrobot___ad',
    options: ['.', '->', '::', '#'],
    why: 'Nesnenin alanına nokta ile ulaşılır.',
    check: 'B-31',
  },
  {
    code: '[10, 20, 30][___]',
    options: ['0', '1', '-1', '"ilk"'],
    why: 'Diziler 0’dan sayılır: ilk eleman 0 numaradır. Aradığımız 10.',
    check: 10,
    ask: 'Sonuç 10 olmalı',
  },
  {
    code: '"5" ___ 5',
    options: ['===', '==', '>=', '<='],
    why: '=== türü de karşılaştırır: yazı olan "5", sayı olan 5 değildir.',
    check: false,
    ask: 'Sonuç false olmalı',
  },
  {
    code: 'const { ad } = { ad: "ZİFİR", guc: 99 };\n___',
    options: ['ad', 'guc', 'ZİFİR', '{ ad }.guc'],
    why: 'Süslü parantezle yalnızca ad alanını aldık.',
    check: 'ZİFİR',
    ask: 'Sonuç "ZİFİR" olmalı',
  },
  {
    code: 'robotYakin ___ kalkanVar\n// ikisi de doğruysa çalış',
    options: ['&&', '||', '!', '??'],
    why: '&& için iki tarafın da doğru olması gerekir.',
  },
  {
    code: 'null ___ "yedek"',
    options: ['??', '&&', '+', '==='],
    why: '?? sol taraf boşsa sağdakini verir.',
    check: 'yedek',
    ask: 'Sonuç "yedek" olmalı',
  },
  {
    code: 'const ikiKat = (x) ___ x * 2;\nikiKat(4)',
    options: ['=>', '->', '==', ':'],
    why: 'Ok fonksiyonu => ile yazılır.',
    check: 8,
  },
  { code: '`Merhaba ___ad}`', options: ['${', '{{', '%{', '#{'], why: 'Ters tırnak içinde değişken ${…} ile yazılır.' },
  {
    code: 'try {\n  hackle();\n} ___ (hata) {\n  kac();\n}',
    options: ['catch', 'except', 'else', 'error'],
    why: 'JavaScript’te hata catch ile yakalanır.',
  },
  {
    code: 'async function indir() {\n  const veri = ___ fetch(adres);\n}',
    options: ['await', 'wait', 'yield', 'then'],
    why: 'await, sonuç gelene kadar bekler.',
  },
  {
    code: 'new Set([1, 1, 2, 3, 3]).___',
    options: ['size', 'length', 'count', 'total'],
    why: 'Set tekrarları atar: 1, 2, 3. Sayısı size ile okunur.',
    check: 3,
  },
  {
    code: '[1, 2, 3, 4].reduce((t, x) => t + x, ___)',
    options: ['0', '1', '[]', '"0"'],
    why: 'Toplama 0’dan başlar: 0 + 1 + 2 + 3 + 4 = 10.',
    check: 10,
    ask: 'Sonuç 10 olmalı',
  },
  {
    code: '"a,b,c".___(",")',
    options: ['split', 'join', 'slice', 'cut'],
    why: 'split yazıyı parçalara böler.',
    check: ['a', 'b', 'c'],
  },
  {
    code: '["R1", "R4"].___("R4")',
    options: ['includes', 'contains', 'has', 'exists'],
    why: 'Dizide bir şeyin olup olmadığına includes bakar.',
    check: true,
  },
  {
    code: 'Math.___(4.7)',
    options: ['floor', 'ceil', 'round', 'max'],
    why: 'floor aşağı yuvarlar: 4.',
    check: 4,
    ask: 'Sonuç 4 olmalı',
  },
  {
    code: 'let i = 3;\n___ (i > 0) i--;\ni',
    options: ['while', 'if', 'until', 'loop'],
    why: 'while koşul doğru kaldıkça tekrarlar. if olsaydı bir kez çalışırdı.',
    check: 0,
    ask: 'Sonuç 0 olmalı',
  },
  {
    code: 'JSON.___(\'{"hp":5}\').hp',
    options: ['parse', 'stringify', 'read', 'decode'],
    why: 'parse yazıyı nesneye çevirir, stringify tersini yapar.',
    check: 5,
  },
  {
    code: 'git ___ -m "Robot hatası düzeltildi"',
    options: ['commit', 'save', 'push', 'store'],
    why: 'Değişikliği geçmişe commit yazar.',
  },
  {
    code: "SELECT ad FROM robotlar ___ bolge = 'otopark';",
    options: ['WHERE', 'WHEN', 'IF', 'FILTER'],
    why: 'SQL’de satırları WHERE süzer.',
  },
];
