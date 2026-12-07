import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRouteIndex, routeConflicts } from './edge-soft-conflicts.js';

function route(...coordinates) {
  const points = coordinates.map(([x, y]) => ({ x, y }));
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  return {
    points, start: points[0], end: points.at(-1),
    length: points.slice(1).reduce((length, p, i) =>
      length + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0),
    bounds: { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) },
  };
}

const horizontal = route([0, 0], [50, 0], [100, 0]);

test('counts an interior intersection at both sample vertices only once', () => {
  const vertical = route([50, -20], [50, 0], [50, 20]);
  assert.deepEqual(routeConflicts(horizontal, vertical), {
    crossings: 1, overlap: 0, sites: [{ point: { x: 50, y: 0 }, aIndex: 1, bIndex: 1 }],
  });
});

test('ignores a tangent and edges that meet at a shared endpoint', () => {
  assert.equal(routeConflicts(horizontal, route([40, -10], [50, 0], [60, -10])).crossings, 0);
  assert.equal(routeConflicts(horizontal, route([100, 0], [100, 90])).crossings, 0);
});

test('measures projected overlap across sample boundaries', () => {
  assert.equal(routeConflicts(horizontal, route([20, 4], [80, 4])).overlap, 60);
  assert.equal(routeConflicts(horizontal, route([20, 7], [80, 7])).overlap, 0);
  assert.equal(routeConflicts(horizontal, route([46, 4], [54, 4])).overlap, 8);
  assert.equal(routeConflicts(horizontal, route([46, 4], [53, 4])).overlap, 0);
});

test('separated fragments shorter than the overlap threshold do not add up', () => {
  const separated = route([0, 4], [5, 4], [15, 20], [50, 20], [60, 4], [65, 4]);
  assert.equal(routeConflicts(horizontal, separated).overlap, 0);
});

test('scores the same shallow overlap regardless of argument order', () => {
  const shallow = route([20, 4], [27.99, 4.8]);
  assert.equal(routeConflicts(horizontal, shallow).overlap, routeConflicts(shallow, horizontal).overlap);
});

test('keeps a sampled turn near the end when most segment bounds are disjoint', () => {
  const straight = route(...Array.from({ length: 66 }, (_, x) => [x, 0]));
  const bent = route(...Array.from({ length: 66 }, (_, x) => [x, x === 64 ? -10 : 10]));
  const result = routeConflicts(bent, straight);
  assert.equal(result.crossings, 1);
  assert.equal(result.sites[0].aIndex, 63);
});

test('queries a long route and deduplicates across buckets in ID order', () => {
  const index = createRouteIndex();
  const local = route([-60, 0], [200, 0]);
  const long = route([-9000, 0], [9000, 0]);
  index.add('b', local);
  index.add('a', long);
  index.add('outside', route([80, 20], [150, 20]));
  assert.deepEqual(index.query(local.bounds), [{ id: 'a', route: long }, { id: 'b', route: local }]);
});
