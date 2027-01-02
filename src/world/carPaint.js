import * as THREE from 'three';
import { fit, once } from '../core/device.js';
import { text, SANS, COND } from './signs.js';

// ---- Elevations. Drawn in metres: side is (z, y), front and rear are (x, y). ----
export const H0 = 0.1,
  HY = 1.5;
export class Sheet {
  constructor(u0, u1, px, top = HY) {
    this.u0 = u0;
    this.u1 = u1;
    this.px = px;
    this.top = top;
    this.w = Math.round((u1 - u0) * px);
    this.h = Math.round((top - H0) * px);
    this.a = this.ctx('#ffffff');
    this.d = this.ctx('rgb(0,0,128)');
  }
  ctx(fill) {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const g = c.getContext('2d');
    g.fillStyle = fill;
    g.fillRect(0, 0, this.w, this.h);
    g.setTransform(this.px, 0, 0, -this.px, -this.u0 * this.px, this.top * this.px);
    g.lineJoin = g.lineCap = 'round';
    return g;
  }
  path(g, pts, close = true) {
    g.beginPath();
    if (typeof pts === 'function') pts(g);
    else pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
  }
  /** kind: 0 paint, 64 lamp, 128 chrome, 192 gloss black, 255 matte plastic */
  fill(pts, color, kind, lift = 128) {
    this.path(this.a, pts);
    this.a.fillStyle = color;
    this.a.fill();
    this.path(this.d, pts);
    this.d.fillStyle = `rgb(0,${kind},${lift})`;
    this.d.fill();
  }
  glass(pts) {
    this.path(this.a, pts);
    this.a.fillStyle = '#0b0e10';
    this.a.fill();
    this.path(this.d, pts);
    this.d.fillStyle = 'rgb(255,192,128)';
    this.d.fill();
  }
  line(pts, w, color, kind, lift = 128) {
    for (const [g, c] of [
      [this.a, color],
      [this.d, `rgb(0,${kind},${lift})`],
    ]) {
      this.path(g, pts, false);
      g.lineWidth = w;
      g.strokeStyle = c;
      g.stroke();
    }
  }
  /** Panel gap: a dark groove in the paint. */
  gap(pts, w = 0.005) {
    this.path(this.a, pts, false);
    this.a.lineWidth = w * 2.2;
    this.a.strokeStyle = 'rgba(70,72,76,.35)';
    this.a.stroke();
    this.a.lineWidth = w;
    this.a.strokeStyle = '#1a1b1d';
    this.a.stroke();
    this.path(this.d, pts, false);
    this.d.globalCompositeOperation = 'source-over';
    this.d.lineWidth = w * 2;
    this.d.strokeStyle = 'rgba(0,0,40,.9)';
    this.d.stroke();
  }
  /** Pressed crease: height rises towards the line on one side and falls away sharply on the other. */
  crease(pts, depth = 1, width = 0.05, up = 1) {
    const g = this.d;
    for (let i = 22; i >= 0; i--) {
      const t = i / 22;
      this.path(
        g,
        pts.map(([x, y]) => [x, y + up * t * width]),
        false,
      );
      g.lineWidth = width / 16;
      g.strokeStyle = `rgb(0,0,${Math.round(128 + 42 * depth * (1 - t) ** 1.5)})`;
      g.stroke();
    }
  }
  write(s, x, y, size, color, kind, font = SANS, o = {}) {
    for (const [g, c] of [
      [this.a, color],
      [this.d, `rgb(0,${kind},150)`],
    ]) {
      g.save();
      g.translate(x, y);
      g.scale(size / 100, -size / 100);
      text(g, s, 0, 0, 100, c, font, o);
      g.restore();
    }
  }
  tex() {
    const t = [this.a, this.d].map((g, i) => {
      const q = once(new THREE.CanvasTexture(fit(g.canvas)));
      q.anisotropy = 8;
      if (!i) q.colorSpace = THREE.SRGBColorSpace;
      return q;
    });
    return t;
  }
}
export const both = (fn) => {
  fn(1);
  fn(-1);
};
export const flip = (s, pts) => pts.map(([x, y]) => [x * s, y]);

