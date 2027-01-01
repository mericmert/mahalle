import * as THREE from 'three';

const small = (a, Type, k, w) => {
    const out = new Type(a.count * 4);
    for (let i = 0; i < a.count; i++) {
      out[i * 4] = Math.round(a.getX(i) * k);
      out[i * 4 + 1] = Math.round(a.getY(i) * k);
      out[i * 4 + 2] = Math.round(a.getZ(i) * k);
      out[i * 4 + 3] = w;
    }
    return new THREE.BufferAttribute(out, 4, true);
  },
  drop = function () {
    this.array = new this.array.constructor(0);
  },
  plain = (a) => a?.itemSize === 3 && a.array instanceof Float32Array,
  dull = (a) => a.array.every((v) => v <= 1); // bytes cannot hold a colour brighter than white

/**
 * Store normals and colours in bytes, and let go of our copy once the graphics card has one. Returns the same shape.
 * bright: leave a shape's colours alone if any is brighter than white.
 */
export function packShape(g, bright = true) {
  const { normal, color } = g.attributes;
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (!g.boundingBox) g.computeBoundingBox();
  if (plain(normal)) g.setAttribute('normal', small(normal, Int8Array, 127, 0));
  if (plain(color) && (!bright || dull(color))) g.setAttribute('color', small(color, Uint8Array, 255, 255));
  for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])]) a.onUpload(drop);
  return g;
}
/** Shop interiors are millions of corners. */
export function pack(group) {
  group.traverse((o) => o.isMesh && packShape(o.geometry, false));
  return group;
}
