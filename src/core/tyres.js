import { clamp, damp, smooth, lerp } from './mathx.js';

/**
 * How the car moves: two axles whose sideways grip fades once they slide.
 * u: forward speed, w: sideways speed, r: turning rate, steer: front wheel angle. Positive w, r and
 * steer all point to the same side. Below about 4 m/s it follows its wheels exactly, like parking.
 */
export const A = 1.21,
  B = 1.342,
  BASE = A + B; // centre of mass to front and rear axle, metres
const K2 = 1.75,
  GRIP_F = 6.1,
  GRIP_R = 6.5,
  STEP = 1 / 240;
const side = (slip, grip) => -grip * Math.sin(1.35 * Math.atan(9 * slip));

/** c: { u, w, r, steer, rest }, rest is set here. input: { turn -1..1, gas 0..1, brake 0..1, hand }. Returns how hard the rear tyres slide, 0..1. */
export function stepCar(c, { turn = 0, gas = 0, brake = 0, hand = false, top = 17 }, dt) {
  const n = Math.max(1, Math.ceil(dt / STEP)),
    h = dt / n;
  let slide = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.hypot(c.u, c.w),
      beta = v > 2 ? Math.atan2(c.w, Math.abs(c.u)) : 0,
      sliding = smooth(0.1, 0.24, Math.abs(beta)) * (c.u > 0 ? 1 : 0);
    // Steering: gentle at speed, full lock in a slide, and the wheels lean into the slide by themselves a little.
    const grip = Math.min(0.58, Math.atan((BASE * 8.4) / Math.max(v * v, 1)) + 0.03),
      lock = lerp(hand && v > 4 ? Math.max(grip, 0.34) : grip, 0.5, sliding),
      want = clamp(turn * lock + beta * 0.62 * sliding, -0.64, 0.64);
    c.steer = damp(c.steer, want, sliding > 0.5 || hand ? 9 : turn ? 5.5 : 8, h);
    let fx = 0; // along the car
    if (gas) fx = c.u < 0 ? 9 : 5.4 * (1 - clamp(c.u / top, 0, 1.4) ** 1.6) * (1 + 1.25 * sliding);
    else if (brake) {
      // stop first, stand for a moment, and only then reverse
      if (c.u > 0.4) c.rest = 0.35;
      else if (c.rest > 0) c.rest -= h;
      fx = c.u > 0.4 ? -9.5 : c.rest > 0 ? -Math.sign(c.u) * Math.min(Math.abs(c.u) / h, 9.5) : c.u > -5 ? -3.4 : 0;
    } else fx = -Math.sign(c.u) * Math.min(Math.abs(c.u) / h, c.u < 0 ? 5.5 : Math.max(0.5 + 0.28 * c.u, 2.2 - c.u)); // no pedal: reverse stops at once, forward rolls out
    if (!brake) c.rest = 0;
    if (hand) fx = -Math.sign(c.u) * Math.min(Math.abs(c.u) / h, gas ? 2 : 4.8);
    const slipF = Math.atan2(c.w + A * c.r, Math.max(Math.abs(c.u), 1)) - c.steer,
      slipR = Math.atan2(c.w - B * c.r, Math.max(Math.abs(c.u), 1)),
      gripR = GRIP_R * (hand ? 0.15 : 1) * (1 - 0.3 * gas * sliding);
    const F = side(slipF, GRIP_F),
      R = side(slipR, gripR),
      cos = Math.cos(c.steer),
      sin = Math.sin(c.steer);
    const du = fx - F * sin + c.w * c.r,
      dw = F * cos + R - c.u * c.r,
      dr =
        (A * F * cos - B * R) / K2 +
        (hand ? turn * 2.6 * smooth(6, 10, v) * (1 - smooth(0.3, 0.7, Math.abs(beta))) : 0) -
        c.r * (0.5 + 5 * smooth(0.6, 1.1, Math.abs(beta)));
    const k = smooth(2.5, 5, c.u),
      rk = (c.u / BASE) * Math.tan(c.steer);
    c.u += (hand || (!gas && !brake)) && Math.abs(c.u) < 0.05 ? -c.u : (k ? du : fx) * h;
    c.r = lerp(rk, c.r + dr * h, k);
    c.w = lerp(c.r * B, c.w + dw * h, k);
    slide = Math.max(slide, k * clamp((Math.abs(c.w - B * c.r) - 1.3) / 4.5, 0, 1));
  }
  return slide;
}
