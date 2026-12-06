import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeSoftRoute, splitCubic } from './edge-soft-segments.js';

const origin = { x: 0, y: 0 };
const arch = { c1: { x: 0, y: 40 }, c2: { x: 100, y: 40 }, to: { x: 100, y: 0 } };

test('a line keeps exact endpoints and labels its midpoint', () => {
  const route = makeSoftRoute(origin, [{ to: { x: 100, y: 0 } }]);
  assert.equal(route.d, 'M 0 0 L 100 0');
  assert.deepEqual(route.points, [origin, { x: 100, y: 0 }]);
  assert.deepEqual(route.label, { x: 50, y: 0 });
  assert.equal(route.endAngle, 0);
  assert.equal(route.length, 100);
});

test('a symmetric arch samples the apex and reports the final tangent', () => {
  const route = makeSoftRoute(origin, [arch]);
  assert.equal(route.d, 'M 0 0 C 0 40 100 40 100 0');
  assert.ok(Math.abs(route.label.x - 50) < 1e-10);
  assert.ok(Math.abs(route.label.y - 30) < 1e-10);
  assert.deepEqual(route.bounds, { minX: 0, minY: 0, maxX: 100, maxY: 30 });
  assert.equal(route.endAngle, -Math.PI / 2);
  assert.ok(route.length > 100);
});

test('splitting the cubic at its midpoint preserves both halves', () => {
  const [left, right] = splitCubic(origin, arch, 0.5);
  assert.deepEqual(left, { c1: { x: 0, y: 20 }, c2: { x: 25, y: 30 }, to: { x: 50, y: 30 } });
  assert.deepEqual(right, { c1: { x: 75, y: 30 }, c2: { x: 100, y: 20 }, to: arch.to });
});

test('an empty or stationary route keeps finite metrics', () => {
  for (const segments of [[], [{ to: origin }, { c1: origin, c2: origin, to: origin }]]) {
    const route = makeSoftRoute(origin, segments);
    assert.equal(route.d, 'M 0 0');
    assert.deepEqual(route.points, [origin]);
    assert.deepEqual(route.end, origin);
    assert.deepEqual(route.label, origin);
    assert.deepEqual(route.bounds, { minX: 0, minY: 0, maxX: 0, maxY: 0 });
    assert.equal(route.length, 0);
    assert.equal(route.endAngle, 0);
  }
});

test('the label uses total route length across segments in negative space', () => {
  const start = { x: -20, y: -10 };
  const corner = { x: -10, y: -10 };
  const end = { x: -10, y: -40 };
  const route = makeSoftRoute(start, [{ to: corner }, { to: end }, { to: end }]);
  assert.deepEqual(route.label, { x: -10, y: -20 });
  assert.deepEqual(route.bounds, { minX: -20, minY: -40, maxX: -10, maxY: -10 });
  assert.equal(route.endAngle, -Math.PI / 2);
  assert.equal(route.length, 40);
});

test('collinear control points beyond the chord still sample a reversing curve', () => {
  const route = makeSoftRoute(origin, [{ c1: { x: 50, y: 0 }, c2: { x: 50, y: 0 }, to: { x: 10, y: 0 } }]);
  assert.ok(route.bounds.maxX > 35);
  assert.equal(route.endAngle, Math.PI);
});

test('candidates exceeding the segment limit are unavailable', () => {
  const segments = Array.from({ length: 25 }, (_, i) => ({ to: { x: i + 1, y: 0 } }));
  assert.equal(makeSoftRoute(origin, segments.slice(0, 24)).length, 24);
  assert.equal(makeSoftRoute(origin, segments), null);
});
