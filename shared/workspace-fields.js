// @ts-check
// Trạng thái workspace riêng từng người (panel nào mở, camera) mà server lưu và
// client chuẩn hoá (CQ-20). Trước đây hai danh sách và các biên camera được chép
// tay ở server/workspace.js và client/src/lib/workspace-state.js: client chấp
// nhận một panel hay một mức zoom mà server từ chối thì thay đổi đó mất khi lưu.

// Công tắc bật/tắt và giá trị mặc định phía client.
export const WORKSPACE_FLAG_DEFAULTS = Object.freeze({
  miniOpen: true, outlineOpen: false, statusOpen: true, tagOpen: true, paletteOpen: false, toolsOpen: true,
  // Thanh đáy "Loại thẻ" và kiểu vẽ thẻ có loại (true = Màu mè, false = Gọn).
  // Chỉ có tác dụng trên board Game Design; mỗi người chọn cho riêng mình.
  typeOpen: true, fancyCards: true
});
export const WORKSPACE_TOGGLES = Object.keys(WORKSPACE_FLAG_DEFAULTS);

// Panel dock mở theo tên (inspector.type), ngoài "tree" và "design" mang id.
export const WORKSPACE_PANELS = ["brief", "flow", "balance", "handoff", "decisions", "insights", "impact", "playtests", "reports", "snapshots"];

// Biên camera lưu được. Khác MIN_SCALE/MAX_SCALE của thanh zoom
// (client/src/lib/board-constants.js): đây chỉ là chốt chống dữ liệu rác.
export const WORKSPACE_CAMERA_LIMITS = Object.freeze({ coord: 1e8, minScale: 0.1, maxScale: 4 });
