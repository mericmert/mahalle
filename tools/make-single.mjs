// Packs the whole game into one HTML file that needs no server and asks the network for nothing:
//   node tools/make-single.mjs [out.html]        default: ../mahalle-tek-dosya.html
// With --parts the voices go into two files beside it (sesler-1.txt, sesler-2.txt), for the public page: each stays below
// 10 MB and the title shows before the voices have arrived. That page needs a server. A third file, surum.txt, names the
// version, so that a phone that kept an old copy of the page notices the new one at the same address (see newer() below).
// Pictures, skies and voices are made smaller on the way; the originals in assets/ are only read. Needs a Mac (sips, afconvert)
// or the voice model's Python on Windows (shrink.py), and esbuild: $ESBUILD, or a copy that is already on the PATH or in npm's npx cache. Nothing is downloaded.
import { execFileSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  PARTS = process.argv.includes('--parts') ? 2 : 0,
  out = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? path.join(root, '../mahalle-tek-dosya.html')),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mahalle-tek-')),
  run = promisify(execFile),
  at = (...p) => path.join(root, ...p),
  PHOTO = 512, // pixels; what a phone would keep of them anyway
  SKY = 2, // skies are this many times narrower and lower
  PYTHON = process.platform === 'win32' ? path.join(root, '../ses-modeli/python/python.exe') : null,
  VOICE = [16000, PYTHON ? 24000 : 16000]; // samples and bits per second; the encoder on Windows needs more bits to sound as good

function esbuild() {
  const cache = path.join(os.homedir(), '.npm/_npx'),
    cached = fs.existsSync(cache) ? fs.readdirSync(cache).map((d) => path.join(cache, d, 'node_modules/esbuild/bin/esbuild')) : [];
  for (const f of [process.env.ESBUILD, 'esbuild', ...cached].filter(Boolean))
    try {
      execFileSync(f, ['--version'], { stdio: 'pipe' });
      return f;
    } catch {
      /* not this one */
    }
  throw new Error('esbuild not found: set ESBUILD to its path');
}

// ---- Code ----------------------------------------------------------------
const js = execFileSync(
  esbuild(),
  [
    'src/main.js',
    '--bundle',
    '--format=esm',
    '--target=es2022',
    '--minify-whitespace',
    '--minify-syntax',
    '--charset=utf8',
    '--legal-comments=inline',
    '--alias:three=./vendor/three/three.module.min.js',
    // Files that load assets all lie two folders deep; `fetch` below answers this address
    '--define:import.meta.url="https://mahalle.invalid/src/x/y.js"',
  ],
  { cwd: root, maxBuffer: 1 << 28 },
).toString();

// ---- Assets --------------------------------------------------------------
const files = {};
/** Every pixel of a smaller sky is the average of SKY x SKY, in light and not in RGBE bytes. */
function sky(name, { w, h }) {
  const b = fs.readFileSync(at('assets', `sky_${name}.rgbe`)),
    W = w / SKY,
    H = h / SKY,
    small = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const sum = [0, 0, 0];
      for (let j = 0; j < SKY; j++)
        for (let i = 0; i < SKY; i++) {
          const q = ((y * SKY + j) * w + x * SKY + i) * 4,
            k = 2 ** (b[q + 3] - 136) / SKY ** 2;
          for (let c = 0; c < 3; c++) sum[c] += b[q + c] * k;
        }
      const e = Math.ceil(Math.log2(Math.max(...sum, 1e-9) * (256 / 255))),
        o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) small[o + c] = Math.min(255, Math.round(sum[c] * 2 ** (8 - e)));
      small[o + 3] = e + 128;
    }
  // The four bytes of a pixel apart, each as its difference from the pixel before: packs far better
  const n = W * H,
    apart = Buffer.alloc(n * 4);
  for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) apart[c * n + i] = small[i * 4 + c] - (i ? small[i * 4 - 4 + c] : 0);
  files[`sky_${name}.rgbe`] = zlib.gzipSync(apart, { level: 9 });
  return { w: W, h: H };
}
const info = JSON.parse(fs.readFileSync(at('assets/info.json')));
for (const k of Object.keys(info.sky)) Object.assign(info.sky[k], sky(k, info.sky[k]));
files['info.json'] = Buffer.from(JSON.stringify(info));

const jobs = { size: PHOTO, rate: VOICE[0], bits: VOICE[1], pictures: [], voices: [] }, // for shrink.py
  quality = (f) => (/_[ce]\./.test(f) ? 45 : 55);
