// Records every line in src/data/dialogue.js with VoxCPM2, offline on this computer.
// Usage: node tools/make-voices.mjs        Only missing lines are recorded; it can be stopped and started again at any time.
//        MAHALLE_NAME=Ece node tools/make-voices.mjs        Only the lines that say the player's name, for this name. The server
//        does this when somebody starts the game with a new name. They stay on this computer (assets/voice/names is not in git).
// Needs the model folder next to the project (../ses-modeli) or SES_MODELI=/path. See README, "Voice model".
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { nameId, recordings, SPOKEN, tidyName, VOICES, voiceKey } from '../src/data/dialogue.js';
const here = path.dirname(fileURLToPath(import.meta.url)),
  name = tidyName(process.env.MAHALLE_NAME),
  dir = path.join(here, '../assets/voice/', name ? `names/${nameId(name)}/` : ''),
  home = process.env.SES_MODELI ?? path.join(here, '../../ses-modeli'),
  /** Recorded first, so that the people you meet most are ready early. */
  FIRST = ['ceyda', 'zifir', 'robot', 'deck', 'radio', 'mehmet', 'aleyna', 'meric', 'barista', 'hero', 'heroine'];
fs.mkdirSync(dir, { recursive: true });
const read = () => {
    try {
      return JSON.parse(fs.readFileSync(`${dir}index.json`, 'utf8'));
    } catch {
      return {};
    }
  },
  before = read(),
  jobs = recordings(name).map(([who, text]) => {
    const { rec } = VOICES[who],
      spoken = SPOKEN.reduce((t, [a, b]) => t.replaceAll(a, b), text);
    return { key: voiceKey(who, text), file: `${rec}-${createHash('sha1').update(spoken).digest('hex').slice(0, 10)}.m4a`, rec, text: spoken };
  }),
  has = (f) => fs.existsSync(dir + f),
  turn = (j) => (FIRST.includes(j.rec) ? FIRST.indexOf(j.rec) : FIRST.length),
  todo = jobs.filter((j) => !has(j.file)).sort((a, b) => turn(a) - turn(b)),
  python = ['venv/bin/python', 'python/python.exe'].map((p) => path.join(home, p)).find((p) => fs.existsSync(p));
/** A line that waits for its new recording keeps the old one. Finished lines go into the game at once. */
const writeIndex = () => {
  const index = {};
  for (const j of jobs) {
    const file = has(j.file) ? j.file : before[j.key];
    if (file && has(file)) index[j.key] = file;
  }
  fs.writeFileSync(`${dir}index.json.part`, JSON.stringify(index, null, 1));
  fs.renameSync(`${dir}index.json.part`, `${dir}index.json`);
  return index;
};
if (todo.length && !python) {
  console.error(`${todo.length} lines have no recording, and the speech model is not in ${home}. They stay silent in the game.`);
  process.exit(1);
}
let code = 0;
if (todo.length) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-')),
    list = path.join(tmp, 'jobs.json'),
    timer = setInterval(writeIndex, name ? 3000 : 15000);
  fs.writeFileSync(list, JSON.stringify(todo));
  code = await new Promise((done) =>
    spawn(python, ['-u', '-W', 'ignore', path.join(here, 'say.py'), home, list, dir], {
      stdio: ['ignore', 'inherit', 'inherit'],
      env: { ...process.env, PYTHONUTF8: '1' },
    }).on('close', done),
  );
  clearInterval(timer);
  fs.rmSync(tmp, { recursive: true });
}
const used = new Set(Object.values(writeIndex()));
if (code) process.exit(1);
for (const f of fs.readdirSync(dir)) if (/-[0-9a-f]{10}\.m4a$/.test(f) && !used.has(f)) fs.rmSync(dir + f); // lines that no longer exist
console.log(`${todo.length} recorded, ${jobs.length} lines in all`);
