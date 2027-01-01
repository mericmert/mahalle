#!/usr/bin/env python3
"""Downloads the CC0 photo textures and skies and prepares them for the game.

Only needed to rebuild `assets/`; the game itself never goes online.
Needs Python 3 with Pillow and numpy.   Usage: python3 tools/fetch-assets.py [download-folder]
"""
import hashlib, io, json, os, sys, tempfile, urllib.request, zipfile
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets')
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'mahalle-assets')
UA = {'User-Agent': 'game-prototype/1.0'}
# name in the game: (site, asset id, colour size, normal size)
GROUND = {
    'asphalt': ('ph', 'asphalt_04', 2048, 2048), 'walk': ('ph', 'pavement_04', 2048, 2048), 'plaza': ('ph', 'concrete_pavement', 2048, 2048),
    'path': ('ph', 'concrete_pavers_02', 2048, 1024), 'earth': ('ph', 'grass_path_3', 2048, 1024), 'lawn': ('acg', 'Grass004', 2048, 1024),
    'rooftile': ('ph', 'clay_roof_tiles_02', 1024, 1024), 'wood': ('ph', 'laminate_floor_02', 2048, 1024), 'bark': ('ph', 'bark_platanus', 1024, 1024),
    'office1': ('acg', 'Facade018A', 2048, 1024), 'office2': ('acg', 'Facade020A', 2048, 1024),
}
WALLS = {'plaster': ('ph', 'beige_wall_002'), 'concrete': ('ph', 'brushed_concrete')}
LEAVES = {'leaf': 'LeafSet024', 'hedge': 'LeafSet014', 'fir': 'LeafSet019', 'blade': 'Foliage001'}
LIGHTS = {'office1': 'Facade018B', 'office2': 'Facade020B'}
SKIES = {'day': 'kloofendal_48d_partly_cloudy_puresky', 'gold': 'kloppenheim_06_puresky'}
total = 0; used = []

def get(url, name, md5=None):
    global total
    p = os.path.join(RAW, name)
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r: data = r.read()
        if md5 and hashlib.md5(data).hexdigest() != md5: raise SystemExit(f'checksum mismatch: {name}')
        with open(p, 'wb') as f: f.write(data)
    total += os.path.getsize(p); return p

def haven(i, kinds, res='2k', ext='jpg'):
    j = json.load(open(get(f'https://api.polyhaven.com/files/{i}', f'{i}.json'))); used.append(('Poly Haven', i, f'https://polyhaven.com/a/{i}'))
    return [get(j[k][res][ext]['url'], f'{i}_{k}_{res}.{ext}', j[k][res][ext].get('md5')) for k in kinds]

def ambient(i):
    z = zipfile.ZipFile(get(f'https://ambientcg.com/get?file={i}_2K-JPG.zip', f'{i}.zip')); used.append(('ambientCG', i, f'https://ambientcg.com/a/{i}')); out = {}
    for n in z.namelist():  # read in memory; nothing is unpacked to disk
        for k in ('Color', 'NormalGL', 'Roughness', 'AmbientOcclusion', 'Opacity', 'Emission'):
            if n.endswith(f'_{k}.jpg') or n.endswith(f'_{k}.png'): out[k] = Image.open(io.BytesIO(z.read(n)))
    return out

def save(im, name, size, q=90): im.convert('RGB').resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), quality=q, subsampling=0 if name.endswith('_n.jpg') else 2)

def surface(name, site, i, cs, ns):
    if site == 'ph':
        c, n, arm = (Image.open(p).convert('RGB') for p in haven(i, ['Diffuse', 'nor_gl', 'arm']))
    else:
        a = ambient(i); c, n = a['Color'], a['NormalGL']; L = lambda k, v: np.asarray(a[k].convert('L')) if k in a else np.full(c.size[::-1], v, np.uint8)
        arm = Image.fromarray(np.dstack([L('AmbientOcclusion', 255), L('Roughness', 200), np.zeros(c.size[::-1], np.uint8)]))
    save(c, f'{name}_c.jpg', cs); save(n, f'{name}_n.jpg', ns, 92); save(arm, f'{name}_r.jpg', 1024)
    return [round(float(v), 4) for v in ((np.asarray(c.convert('RGB').resize((256, 256)), float) / 255) ** 2.2).mean((0, 1))]

