const drivable = (r) => r.cls !== 'living_street',
  EVERY = 1.5, // seconds between two searches
  AGAINST = 9; // how much longer a metre against a one-way street counts: only where there is no other way

/** Finds the way along the streets for the car's screen. One-way streets are kept to wherever the map allows it. */
export class Navi {
  constructor(net) {
    this.net = net;
    this.nodes = net.graph();
    for (const [k, { out }] of [...this.nodes])
      for (const o of out) if (o.road.oneway && !o.wrong) this.nodes.get(o.to).out.push({ to: k, road: o.road, wrong: true });
    this.t = 0;
    this.route = null; // { pts: [[x, z], …], metres, turn }
  }
  /** to: { x, z } or nothing. */
  update(dt, from, to) {
    this.t -= dt;
    if (!to) return void (this.route = null);
    if (this.t > 0 && this.to?.x === to.x && this.to?.z === to.z) return;
    this.t = EVERY;
    this.to = { x: to.x, z: to.z };
    this.route = this.find(from, to);
  }
  /** Ends of the nearest street that can be driven to (out) or come from (in), with the metres to them. */
  ends(q, out) {
    const n = this.net.nearest(q.x, q.z, drivable, 4);
    if (!n) return null;
    const { ax, az, bx, bz } = n.seg,
      a = { k: `${ax},${az}`, d: Math.hypot(ax - n.x, az - n.z) },
      b = { k: `${bx},${bz}`, d: Math.hypot(bx - n.x, bz - n.z) };
    if (n.road.oneway) (out ? a : b).d *= AGAINST;
    return { at: n, list: [a, b].filter((e) => this.nodes.has(e.k)) };
  }
  find(from, to) {
    const s = this.ends(from, true),
      e = this.ends(to, false);
    if (!s || !e) return null;
    const first = [s.at.x, s.at.z],
      last = [e.at.x, e.at.z],
      here = [from.x, from.z],
      there = [to.x, to.z];
    if (s.at.seg === e.at.seg) return this.describe([here, first, last, there]);
    const far = new Map(s.list.map((q) => [q.k, q.d])),
      back = new Map(),
      done = new Set();
    for (;;) {
      let k = null,
        d = Infinity;
      for (const [q, v] of far) if (!done.has(q) && v < d) [k, d] = [q, v];
      if (k === null) break;
      done.add(k);
      const { p, out } = this.nodes.get(k);
      for (const { to: o, wrong } of out) {
        const q = this.nodes.get(o).p,
          v = d + Math.hypot(q[0] - p[0], q[1] - p[1]) * (wrong ? AGAINST : 1);
        if (v < (far.get(o) ?? Infinity)) {
          far.set(o, v);
          back.set(o, k);
        }
      }
    }
    const end = e.list.filter((q) => done.has(q.k)).sort((a, b) => far.get(a.k) + a.d - far.get(b.k) - b.d)[0];
    if (!end) return null;
    const pts = [last, there];
    for (let k = end.k; k; k = back.get(k)) pts.unshift(this.nodes.get(k).p);
    return this.describe([here, first, ...pts]);
  }
  /** Adds the length and the next corner: { side: 'sağa' | 'sola', metres, name }. */
  describe(pts) {
    let metres = 0,
      turn = null;
    for (let i = 1; i < pts.length; i++) {
      const [a, b, d] = [pts[i - 1], pts[i], pts[i + 1]],
        u = [b[0] - a[0], b[1] - a[1]];
      metres += Math.hypot(...u);
      if (turn || !d || i === 1) continue; // the first piece only leads from the car to the middle of the street
      const v = [d[0] - b[0], d[1] - b[1]],
        bend = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]); // z points south, so a right turn is positive
      if (Math.abs(bend) > 0.6 && Math.hypot(...u) > 0.5 && metres > 4)
        turn = {
          side: bend > 0 ? 'sağa' : 'sola',
          metres,
          name: this.net.nearest((b[0] + d[0]) / 2, (b[1] + d[1]) / 2, drivable)?.road.name ?? '',
        };
    }
    return { pts, metres, turn };
  }
}
