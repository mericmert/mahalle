/** Where a frame's drawing time goes, at one spot and full resolution. Drawing only, no game logic. */
export async function split(x = 30, z = 134, yaw = 0.3, n = 24) {
  const g = window.__game,
    { renderer: r, scene, post, player: p, sky } = g,
    gl = r.getContext(),
    px = new Uint8Array(4),
    out = {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.state.hour = 12;
  if (p.driving) p.leave();
  g.hold(1);
  p.teleport(x, z, yaw);
  g.cam.yaw = yaw;
  g.step(1);
  // Whole batches: waiting for the graphics chip after every frame lets it clock down and hides the real cost.
  const batch = () => {
      const a = performance.now();
      for (let i = 0; i < n; i++) g.step(0);
      const c = performance.now() - a;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [(performance.now() - a) / n, c / n];
    },
    time = async () => {
      const t = [];
      for (let i = 0; i < 4; i++) {
        t.push(batch());
        await new Promise((q) => setTimeout(q));
      }
      t.sort((a, b) => a[0] - b[0]);
      return t[0].map((v) => +v.toFixed(1)).join(' cpu ');
    };
  // Same spot with and without the culling in core/lod.js, in turns so a busy computer hurts both alike.
  out.before = [];
  out.after = [];
  for (let i = 0; i < 2; i++) {
    g.lens.off = true;
    await time();
    out.before.push(await time());
    g.lens.off = false;
    await time();
    out.after.push(await time());
  }
  await time();
  out.all = await time();
  out.stats = { ...post.stats };
  g.hold(0.5);
  out.halfRes = await time();
  g.hold(1);
  const without = async (name, test) => {
    const l = [];
    scene.traverse((o) => {
      if (o.isMesh && test(o)) l.push(o);
    });
    for (const o of l) o.layers.set(9);
    out['no ' + name] = await time();
    for (const o of l) o.layers.set(0);
  };
  const top = (o) => {
      while (o.parent && o.parent !== scene) o = o.parent;
      return o;
    },
    grass = g.scene.children.flatMap((c) => c.userData?.blades ?? []);
  await without('grass', (o) => grass.includes(o));
  await without('forest', (o) => o.isInstancedMesh && o.material.alphaToCoverage && !grass.includes(o));
  await without('traffic', (o) => top(o) === g.traffic.root);
  await without('people', (o) => o.isSkinnedMesh);
  await without('buildings', (o) => top(o) === scene.children.find((c) => c.userData?.city));
  await without('anything', () => true);
  await without('ground', (o) => top(o) === grass[0]?.parent);
  scene.traverse((o) => {
    if (o.isMesh) o.matrixAutoUpdate;
  });
  r.shadowMap.autoUpdate = false;
  out['no shadow pass'] = await time();
  r.shadowMap.autoUpdate = true;
  const s = post.main.samples;
  post.main.samples = 0;
  post.main.dispose();
  out['no antialias'] = await time();
  post.main.samples = s;
  post.main.dispose();
  const d = post.draw;
  post.draw = function (m, t) {
    if (m === this.mAO || m === this.mBlur) return;
    d.call(this, m, t);
  };
  out['no AO'] = await time();
  post.draw = d;
  out.again = await time();
  return out;
}
