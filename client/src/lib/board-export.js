import { exportPackage, exportVersion } from "./game-design.js";
import { MIN_SCALE, MAX_SCALE } from "./board-constants.js";

// Bản board đưa ra ngoài qua "Xuất JSON" và "Tải JSON": nội dung kèm camera
// của mình, gói lại theo export/v1 nếu là board game-design. Một chỗ duy nhất
// dựng nó — trước đây hai nút chép cùng một biểu thức.
//
// `recentSaveIds` là sổ sách của server (mã các lần lưu gần nhất, R5-1), không
// phải nội dung: nhập lại thì nó vô nghĩa, nên không xuất (R5-6). `recentSaveFrom`
// (R5-7 a) cũng vậy.
//
// `updatedAt`: mốc lưu gần nhất (store.lastUpdatedAtRef) làm phiên bản của gói.
// Board trong store không mang nó (useBoardStore tách ra), và cũng không nhét
// vào board bên trong gói: nhập lại thì nó thành một field lạ trong nội dung.
export function boardExport(board, view, boardName, updatedAt) {
  const { recentSaveIds: _serverOnly, recentSaveFrom: _serverOnlyFrom, ...content } = board;
  return content.kind === "game-design"
    ? exportPackage({ ...content, view, name: boardName }, undefined, exportVersion({ updatedAt }))
    : { ...content, view };
}

// Board trong store không có `name` và `updatedAt` (useBoardStore tách ra
// boardName / lastUpdatedAtRef). Markdown, report và handoff đọc cả hai: thiếu
// thì tiêu đề thành "# undefined" và phiên bản luôn là "unsaved" (CQ-7).
export function exportSource(board, boardName, updatedAt) {
  return { ...board, name: boardName, updatedAt };
}

export function exportFileName(board, updatedAt, ext) {
  const kind = board?.kind === "game-design" ? "game-design" : "idea-map";
  return `${kind}-${exportVersion({ updatedAt }).replace(/[^a-zA-Z0-9]/g, "-")}.${ext}`;
}

// Đọc lại thứ "Xuất JSON"/"Tải JSON" đưa ra (cả gói game-design export/v1). Trả
// { content, view }, hoặc null khi văn bản không phải một board dùng được.
//
// CQ-32: `view` trước chỉ được kiểm là truthy, nên `{"view": {}}` đi qua và
// camera thành NaN (bảng trắng, không lia được). Giờ panX/panY phải là số hữu
// hạn và scale là số dương; scale ngoài khoảng zoom thì kẹp lại.
export function parseBoardImport(text) {
  let payload;
  try { payload = JSON.parse(text); } catch { return null; }
  const parsed = payload?.format === "game-design-board-export/v1" && payload.board ? payload.board : payload;
  if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) return null;
  const view = importedView(parsed.view);
  if (!view) return null;
  // `view` là camera, không phải nội dung: tách ra đặt riêng.
  const { view: _camera, ...content } = parsed;
  if (!Array.isArray(content.groups)) content.groups = [];
  if (typeof content.nextGroupId !== "number") content.nextGroupId = 1;
  return { content, view };
}

function importedView(view) {
  const { panX, panY, scale } = view || {};
  if (![panX, panY, scale].every(Number.isFinite) || scale <= 0) return null;
  return { panX, panY, scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale)) };
}
