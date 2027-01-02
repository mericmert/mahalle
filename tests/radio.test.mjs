import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, station } from '../src/data/radio.js';
import { VIEWS, PAGES, MY_CARS } from '../src/data/places.js';
import { freshState, loadState } from '../src/game/state.js';

test('five stations, each with a safe address, and silence before the first choice', () => {
  assert.equal(STATIONS.length, 5);
  assert.equal(new Set(STATIONS.map((s) => s.name)).size, 5);
  for (const s of STATIONS) assert.match(s.url, /^https:\/\//); // the public page is https and may not open anything else
  assert.equal(freshState().radio, 0);
  assert.ok(!station(0));
  assert.equal(station(1).name, STATIONS[0].name);
  assert.ok(station(STATIONS.length));
});

test('damaged car, radio and camera settings are repaired', () => {
  const load = (o) => loadState(JSON.stringify({ ...freshState(), ...o }));
  assert.equal(load({ radio: 99 }).radio, STATIONS.length);
  assert.equal(load({ radio: 'x' }).radio, 0);
  assert.equal(load({ view: 99 }).view, VIEWS.length - 1);
  assert.equal(load({ view: -3 }).view, 0);
  assert.equal(load({ carplay: 99 }).carplay, PAGES.length - 1);
  assert.equal(PAGES[freshState().carplay], 'Harita'); // the owner wants the way there on the screen unless they turn the page
  assert.deepEqual(load({ merc: 7 }).merc, freshState().merc);
  assert.equal(load({ merc: { won: true, at: { x: 1 }, fuel: -4 } }).merc.at, null);
  assert.equal(load({ merc: { won: true, at: { x: 1, z: 2, yaw: 3 }, fuel: 9 } }).merc.at.z, 2);
  const old = freshState();
  for (const k of ['merc', 'radio', 'view']) delete old[k];
  assert.equal(loadState(JSON.stringify(old)).merc.won, false);
  for (const c of Object.values(MY_CARS)) for (const k of ['name', 'board', 'fetch', 'plate']) assert.ok(c[k]);
});
