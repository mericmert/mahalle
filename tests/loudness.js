/** Speech loudness, before and after the speech bus. In /?debug: (await import('/tests/loudness.js')).loudness() */
import { speechBus } from '/src/core/audio.js';
export async function loudness(n = 14) {
  const dir = '/assets/voice/',
    files = Object.values(await (await fetch(`${dir}index.json`)).json()),
    pick = files.filter((_, i) => i % Math.ceil(files.length / n) === 0),
    db = (x) => +(20 * Math.log10(x)).toFixed(1);
  const run = async (buf, old) => {
    const c = new OfflineAudioContext(1, buf.length, buf.sampleRate),
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = buf;
    g.gain.value = 1.5;
    s.connect(g);
    if (old) {
      const o = c.createGain();
      o.gain.value = 0.6;
      g.connect(o).connect(c.destination);
    } else g.connect(speechBus(c, c.destination).input);
    s.start();
    const d = (await c.startRendering()).getChannelData(0);
    let p = 0,
      e = 0,
      k = 0;
    for (const x of d) {
      const a = Math.abs(x);
      p = Math.max(p, a);
      if (a > 0.004) {
        e += x * x;
        k++;
      }
    }
    return [Math.sqrt(e / k), p];
  };
  const out = { old: [0, 0], now: [0, 0] };
  for (const f of pick) {
    const b = await (await fetch(dir + f)).arrayBuffer(),
      buf = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(b);
    for (const k of ['old', 'now']) {
      const [r, p] = await run(buf, k === 'old');
      out[k][0] += r / pick.length;
      out[k][1] = Math.max(out[k][1], p);
    }
  }
  return {
    files: pick.length,
    oldRmsDb: db(out.old[0]),
    nowRmsDb: db(out.now[0]),
    oldPeak: +out.old[1].toFixed(2),
    nowPeak: +out.now[1].toFixed(2),
  };
}
