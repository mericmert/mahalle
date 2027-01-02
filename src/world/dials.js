import * as THREE from 'three';

const W = 768,
  H = 160;

/**
 * The lit displays in front of the driver: speed and petrol on the left, clock and radio on the right.
 * wide: one long panel for both, as in the Mercedes; otherwise one behind the wheel and one in the middle of the dashboard.
 * Drawn only when something on them has changed.
 */
export class Dials {
  constructor(wide) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    this.g = c.getContext('2d');
    this.map = new THREE.CanvasTexture(c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.MeshBasicMaterial({ map: this.map }),
      panel = (w, h, u0, u1, [x, y, z], tilt) => {
        const q = new THREE.PlaneGeometry(w, h),
          { uv } = q.attributes;
        for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + (u1 - u0) * uv.getX(i));
        const m = new THREE.Mesh(q, glow);
        m.position.set(x, y, z);
        m.rotation.set(tilt, Math.PI, 0, 'YXZ');
        return m;
      };
    this.parts = wide
      ? [panel(0.62, 0.129, 0, 1, [0.17, 0.972, 0.486], -0.12)]
      : [panel(0.24, 0.1, 0, 0.5, [0.36, 0.962, 0.5], -0.25), panel(0.225, 0.094, 0.5, 1, [0, 0.906, 0.5215], -0.18)];
    this.show({ kmh: 0, fuel: 0.5, clock: '', radio: '' });
  }
  /** kmh: whole number; fuel: 0..1; clock and radio: texts. */
  show({ kmh, fuel, clock, radio }) {
    const sig = `${kmh}|${Math.round(fuel * 40)}|${clock}|${radio}`;
    if (sig === this.sig) return;
    this.sig = sig;
    const { g } = this,
      font = (px, weight = 600) => (g.font = `${weight} ${px}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`);
    g.fillStyle = '#070b10';
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    // Speed, with a bar that fills up
    g.textAlign = 'right';
    g.fillStyle = '#f3f7fb';
    font(92, 700);
    g.fillText(String(kmh), 214, 72);
    g.textAlign = 'left';
    g.fillStyle = '#8fa3b5';
    font(24);
    g.fillText('km/sa', 226, 92);
    for (let i = 0; i < 20; i++) {
      g.fillStyle = i < kmh / 5 ? (i > 15 ? '#ff5a45' : '#37b6e6') : '#1b2833';
      g.fillRect(28 + i * 16.4, 128, 12, 14);
    }
    g.fillStyle = '#1b2833';
    g.fillRect(338, 24, 14, 92);
    g.fillStyle = fuel < 0.13 ? '#ff5a45' : '#f2c14e';
    g.fillRect(338, 24 + 92 * (1 - fuel), 14, 92 * fuel);
    // Radio and clock
    g.fillStyle = '#0e1a25';
    g.fillRect(W / 2 + 8, 0, W / 2 - 8, H);
    g.fillStyle = '#8fa3b5';
    font(24);
    g.fillText('Radyo', 416, 32);
    g.textAlign = 'right';
    g.fillText(clock, W - 26, 32);
    g.textAlign = 'left';
    g.fillStyle = '#f3f7fb';
    font(44, 700);
    g.fillText(radio, 416, 92, W / 2 - 60);
    this.map.needsUpdate = true;
  }
}