/** VW roundel: ring, V over W. */
function roundel(sh, x, y, r, kind = 128) {
  const disc = (q) => (g) => g.arc(x, y, q, 0, 7);
  sh.fill(disc(r * 1.06), '#0c0d0f', 192);
  sh.fill(disc(r), '#e9ecee', kind, 190);
  sh.fill(disc(r * 0.88), '#101215', 192, 128);
  const L = (p) =>
    sh.line(
      p.map(([a, b]) => [x + a * r, y + b * r]),
      r * 0.125,
      '#e9ecee',
      kind,
      190,
    );
  L([
    [-0.34, 0.76],
    [0, 0.08],
    [0.34, 0.76],
  ]);
  L([
    [-0.74, 0.36],
    [-0.34, -0.74],
    [0, -0.02],
    [0.34, -0.74],
    [0.74, 0.36],
  ]);
}
export function plate(sh, x, y, s) {
  sh.fill(
    [
      [x - 0.265, y - 0.06],
      [x + 0.265, y - 0.06],
      [x + 0.265, y + 0.06],
      [x - 0.265, y + 0.06],
    ],
    '#15171a',
    255,
  );
  sh.fill(
    [
      [x - 0.258, y - 0.054],
      [x + 0.258, y - 0.054],
      [x + 0.258, y + 0.054],
      [x - 0.258, y + 0.054],
    ],
    '#f4f4f0',
    192,
  );
  sh.fill(
    [
      [x - 0.258, y - 0.054],
      [x - 0.216, y - 0.054],
      [x - 0.216, y + 0.054],
      [x - 0.258, y + 0.054],
    ],
    '#1b3f9c',
    192,
  );
  sh.write('TR', x - 0.237, y - 0.034, 0.024, '#fff', 192);
  sh.write(s, x + 0.02, y, 0.094, '#111', 192, COND, { max: 420, spacing: '3px' });
}

