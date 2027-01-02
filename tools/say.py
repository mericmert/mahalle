"""Called by make-voices.mjs: say.py <model folder> <jobs.json> <output folder>. Records lines with VoxCPM2.

Each voice is invented: voices.json describes it in words, the model speaks one sentence with it, and that clip
(voices/<name>.flac) is the reference for every other line, so a character always sounds the same.
Runs on the graphics card when enough of its memory is free, otherwise on the processor, and changes over by itself.
choir.py makes many lines at once; a second pair of hands turns them into sound, checks them and writes the files.
"""
import gc, json, os, subprocess, sys, time
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction
home, jobs, out = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
os.environ.update(HF_HUB_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1', TRANSFORMERS_OFFLINE='1', TQDM_DISABLE='1')
import av, av.filter, numpy as np, soundfile as sf, torch
# Windows cannot load a library from a path longer than 260 characters, so keep the path we were started with
import torch._utils_internal as internal
internal.resolve_library_path = lambda p: p
from voxcpm import VoxCPM
from voxcpm.modules.minicpm4.model import MiniCPMModel
sys.path.insert(0, here)  # the portable Python does not look next to the script
from choir import Choir
# The model reserves memory for eight thousand steps of its own, but the choir keeps its own notes
reserve = MiniCPMModel.setup_cache
MiniCPMModel.setup_cache = lambda self, batch, steps, *rest: reserve(self, batch, min(steps, 16), *rest)

NEED = 5400  # MB free before moving to the graphics card
SEATS = {'cuda': 16}  # lines at once; 4 elsewhere
TRIES = 6
THREADS = int(os.environ.get('SAY_THREADS', max(2, (os.cpu_count() or 8) // 3)))
VOWELS = set('aeıioöuüâîûAEIİOÖUÜÂÎÛ')
VOICES = json.load(open(os.path.join(here, 'voices.json'), encoding='utf-8'))
torch.set_num_threads(THREADS)
model, device, slow_until = None, None, 0


def free():
    try:
        q = subprocess.run(['nvidia-smi', '--query-gpu=memory.free', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=10)
        return int(q.stdout.split()[0])
    except Exception:
        return 0


def load(where):
    global model, device
    model = None
    gc.collect()
    if torch.cuda.is_available(): torch.cuda.empty_cache()
    model, device = VoxCPM.from_pretrained(os.path.join(home, 'VoxCPM2'), load_denoiser=False, optimize=False, device=where).tts_model, where
    # The part that turns steps into sound stays on the processor, because it would take another 1 GB on the graphics card
    vae = model.audio_vae.to('cpu')
    encode = vae.encode
    vae.encode = lambda a, sr: encode(a.cpu(), sr)
    if where == 'cuda': torch.cuda.empty_cache()
    print('recording on', where, flush=True)


def fits():
    return device != 'cuda' and time.time() > slow_until and torch.cuda.is_available() and free() > NEED


def sound(z, before):
    with torch.inference_mode():
        a = model.audio_vae.decode(z)[0, 0].numpy().astype(np.float32)
    return a[model.patch_size * model._decode_chunk_size * before:]


def perform(queue, finish):
    """Speaks everything in the queue. finish(job, sound, good) returns True when the job has to be tried again."""
    global slow_until
    queue, choir, hands, work, pace = deque(queue), None, ThreadPoolExecutor(2), [], []
    while queue or work or choir.busy():
        if model is None or choir is None or len(pace) > 40 and np.median(pace[-25:]) > .8 and device == 'cuda' or len(pace) % 200 == 199 and fits():
            if choir: queue.extendleft(j['job'] for j in choir.jobs if j)
            if choir and device == 'cuda': slow_until = time.time() + 600  # a game has started and needs the card: make room for it
            choir = None
            for w in work: w[1].result()  # they still use the old model
            if fits(): load('cuda')
            elif model is None or pace and device == 'cuda': load('mps' if torch.backends.mps.is_available() else 'cpu')
            choir, pace = Choir(model, SEATS.get(device, 4)), []
        try:
            while queue and choir.busy() < choir.seats and len(work) < 2 * choir.seats:
                j = queue.popleft()
                try:
                    choir.add(j, j['say'], clip(j['rec']) if not j.get('new') else None)
                except torch.cuda.OutOfMemoryError:
                    queue.appendleft(j)
                    raise
            if choir.busy():
                t = time.time()
                for j, z, before, good in choir.step():
                    work.append((j, hands.submit(lambda j=j, z=z, b=before, g=good: finish(j, sound(z, b), g))))
                pace.append(time.time() - t)
            elif work:
                time.sleep(.05)
        except torch.cuda.OutOfMemoryError:
            pace = [9] * 99  # as if it had become slow
        for w in [w for w in work if w[1].done()]:
            work.remove(w)
            if w[1].result(): queue.appendleft(w[0])
    hands.shutdown()


def tidy(a, sr):
    """Trim silence, even out loudness, soften both ends."""
    loud = np.flatnonzero(np.abs(a) > 0.012)
    if len(loud): a = a[max(0, loud[0] - int(.03 * sr)):loud[-1] + int(.12 * sr)]
    body = a[np.abs(a) > 0.01]
    if len(body): a = a * (0.13 / np.sqrt(np.mean(body ** 2)))
    if len(a) and np.abs(a).max() > 0.9: a = np.tanh(a / 0.9) * 0.9
    a = breathe(a, sr).copy()
    n = min(int(.012 * sr), len(a) // 2)
    a[:n] *= np.linspace(0, 1, n)
    a[len(a) - n:] *= np.linspace(1, 0, n)
    return a


def breathe(a, sr, most=.5):
    """Shorten long silences inside a line: the model sometimes waits a second and a half between two sentences."""
    n = int(.01 * sr)
    quiet = [np.abs(a[i:i + n]).max() < .012 for i in range(0, len(a), n)] + [False]
    start, parts, last = None, [], 0
    for i, q in enumerate(quiet):
        if q and start is None: start = i
        if not q and start is not None:
            if start and i - start > most / .01 and i * n < len(a):
                half = int(most / .02)
                parts.append(a[last:(start + half) * n])
                last = (i - half) * n
            start = None
    return np.concatenate([*parts, a[last:]])


def ease(a, sr, text, most=7.4):
    """Slow down a line that is spoken too fast, at the same pitch."""
    syl = sum(c in VOWELS for c in text)
    k = syl / max(.1, len(a) / sr - .15) / most
    if syl < 7 or k < 1.03: return a
    g = av.filter.Graph()
    g.link_nodes(g.add_abuffer(sample_rate=sr, format='fltp', layout='mono', time_base=Fraction(1, sr)),
                 g.add('atempo', f'{1 / min(k, 1.35):.4f}'), g.add('abuffersink')).configure()
    f = av.AudioFrame.from_ndarray(np.ascontiguousarray(a[None], dtype=np.float32), format='fltp', layout='mono')
    f.sample_rate, f.pts, f.time_base = sr, 0, Fraction(1, sr)
    g.push(f)
    g.push(None)
    out = []
    while True:
        try: out.append(g.pull().to_ndarray()[0])
        except (av.error.EOFError, av.error.BlockingIOError): break
    return np.concatenate(out)


def pitch(a, sr):
    n, v = int(.04 * sr), []
    for i in range(0, len(a) - n, n):
        w = a[i:i + n] - a[i:i + n].mean()
        if np.sqrt((w ** 2).mean()) < .04: continue
        f = np.fft.rfft(w, 2 * n)
        c = np.fft.irfft(f * np.conj(f))[:n]
        lo, hi = int(sr / 420), int(sr / 60)
        k = lo + int(c[lo:hi].argmax())
        if c[k] > .5 * c[0]: v.append(sr / k)
    return float(np.median(v)) if len(v) > 3 else None


def doubt(a, sr, text, ref=None):
    """0 when length and pitch fit the text; the more, the likelier that words were skipped, repeated or spoken by another voice."""
    syl = sum(c in VOWELS for c in text) or 1
    rate, d = syl / max(.1, len(a) / sr - .15), 0
    lo, hi = (1.8, 9) if syl < 7 else (3.3, 7.6)
    d += max(0, lo / rate - 1, rate / hi - 1) * 3
    p = pitch(a, sr)
    if ref and p: d += max(0, abs(np.log2(p / ref)) * 12 - 5) / 4
    return d


clips = {}


def clip(name):
    """What the model needs to know of a voice's reference clip."""
    if name not in clips:
        path = os.path.join(here, 'voices', name + '.flac')
        clips[name] = model.build_prompt_cache(prompt_text=VOICES[name]['line'], prompt_wav_path=path, reference_wav_path=path)
    return clips[name]


def design(names):
    """Makes the clips of new voices: the best of six each, at an easy pace, because every line copies it."""
    best = {}

    def finish(j, a, good):
        a = tidy(a, model.sample_rate)
        q = VOICES[j['rec']]['line']
        rate = sum(c in VOWELS for c in q) / max(.1, len(a) / model.sample_rate - .15)
        d = doubt(a, model.sample_rate, q) + abs(rate - 5) / 5 + (not good)
        lo, hi = VOICES[j['rec']].get('pitch', (60, 420))  # of the whole voice, where the description alone is not enough
        d += 0 if lo <= (pitch(a, model.sample_rate) or 0) <= hi else 2
        if j['rec'] not in best or d < best[j['rec']][0]: best[j['rec']] = (d, a, rate)
    perform([{'rec': n, 'new': True, 'say': f"({VOICES[n]['note']}){VOICES[n]['line']}"} for n in names for _ in range(6)], finish)
    os.makedirs(os.path.join(here, 'voices'), exist_ok=True)
    for n, (_, a, rate) in best.items():
        sf.write(os.path.join(here, 'voices', n + '.flac'), a, model.sample_rate)
        print('new voice:', n, round(rate, 1), 'syllables a second', flush=True)


def save(path, a, sr):
    with av.open(path + '.part', 'w', format='mp4') as c:
        s = c.add_stream('aac', rate=sr, layout='mono')
        s.codec_context.bit_rate = 80000
        for i in range(0, len(a), 1024):
            f = av.AudioFrame.from_ndarray(a[None, i:i + 1024].copy(), format='fltp', layout='mono')
            f.sample_rate, f.pts = sr, i
            c.mux(s.encode(f))
        c.mux(s.encode(None))
    os.replace(path + '.part', path)  # whole files only


if __name__ == '__main__':
    todo = json.load(open(jobs, encoding='utf-8'))
    torch.manual_seed(42)
    names = list(dict.fromkeys(j['rec'] for j in todo))
    missing = [n for n in names if not os.path.exists(os.path.join(here, 'voices', n + '.flac'))]
    if missing: design(missing)
    height, ready, began = {n: pitch(*sf.read(os.path.join(here, 'voices', n + '.flac'), dtype='float32')) for n in names}, [0], time.time()

    def finish(j, a, good):
        sr = model.sample_rate
        a = tidy(a, sr)
        d = doubt(a, sr, j['text'], height[j['rec']]) + (not good)
        if 'best' not in j or d < j['best'][0]: j['best'] = (d, a)
        j['tries'] = j.get('tries', 0) + 1
        if d > 0 and j['tries'] < TRIES: return True
        if j['best'][0] > .15: print('check by ear:', j['rec'], round(j['best'][0], 2), j['file'], j['text'], flush=True)
        save(os.path.join(out, j['file']), ease(j['best'][1], sr, j['text']), sr)
        ready[0] += 1
        if ready[0] % 50 == 0: print(f'{ready[0]} of {len(todo)}, {(time.time() - began) / ready[0]:.1f} s a line, {device}', flush=True)
    perform([{**j, 'say': j['text']} for j in todo], finish)
