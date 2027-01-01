"""Called by make-voices.mjs: say.py <model folder> <jobs.json> <output folder>. Trims silence and evens out loudness."""
import json, os, sys
home, jobs, out = sys.argv[1:4]
os.environ.update(SUPERTONIC_CACHE_DIR=os.path.join(home, 'model'), HF_HUB_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1', SUPERTONIC_LOG_LEVEL='ERROR')
import numpy as np, soundfile as sf
from supertonic import TTS
tts = TTS(auto_download=False); sr = tts.sample_rate; styles = {}
def make(j, steps):
    w, _ = tts.synthesize(j['text'], voice_style=styles.setdefault(j['rec'], tts.get_voice_style(j['rec'])), lang='tr', total_steps=steps, speed=j['speed'], silence_duration=0.22)
    a = np.asarray(w, dtype=np.float32).ravel(); loud = np.flatnonzero(np.abs(a) > 0.012); a = a[max(0, loud[0] - int(.03 * sr)):loud[-1] + int(.12 * sr)] if len(loud) else a
    return a, len(a) / sr / (len(j['text']) + 6)
for j in json.load(open(jobs)):
    a, pace = make(j, 16)
    for _ in range(3):  # far too long or short for its text means words were repeated or skipped
        if 0.045 < pace * j['speed'] < 0.14: break
        a, pace = make(j, 20)
    else: print('check by ear:', j['rec'], round(pace, 3), j['text'], flush=True)
    rms = np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)); a = a * (0.13 / rms); peak = np.abs(a).max(); a = np.tanh(a / 0.9) * 0.9 if peak > 0.9 else a
    n = int(.012 * sr); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n); p = os.path.join(out, j['file']); sf.write(p + '.part', a, sr, format='WAV'); os.replace(p + '.part', p + '.wav')  # whole files only
