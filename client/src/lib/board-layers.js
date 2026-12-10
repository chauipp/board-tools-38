// @ts-check
// Hai lớp Làm / Chơi của board (shared/board-layers.js), phần chạy ở client:
// giữ dữ liệu lớp nhất quán và các thao tác thêm/bỏ lớp. Toàn hàm thuần
// (board → board), trả CHÍNH board cũ khi không có gì đổi.
//
// Luật nhất quán (repairLayers giữ ở mọi cửa: nạp board, bản của người khác,
// nhập JSON, mỗi lần commit, kết quả ghép):
// - Dây thuộc lớp nào thì HAI thẻ đầu mút phải thuộc lớp đó. Thêm dây vào một
//   lớp vì vậy kéo theo hai thẻ (addEdgeToLayer); bỏ thẻ khỏi một lớp thì các
//   dây của nó rời lớp đó theo — dây chỉ thuộc lớp đó thì mất.
// - Khung không có lớp: nó hiện ở cả hai chế độ, nhưng dây nối tới khung chỉ
//   thuộc lớp Làm (dây chơi nối thẻ với thẻ).
// - `playStartId` phải là một thẻ đang thuộc lớp Chơi, không thì là null.
// - `edge.playBack` chỉ có trên dây thuộc lớp Chơi.

import {
  BOARD_LAYERS, LAYER_PLAY, LAYER_WORK, addLayer, inLayer, layersOf, layersValue, removeLayer, withLayers
} from "../../../shared/board-layers.js";

/** @typedef {Record<string, any>} Item */
/** @typedef {Record<string, any>} Board */

const kindOf = (/** @type {Item} */ edge, /** @type {"from" | "to"} */ end) => edge[end + "Kind"] || "node";

/** @param {Item} edge */
export function isCardEdge(edge) {
  return kindOf(edge, "from") === "node" && kindOf(edge, "to") === "node";
}

/** Bỏ một khoá khỏi object (bản sao). @param {Item} item @param {string} key */
function without(item, key) {
  const { [key]: _drop, ...rest } = item;
  return rest;
}

// `layers` về đúng dạng chuẩn (shared: layersValue). Giá trị hỏng đọc là lớp Làm.
/** @param {Item} item */
function cleanLayers(item) {
  if (!item || item.layers === undefined) return item;
  const value = layersValue(layersOf(item));
  if (value && Array.isArray(item.layers) && item.layers.length === value.length && value.every((l, i) => item.layers[i] === l)) return item;
  return value ? { ...item, layers: value } : without(item, "layers");
}

/** Map giữ định danh: trả mảng cũ khi không phần tử nào đổi. @param {Item[]} list @param {(item: Item) => Item | null} fn */
function mapKeep(list, fn) {
  let out = list;
  let removed = false;
  list.forEach((item, i) => {
    const next = fn(item);
    if (next === item) return;
    if (out === list) out = list.slice();
    if (next === null) removed = true;
    out[i] = /** @type {Item} */ (next);
  });
  return removed ? out.filter((item) => item !== null) : out;
}

/**
 * Đưa dữ liệu lớp của board về trạng thái nhất quán (xem đầu file). Board
 * không có dữ liệu lớp nào (mọi board cũ) đi qua nguyên vẹn, cùng định danh.
 * @template {Board | null | undefined} T
 * @param {T} board
 * @returns {T}
 */
export function repairLayers(board) {
  if (!board) return board;
  /** @type {Item[]} */
  const nodes = Array.isArray(board.nodes) ? board.nodes : [];
  /** @type {Item[]} */
  const edges = Array.isArray(board.edges) ? board.edges : [];
  const hasLayerData = board.playStartId != null ||
    nodes.some((n) => n && n.layers !== undefined) ||
    edges.some((e) => e && (e.layers !== undefined || e.playBack !== undefined));
  if (!hasLayerData) return board;

  const nextNodes = mapKeep(nodes, (n) => (n ? cleanLayers(n) : n));
  const nodeById = new Map(nextNodes.filter(Boolean).map((n) => [n.id, n]));
  // Đầu mút có thuộc lớp không. Thẻ không còn tồn tại thì KHÔNG phán ở đây:
  // dây mồ côi là việc của chỗ khác (pruneOrphans), đừng xoá nhầm.
  const endIn = (/** @type {Item} */ edge, /** @type {"from" | "to"} */ end, /** @type {string} */ layer) => {
    if (kindOf(edge, end) !== "node") return layer === LAYER_WORK;
    const node = nodeById.get(edge[end]);
    return !node || inLayer(node, layer);
  };
  const nextEdges = mapKeep(edges, (raw) => {
    if (!raw) return raw;
    let edge = cleanLayers(raw);
    const current = layersOf(edge);
    const kept = current.filter((layer) => endIn(edge, "from", layer) && endIn(edge, "to", layer));
    if (!kept.length) return null;
    if (kept.length !== current.length) edge = withLayers(edge, kept);
    if (edge.playBack !== undefined && (typeof edge.playBack !== "boolean" || !inLayer(edge, LAYER_PLAY))) {
      edge = without(edge, "playBack");
    }
    return edge;
  });

  const start = board.playStartId;
  const startNode = Number.isFinite(start) ? nodeById.get(start) : null;
  const nextStart = startNode && inLayer(startNode, LAYER_PLAY) ? start : null;
  const startChanged = (start ?? null) !== nextStart;
  if (nextNodes === nodes && nextEdges === edges && !startChanged) return board;
  return /** @type {T} */ ({
    ...board,
    ...(nextNodes !== nodes ? { nodes: nextNodes } : {}),
    ...(nextEdges !== edges ? { edges: nextEdges } : {}),
    ...(startChanged ? { playStartId: nextStart } : {})
  });
}

