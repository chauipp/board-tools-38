import { createRouteIndex, routeConflicts } from "./edge-soft-conflicts.js";
import { makeSoftRoute } from "./edge-soft-segments.js";

const END_CLEARANCE = 18;
const BRIDGE_SPACING = 24;
const HALF_WIDTH = 7;
const HEIGHT = 4;
const GAP_RADIUS = 2.75;
const MAX_PER_ROUTE = 2;
const MAX_PER_BOARD = 40;
const MAX_NEIGHBOURS = 24;
const EPSILON = 1e-8;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const compareId = (a, b) => String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
const horizontalness = (a, b) => Math.abs(b.x - a.x) / distance(a, b);

function straightAtSample(route, sampleIndex) {
  let startIndex = 0;
  for (const [index, segment] of route.segments.entries()) {
    const endIndex = route.points.indexOf(segment.to, startIndex + 1);
    if (sampleIndex < endIndex) return segment.c1 ? null : { index, start: route.points[startIndex], end: segment.to };
    startIndex = endIndex;
  }
  return null;
}

function straightAtPoint(route, point) {
  for (const [index, segment] of route.segments.entries()) {
    if (segment.c1) continue;
    const start = index ? route.segments[index - 1].to : route.start;
    const end = segment.to;
    const length = distance(start, end);
    const dx = (end.x - start.x) / length;
    const dy = (end.y - start.y) / length;
    const px = point.x - start.x;
    const py = point.y - start.y;
    const offset = px * dx + py * dy;
    if (Math.abs(px * dy - py * dx) <= EPSILON && offset >= HALF_WIDTH && length - offset >= HALF_WIDTH) {
      return { index, dx, dy };
    }
  }
  return null;
}

function makeArc(point, { dx, dy }, side) {
  const along = offset => ({ x: point.x + offset * dx, y: point.y + offset * dy });
  const start = along(-HALF_WIDTH);
  const end = along(HALF_WIDTH);
  const peak = { x: point.x - side * HEIGHT * dy, y: point.y + side * HEIGHT * dx };
  const handle = HALF_WIDTH / 2;
  return makeSoftRoute(start, [
    { c1: along(-handle), c2: { x: peak.x - handle * dx, y: peak.y - handle * dy }, to: peak },
    { c1: { x: peak.x + handle * dx, y: peak.y + handle * dy }, c2: along(handle), to: end },
  ]);
}

function centerDistance(a, b) {
  return (a.minX + a.maxX - b.minX - b.maxX) ** 2 + (a.minY + a.maxY - b.minY - b.maxY) ** 2;
}

function findPlacement(over, under, line, point, ids, index, obstacles, intersectsRect) {
  for (const side of [line.dx >= 0 ? -1 : 1, line.dx >= 0 ? 1 : -1]) {
    const arc = makeArc(point, line, side);
    const crossing = routeConflicts(arc, under);
    if (crossing.crossings !== 1) continue;
    const gap = crossing.sites[0].point;
    if (distance(gap, under.start) < END_CLEARANCE || distance(gap, under.end) < END_CLEARANCE) continue;
    if (obstacles.some(rect => intersectsRect(arc, rect))) continue;

    const neighbours = index.query(arc.bounds).filter(({ id }) => !ids.includes(id));
    if (neighbours.length > MAX_NEIGHBOURS) continue;
    const chord = makeSoftRoute(arc.start, [{ to: arc.end }]);
    if (neighbours.some(({ route }) => {
      const changed = routeConflicts(arc, route).sites;
      if (!changed.length) return false;
      const original = routeConflicts(chord, route).sites;
      return changed.some(site => !original.some(prior => distance(prior.point, site.point) <= EPSILON));
    })) continue;

    const segments = [
      ...over.segments.slice(0, line.index), { to: arc.start }, ...arc.segments,
      ...over.segments.slice(line.index),
    ];
    const route = makeSoftRoute(over.start, segments);
    if (!route) return null;
    return { route: { ...over, ...route }, gap: { at: gap, r: GAP_RADIUS } };
  }
  return null;
}

export function addSoftBridges(routes, obstacles, intersectsRect) {
  const result = new Map(routes);
  const ids = [...routes.keys()].sort(compareId);
  const order = new Map(ids.map((id, i) => [id, i]));
  const index = createRouteIndex();
  for (const id of ids) index.add(id, routes.get(id));
  const rectangles = obstacles.map(({ cx, cy, w, h }) => ({ x: cx - w / 2, y: cy - h / 2, w, h }));
  const bridgeCounts = new Map();
  const occupied = new Map();
  let total = 0;

  for (const aId of ids) {
    const a = routes.get(aId);
    if (!a.segments) continue;
    const neighbours = index.query(a.bounds)
      .filter(({ id, route }) => order.get(id) > order.get(aId) && route.segments)
      .sort((first, second) => centerDistance(a.bounds, first.route.bounds) - centerDistance(a.bounds, second.route.bounds))
      .slice(0, MAX_NEIGHBOURS)
      .sort((first, second) => order.get(first.id) - order.get(second.id));

    for (const { id: bId } of neighbours) {
      const b = routes.get(bId);
      for (const { point, aIndex, bIndex } of routeConflicts(a, b).sites) {
        const participants = [aId, bId];
        if (participants.some(id => occupied.get(id)?.some(other => distance(other, point) < BRIDGE_SPACING)
          || routes.get(id).gaps?.some(gap => distance(gap.at, point) < BRIDGE_SPACING))) continue;

        const horizontalA = horizontalness(a.points[aIndex], a.points[aIndex + 1]);
        const horizontalB = horizontalness(b.points[bIndex], b.points[bIndex + 1]);
        const lineA = straightAtSample(a, aIndex);
        const lineB = straightAtSample(b, bIndex);
        const overA = lineA && (!lineB || horizontalA >= horizontalB);
        const original = overA ? lineA : lineB;
        if (!original || distance(original.start, point) < END_CLEARANCE || distance(original.end, point) < END_CLEARANCE) continue;

        const [overId, underId] = overA ? participants : [bId, aId];
        const count = bridgeCounts.get(overId) ?? 0;
        if (count >= MAX_PER_ROUTE) continue;
        const over = result.get(overId);
        const under = result.get(underId);
        const line = straightAtPoint(over, point);
        if (!line) continue;
        const placement = findPlacement(over, under, line, point, participants, index, rectangles, intersectsRect);
        if (!placement) continue;

        result.set(overId, placement.route);
        result.set(underId, { ...under, gaps: [...(under.gaps ?? []), placement.gap] });
        index.add(overId, placement.route);
        bridgeCounts.set(overId, count + 1);
        for (const id of participants) occupied.set(id, [...(occupied.get(id) ?? []), point]);
        if (++total >= MAX_PER_BOARD) return result;
      }
    }
  }
  return result;
}
