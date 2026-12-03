// Kiểm gói presence nhẹ (selection:update, edge-draft:update) trước khi giữ
// trong `peers` và phát lại. Hai gói này nằm trong peer nên đi kèm mọi
// presence:sync cho người mới vào và mọi cursor:move: giữ nguyên payload của
// client là để một client gửi vài MB rồi server nhân lên cho cả phòng.
import { BOARD_LIMITS } from "../validation/board.js";

const EDGE_DRAFT_KINDS = new Set(["node", "group"]);

// Id thẻ đang chọn. Không thể chọn nhiều thẻ hơn số thẻ một board được có.
export function sanitizeSelection(payload) {
  if (!Array.isArray(payload)) return [];
  return payload.filter((id) => Number.isFinite(id)).slice(0, BOARD_LIMITS.nodes);
}

// Đầu dây đang kéo: chỉ đúng các trường PeerLayer đọc. Không hợp lệ thì null,
// tức là "buông dây".
export function sanitizeEdgeDraft(payload) {
  if (!payload || typeof payload !== "object") return null;
  const { fromKind, fromId, x, y } = payload;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(fromId)) return null;
  return { fromKind: EDGE_DRAFT_KINDS.has(fromKind) ? fromKind : "node", fromId, x, y };
}
