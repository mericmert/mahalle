import * as THREE from 'three';
import { part, fuse, soft, box } from '../core/geo.js';
import { draw, text } from '../world/signs.js';

const W = 0.076,
  H = 0.158,
  D = 0.009,
  UP = 0.048; // the hand closes round the lower half

/** What is on the screen while hacking: a wave, a few lines of code and a bar. */
const picture = () =>
  draw(192, 400, (g, w, h) => {
    g.fillStyle = '#07191a';
    g.fillRect(0, 0, w, h);
    text(g, 'HACK', w / 2, 40, 30, '#25e0bd');
    g.lineWidth = 6;
    for (const [tint, n, a] of [
      ['#ff5a4a', 2, 34],
      ['#25e0bd', 3, 26],
    ]) {
      g.strokeStyle = tint;
      g.beginPath();
      for (let x = 12; x <= w - 12; x += 4) g.lineTo(x, 130 + Math.sin((x / w) * Math.PI * 2 * n) * a);
      g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 3 ? '#1f6f66' : '#f2a541';
      g.fillRect(18, 206 + i * 20, 50 + ((i * 47) % 96), 8);
    }
    g.fillStyle = '#12393a';
    g.fillRect(18, 360, w - 36, 14);
    g.fillStyle = '#25e0bd';
    g.fillRect(18, 360, (w - 36) * 0.62, 14);
  });

/** The café's app, as in src/ui/cafeApp.js: nobody can read it at this size. */
const cafe = () =>
  draw(192, 400, (g, w, h) => {
    const box = (tint, x, y, a, b, r = 8) => {
      g.fillStyle = tint;
      g.beginPath();
      g.roundRect(x, y, a, b, r);
      g.fill();
    };
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    box('#123f32', 0, -12, w, 122, 14);
    text(g, 'KAFFEE SCHÜTZ', 12, 30, 15, '#fff', undefined, { align: 'left' });
    box('#2b5548', 9, 62, w - 18, 34);
    ['#e3ece9', '#f5e9eb', '#eeebe1', '#e3ece9'].forEach((tint, i) => box(tint, 11 + i * 44, 148, 38, 46));
    ['#c98742', '#8a5a33', '#b98a5c', '#c8202c'].forEach((tint, i) => box(tint, 21 + i * 44, 158, 18, 26, 4));
    box('#eef1f0', 11, 222, 82, 28);
    box('#eef1f0', 99, 222, 82, 28);
    box('#7a1d2a', 11, 270, w - 22, 76);
    g.fillStyle = '#fff';
    g.fillRect(0, 358, w, 42);
    box('#123f32', w / 2 - 20, 342, 40, 40, 20);
  });

/**
 * The player's phone, to hold like the cups in treats.js: the origin is where the hand closes, y is up, the screen looks
 * towards -z, at whoever holds it. `hold` is how far it is raised: 0 in the pocket (not drawn), 1 in front of the chest.
 * When it comes out and goes away: Hands in game/hands.js.
 */
export function buildPhone() {
  const group = new THREE.Group(),
    add = (geo, m) => {
      const q = new THREE.Mesh(geo, m);
      q.castShadow = true;
      group.add(q);
      return q;
    },
    shell = fuse([
      part(soft(W, H, D, 0.004), 0x15181b, { p: [0, UP, 0] }),
      part(box(0.026, 0.026, 0.003), 0x2a2f34, { p: [0.019, UP + 0.058, D / 2 + 0.001] }), // cameras
    ]);
  add(shell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.4 }));
  const pages = { hack: picture(), cafe: cafe() },
    view = add(new THREE.PlaneGeometry(W - 0.007, H - 0.009), new THREE.MeshBasicMaterial({ map: pages.hack }));
  view.position.set(0, UP, -D / 2 - 0.0007);
  view.rotation.y = Math.PI;
  view.castShadow = false;
  return {
    group,
    phone: true,
    /** What is on the screen: 'hack' or 'cafe'. */
    show: (page) => (view.material.map = pages[page]),
    hold: 0,
    k: 0,
    sip: 0,
    level: 1,
    rest: 0.62,
    eat: 0,
    tip: 0,
    home: [0.045, 0.3, 0.31],
    axis: new THREE.Vector3(0, 1, 0),
    mouth: (v) => v.set(0, 0, 0),
  };
}
