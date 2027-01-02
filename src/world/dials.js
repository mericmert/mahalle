import * as THREE from 'three';
import { HANDHELD } from '../core/device.js';
import { drawCarPlay } from '../ui/carplay.js';

const PI = Math.PI,
  F = '"Segoe UI","Helvetica Neue",Arial,sans-serif',
  GEARS = [0, 16, 33, 52, 76, 105, 400]; // km/h where the next one comes in
const IDLE = { kmh: 0, back: false, fuel: 0.5, clock: '', radio: null, radioState: '', page: 0, night: 0, street: '', beat: 0, map: () => {} };

function screen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { w, h, g: c.getContext('2d'), map, material: new THREE.MeshBasicMaterial({ map }), next: 0, sig: '' };
}

/** The lit displays: `cluster` behind the steering wheel and `centre` with CarPlay. cabin.js puts them in their place. */
export class Dials {
  constructor(type) {
    this.type = type;
    this.cluster = screen(672, 256);
    this.centre = screen(type === 'merc' ? 1068 : 708, 400);
    this.show(IDLE);
  }
  dim(night) {
    for (const s of [this.cluster, this.centre]) s.material.color.setScalar(1 - night * 0.35);
  }
  /**
   * Redraws what has changed, a few times a second and seldom while nobody looks (close: the camera is in the car).
   * For d see IDLE and carplay.js; kmh is a whole number, fuel 0..1.
   */
  show(d, close = true) {
    const now = performance.now(),
      due = (s, sig, pause) => {
        if (sig === s.sig || (now < s.next && s.sig !== '')) return false;
        s.sig = sig;
        s.next = now + (close ? pause : 1200);
        return true;
      },
      slow = HANDHELD ? 2 : 1;
    if (due(this.cluster, `${d.kmh}|${d.back}|${Math.round(d.fuel * 40)}|${d.clock}`, 70 * slow)) {
      this.drawCluster(d);
      this.cluster.map.needsUpdate = true;
    }
    const press = `${d.page}|${d.radio}|${d.radioState}`,
      k = this.centre;
    if (press !== this.press) k.next = 0; // a button must answer at once
    this.press = press;
    const moving = d.page === 3 || (d.page === 2 && d.radioState !== 'on') ? '' : (d.beat * 8) | 0;
    if (due(k, `${press}|${d.clock}|${d.night > 0.5}|${moving}`, 140 * slow)) {
      k.g.setTransform(1, 0, 0, 1, 0, 0);
      drawCarPlay(k.g, k.w, { ...d, night: d.night > 0.5 });
      k.map.needsUpdate = true;
    }
  }
  drawCluster(d) {
    const { g, w, h } = this.cluster,
      merc = this.type === 'merc',
      hue = merc ? '#49b6ff' : '#e8eef5',
      i = Math.max(1, GEARS.findIndex((v) => v > d.kmh)),
      share = d.kmh ? (d.kmh - GEARS[i - 1]) / (GEARS[i] - GEARS[i - 1]) : 0,
      rpm = 0.8 + (d.kmh ? 0.7 + share * 2.1 : 0),
      put = (s, x, y, px, color, weight = 600) => {
        g.font = `${weight} ${px}px ${F}`;
        g.fillStyle = color;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(s, x, y);
      };
    g.fillStyle = '#04070b';
    g.fillRect(0, 0, w, h);
    const back = g.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, merc ? '#0a2b4a' : '#10151c');
    back.addColorStop(1, '#04070b');
    g.fillStyle = back;
    g.fillRect(w * 0.3, 0, w * 0.4, h);
    /** Round gauge from lower left to lower right. */
    const gauge = (x, v, max, step, label, red) => {
      const y = 130,
        R = 108,
        a = (q) => PI * 0.78 + (q / max) * PI * 1.44;
      const k = g.createRadialGradient(x, y, 20, x, y, R);
      k.addColorStop(0, '#05080c');
      k.addColorStop(0.75, '#070c12');
      k.addColorStop(1, merc ? '#12456e' : '#1b2530');
      g.fillStyle = k;
      g.beginPath();
      g.arc(x, y, R, 0, 7);
      g.fill();
      g.lineWidth = 7;
      g.strokeStyle = '#22303d';
      g.beginPath();
      g.arc(x, y, R - 5, a(0), a(max));
      g.stroke();
      g.strokeStyle = merc ? '#2f9dff' : '#3f8cff';
      g.beginPath();
      g.arc(x, y, R - 5, a(0), a(Math.min(v, max)) + 0.001);
      g.stroke();
      for (let q = 0; q <= max; q += step / 2) {
        const big = q % step === 0,
          c = Math.cos(a(q)),
          s = Math.sin(a(q));
        g.strokeStyle = red && q >= red ? '#ff4332' : hue;
        g.lineWidth = big ? 3.4 : 1.8;
        g.beginPath();
        g.moveTo(x + c * (R - 11), y + s * (R - 11));
        g.lineTo(x + c * (R - (big ? 24 : 18)), y + s * (R - (big ? 24 : 18)));
        g.stroke();
        if (big) put(String(q), x + c * (R - 39), y + s * (R - 39), 16, '#dfe7ef');
      }
      const c = Math.cos(a(Math.min(v, max))),
        s = Math.sin(a(Math.min(v, max)));
      g.strokeStyle = '#ff4a35';
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + c * 42, y + s * 42);
      g.lineTo(x + c * (R - 13), y + s * (R - 13));
      g.stroke();
      g.lineCap = 'butt';
      put(label, x, y + 72, 15, '#8fa3b5');
    };
    const speed = merc ? 118 : w - 118,
      turns = w - speed;
    gauge(speed, d.kmh, 240, 40, 'km/sa');
    gauge(turns, rpm, 8, 1, '1/dak x1000', 6);
    put(d.kmh ? (d.back ? 'R' : `D${i}`) : 'P', turns, 130, 40, '#fff', 700);
    put(d.clock, w / 2, 26, 21, '#dfe7ef');
    put(String(d.kmh), w / 2, 108, 92, '#fff', 700);
    put('km/sa', w / 2, 164, 20, '#8fa3b5');
    // Petrol
    const low = d.fuel < 0.13;
    put(`${Math.round(d.fuel * 40)} L`, w / 2, 232, 18, low ? '#ff5a45' : '#dfe7ef');
    g.fillStyle = '#22303d';
    g.fillRect(w / 2 - 75, 204, 150, 9);
    g.fillStyle = low ? '#ff5a45' : '#f2c14e';
    g.fillRect(w / 2 - 75, 204, 150 * d.fuel, 9);
  }
}
