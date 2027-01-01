import * as THREE from 'three';
import { part, fuse, soft, box } from '../core/geo.js';
import { draw, text } from '../world/signs.js';

/** A laptop to work on. Origin: middle of its underside; the user sits towards -z... and looks along +z. */
let shared = null;
function parts() {
  if (shared) return shared;
  const keys = [
    part(soft(0.31, 0.014, 0.215, 0.005), 0x9da0a4, { p: [0, 0.008, 0] }),
    part(box(0.27, 0.002, 0.095), 0x1c1d20, { p: [0, 0.0155, 0.035] }),
    part(box(0.1, 0.0015, 0.065), 0x8a8d91, { p: [0, 0.0155, -0.065] }),
  ];
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 12; i++)
      keys.push(part(box(0.019, 0.003, 0.018), 0x303236, { p: [-0.121 + i * 0.022, 0.0168, 0.001 + r * 0.0225] }));
  const code = draw(512, 320, (g, w, h) => {
    g.fillStyle = '#0c1418';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#132228';
    g.fillRect(0, 0, 92, h);
    g.fillRect(0, 0, w, 22);
    const tint = ['#25e0bd', '#f2a541', '#8fb8ff', '#d8e2dd', '#e06c75'];
    for (let i = 0; i < 15; i++) {
      let x = 112 + ((i * 5) % 4) * 18;
      for (let j = 0; j < 2 + (i % 4); j++) {
        const l = 24 + ((i * 37 + j * 53) % 76);
        g.fillStyle = tint[(i + j * 2) % 5];
        g.fillRect(x, 36 + i * 18, l, 7);
        x += l + 12;
      }
      if (i < 9) {
        g.fillStyle = '#3c565c';
        g.fillRect(12, 36 + i * 18, 40 + ((i * 29) % 34), 6);
      }
    }
    text(g, 'brandium.js', 150, 12, 14, '#9fb3b0');
  });
  shared = {
    base: fuse(keys),
    lid: fuse([
      part(soft(0.31, 0.2, 0.008, 0.003), 0x9da0a4, { p: [0, 0.1, 0.004] }),
      part(box(0.296, 0.184, 0.001), 0x0a0c0e, { p: [0, 0.102, -0.0008] }),
    ]),
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 }),
    screen: new THREE.MeshStandardMaterial({
      map: code,
      emissive: 0xffffff,
      emissiveMap: code,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  };
  return shared;
}

export class Laptop {
  constructor() {
    const p = parts(),
      mesh = (g, m) => {
        const q = new THREE.Mesh(g, m);
        q.castShadow = true;
        return q;
      };
    this.root = new THREE.Group();
    this.hinge = new THREE.Group();
    this.hinge.position.set(0, 0.014, 0.105);
    const view = mesh(new THREE.PlaneGeometry(0.288, 0.176), p.screen);
    view.position.set(0, 0.102, -0.0016);
    view.rotation.y = Math.PI;
    view.castShadow = false;
    this.hinge.add(mesh(p.lid, p.body), view);
    this.root.add(mesh(p.base, p.body), this.hinge);
    this.root.visible = false;
    this.open(0);
  }
  /** 0 shut, 1 open. */
  open(k) {
    this.k = k;
    this.hinge.rotation.x = -Math.PI / 2 + k * (Math.PI / 2 + 0.3);
    return this;
  }
  /** Put it on a table in front of a seat. */
  place(at, yaw) {
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = yaw;
    this.root.visible = true;
    return this;
  }
  hide() {
    this.root.visible = false;
    return this;
  }
}
