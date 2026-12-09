// Kiểm gói presence nhẹ (selection:update, edge-draft:update) trước khi giữ
// trong `peers` và phát lại. Hai gói này nằm trong peer nên đi kèm mọi
// presence:sync cho người mới vào và mọi cursor:move: giữ nguyên payload của
// client là để một client gửi vài MB rồi server nhân lên cho cả phòng.
import { BOARD_LIMITS } from "../validation/board.js";
import { CURSOR_CHAT_LINES, CURSOR_CHAT_MAX } from "../../shared/live-events.js";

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

// Chat bám con trỏ: chữ nhiều dòng (Shift+Enter) nhưng chỉ tối đa CURSOR_CHAT_LINES
// dòng; bỏ ký tự điều khiển khác. Rỗng hoặc không phải chuỗi là null, tức là
// "đóng khung chat".
export function sanitizeChat(payload) {
  if (typeof payload !== "string") return null;
  const text = payload
    .replace(/\r\n?/g, "\n")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .split("\n").slice(0, CURSOR_CHAT_LINES).join("\n")
    .trim().slice(0, CURSOR_CHAT_MAX);
  return text || null;
}
