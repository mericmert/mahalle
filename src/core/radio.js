import { station } from '../data/radio.js';
import { damp } from './mathx.js';

const LOUD = 0.5,
  LOW = 0.1, // while somebody speaks
  PATIENCE = 15, // seconds to wait for a station, and then before the next try
  AAC = 'audio/aac';

/**
 * The car radio: plays a station's live stream through an audio element of its own, because browsers do not let every stream
 * through the game's mixer. It is connected only while it can be heard, so that it costs no data otherwise.
 */
export class Radio {
  constructor(audio) {
    this.audio = audio; // for `muted` and `ducked`
    this.n = 0; // the station it is connected to, 0 for none
    this.state = ''; // '', 'wait', 'on' or 'down'
    this.turn = 0; // goes up with every change, so that what was started for the last station gives up
    this.quiet = this.t = this.level = 0;
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.hidden && this.stop());
  }
  /** Every frame. n: chosen station or 0; hush: the game is paused. */
  update(dt, n, hush) {
    const st = station(n);
    this.quiet = hush ? this.quiet + dt : 0;
    if (!st || document.hidden || this.quiet > 20) return void (this.n && this.stop());
    if (n !== this.n) this.tune(n, st);
    this.t += dt;
    if (this.state === 'wait' && this.t > PATIENCE) this.fail();
    if (this.state === 'down' && this.t > PATIENCE) this.tune(n, st);
    // The connection can also die without a word: then the clock of the audio element stands still
    if (this.state === 'on' && this.el.currentTime !== this.heard) {
      this.heard = this.el.currentTime;
      this.t = 0;
    } else if (this.state === 'on' && this.t > PATIENCE) this.fail();
    const to = hush || this.audio.muted ? 0 : this.audio.ducked ? LOW : LOUD;
    this.level = damp(this.level, to, to < this.level ? 14 : 4, dt);
    this.set(this.level);
  }
  /** iPhones ignore the volume a page asks for; there the radio is silent instead of low. */
  set(level) {
    const { el } = this;
    if (!el) return;
    el.volume = level;
    el.muted = level < 0.01 || (el.volume === 1 && level < 0.3);
  }
  tune(n, st) {
    const me = ++this.turn;
    this.n = n;
    this.t = 0;
    this.level = 0;
    this.state = 'wait';
    const el = (this.el ??= new globalThis.Audio());
    this.set(0);
    el.onplaying = () => {
      this.state = 'on';
      this.t = 0;
    };
    let fed = false;
    el.onerror = () => {
      if (me !== this.turn) return;
      // A list of short pieces which this browser cannot play by itself
      if (!fed && st.url.endsWith('.m3u8') && globalThis.MediaSource?.isTypeSupported(AAC)) {
        fed = true;
        this.feed(st.url, () => me === this.turn).catch(() => me === this.turn && this.fail());
      } else this.fail();
    };
    el.src = st.url;
    this.play(me);
  }
  play(me) {
    this.el.play().catch((e) => {
      // Phones start sound only while a finger lifts
      if (e.name === 'NotAllowedError' && me === this.turn)
        addEventListener('touchend', () => me === this.turn && this.play(me), { once: true });
    });
  }
  fail() {
    this.turn++;
    this.state = 'down';
    this.t = 0;
    this.release();
  }
  stop() {
    this.turn++;
    this.n = this.t = this.level = 0;
    this.state = '';
    this.release();
  }
  release() {
    const { el } = this;
    if (!el) return;
    el.onplaying = el.onerror = null;
    el.pause();
    if (this.blob) URL.revokeObjectURL(this.blob);
    this.blob = null;
    el.removeAttribute('src');
    el.load(); // closes the connection
  }
  /** Fetches the pieces named in the station's list and hands them to the audio element one after another. */
  async feed(url, wanted) {
    const el = this.el,
      source = new MediaSource(),
      seen = new Set(),
      open = new Promise((done) => source.addEventListener('sourceopen', done, { once: true }));
    this.blob = URL.createObjectURL(source);
    el.src = this.blob;
    this.play(this.turn);
    await open;
    if (!wanted()) return;
    const buf = source.addSourceBuffer(AAC),
      settled = () => buf.updating && new Promise((done) => buf.addEventListener('updateend', done, { once: true })),
      read = async (from) => {
        const r = await fetch(from);
        if (!r.ok) throw new Error(`${r.status}`);
        return r;
      },
      list = async () => {
        const text = await (await read(url)).text(),
          lines = text.split(/\r?\n/).filter((l) => l && l[0] !== '#');
        if (!text.includes('#EXT-X-STREAM-INF')) return lines.map((l) => new URL(l, url).href);
        url = new URL(lines[0], url).href;
        return list();
      };
    while (wanted()) {
      let pieces = (await list()).filter((p) => !seen.has(p));
      if (!seen.size) pieces = pieces.slice(-2); // start close to the present
      for (const p of pieces) {
        seen.add(p);
        const data = await (await read(p)).arrayBuffer();
        if (!wanted()) return;
        buf.appendBuffer(data);
        await settled();
      }
      if (wanted() && el.currentTime > 60) {
        buf.remove(0, el.currentTime - 30);
        await settled();
      }
      await new Promise((done) => setTimeout(done, 4000));
    }
  }
}
