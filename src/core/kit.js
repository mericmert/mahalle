import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/three/utils/BufferGeometryUtils.js';
import { part, fuse } from './geo.js';

/** Box whose texture runs at a fixed size in metres instead of stretching. */
export function skin(w, h, d, tile = 1, tileV = tile) {
  const g = new THREE.BoxGeometry(w, h, d),
    p = g.attributes.position,
    n = g.attributes.normal,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + w / 2,
      y = p.getY(i) + h / 2,
      z = p.getZ(i) + d / 2,
      nx = Math.abs(n.getX(i)),
      ny = Math.abs(n.getY(i));
    uv.setXY(i, (nx > 0.5 ? z : x) / tile, (ny > 0.5 ? z : y) / tileV);
  }
  return g;
}
/** Collects many small pieces and hands back one mesh per material. */
export class Kit {
  constructor() {
    this.tint = [];
    this.maps = new Map();
  }
  c(geo, color, p = [0, 0, 0], r = [0, 0, 0], o = {}) {
    this.tint.push(part(geo, color, { p, r, ...o }));
    return this;
  }
  add(mat, geo, p = [0, 0, 0], r = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...p),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    if (!this.maps.has(mat)) this.maps.set(mat, []);
    this.maps.get(mat).push(g);
    return this;
  }
  build(o = {}) {
    const root = new THREE.Group();
    if (this.tint.length) {
      const m = new THREE.Mesh(fuse(this.tint), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o }));
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
    for (const [mat, list] of this.maps) {
      const m = new THREE.Mesh(mergeGeometries(list, false), mat);
      m.receiveShadow = !mat.transparent;
      m.castShadow = !mat.transparent && !mat.isMeshBasicMaterial;
      if (mat.transparent) m.renderOrder = 12;
      root.add(m);
    }
    return root;
  }
}
