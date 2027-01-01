/**
 * How legs move when a person walks or runs. Pure maths: no three.js, no state.
 * A cycle u goes from 0 (this foot lands) to 1 (it lands again); the other leg is half a cycle behind.
 * On the ground the foot stays where it landed and the joints follow from that, so it never slides.
 * In the air the joints follow fixed poses, joined smoothly to both ends.
 * Angles in radians: thigh forward, knee bent, foot toes down. Lengths in metres, for the 1.75 m figure.
 */
const THIGH = 0.42,
  ANKLE = [-0.385, -0.03], // ankle seen from the knee: y, z
  SHIN = Math.hypot(...ANKLE),
  TILT = Math.atan2(-ANKLE[1], -ANKLE[0]),
  SOLE = -0.084, // sole, ball and heel seen from the ankle
  BALL = 0.13,
  HEEL = -0.04,
  HIP = 0.89;
export const FOOT = { y: ANKLE[0], z: ANKLE[1] };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  ss = (v) => ((v = clamp(v, 0, 1)), v * v * (3 - 2 * v)),
  mix = (a, b, t) => a + (b - a) * t,
  deg = Math.PI / 180;

/** Poses in the air, as [part of the swing, thigh, knee, ankle], in degrees. */
const AIR = [0.15, 0.35, 0.55, 0.72, 0.88],
  RUN = {
    thigh: [-16, 14, 42, 53, 46],
    knee: [66, 110, 102, 70, 32],
    foot: [30, 14, 2, -4, -5],
  },
  WALK = {
    thigh: [0, 17, 27, 30, 27],
    knee: [56, 66, 48, 25, 9],
    foot: [8, -5, -7, -7, -7],
  };

/** Everything that depends on speed (m/s) only. `run` is 0 for a walk and 1 for a full run. */
export function stride(v) {
  const run = ss((v - 2.2) / 3.2),
    step = mix(0.3 + 0.22 * v, 0.5 + 0.24 * v, run), // metres from one foot to the other
    down = Math.min(0.62, 0.82 / (2 * step)), // part of the cycle a foot is on the ground
    travel = down * 2 * step,
    front = mix(0.07 + travel * 0.4, 0.36, run),
    air = Math.max(0, 0.5 - down), // part of the cycle with both feet in the air
    hop = ss(air / 0.12),
    high = Math.min(0.055, (9.8 * ((air * 2 * step) / Math.max(v, 0.1)) ** 2) / 8);
  return { v, run, step, down, travel, front, air, hop, high, low: mix(0.024, 0.06, run), turn: (Math.PI * v) / step };
}
/** Height of the hips against standing, at cycle u of either leg. */
export function bob(g, u) {
  const q = (((u % 0.5) + 0.5) % 0.5) + 0,
    walk = -0.013 * Math.cos(4 * Math.PI * (u - 0.05));
  let run = 0;
  if (g.air > 0) {
    if (q < g.down) run = -((4 * g.high * g.down) / (Math.PI * g.air)) * Math.sin((Math.PI * q) / g.down);
    else {
      const x = (q - g.down) / g.air;
      run = 4 * g.high * x * (1 - x);
    }
  }
  return -g.low + mix(walk, run, g.hop);
}
/** Joints while the foot is on the ground; x goes from 0 (lands) to 1 (pushes off). */
function ground(g, x, o) {
  const land = mix(-0.34, -0.1, g.run) * (1 - ss(x / 0.16)),
    lift = mix(0.95, 1.12, g.run) * clamp((x - 0.42) / 0.58, 0, 1) ** 1.6,
    pitch = land + lift,
    sin = Math.sin(pitch),
    cos = Math.cos(pitch),
    c = pitch < 0 ? HEEL : BALL,
    at = g.front - g.travel * x - (pitch < 0 ? BALL - HEEL : 0),
    z = at - (SOLE * sin + c * cos),
    y = -(SOLE * cos - c * sin) - (HIP + bob(g, x * g.down)),
    d = clamp(Math.hypot(y, z), 0.3, THIGH + SHIN - 0.004),
    a = Math.atan2(z, -y) + Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1)),
    k = Math.PI - Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1)) - TILT;
  o.thigh = a;
  o.knee = k;
  o.foot = pitch + a - k;
  return o;
}
const A = {},
  B = {},
  C = {},
  D = {},
  T = [0, ...AIR, 1],
  V = new Array(7),
  M = new Array(7);
