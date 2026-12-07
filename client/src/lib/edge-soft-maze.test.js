import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEdgeRoutes, routeIntersectsRect } from './edge-routing.js';
import { routeConflicts } from './edge-soft-conflicts.js';

const W = 210;
const H = 56;

function build(cards, links) {
  const nodes = new Map(cards.map(([id, x, y, shape]) => [id, { id, x, y, ...(shape && { shape }) }]));
  const edges = links.map(([from, to], i) => ({ id: i + 1, from, to }));
  const routes = buildEdgeRoutes(edges, nodes, [], () => ({ w: W, h: H }));
  return { nodes, edges, routes };
}

const interior = n => ({ x: n.x + 0.001, y: n.y + 0.001, w: W - 0.002, h: H - 0.002 });

function assertClean({ nodes, edges, routes }) {
  for (const edge of edges) {
    const route = routes.get(edge.id);
    assert.ok(route.segments, `edge ${edge.from}->${edge.to} uses the soft router`);
    for (const [id, node] of nodes) {
      if (id === edge.from || id === edge.to || node.shape) continue;
      assert.equal(routeIntersectsRect(route, interior(node)), false, `edge ${edge.from}->${edge.to} crosses card ${id}`);
    }
  }
}

// 4 cột × 4 hàng, khe cột 90px: các dây nhảy cột không có lối thẳng hay lane
// vòng ngoài, trước đây rơi về router cũ (gấp khúc sát mép thẻ).
function spider() {
  const cards = [];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) cards.push([c * 4 + r + 1, c * 300, r * 110]);
  const at = (c, r) => c * 4 + r + 1;
  return build(cards, [[at(0, 3), at(3, 2)], [at(0, 1), at(2, 3)], [at(1, 0), at(3, 3)], [at(3, 3), at(0, 0)],
    [at(0, 0), at(3, 1)], [at(1, 1), at(3, 1)], [at(2, 2), at(3, 1)], [at(1, 3), at(3, 1)]]);
}

test('skip-column links on a packed grid get soft corridor routes instead of the legacy fallback', () => {
  assertClean(spider());
});

test('routes sharing a corridor take separate lanes instead of overlapping', () => {
  const { edges, routes } = spider();
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const overlap = routeConflicts(routes.get(edges[i].id), routes.get(edges[j].id)).overlap;
      assert.ok(overlap < 40, `edges ${edges[i].id} and ${edges[j].id} run together for ${Math.round(overlap)}px`);
    }
  }
});

test('cards packed 22-26px apart, including ellipses, still route softly', () => {
  const cards = [];
  let id = 1;
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) cards.push([id++, c * (W + 26), r * (H + 22), (c + r) % 5 === 0 ? 'ellipse' : undefined]);
  assertClean(build(cards, [[1, 16], [4, 13], [5, 8], [9, 3], [12, 1], [14, 2]]));
});

test('a self link is a loop at the top-right corner, outside the card', () => {
  const { routes } = build([[1, 0, 0]], [[1, 1]]);
  const loop = routes.get(1);
  assert.ok(loop.segments);
  assert.equal(loop.start.x, W);
  assert.equal(loop.end.y, 0);
  assert.ok(loop.bounds.maxX > W + 20 && loop.bounds.minY < -20, 'loop is visible outside the card');
  assert.equal(routeIntersectsRect(loop, interior({ x: 0, y: 0 })), false);
});
