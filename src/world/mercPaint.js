import { Sheet, both, flip, plate } from './carPaint.js';
import { MERC } from './carSpecs.js';
import { SANS } from './signs.js';

/** Elevations of the Mercedes A 200 (W177 after its 2023 facelift), drawn by eye. Side is (z, y), front and rear are (x, y). */
const BLACK = '#0b0c0e',
  CHROME = '#dfe3e6',
  rect = (x0, y0, x1, y1) => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];

/** The three-pointed star in its ring. */
function star(s, x, y, r) {
  s.fill((g) => g.arc(x, y, r * 1.1, 0, 7), BLACK, 192);
  s.line((g) => g.arc(x, y, r, 0, 7), r * 0.13, CHROME, 128, 195);
  const ray = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 3,
      k = i % 2 ? r * 0.17 : r * 0.97;
    ray.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
  }
  s.fill(ray, CHROME, 128, 200);
}

// prettier-ignore
export function drawMerc(px) {
  const E = MERC.L / 2 + 0.06,
    side = new Sheet(-E, E, px),
    front = new Sheet(-0.98, 0.98, px * 1.05),
    rear = new Sheet(-0.98, 0.98, px * 1.05);
  {
    const s = side;
    s.fill([[E, 0.1], [E, 0.22], [1.74, 0.23], [1.74, 0.19], [-1.74, 0.19], [-1.74, 0.24], [-E, 0.29], [-E, 0.1]], BLACK, 255);
    // The line from the headlamp to the tail lamp, and the hollow low in the doors
    s.crease([[1.5, 0.815], [0.9, 0.822], [-0.3, 0.828], [-1.3, 0.838], [-1.95, 0.85]], 1, 0.06, 1);
    s.crease([[0.9, 0.3], [0.2, 0.36], [-0.85, 0.46]], -1, 0.08, 1);
    s.fill(
      (g) => {
        g.moveTo(0.93, 0.955);
        g.quadraticCurveTo(0.58, 1.19, 0.235, 1.32);
        g.quadraticCurveTo(-0.05, 1.388, -0.45, 1.386);
        g.quadraticCurveTo(-0.95, 1.372, -1.25, 1.305);
        g.quadraticCurveTo(-1.45, 1.245, -1.64, 1.1);
        g.quadraticCurveTo(-1.66, 1.03, -1.5, 1.01);
        g.lineTo(-0.3, 0.968);
        g.closePath();
      },
      BLACK,
      192,
    );
    s.line([[0.9, 0.95], [-0.3, 0.963], [-1.5, 1.004], [-1.62, 1.03]], 0.009, CHROME, 128, 170);
    s.glass((g) => {
      g.moveTo(0.72, 0.975);
      g.quadraticCurveTo(0.46, 1.19, 0.18, 1.308);
      g.quadraticCurveTo(-0.03, 1.36, -0.21, 1.365);
      g.lineTo(-0.235, 0.985);
      g.closePath();
    });
    s.glass((g) => {
      g.moveTo(-0.325, 0.99);
      g.lineTo(-0.3, 1.366);
      g.quadraticCurveTo(-0.75, 1.358, -1.08, 1.312);
      g.lineTo(-1.2, 1.018);
      g.closePath();
    });
    s.glass((g) => {
      g.moveTo(-1.235, 1.02);
      g.lineTo(-1.118, 1.305);
      g.quadraticCurveTo(-1.38, 1.245, -1.585, 1.09);
      g.quadraticCurveTo(-1.6, 1.045, -1.5, 1.03);
      g.closePath();
    });
    s.gap([[0.9, 0.95], [0.93, 0.8], [0.9, 0.5], [0.85, 0.24], [-0.9, 0.24]]);
    s.gap([[-0.275, 0.965], [-0.28, 0.7], [-0.262, 0.24]]);
    s.gap((g) => {
      g.moveTo(-0.9, 0.24);
      g.quadraticCurveTo(-0.97, 0.47, -1.1, 0.62);
      g.quadraticCurveTo(-1.22, 0.78, -1.235, 1.0);
    });
    s.gap([[1.72, 0.52], [1.8, 0.6], [1.84, 0.68]]);
    s.gap([[-1.72, 0.55], [-1.8, 0.66], [-1.88, 0.7]]);
    s.gap((g) => g.arc(-1.42, 0.8, 0.075, 0, 7), 0.003);
    for (const z of [-0.1, -1.06]) s.fill((g) => g.ellipse(z, 0.8 + (z < -0.5 ? 0.025 : 0), 0.1, 0.028, 0.02, 0, 7), '#8f9294', 0, 92);
    const lamp = [[E, 0.67], [2.04, 0.665], [1.8, 0.715], [1.6, 0.795], [1.66, 0.808], [1.9, 0.785], [2.08, 0.75], [E, 0.735]];
    s.fill(lamp, '#14181c', 64);
    s.line([[2.12, 0.678], [1.86, 0.712], [1.68, 0.785]], 0.014, '#f4f8ff', 64);
    s.line([...lamp, lamp[0]], 0.006, BLACK, 192);
    const tail = [[-E, 0.765], [-2.02, 0.765], [-1.82, 0.84], [-1.72, 0.905], [-1.8, 0.925], [-E, 0.915]];
    s.fill(tail, '#5d0a10', 64);
    s.line([[-E, 0.79], [-2.0, 0.795], [-1.82, 0.865]], 0.02, '#e0222c', 64);
    s.line([...tail, tail[0]], 0.005, '#1d0507', 192);
    s.fill([[E, 0.27], [1.95, 0.3], [1.88, 0.4], [1.97, 0.5], [E, 0.52]], BLACK, 255, 84);
    s.fill([[-E, 0.33], [-1.93, 0.33], [-1.86, 0.43], [-E, 0.45]], BLACK, 255, 84);
  }
  {
    const f = front,
      glass = [[-0.71, 1.0], [0.71, 1.0], [0.55, 1.358], [0.3, 1.378], [-0.3, 1.378], [-0.55, 1.358]];
    f.fill(rect(-0.98, 0.1, 0.98, 0.215), BLACK, 255);
    f.glass(glass);
    f.line([...glass, glass[0]], 0.05, BLACK, 192);
    f.fill([[-0.1, 1.38], [0.1, 1.38], [0.07, 1.3], [-0.07, 1.3]], BLACK, 192);
    f.fill([[-0.74, 0.965], [0.74, 0.965], [0.71, 0.998], [-0.71, 0.998]], '#131517', 255);
    both((q) => f.line(flip(q, [[0.3, 0.9], [0.26, 0.8]]), 0.006, 'rgba(0,0,0,.18)', 0, 150));
    f.gap((g) => {
      g.moveTo(-0.79, 0.9);
      g.quadraticCurveTo(-0.82, 0.8, -0.7, 0.775);
      g.quadraticCurveTo(0, 0.745, 0.7, 0.775);
      g.quadraticCurveTo(0.82, 0.8, 0.79, 0.9);
    }, 0.006);
    // Grille: wider at the foot, sprinkled with small stars, one chrome bar through the big one
    const mouth = (g) => {
      g.moveTo(-0.4, 0.735);
      g.lineTo(0.4, 0.735);
      g.quadraticCurveTo(0.45, 0.72, 0.47, 0.66);
      g.lineTo(0.545, 0.475);
      g.quadraticCurveTo(0.55, 0.435, 0.5, 0.43);
      g.lineTo(-0.5, 0.43);
      g.quadraticCurveTo(-0.55, 0.435, -0.545, 0.475);
      g.lineTo(-0.47, 0.66);
      g.quadraticCurveTo(-0.45, 0.72, -0.4, 0.735);
      g.closePath();
    };
    f.fill(mouth, '#08090a', 192, 70);
    for (let j = 0; j < 9; j++)
      for (let i = -12; i <= 12; i++) {
        const x = (i + (j % 2) / 2) * 0.044,
          y = 0.455 + j * 0.032;
        if (Math.abs(x) > 0.5 - Math.max(0, y - 0.47) * 0.42 || Math.hypot(x, y - 0.585) < 0.12) continue;
        f.fill([[x - 0.009, y], [x, y - 0.011], [x + 0.009, y], [x, y + 0.011]], '#a9afb4', 128, 185);
      }
    f.line([[-0.48, 0.585], [0.48, 0.585]], 0.022, CHROME, 128, 185);
    f.line(mouth, 0.014, CHROME, 128, 180);
    star(f, 0, 0.585, 0.098);
    both((q) => {
      const lamp = flip(q, [[0.5, 0.735], [0.52, 0.665], [0.62, 0.635], [0.86, 0.665], [0.965, 0.76], [0.85, 0.79], [0.66, 0.765]]);
      f.fill(lamp, '#14181c', 64);
      for (const x of [0.63, 0.75]) {
        f.fill((g) => g.ellipse(q * x, 0.715, 0.042, 0.034, 0, 0, 7), '#7f8b95', 64);
        f.fill((g) => g.ellipse(q * x, 0.715, 0.022, 0.018, 0, 0, 7), '#eef4ff', 64);
      }
      f.line(flip(q, [[0.535, 0.672], [0.63, 0.648], [0.85, 0.677], [0.94, 0.752]]), 0.015, '#f4f8ff', 64);
      f.line([...lamp, lamp[0]], 0.006, BLACK, 192);
      const duct = flip(q, [[0.63, 0.5], [0.9, 0.53], [0.9, 0.31], [0.7, 0.28]]);
      f.fill(duct, BLACK, 255, 80);
      for (let i = 0; i < 2; i++) f.line(flip(q, [[0.67, 0.42 - i * 0.06], [0.89, 0.45 - i * 0.065]]), 0.012, '#24272a', 192, 165);
      f.fill((g) => g.ellipse(q * 0.5, 0.385, 0.013, 0.013, 0, 0, 7), '#1a1c1e', 255);
    });
    f.fill([[-0.6, 0.36], [0.6, 0.36], [0.66, 0.245], [-0.66, 0.245]], BLACK, 255, 84);
    for (let i = 0; i < 3; i++) f.line([[-0.6, 0.27 + i * 0.03], [0.6, 0.27 + i * 0.03]], 0.008, '#24272a', 255, 165);
    f.line([[-0.78, 0.235], [0.78, 0.235]], 0.014, CHROME, 128, 180);
    plate(f, 0, 0.395, '34 MHL 200');
  }
  {
    const r = rear,
      pane = [[-0.6, 1.02], [0.6, 1.02], [0.5, 1.285], [0.28, 1.302], [-0.28, 1.302], [-0.5, 1.285]];
    r.fill([[-0.98, 0.1], [0.98, 0.1], [0.98, 0.3], [0.78, 0.33], [-0.78, 0.33], [-0.98, 0.3]], BLACK, 255);
    r.glass(pane);
    r.line([...pane, pane[0]], 0.035, BLACK, 192);
    r.line([[0.02, 1.035], [-0.34, 1.055]], 0.014, BLACK, 255, 190);
    r.fill((g) => g.ellipse(0, 1.325, 0.16, 0.01, 0, 0, 7), '#7c0c14', 64);
    r.gap((g) => {
      g.moveTo(-0.72, 1.1);
      g.lineTo(-0.7, 0.93);
      g.lineTo(-0.56, 0.74);
      g.quadraticCurveTo(-0.52, 0.66, -0.42, 0.655);
      g.lineTo(0.42, 0.655);
      g.quadraticCurveTo(0.52, 0.66, 0.56, 0.74);
      g.lineTo(0.7, 0.93);
      g.lineTo(0.72, 1.1);
    });
    r.crease([[-0.55, 0.77], [0, 0.755], [0.55, 0.77]], -0.8, 0.05, 1);
    both((q) => {
      const lamp = flip(q, [[0.4, 0.885], [0.43, 0.79], [0.62, 0.765], [0.97, 0.765], [0.97, 0.925], [0.7, 0.93], [0.5, 0.915]]);
      r.fill(lamp, '#5d0a10', 64);
      for (const [a, b] of [[0.46, 0.665], [0.705, 0.94]])
        r.line(flip(q, [[a, 0.865], [a + 0.02, 0.805], [b, 0.795], [b, 0.875]]), 0.018, '#e6232e', 64);
      r.fill(flip(q, rect(0.72, 0.9, 0.93, 0.915)), '#d9b9a8', 64);
      r.line([...lamp, lamp[0]], 0.005, '#1d0507', 192);
      r.line(flip(q, [[0.685, 0.93], [0.68, 0.765]]), 0.006, '#1d0507', 192);
      r.fill(flip(q, [[0.72, 0.5], [0.93, 0.52], [0.93, 0.36], [0.76, 0.35]]), BLACK, 255, 84);
      r.fill(flip(q, rect(0.74, 0.535, 0.92, 0.55)), '#8e1016', 64);
      r.fill(flip(q, [[0.42, 0.285], [0.68, 0.285], [0.655, 0.205], [0.445, 0.205]]), CHROME, 128, 185);
      r.fill(flip(q, [[0.44, 0.272], [0.66, 0.272], [0.64, 0.218], [0.46, 0.218]]), '#050506', 255, 80);
    });
    for (const x of [-0.24, -0.08, 0.08, 0.24]) r.line([[x, 0.3], [x * 0.94, 0.2]], 0.012, '#24272a', 255, 180);
    star(r, 0, 0.86, 0.058);
    r.write('A 200', 0.3, 0.72, 0.05, CHROME, 128, SANS, { weight: 600 });
    plate(r, 0, 0.5, '34 MHL 200');
  }
  return [side, front, rear];
}
