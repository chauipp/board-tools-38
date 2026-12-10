const SPEED = 350; // Canvas units per second.
const PAIR_GAP = 0.24;
const MAX_INTERVAL = 3;

/** @param {number} length */
export function edgeMotionTiming(length) {
  if (!Number.isFinite(length) || length <= 0) return null;
  const travel = length / SPEED;
  const pairDuration = travel + PAIR_GAP;
  const interval = Math.min(MAX_INTERVAL, pairDuration);
  return { travel, gap: PAIR_GAP, interval, lanes: Math.ceil(pairDuration / interval) };
}
