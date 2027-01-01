import * as THREE from 'three';
import { NODES } from '../data/operations.js';
import { HOSTILE, OURS, WARY } from '../actors/robots.js';

const glow = (color, opacity, more = {}) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    ...more,
  });
const ring = (r0, r1, mat, y = 0.16, n = 48) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, n).rotateX(-Math.PI / 2), mat);
  m.position.y = y;
  m.renderOrder = 21;
  return m;
};
/** An upright band that fades out towards the top. */
function wall(r, h, color, opacity, n = 64) {
  const geo = new THREE.CylinderGeometry(r, r, h, n, 1, true).translate(0, h / 2, 0),
    c = new Float32Array(geo.attributes.position.count * 4).fill(1);
  for (let i = 0; i < geo.attributes.position.count; i++) c[i * 4 + 3] = geo.attributes.position.getY(i) > h / 2 ? 0 : 1;
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(geo, glow(color, opacity, { vertexColors: true }));
  m.renderOrder = 24;
  return m;
}

/** What you see of a daily operation: the edge of the area and the data nodes floating in it. */
export class OpSite {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.visible = false;
    this.edge = wall(1, 2.4, HOSTILE, 0.5, 96);
    this.root.add(this.edge);
    this.nodes = NODES.map(() => {
      const g = new THREE.Group(),
        mat = glow(HOSTILE, 0.95),
        core = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), mat),
        cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42), glow(HOSTILE, 0.5, { wireframe: true }));
      core.position.y = cage.position.y = 1.15;
      g.add(core, cage, ring(0.55, 0.66, mat));
      this.root.add(g);
      return { g, mat, core, cage };
    });
    scene.add(this.root);
  }
  place(site, nodes) {
    this.root.visible = true;
    this.edge.position.set(site.x, 0.05, site.z);
    this.edge.scale.set(site.R, 1, site.R);
    this.nodes.forEach((n, i) => {
      n.g.position.set(nodes[i][0], 0, nodes[i][1]);
      n.g.visible = true;
    });
  }
  hide() {
    this.root.visible = false;
  }
  update(time, taken) {
    this.nodes.forEach((n, i) => {
      n.g.visible = !taken.has(i);
      n.core.rotation.set(time * 0.9, time * 1.3 + i, 0);
      n.cage.rotation.set(-time * 0.5, time * 0.7, 0);
      n.core.position.y = n.cage.position.y = 1.15 + Math.sin(time * 2 + i) * 0.06;
      n.mat.opacity = 0.75 + Math.sin(time * 5 + i) * 0.2;
    });
  }
}

/** Gates of a time trial: the next one bright, the one after it faint. Also the start circles. */
export class TrialSigns {
  constructor(scene, starts) {
    this.next = wall(1, 3.4, OURS, 0.75, 48);
    this.after = wall(1, 2.2, OURS, 0.25, 48);
    this.next.visible = this.after.visible = false;
    this.starts = starts.map((t) => {
      const g = new THREE.Group(),
        r = t.car ? 2.6 : 1.1;
      g.position.set(t.x, 0, t.z);
      g.add(ring(r - 0.14, r, glow(WARY, 0.8)));
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 4), glow(WARY, 0.9));
      flag.rotation.x = Math.PI;
      flag.position.y = 2.7;
      g.add(flag);
      g.userData.flag = flag;
      scene.add(g);
      return g;
    });
    scene.add(this.next, this.after);
  }
  gates(points, i, reach) {
    for (const [m, p] of [
      [this.next, points?.[i]],
      [this.after, points?.[i + 1]],
    ]) {
      m.visible = !!p;
      if (!p) continue;
      m.position.set(p[0], 0.06, p[1]);
      m.scale.set(reach * 0.8, 1, reach * 0.8);
    }
  }
  update(time, running) {
    for (const g of this.starts) {
      g.visible = !running;
      g.userData.flag.rotation.y = time * 1.6;
      g.userData.flag.position.y = 2.7 + Math.sin(time * 2) * 0.12;
    }
    this.next.material.opacity = 0.6 + Math.sin(time * 5) * 0.18;
  }
}
