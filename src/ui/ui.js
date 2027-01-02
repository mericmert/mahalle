import { $, el } from './dom.js';
import { menus } from './menus.js';
import { playPanels } from './playPanels.js';
import { touchWords } from './touchWords.js';
import { toolCost } from '../game/hack.js';
import { levelInfo } from '../game/state.js';

const STATUS = {
  Safehouse: 'Güvenli ev',
  Chased: 'Kovalanıyorsun',
  Ignored: 'Sana bakmıyorlar',
  Suspicious: 'Şüphelendiler',
  Hidden: 'Gizlisin',
};
export class UI {
  constructor() {
    this.o = $('#overlay');
    this.kind = null;
    this.cache = {};
    this.touch = false; // set by Touch: no text may name a key
  }
  /** A text that may name a key, as it should read on this device. Every panel with such a text asks here. */
  word(text) {
    return this.touch ? touchWords(text) : text;
  }
  set(sel, text) {
    text = this.word(text);
    if (this.cache[sel] !== text) {
      this.cache[sel] = text;
      $(sel).textContent = text;
    }
  }
  show(kind, node, cls = '') {
    this.kind = kind;
    this.pick = null;
    this.o.className = `on ${cls}`;
    this.o.replaceChildren(node);
    $('[autofocus],button', node)?.focus({ preventScroll: true });
  }
  close() {
    this.kind = null;
    this.o.className = '';
    this.o.replaceChildren();
  }

