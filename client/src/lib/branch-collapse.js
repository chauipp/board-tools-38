function addNeighbor(adjacency, from, to) {
  if (!adjacency.has(from)) adjacency.set(from, new Set());
  adjacency.get(from).add(to);
}

function isNodeEndpoint(kind) {
  return (kind || 'node') === 'node';
}

export function indexBranchGraph(nodes, edges) {
  return indexBranchGraphById(new Set(nodes.map(node => String(node.id))), edges);
}

export function indexBranchGraphById(nodeIds, edges) {
  const out = new Map();
  const incoming = new Map();
  const groupLinked = new Set();

  for (const { from, to, fromKind, toKind } of edges) {
    const fromId = String(from);
    const toId = String(to);
    const fromNode = isNodeEndpoint(fromKind) && nodeIds.has(fromId);
    const toNode = isNodeEndpoint(toKind) && nodeIds.has(toId);

    if (fromNode && toNode) {
      addNeighbor(out, fromId, toId);
      addNeighbor(incoming, toId, fromId);
    } else if (fromNode && toKind === 'group') {
      groupLinked.add(fromId);
    } else if (toNode && fromKind === 'group') {
      groupLinked.add(toId);
    }
  }

  return { out, incoming, groupLinked };
}

export function walkBranch(startIds, adjacency, allowed = () => true) {
  const visited = new Set();
  const stack = [];
  const enqueue = id => {
    if (visited.has(id) || !allowed(id)) return;
    visited.add(id);
    stack.push(id);
  };

  for (const id of startIds) enqueue(id);
  while (stack.length) {
    const neighbors = adjacency.get(stack.pop());
    if (!neighbors) continue;
    for (const id of neighbors) enqueue(id);
  }

  return visited;
}

export function getBranchHiddenIds({ out, incoming, groupLinked }, anchorId) {
  const anchor = String(anchorId);
  const descendants = walkBranch([anchor], out);
  descendants.delete(anchor);

  const sharedIds = new Set();
  for (const id of descendants) {
    if (groupLinked.has(id)) {
      sharedIds.add(id);
      continue;
    }

    for (const parent of incoming.get(id) ?? []) {
      if (parent !== anchor && !descendants.has(parent)) {
        sharedIds.add(id);
        break;
      }
    }
  }

  if (!sharedIds.size) return descendants;

  const inBranch = id => descendants.has(id);
  const downstream = walkBranch(sharedIds, out, inBranch);
  const pathsToShared = walkBranch(sharedIds, incoming, inBranch);
  for (const id of downstream) descendants.delete(id);
  for (const id of pathsToShared) descendants.delete(id);

  return descendants;
}

export function getCollapsibleBranchIds(graph) {
  const ids = new Set();
  const hasSharedNodes = graph.groupLinked.size > 0
    || Array.from(graph.incoming.values()).some(parents => parents.size > 1);
  for (const [id, children] of graph.out) {
    // With no shared nodes, only self-loops can lead back to no other card.
    if (hasSharedNodes ? getBranchHiddenIds(graph, id).size : children.size > 1 || !children.has(id)) {
      ids.add(id);
    }
  }
  return ids;
}

function keepOpeningControlsReachable(hiddenNodeIds, hiddenByAnchor) {
  const isAnchor = id => hiddenByAnchor.has(id);
  const visible = Array.from(hiddenByAnchor.keys()).filter(id => !hiddenNodeIds.has(id));
  const reachable = walkBranch(visible, hiddenByAnchor, isAnchor);
  for (const id of hiddenByAnchor.keys()) {
    if (reachable.has(id)) continue;
    // A remote edge can create a cycle between previously collapsed anchors.
    // Leave one control accessible so all affected branches can be reopened.
    hiddenNodeIds.delete(id);
    for (const anchor of walkBranch([id], hiddenByAnchor, candidate => isAnchor(candidate) && !reachable.has(candidate))) {
      reachable.add(anchor);
    }
  }
}

export function projectIndexedBranchCollapse(graph, nodes, edges, collapsedIds) {
  const hiddenNodeIds = new Set();
  const hiddenEdgeIds = new Set();
  const hiddenCountById = new Map();
  if (!collapsedIds.size) return { hiddenNodeIds, hiddenEdgeIds, hiddenCountById };

  const nodeIds = new Set(nodes.map(node => String(node.id)));
  const hiddenByAnchor = new Map();
  for (const rawId of collapsedIds) {
    const id = String(rawId);
    if (!nodeIds.has(id) || hiddenCountById.has(id)) continue;

    const hiddenIds = getBranchHiddenIds(graph, id);
    hiddenByAnchor.set(id, hiddenIds);
    hiddenCountById.set(id, hiddenIds.size);
    for (const hiddenId of hiddenIds) hiddenNodeIds.add(hiddenId);
  }

  if (hiddenNodeIds.size) {
    keepOpeningControlsReachable(hiddenNodeIds, hiddenByAnchor);
    for (const { id, from, to, fromKind, toKind } of edges) {
      const fromHidden = isNodeEndpoint(fromKind) && hiddenNodeIds.has(String(from));
      const toHidden = isNodeEndpoint(toKind) && hiddenNodeIds.has(String(to));
      if (fromHidden || toHidden) hiddenEdgeIds.add(String(id));
    }
  }

  return { hiddenNodeIds, hiddenEdgeIds, hiddenCountById };
}

export function projectBranchCollapse(nodes, edges, collapsedIds) {
  return projectIndexedBranchCollapse(indexBranchGraph(nodes, edges), nodes, edges, collapsedIds);
}
