// Gói board:update dạng PHẦN CHÊNH (diff) thay cho cả board.
//
// Trước đây mỗi lần lưu, server phát lại TOÀN BỘ board cho cả phòng — board có
// ảnh base64 là vài MB cho mỗi cú nhích thẻ. Giờ server phát phần chênh giữa
// bản nó đã phát lần trước và bản vừa lưu; người nhận đắp phần chênh lên đúng
// bản đó (bản "gương" của server mà họ đang giữ) để dựng lại board đầy đủ, rồi
// đi tiếp đúng đường cũ của một gói đầy đủ (ghép bản chờ, giữ gói khi PUT bay…).
//
// Hình dạng (BOARD_DIFF_FORMAT = 1):
//   {
//     diff: 1,
//     baseUpdatedAt: ISO,   // phần chênh CHỈ đắp được lên bản có đúng mốc này
//     updatedAt: ISO,       // mốc của bản sau khi đắp
//     set: { field: value },                  // field cấp board thay nguyên giá trị
//     lists: { nodes: { upsert: [item], remove: [id], order?: [id] }, ... },
//     recentSaveIds, recentSaveFrom           // luôn có, luôn đầy đủ (R5-1, R5-7 a)
//   }
// - `lists` chỉ dùng cho các danh sách có id riêng, không trùng (DIFF_LIST_FIELDS).
//   Danh sách nào có phần tử thiếu id hoặc trùng id thì đi qua `set` nguyên mảng.
// - `upsert`: phần tử mới hoặc đã đổi, mang NGUYÊN phần tử (không vá từng thuộc
//   tính). Phần tử đổi giữ chỗ cũ; phần tử mới nối vào cuối theo thứ tự trong
//   `upsert`. Thứ tự là z-order (thẻ, nét vẽ) nên phải giữ đúng: khi cách đắp
//   mặc định không ra đúng thứ tự mới thì gói mang `order` — toàn bộ id theo thứ
//   tự mới.
// - Field có ở bản trước mà không có ở bản sau thì không được nhắc tới, đúng như
//   gói đầy đủ cũ (JSON bỏ undefined, người nhận giữ giá trị của mình).
//
// File này dùng chung client/server: ESM thuần, không phụ thuộc gì.

export const BOARD_DIFF_FORMAT = 1;
export const DIFF_LIST_FIELDS = ["nodes", "edges", "groups", "drawings"];
// Không phải nội dung board: luôn đi kèm gói, không bao giờ nằm trong set/lists.
export const BOARD_DIFF_META_FIELDS = ["recentSaveIds", "recentSaveFrom", "updatedAt", "baseUpdatedAt", "diff"];

export function isBoardDiff(packet) {
  return !!packet && typeof packet === "object" && packet.diff === BOARD_DIFF_FORMAT;
}

// So sâu hai giá trị JSON (không có Date/Map — nội dung board đi qua JSON).
export function jsonEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    // NaN không có trong JSON; undefined so như thiếu.
    return false;
  }
  const arrA = Array.isArray(a), arrB = Array.isArray(b);
  if (arrA !== arrB) return false;
  if (arrA) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!jsonEqual(a[i], b[i])) return false;
    return true;
  }
  const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
  const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!jsonEqual(a[k], b[k])) return false;
  }
  return true;
}

// Map id → phần tử, hoặc null khi danh sách không dùng được làm bảng theo id.
function indexById(list) {
  if (!Array.isArray(list)) return null;
  const map = new Map();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const id = item.id;
    if (id === undefined || id === null || (typeof id !== "number" && typeof id !== "string")) return null;
    if (map.has(id)) return null;
    map.set(id, item);
  }
  return map;
}

