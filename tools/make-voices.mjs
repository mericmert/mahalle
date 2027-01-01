// Records every line in src/data/dialogue.js with Supertonic 3, offline on this Mac.
// Usage: node tools/make-voices.mjs        Only missing lines are recorded.
// Needs the model folder next to the project (../ses-modeli) or SES_MODELI=/path. See README, "Voices".
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { recordings, SPOKEN, VOICES, voiceKey } from '../src/data/dialogue.js';
const run = promisify(execFile),
  here = path.dirname(fileURLToPath(import.meta.url)),
  dir = path.join(here, '../assets/voice/'),
  home = process.env.SES_MODELI ?? path.join(here, '../../ses-modeli'),
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-'));
fs.mkdirSync(dir, { recursive: true });
const index = {},
  jobs = recordings().map(([who, text]) => {
    const key = voiceKey(who, text),
      v = VOICES[who],
      spoken = SPOKEN.reduce((t, [a, b]) => t.replaceAll(a, b), text),
      file = `${v.rec}-${createHash('sha1').update(`${v.speed}|${spoken}`).digest('hex').slice(0, 10)}.m4a`;
    index[key] = file;
    return { file, rec: v.rec, speed: v.speed, text: spoken };
  });
const todo = jobs.filter((j) => !fs.existsSync(dir + j.file)),
  python = path.join(home, 'venv/bin/python');
if (todo.length && !fs.existsSync(python)) {
  console.error(
    `${todo.length} lines have no recording, and the speech model is not in ${home}. They stay silent in the game.`,
  );
  process.exit(1);
}
// Finished lines go into the game at once, so that an interrupted run is not lost.
const saved = new Set(),
  writeIndex = () =>
    fs.writeFileSync(
      `${dir}index.json`,
      JSON.stringify(Object.fromEntries(Object.entries(index).filter(([, f]) => fs.existsSync(dir + f))), null, 1),
    ),
  save = async () => {
    for (const j of todo) {
      const wav = path.join(tmp, `${j.file}.wav`);
      if (saved.has(j.file) || !fs.existsSync(wav)) continue;
      await run('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, `${dir}${j.file}.part`]);
      fs.renameSync(`${dir}${j.file}.part`, dir + j.file);
      saved.add(j.file);
    }
    writeIndex();
  };
let busy = true;
const saving = (async () => {
  while (busy) {
    await save();
    await new Promise((r) => setTimeout(r, 10000));
  }
})();
const WORKERS = 2,
  parts = Array.from({ length: WORKERS }, (_, i) => todo.filter((_, n) => n % WORKERS === i)).filter((p) => p.length);
const codes = await Promise.all(
  parts.map(
    (p, i) =>
      new Promise((done) => {
        const list = path.join(tmp, `${i}.json`);
        fs.writeFileSync(list, JSON.stringify(p));
        spawn(python, [path.join(here, 'say.py'), home, list, tmp], { stdio: ['ignore', 'inherit', 'inherit'] }).on(
          'close',
          done,
        );
      }),
  ),
);
busy = false;
await saving;
await save();
if (codes.some(Boolean)) process.exit(1);
const keep = new Set(Object.values(index));
for (const f of fs.readdirSync(dir)) if (/^([FM]\d|[fm])-[0-9a-f]{10}\.m4a$/.test(f) && !keep.has(f)) fs.rmSync(dir + f); // lines that no longer exist
fs.rmSync(tmp, { recursive: true });
console.log(`${todo.length} recorded, ${jobs.length} lines in all`);
