import { ZONES } from '../data/takeover.js';
import { AREAS, MALL_ID, HOTEL_ID } from '../data/places.js';
import { describe } from '../world/buildings.js';
import { HOLE, APRON, LOT } from '../world/garage.js';
import { WAYS, DECK, POOL, KIDS, LOWER, HALL, PLAY, BAR } from '../data/grounds.js';

const R = 470,
  K = 2.4; // metres covered each way, pixels per metre
const path = (g, pts, close = true) => {
  g.beginPath();
  pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
  if (close) g.closePath();
};

/** One pre-rendered base map shared by the minimap and the full map. */
export class CityMap {
  constructor(net, buildings) {
    this.net = net;
    const c = (this.base = document.createElement('canvas'));
    c.width = c.height = R * 2 * K;
    const g = c.getContext('2d');
    g.scale(K, K);
    g.translate(R, R);
    g.fillStyle = '#d8d3c4';
    g.fillRect(-R, -R, 2 * R, 2 * R);
    g.fillStyle = '#e8e2d2';
    path(g, AREAS.plaza);
    g.fill();
    g.setLineDash([5, 4]);
    g.lineWidth = 1;
    g.strokeStyle = '#a59b80';
    g.stroke();
    for (const a of [AREAS.courtyard, AREAS.park]) {
      g.fillStyle = '#b9cc97';
      path(g, a);
      g.fill();
      g.strokeStyle = '#7f9a58';
      g.stroke();
    }
    g.setLineDash([]);
    g.lineJoin = g.lineCap = 'round';
    // The garden of the residence
    for (const [half, pts] of WAYS) {
      path(g, pts, false);
      g.lineWidth = half * 2;
      g.strokeStyle = '#efe4cc';
      g.stroke();
    }
    const blob = (pts, color) => {
      path(g, pts);
      g.fillStyle = color;
      g.fill();
    };
    blob(DECK.pts, '#cdb091');
    for (const [x, z, r, c] of [
      [BAR.x, BAR.z, BAR.r, '#cdb091'],
      [BAR.x - 1, BAR.z, 3.6, '#8f5c3f'],
      [KIDS.x, KIDS.z, KIDS.r, '#58b3d6'],
    ]) {
      g.beginPath();
      g.arc(x, z, r, 0, 7);
      g.fillStyle = c;
      g.fill();
    }
    blob(POOL, '#58b3d6');
    for (const q of LOWER) blob(q.pts, '#7cc4d4');
    blob(HALL.pts, '#a5564c');
    g.fillStyle = '#d98a55';
    g.fillRect(PLAY.x - PLAY.w / 2, PLAY.z - PLAY.d / 2, PLAY.w, PLAY.d);
    for (const pass of [0, 1])
      for (const r of net.roads) {
        path(g, r.pts, false);
        g.lineWidth = r.w + (pass ? 0 : 2.4);
        g.strokeStyle = pass ? (r.cls === 'primary' ? '#fbe3a6' : '#ffffff') : '#b3ab97';
        g.stroke();
      }
    path(g, APRON);
    g.fillStyle = '#fff';
    g.fill();
    path(g, LOT);
    g.fill();
    path(g, HOLE);
    g.fillStyle = '#8fa9bd';
    g.fill();
    g.lineWidth = 0.6;
    g.strokeStyle = '#3f5a70';
    g.stroke();
    for (const b of buildings) {
      const d = describe(b);
      path(g, b.pts);
      g.fillStyle = b.id === MALL_ID ? '#cf6f55' : b.id === HOTEL_ID ? '#5f7f95' : d.kind === 'tower' ? '#c98f63' : '#a79d8c';
      g.fill();
      g.lineWidth = 0.8;
      g.strokeStyle = '#5a5348';
      g.stroke();
    }
  }
  mini(canvas, p, camYaw, target, extra = []) {
    const g = canvas.getContext('2d'),
      S = canvas.width,
      z = 1.55;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#d8d3c4';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S * 0.6);
    g.scale(z, z);
    g.rotate(camYaw - Math.PI);
    g.translate(-p.pos.x, -p.pos.z);
    g.drawImage(this.base, -R, -R, 2 * R, 2 * R);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const a = camYaw - Math.PI,
      toMini = (x, y) => {
        const dx = (x - p.pos.x) * z,
          dz = (y - p.pos.z) * z;
        return [S / 2 + dx * Math.cos(a) - dz * Math.sin(a), S * 0.6 + dx * Math.sin(a) + dz * Math.cos(a)];
      };
    const dot = (x, y, col, r, clampIt) => {
      let [u, v] = toMini(x, y);
      if (clampIt) {
        u = Math.min(S - 18, Math.max(18, u));
        v = Math.min(S - 18, Math.max(18, v));
      }
      g.beginPath();
      g.arc(u, v, r, 0, 7);
      g.fillStyle = col;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#fff';
      g.stroke();
    };
    for (const e of extra)
      if (e.R) {
        g.beginPath();
        g.arc(...toMini(e.x, e.z), e.R * z, 0, 7);
        g.fillStyle = 'rgba(229,48,31,.16)';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#e5301f';
        g.stroke();
      } else dot(e.x, e.z, e.color, e.big ? 13 : 8, !!e.big);
    if (target) dot(target.x, target.z, '#f2a541', 12, true);
    g.translate(S / 2, S * 0.6);
    g.rotate(camYaw - p.yaw);
    g.beginPath();
    g.moveTo(0, -17);
    g.lineTo(12, 13);
    g.lineTo(0, 7);
    g.lineTo(-12, 13);
    g.closePath();
    g.fillStyle = '#20262b';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#fff';
    g.stroke();
  }
  /** The map on the car's screen, the way ahead pointing up. box: where on the canvas; q: { pos, yaw, goal, route, night }. */
  car(g, { x, y, w, h }, { zoom = 2 }, q) {
    const cx = x + w / 2,
      cy = y + h * 0.66;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = '#d8d3c4';
    g.fillRect(x, y, w, h);
    g.translate(cx, cy);
    g.scale(zoom, zoom);
    g.rotate(q.yaw - Math.PI);
    g.translate(-q.pos.x, -q.pos.z);
    g.drawImage(this.base, -R, -R, 2 * R, 2 * R);
    if (q.night) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = '#4a5570';
      g.fillRect(q.pos.x - 400, q.pos.z - 400, 800, 800);
      g.globalCompositeOperation = 'source-over';
    }
    if (q.route) {
      path(g, q.route.pts, false);
      g.lineJoin = g.lineCap = 'round';
      for (const [wide, color] of [
        [7.5, '#1456c4'],
        [5, '#3f93ff'],
      ]) {
        g.lineWidth = wide;
        g.strokeStyle = color;
        g.stroke();
      }
    }
    g.restore();
    const ring = (u, v, r, color) => {
      g.beginPath();
      g.arc(u, v, r, 0, 7);
      g.fillStyle = color;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#fff';
      g.stroke();
    };
    if (q.goal) {
      const a = q.yaw - Math.PI,
        dx = (q.goal.x - q.pos.x) * zoom,
        dz = (q.goal.z - q.pos.z) * zoom;
      ring(
        Math.min(x + w - 20, Math.max(x + 20, cx + dx * Math.cos(a) - dz * Math.sin(a))),
        Math.min(y + h - 20, Math.max(y + 20, cy + dx * Math.sin(a) + dz * Math.cos(a))),
        11,
        '#ff3b30',
      );
    }
    ring(cx, cy, 17, '#2f7dff');
    g.beginPath();
    g.moveTo(cx, cy - 10);
    g.lineTo(cx + 7, cy + 8);
    g.lineTo(cx, cy + 4);
    g.lineTo(cx - 7, cy + 8);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
  }
  full(canvas, p, places, target, freed, blips, cars = []) {
    const V = 345,
      S = (canvas.width = canvas.height = 1300),
      k = S / (2 * V),
      g = canvas.getContext('2d');
    g.drawImage(this.base, (R - V) * K, (R - V) * K, 2 * V * K, 2 * V * K, 0, 0, S, S);
    g.setTransform(k, 0, 0, k, S / 2, S / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const label = (t, x, y, s, col = '#2b2722', rot = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.font = `700 ${s}px "Avenir Next",sans-serif`;
      g.lineWidth = s * 0.28;
      g.strokeStyle = 'rgba(255,252,242,.9)';
      g.strokeText(t, 0, 0);
      g.fillStyle = col;
      g.fillText(t, 0, 0);
      g.restore();
    };
    const seen = new Set();
    for (const r of this.net.roads) {
      if (!r.name || seen.has(r.name)) continue;
      const segs = this.net.roads
        .filter((q) => q.name === r.name)
        .flatMap((q) => q.pts.slice(1).map((b, i) => [q.pts[i], b]))
        .filter(([a, b]) => Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < 300)
        .sort((a, b) => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]));
      if (!segs.length) continue;
      seen.add(r.name);
      const [a, b] = segs[0];
      let t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (Math.abs(t) > Math.PI / 2) t += Math.PI;
      label(r.name, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 8.5, '#6b4b1c', t);
    }
    label('Brandium AVM', 92, -14, 12, '#7c2b1a', 0.9);
    label('Otel', 168, -48, 9, '#27424f');
    for (const [t, x, y] of [
      ['R1', -45, 43],
      ['R2', -105, -45],
      ['R3', -15, -38],
      ['R4', 10, 76],
    ])
      label(t, x, y, 9, '#5b3a2e');
    label('A Kapısı', -54, -98, 7, '#5b3a2e');
    label('Havuz', -59, -14, 7, '#0f4c6b');
    label('P', -9, 99, 11, '#1463a5');
    for (const q of Object.values(places)) {
      g.beginPath();
      g.arc(q.x, q.z, 3.6, 0, 7);
      g.fillStyle = '#f2a541';
      g.fill();
      g.lineWidth = 1.2;
      g.strokeStyle = '#4b3310';
      g.stroke();
    }
    for (const z of ZONES) {
      const ok = freed.includes(z.id);
      g.beginPath();
      g.arc(z.relay.x, z.relay.z, 30, 0, 7);
      g.fillStyle = ok ? 'rgba(18,181,150,.2)' : 'rgba(229,48,31,.17)';
      g.fill();
      g.beginPath();
      g.arc(z.relay.x, z.relay.z, 4.6, 0, 7);
      g.fillStyle = ok ? '#12b596' : '#e5301f';
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = '#20262b';
      g.stroke();
      label(z.name, z.relay.x, z.relay.z - 10, 8, ok ? '#0b6b59' : '#8f1c12');
    }
    for (const b of blips) {
      g.beginPath();
      g.arc(b.x, b.z, b.R ?? 2.6, 0, 7);
      g.fillStyle = b.R ? 'rgba(229,48,31,.22)' : b.color;
      g.fill();
      g.lineWidth = b.R ? 1.6 : 0.9;
      g.strokeStyle = b.R ? '#e5301f' : '#fff';
      g.stroke();
    }
    if (target) {
      g.beginPath();
      g.arc(target.x, target.z, 7, 0, 7);
      g.lineWidth = 2.6;
      g.strokeStyle = '#d97a00';
      g.stroke();
    }
    for (const car of cars) {
      g.save();
      g.translate(car.x, car.z);
      g.rotate(-car.yaw);
      g.fillStyle = '#fff';
      g.strokeStyle = '#1463a5';
      g.lineWidth = 1.8;
      g.beginPath();
      g.roundRect(-4.2, -8.5, 8.4, 17, 3);
      g.fill();
      g.stroke();
      g.fillStyle = '#1463a5';
      g.fillRect(-3, 1, 6, 3.4);
      g.fillRect(-3, -6.2, 6, 2.4);
      g.restore();
      g.beginPath();
      g.arc(car.x, car.z, 14, 0, 7);
      g.lineWidth = 1.8;
      g.strokeStyle = '#1463a5';
      g.stroke();
      label(`${car.name}, ${car.plate}`, car.x, car.z + 21, 9, '#0e4a7d');
    }
    g.save();
    g.translate(p.pos.x, p.pos.z);
    g.rotate(Math.PI - p.yaw);
    g.beginPath();
    g.moveTo(0, -8);
    g.lineTo(5.5, 6);
    g.lineTo(0, 3);
    g.lineTo(-5.5, 6);
    g.closePath();
    g.fillStyle = '#20262b';
    g.fill();
    g.lineWidth = 1.4;
    g.strokeStyle = '#fff';
    g.stroke();
    g.restore();
    label('K ↑', V - 22, -V + 18, 12);
    g.fillStyle = '#20262b';
    g.fillRect(-V + 14, V - 16, 100, 2.4);
    label('100 m', -V + 64, V - 24, 9);
  }
}
