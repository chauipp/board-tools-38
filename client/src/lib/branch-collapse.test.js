import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getBranchHiddenIds,
  getCollapsibleBranchIds,
  indexBranchGraph,
  projectBranchCollapse,
  walkBranch,
} from './branch-collapse.js';

const nodes = [1, 2, 3].map(id => ({ id }));
const edges = [
  { from: 1, to: 2 },
  { from: '2', to: '1' },
  { from: 2, to: 3, toKind: 'group' },
  { from: 9, to: 1 },
];

test('indexes directed node edges with normalized IDs and tracks group links', () => {
  const { out, incoming, groupLinked } = indexBranchGraph(nodes, edges);

  assert.deepEqual(out.get('1'), new Set(['2']));
  assert.deepEqual(out.get('2'), new Set(['1']));
  assert.deepEqual(incoming.get('1'), new Set(['2']));
  assert.deepEqual(incoming.get('2'), new Set(['1']));
  assert.deepEqual(groupLinked, new Set(['2']));
});

test('tracks links from a group only when the node endpoint exists', () => {
  const { out, incoming, groupLinked } = indexBranchGraph(nodes, [
    { from: 1, fromKind: 'group', to: 2 },
    { from: 1, fromKind: 'group', to: 9 },
    { from: 9, to: 3, toKind: 'group' },
    { from: 1, fromKind: 'group', to: 3, toKind: 'group' },
  ]);

  assert.deepEqual(out, new Map());
  assert.deepEqual(incoming, new Map());
  assert.deepEqual(groupLinked, new Set(['2']));
});

test('uses the board fallback for unset endpoint kinds', () => {
  const { out } = indexBranchGraph(nodes, [
    { from: 1, fromKind: null, to: 3, toKind: '' },
  ]);

  assert.deepEqual(out.get('1'), new Set(['3']));
});

test('walks reachable nodes through a cycle', () => {
  const { out } = indexBranchGraph(nodes, edges);

  assert.deepEqual(walkBranch(['1'], out), new Set(['1', '2']));
});

test('does not visit or traverse a node disallowed by the predicate', () => {
  const { out } = indexBranchGraph(nodes, [...edges, { from: 2, to: 3 }]);
  const allowed = id => id !== '2';

  assert.deepEqual(walkBranch(['1'], out, allowed), new Set(['1']));
  assert.deepEqual(walkBranch(['2'], out, allowed), new Set());
});

function graphFromPairs(ids, pairs, extraEdges = []) {
  const { branchNodes, branchEdges } = branchFromPairs(ids, pairs);
  return indexBranchGraph(branchNodes, [...branchEdges, ...extraEdges]);
}

function branchFromPairs(ids, pairs) {
  return {
    branchNodes: ids.map(id => ({ id })),
    branchEdges: pairs.map(([from, to], id) => ({ id, from, to })),
  };
}

const reviewBranch = branchFromPairs(
  ['root', 'review', 'blocked', 'ready', 'mid', 'approved', 'shared'],
  [
    ['root', 'review'], ['root', 'blocked'], ['review', 'ready'],
    ['review', 'mid'], ['review', 'approved'], ['ready', 'shared'],
    ['blocked', 'shared'],
  ],
);

test('hides only private cards while keeping a path to a shared card', () => {
  const graph = indexBranchGraph(reviewBranch.branchNodes, reviewBranch.branchEdges);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set(['mid', 'approved']));
});

test('hides a private cycle and keeps its anchor visible', () => {
  const graph = graphFromPairs(['review', 'a', 'b'], [
    ['review', 'a'], ['a', 'b'], ['b', 'a'], ['b', 'review'],
  ]);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set(['a', 'b']));
});

test('keeps a cycle reached from outside the branch without crossing the anchor', () => {
  const graph = graphFromPairs(['review', 'a', 'b', 'outside', 'private'], [
    ['review', 'a'], ['a', 'b'], ['b', 'a'], ['b', 'review'],
    ['outside', 'b'], ['review', 'private'],
  ]);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set(['private']));
});

test('hides a join fed solely by the branch', () => {
  const graph = graphFromPairs(['review', 'a', 'b', 'join'], [
    ['review', 'a'], ['a', 'join'], ['review', 'b'], ['b', 'join'],
  ]);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set(['a', 'b', 'join']));
});

test('keeps both paths into a join fed from outside the branch', () => {
  const graph = graphFromPairs(['review', 'a', 'b', 'join', 'outside'], [
    ['review', 'a'], ['a', 'join'], ['review', 'b'], ['b', 'join'], ['outside', 'join'],
  ]);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set());
});

