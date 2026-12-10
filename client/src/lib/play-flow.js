// @ts-check
// Số thứ tự trên dây của lớp Chơi.
//
// Số KHÔNG lưu trong board: hàm thuần ở đây tính lại từ các thẻ và dây của lớp
// Chơi mỗi khi chúng đổi (useBoardDerived bọc memo theo đúng phần cấu trúc).
// Lưu số là phải sửa hàng loạt dây mỗi lần chèn một bước, và hai người cùng
// chèn thì số lệch nhau; tính lại thì không có gì để lệch.
//
// Luật (chủ dự án chốt, ghi đúng từng chữ):
// 1. Điểm bắt đầu lưu trên board (`playStartId`), không đoán. Không có điểm
//    bắt đầu thì mọi dây là "?".
// 2. Dây quay lại: duyệt sâu (DFS) từ điểm bắt đầu, dây đi ra theo thứ tự id.
//    Dây trỏ tới thẻ đang nằm trong ngăn xếp là dây quay lại, bị loại khỏi tính
//    số. `edge.playBack` (true = quay lại, false = đi tiếp) thắng DFS.
// 3. Bước của thẻ: điểm bắt đầu = 1; thẻ tới được từ điểm bắt đầu = độ dài
//    đường DÀI NHẤT (qua các dây không quay lại) + 1.
// 4. Nhánh phụ không tới được từ điểm bắt đầu nhưng dẫn vào luồng thì căn
//    ngược: bước = min trên các thẻ kế tiếp đã biết của (bước kế tiếp − 1).
//    Ra nhỏ hơn 1 thì không xác định.
// 5. Số của dây = bước(thẻ đích) − 1. Đích không xác định thì dây là "?".
// 6. Các dây cùng số gắn thêm a, b, c… theo thứ tự id dây (dây tạo trước nhận
//    `a`). Dây một mình giữ số thuần.

import { LAYER_PLAY, inLayer } from "../../../shared/board-layers.js";

/** Nhãn của dây chưa nối vào luồng. */
export const PLAY_UNKNOWN = "?";

/**
 * @typedef {{ id: number, from: number, to: number, playBack?: boolean | null }} PlayEdge
 * @typedef {{ code: "no-start" } | { code: "unreachable" | "cycle", edgeIds: number[] }} PlayWarning
 * @typedef {{
 *   labels: Map<number, string | null>,
 *   backIds: Set<number>,
 *   depths: Map<number, number>,
 *   warnings: PlayWarning[]
 * }} PlayFlow
 */

