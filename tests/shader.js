/** Which part of the picture costs the most, by switching pieces of the materials off one at a time. */
import * as THREE from 'three';
export async function shader(x = 30, z = 134, yaw = 0.3, n = 24) {
  const g = window.__game,
    { renderer: r, scene, player: p, post } = g,
    gl = r.getContext(),
    px = new Uint8Array(4),
    out = {};
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  g.state.hour = 12;
  g.hold(1);
  p.teleport(x, z, yaw);
  g.cam.yaw = yaw;
  g.step(1);
  const time = async () => {
    const t = [];
    for (let i = 0; i < 4; i++) {
      const a = performance.now();
      for (let j = 0; j < n; j++) g.step(0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      t.push((performance.now() - a) / n);
      await new Promise((q) => setTimeout(q));
    }
    return +Math.min(...t).toFixed(2);
  };
  const mats = new Set();
  scene.traverse((o) => {
    if (o.isMesh) for (const m of [o.material].flat()) if (m.isMeshStandardMaterial) mats.add(m);
  });
  const all = [...mats];
  await time();
  out.all = await time();
  const trial = async (name, on, off) => {
    on();
    g.step(0);
    await time();
    out[name] = await time();
    off();
    g.step(0);
  };
  const tex = new Set();
  for (const m of all) for (const v of Object.values(m)) if (v?.isTexture) tex.add(v);
  const an = new Map([...tex].map((t) => [t, t.anisotropy]));
  out.anisotropies = [...new Set(an.values())].join();
  const setAn = (f) => {
    for (const t of tex) {
      t.anisotropy = f(t);
      if (t.image && t.isTexture && !t.isRenderTargetTexture) {
        const q = r.properties?.get(t)?.__webglTexture;
        if (q) {
          const e = gl.getExtension('EXT_texture_filter_anisotropic');
          gl.bindTexture(gl.TEXTURE_2D, q);
          gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, f(t));
          r.resetState();
        }
      }
    }
  };
  await trial(
    'anisotropy 2',
    () => setAn((t) => Math.min(2, an.get(t))),
    () => setAn((t) => an.get(t)),
  );
  await trial(
    'no received shadows',
    () =>
      scene.traverse((o) => {
        if (o.receiveShadow) {
          o.receiveShadow = false;
          o.userData.rs = 1;
        }
      }),
    () =>
      scene.traverse((o) => {
        if (o.userData.rs) o.receiveShadow = true;
      }),
  );
  const type = r.shadowMap.type;
  await trial(
    'plain PCF',
    () => {
      r.shadowMap.type = THREE.PCFShadowMap;
      all.forEach((m) => {
        m.needsUpdate = true;
      });
    },
    () => {
      r.shadowMap.type = type;
      all.forEach((m) => {
        m.needsUpdate = true;
      });
    },
  );
  const nm = new Map(all.map((m) => [m, m.normalMap]));
  await trial(
    'no normal maps',
    () =>
      all.forEach((m) => {
        m.normalMap = null;
        m.needsUpdate = true;
      }),
    () =>
      all.forEach((m) => {
        m.normalMap = nm.get(m);
        m.needsUpdate = true;
      }),
  );
  const env = scene.environment;
  await trial(
    'no reflections',
    () => {
      scene.environment = null;
      all.forEach((m) => {
        m.needsUpdate = true;
      });
    },
    () => {
      scene.environment = env;
      all.forEach((m) => {
        m.needsUpdate = true;
      });
    },
  );
  const lights = [];
  scene.traverse((o) => {
    if (o.isPointLight || o.isSpotLight) lights.push(o);
  });
  out.lights = lights.map((l) => l.type[0] + l.intensity.toFixed(1)).join(' ');
  const par = lights.map((l) => l.parent);
  await trial(
    'no lamps',
    () => lights.forEach((l) => l.removeFromParent()),
    () => lights.forEach((l, i) => par[i].add(l)),
  );
  for (const s of [2, 0])
    await trial(
      `samples ${s}`,
      () => post.smooth(s),
      () => post.smooth(4),
    );
  out.again = await time();
  return out;
}