// Luật 1 của play-flow: tạo dây chơi từ một thẻ chưa có dây chơi đi vào, khi
// board chưa có điểm bắt đầu, thì thẻ đó tự thành Bắt đầu.
/** @param {Board} board @param {Item} edge dây chơi vừa tạo (đã nằm trong board.edges) */
function withAutoPlayStart(board, edge) {
  if (board.playStartId != null || !isCardEdge(edge)) return board;
  const hasIncoming = board.edges.some((/** @type {Item} */ e) => e.id !== edge.id && inLayer(e, LAYER_PLAY) && isCardEdge(e) && e.to === edge.from);
  return hasIncoming ? board : { ...board, playStartId: edge.from };
}

/**
 * Gắn lớp mặc định cho thẻ và dây VỪA TẠO trong một lần commit: ở chế độ Chơi
 * chúng chỉ thuộc lớp Chơi (ở chế độ Làm không cần gắn gì — thiếu field là lớp
 * Làm). "Vừa tạo" = id chưa có ở `prev` và không thấp hơn bộ đếm của `prev`;
 * thứ đã mang sẵn `layers` (dán, nhân bản một thẻ chơi) thì giữ nguyên.
 * Dây chơi mới không mang `relation`: Phụ thuộc / Mở khóa là chuyện của lớp Làm.
 * @param {Board} next
 * @param {Board | null | undefined} prev
 * @param {string} layer chế độ đang chọn
 * @returns {Board}
 */
export function stampNewItems(next, prev, layer) {
  if (layer !== LAYER_PLAY || !next || !prev || next === prev) return next;
  const fresh = (/** @type {string} */ key, /** @type {string} */ counter) => {
    if (next[key] === prev[key] || !Array.isArray(next[key])) return null;
    const known = new Set((prev[key] || []).map((/** @type {Item} */ o) => o.id));
    const from = Number.isFinite(prev[counter]) ? prev[counter] : 1;
    const ids = new Set();
    for (const o of next[key]) if (o && o.layers === undefined && !known.has(o.id) && o.id >= from) ids.add(o.id);
    return ids.size ? ids : null;
  };
  const newNodes = fresh("nodes", "nextNodeId");
  const newEdges = fresh("edges", "nextEdgeId");
  if (!newNodes && !newEdges) return next;
  let out = { ...next };
  if (newNodes) out.nodes = next.nodes.map((/** @type {Item} */ n) => (newNodes.has(n.id) ? { ...n, layers: [LAYER_PLAY] } : n));
  if (newEdges) {
    out.edges = next.edges.map((/** @type {Item} */ e) => (newEdges.has(e.id) ? { ...without(e, "relation"), layers: [LAYER_PLAY] } : e));
    for (const e of out.edges) if (newEdges.has(e.id)) out = withAutoPlayStart(out, e);
  }
  return out;
}

/** Thêm một thẻ vào lớp. Không kéo theo dây nào. @param {Board} board @param {number} nodeId @param {string} layer */
export function addNodeToLayer(board, nodeId, layer) {
  const nodes = mapKeep(board.nodes, (n) => (n.id === nodeId ? addLayer(n, layer) : n));
  return nodes === board.nodes ? board : { ...board, nodes };
}

/**
 * Dây này thêm vào `layer` được không: chưa thuộc lớp đó, và (với lớp Chơi)
 * phải nối thẻ với thẻ.
 * @param {Item | null | undefined} edge @param {string} layer
 */
export function canAddEdgeToLayer(edge, layer) {
  return !!edge && !inLayer(edge, layer) && (layer !== LAYER_PLAY || isCardEdge(edge));
}

