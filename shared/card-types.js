// @ts-check
// Loại thẻ cố định của board Game Design (Chương, Map, Puzzle…). Dùng chung cho
// client (thanh đáy, ô sửa thẻ, kiểu thẻ màu mè) và server (kiểm tra dữ liệu).
//
// Loại thẻ là danh sách trong CODE, không nằm trong DB: người dùng không thêm,
// sửa hay xoá được. Thẻ chỉ lưu id loại ở `node.type` và giá trị các trường
// riêng ở `node.typeFields` (một object phẳng). Đổi loại thẻ KHÔNG xoá
// typeFields: trường của loại cũ được giữ lại và hiện lại khi đổi về. Vì vậy
// khoá trường phải khác nhau giữa các loại (chapterNo, bossHp…), không dùng
// chung một khoá cho hai nghĩa.
//
// `node.type` của thẻ cũ có thể là id của bộ GAME_DESIGN_TYPES trước đây
// ID mechanic và quest-level được dùng lại cho thẻ cũ. Các ID chưa đăng ký
// được coi là "chưa có loại":
// thẻ vẫn giữ nguyên giá trị, chỉ không được vẽ theo kiểu loại thẻ.

/** @typedef {{ key: string, kind: "text" | "number", max?: number, min?: number }} CardTypeField */
/** @typedef {{ id: string, group: "structure" | "cast" | "general", fields: ReadonlyArray<CardTypeField> }} CardType */

/** @type {ReadonlyArray<CardType>} */
export const CARD_TYPES = Object.freeze([
  // Tựa game: thẻ cả board hướng tới. Ảnh bìa là ảnh thẻ thường (node.imageFile).
  { id: "game", group: "structure", fields: [
    { key: "tagline", kind: "text", max: 120 },
    { key: "genre", kind: "text", max: 60 },
    { key: "platform", kind: "text", max: 60 },
    { key: "release", kind: "text", max: 40 },
    // Để trống thì tiến độ tự tính từ các thẻ nối với thẻ Game (client/src/lib/game-progress.js).
    { key: "progress", kind: "number", min: 0, max: 100 },
    // Id các trạng thái tính là "xong" khi tự tính, ngăn bởi dấu phẩy. Trống = đoán theo tên.
    { key: "doneStatuses", kind: "text", max: 200 }
  ] },
  { id: "chapter", group: "structure", fields: [{ key: "chapterNo", kind: "text", max: 12 }, { key: "unlock", kind: "text", max: 120 }] },
  { id: "map", group: "structure", fields: [{ key: "mapSize", kind: "text", max: 40 }, { key: "mapArea", kind: "text", max: 60 }] },
  { id: "puzzle", group: "structure", fields: [{ key: "difficulty", kind: "number", min: 1, max: 5 }] },
  { id: "quest-level", group: "structure", fields: [
    { key: "levelGoal", kind: "text", max: 120 },
    { key: "levelCompletion", kind: "text", max: 120 },
    { key: "levelDuration", kind: "text", max: 40 }
  ] },
  { id: "mission", group: "structure", fields: [
    { key: "missionGoal", kind: "text", max: 120 },
    { key: "missionReward", kind: "text", max: 120 }
  ] },
  { id: "area", group: "structure", fields: [
    { key: "areaFunction", kind: "text", max: 120 },
    { key: "areaSize", kind: "text", max: 40 }
  ] },
  { id: "room", group: "structure", fields: [
    { key: "roomRole", kind: "text", max: 120 },
    { key: "roomAccess", kind: "text", max: 120 }
  ] },
  { id: "mechanic", group: "structure", fields: [
    { key: "mechanicTrigger", kind: "text", max: 120 },
    { key: "mechanicRule", kind: "text", max: 120 },
    { key: "mechanicOutcome", kind: "text", max: 120 }
  ] },
  { id: "item", group: "structure", fields: [
    { key: "itemUse", kind: "text", max: 120 },
    { key: "itemUsage", kind: "text", max: 120 }
  ] },
  { id: "character", group: "cast", fields: [
    { key: "role", kind: "text", max: 40 },
    { key: "rarity", kind: "number", min: 1, max: 5 },
    { key: "statHp", kind: "number", min: 0, max: 100 },
    { key: "statAtk", kind: "number", min: 0, max: 100 },
    { key: "statSpd", kind: "number", min: 0, max: 100 }
  ] },
  { id: "boss", group: "cast", fields: [{ key: "bossHp", kind: "text", max: 20 }, { key: "phases", kind: "number", min: 1, max: 5 }] },
  { id: "note", group: "general", fields: [] }
]);

const CARD_TYPE_IDS = Object.freeze(CARD_TYPES.map((type) => type.id));
// Mọi trường riêng theo khoá, dựng một lần (khoá không trùng giữa các loại).
const FIELD_SPECS = new Map(CARD_TYPES.flatMap((type) => type.fields.map((field) => [field.key, field])));

// Trần cho node.typeFields, kể cả khoá lạ (của phiên bản sau hoặc loại đã bỏ):
// đủ rộng để không bao giờ chặn dữ liệu thật, đủ chặt để không ai nhét cả
// trang văn bản vào thẻ qua đường này.
const CARD_TYPE_FIELD_LIMITS = Object.freeze({ keys: 40, keyLen: 40, textLen: 200 });

