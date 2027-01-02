/** Look round the inside of the mall: (await import('/tests/mallView.js')).enter(); then look([x,y,z],[x,y,z],fov), local metres; look() lets go. */
export function look(a, b, fov = 62) {
  window.VIEW = a && [[a[0], 20 + a[1], 3000 + a[2]], [b[0], 20 + b[1], 3000 + b[2]], fov];
}
export function enter() {
  const g = window.__game,
    t = performance.now();
  document.querySelector('#view').requestPointerLock = () => {};
  document.querySelector('.titlebox .acts button')?.click();
  g.mallInside.prepare(60000);
  const ms = Math.round(performance.now() - t);
  g.director.mall.enter();
  let tri = 0,
    meshes = 0;
  g.mallInside.root.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tri += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  return { ms, meshes, tri: Math.round(tri), in: g.director.mall.in };
}
