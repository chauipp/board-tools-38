// Loại board. Mọi loại dùng chung một bộ máy board (thẻ, dây, trạng thái,
// đồng bộ); `kind` chỉ quyết định bật thêm công cụ nào.
export const BOARD_KINDS = Object.freeze(["idea", "game-design"]);
export const DEFAULT_BOARD_KIND = "idea";

export function isBoardKind(kind) {
  return BOARD_KINDS.includes(kind);
}
