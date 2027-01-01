import { mesh, smin, smax, limb, ellipsoid } from '../core/sdf.js';
import { clamp } from '../core/mathx.js';

/** A curly coat. Same parts and joints as the smooth solids in dogs.js, which move both. In the dog's own metres. */
const wave = (x, y, z, f = 92) =>
  Math.sin(f * x + 1.5 * Math.sin(41 * z)) * Math.sin(f * y + 1.5 * Math.sin(41 * x)) +
  0.6 * Math.sin(f * z + 1.5 * Math.sin(41 * y)) * Math.sin(f * 0.8 * (x + y));
/** -1 deep between two curls, 1 on top of one. */
export const curl = (x, y, z) => clamp(wave(x, y, z) * 0.75, -1, 1);
const woolly = (d, x, y, z, depth, lift) => d - depth - lift * curl(x, y, z);

let shapes;
export function poodle() {
  return (shapes ??= {
    body: mesh(
      (x, y, z) => {
        let d = smin(
          ellipsoid(x, y, z, 0, 0.42, 0.13, 0.112, 0.14, 0.17),
          ellipsoid(x, y, z, 0, 0.44, -0.06, 0.1, 0.112, 0.2),
          0.08,
        );
        d = smin(d, ellipsoid(x, y, z, 0, 0.43, -0.22, 0.104, 0.12, 0.125), 0.07);
        d = smin(d, limb(x, y, z, [0, 0.47, 0.2], [0, 0.63, 0.31], 0.09, 0.07), 0.07);
        return woolly(d, x, y, z, 0.02, 0.0075);
      },
      [-0.18, 0.22, -0.41],
      [0.18, 0.76, 0.45],
      0.0125,
    ),
    head: mesh(
      (x, y, z) => {
        const ax = Math.abs(x);
        let d = smin(
          ellipsoid(x, y, z, 0, 0.045, 0.02, 0.074, 0.07, 0.078),
          ellipsoid(x, y, z, 0, 0.112, 0.005, 0.084, 0.066, 0.08), // the round topknot
          0.03,
        );
        d = smin(d, ellipsoid(ax, y, z, 0.05, 0.0, 0.05, 0.04, 0.045, 0.045), 0.03); // cheeks
        d = woolly(d, x, y, z, 0.009, 0.0068);
        let m = limb(x, y, z, [0, 0.026, 0.07], [0, 0.014, 0.16], 0.043, 0.034);
        m = smin(m, ellipsoid(ax, y, z, 0.022, 0.004, 0.138, 0.029, 0.026, 0.034), 0.015);
        d = smin(d, woolly(m, x, y, z, 0.002, 0.0022), 0.02);
        return smax(d, -ellipsoid(ax, y, z, 0.037, 0.062, 0.122, 0.0175, 0.014, 0.034), 0.008);
      },
      [-0.13, -0.08, -0.1],
      [0.13, 0.21, 0.23],
      0.0075,
    ),
    down: mesh(
      (x, y, z) => {
        const d = limb(x, y, z * 0.7, [0.08, 0.088, -0.004], [0.122, -0.085, 0.008], 0.024, 0.044, 1) * 0.9;
        return woolly(d, x, y, z, 0.002, 0.0065);
      },
      [0.02, -0.15, -0.09],
      [0.2, 0.15, 0.11],
      0.0078,
    ),
    front: mesh(
      (x, y, z) => {
        const d = smin(
          limb(x, y, z, [0, 0.01, 0], [0, -0.34, 0], 0.045, 0.034),
          ellipsoid(x, y, z, 0, -0.37, 0.018, 0.04, 0.034, 0.05),
          0.03,
        );
        return smax(woolly(d, x, y, z, 0.006, 0.006), -y - 0.4, 0.005);
      },
      [-0.085, -0.42, -0.08],
      [0.085, 0.09, 0.1],
      0.0105,
    ),
    hind: mesh(
      (x, y, z) => {
        let d = smin(
          limb(x, y, z, [0, 0.01, 0.01], [0, -0.17, 0.05], 0.074, 0.046),
          limb(x, y, z, [0, -0.17, 0.05], [0, -0.37, -0.02], 0.046, 0.036),
          0.03,
        );
        d = smin(d, ellipsoid(x, y, z, 0, -0.37, 0, 0.038, 0.032, 0.05), 0.02);
        return smax(woolly(d, x, y, z, 0.006, 0.006), -y - 0.4, 0.005);
      },
      [-0.11, -0.42, -0.12],
      [0.11, 0.11, 0.14],
      0.0115,
    ),
    fold: mesh(
      (x, y, z) => {
        let d = smin(
          limb(x, y, z, [0, 0, 0.01], [0, 0.015, 0.13], 0.084, 0.054),
          limb(x, y, z, [0, -0.07, 0.03], [0, -0.075, 0.18], 0.036, 0.04),
          0.03,
        );
        d = smin(d, ellipsoid(x, y, z, 0, -0.085, 0.19, 0.038, 0.032, 0.05), 0.02);
        return smax(woolly(d, x, y, z, 0.006, 0.006), -y - 0.12, 0.005);
      },
      [-0.12, -0.14, -0.11],
      [0.12, 0.13, 0.28],
      0.0115,
    ),
    tail: mesh(
      (x, y, z) => {
        const d = smin(
          limb(x, y, z, [0, 0, 0], [0, 0.1, -0.09], 0.022, 0.032),
          ellipsoid(x, y, z, 0, 0.165, -0.12, 0.054, 0.075, 0.056),
          0.03,
        );
        return woolly(d, x, y, z, 0.002, 0.008);
      },
      [-0.085, -0.06, -0.21],
      [0.085, 0.27, 0.06],
      0.0105,
    ),
  });
}
