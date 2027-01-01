/**
 * Traffic light timing, free of rendering. t: seconds. group: 0 main road, 1 side road or nothing (a pedestrian crossing).
 * Returns 'green', 'amber', 'red' or 'ready' (red and amber together, just before green).
 */
export const CYCLE = 34;
const GREEN = { junction: [[0, 16], [20, 29]], crossing: [[0, 20]] }; // prettier-ignore
const AMBER = 2.5,
  READY = 1.2;
export function phase(t, kind = 'junction', group = 0) {
  const k = ((t % CYCLE) + CYCLE) % CYCLE,
    [a, b] = GREEN[kind][group];
  if (k >= a && k < b) return 'green';
  if (k >= b && k < b + AMBER) return 'amber';
  if ((a - k + CYCLE) % CYCLE <= READY) return 'ready';
  return 'red';
}
