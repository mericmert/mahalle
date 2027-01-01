import * as THREE from 'three';
import { AREAS, CROSSINGS, PATHS, POOLS } from '../data/places.js';
import { rng } from '../core/mathx.js';
import { fit, once } from '../core/device.js';
import { sampleLine } from './roadNet.js';
import { instances, box } from '../core/geo.js';
import { groundMat } from './surfaces.js';
import { surface, tone } from './photos.js';
import { grassField } from './grass.js';
import { WORLD_RADIUS } from '../data/places.js';
import { HOLE, APRON, LOT } from './garage.js';
import { Flat } from './flatShapes.js';
import { WAYS, DECK, BAR, LOWER, HALL, PLAY } from '../data/grounds.js';
import { grow } from '../core/outline.js';

const whiteTex = () => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

/** A box without its underside, which nobody ever sees. */
const openBelow = (g) => {
  g.setIndex([...g.index.array].filter((_, i) => Math.floor(i / 6) !== 3));
  return g;
};

const MASK = 1024; // metres covered by the grass map
/** Where grass grows: everything that is not built on, paved or driven on. Patchy outside the parks. */
function grassMask(net, buildings) {
  const S = 2048,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'),
    k = S / MASK,
    r = rng(41),
    shape = (pts) => {
      g.beginPath();
      pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    };
  g.fillStyle = '#8a0000';
  g.fillRect(0, 0, S, S);
  g.setTransform(k, 0, 0, k, S / 2, S / 2);
  for (let i = 0; i < 2600; i++) {
    const x = (r() - 0.5) * MASK,
      z = (r() - 0.5) * MASK,
      q = 3 + r() * 16,
      d = g.createRadialGradient(x, z, 0, x, z, q),
      v = r() < 0.42 ? '0,0,0' : '255,0,0';
    d.addColorStop(0, `rgba(${v},.5)`);
    d.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = d;
    g.fillRect(x - q, z - q, q * 2, q * 2);
  }
  g.fillStyle = '#000';
  shape(AREAS.plaza);
  g.fill();
  g.fillStyle = '#f00';
  for (const p of [AREAS.courtyard, AREAS.park]) {
    shape(p);
    g.fill();
  }
  g.fillStyle = g.strokeStyle = '#000';
  g.lineJoin = g.lineCap = 'round';
  for (const q of net.roads) {
    shape(q.pts);
    g.lineWidth = q.w + (q.cls === 'living_street' ? 3.6 : 5.6);
    g.stroke();
  }
  for (const [half, pts] of [...PATHS, ...WAYS]) {
    shape(pts);
    g.lineWidth = half * 2 + 0.3;
    g.stroke();
  }
  for (const q of buildings) {
    shape(q.pts);
    g.closePath();
    g.lineWidth = 2.4;
    g.fill();
    g.stroke();
  }
  for (const [x, z, w, d] of POOLS) g.fillRect(x - w / 2 - 1.5, z - d / 2 - 1.5, w + 3, d + 3);
  for (const pts of [DECK.pts, HALL.pts, ...LOWER.map((q) => q.pts)]) {
    shape(grow(pts, 0.7));
    g.closePath();
    g.fill();
  }
  g.beginPath();
  g.arc(BAR.x, BAR.z, BAR.r + 0.5, 0, 7);
  g.fill();
  g.fillRect(PLAY.x - PLAY.w / 2 - 0.3, PLAY.z - PLAY.d / 2 - 0.3, PLAY.w + 0.6, PLAY.d + 0.6);
  const t = once(new THREE.CanvasTexture(fit(c)));
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

export function buildGround(net, buildings) {
  const root = new THREE.Group(),
    lawn = surface('lawn'),
    green = tone('lawn', [0.062, 0.083, 0.03], 0.6),
    mask = grassMask(net, buildings);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o });
  const earth = surface('earth');
  for (const t of Object.values(earth)) t.repeat.set(3000 / 3.6, 3000 / 3.6);
  const disc = new Flat(0, 3000);
  disc.poly(
    Array.from({ length: 48 }, (_, i) => [Math.cos((i / 24) * Math.PI) * 1500, Math.sin((i / 24) * Math.PI) * 1500]),
    [HOLE],
  );
  const base = disc.mesh(
    groundMat(earth, {
      sheen: 0.3,
      uniforms: { tMask: { value: mask }, tLawn: { value: lawn.map }, green: { value: green } },
      head: 'uniform sampler2D tMask, tLawn; uniform vec3 green;',
      extra: `vec2 mu = gw.xz / ${MASK}. + .5; float gm = max(abs(mu.x - .5), abs(mu.y - .5)) < .5 ? texture2D(tMask, mu).r : .55; gm = smoothstep(.22, .55, gm + (d2.r - .5) * .35); vec3 lw = mix(texture2D(tLawn, gw.xz * .31).rgb, texture2D(tLawn, gw.zx * .083).rgb, .4) * green; diffuseColor.rgb = mix(diffuseColor.rgb, lw * (1. + st), gm);`,
    }),
    0,
  );
  root.add(base);
  const blades = grassField(mask, MASK, { count: 24000, span: 72 });
  blades.position.y = 0.01;
  root.add(blades);
  root.userData.blades = blades;

  const plaza = new Flat(0.012, 2.9);
  plaza.poly(AREAS.plaza, [HOLE]);
  const apron = new Flat(0.06, 3.4);
  apron.poly(APRON);
  apron.poly(LOT);
  root.add(
    apron.mesh(groundMat(surface('asphalt'), { seam: 0.5, stain: 1.3, color: tone('asphalt', [0.13, 0.13, 0.131], 0.2) }), 5),
  );
  root.add(plaza.mesh(groundMat(surface('plaza'), { seam: 0, color: tone('plaza', [0.3, 0.29, 0.265], 0.35) }), 1));
  const grass = new Flat(0.03, 2.2);
  grass.poly(AREAS.courtyard);
  grass.poly(AREAS.park);
  root.add(grass.mesh(groundMat(lawn, { color: green, sheen: 0.12 }), 2)); // the sky's sheen made distant grass look pale next to the blades
  const path = new Flat(0.04, 1.9);
  for (const [half, pts] of PATHS) path.ribbon(pts, half);
  root.add(path.mesh(groundMat(surface('path'), { seam: 0, color: tone('path', [0.33, 0.29, 0.24], 0.4) }), 3));

  // Block paving between the blocks: grey stones between red edges
  const edge = new Flat(0.042, 0.9),
    block = new Flat(0.046, 1.1);
  for (const [half, pts] of WAYS) {
    edge.ribbon(pts, half);
    block.ribbon(pts, half - 0.32);
  }
  root.add(
    edge.mesh(groundMat(surface('walk'), { seam: 0, color: tone('walk', [0.27, 0.12, 0.085], 0.3) }), 4),
    block.mesh(groundMat(surface('walk'), { seam: 0, color: tone('walk', [0.235, 0.225, 0.205], 0.3) }), 4.5),
  );

  const stones = [],
    walk = new Flat(0.05, 2.5),
    road = new Flat(0.075, 3.4),
    mark = new Flat(0.09, 1);
  for (const r of net.roads) {
    walk.ribbon(r.pts, r.w / 2 + (r.cls === 'living_street' ? 1.6 : 2.6));
    road.ribbon(r.pts, r.w / 2);
    for (const sd of [-1, 1])
      for (const q of sampleLine(r.pts, 1, 0.5)) {
        const o = (r.w / 2 + 0.08) * sd,
          x = q.x - q.dz * o,
          z = q.z + q.dx * o;
        if (Math.hypot(x, z) < WORLD_RADIUS + 30 && !net.onRoad(x, z, 0.05, r.id)) {
          const low = CROSSINGS.some(([a, b]) => Math.hypot(a - x, b - z) < r.w / 2 + 2.6);
          const v = 0.8 + ((((x * 13.7 + z * 7.1) % 1) + 1) % 1) * 0.2;
          stones.push({ x, z, y: low ? 0.03 : 0.062, yaw: Math.atan2(q.dx, q.dz), color: new THREE.Color(v, v, v).getHex() });
        }
      }
    // Lane dashes, dropped wherever another road overlaps.
    const lanes = r.cls === 'living_street' ? 1 : Math.max(1, Math.round(r.w / 3.3)) || 1;
    for (let k = 1; k < lanes; k++) {
      const off = (k / lanes - 0.5) * r.w;
      for (const s of sampleLine(r.pts, 8, 4)) {
        const x = s.x - s.dz * off,
          z = s.z + s.dx * off;
        if (!net.onRoad(x, z, -0.6, r.id)) mark.quad(x, z, s.dx, s.dz, 2.8, 0.13);
      }
    }
  }
  for (const [x, z] of CROSSINGS) {
    // positions verified, stripe layout generic
    const n = net.nearest(x, z, (r) => r.cls !== 'living_street');
    if (!n || n.d > 9) continue;
    const { ax, az, bx, bz } = n.seg,
      l = Math.hypot(bx - ax, bz - az),
      dx = (bx - ax) / l,
      dz = (bz - az) / l;
    for (let o = -n.road.w / 2 + 0.6; o < n.road.w / 2 - 0.2; o += 1) mark.quad(n.x - dz * o, n.z + dx * o, dx, dz, 3.4, 0.5);
  }
  const worn =
    'float wr = texture2D(tDetail, gw.xz * .31).r * .3 + texture2D(tDetail, gw.xz * 2.1).r * .4 + texture2D(tDetail, gw.zx * 5.3).r * .3, wd = smoothstep(.5, .78, wr) * .8; diffuseColor.a = 1. - wd; diffuseColor.rgb *= .8 + .3 * (1. - wr);';
  root.add(
    walk.mesh(groundMat(surface('walk'), { seam: 0, stain: 1.1, color: tone('walk', [0.26, 0.25, 0.235], 0.3) }), 4),
    road.mesh(groundMat(surface('asphalt'), { seam: 0.5, stain: 1.2, color: tone('asphalt', [0.108, 0.111, 0.111], 0.1) }), 6),
    mark.mesh(
      groundMat(
        { map: whiteTex(), normalMap: null },
        { seam: 0, color: 0xdcdad2, roughness: 0.75, extra: worn, transparent: true },
      ),
      7,
    ),
  );
  const kerb = new THREE.MeshStandardMaterial({ color: 0xb9b6ad, roughness: 0.9 });
  root.add(instances(openBelow(box(0.17, 0.12, 0.985)), kerb, stones, { cast: false }));
  root.userData.kerb = kerb;

  const water = new Flat(0.1, 3),
    rim = new Flat(0.085, 3); // pool positions verified, sizes guessed
  for (const [x, z, w, d] of POOLS) {
    rim.quad(x, z, 1, 0, w + 1.6, d + 1.6);
    water.quad(x, z, 1, 0, w, d);
  }
  root.add(rim.mesh(std({ color: 0xe4dfd2 }), 8), water.mesh(std({ color: 0x2f9fb5, roughness: 0.08, metalness: 0.25 }), 9));
  const pitch = new Flat(0.085, 3),
    lines = new Flat(0.095, 3); // sports pitch in Ilgın Park: position verified
  pitch.quad(125, -254, 0.72, -0.69, 17, 9.5);
  root.add(pitch.mesh(std({ color: 0x9b5a45 }), 8));
  lines.quad(125, -254, 0.69, 0.72, 9.5, 0.1);
  root.add(lines.mesh(std({ color: 0xf0ece0 }), 9));
  return root;
}
