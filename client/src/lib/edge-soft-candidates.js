import { makeSoftRoute } from './edge-soft-segments.js';

export function directSoftRoute(from, to) {
  const start = from.point;
  const end = to.point;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const outward = ({ x, y }) => Math.abs(dx * y - dy * x) <= 0.25;
  if (outward(from.normal) && outward(to.normal)
      && dx * from.normal.x + dy * from.normal.y > 0
      && dx * to.normal.x + dy * to.normal.y < 0) {
    return makeSoftRoute(start, [{ to: end }]);
  }

  const handle = Math.min(120, Math.hypot(dx, dy) * 0.45);
  const c1 = { x: start.x + from.normal.x * handle, y: start.y + from.normal.y * handle };
  const c2 = { x: end.x + to.normal.x * handle, y: end.y + to.normal.y * handle };
  return makeSoftRoute(start, [{ c1, c2, to: end }]);
}
