import * as THREE from 'three';
import { HANDHELD } from './device.js';
import { packShape } from '../world/mallPack.js';

/**
 * Phones close a page that takes too much memory, and building the world at once needs several times what playing does.
 * So there the world is built piece by piece: each finished piece goes to the graphics chip straight away and our copy of
 * its shapes and pictures is dropped. Afterwards those shapes can be drawn and moved, but not read, merged or simplified.
 * Shapes that change while you play must say so with `setUsage(THREE.DynamicDrawUsage)`. On computers this does nothing.
 */
const bench = new THREE.Scene(),
  camera = new THREE.Camera(),
  flat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  done = new WeakSet(),
  reach = new WeakMap(); // shape -> how far it reaches on the first body that wore it

const isLive = (g) =>
  g.isInstancedBufferGeometry ||
  Object.keys(g.morphAttributes).length > 0 ||
  Object.values(g.attributes).some((a) => a.usage === THREE.DynamicDrawUsage);

/** Call before people are handed over. Several share one shape; who comes after it was dropped gets the first one's reach. */
export function measure(root) {
  if (!HANDHELD) return;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isSkinnedMesh || o.boundingSphere) return;
    const known = reach.get(o.geometry);
    if (known) return void (o.boundingSphere = known.clone());
    o.computeBoundingSphere();
    reach.set(o.geometry, o.boundingSphere);
  });
}
/** Hands over only the pictures: for things whose shapes are still to be read. Then lets the browser clear up. */
export async function handOverPictures(renderer, ...roots) {
  if (!HANDHELD) return;
  const pictures = new Set();
  for (const root of roots)
    root.traverse((o) => {
      for (const m of [o.material ?? []].flat())
        for (const t of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u.value)])
          if (t?.isTexture && !t.isRenderTargetTexture) pictures.add(t);
    });
  for (const t of pictures) renderer.initTexture(t);
  renderer.getContext().flush();
  await new Promise((go) => setTimeout(go, 20));
}
/** Hands over everything below these roots, then lets the browser clear up. */
export async function handOver(renderer, ...roots) {
  if (!HANDHELD) return;
  const shapes = new Set();
  for (const root of roots)
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const g of [o.geometry, ...(o.userData.lod ?? [])]) if (!done.has(g) && !isLive(g)) shapes.add(g);
    });
  for (const g of shapes) {
    done.add(packShape(g));
    const m = new THREE.Mesh(g, flat);
    m.frustumCulled = false;
    bench.add(m);
  }
  const { autoUpdate } = renderer.shadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.render(bench, camera); // three.js sends a shape only when it is drawn
  renderer.shadowMap.autoUpdate = autoUpdate;
  bench.clear();
  await handOverPictures(renderer, ...roots);
}
