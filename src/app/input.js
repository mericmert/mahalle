import { clamp } from '../core/mathx.js';

const MOVE = /^(Key[WASD]|Shift.*)$/;
const SCROLLS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];

/**
 * Keyboard and mouse. Holds which keys are down; everything else is passed on to the screens and the director.
 * A key can only get stuck when the browser never reports its release, so `clear()` runs whenever that may happen:
 * the window loses focus, the tab is hidden, Cmd or Ctrl is held, a panel opens or closes.
 */
export class Input {
  /** cam: { yaw, pitch, idle, zoom }, the direction the player looks. */
  constructor(canvas, cam) {
    Object.assign(this, { canvas, cam });
    this.keys = new Set();
    this.mouseHeld = false;
    this.drag = false; // looking around without pointer lock
    this.aimTo = null; // where the mouse points on the hacking screen
    this.ownLock = 0; // when we last changed the pointer lock ourselves
    // Set by Touch:
    this.touch = false; // played with fingers
    this.stick = { x: 0, z: 0 }; // right and forward, each -1..1
    this.sprint = false;
    this.lifted = false; // the finger has left the minigame, which has not seen the press yet
  }
  down(code) {
    return this.keys.has(code) ? 1 : 0;
  }
  /** -1, 0 or 1. Of two opposite keys the last one pressed counts. */
  axis(plus, minus) {
    const a = this.down(plus),
      b = this.down(minus);
    if (!a || !b) return a - b;
    const order = [...this.keys];
    return order.indexOf(plus) > order.indexOf(minus) ? 1 : -1;
  }
  /** Where the player wants to go: right and forward, each -1..1. On wheels a thumb that is a little off still goes straight. */
  move(aboard) {
    const { x, z } = this.stick;
    if (!x && !z) return { x: this.axis('KeyD', 'KeyA'), z: this.axis('KeyW', 'KeyS') };
    if (!aboard) return { x, z };
    return {
      x: Math.sign(x) * clamp((Math.abs(x) - 0.1) / 0.75, 0, 1),
      z: z < -0.35 ? -1 : clamp((z - 0.15) / 0.5, 0, 1),
    };
  }
  /** Ask once per step: is the mouse button or a finger down? A tap shorter than a step still counts once. */
  pressing() {
    const held = this.mouseHeld;
    if (this.lifted) this.mouseHeld = this.lifted = false;
    return held;
  }
  release() {
    this.lifted = true;
  }
  /** What a key does while you walk or drive, for the buttons on a touch screen. */
  press(code) {
    if (this.screens?.mode !== 'play') return;
    if (this.open[code]) this.open[code]();
    else this.director.key(code);
  }
  clear() {
    this.keys.clear();
    this.mouseHeld = this.drag = this.lifted = false;
    this.aimTo = null;
    this.stick = { x: 0, z: 0 };
  }
  lock() {
    if (this.touch) return;
    this.ownLock = performance.now();
    try {
      this.canvas.requestPointerLock?.()?.catch?.(() => {});
    } catch {
      /* dragging still works */
    }
  }
  unlock() {
    this.ownLock = performance.now();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  look(dx, dy) {
    const c = this.cam;
    c.yaw -= dx * 0.0025;
    c.pitch = clamp(c.pitch + dy * 0.0021, -0.35, 1.15);
    c.idle = 0;
  }
  zoom(by) {
    this.cam.zoom = clamp(this.cam.zoom + by, 0.6, 1.9);
  }
  /** Where a minigame is pointed at, from a place on the page. */
  aim(x, y) {
    const c = document.querySelector('.game canvas');
    if (!c) return;
    const q = c.getBoundingClientRect(),
      u = (x - q.left) / q.width, // 0..1 from the top left
      v = (y - q.top) / q.height;
    this.aimTo = { f: clamp(u * 1.2 - 0.1, 0, 1), a: clamp(1.1 - v * 1.2, 0.05, 1), u, v };
  }
  /** Arrow keys turn the view. */
  lookWithKeys(dt) {
    const x = this.down('ArrowRight') - this.down('ArrowLeft'),
      y = this.down('ArrowDown') - this.down('ArrowUp');
    if (x) this.look(x * dt * 780, 0);
    if (y) this.look(0, y * dt * 420);
  }
  /** Start listening. open: { KeyJ, KeyM, KeyK, KeyO } open their panel; pause and save as named. */
  listen({ screens, director, ui, open, pause, save }) {
    Object.assign(this, { screens, director, open });
    const { keys, canvas } = this,
      toggles = { log: 'KeyJ', map: 'KeyM', deck: 'KeyK', ops: 'KeyO' };

    /** Keys while a panel is open. Returns true if the key has been dealt with. */
    const panelKey = (e) => {
      if (toggles[ui.kind] === e.code) return screens.close(), true;
      if (ui.pick) {
        // numbered answers; in a talk Enter goes to the text box
        const number = /^(Digit|Numpad)[1-9]$/.test(e.code),
          box = ui.kind === 'talk' && e.code === 'Enter' && !(e.target instanceof HTMLButtonElement);
        if (number || box) {
          e.preventDefault();
          if (!e.repeat) ui.pick(e.code);
          return true;
        }
      }
      if (['choose', 'timer', 'code'].includes(ui.kind) && !e.repeat && (e.code === 'KeyX' || e.code === 'KeyV'))
        director.key(e.code); // a drink on the bench or at the desk
      return ui.kind !== 'game';
    };

    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey) return keys.clear(); // macOS never reports letting go of a key while Cmd is down
      const { mode } = screens;
      if (e.code === 'Escape') {
        if (mode === 'play') pause();
        else if (mode === 'pause' && ui.kind === 'pause') screens.close();
        else if (mode === 'panel') screens.escape?.();
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      if (mode === 'panel' && panelKey(e)) return;
      if (mode !== 'play' && mode !== 'panel') return;
      if (SCROLLS.includes(e.code)) e.preventDefault();
      if (e.repeat) {
        if (mode === 'play' && MOVE.test(e.code)) keys.add(e.code); // still held after a panel closed
        return;
      }
      keys.delete(e.code);
      keys.add(e.code); // to the end: the last one pressed counts
      if (mode !== 'play') return;
      this.press(e.code);
    });
    addEventListener('keyup', (e) => {
      if (e.key === 'Meta') keys.clear();
      else keys.delete(e.code);
    });
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      save();
      this.clear();
    });
    addEventListener('pagehide', save);

    canvas.addEventListener('mousedown', (e) => {
      if (screens.mode !== 'play') return;
      if (document.pointerLockElement && e.button === 0) return director.interact(true);
      this.drag = true;
      if (!document.pointerLockElement) this.lock();
    });
    addEventListener('mousedown', () => {
      if (ui.kind === 'game') this.mouseHeld = true;
    });
    addEventListener('mouseup', () => {
      this.mouseHeld = this.drag = false;
    });
    addEventListener('mousemove', (e) => {
      if (screens.mode === 'play' && (document.pointerLockElement || this.drag))
        return this.look(clamp(e.movementX, -160, 160), clamp(e.movementY, -160, 160));
      if (ui.kind === 'game') this.aim(e.clientX, e.clientY);
    });
    addEventListener(
      'wheel',
      (e) => {
        if (screens.mode === 'play') this.zoom(e.deltaY * 0.001);
      },
      { passive: true },
    );
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) {
        if (screens.mode !== 'play') this.unlock(); // granted late, after a panel opened
      } else if (screens.mode === 'play' && performance.now() - this.ownLock > 400) pause(); // the player pressed Esc
    });
  }
}
