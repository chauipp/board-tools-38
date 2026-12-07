import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directSoftRoute } from './edge-soft-candidates.js';
import { portAt } from './edge-soft-ports.js';

const rect = (cx, cy, w = 100, h = 60) => ({ cx, cy, w, h });

test('uses a line between aligned facing ports in all four directions', () => {
  const source = rect(0, 0);
  for (const [target, a, b, expected] of [
    [rect(300, 0), 'right', 'left', 'M 50 0 L 250 0'],
    [rect(-300, 0), 'left', 'right', 'M -50 0 L -250 0'],
    [rect(0, 300), 'bottom', 'top', 'M 0 30 L 0 270'],
    [rect(0, -300), 'top', 'bottom', 'M 0 -30 L 0 -270'],
  ]) {
    assert.equal(directSoftRoute(portAt(source, a, 0), portAt(target, b, 0)).d, expected);
  }
});

test('distributes the curve along both outward normals', () => {
  const from = portAt(rect(0, 0), 'right', 0);
  const to = portAt(rect(300, 60), 'left', 0);
  const route = directSoftRoute(from, to);
  assert.match(route.d, / C /);
  assert.equal(route.endAngle, 0);
  const [segment] = route.segments;
  assert.equal(segment.c1.y, from.point.y);
  assert.equal(segment.c2.y, to.point.y);
  assert.ok(segment.c1.x > from.point.x && segment.c2.x < to.point.x);
});

test('keeps near-touching straight connections finite and reverses the end angle', () => {
  const from = portAt(rect(100.001, 0), 'left', 0);
  const to = portAt(rect(0, 0), 'right', 0);
  const route = directSoftRoute(from, to);
  assert.match(route.d, / L /);
  assert.equal(route.endAngle, Math.PI);
  assert.ok(route.length > 0 && route.length < 0.01);
});
