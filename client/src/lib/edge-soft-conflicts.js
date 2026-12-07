const CLEARANCE = 6;
const CELL = 128;
const MAX_CELLS = 64;
const MAX_COMPARISONS = 4096;
const MAX_BOUND_CHECKS = MAX_COMPARISONS * 4;
const EPSILON = 1e-8;

function near(a, b) {
  return a.minX <= b.maxX + CLEARANCE && b.minX <= a.maxX + CLEARANCE &&
    a.minY <= b.maxY + CLEARANCE && b.minY <= a.maxY + CLEARANCE;
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearbySegments(points, bounds) {
  const segments = [];
  let offset = 0;
  for (let index = 0; index < points.length - 1; index++) {
    const start = points[index];
    const end = points[index + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length <= EPSILON) continue;
    const box = { minX: Math.min(start.x, end.x), maxX: Math.max(start.x, end.x),
      minY: Math.min(start.y, end.y), maxY: Math.max(start.y, end.y) };
    if (near(box, bounds)) {
      segments.push({ start, dx, dy, length, index, offset, bounds: box,
        previous: index > 0 ? points[index - 1] : null });
    }
    offset += length;
  }
  return segments;
}

function spaced(segments, limit) {
  return segments.length <= limit ? segments : Array.from({ length: limit }, (_, i) =>
    segments[Math.floor(i * (segments.length - 1) / (limit - 1 || 1))]);
}

function crossesAtVertex(vertex, other) {
  return vertex.previous && cross(other.dx, other.dy,
    vertex.previous.x - vertex.start.x, vertex.previous.y - vertex.start.y) *
    cross(other.dx, other.dy, vertex.dx, vertex.dy) < -EPSILON;
}

function coveredLength(intervals) {
  if (intervals.length === 0) return 0;
  intervals.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [left, right] = intervals[0];
  for (let i = 1; i < intervals.length; i++) {
    const [start, end] = intervals[i];
    if (start > right + EPSILON) {
      if (right - left >= 8) total += right - left;
      left = start;
    }
    right = Math.max(right, end);
  }
  if (right - left >= 8) total += right - left;
  return total;
}

function measureConflicts(a, b) {
  const sites = [];
  if (!near(a.bounds, b.bounds)) return { crossings: 0, overlap: 0, sites };

  let segmentsA = nearbySegments(a.points, b.bounds);
  let segmentsB = nearbySegments(b.points, a.bounds);
  if (segmentsA.length * segmentsB.length > MAX_BOUND_CHECKS) {
    const limitA = Math.max(64, Math.floor(MAX_COMPARISONS / segmentsB.length));
    segmentsA = spaced(segmentsA, limitA);
    segmentsB = spaced(segmentsB, Math.floor(MAX_COMPARISONS / segmentsA.length));
  }
  const endpointsB = [b.points[0], b.points.at(-1)];
  const shared = [a.points[0], a.points.at(-1)].filter(point =>
    point && endpointsB.some(other => other && distance(point, other) < EPSILON));
  const intervals = [];
  let comparisons = 0;
  compare:
  for (const first of segmentsA) {
    for (const second of segmentsB) {
      if (!near(first.bounds, second.bounds)) continue;
      if (++comparisons > MAX_COMPARISONS) break compare;
      const dx = second.start.x - first.start.x;
      const dy = second.start.y - first.start.y;
      const determinant = cross(first.dx, first.dy, second.dx, second.dy);
      if (Math.abs(determinant) <= 0.12 * first.length * second.length) {
        const gapStart = cross(first.dx, first.dy, dx, dy) / first.length;
        const gapEnd = gapStart + determinant / first.length;
        const direction = (second.dx * first.dx + second.dy * first.dy) / first.length;
        const base = (dx * first.dx + dy * first.dy) / first.length;
        let low = 0;
        let high = 1;
        const gapChange = gapEnd - gapStart;
        if (Math.abs(gapChange) > EPSILON) {
          const t1 = (-CLEARANCE - gapStart) / gapChange;
          const t2 = (CLEARANCE - gapStart) / gapChange;
          low = Math.max(low, Math.min(t1, t2));
          high = Math.min(high, Math.max(t1, t2));
        } else if (Math.abs(gapStart) > CLEARANCE) {
          continue;
        }
        if (high > low) {
          const p1 = base + low * direction;
          const p2 = base + high * direction;
          const left = Math.max(0, Math.min(p1, p2));
          const right = Math.min(first.length, Math.max(p1, p2));
          if (right > left) intervals.push([first.offset + left, first.offset + right]);
        }
      }
      if (Math.abs(determinant) <= EPSILON) continue;
      const t = cross(dx, dy, second.dx, second.dy) / determinant;
      const u = cross(dx, dy, first.dx, first.dy) / determinant;
      if (t < -EPSILON || u < -EPSILON || t >= 1 - EPSILON || u >= 1 - EPSILON) continue;
      if (t <= EPSILON && !crossesAtVertex(first, second)) continue;
      if (u <= EPSILON && !crossesAtVertex(second, first)) continue;
      const point = { x: first.start.x + t * first.dx, y: first.start.y + t * first.dy };
      if (shared.some(end => distance(end, point) < 8) || sites.some(site => distance(site.point, point) <= 2)) continue;
      sites.push({ point, aIndex: first.index, bIndex: second.index });
    }
  }
  return { crossings: sites.length, overlap: Math.min(coveredLength(intervals), a.length, b.length), sites };
}

function comparePath(a, b) {
  const lengthOrder = b.length - a.length || a.points.length - b.points.length;
  if (lengthOrder) return lengthOrder;
  for (let i = 0; i < a.points.length; i++) {
    const pointOrder = a.points[i].x - b.points[i].x || a.points[i].y - b.points[i].y;
    if (pointOrder) return pointOrder;
  }
  return 0;
}

export function routeConflicts(a, b) {
  // Measure projected coverage in a stable direction even when callers swap routes.
  if (comparePath(a, b) <= 0) return measureConflicts(a, b);
  const { crossings, overlap, sites } = measureConflicts(b, a);
  return { crossings, overlap, sites: sites.map(({ point, aIndex, bIndex }) =>
    ({ point, aIndex: bIndex, bIndex: aIndex })) };
}

function cells(bounds, padding = 0) {
  const x0 = Math.floor((bounds.minX - padding) / CELL);
  const x1 = Math.floor((bounds.maxX + padding) / CELL);
  const y0 = Math.floor((bounds.minY - padding) / CELL);
  const y1 = Math.floor((bounds.maxY + padding) / CELL);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > MAX_CELLS) return null;
  const keys = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) keys.push(`${x}:${y}`);
  }
  return keys;
}

export function createRouteIndex() {
  const entries = new Map();
  const buckets = new Map();
  const long = new Set();
  return {
    add(id, route) {
      entries.set(id, { id, route });
      const keys = cells(route.bounds);
      if (!keys) {
        long.add(id);
        return;
      }
      for (const key of keys) {
        if (!buckets.has(key)) buckets.set(key, new Set());
        buckets.get(key).add(id);
      }
    },
    query(bounds) {
      const keys = cells(bounds, CLEARANCE);
      const ids = keys ? new Set(long) : entries.keys();
      for (const key of keys ?? []) {
        for (const id of buckets.get(key) ?? []) ids.add(id);
      }
      return Array.from(ids, id => entries.get(id))
        .filter(entry => near(entry.route.bounds, bounds))
        .sort((a, b) => String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0);
    },
  };
}