for (const f of fs.readdirSync(at('assets'))) {
  if (f.endsWith('.webp')) files[f] = fs.readFileSync(at('assets', f));
  if (!/\.(jpg|png)$/.test(f)) continue;
  const to = path.join(tmp, `${f}.jpg`);
  if (PYTHON) {
    jobs.pictures.push([at('assets', f), to, quality(f), f]);
    continue;
  }
  await run('sips', ['-Z', PHOTO, '-s', 'format', 'jpeg', '-s', 'formatOptions', quality(f), at('assets', f), '--out', to].map(String));
  files[f] = fs.readFileSync(to);
}

const voices = fs.readdirSync(at('assets/voice')).filter((f) => f.endsWith('.m4a')),
  queue = PYTHON ? [] : [...voices];
if (PYTHON) {
  jobs.voices = voices.map((f) => [at('assets/voice', f), path.join(tmp, `${f}.aac`)]);
  const input = JSON.stringify({ ...jobs, pictures: jobs.pictures.map((q) => q.slice(0, 3)) });
  execFileSync(PYTHON, ['-I', at('tools/shrink.py')], { input, stdio: ['pipe', 'inherit', 'inherit'] });
  for (const [, to, , f] of jobs.pictures) files[f] = fs.readFileSync(to);
  voices.forEach((f, i) => (files[`voice/${f}`] = fs.readFileSync(jobs.voices[i][1])));
}
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let f; (f = queue.pop()); ) {
      const to = path.join(tmp, `${f}.aac`);
      await run('afconvert', [at('assets/voice', f), to, '-f', 'adts', '-d', `aac@${VOICE[0]}`, '-b', String(VOICE[1]), '-s', '0']);
      files[`voice/${f}`] = fs.readFileSync(to);
    }
  }),
);
files['voice/index.json'] = Buffer.from(JSON.stringify(JSON.parse(fs.readFileSync(at('assets/voice/index.json')))));
fs.rmSync(tmp, { recursive: true });

// ---- The page ------------------------------------------------------------
/** Runs in the page before the game: answers its requests for assets, and lends it a storage where there is none. */
function before() {
  const box = document.querySelector('#assets'),
    parts = (box.dataset.parts ?? '').split(' ').filter(Boolean),
    files = new Map(),
    read = (text) => text.trim().split('\n').forEach((l) => files.set(...l.split(' '))),
    real = globalThis.fetch,
    HOME = 'https://mahalle.invalid/assets/';
  read(box.textContent);
  box.remove();
  // Files beside the page. One that fails is asked for again with the next line that needs it
  const loading = new Map(),
    load = (p) => {
      if (!loading.has(p))
        loading.set(
          p,
          real(p)
            .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
            .then(read)
            .catch(() => loading.delete(p)),
        );
      return loading.get(p);
    };
  parts.forEach(load);
  const bytes = (text) => {
    const s = atob(text),
      b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    return b;
  };
  const sky = async (b) => {
    const d = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
      n = d.length / 4,
      o = new Uint8Array(d.length);
    for (let c = 0; c < 4; c++) for (let i = 0, v = 0; i < n; i++) o[i * 4 + c] = v = (v + d[c * n + i]) & 255;
    return o;
  };
  globalThis.fetch = async (url, ...rest) => {
    if (!String(url).startsWith(HOME)) return real(url, ...rest);
    const name = String(url).slice(HOME.length);
    if (!files.has(name) && name.endsWith('.m4a')) await Promise.all(parts.map(load));
    if (!files.has(name)) return new Response(null, { status: 404 });
    const b = bytes(files.get(name));
    return new Response(name.endsWith('.rgbe') ? await sky(b) : b);
  };
  try {
    localStorage.getItem('mahalle.save');
  } catch {
    const kept = new Map(); // a closed-off frame: play without saving
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k) => kept.get(k) ?? null,
        setItem: (k, v) => void kept.set(k, String(v)),
        removeItem: (k) => void kept.delete(k),
      },
    });
  }
}
/**
 * Public page only: browsers, above all on phones, keep showing the copy they have. Ask the server which version is out; before
 * play begins the page then loads itself again, during play it only offers to. The game saves itself when its page goes away.
 */
