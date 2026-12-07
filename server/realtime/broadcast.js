import { boardDiffPacket } from "../../shared/board-diff.js";
import { cachedBoardState, rememberBoardState } from "./board-state-cache.js";
import { SOCKET_EVENTS } from "../../shared/live-events.js";

// Phát board:update cho cả phòng sau khi lưu REST thành công. io lấy qua
// req.app (index.js gắn bằng app.set("io", io)), không import vòng.
//
// Gói có hai dạng (shared/board-diff.js):
// - đầy đủ: nội dung board + recentSaveIds/recentSaveFrom/updatedAt (như trước);
// - phần chênh: `{ diff: 1, baseUpdatedAt, updatedAt, set, lists, … }`.
// Người nhận không đắp được phần chênh (lệch mốc, mới vào phòng, vừa nối lại)
// thì tự tải lại cả board qua GET.
export async function broadcastBoardUpdate(req, boardId, payload, clientId) {
  const io = req.app.get("io");
  const room = "board:" + String(boardId);
  if (clientId) io.in(room).except(clientId).emit(SOCKET_EVENTS.BOARD_UPDATE, payload);
  else io.in(room).emit(SOCKET_EVENTS.BOARD_UPDATE, payload);
}

function definedOnly(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

// Gói board:update cho một cú PUT vừa ghi.
// - baseAt: mốc của board NGAY TRƯỚC lần ghi này, chỉ khi chắc chắn (cú ghi có
//   điều kiện); null thì luôn phát cả board.
// - changes: field nội dung cú PUT ghi (undefined = không ghi, giữ bản cũ).
// - meta: { recentSaveIds, recentSaveFrom, updatedAt } — luôn đi kèm.
export function boardUpdatePayload({ boardId, baseAt, changes, meta, bytes = 0, epoch = 0 }) {
  const prev = baseAt ? cachedBoardState(boardId, baseAt) : null;
  const written = definedOnly(changes);
  const state = prev ? { ...prev, ...written } : written;
  rememberBoardState(boardId, meta.updatedAt, state, { bytes, epoch });
  if (!prev) return { ...changes, ...meta };
  return boardDiffPacket(prev, state, {
    baseUpdatedAt: new Date(baseAt).toISOString(),
    updatedAt: meta.updatedAt,
    recentSaveIds: meta.recentSaveIds,
    recentSaveFrom: meta.recentSaveFrom
  });
}
