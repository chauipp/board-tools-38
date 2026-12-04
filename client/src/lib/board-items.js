// Dựng và gỡ phần tử board dùng chung cho các hook (CQ-39). Trước đây object
// thẻ mới được viết tay ở 6 chỗ, còn "bỏ dây nối vào thứ vừa xoá" ở 3 chỗ.

// Thẻ mới với các field nội dung để trống. `extra` ghi đè/bổ sung (ảnh, PDF,
// kích thước, phần game-design…). Toạ độ giữ nguyên như người gọi đưa vào.
export function newNode(id, title, x, y, extra) {
  return { id, title, desc: "", tagId: null, statusId: null, x, y, ...extra };
}

const NONE = new Set();

// `edges` bỏ những dây có một đầu là thẻ trong `nodeIds` hoặc khung trong
// `groupIds`. Dây thiếu `fromKind`/`toKind` là dây nối thẻ (board cũ).
export function edgesWithoutEndpoints(edges, { nodeIds = NONE, groupIds = NONE } = {}) {
  const gone = (id, kind) => (kind === "group" ? groupIds.has(id) : kind === "node" && nodeIds.has(id));
  return edges.filter((e) => !gone(e.from, e.fromKind || "node") && !gone(e.to, e.toKind || "node"));
}
