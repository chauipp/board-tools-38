// Loại board. Mọi loại dùng chung một bộ máy board (thẻ, dây, trạng thái,
// đồng bộ); `kind` chỉ quyết định bật thêm công cụ nào.
export const BOARD_KINDS = Object.freeze(["idea", "game-design"]);
export const DEFAULT_BOARD_KIND = "idea";

export function isBoardKind(kind) {
  return BOARD_KINDS.includes(kind);
}

// Trần độ dài tên board. Server cắt tên ở đây khi tạo board (routes/boards.js);
// ô tên trong hộp tạo board của client chặn gõ quá cùng con số.
export const MAX_BOARD_NAME_LENGTH = 200;

// Bảng mẫu chọn được khi tạo board, theo loại board. Nội dung mẫu (thẻ, dây
// nối, khung) nằm ở server/board-templates.js; client chỉ cần id để vẽ lựa
// chọn trong hộp tạo board. Không gửi `template` = bảng trống.
export const BOARD_TEMPLATE_IDS = Object.freeze({
  idea: Object.freeze(["starter"]),
  "game-design": Object.freeze(["combat", "level", "economy"])
});

export function isBoardTemplate(kind, template) {
  // Object.hasOwn: `kind` đến từ request, và "constructor" hay "__proto__" cũng
  // là khoá đọc được của một object thường.
  return typeof template === "string" && typeof kind === "string" &&
    Object.hasOwn(BOARD_TEMPLATE_IDS, kind) && BOARD_TEMPLATE_IDS[kind].includes(template);
}

// Ngôn ngữ của chữ có sẵn trong board mới (tên trạng thái mặc định, chữ trên
// bảng mẫu). Client gửi ngôn ngữ đang dùng; thiếu hoặc lạ thì là tiếng Việt.
export const BOARD_TEXT_LOCALES = Object.freeze(["vi", "en"]);
export const DEFAULT_BOARD_TEXT_LOCALE = "vi";

export function boardTextLocale(locale) {
  return BOARD_TEXT_LOCALES.includes(locale) ? locale : DEFAULT_BOARD_TEXT_LOCALE;
}
