import * as THREE from 'three';
import { part, fuse, cyl, soft } from '../core/geo.js';
import { CHAIRS, TABLES, deskAt, toWorld } from './cafeMap.js';

/**
 * What the café's workers carry off: empty cups in front of chairs, and the ashtrays of the terrace with their butts.
 * A chair's empty cup is chair.cup (a key of MODELS in game/treats.js, or null); chair.tag is a new object for every cup.
 */
const GLASS = { ice: 1, milk: 1, lemon: 1, water: 1, cola: 1, tea: 0.62 },
  CHINA = { mug: 1, espresso: 0.66, turk: 0.66 },
  BUTTS = 5;
export const FULL = 3; // butts at which an ashtray gets emptied
const o = new THREE.Object3D();

/** The ashtray itself; the origin is at its underside. Also what a worker carries. */
export const bowlGeo = () =>
  fuse([
    part(cyl(0.062, 0.05, 0.026, 26), 0x1a1b1c, { p: [0, 0.013, 0] }),
    part(cyl(0.05, 0.05, 0.004, 26), 0x55524e, { p: [0, 0.026, 0] }),
  ]);
const mugGeo = () =>
    fuse([
      part(cyl(0.045, 0.038, 0.085, 22), 0xfbfaf6, { p: [0, 0.0425, 0] }),
      part(cyl(0.039, 0.039, 0.002, 22), 0x6b452c, { p: [0, 0.0852, 0] }), // the brown ring that is left
      part(soft(0.03, 0.04, 0.004), 0x4a2a22, { p: [0, 0.045, 0.043] }),
    ]),
  glassGeo = () =>
    new THREE.LatheGeometry(
      [
        [0.0001, 0.001],
        [0.03, 0.001],
        [0.0415, 0.13],
        [0.04, 0.13],
        [0.029, 0.008],
        [0.0001, 0.008],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      24,
    ),
  buttGeo = () =>
    fuse([
      part(cyl(0.004, 0.004, 0.02, 8), 0xf2efe8, { p: [0, 0.005, 0] }),
      part(cyl(0.0042, 0.0042, 0.012, 8), 0xd9a15c, { p: [0, -0.011, 0] }),
    ]);

/** Where the cup of a chair stands: right of a laptop, and clear of the ashtray. */
export const cupAt = (c) => (c.work ? deskAt(c, 0.5, 0.27) : deskAt(c, 0.55, 0.24));

export class Service {
  constructor(scene) {
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
      clear = new THREE.MeshStandardMaterial({
        color: 0x8fa0a6,
        roughness: 0.07,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    this.root = new THREE.Group();
    const many = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = mat === solid;
      m.receiveShadow = true;
      this.root.add(m);
      return m;
    };
    this.trays = [...TABLES.bench, ...TABLES.terrace].map((t, i) => {
      const [x, z] = toWorld(t.p[0] + 0.1, t.p[1] - 0.06);
      return { i, t, x, z, y: t.top + 0.002, butts: (i * 7) % (BUTTS + 1), out: false, by: null };
    });
    this.mugs = many(mugGeo(), solid, CHAIRS.length);
    this.glasses = many(glassGeo(), clear, CHAIRS.length);
    this.bowls = many(bowlGeo(), solid, this.trays.length);
    this.butts = many(buttGeo(), solid, this.trays.length * BUTTS);
    CHAIRS.forEach((c, i) => {
      c.slot = i;
      this.show(c);
    });
    this.trays.forEach((t) => this.showTray(t));
    scene.add(this.root);
  }
  place(mesh, i, x, y, z, yaw, s, tilt = 0) {
    o.position.set(x, y, z);
    o.rotation.set(tilt, yaw, 0, 'YXZ');
    o.scale.setScalar(s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }
  show(c) {
    const q = cupAt(c);
    this.place(this.mugs, c.slot, q.x, q.y, q.z, c.yaw + 0.6, CHINA[c.cup] ?? 0);
    this.place(this.glasses, c.slot, q.x, q.y, q.z, 0, GLASS[c.cup] ?? 0);
  }
  /** Leave an empty cup in front of a chair. Paper cups go with the guest. */
  put(c, model) {
    if (!(model in GLASS) && !(model in CHINA)) return;
    c.cup = model;
    c.tag = {};
    this.show(c);
  }
  /** Take it away again; returns what it was. */
  take(c) {
    const was = c.cup;
    c.cup = c.tag = null;
    this.show(c);
    return was;
  }
  trayOf(c) {
    return this.trays.find((t) => t.t === c.table);
  }
  /** A cigarette put out at this chair's table. */
  stub(c) {
    const t = this.trayOf(c);
    if (!t || t.butts >= BUTTS) return;
    t.butts++;
    this.showTray(t);
  }
  showTray(t) {
    this.place(this.bowls, t.i, t.x, t.y, t.z, 0, t.out ? 0 : 1);
    for (let k = 0; k < BUTTS; k++) {
      const a = k * 2.2 + t.i;
      this.place(
        this.butts,
        t.i * BUTTS + k,
        t.x + Math.cos(a) * 0.022,
        t.y + 0.033 + (k > 2 ? 0.004 : 0),
        t.z + Math.sin(a) * 0.022,
        k * 1.3 + t.i,
        t.out || k >= t.butts ? 0 : 1,
        Math.PI / 2,
      );
    }
  }
}