def wall(name, i):  # RG: surface slope, B: shade relative to the average, so any paint colour can wear it
    c, n = (Image.open(p).convert('RGB').resize((1024, 1024), Image.LANCZOS) for p in haven(i, ['Diffuse', 'nor_gl']))
    l = np.asarray(c.convert('L'), float); t = np.asarray(Image.fromarray(np.tile(l, (3, 3)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(120)), float)[1024:2048, 1024:2048]
    N = np.asarray(n); Image.fromarray(np.dstack([N[..., 0], N[..., 1], np.clip(128 * l / np.maximum(t, 1), 0, 255).astype(np.uint8)])).save(os.path.join(OUT, f'wall_{name}.png'))

def leaves(name, i):
    a = ambient(i); c = a['Color'].convert('RGB').resize((1024, 1024), Image.LANCZOS); c.putalpha(a['Opacity'].convert('L').resize((1024, 1024), Image.LANCZOS)); c.save(os.path.join(OUT, f'leaves_{name}.webp'), quality=92)

def hdr(path):
    d = open(path, 'rb').read(); p = d.index(b'\n\n') + 2; e = d.index(b'\n', p); _, h, _, w = d[p:e].split(); h, w = int(h), int(w); b = np.frombuffer(d, np.uint8); p = e + 1; out = np.empty((h, 4, w), np.uint8)
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2; p += 4
        for k in range(4):
            x = 0; row = out[y, k]
            while x < w:
                n = int(b[p])
                if n > 128: n -= 128; row[x:x + n] = b[p + 1]; p += 2
                else: row[x:x + n] = b[p + 1:p + 1 + n]; p += 1 + n
                x += n
    q = out.transpose(0, 2, 1); return q[..., :3] * np.exp2(q[..., 3:].astype(np.float32) - 136)

def sky(name, i):
    """Upper half only, sun turned to the middle and removed (the game draws its own), stored as RGBE."""
    im = hdr(haven(i, ['hdri'], '4k', 'hdr')[0]); h, w = im.shape[:2]; L = im.mean(2); top = L[:h // 2 + 8]; sy, sx = np.unravel_index(top.argmax(), top.shape); im = np.roll(im, w // 2 - sx, 1)[:h // 2 + 8]
    base = float(np.median(im.mean(2))); lim = base * 9; l = im.mean(2, keepdims=True); im = im * np.minimum(1, lim / np.maximum(l, 1e-6)) / base
    hor = im[h // 2 - 40:h // 2 - 6].mean((0, 1)); zen = im[:h // 6].mean((0, 1)); m = im.max(2); e = np.ceil(np.log2(np.maximum(m, 1e-6))); out = np.dstack([np.clip(im / np.exp2(e)[..., None] * 255.99, 0, 255), e + 128]).astype(np.uint8)
    open(os.path.join(OUT, f'sky_{name}.rgbe'), 'wb').write(out.tobytes()); return {'w': w, 'h': out.shape[0], 'rows': h, 'sun': round(90 - sy / h * 180, 1), 'horizon': [round(float(v), 3) for v in hor], 'zenith': [round(float(v), 3) for v in zen]}

os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True); info = {'mean': {}, 'sky': {}}
for k, v in GROUND.items(): info['mean'][k] = surface(k, *v); print(k, info['mean'][k], flush=True)
for k, v in WALLS.items(): wall(k, v[1])
for k, v in LEAVES.items(): leaves(k, v)
for k, v in LIGHTS.items(): save(ambient(v)['Emission'], f'{k}_e.jpg', 1024)
for k, v in SKIES.items(): info['sky'][k] = sky(k, v); print(k, info['sky'][k], flush=True)
json.dump(info, open(os.path.join(OUT, 'info.json'), 'w'), indent=1)
with open(os.path.join(OUT, 'SOURCES.md'), 'w') as f:
    f.write('# Photo sources\n\nAll files here were made from these assets, published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).\nThey were resized and repacked by `tools/fetch-assets.py`.\n\n' + ''.join(f'- {s}: [{i}]({u})\n' for s, i, u in dict.fromkeys(used)))
print(f'downloaded {total / 1e6:.0f} MB, prepared {sum(os.path.getsize(os.path.join(OUT, n)) for n in os.listdir(OUT)) / 1e6:.0f} MB')