/** Joint angles of one leg at cycle u, written to o: thigh, knee, foot. */
export function leg(g, u, o) {
  u -= Math.floor(u);
  if (u < g.down) return ground(g, u / g.down, o);
  const w = (u - g.down) / (1 - g.down),
    e = 0.04,
    rate = (1 - g.down) / (g.down * e),
    size = Math.min(1, g.travel / 0.72);
  ground(g, 1 - e, A);
  ground(g, 1, B);
  ground(g, 0, C);
  ground(g, e, D);
  for (const k of ['thigh', 'knee', 'foot']) {
    V[0] = B[k];
    V[6] = C[k];
    for (let i = 0; i < 5; i++) V[i + 1] = mix(WALK[k][i] * (k === 'knee' ? Math.sqrt(size) : size), RUN[k][i], g.run) * deg;
    M[0] = clamp((B[k] - A[k]) * rate, -9, 9);
    M[6] = clamp((D[k] - C[k]) * rate, -9, 9);
    for (let i = 1; i < 6; i++) {
      const p = (V[i] - V[i - 1]) / (T[i] - T[i - 1]),
        n = (V[i + 1] - V[i]) / (T[i + 1] - T[i]);
      M[i] = (p * (T[i + 1] - T[i]) + n * (T[i] - T[i - 1])) / (T[i + 1] - T[i - 1]);
    }
    let i = 0;
    while (i < 5 && w > T[i + 1]) i++;
    const h = T[i + 1] - T[i],
      t = (w - T[i]) / h,
      t2 = t * t,
      t3 = t2 * t;
    o[k] = (2 * t3 - 3 * t2 + 1) * V[i] + (t3 - 2 * t2 + t) * h * M[i] + (3 * t2 - 2 * t3) * V[i + 1] + (t3 - t2) * h * M[i + 1];
  }
  return o;
}
/**
 * One arm at cycle u of the leg on the same side; written to o. Angles in radians.
 * swing: upper arm forward of straight down in the world, bend: elbow, turn: forearm towards the middle, out: elbow away from the body.
 * A runner keeps the elbow near a right angle and drives it back: the hand goes from the hip pocket to the chest,
 * on its own side. The elbow opens a little on the way back and closes at the front, a moment after the shoulder.
 */
export function arm(g, u, o) {
  const jog = ss((g.v - 1.9) / 1.1), // arms bend as soon as there is a moment in the air
    at = mix(0.45, 0.36, g.run), // furthest forward together with the other knee
    a = 2 * Math.PI * (u - at),
    f = Math.cos(a),
    late = Math.cos(a - 0.5),
    back = Math.max(0, Math.sin(a)) ** 2, // on the way back
    ahead = mix(0.2, 0.42, g.run),
    behind = mix(0.52, 0.92, g.run),
    size = 0.08 + 0.3 * g.travel;
  o.swing = mix(size * f - 0.1, (ahead - behind) / 2 + ((ahead + behind) / 2) * (f + 0.1 * Math.cos(2 * a) - 0.1), jog);
  o.bend = mix(0.14 + 0.22 * Math.max(0, f), mix(1.4, 1.5, g.run) + 0.2 * late - 0.26 * back, jog);
  o.turn = jog * (0.07 + 0.11 * Math.max(0, f));
  o.out = jog * (0.03 + 0.1 * Math.max(0, -f));
  o.reach = jog * f * mix(0.008, 0.02, g.run); // the shoulder itself goes along
  return o;
}
/** Where heel and ball of the foot are, seen from the ground under the hips. For tests. */
export function sole(g, u) {
  const o = leg(g, u, {}),
    b = o.thigh - o.knee - TILT,
    z = THIGH * Math.sin(o.thigh) + SHIN * Math.sin(b),
    y = HIP + bob(g, u) - THIGH * Math.cos(o.thigh) - SHIN * Math.cos(b),
    p = o.foot - o.thigh + o.knee,
    at = (c) => [z + SOLE * Math.sin(p) + c * Math.cos(p), y + SOLE * Math.cos(p) - c * Math.sin(p)];
  return { heel: at(HEEL), ball: at(BALL), ...o };
}
