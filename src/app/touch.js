import { HANDHELD } from '../core/device.js';
import { $, el } from '../ui/dom.js';
import { station } from '../data/radio.js';

const REACH = 52, // pixels from the middle of the stick to its rim
  DEAD = 0.16, // share of REACH that does nothing
  LOOK = 2.3; // a finger has less room than a mouse
const LEAVE = ['game', 'log', 'deck', 'ops', 'map']; // panels whose way out can be out of sight
const on = (node, type, f) => node.addEventListener(type, f, { passive: false });

/**
 * Phones and tablets: a stick under the left thumb, looking around with the right one, and buttons for what the keys do.
 * It feeds Input (`stick`, `sprint`, `keys`, `mouseHeld`, `aimTo`) and presses keys through `input.press`, so the rest of
 * the game does not know about it. Touch mode starts with the first touch and ends when a mouse is used.
 *
 * Everything acts on touchstart and cancels it. Otherwise the browser would send a click after the finger lifts, and
 * that click would land on whatever panel has just opened; with a thumb on the stick it would send none at all.
 */
export class Touch {
  constructor({ input, screens, director, ui, audio, player, pause }) {
    Object.assign(this, { input, screens, director, ui, audio, player, pause });
    this.stick = null; // { id, x, y }: the finger that walks and where it came down
    this.looks = new Map(); // fingers that look around: id -> last place
    this.build();
    this.listen();
    this.set(HANDHELD);
  }
  set(yes) {
    if (this.input.touch === yes) return;
    this.input.touch = this.ui.touch = yes;
    document.documentElement.classList.toggle('touch', yes);
    if (yes) return this.input.unlock();
    this.input.sprint = false;
    this.input.clear();
  }

