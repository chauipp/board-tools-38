import { exportPackage } from "./game-design.js";

// Bản board đưa ra ngoài qua "Xuất JSON" và "Tải JSON": nội dung kèm camera
// của mình, gói lại theo export/v1 nếu là board game-design. Một chỗ duy nhất
// dựng nó — trước đây hai nút chép cùng một biểu thức.
//
// `recentSaveIds` là sổ sách của server (mã các lần lưu gần nhất, R5-1), không
// phải nội dung: nhập lại thì nó vô nghĩa, nên không xuất (R5-6). `recentSaveFrom`
// (R5-7 a) cũng vậy.
export function boardExport(board, view, boardName) {
  const { recentSaveIds: _serverOnly, recentSaveFrom: _serverOnlyFrom, ...content } = board;
  return content.kind === "game-design"
    ? exportPackage({ ...content, view, name: boardName })
    : { ...content, view };
}
