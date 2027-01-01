import { VOICES, voiceKey } from '../data/dialogue.js';

/** Plays recorded Turkish lines one after another. A line without a recording stays silent. */
export class Voice {
  constructor(audio) {
    this.audio = audio;
    this.index = null;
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
        file = this.index?.[voiceKey(who, text)];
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
    const file = this.index?.[voiceKey(who, text)];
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