export function drawPolo(px) {
  const side = new Sheet(-2.1, 2.1, px),
    front = new Sheet(-0.95, 0.95, px * 1.05),
    rear = new Sheet(-0.95, 0.95, px * 1.05);
  {
    // ---- Side ----
    const s = side;
    s.fill(
      [
        [2.1, 0.1],
        [2.1, 0.235],
        [1.6, 0.235],
        [1.6, 0.2],
        [-1.66, 0.2],
        [-1.7, 0.255],
        [-2.1, 0.3],
        [-2.1, 0.1],
      ],
      '#17191b',
      255,
    );
    s.crease(
      [
        [1.02, 0.79],
        [0.7, 0.806],
        [-0.2, 0.826],
        [-1.1, 0.852],
        [-1.62, 0.875],
      ],
      1,
      0.05,
      1,
    );
    s.crease(
      [
        [0.78, 0.345],
        [0.1, 0.36],
        [-0.8, 0.385],
      ],
      -0.9,
      0.06,
      1,
    );
    s.crease(
      [
        [1.1, 0.262],
        [-1.05, 0.262],
      ],
      0.5,
      0.03,
      -1,
    );
    s.line(
      [
        [0.86, 0.9265],
        [0.2, 0.944],
        [-0.9, 0.975],
        [-1.42, 1.0],
      ],
      0.006,
      '#d9dbdc',
      0,
      150,
    );
    const dlo = (g) => {
      g.moveTo(0.885, 0.94);
      g.quadraticCurveTo(0.55, 1.19, 0.235, 1.325);
      g.quadraticCurveTo(-0.02, 1.392, -0.4, 1.392);
      g.quadraticCurveTo(-0.85, 1.388, -1.16, 1.338);
      g.quadraticCurveTo(-1.26, 1.318, -1.31, 1.25);
      g.lineTo(-1.455, 1.085);
      g.quadraticCurveTo(-1.48, 1.03, -1.43, 1.008);
      g.lineTo(-0.3, 0.965);
      g.closePath();
    };
    s.fill(dlo, '#0d0e10', 192);
    s.glass((g) => {
      g.moveTo(0.66, 0.967);
      g.quadraticCurveTo(0.44, 1.19, 0.17, 1.318);
      g.quadraticCurveTo(-0.02, 1.367, -0.19, 1.37);
      g.lineTo(-0.215, 0.98);
      g.closePath();
    });
    s.glass((g) => {
      g.moveTo(-0.315, 0.985);
      g.lineTo(-0.285, 1.372);
      g.quadraticCurveTo(-0.7, 1.372, -1.01, 1.338);
      g.lineTo(-1.1, 1.012);
      g.closePath();
    });
    s.glass((g) => {
      g.moveTo(-1.135, 1.014);
      g.lineTo(-1.048, 1.332);
      g.quadraticCurveTo(-1.2, 1.312, -1.262, 1.25);
      g.lineTo(-1.42, 1.075);
      g.quadraticCurveTo(-1.44, 1.035, -1.4, 1.025);
      g.closePath();
    });
    s.gap([
      [0.86, 0.93],
      [0.872, 0.8],
      [0.845, 0.5],
      [0.8, 0.25],
    ]);
    s.gap([
      [-0.262, 0.955],
      [-0.268, 0.7],
      [-0.245, 0.25],
    ]);
    s.gap([
      [0.8, 0.25],
      [-0.245, 0.25],
      [-0.86, 0.25],
    ]);
    s.gap((g) => {
      g.moveTo(-0.86, 0.25);
      g.quadraticCurveTo(-0.93, 0.47, -1.06, 0.62);
      g.quadraticCurveTo(-1.16, 0.77, -1.17, 0.985);
    });
    s.gap([
      [1.6, 0.545],
      [1.68, 0.6],
      [1.74, 0.665],
    ]);
    s.gap([
      [-1.67, 0.56],
      [-1.72, 0.64],
      [-1.78, 0.672],
    ]);
    s.gap((g) => {
      g.arc(-1.38, 0.8, 0.072, 0, 7);
    }, 0.003);
    for (const z of [-0.115, -1.0]) {
      s.fill((g) => g.ellipse(z, 0.805 + (z < -0.5 ? 0.035 : 0), 0.095, 0.032, 0.02, 0, 7), '#cfd1d3', 0, 92);
    }
    const lamp = [
      [1.99, 0.628],
      [1.9, 0.62],
      [1.62, 0.655],
      [1.395, 0.752],
      [1.44, 0.772],
      [1.64, 0.755],
      [1.86, 0.715],
      [1.99, 0.7],
    ];
    s.fill(lamp, '#1b1f23', 64);
    s.line(
      [
        [1.95, 0.64],
        [1.72, 0.66],
        [1.5, 0.735],
      ],
      0.011,
      '#f6f8ff',
      64,
    );
    s.fill((g) => g.ellipse(1.7, 0.705, 0.07, 0.03, 0.16, 0, 7), '#8d99a3', 64);
    s.line([...lamp, lamp[0]], 0.006, '#0a0b0c', 192);
    const tail = [
      [-1.99, 0.795],
      [-1.9, 0.79],
      [-1.79, 0.8],
      [-1.665, 0.92],
      [-1.655, 0.945],
      [-1.99, 0.945],
    ];
    s.fill(tail, '#5d0a10', 64);
    s.fill(
      [
        [-1.99, 0.84],
        [-1.84, 0.84],
        [-1.75, 0.915],
        [-1.99, 0.92],
      ],
      '#a3121a',
      64,
    );
    s.line([...tail, tail[0]], 0.005, '#1d0507', 192);
    s.fill(
      [
        [1.99, 0.27],
        [1.79, 0.33],
        [1.72, 0.41],
        [1.78, 0.455],
        [1.99, 0.47],
      ],
      '#111315',
      255,
      90,
    );
    for (let i = 0; i < 4; i++)
      s.line(
        [
          [1.98, 0.31 + i * 0.04],
          [1.79, 0.345 + i * 0.03],
        ],
        0.008,
        '#26292c',
        255,
        150,
      );
    s.fill(
      [
        [-1.88, 0.405],
        [-1.75, 0.425],
        [-1.78, 0.445],
        [-1.99, 0.437],
        [-1.99, 0.402],
      ],
      '#8e1016',
      64,
    );
    s.fill((g) => g.arc(1.03, 0.71, 0.012, 0, 7), '#e07b18', 64);
  }
  {
    // ---- Front ----
    const f = front;
    f.fill(
      [
        [-0.95, 0.1],
        [0.95, 0.1],
        [0.95, 0.236],
        [0.4, 0.225],
        [-0.4, 0.225],
        [-0.95, 0.236],
      ],
      '#17191b',
      255,
    );
    f.glass([
      [-0.69, 1.012],
      [0.69, 1.012],
      [0.54, 1.372],
      [0.3, 1.392],
      [-0.3, 1.392],
      [-0.54, 1.372],
    ]);
    f.path(f.a, [
      [-0.69, 1.012],
      [0.69, 1.012],
      [0.54, 1.372],
      [0.3, 1.392],
      [-0.3, 1.392],
      [-0.54, 1.372],
    ]);
    for (const [g, c] of [
      [f.a, '#08090a'],
      [f.d, 'rgb(0,192,128)'],
    ]) {
      f.path(g, [
        [-0.69, 1.012],
        [0.69, 1.012],
        [0.54, 1.372],
        [0.3, 1.392],
        [-0.3, 1.392],
        [-0.54, 1.372],
      ]);
      g.lineWidth = 0.05;
      g.strokeStyle = c;
      g.stroke();
    }
    f.fill(
      [
        [-0.1, 1.395],
        [0.1, 1.395],
        [0.07, 1.31],
        [-0.07, 1.31],
      ],
      '#08090a',
      192,
    );
    f.fill(
      [
        [-0.72, 0.972],
        [0.72, 0.972],
        [0.7, 1.008],
        [-0.7, 1.008],
      ],
      '#131517',
      255,
    );
    both((s) =>
      f.line(
        flip(s, [
          [0.55 * (s > 0 ? 1 : 0.1), 0.995],
          [0.02 - (s > 0 ? 0 : 0.5), 1.018],
        ]),
        0.014,
        '#0b0c0d',
        255,
        200,
      ),
    );
    f.gap((g) => {
      g.moveTo(-0.76, 0.9);
      g.quadraticCurveTo(-0.79, 0.79, -0.72, 0.752);
      g.quadraticCurveTo(-0.4, 0.716, 0, 0.712);
      g.quadraticCurveTo(0.4, 0.716, 0.72, 0.752);
      g.quadraticCurveTo(0.79, 0.79, 0.76, 0.9);
    }, 0.006);
    const grille = [
      [-0.47, 0.7],
      [0.47, 0.7],
      [0.44, 0.625],
      [0.1, 0.612],
      [-0.1, 0.612],
      [-0.44, 0.625],
    ];
    f.fill(grille, '#0a0b0c', 255, 70);
    for (let i = 0; i < 3; i++)
      f.line(
        [
          [-0.47, 0.685 - i * 0.019],
          [0.47, 0.685 - i * 0.019],
        ],
        0.008,
        '#23262a',
        192,
        170,
      );
    for (let x = -0.44; x < 0.45; x += 0.055)
      f.line(
        [
          [x, 0.69],
          [x, 0.63],
        ],
        0.004,
        '#17191c',
        192,
        150,
      );
    f.line(
      [
        [-0.46, 0.621],
        [-0.1, 0.609],
        [0.1, 0.609],
        [0.46, 0.621],
      ],
      0.009,
      '#dfe3e6',
      128,
      190,
    );
    both((s) => {
      const lamp = flip(s, [
        [0.415, 0.622],
        [0.47, 0.705],
        [0.66, 0.737],
        [0.86, 0.772],
        [0.88, 0.75],
        [0.83, 0.69],
        [0.74, 0.628],
        [0.6, 0.608],
      ]);
      f.fill(lamp, '#14181b', 64);
      for (const [x, r] of [
        [0.545, 0.034],
        [0.665, 0.036],
      ]) {
        f.fill((g) => g.ellipse(s * x, 0.68, r * 1.35, r * 0.82, s * 0.18, 0, 7), '#2f363c', 64);
        f.fill((g) => g.ellipse(s * x, 0.682, r, r * 0.62, s * 0.18, 0, 7), '#9eabb5', 64);
        f.fill((g) => g.ellipse(s * x, 0.684, r * 0.5, r * 0.34, s * 0.18, 0, 7), '#eef4fa', 64);
      }
      f.line(
        flip(s, [
          [0.425, 0.621],
          [0.6, 0.617],
          [0.64, 0.632],
          [0.7, 0.66],
          [0.79, 0.7],
        ]),
        0.012,
        '#f8faff',
        64,
      );
      f.line(
        flip(s, [
          [0.64, 0.632],
          [0.74, 0.64],
          [0.81, 0.69],
        ]),
        0.006,
        '#c9d3dc',
        64,
      );
      f.line([...lamp, lamp[0]], 0.006, '#08090a', 192);
      f.fill(
        flip(s, [
          [0.52, 0.262],
          [0.63, 0.25],
          [0.81, 0.28],
          [0.85, 0.34],
          [0.8, 0.425],
          [0.72, 0.455],
          [0.49, 0.448],
          [0.62, 0.36],
        ]),
        '#121416',
        255,
        84,
      );
      for (let i = 0; i < 4; i++)
        f.line(
          flip(s, [
            [0.63, 0.305 + i * 0.036],
            [0.81, 0.315 + i * 0.03],
          ]),
          0.009,
          '#2a2d31',
          255,
          160,
        );
      f.fill((g) => g.arc(s * 0.5, 0.545, 0.0115, 0, 7), '#dadcde', 0, 100);
      f.gap((g) => g.arc(s * 0.5, 0.545, 0.0125, 0, 7), 0.003);
      f.gap((g) => g.arc(s * 0.78, 0.52, 0.0125, 0, 7), 0.003);
    });
    f.fill(
      [
        [-0.49, 0.448],
        [0.49, 0.448],
        [0.55, 0.37],
        [0.455, 0.268],
        [-0.455, 0.268],
        [-0.55, 0.37],
      ],
      '#0a0b0c',
      255,
      66,
    );
    for (let i = 0; i < 4; i++)
      f.line(
        [
          [-0.52 + Math.abs(i - 2) * 0.015, 0.3 + i * 0.038],
          [0.52 - Math.abs(i - 2) * 0.015, 0.3 + i * 0.038],
        ],
        0.012,
        '#202327',
        255,
        175,
      );
    for (let x = -0.45; x <= 0.46; x += 0.09)
      f.line(
        [
          [x, 0.28],
          [x, 0.44],
        ],
        0.005,
        '#15171a',
        255,
        140,
      );
    plate(f, 0, 0.505, '41 BM 789');
    roundel(f, 0, 0.657, 0.066);
  }
  {
    // ---- Rear ----
    const r = rear;
    r.fill(
      [
        [-0.95, 0.1],
        [0.95, 0.1],
        [0.95, 0.27],
        [0.74, 0.262],
        [0.62, 0.335],
        [-0.62, 0.335],
        [-0.74, 0.262],
        [-0.95, 0.27],
      ],
      '#191b1e',
      255,
    );
    r.line(
      [
        [-0.6, 0.3],
        [0.6, 0.3],
      ],
      0.006,
      '#2d3034',
      255,
      170,
    );
    r.fill(
      [
        [-0.665, 0.975],
        [0.665, 0.975],
        [0.545, 1.325],
        [-0.545, 1.325],
      ],
      '#090a0b',
      192,
    );
    r.glass([
      [-0.625, 0.995],
      [0.625, 0.995],
      [0.52, 1.31],
      [-0.52, 1.31],
    ]);
    for (let i = 0; i < 9; i++) {
      r.path(
        r.a,
        [
          [-0.56, 1.03 + i * 0.03],
          [0.56, 1.03 + i * 0.03],
        ],
        false,
      );
      r.a.lineWidth = 0.0012;
      r.a.strokeStyle = '#4a3a30';
      r.a.stroke();
    }
    r.fill(
      [
        [-0.15, 1.353],
        [0.15, 1.353],
        [0.15, 1.37],
        [-0.15, 1.37],
      ],
      '#7a0d12',
      64,
    );
    r.line(
      [
        [-0.02, 1.0],
        [-0.34, 1.03],
      ],
      0.018,
      '#0c0d0e',
      255,
      200,
    );
    r.gap((g) => {
      g.moveTo(-0.69, 0.985);
      g.quadraticCurveTo(-0.6, 0.86, -0.555, 0.77);
      g.quadraticCurveTo(-0.545, 0.68, -0.46, 0.655);
      g.quadraticCurveTo(0, 0.636, 0.46, 0.655);
      g.quadraticCurveTo(0.545, 0.68, 0.555, 0.77);
      g.quadraticCurveTo(0.6, 0.86, 0.69, 0.985);
    }, 0.006);
    r.crease(
      [
        [-0.55, 0.905],
        [0, 0.918],
        [0.55, 0.905],
      ],
      0.5,
      0.04,
      -1,
    );
    r.crease(
      [
        [-0.9, 0.6],
        [0, 0.63],
        [0.9, 0.6],
      ],
      0.6,
      0.04,
      -1,
    );
    both((s) => {
      const outer = flip(s, [
          [0.565, 0.775],
          [0.8, 0.79],
          [0.9, 0.83],
          [0.9, 0.945],
          [0.57, 0.94],
          [0.535, 0.87],
        ]),
        inner = flip(s, [
          [0.525, 0.87],
          [0.555, 0.937],
          [0.31, 0.93],
          [0.345, 0.872],
          [0.44, 0.862],
        ]);
      for (const p of [outer, inner]) {
        r.fill(p, '#4d080d', 64);
        r.line([...p, p[0]], 0.005, '#1b0406', 192);
      }
      r.fill(
        flip(s, [
          [0.6, 0.865],
          [0.82, 0.868],
          [0.86, 0.93],
          [0.6, 0.925],
        ]),
        '#8c0f16',
        64,
      );
      for (let i = 0; i < 4; i++)
        r.line(
          flip(s, [
            [0.61 + i * 0.012, 0.88 + i * 0.012],
            [0.8, 0.882 + i * 0.012],
          ]),
          0.005,
          '#ff3a30',
          64,
        );
      r.line(
        flip(s, [
          [0.59, 0.855],
          [0.585, 0.8],
          [0.7, 0.803],
          [0.83, 0.83],
        ]),
        0.009,
        '#ff2a22',
        64,
      );
      r.line(
        flip(s, [
          [0.355, 0.882],
          [0.34, 0.918],
          [0.53, 0.925],
        ]),
        0.008,
        '#ff2a22',
        64,
      );
      r.fill(
        flip(s, [
          [0.62, 0.818],
          [0.72, 0.82],
          [0.735, 0.846],
          [0.62, 0.846],
        ]),
        '#d9b9b0',
        64,
      );
      r.fill(
        flip(s, [
          [0.5, 0.408],
          [0.79, 0.418],
          [0.82, 0.445],
          [0.56, 0.437],
        ]),
        '#9c1219',
        64,
      );
      r.fill((g) => g.arc(s * 0.3, 0.6, 0.0115, 0, 7), '#dadcde', 0, 100);
      r.gap((g) => g.arc(s * 0.3, 0.6, 0.0125, 0, 7), 0.003);
      r.gap((g) => g.arc(s * 0.7, 0.575, 0.0125, 0, 7), 0.003);
      r.crease(
        flip(s, [
          [0.36, 0.4],
          [0.33, 0.56],
        ]),
        0.6,
        0.02,
        1,
      );
    });
    roundel(r, 0, 0.845, 0.058);
    r.write('POLO', 0, 0.745, 0.05, '#c9cdd0', 128, SANS, { weight: 700, spacing: '34px' });
    plate(r, 0, 0.5, '41 BM 789');
  }
  return [side, front, rear];
}

