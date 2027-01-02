import * as THREE from 'three';

/**
 * Draw less without looking worse: nothing outside the picture, and simpler shapes far away.
 * `eye.look(camera)` runs once per frame, before anything asks `eye.sees()`.
 */
const F = new THREE.Frustum(),
  B = new THREE.Frustum(), // what the mirrors show
  M = new THREE.Matrix4(),
  W = new THREE.Matrix4(),
  S = new THREE.Sphere();
export const eye = {
  pos: new THREE.Vector3(),
  key: '',
  ready: false,
  off: false, // off: draw everything, to compare speed
  /** mirror: a second camera whose picture counts too, or null. */
  look(camera, mirror = null) {
    camera.updateMatrixWorld();
    W.copy(camera.projectionMatrix);
    W.elements[0] *= 0.9;
    W.elements[5] *= 0.9;
    /* a little wider than the picture, for quick turns */ F.setFromProjectionMatrix(
      M.multiplyMatrices(W, camera.matrixWorldInverse),
    );
    this.pos.setFromMatrixPosition(camera.matrixWorld);
    this.ready = true;
    this.key = M.elements.map((v) => v.toFixed(3)).join();
    this.mirror = mirror;
    if (!mirror) return;
    mirror.updateMatrixWorld();
    B.setFromProjectionMatrix(M.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse));
  },
  sees(x, y, z, r) {
    if (!this.ready || this.off) return true;
    S.center.set(x, y, z);
    S.radius = r;
    return F.intersectsSphere(S) || (!!this.mirror && this.far(x, z) < 170 && B.intersectsSphere(S));
  },
  far(x, z) {
    return Math.hypot(x - this.pos.x, z - this.pos.z);
  },
};

const cache = new WeakMap();
// Working memory of simplify, used again each time: hundreds of shapes go through it while the game loads
let to = new Uint32Array(0), // vertex -> its new number
  keep = to, // new number -> the vertex it was
  idx = to,
  slots = to, // hash table: new number + 1, or 0
  keys = new Float64Array(0);
function room(vertices, indices) {
  if (to.length < vertices) {
    const size = 2 ** Math.ceil(Math.log2(vertices * 2));
    to = new Uint32Array(vertices);
    keep = new Uint32Array(vertices);
    slots = new Uint32Array(size);
    keys = new Float64Array(size);
  } else slots.fill(0);
  if (idx.length < indices) idx = new Uint32Array(indices);
}
/** Lets go of the working memory. */
export function tidy() {
  to = keep = idx = slots = new Uint32Array(0);
  keys = new Float64Array(0);
}
/** A coarser copy: vertices that share a cell and face the same way become one. Skin weights and colours come along. */
export function simplify(geo, cell) {
  let by = cache.get(geo);
  if (!by) cache.set(geo, (by = new Map()));
  if (by.has(cell)) return by.get(cell);
  const P = geo.attributes.position,
    N = geo.attributes.normal,
    I = geo.index,
    n = P.count,
    m = I ? I.count : n,
    q = (v) => Math.round(v / cell),
    side = (v) => Math.round(v * 1.2) + 1; // 0, 1 or 2
  room(n, m);
  let kept = 0,
    used = 0;
  geo.boundingBox || geo.computeBoundingBox();
  const { min, max } = geo.boundingBox,
    ny = q(max.y) - q(min.y) + 1,
    nz = q(max.z) - q(min.z) + 1,
    size = slots.length;
  for (let i = 0; i < n; i++) {
    // One number for cell and direction
    let k = ((q(P.getX(i)) - q(min.x)) * ny + q(P.getY(i)) - q(min.y)) * nz + q(P.getZ(i)) - q(min.z);
    if (N) k = ((k * 3 + side(N.getX(i))) * 3 + side(N.getY(i))) * 3 + side(N.getZ(i));
    let s = k % size;
    while (slots[s] && keys[s] !== k) s = (s + 1) % size;
    if (!slots[s]) {
      keep[kept] = i;
      keys[s] = k;
      slots[s] = ++kept;
    }
    to[i] = slots[s] - 1;
  }
  for (let i = 0; i < m; i += 3) {
    const a = to[I ? I.getX(i) : i],
      b = to[I ? I.getX(i + 1) : i + 1],
      c = to[I ? I.getX(i + 2) : i + 2];
    if (a === b || b === c || a === c) continue;
    idx[used++] = a;
    idx[used++] = b;
    idx[used++] = c;
  }
  let out = geo;
  if (used < m * 0.7) {
    out = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) {
      const w = a.itemSize,
        arr = new a.array.constructor(kept * w);
      for (let j = 0; j < kept; j++) for (let c = 0; c < w; c++) arr[j * w + c] = a.array[keep[j] * w + c];
      out.setAttribute(k, new THREE.BufferAttribute(arr, w, a.normalized));
    }
    out.setIndex(new THREE.BufferAttribute((kept > 65535 ? Uint32Array : Uint16Array).from(idx.subarray(0, used)), 1));
    geo.boundingSphere || geo.computeBoundingSphere();
    out.boundingSphere = geo.boundingSphere;
    out.boundingBox = geo.boundingBox;
  }
  by.set(cell, out);
  return out;
}

