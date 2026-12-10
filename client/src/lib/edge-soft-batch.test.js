import assert from 'node:assert/strict';
import test from 'node:test';
import { routeEdge, routeIntersectsRect } from './edge-routing.js';
import { makeDeepCJob, makeReviewJobs, makeRoutingCorpus } from './edge-routing-fixtures.test-support.js';
import { routeSoftBatch } from './edge-soft-batch.js';
import { routeConflicts } from './edge-soft-conflicts.js';

const legacy = job => routeEdge(job.a, job.b, job.obstacles);
const interior = r => ({ x: r.cx - r.w / 2 + 0.001, y: r.cy - r.h / 2 + 0.001, w: r.w - 0.002, h: r.h - 0.002 });

test('DeepC uses the open horizontal corridor between the top and bottom anchors', () => {
  let openPath;
  for (const blocked of [false, true]) {
    const job = makeDeepCJob(blocked);
    const route = routeSoftBatch([job], legacy, routeIntersectsRect).get(job.edge.id);
    if (!blocked) {
      openPath = route.d;
      assert.deepEqual(route.sides, { from: 'top', to: 'bottom' });
      assert.equal(route.bends, 2);
      assert.equal(route.segments.at(-1).to.x, route.end.x);
      assert.ok(route.points.at(-2).y > route.end.y);
    } else {
      assert.notEqual(route.d, openPath);
    }
    for (const rect of [job.a, job.b, ...job.obstacles]) {
      assert.equal(routeIntersectsRect(route, interior(rect)), false);
    }
  }
});

function jobsFor(board) {
  const rects = new Map(board.nodes.map(({ id, x, y, w, h }) => [id, { cx: x + w / 2, cy: y + h / 2, w, h }]));
  return board.edges.map(edge => {
    const a = rects.get(edge.from);
    const b = rects.get(edge.to);
    return { edge, a, b, obstacles: [...rects.values()].filter(r => r !== a && r !== b) };
  });
}

test('routes READY FOR DEV around the right side without crossing the short branch', () => {
  const routes = routeSoftBatch(makeReviewJobs(), legacy, routeIntersectsRect);
  assert.equal(routes.size, 7);
  const outside = routes.get(6);
  assert.ok(outside.bounds.maxX > 684);
  assert.equal(outside.start.x, 684);
  assert.equal(outside.end.x, 684);
  assert.equal(routeConflicts(outside, routes.get(4)).crossings, 0);
  assert.equal(routeConflicts(outside, routes.get(5)).crossings, 0);
});

test('every REVIEW route has a soft path, enters along the target normal and avoids every card body', () => {
  const jobs = makeReviewJobs();
  const routes = routeSoftBatch(jobs, legacy, routeIntersectsRect);
  for (const job of jobs) {
    const route = routes.get(job.edge.id);
    assert.ok(route.segments, `edge ${job.edge.id} is soft`);
    for (const rect of [job.a, job.b, ...job.obstacles]) assert.equal(routeIntersectsRect(route, interior(rect)), false);
  }
  const fanout = [3, 4, 5].map(id => routes.get(id).start.y);
  assert.equal(new Set(fanout).size, 3);
  assert.ok(fanout[0] < fanout[1] && fanout[1] < fanout[2]);
  for (let i = 0; i < 7; i++) {
    for (let j = i + 1; j < 7; j++) {
      assert.ok(routeConflicts(routes.get(i + 1), routes.get(j + 1)).overlap < 8, `edges ${i + 1} and ${j + 1} overlap`);
    }
  }
});

test('input order does not change the chosen path of any edge', () => {
  const forward = routeSoftBatch(makeReviewJobs(), legacy, routeIntersectsRect);
  const backward = routeSoftBatch(makeReviewJobs().reverse(), legacy, routeIntersectsRect);
  for (const [id, route] of forward) assert.equal(backward.get(id).d, route.d);
  const again = routeSoftBatch(makeReviewJobs(), legacy, routeIntersectsRect);
  for (const [id, route] of forward) assert.equal(again.get(id).d, route.d);
});