  hud(s, quest, dist, street) {
    const l = levelInfo(s.xp);
    this.set('#lvl', `Seviye ${l.level}`);
    this.set('#sparks', `${s.sparks} kıvılcım`);
    this.set('#data', `${s.data} veri`);
    this.set(
      '#clock',
      `${s.day}. gün, ${String(Math.floor(s.hour)).padStart(2, '0')}:${String(Math.floor((s.hour % 1) * 6) * 10).padStart(2, '0')}`,
    );
    $('.xp s').style.width = `${l.frac * 100}%`;
    $('.energy s').style.width = `${s.energy}%`;
    $('.mood s').style.width = `${s.mood}%`;
    $('.trace s').style.width = `${s.trace}%`;
    this.set('#shields', s.shields ? `${s.shields} kalkan` : '');
    this.set('#quest h2', quest.title);
    this.set('#quest p', quest.hint);
    this.set('#dist', dist === null ? '' : `${Math.round(dist)} m uzakta`);
    this.set('#street', street);
  }
  tactics(s, d, lock) {
    const st = d.status,
      n = $('#status');
    this.set('#status', STATUS[st]);
    n.dataset.s = st;
    $('#danger').style.opacity = st === 'Chased' ? 0.75 : st === 'Suspicious' ? d.robots.meter * 0.4 : 0;
    $('#deck').hidden = !(
      d.p.sneak ||
      s.trace > 25 ||
      st === 'Chased' ||
      st === 'Suspicious' ||
      (!d.safe && !d.p.aboard && d.robots.nearest(d.p.pos.x, d.p.pos.z) < 32)
    );
    for (const k of ['freeze', 'blackout']) $(`#deck [data-k=${k}]`).hidden = !s.upgrades.includes(k);
    const on = {
      q: !d.scanCool,
      lure: s.energy >= toolCost(s, 'lure'),
      freeze: s.upgrades.includes('freeze') && s.energy >= toolCost(s, 'freeze'),
      blackout: s.upgrades.includes('blackout') && s.energy >= toolCost(s, 'blackout'),
      sneak: !d.p.aboard,
    };
    for (const c of $('#deck').children) {
      c.className = c.dataset.k === 'sneak' && d.p.sneak ? 'on' : on[c.dataset.k] ? '' : 'off';
    }
    const l = $('#lock');
    l.hidden = !lock;
    if (lock) {
      l.style.transform = `translate(${lock.x}px,${lock.y}px)`;
      $('b', l).textContent = lock.name;
      $('span', l).textContent = this.word(lock.text);
    }
  }
  /** The bag of an operation or the clock of a trial. op, trial: see `hud` in ops.js and trials.js. */
  run(op, trial) {
    const n = $('#run'),
      time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
      q = op ?? trial;
    n.hidden = !q;
    if (!q) return;
    this.set('#run b', op ? `Çanta ${op.bag} veri` : trial.score);
    this.set('#run span', op ? (op.next ? `sıradaki +${op.next}, ${op.alarm} robot nöbette` : 'hepsi alındı, çık') : trial.note);
    this.set('#run i', q.left === null ? '' : time(q.left));
    n.classList.toggle('late', q.left !== null && q.left < 30);
  }
  flash() {
    const f = $('#flash');
    f.classList.add('on');
    setTimeout(() => f.classList.remove('on'), 500);
  }
  speed(v, fuel, tank) {
    const e = $('#speed'),
      f = $('#fuel');
    e.hidden = f.hidden = v === null;
    if (v === null) return;
    this.set('#speed b', String(Math.round(Math.abs(v) * 3.6)));
    this.set('#fuel span', `${Math.ceil(fuel)} L`);
    $('#fuel s').style.width = `${(fuel / tank) * 100}%`;
    f.classList.toggle('low', fuel < 5);
  }
  /** The line over the petrol gauge; null on foot. inside: the screen in the car can be read. */
  radio(text, inside) {
    const n = $('#radio');
    n.hidden = text === null;
    $('#radio b').hidden = !inside;
    if (text !== null) this.set('#radio span', text);
  }
  /** What you are holding and how much is left. */
  hands(h, hide) {
    const sig = hide ? '' : ['R', 'L'].map((k) => (h[k] ? `${h[k].name}${h[k].left}` : '')).join('|');
    if (sig === this.handSig) return;
    this.handSig = sig;
    $('#hands').replaceChildren(
      ...(hide
        ? []
        : [
            ['R', 'X', 'İç'],
            ['L', 'X', 'Ye'],
          ]
      )
        .filter(([k]) => h[k])
        .map(([k, key, verb]) => {
          const t = h[k],
            dots = el('i');
          dots.append(...Array.from({ length: t.of }, (_, i) => el('b', { className: i < t.left ? 'on' : '' })));
          dots.setAttribute('aria-label', `${t.left} kaldı`);
          const item = el('span', {}, el('kbd', { textContent: key }), `${verb}: ${t.name}`, dots);
          item.dataset.hand = k;
          return item;
        }),
    );
  }
  prompt(key, text) {
    const p = $('#prompt');
    p.hidden = !text;
    if (text) {
      this.set('#prompt kbd', key);
      this.set('#prompt span', text);
    }
  }
  say(who, line, secs = 4.5) {
    const p = $('#speech');
    $('b', p).textContent = who;
    $('span', p).textContent = line;
    p.hidden = false;
    clearTimeout(this.st);
    this.st = setTimeout(() => (p.hidden = true), secs * 1000);
  }
  toast(text, big = false) {
    const t = el('div', { className: `toast${big ? ' big' : ''}`, textContent: this.word(text) });
    $('#toasts').append(t);
    setTimeout(() => t.remove(), 3600);
    while ($('#toasts').children.length > 5) $('#toasts').firstChild.remove();
  }
  reward(r) {
    const b = [
      r.xp && `+${r.xp} XP`,
      r.energy > 0 && `+${Math.round(r.energy)} enerji`,
      r.mood > 0 && `+${Math.round(r.mood)} moral`,
    ].filter(Boolean);
    if (b.length) this.toast(b.join('  '));
    if (r.sparks) this.toast(`+${r.sparks} kıvılcım`, true);
    if (r.levelUp) this.toast(`Seviye ${r.levelUp}`, true);
  }
}
Object.assign(UI.prototype, menus, playPanels);
