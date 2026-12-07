const MAX_SEGMENTS = 24;
const MAX_SAMPLE_DEPTH = 10;
const FLATNESS_SQUARED = 0.25 ** 2;

function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function samePoint(a, b) {
  return a.x === b.x && a.y === b.y;
}

export function splitCubic(start, { c1, c2, to }, t) {
  const a = lerp(start, c1, t);
  const b = lerp(c1, c2, t);
  const c = lerp(c2, to, t);
  const d = lerp(a, b, t);
  const e = lerp(b, c, t);
  const middle = lerp(d, e, t);
  return [{ c1: a, c2: d, to: middle }, { c1: e, c2: c, to }];
}

function chordDistanceSquared(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const px = point.x - start.x;
  const py = point.y - start.y;
  const chordSquared = dx * dx + dy * dy;
  const t = chordSquared ? Math.max(0, Math.min(1, (px * dx + py * dy) / chordSquared)) : 0;
  return (px - dx * t) ** 2 + (py - dy * t) ** 2;
}

function sampleCubic(points, start, segment, depth) {
  const { c1, c2, to } = segment;
  if (depth === MAX_SAMPLE_DEPTH || (chordDistanceSquared(c1, start, to) <= FLATNESS_SQUARED
    && chordDistanceSquared(c2, start, to) <= FLATNESS_SQUARED)) {
    points.push(to);
    return;
  }
  const [left, right] = splitCubic(start, segment, 0.5);
  sampleCubic(points, start, left, depth + 1);
  sampleCubic(points, left.to, right, depth + 1);
}

function measure(points) {
  const { x, y } = points[0];
  const bounds = { minX: x, minY: y, maxX: x, maxY: y };
  const cumulative = [0];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const point = points[i];
    const previous = points[i - 1];
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    cumulative.push(length);
    bounds.minX = Math.min(bounds.minX, point.x);
    bounds.minY = Math.min(bounds.minY, point.y);
    bounds.maxX = Math.max(bounds.maxX, point.x);
    bounds.maxY = Math.max(bounds.maxY, point.y);
  }
  const half = length / 2;
  const i = cumulative.findIndex(distance => distance >= half);
  const label = i > 0
    ? lerp(points[i - 1], points[i], (half - cumulative[i - 1]) / (cumulative[i] - cumulative[i - 1]))
    : points[0];
  return { bounds, length, label };
}

export function makeSoftRoute(start, segments) {
  if (segments.length > MAX_SEGMENTS) return null;

  let d = `M ${start.x} ${start.y}`;
  let end = start;
  let endAngle = 0;
  const points = [start];
  const pathSegments = [];
  for (const segment of segments) {
    const { c1, c2, to } = segment;
    let tangentFrom = end;
    if (c1) {
      if (samePoint(end, to) && samePoint(c1, to) && samePoint(c2, to)) continue;
      d += ` C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${to.x} ${to.y}`;
      sampleCubic(points, end, segment, 0);
      // Coincident controls have a zero derivative. Use the first nonzero direction.
      if (!samePoint(c2, to)) tangentFrom = c2;
      else if (!samePoint(c1, to)) tangentFrom = c1;
    } else {
      if (samePoint(end, to)) continue;
      d += ` L ${to.x} ${to.y}`;
      points.push(to);
    }
    endAngle = Math.atan2(to.y - tangentFrom.y, to.x - tangentFrom.x);
    end = to;
    pathSegments.push(segment);
  }

  return { d, points, start, end, endAngle, segments: pathSegments, ...measure(points) };
}