// Đắp mặc định (không có `order`): bỏ id bị xoá, phần tử đổi giữ chỗ, phần tử
// mới nối cuối. Trả mảng mới hoặc null khi gói không khớp với danh sách nền.
function applyListPatch(list, patch) {
  const byId = indexById(list);
  if (!byId) return null;
  const remove = new Set(Array.isArray(patch.remove) ? patch.remove : []);
  const upsert = Array.isArray(patch.upsert) ? patch.upsert : [];
  const upsertById = new Map();
  for (const item of upsert) {
    if (!item || typeof item !== "object" || item.id === undefined || item.id === null) return null;
    if (upsertById.has(item.id) || remove.has(item.id)) return null;
    upsertById.set(item.id, item);
  }
  for (const id of remove) if (!byId.has(id)) return null;
  const out = [];
  for (const item of list) {
    if (remove.has(item.id)) continue;
    out.push(upsertById.has(item.id) ? upsertById.get(item.id) : item);
  }
  for (const item of upsert) if (!byId.has(item.id)) out.push(item);
  if (patch.order == null) return out;
  if (!Array.isArray(patch.order) || patch.order.length !== out.length) return null;
  const outById = new Map(out.map((item) => [item.id, item]));
  const ordered = [];
  for (const id of patch.order) {
    const item = outById.get(id);
    if (!item) return null;
    outById.delete(id);
    ordered.push(item);
  }
  return ordered;
}

function diffList(prev, next) {
  const prevById = indexById(prev);
  const nextById = indexById(next);
  if (!prevById || !nextById) return null;
  const remove = [];
  for (const id of prevById.keys()) if (!nextById.has(id)) remove.push(id);
  const upsert = [];
  for (const item of next) {
    const old = prevById.get(item.id);
    if (!old || !jsonEqual(old, item)) upsert.push(item);
  }
  const patch = {};
  if (upsert.length) patch.upsert = upsert;
  if (remove.length) patch.remove = remove;
  const applied = applyListPatch(prev, patch);
  const sameOrder = applied && applied.length === next.length && applied.every((item, i) => item.id === next[i].id);
  if (!sameOrder) patch.order = next.map((item) => item.id);
  return patch;
}

// Phần chênh từ `prev` tới `next` (hai bản nội dung board, không có meta).
// Trả { set, lists }; cả hai rỗng nghĩa là nội dung không đổi.
export function computeBoardDiff(prev, next) {
  const set = {};
  const lists = {};
  for (const field of Object.keys(next)) {
    if (BOARD_DIFF_META_FIELDS.includes(field)) continue;
    const value = next[field];
    if (value === undefined) continue;
    const old = prev ? prev[field] : undefined;
    if (jsonEqual(old, value)) continue;
    if (DIFF_LIST_FIELDS.includes(field) && Array.isArray(old)) {
      const patch = diffList(old, value);
      if (patch) {
        if (Object.keys(patch).length) lists[field] = patch;
        continue;
      }
    }
    set[field] = value;
  }
  return { set, lists };
}

// Đắp phần chênh lên `base` (bản nội dung đúng mốc diff.baseUpdatedAt). Trả bản
// nội dung mới (không có meta), hoặc null khi không đắp được — người gọi phải
// tải lại cả board thay vì đoán.
export function applyBoardDiff(base, diff) {
  if (!base || typeof base !== "object" || !isBoardDiff(diff)) return null;
  const out = { ...base };
  const set = diff.set && typeof diff.set === "object" ? diff.set : {};
  for (const field of Object.keys(set)) {
    if (BOARD_DIFF_META_FIELDS.includes(field)) continue;
    out[field] = set[field];
  }
  const lists = diff.lists && typeof diff.lists === "object" ? diff.lists : {};
  for (const field of Object.keys(lists)) {
    if (!DIFF_LIST_FIELDS.includes(field) || Object.prototype.hasOwnProperty.call(set, field)) return null;
    const next = applyListPatch(base[field], lists[field] || {});
    if (!next) return null;
    out[field] = next;
  }
  return out;
}

// Gói board:update dạng diff hoàn chỉnh (server dùng).
export function boardDiffPacket(prev, next, { baseUpdatedAt, updatedAt, recentSaveIds, recentSaveFrom }) {
  const { set, lists } = computeBoardDiff(prev, next);
  return { diff: BOARD_DIFF_FORMAT, baseUpdatedAt, updatedAt, set, lists, recentSaveIds, recentSaveFrom };
}
