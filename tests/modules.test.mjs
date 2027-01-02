// The browser only finds a wrong import when it loads the file, and then the whole game stays black. Find it here instead.
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = fileURLToPath(new URL('../src/', import.meta.url)).replaceAll('\\', '/');
const files = fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'));
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function exportsOf(file) {
  const s = read(file),
    names = new Set();
  for (const m of s.matchAll(/^export (?:async )?(?:function\*?|class) (\w+)/gm)) names.add(m[1]);
  // `export const a = …, b = …;` continues on lines indented by two spaces
  for (const m of s.matchAll(/^export (?:const|let) ([\s\S]*?);(?: \/\/.*)?$/gm)) {
    for (const n of m[1].matchAll(/(?:^|^ {2}|, )([\w$]+) = /gm)) names.add(n[1]);
  }
  for (const m of s.matchAll(/^export \{([^}]*)\}/gm)) for (const n of m[1].split(',')) names.add(n.trim().split(' as ').pop());
  return names;
}

test('every import points to a file that exports that name', () => {
  for (const f of files) {
    const file = path.join(root, f);
    for (const [, what, from] of read(file).matchAll(/^import ([^;]*?) from '(\.[^']+)';/gm)) {
      const target = path.resolve(path.dirname(file), from);
      assert.ok(fs.existsSync(target), `${f}: ${from} does not exist`);
      if (target.includes('/vendor/') || !what.startsWith('{')) continue;
      const has = exportsOf(target);
      for (const n of what.slice(1, -1).split(',')) {
        const name = n.trim().split(' as ')[0];
        if (name) assert.ok(has.has(name), `${f}: ${from} does not export ${name}`);
      }
    }
  }
});

test('game rules stay free of three.js, so they can be tested without a browser', () => {
  for (const f of ['state', 'hack', 'powers', 'story', 'talk', 'treats', 'code', 'minigames', 'operation', 'breakers'])
    assert.ok(!/from 'three'/.test(read(path.join(root, 'game', `${f}.js`))), f);
});
