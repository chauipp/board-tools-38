// @ts-check
// Nguồn duy nhất cho danh sách field nội dung của board.
//
// Trước đây danh sách này bị chép tay 5 lần trong boards.js (GET, restore,
// destructure/update/broadcast của PUT). Thêm một field mà sót một chỗ là mất
// dữ liệu âm thầm: server nhận nhưng không ghi, hoặc ghi nhưng không phát cho
// người khác trong phòng. Thêm field mới thì thêm Ở ĐÂY.

// Thứ tự giữ nguyên như trong board-payload.js: validateBoardPayload trả lỗi
// đầu tiên gặp, nên đổi thứ tự là đổi câu lỗi.
export const BOARD_LIST_FIELDS = ["nodes", "edges", "groups", "drawings", "statuses", "tags", "palette", "cardTypes"];
export const BOARD_COUNTER_FIELDS = [
  "nextNodeId", "nextEdgeId", "nextGroupId",
  "nextStatusId", "nextTagId", "nextPaletteId", "nextDrawingId", "nextCardTypeId"
];
// Mỗi bộ sưu tập đi cùng bộ đếm id kế tiếp của nó. Ghép cặp tường minh, không
// ghép theo vị trí: hai mảng trên xếp khác thứ tự (`drawings` đứng thứ tư ở
// danh sách field, `nextDrawingId` đứng cuối ở danh sách bộ đếm). Thứ tự ở đây
// là thứ tự lib/rebase.js vẫn duyệt; test shared-contract giữ nó phủ đúng hai
// mảng trên.
/** @type {ReadonlyArray<{ key: string, counter: string }>} */
export const BOARD_COLLECTIONS = [
  { key: "nodes", counter: "nextNodeId" },
  { key: "edges", counter: "nextEdgeId" },
  { key: "groups", counter: "nextGroupId" },
  { key: "statuses", counter: "nextStatusId" },
  { key: "tags", counter: "nextTagId" },
  { key: "palette", counter: "nextPaletteId" },
  { key: "drawings", counter: "nextDrawingId" },
  // Loại thẻ tự tạo của board Game Design (shared/card-types.js).
  { key: "cardTypes", counter: "nextCardTypeId" }
];
export const BOARD_THEME_FIELDS = ["bg", "grid", "pack"];
// Lớp Chơi (shared/board-layers.js): id thẻ Bắt đầu. null = chưa có. Số trên
// dây chơi không lưu, nên đây là field cấp board duy nhất của lớp Chơi.
export const BOARD_PLAY_FIELDS = ["playStartId"];
// `kind` và các field game-design không nằm trong pickBoardContent: chúng đi
// qua resolveGameDesignFields (thiếu field là giữ giá trị cũ, không phải xoá).
export const BOARD_GAME_DESIGN_FIELDS = ["gameDesignBrief", "gameDesignFlow", "gameDesignBalance"];

const CONTENT_FIELDS = [...BOARD_LIST_FIELDS, ...BOARD_THEME_FIELDS, ...BOARD_PLAY_FIELDS, ...BOARD_COUNTER_FIELDS];

/** Board hoặc thân PUT: một object có các field nội dung (đều tuỳ chọn). @typedef {Record<string, any>} BoardLike */

// Luôn đặt đủ key, kể cả khi giá trị là undefined: findByIdAndUpdate bỏ qua
// field undefined (thiếu field = "không đổi phần này"), và JSON cũng bỏ nó.
/** @param {BoardLike} obj @returns {BoardLike} */
export function pickBoardContent(obj) {
  /** @type {BoardLike} */
  const out = {};
  for (const field of CONTENT_FIELDS) out[field] = obj[field];
  return out;
}

// Nội dung board trả cho client. Dùng chung cho GET và cho thân của 409
// (conflict) — hai chỗ đó phải trả ĐÚNG một hình dạng, lệch nhau là phía client
// ghép nhầm một board thiếu field.
/** @param {BoardLike} obj */
export function boardPayload(obj) {
  return {
    kind: obj.kind || "idea",
    ...Object.fromEntries(BOARD_GAME_DESIGN_FIELDS.map((field) => [field, obj[field] ?? null])),
    ...pickBoardContent(obj),
    nextStatusId: safeNextStatusId(obj),
    recentSaveIds: recentSaveIdsOf(obj),
    recentSaveFrom: recentSaveFromOf(obj),
    updatedAt: obj.updatedAt
  };
}

// Mã lưu (R5-1). Giữ đúng số mã đủ cho vài cú PUT mất phản hồi liên tiếp của
// mọi người trong phòng; board cũ chưa có field này thì là danh sách rỗng.
export const MAX_RECENT_SAVE_IDS = 20;
const SAVE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

/** @param {BoardLike | null | undefined} obj @returns {string[]} */
export function recentSaveIdsOf(obj) {
  return Array.isArray(obj?.recentSaveIds) ? obj.recentSaveIds : [];
}

// Danh sách mã phủ mọi lần lưu ghi lên một board có mốc từ đây trở đi (R5-7 a):
// mốc của board ngay trước lần lưu cũ nhất còn trong danh sách (`recentSaveAt`).
// Cú PUT gửi kèm mốc `m` chỉ có thể được ghi ngay sau trạng thái `m`, nên
// m >= recentSaveFrom mà mã của nó không có trong danh sách thì nó chưa được
// ghi. null: board chưa ghi mốc nào (cũ hơn trường này), client không biết.
/** @param {BoardLike | null | undefined} obj @returns {string | null} */
export function recentSaveFromOf(obj) {
  const at = Array.isArray(obj?.recentSaveAt) ? obj.recentSaveAt : [];
  if (!at.length) return null;
  const first = new Date(at[0]);
  return Number.isFinite(first.getTime()) ? first.toISOString() : null;
}

// Mã client gửi kèm PUT, hoặc null nếu không có / sai dạng.
/** @param {BoardLike | null | undefined} body @returns {string | null} */
export function saveIdOf(body) {
  return typeof body?.saveId === "string" && SAVE_ID_RE.test(body.saveId) ? body.saveId : null;
}

// Bộ đếm id trạng thái không bao giờ được nhỏ hơn max(id) + 1. Board
// game-design tạo trước bản sửa B1 lưu 9 trạng thái (id 1–9) với
// nextStatusId = 9, và client cấp thẳng số đó cho trạng thái mới → trùng id với
// "Archived" (review PR #5). Sửa ở đây là sửa cho mọi đường trả board (GET, thân
// 409, snapshot); lần lưu kế tiếp của client ghi lại giá trị đã sửa. Chỉ đổi bộ
// đếm, không đụng id của trạng thái nào nên tham chiếu trên thẻ giữ nguyên.
/** @param {BoardLike} obj */
export function safeNextStatusId(obj) {
  const stored = obj.nextStatusId;
  if (!Array.isArray(obj.statuses)) return stored;
  const maxId = obj.statuses.reduce((/** @type {number} */ m, /** @type {any} */ s) => (Number.isFinite(s?.id) && s.id > m ? s.id : m), 0);
  return Math.max(Number.isFinite(stored) ? stored : 1, maxId + 1);
}