  // ---- Buttons -----------------------------------------------------------
  build() {
    const { input } = this,
      press = (code) => () => input.press(code),
      button = (text, act) => this.tap(el('button', { textContent: text }), act);
    this.knob = el('i');
    this.pad = el('div', { id: 'pad' }, this.knob);
    this.hack = button('Hackle', press('KeyR'));
    this.horn = button('Korna', press('KeyH'));
    this.radio = button('Radyo', press('KeyT'));
    this.view = button('Kamera', press('KeyV'));
    this.pages = button('CarPlay', press('KeyG'));
    this.run = button('Koş', () => (input.sprint = !input.sprint));
    let up; // a quick tap can begin and end between two frames, so letting go waits a little
    this.jump = button('Zıpla', () => {
      clearTimeout(up);
      input.keys.add('Space');
    });
    for (const type of ['touchend', 'touchcancel'])
      on(this.jump, type, () => (up = setTimeout(() => input.keys.delete('Space'), 70)));
    this.layer = el(
      'div',
      { id: 'touch' },
      this.pad,
      el(
        'div',
        { id: 'chips' },
        this.radio,
        this.view,
        this.pages,
        // While driving, the radio and the camera stand here instead
        ...(this.walking = [button('Günlük', press('KeyJ')), button('Cihaz', press('KeyK')), button('Operasyon', press('KeyO'))]),
        button('Menü', () => this.screens.mode === 'play' && this.pause()),
      ),
      el('div', { id: 'thumb' }, this.hack, this.horn, this.run, this.jump),
    );
    $('#hud').append(this.layer);
    // Does what Esc does on a keyboard; it lies above the panel
    this.leave = button('Çık', () => this.screens.escape?.());
    this.leave.id = 'leave';
    this.leave.hidden = true;
    document.body.append(this.leave);

    this.tap($('#prompt'), press('KeyE'));
    this.tap($('#mini'), press('KeyM'));
    const TOOLS = { q: 'KeyQ', lure: 'Digit1', freeze: 'Digit2', blackout: 'Digit3', sneak: 'KeyC' };
    for (const n of $('#deck').children) this.tap(n, press(TOOLS[n.dataset.k]));
    this.tap($('#hands'), (e) => {
      const k = e.target.closest('[data-hand]')?.dataset.hand;
      if (k && this.screens.mode === 'play') this.director.hands.use(k);
    });
  }
  tap(node, act) {
    on(node, 'touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      act(e);
    });
    return node;
  }

  // ---- Fingers -----------------------------------------------------------
  listen() {
    const { input, ui, audio } = this,
      { canvas } = input;
    addEventListener('touchstart', () => this.set(true), { capture: true, passive: true });
    // Phones stop the sound of a page in the background, and let it start again only when a finger lifts
    const sound = (act, state) => audio.ctx?.state !== state && audio.ctx?.[act]().catch(() => {});
    addEventListener('touchend', () => sound('resume', 'running'), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!input.touch || !document.hidden) return;
      if (this.screens.mode === 'play') this.pause();
      sound('suspend', 'suspended');
    });
    addEventListener('focusout', () => input.touch && scrollTo(0, 0)); // iOS leaves the page pushed up by its keyboard
    addEventListener('pointerdown', (e) => e.pointerType === 'mouse' && this.set(false), true);
    document.addEventListener('gesturestart', (e) => e.preventDefault()); // Safari would zoom the page

    on(canvas, 'touchstart', (e) => {
      e.preventDefault();
      if (this.screens.mode !== 'play') return;
      for (const t of e.changedTouches) {
        if (!this.stick && t.clientX < innerWidth * 0.45) {
          this.stick = { id: t.identifier, x: t.clientX, y: t.clientY };
          this.pad.style.cssText = `left:${t.clientX}px;top:${t.clientY}px;bottom:auto`;
          this.pad.classList.add('on');
        } else this.looks.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
    });
    on(canvas, 'touchmove', (e) => {
      e.preventDefault();
      const gap = this.gap();
      for (const t of e.changedTouches) {
        const p = this.looks.get(t.identifier);
        if (t.identifier === this.stick?.id) this.walk(t.clientX - this.stick.x, t.clientY - this.stick.y);
        else if (p) {
          if (this.looks.size === 1 && this.screens.mode === 'play')
            input.look((t.clientX - p.x) * LOOK, (t.clientY - p.y) * LOOK);
          Object.assign(p, { x: t.clientX, y: t.clientY });
        }
      }
      if (gap && this.screens.mode === 'play') input.zoom((gap - this.gap()) * 0.005);
    });
    const lift = (e) => {
      for (const t of e.changedTouches) {
        this.looks.delete(t.identifier);
        if (t.identifier !== this.stick?.id) continue;
        this.stick = null;
        this.pad.style.cssText = '';
        this.pad.classList.remove('on');
        this.walk(0, 0);
      }
    };
    on(canvas, 'touchend', lift);
    on(canvas, 'touchcancel', lift);

    // Minigames: a finger on the screen is the mouse with its button down
    const games = $('#overlay'),
      aim = (e) => {
        if (ui.kind !== 'game') return false;
        e.preventDefault();
        input.aim(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        return true;
      };
    on(games, 'touchstart', (e) => {
      if (!aim(e)) return;
      input.mouseHeld = true;
      input.lifted = false;
    });
    on(games, 'touchmove', aim);
    for (const type of ['touchend', 'touchcancel']) addEventListener(type, (e) => e.touches.length || input.release());
  }
  /** Distance between two fingers that look around, or 0. */
  gap() {
    const [a, b] = this.looks.values();
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  walk(dx, dy) {
    const d = Math.hypot(dx, dy),
      k = d && Math.min(1, d / REACH),
      far = k < DEAD ? 0 : k;
    this.input.stick = far ? { x: (dx / d) * far, z: (-dy / d) * far } : { x: 0, z: 0 };
    this.knob.style.transform = d ? `translate(${(dx / d) * k * REACH}px,${(dy / d) * k * REACH}px)` : '';
  }

  // ---- Every frame -------------------------------------------------------
  update() {
    if (!this.input.touch) return void (this.leave.hidden = true);
    const { director: d, player: p, input } = this,
      play = this.screens.mode === 'play';
    this.layer.hidden = !play;
    this.leave.hidden = !LEAVE.includes(this.ui.kind);
    this.label(this.leave, this.ui.kind === 'game' ? 'Çık' : 'Kapat');
    if (!play) return;
    const target = !p.aboard && (d.target_ || d.wheels);
    this.hack.hidden = !target;
    this.horn.hidden = this.radio.hidden = this.view.hidden = !p.driving;
    this.pages.hidden = !(p.driving && d.s.view === 2); // only where the screen can be read
    for (const b of this.walking) b.hidden = !!p.driving;
    this.label(this.radio, station(d.s.radio)?.name ?? 'Radyo');
    this.jump.hidden = p.riding;
    this.label(this.hack, d.target_ ? 'Hackle' : 'Durdur');
    this.label(this.run, p.aboard ? 'Hızlı' : 'Koş');
    this.label(this.jump, p.driving ? 'El freni' : 'Zıpla');
    this.run.classList.toggle('on', input.sprint);
  }
  label(b, text) {
    if (b.textContent !== text) b.textContent = text;
  }
}
/** Fill the screen, where the browser can (iPhones cannot). Returns null if not, else a function. */
export const fullScreen = () =>
  document.documentElement.requestFullscreen && document.fullscreenEnabled
    ? () =>
        (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
    : null;
