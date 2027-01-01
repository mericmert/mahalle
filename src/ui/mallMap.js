import {
  ORIGIN as O,
  UNITS,
  KIOSK,
  LIFT,
  LANE,
  HALL,
  DOOR,
  SCREENS,
  EAST,
  TABLES,
  westHole,
  unitAt,
  floorOf,
} from '../world/mallPlan.js';

const poly = (g, pts) => {
  g.beginPath();
  pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
  g.closePath();
};
/** The plan of one floor in local metres. names: write the shops' names. */
function plan(g, f, mine, names) {
  g.fillStyle = '#efe9dc';
  g.fillRect(-HALL.x - 8, -HALL.z - 7, 2 * HALL.x + 16, 2 * HALL.z + 14);
  for (const u of UNITS) {
    if (u.f !== f || u.kind === 'window') continue;
    const c = [
      [-u.w / 2, 0],
      [u.w / 2, 0],
      [u.w / 2, -u.d],
      [-u.w / 2, -u.d],
    ].map(([x, z]) => unitAt(u, x, z));
    poly(
      g,
      c.map((q) => [q.x, q.z]),
    );
    g.fillStyle = u.empty ? '#d5cdbc' : u.menu ? '#f0b46a' : '#bcd0cf';
    g.fill();
    g.lineWidth = 0.15;
    g.strokeStyle = '#5a5348';
    g.stroke();
  }
  if (f > -1)
    for (const pts of [westHole(f), EAST]) {
      poly(g, pts);
      g.fillStyle = '#c9c0ac';
      g.fill();
      g.lineWidth = 0.3;
      g.strokeStyle = '#8f8570';
      g.stroke();
    }
  g.fillStyle = '#7d8082';
  g.fillRect(LANE.x0, -LANE.z, LANE.x1 - LANE.x0, 2 * LANE.z);
  g.fillStyle = '#1463a5';
  g.fillRect(LIFT.x0, -LIFT.z, LIFT.x1 - LIFT.x0, 2 * LIFT.z);
  g.fillStyle = '#a79d8c';
  if (f === 2) for (const t of TABLES) g.fillRect(t.x - 0.75, t.z - 0.4, 1.5, 0.8);
  for (const k of KIOSK) if (k.f === f) g.fillRect(k.x - 1.5, k.z - 1.2, 3, 2.4);
  for (const q of SCREENS)
    if (q.f === f) {
      g.beginPath();
      g.arc(q.x, q.z, 0.8, 0, 7);
      g.fillStyle = mine.includes(q.id) ? '#12b596' : '#e5301f';
      g.fill();
    }
  if (f === 0) {
    g.fillStyle = '#0f8a4a';
    g.fillRect(DOOR.x - 1, -DOOR.half, 1, 2 * DOOR.half);
  }
  if (!names) return;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  shopsOn(f).forEach((u, i) => {
    const c = unitAt(u, 0, -u.d / 2);
    g.font = '700 2.1px "Avenir Next",sans-serif';
    g.fillStyle = '#20262b';
    g.fillText(String(i + 1), c.x, c.z);
  });
  const word = (t, x, z, c = '#fff', s = 1.9) => {
    g.font = `700 ${s}px "Avenir Next",sans-serif`;
    g.fillStyle = c;
    g.fillText(t, x, z);
  };
  word('Merdiven', (LANE.x0 + LANE.x1) / 2, 0);
  word('Asansör', (LIFT.x0 + LIFT.x1) / 2, -2.6, '#1463a5');
  if (f === 0) word('Çıkış', DOOR.x - 4.4, 0, '#0f8a4a');
}
function arrow(g, s) {
  g.beginPath();
  g.moveTo(0, -1.7 * s);
  g.lineTo(1.2 * s, 1.3 * s);
  g.lineTo(0, 0.7 * s);
  g.lineTo(-1.2 * s, 1.3 * s);
  g.closePath();
  g.fillStyle = '#20262b';
  g.fill();
  g.lineWidth = 0.3 * s;
  g.strokeStyle = '#fff';
  g.stroke();
}
export function mallMini(canvas, p, camYaw, mine) {
  const g = canvas.getContext('2d'),
    S = canvas.width,
    k = S / 44;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#d8d3c4';
  g.fillRect(0, 0, S, S);
  g.translate(S / 2, S * 0.6);
  g.scale(k, k);
  g.rotate(camYaw - Math.PI);
  g.translate(-(p.pos.x - O.x), -(p.pos.z - O.z));
  plan(g, floorOf(p.pos.y - O.y), mine, false);
  g.translate(p.pos.x - O.x, p.pos.z - O.z);
  g.rotate(Math.PI - p.yaw);
  arrow(g, 1);
}
/** The numbered shops of floor f, in the order of their numbers. */
export const shopsOn = (f) => UNITS.filter((u) => u.f === f && !u.empty && u.name);
/** One floor, large, with the shops numbered as in the list beside it. */
export function mallFull(canvas, p, mine, f) {
  const W = (canvas.width = 1500),
    H = (canvas.height = 760),
    g = canvas.getContext('2d'),
    k = W / 90;
  g.fillStyle = '#d8d3c4';
  g.fillRect(0, 0, W, H);
  g.setTransform(k, 0, 0, k, W / 2, H / 2);
  plan(g, f, mine, true);
  if (floorOf(p.pos.y - O.y) === f) {
    g.translate(p.pos.x - O.x, p.pos.z - O.z);
    g.rotate(Math.PI - p.yaw);
    arrow(g, 1.5);
  }
}
