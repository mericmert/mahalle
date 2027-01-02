"""Makes pictures and voices smaller for make-single.mjs on Windows, where sips and afconvert do not exist.

Reads {"size": px, "rate": Hz, "bits": per second, "pictures": [[from, to, quality]], "voices": [[from, to]]} from standard input.
Uses the libraries that came with the voice model (../ses-modeli/python); nothing is downloaded.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

import av
from PIL import Image


def picture(job, size):
    source, target, quality = job
    with Image.open(source) as p:
        p = p.convert("RGB")
        p.thumbnail((size, size), Image.Resampling.LANCZOS)
        p.save(target, "JPEG", quality=quality, optimize=True, progressive=False)


def voice(job, rate, bits):
    source, target = job
    with av.open(source) as a, av.open(target, "w", format="adts") as b:
        out = b.add_stream("aac", rate=rate, layout="mono")
        out.codec_context.bit_rate = bits
        change = av.AudioResampler(format="fltp", layout="mono", rate=rate)
        fifo = av.AudioFifo()
        for frame in [*a.decode(audio=0), None]:
            for small in change.resample(frame):
                small.pts = None
                fifo.write(small)
        at = 0
        while fifo.samples:
            piece = fifo.read(min(1024, fifo.samples))
            piece.pts, at = at, at + piece.samples
            b.mux(out.encode(piece))
        b.mux(out.encode(None))


jobs = json.load(sys.stdin)
with ThreadPoolExecutor(8) as pool:
    list(pool.map(lambda j: picture(j, jobs["size"]), jobs["pictures"]))
    list(pool.map(lambda j: voice(j, jobs["rate"], jobs["bits"]), jobs["voices"]))
