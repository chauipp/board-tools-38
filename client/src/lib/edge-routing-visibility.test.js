import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEdgeRoutes } from './edge-routing.js';
import { projectRoutingInputs, protectedRightIdsOf } from './edge-routing-visibility.js';
import { makeReviewBoard } from './edge-routing-fixtures.test-support.js';

const empty = new Set();

test('keeps the same references when nothing is hidden', () => {
  const { edges, nodes } = makeReviewBoard();
  const byId = new Map(nodes.map(n => [n.id, n]));
  const projected = projectRoutingInputs(edges, byId, empty, empty);
  assert.equal(projected.nodeById, byId);
  assert.equal(projected.edges, edges);
});

test('drops hidden cards and edges by string id', () => {
  const { edges, nodes } = makeReviewBoard();
  const byId = new Map(nodes.map(n => [n.id, n]));
  const projected = projectRoutingInputs(edges, byId, new Set(['5', '6']), new Set(['4', '5']));
  assert.equal(projected.nodeById.has(5), false);
  assert.equal(projected.nodeById.has(6), false);
  assert.equal(projected.nodeById.has(7), true);
  assert.deepEqual(projected.edges.map(e => e.id), [1, 2, 3, 6, 7]);
});

test('hidden cards stop being obstacles: READY FOR DEV goes straight down once 5 and 6 are folded', () => {
  const { edges, nodes, groups } = makeReviewBoard();
  const byId = new Map(nodes.map(n => [n.id, n]));
  const sizeOf = id => byId.get(id);
  const open = buildEdgeRoutes(edges, byId, groups, sizeOf).get(6);
  const projected = projectRoutingInputs(edges, byId, new Set(['5', '6']), new Set(['4', '5']));
  const folded = buildEdgeRoutes(projected.edges, projected.nodeById, groups, sizeOf).get(6);
  assert.ok(open.bounds.maxX > 684);
  assert.ok(folded.bounds.maxX <= 684);
  assert.equal(folded.start.y, 86);
  assert.equal(folded.end.y, 359);
});

test('protected right ids merge collapsible and collapsed cards', () => {
  const can = new Set(['1', '2']);
  assert.equal(protectedRightIdsOf(can, empty), can);
  assert.deepEqual([...protectedRightIdsOf(can, new Set(['3']))].sort(), ['1', '2', '3']);
});

test('ports on a protected right side stay clear of the collapse controls', () => {
  const { edges, nodes, groups } = makeReviewBoard();
  const byId = new Map(nodes.map(n => [n.id, n]));
  const routes = buildEdgeRoutes(edges, byId, groups, id => byId.get(id), { protectedRightIds: new Set(['2']) });
  const review = byId.get(2);
  const cy = review.y + review.h / 2;
  for (const id of [3, 4, 5]) {
    const offset = routes.get(id).start.y - cy;
    assert.ok(offset === 0 || Math.abs(offset) >= 22, `edge ${id} offset ${offset}`);
  }
});
