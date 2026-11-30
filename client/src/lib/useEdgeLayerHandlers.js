import { useMemo } from "react";
import { toggleId } from "./selection.js";
import { EMPTY_SET } from "./board-constants.js";

// Handler cho lớp dây (EdgeLayer, bọc memo): hover, bấm trái để chọn dây (Ctrl
// để cộng dồn), bấm phải để mở menu sửa dây. Bọc useMemo để định danh ổn định —
// đổi định danh là cả lớp dây vẽ lại ở mỗi lượt render. Trước nằm trong
// IdeaMap.jsx.
export function useEdgeLayerHandlers({
  board, setHoveredEdgeId, setColorMenu, setCommentsFor, setEdgeMenu, setDesignEditId, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds
}) {
  const onEdgeEnter = useMemo(() => (id) => setHoveredEdgeId(id), [setHoveredEdgeId]);

  const onEdgeLeave = useMemo(() => (id) => setHoveredEdgeId((cur) => (cur === id ? null : cur)), [setHoveredEdgeId]);

  // Chuột TRÁI trên dây = chọn, y như bấm vào thẻ: một mình nó, hoặc Ctrl để
  // cộng dồn. Chuột PHẢI mới mở menu sửa dây — cùng luật với thẻ và khung, nên
  // không phải nhớ riêng cho dây một kiểu bấm khác.
  const onEdgeClick = useMemo(() => (e, id) => {
    setColorMenu(null);
    setCommentsFor(null);
    setEdgeMenu(null);
    setDesignEditId(null);
    if (e.ctrlKey || e.metaKey) {
      setSelectedEdgeIds((prev) => toggleId(prev, id));
      return;
    }
    setSelectedEdgeIds(new Set([id]));
    setSelectedIds(EMPTY_SET);
    setSelectedGroupIds(EMPTY_SET);
    setSelectedDrawingIds(EMPTY_SET);
  }, [setColorMenu, setCommentsFor, setEdgeMenu, setDesignEditId, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds]);

  // Các setter useState ổn định; setDesignEditId đổi theo controller của
  // workspace (useWorkspaceState: email, boardId, profile — profile đổi khi cửa
  // sổ vượt một ngưỡng bề rộng). Ghi vào deps nên handler chỉ đổi định danh
  // đúng lúc đó, và luôn gọi setter của controller hiện hành (L-1).
  const kind = board?.kind;
  const onEdgeContextMenu = useMemo(() => (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    setColorMenu(null);
    setCommentsFor(null);
    if (kind === "game-design") {
      setDesignEditId(null);
      setSelectedEdgeIds(new Set([id]));
      setSelectedIds(EMPTY_SET);
      setSelectedGroupIds(EMPTY_SET);
      setSelectedDrawingIds(EMPTY_SET);
      setEdgeMenu(null);
      return;
    }
    setEdgeMenu({ id, x: e.clientX, y: e.clientY });
  }, [kind, setColorMenu, setCommentsFor, setEdgeMenu, setDesignEditId, setSelectedIds, setSelectedEdgeIds, setSelectedGroupIds, setSelectedDrawingIds]);

  return {
    onEdgeEnter, onEdgeLeave, onEdgeClick, onEdgeContextMenu
  };
}
