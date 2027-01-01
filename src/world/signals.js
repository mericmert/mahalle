import * as THREE from 'three';
import { part, fuse, soft, cyl, instances } from '../core/geo.js';
import { phase } from '../core/signalPhase.js';

/**
 * Traffic lights. ESTIMATED: OpenStreetMap's crossings and junctions are real, but which of them have lights is a guess,
 * and so are the timing and the poles. `cross`: points on a crossing. `node`: a junction of the road graph.
 */
const SITES = [
  {
    cross: [
      [67, 103],
      [73, 110],
    ],
    shift: 0,
  },
  { node: [-41, 166], shift: 9 },
  { node: [-94, 137], shift: 20 },
  { node: [53, -283], shift: 14 },
  { node: [-174, 249], shift: 26 },
  { cross: [[-181, 208]], shift: 5 },
];
const BEFORE = { cross: 5.2, node: 9 }; // metres from the crossing or junction to the stop line
const LAMPS = ['red', 'amber', 'green'],
  ON = { red: 0xff2a1c, amber: 0xffab1e, green: 0x2dff8a },
  DIM = { red: 0x2a0806, amber: 0x2a1c05, green: 0x06240f },
  LIT = { red: ['red'], ready: ['red', 'amber'], amber: ['amber'], green: ['green'] };

