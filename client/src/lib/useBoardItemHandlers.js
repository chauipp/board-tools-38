import { useStableHandlers } from "./useStableHandlers.js";

// Vỏ handler định danh cố định cho IdeaCard và FrameBox (cả hai bọc React.memo):
// mỗi khoá gọi xuyên tới bản mới nhất của hàm xử lý qua useStableHandlers. Trước
// nằm trong IdeaMap.jsx.
export function useBoardItemHandlers({
  tidyFrame,
  applyImageToNode, applyNodeColor, applyNodeLevel, applyNodeStatus, beginCardEdit, cardDragClickGuardRef, saveSketch, setSketchEditId, deleteGroup, deleteNode, handleCardClick, handleConnectorMouseDown, handleGroupConnectorMouseDown, handleGroupMouseDown, handleGroupResizeMouseDown, handleImageDrop, handleImageResizeMouseDown, handleNodeMouseDown, handlePdfResizeMouseDown, openColorMenu, removeNodeImage, saveGroupTitle, saveNodeEdit, saveNodeEditAndNext, sendLiveText, setColorMenu, setCommentsFor, setEdgeMenu, setEditingGroupTitleId, setEditingId, startLinkFrom, toggleFavorite, trackCardEdit
}) {
  // Lớp vỏ định danh cố định cho React.memo trên IdeaCard/FrameBox (xem
  // lib/useStableHandlers.js): mỗi khoá gọi xuyên tới bản mới nhất của hàm.
  const cardHandlers = useStableHandlers({
    mouseDown: (e, id) => handleNodeMouseDown(e, id),
    click: (id) => handleCardClick(id),
    isClick: () => cardDragClickGuardRef.current.consume(),
    contextMenu: (e, id) => openColorMenu(e, "card", id),
    connectorMouseDown: (e, id, direction) => handleConnectorMouseDown(e, id, direction),
    // Mở ô sửa thẻ khác thì lưu ô đang mở trước (U-5).
    // Mở sửa nhanh thì thoát chế độ vẽ: hai chế độ không được cùng bật trên một thẻ.
    edit: (id) => { setSketchEditId(null); beginCardEdit(id); },
    trackEdit: (id, read) => trackCardEdit(id, read),
    cancelEdit: () => setEditingId(null),
    remove: (id) => deleteNode(id),
    toggleFavorite: (id) => toggleFavorite(id),
    // Sửa nhanh (QuickEditBar): màu và bậc có hiệu lực ngay, như menu chuột phải.
    applyColor: (id, color) => applyNodeColor(id, color),
    applyLevel: (id, level) => applyNodeLevel(id, level),
    // Thanh của thẻ đang chọn (CardSelectBar): gán trạng thái ngay, và bắt đầu
    // nối từ chính thẻ này.
    applyStatus: (id, statusId) => applyNodeStatus(id, statusId),
    linkFrom: (id) => startLinkFrom(id),
    openComments: (e, id) => { setColorMenu(null); setEdgeMenu(null); setCommentsFor({ id, x: e.clientX, y: e.clientY }); },
    liveText: (id, field, value) => sendLiveText({ nodeId: id, field, value }),
    save: (id, fields) => saveNodeEdit(id, fields),
    saveAndNext: (id, fields) => saveNodeEditAndNext(id, fields),
    dropImage: (e, id) => handleImageDrop(e, id),
    // Chọn ảnh từ máy (nút "Chọn ảnh bìa" của thẻ Game): cùng đường tải như thả ảnh.
    pickImage: (id, file) => applyImageToNode(id, file),
    removeImage: (id) => removeNodeImage(id),
    imageResize: (e, id) => handleImageResizeMouseDown(e, id),
    pdfResize: (e, id) => handlePdfResizeMouseDown(e, id),
    // Thẻ bản vẽ: vào/thoát chế độ vẽ, lưu tờ vẽ sau mỗi nét.
    enterSketch: (id) => { setEditingId(null); setSketchEditId(id); },
    exitSketch: () => setSketchEditId(null),
    saveSketch: (id, sketch) => saveSketch(id, sketch)
  });

  const groupHandlers = useStableHandlers({
    tidy: (id) => tidyFrame(id),
    mouseDown: (e, id) => handleGroupMouseDown(e, id),
    contextMenu: (e, id) => openColorMenu(e, "group", id),
    remove: (id) => deleteGroup(id),
    editTitle: (id) => setEditingGroupTitleId(id),
    cancelTitle: () => setEditingGroupTitleId(null),
    saveTitle: (id, title) => saveGroupTitle(id, title),
    resizeMouseDown: (e, id, direction) => handleGroupResizeMouseDown(e, id, direction),
    connectorMouseDown: (e, id) => handleGroupConnectorMouseDown(e, id)
  });

  return {
    cardHandlers, groupHandlers
  };
}
