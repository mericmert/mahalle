import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute } from 'three';
import { Mesh, MeshStandardMaterial, Shape, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { Humanoid } from './humanoid.js';
import { heroHead } from './heroHead.js';
import { wavyLengths } from './hair.js';
import { drape, ZIP } from './body.js';

/**
 * How CEYDA looks. Modelled in code after pictures the player gave; they are not in the project.
 * From them: the face, the hair, the white zip-up top, the light jeans and the two necklaces. The shoes are invented.
 */
const HAIR = '#2f1c16',
  TIPS = '#5c392b',
  WHITE = 0xf6f5f2,
  HIPS = 0.95; // the chest joint above the floor: the top is measured from the floor, its parts hang from the joint

const SLIM = 0.92; // narrower shoulders than the shared body has

/** Points in front of the neck from one side to the other, lowest in the middle, for a chain. */
const loop = (nape, front, n = 96) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n - 0.5) * Math.PI,
      k = (1 + Math.cos(a)) / 2; // 1 in front
    return [Math.sin(a) * 0.075, nape + (front - nape) * k ** 1.5, Math.cos(a) * 0.07];
  });

/** The stand-up collar. In front it folds open and runs down both sides of the V to the zip. */
function collar() {
  const side = new CatmullRomCurve3(
      [
        [0.002, ZIP - HIPS, 0.13],
        [0.022, 0.395, 0.12],
        [0.045, 0.455, 0.1],
        [0.066, 0.49, 0.062],
        [0.078, 0.508, 0.01],
        [0.055, 0.518, -0.05],
        [0, 0.52, -0.075],
      ].map((q) => new Vector3(...q)),
      false,
      'centripetal',
    ),
    N = 44,
    half = side.getPoints(N),
    line = [...half, ...half.slice(0, -1).reverse().map((q) => new Vector3(-q.x, q.y, q.z))],
    n = line.length,
    // across the strip: how far up it is, and how far off the body
    ROWS = [[0, 0.0005], [0, 0.0045], [0.35, 0.007], [0.7, 0.0095], [1, 0.0115], [1, 0.0085], [0.5, 0.0045]], // prettier-ignore
    at = [],
    index = [];
  for (const [up, off] of ROWS) {
    const pts = line.map((q, i) => {
      const t = Math.min(i, n - 1 - i) / N, // 0 at the zip, 1 at the nape
        open = Math.min(1, t / 0.45),
        tall = 0.012 * Math.min(1, t * 12) + 0.03 * open ** 1.5,
        fold = (1 - open) * 0.014 * Math.min(1, t * 9); // the open part lies outwards on the chest
      return [q.x + Math.sign(q.x) * up * fold, q.y + up * tall * (0.25 + 0.75 * open), q.z];
    });
    for (const q of drape('fitted', pts, off)) at.push(q.x, q.y, q.z);
  }
  for (let k = 0; k < ROWS.length - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const a = k * n + i,
        b = a + n;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A small flat star with rounded points. */
function star(r) {
  const s = new Shape();
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      q = i % 2 ? r * 0.55 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q);
  }
  return new ExtrudeGeometry(s, { depth: 0.0008, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 2 });
}

export function ceydaLook() {
  const skin = '#e3b092',
    head = heroHead({
      skin,
      hair: HAIR,
      tips: TIPS,
      waves: true,
      comb: { seed: 47, part: 0.022, calm: 0.95, count: 150, fine: 0.72, drop: 0.17, low: 0.004, frame: 0.98, gap: 0.004 },
      beard: 0,
      brow: 0.58,
      arch: 0.62,
      browTone: '58,37,29',
      lash: 3,
      lips: ['#b03a35', '#cc5650'],
      iris: ['#22120c', '#432516', '#150a07'],
      smile: 1.1,
      soft: 1,
      glam: 1,
      shape: [0.87, 0.985, 0.94],
    }),
    h = new Humanoid({
      head,
      skin,
      top: WHITE,
      bottom: 0x86acd8,
      shoes: 0xf1efe9,
      fitted: true,
      zip: true,
      neck: 0.074,
      scale: 0.95,
    }),
    add = (geo, mat, joint = h.chest) => {
      const m = new Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      joint.add(m);
      return m;
    };
  head.position.y -= 0.006;
  h.body.scale.x = SLIM;
  head.scale.x /= SLIM;
  // Nearly straight from the parting, loose waves only towards the tips, in front of both shoulders down to the waist
  add(
    wavyLengths(HAIR, TIPS, {
      seed: 29,
      calm: 0.5,
      front: [
        [[-0.078, 0.72, 0.005], [-0.1, 0.53, 0.066], [-0.112, 0.27, 0.138], [-0.098, -0.02, 0.142], 92, [0.076, 0.046], 0.0046],
        [[0.078, 0.72, 0.005], [0.102, 0.53, 0.066], [0.116, 0.27, 0.138], [0.106, 0, 0.142], 86, [0.074, 0.046], 0.0046],
      ], // prettier-ignore
    }),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }),
  );
  add(collar(), new MeshStandardMaterial({ color: WHITE, roughness: 0.85, side: DoubleSide }));
  const gold = new MeshStandardMaterial({ color: 0xe0b860, roughness: 0.28, metalness: 0.85 }),
    steel = new MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.35, metalness: 0.8 });
  // Two fine gold chains that lie on the skin: a small star on the upper one, a round pendant on the lower one
  for (const [nape, front, pendant] of [
    [0.53, 0.452, star(0.0085)],
    [0.522, 0.424, new CylinderGeometry(0.0062, 0.0062, 0.002, 24).rotateX(Math.PI / 2)],
  ]) {
    const ring = drape('fitted', loop(nape, front), 0.0015).filter((q) => Math.abs(q.x) < (q.y + HIPS - ZIP) * 0.36 + 0.001);
    add(new TubeGeometry(new CatmullRomCurve3(ring), 60, 0.00095, 6), gold);
    const m = add(pendant, gold);
    m.position.copy(ring[Math.floor(ring.length / 2)]);
    m.position.y -= 0.008;
    m.position.z += 0.003;
    m.rotation.x = -0.35;
  }
  // The slider of the zip, and the button of the jeans
  const [pull, button] = drape('fitted', [[0, ZIP - HIPS - 0.008, 0.13], [0, 0.945 - HIPS, 0.13]], 0.003); // prettier-ignore
  const tab = add(new CylinderGeometry(0.0032, 0.0042, 0.02, 10), steel);
  tab.position.copy(pull);
  tab.position.y -= 0.006;
  tab.scale.z = 0.45;
  const stud = add(new SphereGeometry(0.0075, 16, 10), steel);
  stud.position.copy(button);
  stud.scale.z = 0.4;
  return h;
}