/** Ordinary traffic: no brand, no badge. Sizes are typical for a saloon and a van. */
/** Bands of colour over the finished paint, for the police car and the ambulance. Invented patterns. */
const band = (sh, a, b, y0, y1, color, lean = 0) =>
  sh.fill(
    [
      [a, y0],
      [b, y0],
      [b + lean, y1],
      [a + lean, y1],
    ],
    color,
    0,
  );
const LIVERY = {
  police(side, front, rear) {
    band(side, -1.95, 1.62, 0.56, 0.84, '#173f9e');
    band(side, -1.95, 1.62, 0.5, 0.535, '#c9202b');
    for (let i = 0; i < 3; i++) band(side, 0.95 + i * 0.22, 1.05 + i * 0.22, 0.56, 0.84, '#f4f5f6', 0.12);
    front.write('POLİS', 0, 0.845, 0.11, '#173f9e', 0);
    rear.write('POLİS', 0, 0.99, 0.1, '#173f9e', 0);
  },
  ambulance(side, front, rear) {
    band(side, -2.6, 2.1, 0.62, 0.72, '#c4161c');
    band(side, -2.6, 1.9, 0.86, 1.18, '#f7d117');
    front.write('AMBULANS', 0, 1.06, 0.14, '#c4161c', 0);
    rear.write('AMBULANS', 0, 1.14, 0.13, '#c4161c', 0);
  },
};
export function drawPlain(s, type, px) {
  const van = s.H > 1.8,
    top = van ? 2.15 : 1.55,
    half = s.L / 2 + 0.08,
    side = new Sheet(-half, half, px, top),
    front = new Sheet(-1.05, 1.05, px, top),
    rear = new Sheet(-1.05, 1.05, px, top),
    hb = van ? 1.2 : 0.98,
    L = s.L / 2;
  const roofIn = (z) => s.roof(z) - (van ? 0.17 : 0.085),
    sc = s.screen,
    bk = s.back,
    trim = '#16181a';
  side.fill(
    [
      [-half, 0.1],
      [half, 0.1],
      [half, 0.26],
      [-half, 0.26],
    ],
    trim,
    255,
  );
  if (van) {
    side.glass((g) => {
      g.moveTo(1.72, 1.25);
      g.lineTo(1.1, 1.86);
      g.lineTo(0.62, 1.88);
      g.lineTo(0.6, 1.25);
      g.closePath();
    });
    for (const [a, b] of [
      [0.48, -0.95],
      [-1.05, -2.45],
    ])
      side.glass([
        [a, 1.25],
        [b, 1.25],
        [b, 1.86],
        [a, 1.88],
      ]);
    side.gap([
      [0.54, 0.3],
      [0.54, 1.98],
    ]);
    side.gap([
      [1.75, 1.2],
      [1.3, 0.9],
      [1.22, 0.3],
      [0.54, 0.3],
      [-0.98, 0.3],
      [-0.98, 1.98],
    ]);
    side.crease(
      [
        [2.3, 0.98],
        [-2.6, 1.02],
      ],
      0.8,
      0.07,
      1,
    );
    side.fill(
      [
        [2.2, 0.5],
        [-2.66, 0.5],
        [-2.66, 0.58],
        [2.2, 0.58],
      ],
      '#1d2022',
      255,
      150,
    );
  } else {
    const a = [
      [sc[0][0] - 0.26, hb + 0.012],
      ...[0.62, 0.35, 0.1, -0.2, -0.6, -0.9, -1.15].map((z) => [
        z,
        Math.min(roofIn(z), hb + 0.02 + (sc[0][0] - 0.24 - z) * 0.62),
      ]),
      [-1.42, 1.25],
      [-1.62, 1.09],
      [-1.56, hb + 0.05],
    ];
    side.fill(
      a.map(([z, y]) => [z * 1.015 + 0.004, y + (y > 1.1 ? 0.014 : -0.012)]),
      '#0d0e10',
      192,
    );
    side.glass([a[0], ...a.slice(1, 5), [-0.16, roofIn(-0.18)], [-0.2, hb + 0.02]]);
    side.glass([[-0.29, hb + 0.022], [-0.26, roofIn(-0.25)], ...a.slice(5, 8), [-1.22, 1.33], [-1.28, hb + 0.045]]);
    side.glass([
      [-1.325, hb + 0.05],
      [-1.265, 1.315],
      [-1.42, 1.235],
      [-1.575, 1.085],
      [-1.53, hb + 0.06],
    ]);
    side.gap([
      [0.96, 0.97],
      [0.97, 0.8],
      [0.93, 0.27],
      [-0.24, 0.27],
      [-0.245, 0.97],
    ]);
    side.gap((g) => {
      g.moveTo(-0.24, 0.27);
      g.lineTo(-0.82, 0.27);
      g.quadraticCurveTo(-0.9, 0.52, -1.1, 0.68);
      g.quadraticCurveTo(-1.28, 0.82, -1.27, 1.0);
    });
    side.crease(
      [
        [1.9, 0.79],
        [0.9, 0.83],
        [-2.15, 0.9],
      ],
      1,
      0.06,
      1,
    );
    side.crease(
      [
        [0.9, 0.36],
        [-0.85, 0.4],
      ],
      -0.8,
      0.06,
      1,
    );
    for (const z of [-0.1, -1.1]) side.fill((g) => g.ellipse(z, 0.85, 0.1, 0.022, 0.03, 0, 7), '#b9bcbe', 128, 200);
  }
  const ly = van ? 0.98 : 0.72,
    ty = van ? 1.2 : 0.88;
  side.fill(
    [
      [L, ly - 0.06],
      [L - 0.2, ly - 0.06],
      [L - 0.55, ly + 0.05],
      [L - 0.5, ly + 0.08],
      [L, ly + 0.05],
    ],
    '#20262b',
    64,
  );
  side.line(
    [
      [L - 0.04, ly - 0.03],
      [L - 0.24, ly - 0.03],
      [L - 0.48, ly + 0.05],
    ],
    0.014,
    '#f2f5ff',
    64,
  );
  side.fill(
    van
      ? [
          [-L, 0.95],
          [-L + 0.1, 0.95],
          [-L + 0.12, 1.4],
          [-L, 1.4],
        ]
      : [
          [-L, ty - 0.06],
          [-L + 0.2, ty - 0.05],
          [-L + 0.36, ty + 0.08],
          [-L, ty + 0.1],
        ],
    '#8c1018',
    64,
  );
  const W = s.W / 2,
    sw = s.cabin(sc[0][1] + 0.05) - 0.09,
    st = s.cabin(sc[1][1] - 0.06) - 0.06,
    screen = [
      [-sw, sc[0][1] + 0.05],
      [sw, sc[0][1] + 0.05],
      [st, sc[1][1] - 0.03],
      [-st, sc[1][1] - 0.03],
    ];
  front.fill(
    [
      [-1.05, 0.1],
      [1.05, 0.1],
      [1.05, 0.25],
      [-1.05, 0.25],
    ],
    trim,
    255,
  );
  front.glass(screen);
  front.line([...screen, screen[0]], 0.035, '#08090a', 192);
  front.fill(
    [
      [-sw - 0.03, sc[0][1]],
      [sw + 0.03, sc[0][1]],
      [sw, sc[0][1] + 0.035],
      [-sw, sc[0][1] + 0.035],
    ],
    trim,
    255,
  );
  front.gap((g) => {
    g.moveTo(-W * 0.86, sc[0][1] - 0.06);
    g.quadraticCurveTo(-W * 0.9, ly + 0.1, -W * 0.7, ly + 0.065);
    g.quadraticCurveTo(0, ly + 0.035, W * 0.7, ly + 0.065);
    g.quadraticCurveTo(W * 0.9, ly + 0.1, W * 0.86, sc[0][1] - 0.06);
  });
  front.fill(
    [
      [-0.5, ly + 0.025],
      [0.5, ly + 0.025],
      [0.42, ly - 0.12],
      [-0.42, ly - 0.12],
    ],
    '#0b0c0d',
    255,
    70,
  );
  for (let i = 0; i < 5; i++)
    front.line(
      [
        [-0.48 + i * 0.012, ly + 0.01 - i * 0.026],
        [0.48 - i * 0.012, ly + 0.01 - i * 0.026],
      ],
      0.009,
      i ? '#25282b' : '#cfd3d6',
      i ? 255 : 128,
      175,
    );
  front.fill((g) => g.ellipse(0, ly - 0.045, 0.06, 0.04, 0, 0, 7), '#c9ced2', 128, 190);
  front.fill(
    [
      [-0.7, 0.44],
      [0.7, 0.44],
      [0.78, 0.36],
      [0.7, 0.28],
      [-0.7, 0.28],
      [-0.78, 0.36],
    ],
    '#101214',
    255,
    78,
  );
  for (let i = 0; i < 4; i++)
    front.line(
      [
        [-0.7, 0.3 + i * 0.036],
        [0.7, 0.3 + i * 0.036],
      ],
      0.01,
      '#222529',
      255,
      170,
    );
  both((q) => {
    const lamp = flip(q, [
      [0.52, ly + 0.02],
      [0.6, ly - 0.075],
      [0.84, ly - 0.05],
      [0.95, ly + 0.07],
      [0.75, ly + 0.065],
    ]);
    front.fill(lamp, '#1a1f23', 64);
    for (const x of [0.64, 0.76]) {
      front.fill((g) => g.ellipse(q * x, ly, 0.045, 0.034, 0, 0, 7), '#aab6bf', 64);
      front.fill((g) => g.ellipse(q * x, ly, 0.022, 0.017, 0, 0, 7), '#f2f7ff', 64);
    }
    front.line(
      flip(q, [
        [0.55, ly + 0.012],
        [0.62, ly - 0.06],
        [0.84, ly - 0.035],
      ]),
      0.012,
      '#f6f9ff',
      64,
    );
  });
  plate(front, 0, van ? 0.62 : 0.52, '34 BRN 74');
  const rb = s.cabin(bk[0][1] + 0.05) - 0.12,
    rt2 = s.cabin(bk[1][1] - 0.05) - 0.08,
    rg = [
      [-rb, bk[0][1] + (van ? 0.18 : 0.04)],
      [rb, bk[0][1] + (van ? 0.18 : 0.04)],
      [rt2, bk[1][1] - (van ? 0.14 : 0.035)],
      [-rt2, bk[1][1] - (van ? 0.14 : 0.035)],
    ];
  rear.fill(
    [
      [-1.05, 0.1],
      [1.05, 0.1],
      [1.05, 0.3],
      [-1.05, 0.3],
    ],
    trim,
    255,
  );
  rear.glass(rg);
  rear.line([...rg, rg[0]], 0.03, '#08090a', 192);
  rear.gap(
    van
      ? [
          [0, 0.5],
          [0, 2.0],
        ]
      : (g) => {
          g.moveTo(-0.72, 1.0);
          g.lineTo(-0.58, 0.8);
          g.quadraticCurveTo(-0.5, 0.62, -0.4, 0.62);
          g.lineTo(0.4, 0.62);
          g.quadraticCurveTo(0.5, 0.62, 0.58, 0.8);
          g.lineTo(0.72, 1.0);
        },
  );
  both((q) => {
    const p = van
      ? [
          [0.83, 0.95],
          [1, 0.95],
          [1, 1.42],
          [0.84, 1.42],
        ]
      : [
          [0.48, ty + 0.055],
          [0.52, ty - 0.04],
          [0.82, ty - 0.06],
          [0.95, ty - 0.03],
          [0.95, ty + 0.1],
          [0.66, ty + 0.085],
        ];
    rear.fill(flip(q, p), '#6d0c12', 64);
    rear.line(
      flip(
        q,
        van
          ? [
              [0.9, 1.0],
              [0.9, 1.36],
            ]
          : [
              [0.56, ty + 0.04],
              [0.58, ty - 0.02],
              [0.86, ty - 0.035],
            ],
      ),
      0.014,
      '#ff2e26',
      64,
    );
    rear.fill(
      flip(q, [
        [0.55, 0.4],
        [0.8, 0.4],
        [0.8, 0.425],
        [0.55, 0.425],
      ]),
      '#9c1219',
      64,
    );
  });
  plate(rear, 0, van ? 0.78 : 0.76, '34 BRN 74');
  LIVERY[type]?.(side, front, rear);
  return [side, front, rear];
}