test('bidirectional and loop boards produce finite separated routes', () => {
  const corpus = makeRoutingCorpus();
  const both = routeSoftBatch(jobsFor(corpus.bidirectional), legacy, routeIntersectsRect);
  assert.notEqual(both.get(1).d, both.get(2).d);
  assert.notDeepEqual(both.get(1).start, both.get(2).end);
  const loop = routeSoftBatch(jobsFor(corpus.loop).filter(job => job.a !== job.b), legacy, routeIntersectsRect);
  for (const route of loop.values()) assert.ok(route.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
});

test('nudging an unrelated card keeps distant routes unchanged', () => {
  const board = makeRoutingCorpus()['grid-240'];
  const before = routeSoftBatch(jobsFor(board), legacy, routeIntersectsRect);
  const moved = { ...board, nodes: board.nodes.map(n => n.id === 240 ? { ...n, x: n.x + 8 } : n) };
  const after = routeSoftBatch(jobsFor(moved), legacy, routeIntersectsRect);
  // Edges in the first rows are far from card 240 (bottom-right corner).
  for (const edge of board.edges.filter(e => e.from <= 40 && e.to <= 40)) {
    assert.equal(after.get(edge.id).d, before.get(edge.id).d, `edge ${edge.id}`);
  }
});

test('uses the fallback when no candidate clears the bodies and asks for the fast one after 40', () => {
  const walls = Array.from({ length: 4 }, (_, i) => ({ cx: [-200, 200, 0, 0][i], cy: [0, 0, -200, 200][i], w: i < 2 ? 40 : 440, h: i < 2 ? 440 : 40 }));
  const jobs = Array.from({ length: 45 }, (_, i) => ({
    edge: { id: i },
    a: { cx: -100, cy: i - 22, w: 20, h: 1 },
    b: { cx: 100, cy: i - 22, w: 20, h: 1 },
    obstacles: [...walls, { cx: 0, cy: 0, w: 60, h: 400 }],
  }));
  const calls = [];
  routeSoftBatch(jobs, (job, fast) => { calls.push(fast); return legacy(job); }, routeIntersectsRect);
  assert.equal(calls.length, 45);
  assert.deepEqual(calls.slice(0, 40), Array(40).fill(false));
  assert.deepEqual(calls.slice(40), Array(5).fill(true));
});

// Bố cục board thật (2026-12-07, dựng lại từ ảnh chụp): thẻ "Ý tưởng mới"
// thấp (57px) có nút thu gọn, hai dây ra "New idea"; READY nối thẻ cuối cột.
function makeUserBoard() {
  const N = (id, x, y, w, h) => ({ id, x, y, w, h });
  const nodes = [N(1, 62, 374, 315, 66), N(2, 462, 305, 252, 75), N(3, 800, 97, 252, 75), N(4, 800, 305, 252, 57),
    N(5, 800, 495, 252, 95), N(6, 462, 660, 252, 57), N(7, 800, 660, 252, 57), N(8, 1138, 242, 252, 57), N(9, 1138, 369, 252, 57)];
  const edges = [[1, 2], [1, 6], [2, 3], [2, 4], [2, 5], [6, 7], [3, 7], [4, 8], [4, 9]].map(([from, to], i) => ({ id: i + 1, from, to }));
  const protectedIds = new Set([1, 2, 3, 4, 6]);
  const rects = new Map(nodes.map(n => [n.id, { cx: n.x + n.w / 2, cy: n.y + n.h / 2, w: n.w, h: n.h, ...(protectedIds.has(n.id) && { protectRight: true }) }]));
  return edges.map(edge => {
    const a = rects.get(edge.from);
    const b = rects.get(edge.to);
    return { edge, a, b, obstacles: [...rects.values()].filter(r => r !== a && r !== b) };
  });
}

test('a short card with collapse controls still links straight to its children', () => {
  const routes = routeSoftBatch(makeUserBoard(), legacy, routeIntersectsRect);
  for (const id of [8, 9]) {
    const route = routes.get(id);
    assert.equal(route.start.x, 1052, `edge ${id} leaves the right side`);
    assert.equal(route.end.x, 1138, `edge ${id} enters the left side`);
    assert.ok(route.length < 150, `edge ${id} does not detour (${Math.round(route.length)}px)`);
  }
  const rootToLower = routes.get(2);
  assert.equal(rootToLower.start.x, 377);
  assert.equal(rootToLower.end.x, 462);
});

test('the READY link detours on the free right side, clear of the controls, not through the inbound corridor', () => {
  const jobs = makeUserBoard();
  const routes = routeSoftBatch(jobs, legacy, routeIntersectsRect);
  const ready = routes.get(7);
  assert.equal(ready.start.x, 1052);
  assert.equal(ready.end.x, 1052);
  assert.ok(ready.bounds.minX >= 1052, 'no left corridor');
  assert.ok(ready.bounds.maxX >= 1052 + 20 + 20, 'lane clears the collapse controls');
});

test('the READY detour crosses both short links in the open part of the corridor, with no automatic bridge', async () => {
  const { buildEdgeRoutes } = await import('./edge-routing.js');
  const { crossingsOf } = await import('./edge-crossings.js');
  const jobs = makeUserBoard();
  const nodes = new Map([...new Set(jobs.flatMap(j => [j.a, j.b]))].map(r => [jobs.find(j => j.a === r)?.edge.from ?? jobs.find(j => j.b === r).edge.to, r]));
  const byId = new Map([...nodes].map(([id, r]) => [id, { id, x: r.cx - r.w / 2, y: r.cy - r.h / 2, w: r.w, h: r.h }]));
  const routes = buildEdgeRoutes(jobs.map(j => j.edge), byId, [], id => byId.get(id), { protectedRightIds: new Set(['1', '2', '3', '4', '6']) });
  for (const route of routes.values()) assert.equal(route.gaps, undefined);
  const sites = crossingsOf(7, routes);
  assert.deepEqual(sites.map(s => s.otherId).sort(), [8, 9]);
  // Đủ xa đầu mũi tên của dây ngắn để một cầu (bán kính 5) không đè lên mũi tên.
  for (const { at, otherId } of sites) assert.ok(Math.hypot(at.x - routes.get(otherId).end.x, at.y - routes.get(otherId).end.y) >= 18);
});

test('the READY lane runs down the middle of the corridor, not against the next column', () => {
  const routes = routeSoftBatch(makeUserBoard(), legacy, routeIntersectsRect);
  const lane = routes.get(7).segments.find(segment => !segment.c1 && segment.to.x > 1052);
  assert.ok(lane, 'lane has a straight run');
  const x = lane.to.x;
  // Card face 1052, collapse controls reach 1072, next column at 1138.
  assert.ok(x >= 1072 + 8, `lane clears the controls (${x})`);
  assert.ok(x <= (1052 + 1138) / 2 + 1e-9, `lane stays in the middle of the corridor (${x})`);
  assert.ok(1138 - x >= 40, 'room before the next column for bridges');
});
