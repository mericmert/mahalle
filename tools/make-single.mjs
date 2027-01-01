// Packs the whole game into one HTML file that needs no server and asks the network for nothing:
//   node tools/make-single.mjs [out.html]        default: ../mahalle-tek-dosya.html
// Pictures, skies and voices are made smaller on the way; the originals in assets/ are only read. Needs a Mac (sips, afconvert)
// and esbuild: $ESBUILD, or a copy that is already on the PATH or in npm's npx cache. Nothing is downloaded.
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  out = path.resolve(process.argv[2] ?? path.join(root, '../mahalle-tek-dosya.html')),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mahalle-tek-')),
  run = promisify(execFile),
  at = (...p) => path.join(root, ...p),
  PHOTO = 512, // pixels; what a phone would keep of them anyway
  SKY = 2, // skies are this many times narrower and lower
  VOICE = [16000, 16000]; // samples and bits per second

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

for (const f of fs.readdirSync(at('assets'))) {
  if (f.endsWith('.webp')) files[f] = fs.readFileSync(at('assets', f));
  if (!/\.(jpg|png)$/.test(f)) continue;
  const to = path.join(tmp, `${f}.jpg`);
  await run('sips', ['-Z', PHOTO, '-s', 'format', 'jpeg', '-s', 'formatOptions', /_[ce]\./.test(f) ? 45 : 55, at('assets', f), '--out', to].map(String));
  files[f] = fs.readFileSync(to);
}

const voices = fs.readdirSync(at('assets/voice')).filter((f) => f.endsWith('.m4a')),
  queue = [...voices];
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
  const lines = document.querySelector('#assets').textContent.trim().split('\n'),
    files = new Map(lines.map((l) => l.split(' '))),
    real = globalThis.fetch,
    HOME = 'https://mahalle.invalid/assets/';
  document.querySelector('#assets').remove();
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
const packed = Object.entries(files).map(([name, b]) => `${name} ${b.toString('base64')}`);
swap(
  '<script type="module" src="src/main.js"></script>',
  `<script type="text/plain" id="assets">\n${packed.join('\n')}\n</script>\n<script>(${before})();</script>\n<script type="module">\n${js}</script>`,
);
fs.writeFileSync(out, html);

const size = (test) => (Object.entries(files).reduce((s, [k, b]) => s + (test.test(k) ? b.length : 0), 0) * 4) / 3e6;
console.log(
  `${out}\n${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB: code ${(js.length / 1e6).toFixed(1)}, voices ${size(/^voice/).toFixed(1)}, ` +
    `skies ${size(/^sky/).toFixed(1)}, pictures ${size(/\.(jpg|png|webp)$/).toFixed(1)}`,
);