export class Signals {
  constructor(net, world) {
    this.t = 0;
    this.root = new THREE.Group();
    this.heads = []; // { x, z, dx, dz, w, kind, group, shift }: a stop line and the direction it is for
    const graph = net.graph();
    for (const s of SITES) {
      for (const q of s.cross ?? []) {
        const n = net.nearest(...q, (r) => r.cls === 'primary');
        if (!n || n.d > 4) continue;
        const l = Math.hypot(n.seg.bx - n.seg.ax, n.seg.bz - n.seg.az),
          dx = (n.seg.bx - n.seg.ax) / l,
          dz = (n.seg.bz - n.seg.az) / l;
        this.#add(n.x - dx * BEFORE.cross, n.z - dz * BEFORE.cross, dx, dz, n.road, 'crossing', 0, s.shift);
      }
      if (!s.node) continue;
      const key = s.node.join(),
        arms = [];
      for (const [from, n] of graph) for (const o of n.out) if (o.to === key) arms.push({ from, p: n.p, road: o.road });
      const main = arms.find((a) => a.road.cls === 'primary') ?? arms[0];
      for (const a of arms) {
        const at = this.#back(graph, s.node, a, BEFORE.node);
        this.#add(at.x, at.z, at.dx, at.dz, a.road, 'junction', a.road.name === main.road.name ? 0 : 1, s.shift);
      }
    }
    this.#build(net, world);
  }
  /** The point `dist` metres before a junction, along the road that leads to it. */
  #back(graph, node, arm, dist) {
    let to = node,
      { p, from } = arm,
      left = dist;
    for (let n = 0; n < 8; n++) {
      const l = Math.hypot(to[0] - p[0], to[1] - p[1]),
        dx = (to[0] - p[0]) / l,
        dz = (to[1] - p[1]) / l,
        before = [...graph].find(([, q]) => q.out.some((o) => o.to === from && o.road === arm.road));
      if (l >= left + 1 || !before)
        return { x: to[0] - dx * Math.min(left, l - 0.5), z: to[1] - dz * Math.min(left, l - 0.5), dx, dz };
      left -= l;
      to = p;
      [from, { p }] = before;
    }
    return { x: to[0], z: to[1], dx: 0, dz: 1 };
  }
  #add(x, z, dx, dz, road, kind, group, shift) {
    this.heads.push({ x, z, dx, dz, w: road.w, two: !road.oneway, kind, group, shift });
  }
  #build(net, world) {
    const near = [],
      wide = [],
      lamps = [],
      lines = [];
    for (const h of this.heads) {
      const yaw = Math.atan2(-h.dx, -h.dz), // the lamps face oncoming drivers
        half = h.w / 2,
        spot = [1, -1]
          .flatMap((k) =>
            [1.1, 1.8, 2.6, 0.55, 3.4].map((o) => ({ k, x: h.x - h.dz * k * (half + o), z: h.z + h.dx * k * (half + o) })),
          )
          .find((q) => !net.onRoad(q.x, q.z, 0.15) && !world.blocked(q.x, q.z, 0.3));
      const lane = h.two ? half / 2 : 0,
        lw = h.two ? half - 0.5 : h.w - 0.7;
      lines.push({ x: h.x + h.dx * 0.6 - h.dz * lane, z: h.z + h.dz * 0.6 + h.dx * lane, y: 0.1, yaw, s: [lw, 1, 0.4] });
      if (!spot) continue;
      h.pole = spot;
      world.addCircle(spot.x, spot.z, 0.14, 6);
      const arm = h.w >= 9.9;
      (arm ? wide : near).push({ x: spot.x, z: spot.z, yaw, s: [arm && spot.k > 0 ? -1 : 1, 1, 1] });
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw),
        // Lamps per head, in the head's own frame: one on the pole, one above the lanes
        put = (x, y) =>
          LAMPS.forEach((c, i) =>
            lamps.push({ h, c, x: spot.x + cos * x + sin * 0.17, y: y + 0.26 - i * 0.26, z: spot.z - sin * x + cos * 0.17, yaw }),
          );
      put(0, 2.75);
      if (arm) put(-spot.k * 4.4, 5.35);
    }
    const head = (x, y) => [
        part(soft(0.3, 0.86, 0.2), 0x17191b, { p: [x, y, 0.05] }),
        ...[0.26, 0, -0.26].map((o) =>
          part(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 16, 1, true, -Math.PI / 2, Math.PI), 0x0c0d0e, {
            p: [x, y + o, 0.22],
            r: [-Math.PI / 2, 0, 0],
          }),
        ),
      ],
      pole = [
        part(cyl(0.075, 0.095, 3.3, 14), 0x6d7478, { p: [0, 1.65, 0] }),
        part(cyl(0.17, 0.19, 0.12, 14), 0x4c5256, { p: [0, 0.07, 0] }),
      ],
      tall = [
        part(cyl(0.085, 0.12, 5.9, 14), 0x6d7478, { p: [0, 2.95, 0] }),
        part(cyl(0.2, 0.22, 0.14, 14), 0x4c5256, { p: [0, 0.07, 0] }),
        part(cyl(0.05, 0.07, 4.9, 12), 0x6d7478, { p: [2.4, 5.85, 0], r: [0, 0, Math.PI / 2] }),
        part(cyl(0.035, 0.035, 0.4, 8), 0x6d7478, { p: [4.4, 5.8, 0] }),
      ],
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide });
    if (near.length) this.root.add(instances(fuse([...pole, ...head(0, 2.75)]), mat, near));
    if (wide.length) this.root.add(instances(fuse([...tall, ...head(0, 2.75), ...head(4.4, 5.35)]), mat, wide));
    this.root.add(
      instances(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: 0xe9e9e4,
          roughness: 0.8,
          polygonOffset: true,
          polygonOffsetFactor: -14,
          polygonOffsetUnits: -40,
        }),
        lines,
        { cast: false },
      ),
    );
    this.lamps = lamps;
    this.glow = instances(
      new THREE.CircleGeometry(0.1, 18),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      lamps.map((l) => ({ ...l, color: 0 })),
      {
        cast: false,
        receive: false,
      },
    );
    for (const m of this.root.children) m.userData.keep = true;
    this.root.add(this.glow);
    this.glow.frustumCulled = false;
    this.color = new THREE.Color();
    this.#paint();
  }
  state(h) {
    return phase(this.t + h.shift, h.kind, h.group);
  }
  #paint() {
    const sig = this.heads.map((h) => this.state(h)).join();
    if (sig === this.sig) return;
    this.sig = sig;
    this.lamps.forEach((l, i) => {
      const on = LIT[this.state(l.h)].includes(l.c);
      this.color.set((on ? ON : DIM)[l.c]).multiplyScalar(on ? 2.2 : 1);
      this.glow.setColorAt(i, this.color);
    });
    this.glow.instanceColor.needsUpdate = true;
  }
  update(dt) {
    this.t += dt;
    this.#paint();
  }
  /** Metres to a stop line that is against this car, or Infinity. v: its speed; on amber it only stops if it still can. */
  stop(x, z, yaw, v) {
    let best = Infinity;
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw);
    for (const h of this.heads) {
      if (fx * h.dx + fz * h.dz < 0.7) continue;
      const rx = h.x - x,
        rz = h.z - z,
        f = rx * h.dx + rz * h.dz;
      if (f < -0.5 || f > 34 || f > best || Math.abs(rx * h.dz - rz * h.dx) > h.w / 2 + 0.6) continue;
      const s = this.state(h);
      if (s === 'green' || (s === 'amber' && f < (v * v) / 8 + 2)) continue;
      best = f;
    }
    return best;
  }
  /** Did the player's car just cross a stop line on red? Call once per step. */
  ran(car) {
    const { x, z } = car.pos,
      was = this.was ?? { x, z };
    this.was = { x, z };
    if (Math.hypot(x - was.x, z - was.z) > 3 || car.v < 3) return false;
    return this.heads.some((h) => {
      const side = (q) => (h.x - q.x) * h.dx + (h.z - q.z) * h.dz;
      return (
        side(was) > 0 &&
        side({ x, z }) <= 0 &&
        Math.abs((h.x - x) * h.dz - (h.z - z) * h.dx) < h.w / 2 + 0.6 &&
        ['red', 'ready'].includes(this.state(h))
      );
    });
  }
}
