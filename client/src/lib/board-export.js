import { exportPackage, exportVersion } from "./game-design.js";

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
