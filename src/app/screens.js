/**
 * What is on screen, in `mode`:
 *   'title'  before the game starts
 *   'play'   walking or driving
 *   'panel'  a menu, talk or minigame; time goes on, robots wait unless you are hacking
 *   'pause'  everything stands still
 * `ui.kind` says which panel it is. Every panel opens and closes through here, so keys never stay stuck.
 */
export class Screens {
  /** busy: is a minigame running (then Esc must go through its own handler)? */
  constructor({ ui, input, save, busy }) {
    Object.assign(this, { ui, input, save, busy });
    this.mode = 'title';
    this.escape = null;
  }
  open = (render, onEscape = null) => {
    this.mode = 'panel';
    this.escape =
      onEscape ??
      (() => {
        if (!this.busy()) this.close();
      });
    this.input.clear();
    this.input.unlock();
    render();
  };
  close = () => {
    this.ui.close();
    this.mode = 'play';
    this.escape = null;
    this.input.clear();
    this.input.canvas.focus();
    this.input.lock();
    this.save();
  };
  pause(menu) {
    this.mode = 'pause';
    this.input.clear();
    this.input.unlock();
    this.ui.pause({ resume: this.close, ...menu });
  }
  /** Stop everything behind a message whose only way out is to load the page again. */
  halt(title, text) {
    this.mode = 'pause';
    this.escape = null;
    this.input.clear();
    this.input.unlock();
    this.ui.notice(title, text, 'Oyunu yeniden yükle', () => location.reload());
  }
}