/** Chữ cái thứ `index` (0 = a … 25 = z, 26 = aa…), như tên cột bảng tính. @param {number} index */
export function playLetter(index) {
  let n = index;
  let out = "";
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/**
 * Tính nhãn cho từng dây chơi.
 *
 * @param {{ nodeIds: Iterable<number>, edges: readonly PlayEdge[], startId?: number | null }} input
 *   `nodeIds`: id các thẻ thuộc lớp Chơi. `edges`: các dây thuộc lớp Chơi (dây
 *   có đầu không nằm trong `nodeIds` bị bỏ qua). `startId`: thẻ Bắt đầu đã lưu.
 * @returns {PlayFlow}
 *   `labels`: id dây → "1" | "3a" | "?" | null (null = dây quay lại, không số).
 */
export function computePlayFlow({ nodeIds, edges, startId = null }) {
  const nodes = new Set(nodeIds);
  // Thứ tự tạo dây = id tăng dần. Mọi vòng lặp bên dưới đi theo thứ tự này nên
  // kết quả không phụ thuộc thứ tự dây trong mảng của board.
  const list = edges
    .filter((e) => e && Number.isFinite(e.id) && nodes.has(e.from) && nodes.has(e.to))
    .slice()
    .sort((a, b) => a.id - b.id);

  /** @type {Map<number, string | null>} */
  const labels = new Map();
  /** @type {Set<number>} */
  const backIds = new Set();
  /** @type {Map<number, number>} */
  const depths = new Map();
  /** @type {PlayWarning[]} */
  const warnings = [];

  // Dây người dùng đã chốt là quay lại: không số, kể cả khi chưa có điểm bắt đầu.
  for (const e of list) if (e.playBack === true) backIds.add(e.id);

  const hasStart = startId != null && nodes.has(startId);
  if (!hasStart) {
    for (const e of list) labels.set(e.id, backIds.has(e.id) ? null : PLAY_UNKNOWN);
    if (list.length) warnings.push({ code: "no-start" });
    return { labels, backIds, depths, warnings };
  }

  /** @type {Map<number, PlayEdge[]>} */
  const out = new Map();
  for (const e of list) {
    if (backIds.has(e.id)) continue;
    const bucket = out.get(e.from);
    if (bucket) bucket.push(e); else out.set(e.from, [e]);
  }

  // ── Luật 2: tìm dây quay lại ───────────────────────────────────────────
  // DFS không đệ quy (chuỗi vài nghìn thẻ không được làm tràn ngăn xếp gọi
  // hàm). Bắt đầu từ điểm bắt đầu; phần không tới được cũng duyệt tiếp theo
  // thứ tự id dây, để vòng lặp trong một nhánh phụ không làm luật 4 chạy mãi.
  /** @type {Set<number>} */
  const visited = new Set();
  /** @type {Set<number>} */
  const onStack = new Set();
  /** @param {number} root */
  const dfs = (root) => {
    if (visited.has(root)) return;
    /** @type {{ node: number, next: number }[]} */
    const stack = [{ node: root, next: 0 }];
    visited.add(root);
    onStack.add(root);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const edge = (out.get(top.node) || [])[top.next++];
      if (!edge) {
        onStack.delete(top.node);
        stack.pop();
        continue;
      }
      if (onStack.has(edge.to)) {
        // Cờ "đi tiếp" của người dùng thắng DFS: dây ở lại trong luồng.
        if (edge.playBack !== false) backIds.add(edge.id);
        continue;
      }
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      onStack.add(edge.to);
      stack.push({ node: edge.to, next: 0 });
    }
  };
  dfs(/** @type {number} */ (startId));
  const reachable = new Set(visited);
  for (const e of list) if (!backIds.has(e.id)) dfs(e.from);

  const forward = list.filter((e) => !backIds.has(e.id));

  // Thứ tự tô-pô của mọi thẻ trên các dây đi tiếp (Kahn). Thẻ không ra khỏi
  // hàng đợi là thẻ nằm trong / đứng sau một vòng lặp còn sót — chỉ có khi
  // người dùng ép một dây đóng vòng thành "đi tiếp".
  /** @type {Map<number, number>} */
  const indegree = new Map();
  for (const id of nodes) indegree.set(id, 0);
  for (const e of forward) indegree.set(e.to, (indegree.get(e.to) || 0) + 1);
  /** @type {number[]} */
  const order = [];
  const queue = [...nodes].filter((id) => !indegree.get(id));
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    order.push(id);
    for (const e of out.get(id) || []) {
      if (backIds.has(e.id)) continue;
      const left = (indegree.get(e.to) || 0) - 1;
      indegree.set(e.to, left);
      if (left === 0) queue.push(e.to);
    }
  }
  const sorted = new Set(order);

  // ── Luật 3: bước của thẻ tới được từ điểm bắt đầu = đường dài nhất + 1 ──
  // Chỉ dây đi ra từ thẻ ĐÃ tới được mới đẩy bước của thẻ đích: lối vào phụ
  // (F→D) không làm đổi bước của D.
  if (sorted.has(/** @type {number} */ (startId))) depths.set(/** @type {number} */ (startId), 1);
  for (const id of order) {
    if (!reachable.has(id)) continue;
    const depth = depths.get(id);
    if (depth === undefined) continue;
    for (const e of out.get(id) || []) {
      if (backIds.has(e.id) || !sorted.has(e.to)) continue;
      if ((depths.get(e.to) || 0) < depth + 1) depths.set(e.to, depth + 1);
    }
  }
  // Vòng lặp còn sót: các thẻ trong và sau nó không có bước (còn dây vào chưa
  // tính được), nên dây của chúng là "?" — thà vậy còn hơn một số sai.
  const stuck = forward.filter((e) => !sorted.has(e.to));
  if (stuck.length) warnings.push({ code: "cycle", edgeIds: stuck.map((e) => e.id) });

  // ── Luật 4: căn ngược nhánh phụ ────────────────────────────────────────
  // Đi ngược thứ tự tô-pô: mọi thẻ kế tiếp đã có kết quả cuối khi tới lượt.
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    if (reachable.has(id)) continue;
    let best = Infinity;
    for (const e of out.get(id) || []) {
      if (backIds.has(e.id)) continue;
      const next = depths.get(e.to);
      if (next !== undefined && next - 1 < best) best = next - 1;
    }
    if (best >= 1 && best !== Infinity) depths.set(id, best);
  }

  // ── Luật 5: số của dây ────────────────────────────────────────────────
  /** @type {Map<number, number[]>} */
  const byNumber = new Map();
  /** @type {number[]} */
  const unknown = [];
  for (const e of list) {
    if (backIds.has(e.id)) { labels.set(e.id, null); continue; }
    const target = depths.get(e.to);
    // Số 0 (dây đổ vào thẻ ở bước 1 từ một thẻ không xác định) không phải một
    // bước chơi: cũng là "?".
    if (target === undefined || target - 1 < 1) {
      labels.set(e.id, PLAY_UNKNOWN);
      unknown.push(e.id);
      continue;
    }
    const number = target - 1;
    const bucket = byNumber.get(number);
    if (bucket) bucket.push(e.id); else byNumber.set(number, [e.id]);
  }
  // ── Luật 6: chữ cái cho các dây cùng số (list đã theo thứ tự id) ────────
  for (const [number, ids] of byNumber) {
    ids.forEach((id, i) => labels.set(id, ids.length > 1 ? `${number}${playLetter(i)}` : String(number)));
  }
  const cycleIds = new Set(stuck.map((e) => e.id));
  const unreachable = unknown.filter((id) => !cycleIds.has(id));
  if (unreachable.length) warnings.push({ code: "unreachable", edgeIds: unreachable });

  return { labels, backIds, depths, warnings };
}

