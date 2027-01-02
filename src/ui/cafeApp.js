import { el } from './dom.js';

/**
 * The café's app on the player's phone, opened at the till (Chat.app in game/chat.js): a home page and a sheet with the
 * one-time code. Laid out after two screenshots from the owner; the drawings are our own, and what it shows is the game's.
 * The square pattern is not a QR code: it has the corners of one and holds no data, so no reader finds anything in it.
 */
const svg = (size, inside) => {
  const n = el('span', { className: 'pic' });
  n.innerHTML = `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${inside}</svg>`;
  return n;
};
const line = (d) =>
  svg(24, `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`);
const ICON = {
  me: 'M12 4a3.6 3.6 0 1 0 0 7.2A3.6 3.6 0 0 0 12 4M5 20c.4-4 3-6 7-6s6.600 2 7 6',
  home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C8 9 7 4 9.500 4S12 9 12 9s0-5 2.500-5S16 9 12 9',
  cup: 'M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.500a2.500 2.500 0 0 1 0 5H16M8.500 3v3M12.500 3v3',
  pin: 'M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11M12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  code: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500H14zM17.500 17.500H20V20h-2.500z',
  coupon: 'M3 7h18v3.500a1.500 1.500 0 0 0 0 3V17H3v-3.500a1.500 1.500 0 0 0 0-3zM15 7v2M15 11v2M15 15v2',
  list: 'M5 7h14M5 12h9M5 17h12',
};
const glass = (fill, top = '') =>
  `<path d="M13 9h22l-3 31H16z" fill="${fill}"/>${top}<path d="M13 9h22l-3 31H16z" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.500"/><rect x="19" y="21" width="10" height="11" rx="1" fill="#33241d"/>`;
const DRINKS = [
  [
    'Sıcak kahve',
    '#e3ece9',
    '<circle cx="23" cy="25" r="17" fill="#fff"/><path d="M36 21h7v7h-7" fill="none" stroke="#fff" stroke-width="3"/><circle cx="23" cy="25" r="12" fill="#c98742"/><path d="M23 33c-6-4-8-7-6-10 2-2 5-1 6 1 1-2 4-3 6-1 2 3 0 6-6 10" fill="#fff3dd"/>',
  ],
  ['Soğuk kahve', '#f5e9eb', glass('#8a5a33', '<path d="M14 26h20l-2 14H16z" fill="#f2e6d6"/>')],
  [
    'Frappè',
    '#eeebe1',
    glass('#b98a5c', '<path d="M12 10c2-7 20-9 24 0z" fill="#fffaf0"/><path d="M17 7l5 3M24 4l5 5" stroke="#a5571f" stroke-width="1.500"/>'),
  ],
  ['Freshener', '#e3ece9', glass('#c8202c')],
];

/** Finder squares in three corners and noise between them, always the same for the same code. */
function pattern(code) {
  const N = 21,
    corner = (x, y) => {
      for (const [a, b] of [
        [0, 0],
        [N - 7, 0],
        [0, N - 7],
      ]) {
        const u = x - a,
          v = y - b;
        if (u < -1 || v < -1 || u > 7 || v > 7) continue;
        const r = Math.max(Math.abs(u - 3), Math.abs(v - 3));
        return r === 3 || r < 2;
      }
      return null;
    };
  let d = '',
    k = Number(code) + 1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      k = (k * 16807) % 2147483647;
      if (corner(x, y) ?? k % 100 < 46) d += `M${x} ${y}h1.020v1.020h-1.020z`;
    }
  return svg(N, `<path d="${d}"/>`);
}

/** o: name, code, stamps, orders, key (show keys), onSay(), onClose(). Returns the phone and what the keys do. */
export function cafeApp({ name, code, stamps, orders, key, onSay, onClose }) {
  const say = el('button', { className: 'main', onclick: onSay }, ...(key ? [el('kbd', { textContent: '1' })] : []), 'Kodu söyle'),
    until = el('small'),
    sheet = el(
      'div',
      { className: 'sheet', hidden: true },
      el(
        'div',
        { className: 'paper' },
        el('h2', { textContent: 'Tek Kullanımlık Üyelik Kodunuz' }),
        el('p', { textContent: 'Kendinizi bu kod ile tanıtın.' }),
        pattern(code),
        el('b', { textContent: [...code].join(' ') }),
        until,
      ),
      say,
      el('button', { className: 'plain', textContent: 'Kapat', onclick: onClose }),
    ),
    open = () => {
      sheet.hidden = false;
      say.focus({ preventScroll: true });
    },
    scan = el('button', { className: 'scan', onclick: open }, line(ICON.code), el('span', { textContent: 'Kod al' })),
    tile = (big, small) => el('div', {}, el('b', { textContent: big }), el('span', { textContent: small })),
    tab = (icon, text, on) => el('span', { className: on ? 'on' : '' }, line(ICON[icon]), text),
    box = (icon, text) => el('div', {}, line(ICON[icon]), text);
  scan.setAttribute('aria-label', 'Üyelik kodunu göster');
  const root = el(
    'section',
    { className: 'cafeapp', lang: 'tr' },
    el(
      'header',
      {},
      el('div', { className: 'brand' }, 'KAFFEE SCHÜTZ', el('i', {}, line(ICON.me))),
      el('h1', { textContent: `Merhaba, ${name.toLocaleUpperCase('tr')}` }),
      el('div', { className: 'tiles' }, tile(String(orders), 'Sipariş'), tile(stamps > 8 ? '1' : '0', 'Hediye'), tile(`${stamps}/9`, 'Kahve kartı')),
    ),
    el('h3', { textContent: 'Menüye göz at' }),
    el(
      'div',
      { className: 'drinks' },
      ...DRINKS.map(([text, tint, art]) => {
        const pic = svg(48, art);
        pic.style.background = tint;
        return el('div', {}, pic, text);
      }),
    ),
    el('div', { className: 'pair' }, box('coupon', 'Kupon kodu gir'), box('list', 'İşlemlerim')),
    el('div', { className: 'near' }, line(ICON.pin), el('div', {}, el('small', { textContent: 'En yakın şube' }), el('b', { textContent: 'Brandium' }))),
    el('div', { className: 'news' }, el('small', { textContent: 'SCHÜTZ ONLINE' }), el('b', { textContent: 'Kahven evine gelsin' })),
    el('nav', {}, tab('home', 'Ana sayfa', true), tab('gift', 'Hediyeler'), scan, tab('cup', 'Karte'), tab('pin', 'Şubeler')),
    sheet,
  );
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Schütz uygulaması');
  let left = 1800;
  const tick = (dt) => {
    left = Math.max(0, left - dt);
    const s = Math.ceil(left),
      t = `Yeni kod ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} içinde`;
    if (until.textContent !== t) until.textContent = t;
  };
  tick(0);
  return { root, tick, focus: () => scan.focus({ preventScroll: true }), press: () => (sheet.hidden ? open() : onSay()) };
}
