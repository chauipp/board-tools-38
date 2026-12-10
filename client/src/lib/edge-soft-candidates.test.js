import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directSoftRoute, proposeSoftRoutes } from './edge-soft-candidates.js';
import { routeIntersectsRect } from './edge-routing.js';
import { makeDeepCJob, makeReviewJobs } from './edge-routing-fixtures.test-support.js';
import { roundedOrthogonalRoute } from './edge-soft-maze.js';
import { allocatePortBanks, portAt } from './edge-soft-ports.js';

const rect = (cx, cy, w = 100, h = 60) => ({ cx, cy, w, h });

test('counts bends after removing duplicate and same-direction points', () => {
  const points = [{x: 0, y: 0}, {x: 10, y: 0}, {x: 10, y: 0}, {x: 30, y: 0},
    {x: 30, y: 50}, {x: 80, y: 50}];
  for (const [end, bends] of [[4, 0], [5, 1], [6, 2]]) {
    assert.equal(roundedOrthogonalRoute(points.slice(0, end)).bends, bends);
  }
});

test('offers short orthogonal alternatives when the direct curve is blocked', () => {
  const job = makeDeepCJob();
  const routes = proposeSoftRoutes(job, allocatePortBanks([job]), routeIntersectsRect);
  assert.ok(routes.some(({ bends, sides }) => bends === 2 && sides.from === 'top' && sides.to === 'bottom'));
});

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

const interior = (r, inset = 0.001) => ({ x: r.cx - r.w / 2 + inset, y: r.cy - r.h / 2 + inset, w: r.w - 2 * inset, h: r.h - 2 * inset });

function reviewCandidates(edgeId) {
  const jobs = makeReviewJobs();
  const banks = allocatePortBanks(jobs);
  const job = jobs.find(({ edge }) => edge.id === edgeId);
  return { job, candidates: proposeSoftRoutes(job, banks, routeIntersectsRect) };
}

test('offers an outside lane on the right for READY FOR DEV to the shared card', () => {
  const { job, candidates } = reviewCandidates(6);
  assert.ok(candidates.length > 0 && candidates.length <= 6);
  const outside = candidates.find(r => r.bounds.maxX > 684 && r.start.x === 684 && r.end.x === 684);
  assert.ok(outside, 'right-side lane candidate');
  assert.match(outside.d, / C /);
  assert.doesNotMatch(outside.d, / Q /);
  for (const r of candidates) {
    for (const rect of [job.a, job.b]) assert.equal(routeIntersectsRect(r, interior(rect)), false);
    for (const rect of job.obstacles) assert.equal(routeIntersectsRect(r, interior(rect)), false);
  }
});

test('lane entry and exit keep the port normals', () => {
  const { candidates } = reviewCandidates(6);
  const outside = candidates.find(r => r.bounds.maxX > 684 && r.start.x === 684);
  const [first] = outside.segments;
  const last = outside.segments.at(-1);
  assert.equal(first.c1.y, outside.start.y);
  assert.ok(first.c1.x > outside.start.x);
  assert.equal(last.c2.y, outside.end.y);
  assert.ok(last.c2.x > outside.end.x);
  assert.equal(outside.endAngle, Math.PI);
});

test('keeps the direct route when nothing blocks it', () => {
  const { candidates } = reviewCandidates(1);
  assert.equal(candidates[0].start.x, 194);
  assert.equal(candidates[0].end.x, 238);
});

test('drops every candidate that crosses a wide blocker and keeps the rest finite', () => {
  const a = rect(0, 0), b = rect(400, 0), blocker = rect(200, 0, 120, 2000);
  const job = { edge: { id: 'x' }, a, b, obstacles: [blocker] };
  const banks = allocatePortBanks([job]);
  const candidates = proposeSoftRoutes(job, banks, routeIntersectsRect);
  for (const r of candidates) {
    assert.equal(routeIntersectsRect(r, interior(blocker)), false);
    assert.ok(r.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
  }
  assert.ok(candidates.some(r => r.bounds.minY < -1000 || r.bounds.maxY > 1000));
});

test('negative coordinates produce mirrored lanes', () => {
  const a = rect(-500, -300), b = rect(-500, -100), blocker = rect(-500, -200, 100, 60);
  const job = { edge: { id: 'n' }, a, b, obstacles: [blocker] };
  const candidates = proposeSoftRoutes(job, allocatePortBanks([job]), routeIntersectsRect);
  assert.ok(candidates.some(r => r.bounds.maxX > -450 && r.start.x === -450));
  assert.ok(candidates.some(r => r.bounds.minX < -550 && r.start.x === -550));
});