/** People, robots, cats, cars: hidden when out of the picture, simplified in two steps with distance. */
export class Actors {
  constructor() {
    this.list = [];
  }
  /** r: radius round the feet; at: metres where the next simpler shape takes over; cells: how coarse each of those is. */
  add(root, { r = 1.3, y = 0.9, at = [3.4, 11, 30], cells = [0.006, 0.02, 0.05], min = 900, always = false } = {}) {
    this.list.push({ root, r, y, at, cells, min, always, step: 0, shown: true });
    return this;
  }
  /** Make the simpler shapes now rather than during play. `after(root)` is waited for after every few of them. */
  async prepare(after) {
    const todo = this.list.filter((a) => !a.ready);
    for (let i = 0; i < todo.length; i += 6) {
      const some = todo.slice(i, i + 6);
      for (const a of some) {
        a.ready = true;
        a.root.traverse((o) => {
          if (o.isMesh && !o.isInstancedMesh && !o.morphTargetInfluences) this.shapes(a, o);
        });
      }
      await after(some.map((a) => a.root));
    }
    tidy();
  }
  shapes(a, o) {
    const g = o.geometry;
    if (o.userData.lod?.includes(g)) return o.userData.lod;
    if ((g.index?.count ?? g.attributes.position.count) / 3 < a.min) return null;
    return (o.userData.lod = [g, ...a.cells.map((c) => simplify(g, c))]);
  }
  update() {
    for (const a of this.list) {
      if (!a.root.visible) continue;
      const p = a.root.position,
        d = eye.pos.distanceTo(p),
        shown = a.always || d < 16 || eye.sees(p.x, p.y + a.y, p.z, a.r + 2.5); // the margin keeps shadows that reach into the picture
      if (shown !== a.shown) {
        a.shown = shown;
        a.root.traverse((o) => {
          if (o.isMesh) o.layers.set(shown ? 0 : 9);
        });
      }
      if (!shown) continue;
      let step = 0;
      if (!eye.off) while (step < a.at.length && d >= a.at[step] * (a.step > step ? 0.92 : 1)) step++;
      /* a little slack, so it does not flicker at the border */ if (step === a.step) continue;
      a.step = step;
      a.root.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.morphTargetInfluences) return;
        const l = this.shapes(a, o);
        if (l) o.geometry = l[step];
      });
    }
  }
}

/** Draw everything once, seen or not, so nothing has to be prepared when it first comes into view. */
export function warmUp(scene, draw) {
  const undo = [];
  scene.traverse((o) => {
    const { visible, frustumCulled, count } = o,
      geo = o.geometry;
    undo.push(() => {
      o.visible = visible;
      o.frustumCulled = frustumCulled;
      if (o.isInstancedMesh) o.count = count;
      if (geo) o.geometry = geo;
    });
    o.visible = true;
    o.frustumCulled = false;
    if (o.isInstancedMesh && !o.count) o.count = 1;
  });
  draw();
  for (const step of [1, 2, 3]) {
    scene.traverse((o) => {
      if (o.userData.lod) o.geometry = o.userData.lod[step] ?? o.geometry;
    });
    draw();
  }
  undo.forEach((f) => f());
}

/** Cut one big instanced mesh into tiles, so the tiles behind you are skipped. */
export function tile(m, size = 70) {
  const t = new Map(),
    q = new THREE.Matrix4(),
    c = new THREE.Color();
  for (let i = 0; i < m.count; i++) {
    m.getMatrixAt(i, q);
    const k = `${Math.floor(q.elements[12] / size)},${Math.floor(q.elements[14] / size)}`;
    (t.get(k) ?? t.set(k, []).get(k)).push(i);
  }
  if (t.size < 2) return;
  for (const list of t.values()) {
    const n = new THREE.InstancedMesh(m.geometry, m.material, list.length);
    list.forEach((i, j) => {
      m.getMatrixAt(i, q);
      n.setMatrixAt(j, q);
      if (m.instanceColor) {
        m.getColorAt(i, c);
        n.setColorAt(j, c);
      }
    });
    n.castShadow = m.castShadow;
    n.receiveShadow = m.receiveShadow;
    n.renderOrder = m.renderOrder;
    n.position.copy(m.position);
    n.quaternion.copy(m.quaternion);
    n.scale.copy(m.scale);
    n.computeBoundingSphere();
    m.parent.add(n);
  }
  m.removeFromParent();
  m.dispose();
}
/** For things that never move: tile the big ones and stop recomputing their place every frame. */
export function settle(...roots) {
  for (const root of roots) {
    const big = [];
    root.traverse((o) => {
      if (
        o.isInstancedMesh &&
        !o.userData.keep &&
        ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * o.count > 8000
      )
        big.push(o);
    });
    big.forEach((m) => tile(m));
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      o.matrixAutoUpdate = false;
    });
  }
}

/** An instanced mesh whose first `inView` items are in the picture; the rest only cast shadows into it. */
export function viewFirst(m) {
  const before = m.onBeforeShadow,
    after = m.onAfterShadow;
  m.userData.all = 0;
  m.onBeforeShadow = function (...a) {
    this.userData.view = this.count;
    this.count = this.userData.all;
    before.apply(this, a);
  };
  m.onAfterShadow = function (...a) {
    after.apply(this, a);
    this.count = this.userData.view;
  };
  return m;
}