/** @param {unknown} id */
export function isCardType(id) {
  return typeof id === "string" && CARD_TYPE_IDS.includes(id);
}

/** @param {unknown} id */
export function cardTypeById(id) {
  return CARD_TYPES.find((type) => type.id === id) ?? null;
}

// Lỗi đầu tiên của node.typeFields, hoặc null khi hợp lệ (thiếu field cũng hợp lệ).
/** @param {unknown} value */
export function typeFieldsError(value) {
  if (value === undefined) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "node.typeFields phải là object";
  const entries = Object.entries(value);
  if (entries.length > CARD_TYPE_FIELD_LIMITS.keys) return "node.typeFields có quá nhiều trường";
  for (const [key, item] of entries) {
    if (key.length > CARD_TYPE_FIELD_LIMITS.keyLen) return "node.typeFields có tên trường quá dài";
    if (typeof item === "string") {
      if (item.length > CARD_TYPE_FIELD_LIMITS.textLen) return `node.typeFields.${key} quá dài`;
    } else if (typeof item !== "number" || !Number.isFinite(item)) {
      return `node.typeFields.${key} phải là chữ hoặc số`;
    }
  }
  return null;
}

// Giá trị trong ô sửa → giá trị lưu: cắt khoảng trắng, bỏ ô trống, kẹp số vào
// [min, max] và làm tròn. Trường không thuộc loại nào vẫn giữ nguyên.
/** @param {Record<string, unknown>} fields */
export function cleanTypeFields(fields) {
  /** @type {Record<string, string | number>} */
  const out = {};
  for (const [key, raw] of Object.entries(fields || {})) {
    const spec = FIELD_SPECS.get(key);
    if (spec?.kind === "number") {
      const n = typeof raw === "number" ? raw : Number(String(raw ?? "").trim().replace(",", "."));
      if (String(raw ?? "").trim() === "" || !Number.isFinite(n)) continue;
      out[key] = Math.min(spec.max ?? n, Math.max(spec.min ?? n, Math.round(n)));
    } else if (typeof raw === "string") {
      const text = raw.trim().slice(0, spec?.max ?? CARD_TYPE_FIELD_LIMITS.textLen);
      if (text) out[key] = text;
    } else if (typeof raw === "number" && Number.isFinite(raw)) {
      out[key] = raw;
    }
  }
  return out;
}

// ---------- Loại thẻ do người dùng tạo (theo từng board) ----------
// Nằm trong board.cardTypes: { id: số, name, icon, color }, id lấy từ bộ đếm
// nextCardTypeId như trạng thái/nhãn. Thẻ trỏ tới bằng node.type =
// "custom-<id>" (chuỗi, để cùng một field với loại cố định). Loại tự tạo
// không có trường riêng và luôn vẽ kiểu Gọn.
const CUSTOM_CARD_TYPE_PREFIX = "custom-";
const CUSTOM_ID_RE = new RegExp(`^${CUSTOM_CARD_TYPE_PREFIX}(\\d+)$`);
export const CUSTOM_CARD_TYPE_ICONS = Object.freeze([
  "star", "flag", "sword", "shield", "heart", "gem", "key", "coin",
  "flask", "chest", "door", "bolt", "leaf", "music", "eye", "gear"
]);
export const CUSTOM_CARD_TYPE_LIMITS = Object.freeze({ count: 100, nameLen: 40, colorLen: 40 });

/** @param {number} id */
export function customCardTypeId(id) {
  return CUSTOM_CARD_TYPE_PREFIX + id;
}

// Số id trong "custom-<id>", hoặc null nếu không phải loại tự tạo.
/** @param {unknown} type */
export function customCardTypeNumber(type) {
  const m = typeof type === "string" ? CUSTOM_ID_RE.exec(type) : null;
  return m ? Number(m[1]) : null;
}

// Lỗi đầu tiên của một phần tử board.cardTypes, hoặc null khi hợp lệ.
/** @param {any} item */
export function customCardTypeError(item) {
  if (!Number.isSafeInteger(item.id) || item.id < 1) return "cardTypes.id không hợp lệ";
  if (typeof item.name !== "string" || !item.name.trim() || item.name.length > CUSTOM_CARD_TYPE_LIMITS.nameLen) return "cardTypes.name không hợp lệ";
  if (!CUSTOM_CARD_TYPE_ICONS.includes(item.icon)) return "cardTypes.icon không hợp lệ";
  if (typeof item.color !== "string" || !item.color || item.color.length > CUSTOM_CARD_TYPE_LIMITS.colorLen) return "cardTypes.color không hợp lệ";
  return null;
}

// Gán / bỏ loại cho một thẻ. "Không có loại" là THIẾU hẳn field: server không
// nhận `type: null`, nên mọi chỗ gỡ loại khỏi thẻ đi qua đây.
/** @template {Record<string, any>} N @param {N} node @param {string | undefined} type @returns {N} */
export function withNodeType(node, type) {
  if (type) return node.type === type ? node : { ...node, type };
  if (node.type === undefined) return node;
  const { type: _removed, ...rest } = node;
  return /** @type {N} */ (rest);
}
