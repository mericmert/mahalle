/** Effects and engine, synthesised on the fly. Speech is in voice.js. */

/** Evens out and lifts speech: a compressor, make-up gain, then a limiter so it never clips. Exported for the loudness test. */
export function speechBus(c, to) {
  const input = c.createGain(),
    comp = c.createDynamicsCompressor(),
    lift = c.createGain(),
    limit = c.createDynamicsCompressor(),
    gate = c.createGain();
  comp.threshold.value = -30;
  comp.ratio.value = 4;
  comp.knee.value = 10;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;
  lift.gain.value = 1.5;
  limit.threshold.value = -3;
  limit.ratio.value = 20;
  limit.knee.value = 0;
  limit.attack.value = 0.001;
  limit.release.value = 0.08;
  input.connect(comp).connect(lift).connect(limit).connect(gate).connect(to);
  return { input, gate };
}
export class Audio {
  constructor() {
    this.muted = false;
  }
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const c = this.ctx;
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 0.6;
    this.out.connect(c.destination);
    this.speech = speechBus(c, c.destination);
    this.speech.gate.gain.value = this.muted ? 0 : 1;
    const buf = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
      d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
      b = 0.98 * b + 0.02 * d[i];
    }
    const loop = (f, q, g, type = 'lowpass') => {
      const s = c.createBufferSource(),
        fl = c.createBiquadFilter(),
        gn = c.createGain();
      s.buffer = buf;
      s.loop = true;
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      gn.gain.value = g;
      s.connect(fl).connect(gn).connect(this.out);
      s.start();
      return { fl, gn };
    };
    this.city = loop(220, 0.4, 0.07);
    this.wind = loop(900, 0.5, 0);
    this.motor = c.createOscillator();
    this.motor.type = 'triangle';
    this.mg = c.createGain();
    this.mg.gain.value = 0;
    this.motor.connect(this.mg).connect(this.out);
    this.motor.start();
    // Four-cylinder petrol engine: firing pulse plus its half, through a throttle-controlled filter
    this.eg = c.createGain();
    this.eg.gain.value = 0;
    this.ef = c.createBiquadFilter();
    this.ef.type = 'lowpass';
    this.ef.frequency.value = 300;
    this.eng = [1, 0.5, 2.01].map((k, i) => {
      const o = c.createOscillator(),
        a = c.createGain();
      o.type = i === 1 ? 'triangle' : 'sawtooth';
      a.gain.value = [0.5, 0.7, 0.16][i];
      o.k = k;
      o.connect(a).connect(this.ef);
      o.start();
      return o;
    });
    this.ef.connect(this.eg).connect(this.out);
    this.tyres = loop(480, 0.5, 0);
    this.squeal = [loop(1150, 9, 0, 'bandpass'), loop(1740, 12, 0, 'bandpass')];
  }
  mute(m) {
    this.muted = m;
    if (!this.out) return;
    this.level();
    this.speech.gate.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05);
  }
  /** Tyres sliding, 0 to 1. */
  skid(k, v = 0) {
    if (!this.squeal) return;
    const t = this.ctx.currentTime;
    this.squeal.forEach((s, i) => {
      s.gn.gain.setTargetAtTime(k * [1.5, 0.8][i], t, 0.05);
      s.fl.frequency.setTargetAtTime([920, 1480][i] + v * 22 + Math.random() * 60, t, 0.08);
    });
  }
  /** Street noise, engine and effects step back while somebody speaks. */
  duck(on) {
    this.ducked = on;
    if (this.out) this.level();
  }
  level() {
    this.out.gain.setTargetAtTime(this.muted ? 0 : this.ducked ? 0.22 : 0.6, this.ctx.currentTime, this.ducked ? 0.06 : 0.35);
  }
  ride(v) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      a = Math.abs(v);
    this.motor.frequency.setTargetAtTime(90 + a * 34, t, 0.08);
    this.mg.gain.setTargetAtTime(a > 0.2 ? 0.018 + a * 0.002 : 0, t, 0.1);
    this.wind.gn.gain.setTargetAtTime(a * 0.006, t, 0.2);
  }
  /** on: engine running; v in m/s; throttle 0..1 */
  engine(on, v, throttle) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      a = Math.abs(v),
      gear = Math.min(4, Math.floor(a / 5.2)),
      rpm = on ? 850 + (a - gear * 4.1) * 330 + throttle * 350 : 300;
    this.rpm = rpm;
    for (const o of this.eng) o.frequency.setTargetAtTime((rpm / 30) * o.k, t, 0.07);
    this.ef.frequency.setTargetAtTime(170 + rpm * 0.11 + throttle * 420, t, 0.08);
    this.eg.gain.setTargetAtTime(on ? 0.055 + throttle * 0.05 : 0, t, on ? 0.12 : 0.2);
    this.tyres.gn.gain.setTargetAtTime(on ? Math.min(0.16, a * 0.0075) : 0, t, 0.2);
  }
  /** s: { k: loudness 0..1, t: seconds, low: fire engine }, or null for silence. */
  siren(s) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime;
    if (!this.wail) {
      if (!s) return;
      const o = c.createOscillator(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      o.type = 'sawtooth';
      f.type = 'lowpass';
      f.frequency.value = 1300;
      g.gain.value = 0;
      o.connect(f).connect(g).connect(this.out);
      o.start();
      this.wail = { o, g };
    }
    this.wail.g.gain.setTargetAtTime(s ? s.k * 0.05 : 0, t, 0.15);
    if (s) this.wail.o.frequency.setTargetAtTime((s.low ? 370 : 480) * (Math.floor(s.t / 0.6) % 2 ? 1.33 : 1), t, 0.03);
  }
  door() {
    this.hiss(190, 0.16, 0.8);
    this.tone(95, 60, 0.12, 0.12, 'sine', 0.02);
  }
  horn() {
    this.tone(415, 413, 0.45, 0.09, 'sawtooth');
    this.tone(523, 521, 0.45, 0.07, 'sawtooth');
  }
  tone(f0, f1, t, g = 0.12, type = 'sine', delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx,
      o = c.createOscillator(),
      a = c.createGain(),
      s = c.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(f0, s);
    o.frequency.exponentialRampToValueAtTime(f1, s + t);
    a.gain.setValueAtTime(0.0001, s);
    a.gain.exponentialRampToValueAtTime(g, s + 0.015);
    a.gain.exponentialRampToValueAtTime(0.0001, s + t);
    o.connect(a).connect(this.out);
    o.start(s);
    o.stop(s + t + 0.05);
  }
  hiss(f, t, g) {
    if (!this.ctx) return;
    const c = this.ctx,
      s = c.createBufferSource(),
      fl = c.createBiquadFilter(),
      a = c.createGain();
    s.buffer = this.noise;
    fl.type = 'bandpass';
    fl.frequency.value = f;
    a.gain.setValueAtTime(g, c.currentTime);
    a.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t);
    s.connect(fl).connect(a).connect(this.out);
    s.start(0, Math.random());
    s.stop(c.currentTime + t);
  }
  step(run) {
    this.hiss(420 + Math.random() * 260, 0.09, run ? 0.3 : 0.17);
  }
  chime() {
    [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.42, 0.1, 'sine', i * 0.08));
  }
  spark() {
    [784, 988, 1319, 1568].forEach((f, i) => this.tone(f, f, 0.5, 0.08, 'triangle', i * 0.07));
  }
  /** A short bark, then panting. */
  dog() {
    this.tone(430, 210, 0.1, 0.12, 'sawtooth');
    this.hiss(800, 0.09, 0.35);
    for (let i = 0; i < 9; i++) setTimeout(() => this.hiss(i % 2 ? 1500 : 1050, 0.13, 0.13), 500 + i * 190);
  }
  meow() {
    this.tone(560, 820, 0.16, 0.09, 'sawtooth');
    this.tone(820, 430, 0.34, 0.08, 'sawtooth', 0.15);
  }
  alarm() {
    [0, 0.16, 0.32].forEach((d) => this.tone(880, 620, 0.13, 0.07, 'square', d));
  }
  zap() {
    this.tone(1400, 90, 0.35, 0.09, 'sawtooth');
    this.hiss(2600, 0.25, 0.3);
  }
  lock(n) {
    this.tone(440 * 1.25 ** n, 440 * 1.25 ** n, 0.22, 0.1, 'triangle');
  }
  scan() {
    this.tone(300, 1500, 0.4, 0.05);
  }
  down() {
    [392, 311, 233].forEach((f, i) => this.tone(f, f * 0.94, 0.35, 0.08, 'triangle', i * 0.14));
  }
  thud() {
    this.hiss(140, 0.22, 0.9);
  }
  /** Drinking and eating. */
  blow(t) {
    setTimeout(() => this.hiss(1100, 0.7, 0.13), t * 1000);
  }
  sip(straw, t) {
    if (straw) for (let i = 0; i < 7; i++) setTimeout(() => this.hiss(700 + Math.random() * 500, 0.09, 0.22), i * t * 130);
    else {
      this.hiss(2300, t * 0.55, 0.2);
      this.hiss(3400, t * 0.35, 0.12);
    }
  }
  gulp() {
    this.tone(210, 95, 0.11, 0.16, 'sine');
    this.tone(150, 80, 0.1, 0.1, 'sine', 0.12);
  }
  crunch(k = 1) {
    for (let i = 0; i < 6; i++)
      setTimeout(
        () => this.hiss(1500 + Math.random() * 2200, 0.05 + Math.random() * 0.04, 0.5 * k * (1 - i * 0.1)),
        i * 42 + Math.random() * 22,
      );
    this.hiss(380, 0.12, 0.4 * k);
  }
  clink(soft) {
    if (soft) return this.hiss(600, 0.1, 0.3);
    this.tone(2350, 2330, 0.35, 0.06, 'triangle');
    this.tone(3710, 3690, 0.25, 0.04, 'sine', 0.01);
  }
  /** A switch that clacks, a tube that catches, and a low hum. */
  heater() {
    this.hiss(1900, 0.05, 0.6);
    this.tone(240, 170, 0.06, 0.12, 'square');
    for (const t of [0.12, 0.27, 0.46]) setTimeout(() => this.hiss(3200, 0.07, 0.16), t * 1000);
    this.tone(100, 101, 1.8, 0.035, 'sawtooth', 0.3);
  }
  click() {
    this.tone(620, 500, 0.06, 0.06);
  }
}
