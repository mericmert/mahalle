/**
 * Pictures of one step cycle side by side, over the game: (await import('/tests/gait.js')).strip()
 *   strip(speed, side, poses)   side: 1.57 from the left, 3.14 from behind, 0 from the front
 */
export async function strip(v = 6.4, side = 1.57, n = 8, at = [-44, 112, 1.2], look = [3, 1.05]) {
  const g = window.__game,
    p = g.player,
    h = p.h,
    view = document.querySelector('#view'),
    W = 260,
    H = 470,
    out = document.createElement('canvas'),
    per = Math.ceil(n / 2);
  if (g.mode === 'title') document.querySelector('.titlebox .acts button').click();
  out.width = W * per;
  out.height = H * 2;
  const c = out.getContext('2d');
  p.teleport(...at);
  g.step(0.1);
  const a = p.yaw + side,
    [dist, eye] = look;
  window.VIEW = [
    [p.pos.x + Math.sin(a) * dist, p.pos.y + eye, p.pos.z + Math.cos(a) * dist],
    [p.pos.x, p.pos.y + 0.9, p.pos.z],
    42,
  ];
  for (let i = 0; i < 90; i++) h.animate(1 / 60, v);
  for (let i = 0; i < n; i++) {
    const cycle = () => (((h.phase / (2 * Math.PI)) % 1) + 1) % 1;
    for (let k = 0; k < 900 && Math.abs(cycle() - i / n) > 0.008; k++) h.animate(1 / 300, v);
    h.animate = () => false; // hold this pose while the picture is drawn
    g.step(1 / 60);
    const k = view.height / H;
    c.drawImage(view, (view.width - W * k) / 2, 0, W * k, view.height, (i % per) * W, Math.floor(i / per) * H, W, H);
    delete h.animate;
  }
  window.VIEW = null;
  document.querySelector('#strip')?.remove();
  out.id = 'strip';
  out.style.cssText = 'position:fixed;left:0;top:0;max-width:100%;max-height:100%;z-index:9999';
  document.body.append(out);
}