/**
 * Các thẻ và dây của lớp Chơi trong một board, ở dạng computePlayFlow nhận.
 * Dây chơi chỉ nối thẻ với thẻ: dây có đầu là khung không tính.
 * @param {{ nodes?: any[], edges?: any[], playStartId?: number | null } | null | undefined} board
 */
export function playInputOf(board) {
  const nodeIds = [];
  for (const n of board?.nodes || []) if (inLayer(n, LAYER_PLAY)) nodeIds.push(n.id);
  const edges = [];
  for (const e of board?.edges || []) {
    if (!inLayer(e, LAYER_PLAY)) continue;
    if ((e.fromKind || "node") !== "node" || (e.toKind || "node") !== "node") continue;
    edges.push(e);
  }
  return { nodeIds, edges, startId: board?.playStartId ?? null };
}

/**
 * Chữ ký của phần cấu trúc lớp Chơi: hai board cùng chữ ký thì cùng kết quả
 * computePlayFlow. Dùng làm khoá memo — kéo thẻ hay gõ tiêu đề đổi `board.nodes`
 * ở mỗi khung hình nhưng không đổi chữ ký.
 * @param {ReturnType<typeof playInputOf>} input
 */
export function playSignature({ nodeIds, edges, startId }) {
  if (!edges.length) return "";
  const flag = (/** @type {any} */ e) => (e.playBack === true ? "b" : e.playBack === false ? "f" : "");
  return `${startId ?? ""}|${nodeIds.join(",")}|${edges.map((e) => `${e.id}:${e.from}>${e.to}${flag(e)}`).join(",")}`;
}

/** @type {PlayFlow} */
export const EMPTY_PLAY_FLOW = { labels: new Map(), backIds: new Set(), depths: new Map(), warnings: [] };

/** @param {Parameters<typeof playInputOf>[0]} board @returns {PlayFlow} */
export function playFlowOfBoard(board) {
  const input = playInputOf(board);
  return input.edges.length ? computePlayFlow(input) : EMPTY_PLAY_FLOW;
}
