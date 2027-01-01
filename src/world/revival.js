import * as THREE from 'three';
import { part, fuse, cyl, soft, ball, box } from '../core/geo.js';
import { rng } from '../core/mathx.js';
import { ZONES } from '../data/takeover.js';
import { PLANTERS } from '../data/operations.js';
import { freeGround } from './place.js';

const LAMPS = [0xffd28a, 0xff9d6b, 0xffe9bd, 0x8fe6cf],
  CLOTH = [0xe0453a, 0xf2a541, 0xf8f1e1, 0x1fa58c, 0x3d7fc4];
/**
 * What the neighbourhood gets back. INVENTED. Around every transmitter stand poles with a dead cable; once the zone is free,
 * lamps and bunting hang on it. Boxes of earth stand between them; each spark you give plants one.
 */
export class Revival {
  constructor(world, net, scene) {
    this.zones = [];
    this.beds = [];
    const r = rng(8),
      steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }),
      cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
      bloom = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      still = [],
      cable = (a, b, n, fn) => {
        for (let i = 1; i < n; i++) {
          const t = i / n;
          fn([a[0] + (b[0] - a[0]) * t, 4.3 - Math.sin(t * Math.PI) * 0.75, a[1] + (b[1] - a[1]) * t], i, t);
        }
      };
    this.bulbs = new THREE.MeshBasicMaterial({ vertexColors: true });
    ZONES.forEach((z, k) => {
      const poles = Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + k,
          q = freeGround(world, net, z.relay.x + Math.sin(a) * 8.5, z.relay.z + Math.cos(a) * 8.5, 0.45);
        world.addCircle(q.x, q.z, 0.09, 4.4);
        return [q.x, q.z];
      });
      for (const [x, y] of poles)
        still.push(
          part(cyl(0.04, 0.055, 4.4, 14), 0x3a4248, { p: [x, 2.2, y] }),
          part(ball(0.07, 12), 0x3a4248, { p: [x, 4.42, y] }),
        );
      const lamps = [],
        flags = [];
      poles.forEach((a, i) => {
        const b = poles[(i + 1) % poles.length],
          yaw = Math.atan2(b[0] - a[0], b[1] - a[1]),
          n = Math.max(6, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.55));
        let last = [a[0], 4.3, a[1]];
        cable(a, b, n, (p, j) => {
          const d = [p[0] - last[0], p[1] - last[1], p[2] - last[2]],
            l = Math.hypot(...d);
          still.push(
            part(cyl(0.009, 0.009, l, 5).rotateX(Math.PI / 2), 0x1d2326, {
              p: [(p[0] + last[0]) / 2, (p[1] + last[1]) / 2, (p[2] + last[2]) / 2],
              r: [-Math.asin(d[1] / l), yaw, 0],
            }),
          );
          last = p;
          if (j % 2) lamps.push(part(ball(0.055, 10), LAMPS[(j + i) % 4], { p: [p[0], p[1] - 0.07, p[2]] }));
          else {
            const tri = new THREE.ConeGeometry(0.17, 0.34, 3, 1, true);
            tri.scale(1, 1, 0.06);
            flags.push(part(tri, CLOTH[(j / 2 + i) % 5], { p: [p[0], p[1] - 0.2, p[2]], r: [Math.PI, yaw + Math.PI / 2, 0] }));
          }
        });
      });
      const g = new THREE.Group();
      g.add(new THREE.Mesh(fuse(lamps), this.bulbs), new THREE.Mesh(fuse(flags), cloth));
      g.children[1].castShadow = true;
      g.visible = false;
      scene.add(g);
      this.zones.push({ id: z.id, g });
      for (let i = 0; i < PLANTERS / ZONES.length; i++) {
        const a = ((i + 0.5) / 6) * Math.PI * 2 + k,
          q = freeGround(world, net, z.relay.x + Math.sin(a) * 6.4, z.relay.z + Math.cos(a) * 6.4, 0.75),
          yaw = a + Math.PI / 2;
        world.addBox(q.x, q.z, 1.15, 0.5, yaw, 0.5);
        still.push(
          part(soft(1.15, 0.44, 0.5, 0.03), 0x8a8580, { p: [q.x, 0.23, q.z], r: [0, yaw, 0] }),
          part(box(1.05, 0.02, 0.4), 0x3b2c20, { p: [q.x, 0.45, q.z], r: [0, yaw, 0] }),
        );
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          hue = [0xe0453a, 0xf2c14e, 0xe78bb0, 0xf8f1e1, 0x8a6fd1, 0xf08a3c][(i + k) % 6],
          parts = [];
        for (let j = 0; j < 34; j++) {
          const u = (r() - 0.5) * 0.98,
            v = (r() - 0.5) * 0.34,
            h = 0.16 + r() * 0.2,
            x = q.x + u * c + v * s,
            y = q.z - u * s + v * c;
          parts.push(part(ball(0.06, 6), j % 2 ? 0x3f7a45 : 0x5c9a52, { p: [x, 0.47 + h * 0.4, y], s: [1, 1.5 + r(), 1] }));
          if (j % 2)
            parts.push(
              part(ball(0.042 + r() * 0.02, 8), hue, { p: [x, 0.5 + h, y], s: [1, 0.6, 1] }),
              part(ball(0.016, 6), 0xffe08a, { p: [x, 0.525 + h, y] }),
            );
        }
        const m = new THREE.Mesh(fuse(parts), bloom);
        m.castShadow = m.receiveShadow = true;
        m.visible = false;
        scene.add(m);
        this.beds.push({ m, i, zone: k });
      }
    });
    // Plant around the first transmitter first
    this.beds.sort((a, b) => a.zone - b.zone || a.i - b.i);
    const m = new THREE.Mesh(fuse(still), steel);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  /** s: the saved state. */
  show(s) {
    for (const z of this.zones) z.g.visible = s.freed.includes(z.id);
    this.beds.forEach((b, i) => (b.m.visible = i < s.planted));
  }
  light(night) {
    this.bulbs.color.setScalar(0.9 + night * 1.6);
  }
}