/**
 * Thêm một dây vào lớp, KÈM hai thẻ đầu mút của nó.
 * @param {Board} board @param {number} edgeId @param {string} layer
 */
export function addEdgeToLayer(board, edgeId, layer) {
  const edge = board.edges.find((/** @type {Item} */ e) => e.id === edgeId);
  if (!canAddEdgeToLayer(edge, layer)) return board;
  const ends = new Set(["from", "to"].filter((end) => kindOf(edge, /** @type {"from" | "to"} */ (end)) === "node").map((end) => edge[end]));
  const added = addLayer(edge, layer);
  const out = {
    ...board,
    nodes: mapKeep(board.nodes, (n) => (ends.has(n.id) ? addLayer(n, layer) : n)),
    edges: board.edges.map((/** @type {Item} */ e) => (e.id === edgeId ? added : e))
  };
  return layer === LAYER_PLAY ? withAutoPlayStart(out, added) : out;
}

/**
 * Bỏ một thẻ khỏi lớp. Thẻ chỉ thuộc lớp đó thì chuyển sang lớp còn lại. Dây
 * của thẻ rời lớp đó theo (repairLayers): dây chỉ thuộc lớp đó thì mất.
 * @param {Board} board @param {number} nodeId @param {string} layer
 */
export function removeNodeFromLayer(board, nodeId, layer) {
  const nodes = mapKeep(board.nodes, (n) => (n.id === nodeId ? removeLayer(n, layer) : n));
  return nodes === board.nodes ? board : repairLayers({ ...board, nodes });
}

/**
 * Bỏ một dây khỏi lớp. Dây chỉ thuộc lớp đó thì xoá hẳn (một dây chơi không tự
 * biến thành dây Phụ thuộc của lớp Làm, và ngược lại).
 * @param {Board} board @param {number} edgeId @param {string} layer
 */
export function removeEdgeFromLayer(board, edgeId, layer) {
  const edge = board.edges.find((/** @type {Item} */ e) => e.id === edgeId);
  if (!edge || !inLayer(edge, layer)) return board;
  const rest = layersOf(edge).filter((l) => l !== layer);
  const edges = rest.length
    ? board.edges.map((/** @type {Item} */ e) => (e.id === edgeId ? withLayers(e, rest) : e))
    : board.edges.filter((/** @type {Item} */ e) => e.id !== edgeId);
  return repairLayers({ ...board, edges });
}

/**
 * Đặt (hoặc bỏ, khi `nodeId` là null) điểm bắt đầu của lớp Chơi. Thẻ chưa
 * thuộc lớp Chơi thì không đặt được.
 * @param {Board} board @param {number | null} nodeId
 */
export function setPlayStart(board, nodeId) {
  const next = nodeId == null ? null : nodeId;
  if ((board.playStartId ?? null) === next) return board;
  if (next != null && !board.nodes.some((/** @type {Item} */ n) => n.id === next && inLayer(n, LAYER_PLAY))) return board;
  return { ...board, playStartId: next };
}

/**
 * Ghi đè việc một dây chơi là dây quay lại (`back` = true) hay đi tiếp (false).
 * @param {Board} board @param {number} edgeId @param {boolean} back
 */
export function setEdgePlayBack(board, edgeId, back) {
  const edges = mapKeep(board.edges, (e) => (e.id === edgeId && inLayer(e, LAYER_PLAY) && e.playBack !== back ? { ...e, playBack: back } : e));
  return edges === board.edges ? board : { ...board, edges };
}

/**
 * Các dây thuộc lớp Làm. Cấu trúc làm việc (xếp cây, thu gọn nhánh, tiến độ
 * Game) chỉ đọc các dây này: dây chỉ thuộc lớp Chơi là thứ tự người chơi đi,
 * không phải quan hệ cha–con. Trả CHÍNH mảng cũ khi mọi dây đều thuộc lớp Làm.
 * @template {Item} T
 * @param {T[]} edges
 * @returns {T[]}
 */
export function workEdgesOf(edges) {
  return edges.some((e) => e && e.layers !== undefined && !inLayer(e, LAYER_WORK))
    ? edges.filter((e) => inLayer(e, LAYER_WORK))
    : edges;
}

/** Class CSS cho biết thẻ/dây thuộc lớp nào: "in-work", "in-play" hoặc cả hai. @param {Item} item */
export function layerClasses(item) {
  if (!item || item.layers === undefined) return "in-work";
  return layersOf(item).map((layer) => "in-" + layer).join(" ");
}

export { BOARD_LAYERS, LAYER_PLAY, LAYER_WORK, inLayer, layersOf };
