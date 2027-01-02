import { NAME, VOICES, nameId, plain, recordings, voiceKey } from '../data/dialogue.js';

/** Plays recorded Turkish lines one after another. A line without a recording stays silent. */
export class Voice {
  constructor(audio) {
    this.audio = audio;
    this.index = null;
    this.names = {}; // recordings that say the player’s own name
    this.bufs = new Map();
    this.turn = 0;
    this.live = null;
    this.until = 0;
  }
  async load() {
    try {
      this.dir = new URL('../../assets/voice/', import.meta.url).href;
      this.index = await (await fetch(`${this.dir}index.json`)).json();
    } catch {
      this.index = {};
    }
  }
  /** The recording of a line: with the player's name if there is one, otherwise the same line without a name. */
  file(who, text) {
    const key = voiceKey(who, text);
    return this.names[key] ?? this.index?.[key] ?? this.index?.[voiceKey(who, plain.get(text) ?? text)];
  }
  /**
   * Has the lines with the player's name recorded and uses each as soon as it is there. Only where the game runs beside the
   * speech model (see README, "Voice model"); elsewhere people simply leave the name out.
   */
  async learn(name) {
    const me = (this.learning = {});
    this.names = {};
    if (!name || name === NAME || location.hostname !== 'localhost') return; // the name never leaves this computer
    const all = recordings(name),
      dir = `names/${nameId(name)}/`;
    for (let asked = 0, idle = 0, had = -1; me === this.learning && idle < 40; ) {
      let index = {};
      try {
        const r = await fetch(`${this.dir}${dir}index.json`, { cache: 'no-store' });
        if (r.ok) index = await r.json();
      } catch {
        /* not recorded yet */
      }
      if (me !== this.learning) return;
      this.names = Object.fromEntries(Object.entries(index).map(([k, f]) => [k, dir + f]));
      const n = all.filter(([who, t]) => this.names[voiceKey(who, t)]).length;
      if (n === all.length) return;
      idle = n > had ? 0 : idle + 1;
      had = Math.max(had, n);
      if (asked < 2 && idle % 20 === 0) {
        asked++;
        try {
          const r = await fetch('/record-name', { method: 'POST', headers: { 'X-Mahalle': '1' }, body: name });
          if (r.status === 409) {
            asked--; // another name is being recorded: ask again until it is done
            idle = -1;
          } else if (!r.ok) return;
        } catch {
          return;
        }
      }
      await new Promise((done) => setTimeout(done, 6000));
    }
  }
  buffer(file) {
    if (!this.bufs.has(file))
      this.bufs.set(
        file,
        fetch(this.dir + file)
          .then((r) => r.arrayBuffer())
          .then((b) => this.audio.ctx.decodeAudioData(b))
          .catch(() => null),
      );
    return this.bufs.get(file);
  }
  /** Cut off whoever is speaking. */
  stop() {
    this.turn++;
    this.saying = false;
    this.side = null;
    try {
      this.live?.stop();
    } catch {
      /* already over */
    }
    this.live = null;
    this.audio.duck(false);
  }
  /** lines: [[voice id, text], ...]. Resolves when they are over; `on(i)` runs as each begins. */
  async say(lines, on = () => {}) {
    this.stop();
    const me = this.turn;
    if (this.instant) {
      lines.forEach((_, i) => on(i));
      return true;
    } // for the test bots
    this.saying = true;
    this.audio.duck(true);
    for (let i = 0; i < lines.length; i++) {
      if (me !== this.turn) return false;
      const [who, text] = lines[i],
        v = VOICES[who],
        file = this.file(who, text);
      on(i);
      const buf = file && this.audio.ctx ? await this.buffer(file) : null;
      if (me !== this.turn) return false;
      await (buf ? this.clip(buf, v) : this.pause(text));
    }
    if (me === this.turn) {
      this.saying = false;
      this.audio.duck(false);
    }
    return me === this.turn;
  }
  /** A line someone else says nearby: only when nobody is speaking to you. Returns whether it is said. */
  aside(who, text, gain = 1) {
    const file = this.file(who, text);
    if (this.saying || this.instant || this.side || !file || !this.audio.ctx || this.audio.muted) return false;
    const me = this.turn,
      mark = (this.side = {});
    this.buffer(file)
      .then((buf) => buf && me === this.turn && this.clip(buf, VOICES[who], gain))
      .finally(() => {
        if (this.side === mark) this.side = null;
      });
    return true;
  }
  clip(buf, v, gain = 1) {
    const c = this.audio.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = buf;
    s.playbackRate.value = v.k;
    g.gain.value = 1.5;
    let end = s;
    if (v.fx) {
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = v.fx === 'radio' ? 1500 : 1100;
      f.Q.value = v.fx === 'radio' ? 0.9 : 0.5;
      s.connect(f);
      end = f;
      g.gain.value = 2.4;
    }
    if (v.fx === 'robot') {
      const r = c.createGain(),
        o = c.createOscillator(),
        d = c.createGain();
      r.gain.value = 0.6;
      d.gain.value = 0.4;
      o.frequency.value = 62;
      o.connect(d).connect(r.gain);
      o.start();
      s.addEventListener('ended', () => o.stop());
      end.connect(r);
      end = r;
    }
    g.gain.value *= gain;
    end.connect(g).connect(this.audio.speech.input);
    this.live = s;
    s.start();
    return new Promise((done) => {
      const t = setTimeout(done, (buf.duration / v.k) * 1000 + 400);
      s.onended = () => {
        clearTimeout(t);
        done();
      };
    });
  }
  /** No recording yet: leave time to read the text. The system's own voice is never used, it sounds foreign here. */
  pause(text) {
    return new Promise((done) => setTimeout(done, 500 + text.length * 55));
  }
}
