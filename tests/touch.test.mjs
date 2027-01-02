// On a touch screen no text may ask for a key or a mouse: src/ui/touchWords.js has to cover every one that does.
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { touchWords } from '../src/ui/touchWords.js';
import { Input } from '../src/app/input.js';

const root = fileURLToPath(new URL('../src/', import.meta.url)).replaceAll('\\', '/');
const KEY =
  /W A S D|W S |Esc\b|Boşluk|[Ff]are(?:yi|nin)?\b|[Tt]uş(?:lar|u|a)?\b|tıkla\b|\b[A-Z0-9]’\p{L}+ bas|: X\.|\((?:[A-Z]|Enter)\)|\b[A-Z] ile /u;
/** Every quoted text in src with a space in it, without comments and without the list of keys in the menu. */
const texts = fs
  .readdirSync(root, { recursive: true })
  .filter((f) => f.endsWith('.js') && !/touch/i.test(f))
  .flatMap((f) => {
    const s = fs
      .readFileSync(path.join(root, f), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|\s)\/\/ .*$/gm, '')
      .replace(/const (KEYS|MORE) = [\s\S]*?\n\];/g, '')
      .replace("'Diğer tuşlar'", "''"); // under that list
    return [...s.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((m) => [f, m[1] ?? m[2]]);
  })
  .filter(([, t]) => t.includes(' '));

test('no text names a key on a touch screen', () => {
  const found = texts.filter(([, t]) => KEY.test(t));
  assert.ok(found.length > 15, `only ${found.length} texts name a key: does this test still read them?`);
  for (const [f, t] of found) assert.doesNotMatch(touchWords(t), KEY, `${f}: ${t}`);
});

test('texts without keys stay as they are, and labels over robots lose the keys', () => {
  for (const t of ['3 robot nöbette', 'Sırada: Çay', 'Polo’ya bin', 'Evin, R1']) assert.equal(touchWords(t), t);
  assert.equal(touchWords('E  Hackle   2  Dondur'), '');
  assert.equal(touchWords('R  Hackle   (donmuş)'), '(donmuş)');
  assert.equal(touchWords('R  Durdur, alarmını çaldır'), '');
  assert.equal(touchWords('Ayrıl (Esc)'), 'Ayrıl');
});

test('stick: any direction on foot, easy to keep straight on wheels', () => {
  const input = new Input({}, { yaw: 0, pitch: 0, zoom: 1 });
  input.stick = { x: 0.6, z: 0.6 };
  assert.deepEqual(input.move(false), { x: 0.6, z: 0.6 });
  input.stick = { x: 0.08, z: 0.9 };
  assert.deepEqual(input.move(true), { x: 0, z: 1 });
  input.stick = { x: -1, z: -0.2 };
  assert.deepEqual(input.move(true), { x: -1, z: 0 }); // full lock does not brake
  input.stick = { x: 0, z: -1 };
  assert.equal(input.move(true).z, -1);
  input.clear();
  input.keys.add('KeyW');
  assert.deepEqual(input.move(true), { x: 0, z: 1 });
});

test('a tap shorter than one step counts once', () => {
  const input = new Input({}, {});
  input.mouseHeld = true;
  input.release();
  assert.deepEqual([input.pressing(), input.pressing()], [true, false]);
});
