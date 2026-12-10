// Tiến độ tự tính của thẻ Game (shared/card-types.js, loại "game").
//
// Thẻ được tính là mọi thẻ nối với thẻ Game qua dây (đi cả hai chiều, nối tiếp
// nhiều bước), trừ chính nó, thẻ Ghi chú và thẻ chưa có trạng thái — những thứ
// không phải là việc cần làm. Thẻ "xong" là thẻ có trạng thái nằm trong danh
// sách trạng thái được tính là xong.
//
// Danh sách đó do người dùng chọn trên thẻ Game (typeFields.doneStatuses, chuỗi
// id ngăn bởi dấu phẩy). Chưa chọn thì đoán theo tên: Done, Approved, Xong,
// Hoàn thành, Đã duyệt…

import { workEdgesOf } from "./board-layers.js";

const DONE_NAMES = ["done", "approved", "xong", "hoàn thành", "đã xong", "đã duyệt", "duyệt", "complete", "completed", "finished"];

export function parseStatusIds(text) {
  return String(text ?? "").split(",").map((part) => Number(part.trim())).filter((id) => Number.isSafeInteger(id) && id > 0);
}

export function defaultDoneStatusIds(statuses) {
  return (statuses ?? []).filter((s) => DONE_NAMES.includes(String(s.name ?? "").trim().toLowerCase())).map((s) => s.id);
}

// Id các trạng thái tính là xong của một thẻ Game: chọn tay nếu có, không thì đoán.
export function doneStatusIdsOf(node, statuses) {
  const picked = parseStatusIds(node?.typeFields?.doneStatuses);
  return picked.length ? picked : defaultDoneStatusIds(statuses);
}

// { done, total } cho thẻ Game `gameId`. Chỉ dây nối thẻ với thẻ; dây dính
// khung bị bỏ qua.
export function gameProgress(board, gameId, doneIds) {
  const nodes = board?.nodes ?? [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  if (!byId.has(gameId)) return { done: 0, total: 0 };
  const adj = new Map();
  // Chỉ dây của lớp Làm: dây chỉ thuộc lớp Chơi là thứ tự người chơi đi qua,
  // không nói thẻ nào thuộc Game nào.
  for (const e of workEdgesOf(board.edges ?? [])) {
    if ((e.fromKind || "node") !== "node" || (e.toKind || "node") !== "node") continue;
    if (!adj.has(e.from)) adj.set(e.from, []);
    if (!adj.has(e.to)) adj.set(e.to, []);
    adj.get(e.from).push(e.to);
    adj.get(e.to).push(e.from);
  }
  const done = new Set(doneIds);
  const seen = new Set([gameId]);
  const queue = [gameId];
  let total = 0, finished = 0;
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head];
    for (const next of adj.get(id) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
      const node = byId.get(next);
      if (!node || node.type === "note" || node.type === "game" || node.statusId == null) continue;
      total += 1;
      if (done.has(node.statusId)) finished += 1;
    }
  }
  return { done: finished, total };
}
