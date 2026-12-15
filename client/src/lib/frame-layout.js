import { nodesInFrame } from "./board-geometry.js";
import { gridLayout, layerLayout } from "./layout.js";
import { edgeKey } from "./tree-layout.js";
import { treeLockOwners } from "./locked-tree.js";

const PADDING = 28;

export function arrangeFrameCards(board, frameId, sizeOf) {
  const frame = board.groups.find((group) => group.id === frameId);
  if (!frame || frame.locked) return board;
  const owners = treeLockOwners(board, sizeOf);
  if (owners.has(edgeKey("group", frameId))) return board;

  const members = new Set(nodesInFrame(board.nodes, frame, sizeOf));
  const fixed = (node) => node.locked || owners.has(edgeKey("node", node.id));
  const cards = board.nodes.filter((node) => members.has(node.id) && !fixed(node))
    .sort((a, b) => a.y - b.y || a.x - b.x || a.id - b.id)
    .map((node) => ({ id: node.id, type: node.type, ...sizeOf(node.id) }));
  if (cards.length < 2) return board;

  const areaIds = new Set(cards.filter((card) => card.type === "area").map((card) => card.id));
  const otherIds = new Set(cards.filter((card) => !areaIds.has(card.id)).map((card) => card.id));
  const links = board.edges.filter((edge) =>
    (edge.fromKind || "node") === "node" && (edge.toKind || "node") === "node" &&
    edge.from !== edge.to && otherIds.has(edge.from) && otherIds.has(edge.to));
  const linked = new Set(links.flatMap((edge) => [edge.from, edge.to]));
  const origin = { x: frame.x + PADDING, y: frame.y + PADDING };
  for (const node of board.nodes) {
    if (members.has(node.id) && fixed(node)) {
      origin.y = Math.max(origin.y, Math.ceil(node.y + sizeOf(node.id).h) + PADDING);
    }
  }

  const positions = new Map();
  let right = frame.x + frame.w;
  let bottom = frame.y + frame.h;
  function place(items, layout) {
    if (!items.length) return;
    let rowBottom = origin.y;
    for (const item of items) {
      const point = layout.get(item.id);
      positions.set(item.id, point);
      right = Math.max(right, point.x + item.w + PADDING);
      rowBottom = Math.max(rowBottom, point.y + item.h);
    }
    bottom = Math.max(bottom, rowBottom + PADDING);
    origin.y = Math.ceil(rowBottom) + PADDING;
  }

  const connected = cards.filter((card) => linked.has(card.id));
  place(connected, layerLayout(connected, links, origin));
  const areas = cards.filter((card) => areaIds.has(card.id));
  place(areas, gridLayout(areas, origin, areas.length));
  const loose = cards.filter((card) => !linked.has(card.id) && !areaIds.has(card.id));
  place(loose, gridLayout(loose, origin, Math.ceil(Math.sqrt(loose.length))));

  const w = Math.ceil(right - frame.x);
  const h = Math.ceil(bottom - frame.y);
  const nodes = board.nodes.map((node) => {
    const point = positions.get(node.id);
    return point && (node.x !== point.x || node.y !== point.y) ? { ...node, ...point } : node;
  });
  if (w === frame.w && h === frame.h && nodes.every((node, i) => node === board.nodes[i])) return board;
  return {
    ...board,
    nodes,
    groups: board.groups.map((group) => group === frame ? { ...group, w, h } : group)
  };
}