function newer(mine) {
  const TRIED = 'mahalle.surum';
  let busy = false,
    later = '';
  const playing = () => document.querySelector('#hud')?.hidden === false,
    /** Put the new page in the browser's store. False while the server still hands out the old one. */
    renew = async (v) => (await (await fetch(location.href.split('#')[0], { cache: 'reload' })).text()).includes(`data-surum="${v}"`),
    offer = (v) => {
      if (later === v || document.querySelector('#yeni')) return;
      const p = document.createElement('div'),
        add = (text, css, act) => {
          const b = document.createElement('button');
          b.textContent = text;
          b.style.cssText = `font:inherit;border:0;border-radius:6px;padding:10px 14px;cursor:pointer;${css}`;
          b.onclick = act;
          p.append(b);
          return b;
        };
      p.id = 'yeni';
      p.setAttribute('role', 'status');
      p.style.cssText =
        'position:fixed;left:50%;top:36%;transform:translateX(-50%);z-index:60;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;' +
        'width:max-content;max-width:86vw;padding:12px 16px;border-radius:8px;background:#134f49;color:#f8f1e1;font-weight:600;pointer-events:auto';
      const text = document.createElement('span');
      text.textContent = 'Oyunun yeni sürümü hazır.';
      text.style.cssText = 'flex:1 0 100%;text-align:center';
      p.append(text);
      const go = add('Yenile', 'background:#f2a541;color:#20262b;font-weight:700', async () => {
        go.textContent = 'Yükleniyor';
        go.disabled = true;
        await renew(v).catch(() => false);
        location.reload();
      });
      add('Sonra', 'background:transparent;color:inherit', () => {
        later = v;
        p.remove();
      });
      document.body.append(p);
    },
    check = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const q = await fetch(`surum.txt?${Date.now()}`, { cache: 'no-store' }),
          v = q.ok ? (await q.text()).trim() : '';
        if (!/^[0-9a-f]{10}$/.test(v) || v === mine) return;
        if (playing()) return offer(v);
        if (sessionStorage.getItem(TRIED) === v || !(await renew(v))) return; // once is enough: never in a circle
        if (playing()) return offer(v);
        sessionStorage.setItem(TRIED, v);
        location.reload();
      } catch {
        /* no network, or no storage: play what is here */
      } finally {
        busy = false;
      }
    };
  check();
  document.addEventListener('visibilitychange', check);
  addEventListener('pageshow', (e) => e.persisted && check());
  setInterval(check, 600000);
}
let html = fs.readFileSync(at('index.html'), 'utf8');
const swap = (from, to) => {
  if (html.split(from).length !== 2) throw new Error(`index.html changed: ${from}`);
  html = html.replace(from, () => to);
};
const css = ['style.css', 'touch.css'].map((f) => fs.readFileSync(at(f), 'utf8')).join('\n');
swap('<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="touch.css">', `<style>\n${css}</style>`);
swap('<script type="importmap">{"imports":{"three":"./vendor/three/three.module.min.js"}}</script>\n', '');
swap('<title>', '<meta name="robots" content="noindex,nofollow"><title>'); // the public page stays out of search engines
swap('start.command açık mı diye bak, sonra sayfayı yenile.', 'Sayfayı yenile.');
const packed = [],
  apart = Array.from({ length: PARTS }, () => []);
Object.entries(files).forEach(([name, b], i) =>
  (PARTS && name.endsWith('.m4a') ? apart[i % PARTS] : packed).push(`${name} ${b.toString('base64')}`),
);
const names = apart.map((lines, i) => {
  const text = lines.join('\n'),
    name = `sesler-${i + 1}.txt`;
  fs.writeFileSync(path.join(path.dirname(out), name), text);
  return `${name}?${createHash('sha1').update(text).digest('hex').slice(0, 8)}`; // a new version is not mixed with an old one
});
swap(
  '<script type="module" src="src/main.js"></script>',
  `<script type="text/plain" id="assets" data-parts="${names.join(' ')}">\n${packed.join('\n')}\n</script>\n<script>(${before})();</script>\n<script type="module">\n${js}</script>`,
);
if (PARTS) {
  const version = createHash('sha1').update(html + newer).digest('hex').slice(0, 10);
  swap('<body>', `<body data-surum="${version}">\n<script>(${newer})('${version}');</script>`);
  fs.writeFileSync(path.join(path.dirname(out), 'surum.txt'), version);
}
fs.writeFileSync(out, html);

const size = (test) => (Object.entries(files).reduce((s, [k, b]) => s + (test.test(k) ? b.length : 0), 0) * 4) / 3e6;
console.log(
  `${out}\n${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB: code ${(js.length / 1e6).toFixed(1)}, voices ${size(/^voice/).toFixed(1)}, ` +
    `skies ${size(/^sky/).toFixed(1)}, pictures ${size(/\.(jpg|png|webp)$/).toFixed(1)}`,
);
