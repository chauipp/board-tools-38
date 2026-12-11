export const DEFAULT_EDGE_MOTION = Object.freeze({ speed: 350, gap: 0.24, interval: 3 });
export const EDGE_MOTION_LIMITS = {
  speed: { min: 50, max: 1000, step: 1 },
  gap: { min: 0.01, max: 2, step: 0.01 },
  interval: { min: 0.5, max: 10, step: 0.01 }
};

export function readEdgeMotionPrefs(storage) {
  try {
    const saved = JSON.parse(storage.getItem("boardtools.edgeMotionPrefs"));
    return Object.fromEntries(Object.entries(EDGE_MOTION_LIMITS).map(([key, { min, max }]) => {
      const value = saved?.[key];
      return [key, Number.isFinite(value) && value >= min && value <= max ? value : DEFAULT_EDGE_MOTION[key]];
    }));
  } catch {
    return DEFAULT_EDGE_MOTION;
  }
}

/** @param {number} length @param {{ speed: number, gap: number, interval: number }} [prefs] */
export function edgeMotionTiming(length, prefs = DEFAULT_EDGE_MOTION) {
  if (!Number.isFinite(length) || length <= 0) return null;
  const { speed, gap } = prefs;
  const travel = length / speed;
  const pairDuration = travel + gap;
  const interval = Math.min(prefs.interval, pairDuration);
  return { travel, gap, interval, lanes: Math.ceil(pairDuration / interval) };
}
