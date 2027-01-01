/** The nearest ground to (x, z) with r metres of room around it, off the roads. Returns the place itself if there is none. */
export function freeGround(world, net, x, z, r) {
  for (let k = 0; k < 14; k++)
    for (let a = 0; a < Math.max(1, k * 6); a++) {
      const t = (a / Math.max(1, k * 6)) * Math.PI * 2,
        q = { x: x + Math.cos(t) * k * 0.7, z: z + Math.sin(t) * k * 0.7 };
      if (!world.blocked(q.x, q.z, r) && !net.onRoad(q.x, q.z, 0.3)) return q;
    }
  return { x, z };
}