test('keeps the path to a group link', () => {
  const graph = graphFromPairs(['review', 'a', 'b'], [
    ['review', 'a'], ['a', 'b'],
  ], [{ from: 'b', to: 'group', toKind: 'group' }]);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set());
});

test('hides a private path that joins downstream of a shared card', () => {
  const graph = graphFromPairs(['review', 'a', 'seed', 'next', 'other', 'outside'], [
    ['review', 'a'], ['a', 'seed'], ['seed', 'next'],
    ['review', 'other'], ['other', 'next'], ['outside', 'seed'],
  ]);

  assert.deepEqual(getBranchHiddenIds(graph, 'review'), new Set(['other']));
});

test('projects private cards and their edges without changing the input', () => {
  const { branchNodes, branchEdges } = reviewBranch;
  const original = structuredClone(reviewBranch);
  const collapsed = new Set(['review']);
  const projection = projectBranchCollapse(branchNodes, branchEdges, collapsed);

  assert.deepEqual(projection, {
    hiddenNodeIds: new Set(['mid', 'approved']),
    hiddenEdgeIds: new Set(['3', '4']),
    hiddenCountById: new Map([['review', 2]]),
  });
  assert.deepEqual(reviewBranch, original);
  assert.deepEqual(collapsed, new Set(['review']));
});

test('projects nothing for an empty collapse set or a deleted anchor', () => {
  const { branchNodes, branchEdges } = reviewBranch;
  const emptyProjection = {
    hiddenNodeIds: new Set(),
    hiddenEdgeIds: new Set(),
    hiddenCountById: new Map(),
  };

  assert.deepEqual(projectBranchCollapse(branchNodes, branchEdges, new Set()), emptyProjection);
  assert.deepEqual(projectBranchCollapse(branchNodes, branchEdges, new Set(['deleted'])), emptyProjection);
});

test('projects nested anchors independently using normalized IDs', () => {
  const { branchNodes, branchEdges } = branchFromPairs([1, 2, 3], [[1, 2], [2, 3]]);
  const collapsed = new Set([1, '2']);

  assert.deepEqual(projectBranchCollapse(branchNodes, branchEdges, collapsed), {
    hiddenNodeIds: new Set(['2', '3']),
    hiddenEdgeIds: new Set(['0', '1']),
    hiddenCountById: new Map([['1', 2], ['2', 1]]),
  });

  collapsed.delete(1);
  assert.deepEqual(projectBranchCollapse(branchNodes, branchEdges, collapsed), {
    hiddenNodeIds: new Set(['3']),
    hiddenEdgeIds: new Set(['1']),
    hiddenCountById: new Map([['2', 1]]),
  });
});

test('keeps group edges when group IDs match hidden node IDs', () => {
  const { branchNodes, branchEdges } = branchFromPairs([1, 2, 3, 4], [[1, 2], [2, 3]]);
  branchEdges.push(
    { id: 2, from: 2, fromKind: 'group', to: 4 },
    { id: 3, from: 4, to: 3, toKind: 'group' },
  );

  assert.deepEqual(projectBranchCollapse(branchNodes, branchEdges, new Set([1])), {
    hiddenNodeIds: new Set(['2', '3']),
    hiddenEdgeIds: new Set(['0', '1']),
    hiddenCountById: new Map([['1', 2]]),
  });
});

test('keeps an opening control in a cycle between collapsed branches', () => {
  const { branchNodes, branchEdges } = branchFromPairs(
    ['a', 'b', 'leaf-a', 'leaf-b', 'other', 'other-leaf'],
    [['a', 'leaf-a'], ['b', 'leaf-b'], ['a', 'b'], ['b', 'a'], ['other', 'other-leaf']],
  );
  const { hiddenNodeIds } = projectBranchCollapse(branchNodes, branchEdges, new Set(['other', 'a', 'b']));

  assert.deepEqual(hiddenNodeIds, new Set(['b', 'leaf-a', 'leaf-b', 'other-leaf']));
  assert.deepEqual(
    projectBranchCollapse(branchNodes, branchEdges, new Set(['other', 'b'])).hiddenNodeIds,
    new Set(['a', 'leaf-a', 'leaf-b', 'other-leaf']),
  );
});

test('only shows controls with hideable nodes, including in single-parent cycles', () => {
  const graph = graphFromPairs(
    ['self', 'a', 'b', 'root', 'leaf'],
    [['self', 'self'], ['a', 'b'], ['b', 'a'], ['root', 'leaf']],
  );
  assert.deepEqual(getCollapsibleBranchIds(graph), new Set(['a', 'b', 'root']));
});
